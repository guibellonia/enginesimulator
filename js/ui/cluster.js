/*
 * cluster.js - o quadro de instrumentos. Recebe um interior ja vestido (ver
 * dress() em dash-parts.js), a telemetria e os sensores, e cuida do que e
 * comum a todos: escalas tiradas do perfil do motor, posicao dos relogios,
 * inercia dos ponteiros, iluminacao e o cache da parte parada.
 */
import { face, needle, glass, housing, clock, odometer, shiftLamp, niceStep, rad, clamp, TAU } from './instruments.js';
import { dial } from './dash-parts.js';
import { DEMO, stoich } from './senders.js';
import { dyno, peaks } from '../setup/parts.js';

const HISTORY = 180;   // ~3 s de traco

/** escalas a partir do perfil: nada de numero decorativo no painel */
export function scales(p, setup) {
  const e = p.engine, d = p.drivetrain, tb = p.turbo && p.turbo.enabled ? p.turbo : null;
  const slow = e.limiterRpm <= 3500, diesel = e.fuel === 'diesel';
  const rpmStep = slow ? 500 : 1000;
  const top = e.limiterRpm / (d.gearRatios[d.gearRatios.length - 1] * d.finalDrive) * Math.PI / 30 * d.wheelRadius * 3.6;
  const peak = Math.max(...e.torqueCurve.map((c) => c[1]));
  const tq = peak * (tb ? tb.torqueGain : 1) * 1.08, torqueStep = niceStep(tq, 5);
  const cv = peaks(dyno(p)).cv * 1.12, powerStep = niceStep(cv, 5);
  // faixa economica: onde a curva entrega pelo menos 95% do pico
  const sweet = e.torqueCurve.filter((c) => c[1] >= peak * 0.95).map((c) => c[0]);
  return {
    slow, diesel, vacuum: !diesel, stoich: stoich(e.fuel, setup), rpmStep, rpmMax: Math.ceil(e.limiterRpm * 1.12 / rpmStep) * rpmStep, redline: e.limiterRpm,
    speedMax: Math.min(340, Math.ceil(top / 20) * 20),
    turbo: !!tb, boostMax: tb ? Math.ceil(tb.maxBoost * 1.2 * 2) / 2 : 1,
    rotorMax: tb ? Math.ceil(tb.rotorRpm * 1.1 / 50000) * 50 : 1, rotorRpm: tb ? tb.rotorRpm : 0,
    torqueStep, torqueMax: Math.ceil(tq / torqueStep) * torqueStep, powerStep, powerMax: Math.ceil(cv / powerStep) * powerStep,
    sweet: [Math.min(...sweet), Math.max(...sweet)]
  };
}

/* O ponteiro e uma massa numa mola. Relogio antigo, de cabo e bobina, passa do
   ponto e volta; motor de passo de carro novo vai direto. [rad/s, amortecimento] */
const FEEL = { antigo: [10, 0.50], padrao: [15, 0.78], passo: [24, 1.0] };
const SENSED = ['oilP', 'oilT', 'water', 'egt', 'afr', 'volts', 'fuel', 'use', 'g', 'power'];

export class Cluster {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.v = { rpm: 0, speed: 0, boost: 0, mani: 0, torque: 0, rotor: 0, gear: -1, km: 0 };
    this.dv = {};
    this.lit = 0; this.sweep = 0; this.was = false; this.sel = null; this.at = 0;
    this.hist = Array.from({ length: HISTORY }, () => ({ boost: 0, torque: 0 }));
  }

  setProfile(p, setup) { this.env = scales(p, setup); this.dirty = true; }
  setSkin(s) { this.skin = s; this.dirty = true; }

  resize() {
    const r = this.c.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height), dpr = window.devicePixelRatio || 1;
    if (!w || !h) return;
    this.size(w, h, dpr);
  }
  size(w, h, dpr) {
    this.W = w; this.H = h; this.dpr = dpr;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    this.dirty = true;
  }

  /* ---- onde fica cada relogio ----
     Os principais numa fila no meio; os pequenos empilhados de dois em dois,
     em colunas de um lado e do outro. Faltando largura tudo encolhe junto, ate
     um limite; dai em diante saem os menos importantes. */
  layout() {
    const { W, H, skin, env } = this, bar = skin.shiftLight === 'leds' ? H * 0.085 : 0, h = H - bar;
    const free = !!(skin.screen || skin.over), gap = (skin.gap || 0) * h, rA = 0.222 * h, colW = rA * 2.24 + 0.012 * h;
    let main = skin.screen ? [] : skin.dials(env).filter(Boolean).map((d, i) => ({ ...d, slot: ['main', i] }));
    const pods = (side) => (skin[side] || []).map((id, i) => { const d = dial(id, env, { small: true, k: 0.222 }); return d && { ...d, slot: [side, i] }; }).filter(Boolean);
    let left = pods('left'), right = pods('right');
    const cols = (l) => Math.ceil(l.length / 2);
    const need = () => main.reduce((s, d) => s + 2 * d.k * h, 0) + gap * Math.max(0, main.length - 1) + (cols(left) + cols(right)) * colW + (left.length || right.length ? 0.05 * h : 0);
    const own = skin.cfg && skin.cfg.main, floor = free ? 1 : left.length || right.length || own ? 0.62 : 1;
    const room = () => (free ? (cols(left) + cols(right)) * colW + (skin.over ? 1.0 : 1.7) * h : need() * floor);
    while (room() > W && main.length + left.length + right.length > 1) {
      const all = [...main.map((d) => [d.drop ?? 9, d]), ...left.map((d) => [(d.drop ?? 9) + 10, d]), ...right.map((d) => [(d.drop ?? 9) + 10, d])];
      const last = all.reduce((a, b) => (b[0] >= a[0] ? b : a))[1], keep = (l) => l.filter((d) => d !== last);
      if (main.length === 1 && !left.length && !right.length) break;
      main = keep(main); left = keep(left); right = keep(right);
    }
    const k = free ? 1 : Math.min(1, W / need()), cy = bar + h * 0.5;
    const rim = free && (left.length || right.length) ? 0.02 * h : 0;
    let x = free ? rim : (W - need() * k) / 2;
    const column = (list) => {
      const n = cols(list), r = rA * k;
      for (let c = 0; c < n; c++) {
        const pair = list.slice(c * 2, c * 2 + 2);
        pair.forEach((d, i) => { d.r = r; d.cx = x + colW * k * (c + 0.5); d.cy = cy + (pair.length === 1 ? 0 : (i ? 1 : -1) * r * 1.10); });
      }
      x += n * colW * k;
    };
    column(left);
    if (left.length && !free) x += 0.025 * h * k;
    if (free && !left.length) x = 0;
    const x0 = x, right0 = cols(right) * colW;
    if (free) {
      this.frame = { x: x0, y: bar, w: W - x0 - right0 - (right.length ? rim : 0), h };
      if (main.length) { const d = main[0]; d.r = d.k * h * Math.min(1, this.frame.w / (2 * d.k * h)); d.cx = x0 + this.frame.w / 2; d.cy = bar + h * (skin.over ? 0.535 : 0.5); }
      x = W - right0 - rim;
    } else {
      for (const d of main) { d.r = d.k * h * k; d.cx = x + d.r; d.cy = cy; x += d.r * 2 + gap * k; }
      if (main.length) x -= gap * k;
      this.frame = { x: x0, y: bar, w: x - x0, h };
      if (right.length) x += 0.025 * h * k;
    }
    column(right);
    for (const d of [...main, ...left, ...right]) {
      if (d.small && skin.arc === 'curto' && !d.clock && !d.center) Object.assign(d, { a0: rad(208), a1: rad(332), titleY: 0.24, iconY: 0.58 });
      d.a0 ??= rad(135); d.a1 ??= rad(405);
      if (d.role === 'speed' && d.odo) d.odoY = 0.34;
    }
    this.aux = [...left, ...right];
    this.dials = [...main.sort((a, b) => (a.z || 0) - (b.z || 0)), ...this.aux];
  }

  /** relogio sob o ponteiro do mouse, em pixels do canvas */
  hit(x, y) { return [...(this.dials || [])].reverse().find((d) => Math.hypot(d.cx - x, d.cy - y) < d.r) || null; }
  roles(zone) { return (this.dials || []).filter((d) => d.slot[0] === zone).sort((a, b) => a.slot[1] - b.slot[1]).map((d) => d.role); }

  /** desenha uma vez a parte que nao se mexe (e outra vez com a luz acesa) */
  prepare() {
    this.dirty = false;
    this.base = null; this.lamp = null;
    this.layout();
    if (!this.dials.length) return;
    const skin = this.skin;
    const paintFace = (on) => {
      const c = document.createElement('canvas'); c.width = this.c.width; c.height = this.c.height;
      const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
      housing(g, this.aux, skin.mount, skin.vars.ctl);
      for (const d of this.dials) {
        const s = Object.assign({}, skin.style, d.pod ? skin.pod : null);
        if (d.small && s.bezel === 'lip') s.bezel = 'black';   // solto do painel, precisa de aro
        if (on && s.faceOn) s.face = s.faceOn;
        if (!on) { s.ink = s.inkOff || s.ink; s.redInk = s.inkOff ? s.inkOff : s.redInk; s.glow = null; }
        face(g, d, s);
      }
      return c;
    };
    this.base = paintFace(!skin.backlit);
    if (skin.backlit) this.lamp = paintFace(true);
  }

  /** um passo da mola de cada ponteiro */
  spring(k, x, dt) {
    const [w, z] = FEEL[this.skin.feel] || FEEL.padrao, n = 3, h = dt / n;
    let p = this.v[k] ?? x, u = this.dv[k] || 0;
    for (let i = 0; i < n; i++) { u += (w * w * (x - p) - 2 * z * w * u) * h; p += u * h; }
    this.v[k] = p; this.dv[k] = u;
  }

  /** t: telemetria. s: sensores (ver senders.js). still = sem inercia, para miniatura */
  draw(t, s = DEMO, still = false) {
    if (!this.W) this.resize();
    if (!this.W || !this.skin || !this.env) return;
    if (this.dirty) this.prepare();
    const { g, W, H, v, env: e, skin } = this, now = performance.now();
    const dt = clamp((now - this.at) / 1000, 0, 0.05); this.at = now;

    // acender a ignicao: em carro moderno os ponteiros dao uma varrida de teste
    if (t.ignition && !this.was && skin.sweep) this.sweep = 1;
    this.was = t.ignition;
    this.lit += ((t.ignition ? 1 : 0) - this.lit) * (still ? 1 : 1 - Math.exp(-dt * 8));
    let test = 0;
    if (this.sweep > 0) { this.sweep = t.running ? 0 : Math.max(0, this.sweep - dt * 0.8); test = Math.sin(Math.PI * this.sweep); }

    const on = t.ignition ? 1 : 0, boost = t.boost || 0, want = {
      rpm: Math.max(t.rpm, test * e.rpmMax), speed: Math.max(t.speed, test * e.speedMax), boost: Math.max(boost, test * e.boostMax),
      mani: test > 0 ? test * e.boostMax : boost > 0.02 ? boost : e.vacuum ? s.vac : 0, vac: e.vacuum ? s.vac : 0,
      torque: t.running ? Math.max(0, t.torque) : 0, rotor: (t.rotor || 0) * e.rotorRpm / 1000
    };
    // sem corrente, os relogios eletricos deitam no comeco da escala
    for (const k of SENSED) want[k] = k === 'g' ? s.g : on || k === 'power' ? s[k] : { oilT: 0, water: 0, egt: 0, afr: 0, volts: 0 }[k] ?? 0;
    if (skin.feel === 'antigo' && t.speed > 4 && t.speed < 60) want.speed += Math.sin(now / 47) * Math.sin(now / 131) * 0.9;   // o cabo do velocimetro treme em baixa
    for (const k of Object.keys(want)) { if (still) v[k] = want[k]; else this.spring(k, want[k], dt); }
    v.gear = t.gear; v.limiter = t.limiter; v.blink = now % 120 < 55; v.km = s.km;
    this.hist.push({ boost: Math.max(0, v.boost), torque: Math.max(0, v.torque) });
    if (this.hist.length > HISTORY) this.hist.shift();

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.c.width, this.c.height);
    const lit = skin.power || skin.backlit ? clamp(this.lit, 0, 1) : 1;
    if (this.base) {
      g.drawImage(this.base, 0, 0);
      if (this.lamp && lit > 0.01) { g.globalAlpha = lit; g.drawImage(this.lamp, 0, 0); g.globalAlpha = 1; }
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const f = this.frame, local = (fn) => { g.save(); g.translate(f.x, f.y); fn(); g.restore(); };
    if (skin.screen) local(() => skin.screen(g, f.w, f.h, e, v, lit, this.hist));
    for (const d of this.dials) {
      if (d.odo && d.r > 60) odometer(g, d, d.in, skin.style, false, v.km);
      if (d.clock) clock(g, d, skin.needle, lit); else needle(g, d, v[d.role === 'boost' ? 'mani' : d.role] || 0, skin.needle, lit);
      glass(g, d, d.small && !skin.glass ? 0.06 : skin.glass || 0.03);
    }
    if (skin.over && this.dials[0]) local(() => skin.over(g, f.w, f.h, e, v, lit, [{ ...this.dials[0], cx: this.dials[0].cx - f.x, cy: this.dials[0].cy - f.y }], this.hist));
    this.shift(t, e, v);
    if (this.sel) this.mark();
  }

  /** luz de troca: acende perto do corte e pisca nele */
  shift(t, e, v) {
    const { g, H, skin, frame: f } = this, kind = skin.shiftLight; if (!kind || kind === 'nenhuma') return;
    const live = t.ignition, hold = v.limiter && v.blink;
    if (kind === 'lampada') {
      const d = this.dials.find((x) => x.role === 'rpm' && !x.small), r = f.h * 0.048;
      const x = d ? d.cx + Math.cos(rad(-47)) * d.r * 1.0 : f.x + f.w - r * 1.6, y = d ? d.cy + Math.sin(rad(-47)) * d.r * 1.0 : f.y + r * 1.6;
      shiftLamp(g, x, y, r, live && v.rpm > e.redline * 0.93 && !hold ? 1 : 0); return;
    }
    const n = 15, from = e.redline * 0.66, step = Math.min(H * 0.12, f.w / (n + 1)), cx = f.x + f.w / 2, y = H * 0.040;
    g.beginPath(); g.roundRect(cx - step * n / 2 - H * 0.02, H * 0.006, step * n + H * 0.04, H * 0.068, H * 0.034); g.fillStyle = '#0c0d0e'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1; g.stroke();
    for (let i = 0; i < n; i++) {
      const c = i < 6 ? '#38d05e' : i < 11 ? '#ffb722' : '#ff3524', on = live && v.rpm >= from + (e.redline * 0.985 - from) * i / (n - 1) && !hold;
      g.beginPath(); g.arc(cx + (i - (n - 1) / 2) * step, y, H * 0.0175, 0, TAU); g.fillStyle = on ? c : '#25272a'; g.shadowColor = on ? c : 'transparent'; g.shadowBlur = on ? H * 0.05 : 0; g.fill(); g.shadowBlur = 0; g.shadowColor = 'transparent';
    }
  }

  /** contorno do relogio escolhido na tela de customizar */
  mark() {
    const d = this.dials.find((x) => x.slot[0] === this.sel[0] && x.slot[1] === this.sel[1]); if (!d) return;
    const g = this.g; g.beginPath(); g.arc(d.cx, d.cy, d.r + 3, 0, TAU); g.lineWidth = 3; g.strokeStyle = this.skin.vars.accent; g.stroke();
  }
}

/** telemetria de vitrine: um instante de aceleracao em terceira */
export function showcase(e) {
  return [{ ignition: true, running: true, rpm: e.redline * 0.70, speed: e.speedMax * 0.40, boost: e.turbo ? e.boostMax * 0.70 : 0, torque: e.torqueMax * 0.7, rotor: 0.85, gear: 2, limiter: false, throttle: 1 },
    { ...DEMO, power: e.powerMax * 0.62, vac: -0.08, afr: e.stoich * (e.diesel ? 1.6 : 0.84), egt: e.diesel ? 480 : 760 }];
}

/** miniatura: o proprio quadro parado. `only` desenha um relogio so */
export function thumbnail(canvas, skin, profile, setup, { w = 520, h = 170, only = null } = {}) {
  const c = new Cluster(canvas);
  c.setProfile(profile, setup);
  c.setSkin(only ? { ...skin, screen: null, over: null, left: [], right: [], shiftLight: null, cfg: {}, gap: 0, dials: (e) => [dial(only, e, { k: 0.485, ...(h < 110 ? { small: true } : null) }) || dial('rpm', e, { k: 0.485 })] } : skin);
  c.size(w, h, Math.min(2, window.devicePixelRatio || 1));
  const [t, s] = showcase(c.env), peak = t.torque;
  c.hist = Array.from({ length: HISTORY }, (_, i) => ({ boost: t.boost * (1 - Math.exp(-i / 60)), torque: peak * (1 - Math.exp(-i / 60)) }));
  c.was = true;
  c.draw(t, s, true);
}
