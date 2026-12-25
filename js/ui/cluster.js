/*
 * cluster.js - o quadro de instrumentos. Recebe um interior (skins.js) e a
 * telemetria, e cuida do que e comum a todos: escalas tiradas do perfil do
 * motor, inercia dos ponteiros, iluminacao e o cache da parte parada.
 */
import { face, needle, glass, niceStep, rad, clamp } from './instruments.js';

const HISTORY = 180;   // ~3 s de traco

/** escalas a partir do perfil: nada de numero decorativo no painel */
export function scales(p) {
  const e = p.engine, d = p.drivetrain, tb = p.turbo && p.turbo.enabled ? p.turbo : null;
  const slow = e.limiterRpm <= 3500;
  const rpmStep = slow ? 500 : 1000;
  const top = e.limiterRpm / (d.gearRatios[d.gearRatios.length - 1] * d.finalDrive) * Math.PI / 30 * d.wheelRadius * 3.6;
  const peak = Math.max(...e.torqueCurve.map((c) => c[1]));
  const tq = peak * (tb ? tb.torqueGain : 1) * 1.08, torqueStep = niceStep(tq, 5);
  // faixa economica: onde a curva entrega pelo menos 95% do pico
  const sweet = e.torqueCurve.filter((c) => c[1] >= peak * 0.95).map((c) => c[0]);
  return {
    slow, rpmStep, rpmMax: Math.ceil(e.limiterRpm * 1.12 / rpmStep) * rpmStep, redline: e.limiterRpm,
    speedMax: Math.min(340, Math.ceil(top / 20) * 20),
    turbo: !!tb, boostMax: tb ? Math.ceil(tb.maxBoost * 1.2 * 2) / 2 : 1,
    rotorMax: tb ? Math.ceil(tb.rotorRpm * 1.1 / 50000) * 50 : 1, rotorRpm: tb ? tb.rotorRpm : 0,
    torqueStep, torqueMax: Math.ceil(tq / torqueStep) * torqueStep,
    sweet: [Math.min(...sweet), Math.max(...sweet)]
  };
}

export class Cluster {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.v = { rpm: 0, speed: 0, boost: 0, torque: 0, rotor: 0, gear: -1 };
    this.lit = 0; this.sweep = 0; this.was = false;
    this.hist = Array.from({ length: HISTORY }, () => ({ boost: 0, torque: 0 }));
  }

  setProfile(p) { this.env = scales(p); this.dirty = true; }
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

  /** distribui os mostradores na largura; faltando espaco, saem os menos importantes */
  layout() {
    const { W, H, skin } = this, gap = (skin.gap || 0) * H;
    let use = skin.dials(this.env).filter(Boolean);
    const width = (l, k = 1) => l.reduce((s, d) => s + 2 * d.k * H * k, 0) + gap * (l.length - 1);
    while (use.length > 1 && width(use) > W) {
      const last = use.reduce((a, b) => (b.drop > a.drop ? b : a));
      use = use.filter((d) => d !== last);
    }
    const k = Math.min(1, W / width(use));
    let x = (W - width(use, k)) / 2;
    for (const d of use) {
      d.r = d.k * H * k; d.cx = x + d.r; d.cy = H * 0.5;
      d.a0 ??= rad(135); d.a1 ??= rad(405);
      if (skin.over) d.cy = H * 0.535;
      x += d.r * 2 + gap;
    }
    this.dials = use.sort((a, b) => (a.z || 0) - (b.z || 0));
  }

  /** desenha uma vez a parte que nao se mexe (e outra vez com a luz acesa) */
  prepare() {
    this.dirty = false;
    this.base = null; this.lamp = null;
    if (this.skin.screen) return;
    this.layout();
    const paintFace = (on) => {
      const c = document.createElement('canvas'); c.width = this.c.width; c.height = this.c.height;
      const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
      for (const d of this.dials) {
        const s = Object.assign({}, this.skin.style, d.pod ? this.skin.pod : null);
        if (on && s.faceOn) s.face = s.faceOn;
        if (!on) { s.ink = s.inkOff || s.ink; s.redInk = s.inkOff || s.redInk; s.glow = null; }
        face(g, d, s);
      }
      return c;
    };
    this.base = paintFace(!this.skin.backlit);
    if (this.skin.backlit) this.lamp = paintFace(true);
  }

  draw(t) {
    if (!this.W) this.resize();
    if (!this.W || !this.skin || !this.env) return;
    if (this.dirty) this.prepare();
    const { g, W, H, v, env: e, skin } = this;

    // acender a ignicao: em carro moderno os ponteiros dao uma varrida de teste
    if (t.ignition && !this.was && skin.sweep) this.sweep = 1;
    this.was = t.ignition;
    this.lit += ((t.ignition ? 1 : 0) - this.lit) * 0.12;
    let test = 0;
    if (this.sweep > 0) { this.sweep = t.running ? 0 : Math.max(0, this.sweep - 1 / 75); test = Math.sin(Math.PI * this.sweep); }

    const ease = (k, x, a) => { v[k] += (x - v[k]) * a; };
    ease('rpm', Math.max(t.rpm, test * e.rpmMax), 0.35);
    ease('speed', Math.max(t.speed, test * e.speedMax), 0.25);
    ease('boost', Math.max(t.boost || 0, test * e.boostMax), 0.35);
    ease('torque', t.running ? t.torque : 0, 0.18);
    ease('rotor', (t.rotor || 0) * e.rotorRpm / 1000, 0.3);
    v.gear = t.gear; v.limiter = t.limiter; v.blink = performance.now() % 120 < 55;
    this.hist.push({ boost: v.boost, torque: Math.max(0, v.torque) });
    if (this.hist.length > HISTORY) this.hist.shift();

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.c.width, this.c.height);
    const lit = skin.power || skin.backlit ? clamp(this.lit, 0, 1) : 1;
    if (this.base) {
      g.drawImage(this.base, 0, 0);
      if (this.lamp && lit > 0.01) { g.globalAlpha = lit; g.drawImage(this.lamp, 0, 0); g.globalAlpha = 1; }
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (skin.screen) { skin.screen(g, W, H, e, v, lit, this.hist); return; }
    for (const d of this.dials) {
      needle(g, d, v[d.role], skin.needle);
      if (skin.glass) glass(g, d, skin.glass);
    }
    if (skin.over) skin.over(g, W, H, e, v, lit, this.dials, this.hist);
  }
}

/** miniatura do seletor: o proprio quadro, parado num instante de aceleracao */
export function thumbnail(canvas, skin, profile) {
  const c = new Cluster(canvas), e = scales(profile);
  c.setProfile(profile); c.setSkin(skin);
  c.size(520, 170, 1);
  c.lit = 1; c.was = true;
  const peak = e.torqueMax * 0.7;
  c.hist = Array.from({ length: HISTORY }, (_, i) => ({ boost: e.boostMax * 0.75 * (1 - Math.exp(-i / 60)), torque: peak * (1 - Math.exp(-i / 60)) }));
  Object.assign(c.v, { rpm: e.redline * 0.7, speed: e.speedMax * 0.4, boost: e.boostMax * 0.7, torque: peak, rotor: e.rotorRpm * 0.85 / 1000 });
  c.draw({ ignition: true, running: true, rpm: c.v.rpm, speed: c.v.speed, boost: c.v.boost, torque: peak, rotor: 0.85, gear: 2, limiter: false });
}
