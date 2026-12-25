/*
 * cutaway.js - o motor em corte, animado.
 *
 * Tudo sai do perfil e da montagem: numero de cilindros, bancadas, ordem de
 * ignicao, pecas escolhidas. O movimento usa o giro real em camera lenta
 * (1/25), entao a ordem de queima que se ve e a que se ouve.
 *
 * Vista: cilindros em fila, em corte. Num motor em V a segunda bancada
 * aparece espelhada para baixo, dividindo o mesmo virabrequim.
 */
import { traits, chosen, PARTS, fuelLook, boosted } from './parts.js';

const TAU = Math.PI * 2, SLOW = 25;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const C = {
  bg: '#15181b', block: '#343b41', blockIn: '#23282c', edge: '#566069', metal: '#b9c1c7', metal2: '#8b959c', dark: '#1c2023',
  cold: '#4a9ec9', hot: '#d97a3a', ink: '#e6eaec', mute: '#98a3aa'
};
export const VIEW = { w: 1280, h: 400 };

export class Cutaway {
  constructor(canvas, onPick) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.deg = 0; this.shaft = 0; this.flow = 0; this.rot = 0; this.gear = 0; this.puffs = []; this.zones = []; this.hover = null;
    const at = (e) => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VIEW.w, y = (e.clientY - r.top) / r.height * VIEW.h;
      return [...this.zones].reverse().find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
    };
    canvas.addEventListener('pointermove', (e) => { const z = at(e); this.hover = z ? z.id : null; canvas.style.cursor = z ? 'pointer' : ''; });
    canvas.addEventListener('pointerleave', () => { this.hover = null; });
    canvas.addEventListener('click', (e) => { const z = at(e); if (z) onPick(z.id); });
  }

  set(base, setup, profile) {
    this.p = profile; this.base = base; this.t = traits(base); this.setup = setup;
    this.pick = {}; for (const part of PARTS) this.pick[part.id] = chosen(part, base, setup).id;
    this.fuel = fuelLook(base, setup);
    this.boost = boosted(this.t, setup);
    const e = profile.exhaust;
    this.dual = e.banks > 1 && profile.cylinders.some((c) => c.bank === 1);
    this.prev = null; this.puffs.length = 0;
    this.build();
  }

  /** geometria fixa desta montagem */
  build() {
    const { p, t } = this, vee = t.vee, n = p.cylinders.length;
    const rows = [[], []];
    p.cylinders.forEach((c, i) => rows[vee && (c.bank || 0) ? 1 : 0].push(i));
    const per = Math.max(rows[0].length, rows[1].length);
    const L = this.L = { vee, rows, x0: 262, crankY: vee ? 200 : 322 };
    if (t.rotary) { L.w = 400; L.midY = 200; L.x1 = L.x0 + L.w; }
    else {
      L.step = Math.min(82, 372 / per); L.w = L.step * per; L.x1 = L.x0 + L.w; L.midY = vee ? 200 : 236;
      const k = vee ? 1 : 1.38;   // motor em linha ocupa a altura toda
      Object.assign(L, { r: 17 * k, rod: 56 * k, ph: 21 * k, bore: Math.min(L.step * 0.74, 60), head: 27 * k, k });
      L.top = L.r + L.rod + L.ph * 0.55;           // topo do pistao no ponto morto
      L.railEx = L.top + L.head + 22 * (vee ? 1 : 1.1); L.railIn = L.railEx + 24 * (vee ? 0.9 : 1.15);
    }
    L.pipeY = this.dual ? [L.midY - 52, L.midY + 52] : [L.midY];
    L.tx = Math.max(L.x1 + 92, 690);
    const side = this.pick.escape === 'lateral';
    L.catX = side ? 818 : 846; L.mufX = side ? 912 : 968; L.mufW = side ? 74 : 148; L.end = side ? 1032 : 1236; L.side = side;
  }

  zone(id, x, y, w, h) { this.zones.push({ id, x, y, w, h }); }

  draw(tm, dt, sel) {
    const { c, g, L, p } = this;
    if (!p) return;
    const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.round(r.width * dpr);
    if (!W) return;
    if (c.width !== W) { c.width = W; c.height = Math.round(W * VIEW.h / VIEW.w); }
    const s = W / VIEW.w;
    g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, VIEW.w, VIEW.h);

    /* ---- relogios ---- */
    const rpm = tm.rpm, cyc = p.engine.cycleDeg, was = this.deg;
    this.deg = (this.deg + rpm * 6 * dt / SLOW);
    this.load = tm.running && !tm.fuelCut ? clamp(0.18 + 0.82 * tm.throttle, 0, 1) : 0;
    this.rn = clamp(rpm / p.engine.limiterRpm, 0, 1.1);
    this.flow += dt * (30 + 260 * this.rn) * (rpm > 1 ? 1 : 0);
    this.rot += dt * (tm.rotor || 0) * 13; this.gear += dt * rpm * 0.10 / SLOW * 6;
    this.zones.length = 0; this.tm = tm;

    this.drivetrain(); this.intake();
    if (this.t.rotary) this.rotary(cyc, was); else this.pistons(cyc, was);
    this.exhaust(dt); this.fuelTank();
    this.deg %= cyc * 3;
    this.labels(sel);
  }

  /* ---------------- ajudantes de desenho ---------------- */
  box(x, y, w, h, r, fill, stroke) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.5; g.stroke(); } }
  /** tubo em corte: parede, vazio e, por dentro, o fluxo andando */
  pipe(pts, w, wall, flow, amt = 0) {
    const g = this.g, run = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    g.strokeStyle = wall; g.lineWidth = w; run();
    g.strokeStyle = C.dark; g.lineWidth = w - 4; run();
    if (flow && amt > 0.02) {
      g.strokeStyle = flow; g.globalAlpha = 0.22 + 0.6 * amt; g.lineWidth = Math.max(2, (w - 4) * 0.42);
      g.setLineDash([9, 13]); g.lineDashOffset = -this.flow; run(); g.setLineDash([]); g.globalAlpha = 1;
    }
  }
  rotorWheel(x, y, r, blades, color, dir) {
    const g = this.g; g.save(); g.translate(x, y); g.rotate(this.rot * dir); g.strokeStyle = color; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < blades; i++) { g.rotate(TAU / blades); g.beginPath(); g.moveTo(r * 0.24, 0); g.quadraticCurveTo(r * 0.65, r * 0.05, r * 0.92, r * 0.42); g.stroke(); }
    g.beginPath(); g.arc(0, 0, r * 0.22, 0, TAU); g.fillStyle = color; g.fill(); g.restore();
  }

  /* ---------------- volante e cambio ---------------- */
  drivetrain() {
    const { g, L, pick, tm, p } = this, y = this.t.rotary ? 200 : L.crankY, x = L.x0 - 24;
    const light = pick.volante === 'leve', h = 104, w = light ? 8 : 15;
    this.box(x - w, y - h / 2, w, h, 3, C.metal2, C.edge);
    if (light) { g.fillStyle = C.dark; for (const o of [-34, -17, 17, 34]) this.box(x - w + 1.5, y + o - 5, w - 3, 10, 2, C.dark); }
    this.zone('volante', x - w - 6, y - h / 2 - 4, w + 14, h + 8);

    const gx = 44, gw = x - w - 12 - gx, gy = y - 52;
    this.box(gx, gy, gw, 104, 8, C.block, C.edge);
    const n = p.drivetrain.gearRatios.length, show = Math.min(n, 6), sw = gw / (show + 0.6), straight = pick.cambio === 'retos' || (p.gearWhine.enabled && pick.cambio === 'original');
    g.fillStyle = C.metal2; g.fillRect(gx + 6, y - 24, gw - 2, 4); g.fillRect(gx - 14, y + 23, gw + 6, 4);
    for (let i = 0; i < show; i++) {
      const idx = Math.round(i * (n - 1) / Math.max(1, show - 1)), on = tm.gear === idx && tm.clutch > 0.02;
      const cx = gx + 8 + sw * (show - 1 - i) + sw * 0.35, a = 11 + 11 * i / Math.max(1, show - 1), b = 33 - a;
      const mid = y - 22 + a;   // onde os dentes se encontram
      for (const [cy, rr] of [[y - 22, a], [mid + b, b]]) {
        const col = on ? C.metal : C.metal2, ww = sw * 0.62;
        g.globalAlpha = on ? 1 : 0.55; g.fillStyle = col; g.fillRect(cx, cy - rr, ww, rr * 2);
        g.save(); g.beginPath(); g.rect(cx, cy - rr, ww, rr * 2); g.clip(); g.strokeStyle = C.dark; g.lineWidth = 1.2;
        const ph = (this.gear * (on ? 1 : 0.5)) % 4.5;
        for (let k = -3; k < rr * 2 / 4.5 + 4; k++) { const yy = cy - rr + k * 4.5 + ph; g.beginPath(); g.moveTo(cx, yy); g.lineTo(cx + ww, yy + (straight ? 0 : 6)); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
      }
    }
    this.zone('cambio', gx, gy, gw, 104);
    this.tags.cambio = [gx + gw / 2, gy + 104 + 15];
  }

  /* ---------------- ar entrando ---------------- */
  intake() {
    const { g, L, pick, tm, t, p } = this, air = this.load * (0.35 + 0.65 * this.rn) + (tm.rpm > 1 ? 0.12 : 0);
    const turbo = p.turbo.enabled, y = t.rotary ? 58 : L.crankY - L.railIn, yb = L.vee ? L.crankY + L.railIn : null;
    this.inY = y; const horns = pick.admissao === 'cornetas', open = pick.admissao !== 'original' || t.openAir;
    const fx = turbo ? L.tx + 118 : 96, fy = turbo ? 44 : y;
    // pressao: do turbo ao coletor, por cima do motor
    if (turbo) {
      this.pipe([[L.tx + 26, 44], [L.x1 + 26, 44], [L.x1 + 14, y], [L.x0, y]], 17, C.edge, C.cold, air);
      this.pipe([[fx, fy], [L.tx + 30, fy]], 15, C.edge, C.cold, air);
    } else if (!horns) this.pipe([[fx, fy], [L.x0, y]], 17, C.edge, C.cold, air);
    if (!horns) {
      this.box(L.x0 - 4, y - 11, L.w + 8, 22, 9, C.block, C.edge);
      if (yb) {
        const cx = L.x0 - 14; this.pipe([[L.x0 + 4, y], [cx, y], [cx, yb], [L.x0 + 4, yb]], 14, C.edge, C.cold, air);
        this.box(L.x0 - 4, yb - 11, L.w + 8, 22, 9, C.block, C.edge);
      }
      // filtro: caixa fechada ou cone a mostra
      if (open) {
        g.beginPath(); g.moveTo(fx - 34 * (turbo ? -1 : 1), fy - 14); g.lineTo(fx - 34 * (turbo ? -1 : 1), fy + 14); g.lineTo(fx, fy + 20); g.lineTo(fx, fy - 20); g.closePath();
        g.fillStyle = '#a03a32'; g.fill(); g.strokeStyle = '#d7756c'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { const q = fx - (turbo ? -1 : 1) * 34 * k / 6; g.beginPath(); g.moveTo(q, fy - 19 + k); g.lineTo(q, fy + 19 - k); g.stroke(); }
      } else {
        this.box(fx - 30, fy - 22, 56, 44, 7, C.block, C.edge); g.strokeStyle = C.metal2; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 8; k++) g.lineTo(fx - 22 + k * 5, fy + (k % 2 ? 9 : -9)); g.stroke();
      }
      this.zone('admissao', fx - 40, fy - 26, 80, 52); this.tags.admissao = [fx, fy + 38];
    } else { this.zone('admissao', L.x0, 4, L.w, y + 6); this.tags.admissao = [L.x0 - 60, y]; }

    // compressor mecanico: dois rotores de lobulos em cima do coletor
    if (p.whine.enabled) {
      const bx = L.x0 + L.w / 2, by = y, bw = 128;
      this.box(bx - bw / 2, by - 27, bw, 42, 9, C.block, C.metal2);
      for (const [o, d] of [[-24, 1], [24, -1]]) {
        g.save(); g.translate(bx + o, by - 6); g.rotate(this.deg * Math.PI / 180 * 0.55 * d + (d < 0 ? TAU / 12 : 0)); g.fillStyle = C.metal; g.beginPath();
        for (let a = 0; a <= 48; a++) { const th = a / 48 * TAU, rr = 12 + 5 * Math.cos(3 * th); g.lineTo(Math.cos(th) * rr, Math.sin(th) * rr); } g.fill(); g.restore();
      }
      const px = L.x1 + 12, cy = t.rotary ? 200 : L.crankY;
      g.strokeStyle = '#0c0d0e'; g.lineWidth = 5; g.beginPath(); g.moveTo(px - 7, by - 6); g.lineTo(px - 13, cy); g.moveTo(px + 7, by - 6); g.lineTo(px + 13, cy); g.stroke();
      for (const [yy, rr] of [[by - 6, 9], [cy, 15]]) { g.beginPath(); g.arc(px, yy, rr, 0, TAU); g.fillStyle = C.metal2; g.fill(); g.strokeStyle = C.dark; g.lineWidth = 2; g.beginPath(); const a = this.deg * Math.PI / 180 * (rr < 10 ? 1.7 : 1); g.moveTo(px, yy); g.lineTo(px + Math.cos(a) * rr, yy + Math.sin(a) * rr); g.stroke(); }
      g.fillStyle = C.metal2; g.fillRect(bx + bw / 2, by - 8, px - bx - bw / 2 - 8, 4);
      this.zone('turbo', bx - bw / 2, by - 29, bw, 44); this.tags.turbo = [bx, by - 36];
    }
  }

  /* ---------------- cilindros ---------------- */
  pistons(cyc, was) {
    const { g, L, p, pick, load } = this, deep = this.deg;
    this.box(L.x0 - 6, L.crankY - 4, L.w + 12, 8, 3, '#59636a');   // eixo do virabrequim
    const lift = { manso: 0.85, esportivo: 1.15, bravo: 1.4 }[pick.comando] || 1, cam = 5 + 3.2 * lift;
    L.rows.forEach((row, b) => {
      if (!row.length) return;
      const dir = b ? 1 : -1;
      const yy = (h) => L.crankY + dir * h;
      const rect = (x, h0, h1, w, r, f, st) => this.box(x, Math.min(yy(h0), yy(h1)), w, Math.abs(h1 - h0), r, f, st);
      // bloco e cabecote
      rect(L.x0, L.r + 4, L.top + 6, L.w, 5, C.block, C.edge);
      rect(L.x0, L.top + 6, L.top + 6 + L.head, L.w, 5, '#3d454c', C.edge);
      row.forEach((i, k) => {
        const cx = L.x0 + L.step * (k + 0.5) + (L.vee ? (b ? 5 : -5) : 0), w = L.bore, x = cx - w / 2;
        // ciclo local: 0 = queima no ponto morto alto; o escape abre 132 graus depois
        const a = (((deep - p.cylinders[i].fireAngle + 132) % cyc) + cyc) % cyc, th = a * Math.PI / 180;
        const pin = L.r * Math.cos(th), py = pin + Math.sqrt(L.rod ** 2 - (L.r * Math.sin(th)) ** 2), crown = py + L.ph * 0.55;
        rect(x, L.r + 6, L.top + 6, w, 2, C.blockIn);

        // gas na camara
        let col = null, al = 0;
        const [fr, fg, fb] = this.fuel.flame, lit = this.tm.running && !this.tm.fuelCut;
        if (a < 180) { const q = Math.exp(-a / 55); col = lit ? `${fr},${fg},${fb}` : '120,130,138'; al = lit ? 0.25 + 0.75 * q * (0.4 + 0.6 * load) : 0.15; }
        else if (a < 360) { col = '150,130,115'; al = lit ? 0.38 : 0.12; } else if (a < 540) { col = '74,158,201'; al = 0.16 + 0.25 * load; } else { col = '74,158,201'; al = 0.2 + 0.4 * (a - 540) / 180; }
        if (this.tm.rpm > 1) rect(x + 1, crown, L.top + 6, w - 2, 1, `rgba(${col},${al})`);

        // valvulas e comando (entrada a esquerda, escape a direita)
        const vIn = a > 345 && a < 585 ? Math.sin((a - 345) / 240 * Math.PI) ** 2 : 0, vEx = a > 128 && a < 375 ? Math.sin((a - 128) / 247 * Math.PI) ** 2 : 0;
        const hb = L.top + 6, ht = hb + L.head;
        for (const [ox, v, tone, ang] of [[-w * 0.24, vIn, C.cold, a - 465], [w * 0.24, vEx, C.hot, a - 251]]) {
          const vx = cx + ox, drop = v * 7 * lift, ww = w * 0.36;
          g.fillStyle = C.dark; g.fillRect(vx - ww * 0.42, Math.min(yy(hb), yy(hb + L.head * 0.62)), ww * 0.84, L.head * 0.62);
          if (v > 0.03 && this.tm.rpm > 1) { g.globalAlpha = 0.25 + 0.6 * v; g.fillStyle = tone; g.fillRect(vx - ww * 0.42, Math.min(yy(hb), yy(hb + L.head * 0.62)), ww * 0.84, L.head * 0.62); g.globalAlpha = 1; }
          g.strokeStyle = C.metal; g.lineWidth = 2.5; g.beginPath(); g.moveTo(vx, yy(ht + 5 - drop)); g.lineTo(vx, yy(hb - drop)); g.stroke();
          g.lineWidth = 3.5; g.beginPath(); g.moveTo(vx - ww / 2, yy(hb - drop)); g.lineTo(vx + ww / 2, yy(hb - drop)); g.stroke();
          // ressalto do comando, a meia velocidade
          const cy = yy(ht + 5 + cam), ra = ang * Math.PI / 360 * (dir < 0 ? 1 : -1) + (dir < 0 ? Math.PI / 2 : -Math.PI / 2);
          g.beginPath(); g.arc(vx, cy, cam * 0.62, 0, TAU); g.moveTo(vx + Math.cos(ra - 1) * cam * 0.6, cy + Math.sin(ra - 1) * cam * 0.6); g.quadraticCurveTo(vx + Math.cos(ra) * cam * 1.75, cy + Math.sin(ra) * cam * 1.75, vx + Math.cos(ra + 1) * cam * 0.6, cy + Math.sin(ra + 1) * cam * 0.6);
          g.fillStyle = C.metal2; g.fill();
        }
        // faisca ou jato de diesel
        if (lit && (a > cyc - 14 || a < 16)) {
          if (this.t.diesel) { g.strokeStyle = this.fuel.color; g.lineWidth = 1.5; for (const o of [-0.5, -0.2, 0.2, 0.5]) { g.beginPath(); g.moveTo(cx, yy(hb)); g.lineTo(cx + o * w * 0.8, yy(hb - 6)); g.stroke(); } }
          else { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, yy(hb - 1), 3, 0, TAU); g.fill(); }
        }
        g.fillStyle = C.metal2; g.fillRect(cx - 1.5, Math.min(yy(hb), yy(ht)), 3, L.head);

        // biela, pistao e virabrequim
        const forged = pick.pistoes !== 'original', slim = pick.pistoes === 'giro';
        g.beginPath(); const rw = slim ? 3 : 4.2; g.moveTo(cx - rw, yy(py)); g.lineTo(cx - rw * 1.7, yy(pin)); g.lineTo(cx + rw * 1.7, yy(pin)); g.lineTo(cx + rw, yy(py)); g.closePath(); g.fillStyle = forged ? C.metal : C.metal2; g.fill();
        const ph = L.ph * (slim ? 0.78 : 1), y0 = crown - ph;
        rect(x + 1.5, y0, crown, w - 3, 3, forged ? '#d5dadd' : '#a7b0b6');
        g.strokeStyle = '#4b545b'; g.lineWidth = 1.4; for (const o of [4, 8]) { g.beginPath(); g.moveTo(x + 2, yy(crown - o)); g.lineTo(x + w - 2, yy(crown - o)); g.stroke(); }
        if (forged) rect(x + w * 0.24, y0 - 0.5, y0 + ph * 0.36, w * 0.52, 3, C.blockIn);
        g.beginPath(); g.arc(cx, yy(py - (forged ? 1 : 0)), 3, 0, TAU); g.fillStyle = C.edge; g.fill();
        g.fillStyle = '#6f7a82'; const hw = L.step * 0.16; for (const o of [-1, 1]) { const wx = cx + o * hw * 1.25 - hw * 0.4; g.fillRect(wx, Math.min(yy(pin + 5), yy(-pin * 0.7 - 6)), hw * 0.8, Math.abs(pin + 5 + pin * 0.7 + 6)); }
        g.fillStyle = C.metal; g.fillRect(cx - hw * 1.2, yy(pin) - 4, hw * 2.4, 8);

        // dutos ate os coletores
        const inX = cx - w * 0.24, exX = cx + w * 0.24, exY = yy(L.railEx);
        if (pick.admissao === 'cornetas') {
          const h1 = L.railIn + 6; this.pipe([[inX, yy(ht)], [inX, yy(h1)]], 10, C.edge, C.cold, vIn * (0.4 + 0.6 * load));
          g.beginPath(); g.moveTo(inX - 5, yy(h1)); g.quadraticCurveTo(inX - 6, yy(h1 + 9), inX - 13, yy(h1 + 11)); g.lineTo(inX + 13, yy(h1 + 11)); g.quadraticCurveTo(inX + 6, yy(h1 + 9), inX + 5, yy(h1)); g.fillStyle = C.metal; g.fill();
        } else this.pipe([[inX, yy(ht)], [inX, yy(L.railIn - 9)]], 9, C.edge, C.cold, vIn * (0.4 + 0.6 * load));
        this.pipe([[exX, yy(ht)], [exX, exY]], 9, C.edge, C.hot, vEx * (lit ? 1 : 0.3));

        // cada escape que abre solta um pulso
        const wasA = this.prev ? this.prev[i] : a; this.now[i] = a;
        if (wasA < 132 && a >= 132 && a < 300 && this.puffs.length < 70) this.puffs.push({ b: L.vee ? b : (this.dual ? (p.cylinders[i].bank || 0) : 0), row: b, x: exX, s: 0, p: lit ? 0.45 + 0.55 * load : 0.25 });
      });
      // tubo coletor de escape
      const rx = L.x0 + L.step * 0.5, wob = pick.coletor === 'desigual';
      this.pipe([[rx, yy(L.railEx)], [L.x1 + 34, yy(L.railEx)]], pick.coletor === 'longo' ? 19 : 15, wob ? '#7d6a58' : '#6d625a', C.hot, this.tm.rpm > 1 ? 0.35 : 0);
    });
    this.prev = this.now; this.now = [];
    const y0 = L.crankY - L.top - 6 - L.head - 16, hh = L.head + 18;
    g.fillStyle = C.metal2; g.fillRect(L.x0 - 24, L.crankY - 3, 24, 6);
    this.zone('pistoes', L.x0, L.crankY - L.top, L.w, L.vee ? L.top * 2 : L.top + L.r);
    this.zone('comando', L.x0, y0, L.w, hh); if (L.vee) this.zone('comando', L.x0, L.crankY + L.top + 6, L.w, hh);
    this.zone('coletor', L.x0, L.crankY - L.railEx - 9, L.w + 40, 18); if (L.vee) this.zone('coletor', L.x0, L.crankY + L.railEx - 9, L.w + 40, 18);
  }

  /* ---------------- rotativo ---------------- */
  rotary(cyc, was) {
    const { g, L, p, load } = this, R = 74, e = 12, cy = 200, lit = this.tm.running && !this.tm.fuelCut;
    [0, 1].forEach((i) => {
      const cx = L.x0 + 100 + i * 200, th = ((this.deg - p.cylinders[i].fireAngle) * Math.PI / 180);
      // dutos: admissao em cima a esquerda, escape embaixo a esquerda
      this.pipe([[cx - 58, this.inY + 8], [cx - 58, cy - 34]], 15, C.edge, C.cold, 0.3 + 0.6 * load);
      this.pipe([[cx - 58, cy + 34], [cx - 58, 330]], 17, '#6d625a', C.hot, lit ? 0.8 : 0.2);
      const shell = (k) => { g.beginPath(); for (let a = 0; a <= 72; a++) { const q = a / 72 * TAU, x = (R + k) * Math.cos(q) + e * Math.cos(3 * q), y = (R + k) * Math.sin(q) + e * Math.sin(3 * q); g.lineTo(cx + y, cy + x); } g.closePath(); };
      shell(11); g.fillStyle = C.block; g.fill(); g.strokeStyle = C.edge; g.lineWidth = 1.5; g.stroke(); shell(0); g.fillStyle = C.blockIn; g.fill();
      const ox = cx + e * Math.sin(th), oy = cy - e * Math.cos(th), ra = th / 3, V = [0, 1, 2].map((k) => { const q = ra + k * TAU / 3; return [ox + R * Math.sin(q), oy - R * Math.cos(q)]; });
      // tres camaras: a cor diz em que tempo cada uma esta
      g.save(); shell(0); g.clip();
      V.forEach(([ax, ay], k) => {
        const [bx, by] = V[(k + 1) % 3], mx = (ax + bx) / 2 - cx, my = (ay + by) / 2 - cy, q = (Math.atan2(mx, -my) + TAU) % TAU;   // 0 em cima, horario
        const [fr, fg, fb] = this.fuel.flame, burn = q > 1.2 && q < 3.0;
        g.fillStyle = q > 4.6 || q < 0.35 ? `rgba(74,158,201,${0.35 + 0.3 * load})` : q <= 1.2 ? 'rgba(74,158,201,.65)' : burn && lit ? `rgba(${fr},${fg},${fb},${0.95 - (q - 1.2) * 0.32})` : `rgba(150,130,115,${lit ? 0.5 : 0.2})`;
        const ex = (ax + bx) / 2 - ox, ey = (ay + by) / 2 - oy, d = Math.hypot(ex, ey) || 1; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + ex / d * 90, ay + ey / d * 90); g.lineTo(bx + ex / d * 90, by + ey / d * 90); g.lineTo(bx, by); g.closePath(); g.fill();
      });
      g.restore();
      g.beginPath(); V.forEach(([ax, ay], k) => { const [bx, by] = V[(k + 1) % 3], mx = (ax + bx) / 2, my = (ay + by) / 2; if (!k) g.moveTo(ax, ay); g.quadraticCurveTo(mx + (mx - ox) * 0.42, my + (my - oy) * 0.42, bx, by); }); g.closePath();
      g.fillStyle = this.pick.pistoes === 'original' ? '#a7b0b6' : '#d5dadd'; g.fill(); g.strokeStyle = '#5b656c'; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); g.arc(ox, oy, 29, 0, TAU); g.fillStyle = C.blockIn; g.fill(); g.beginPath(); g.arc(ox, oy, 25, 0, TAU); g.fillStyle = C.metal2; g.fill(); g.beginPath(); g.arc(cx, cy, 11, 0, TAU); g.fillStyle = C.metal; g.fill();
      const a = (((this.deg - p.cylinders[i].fireAngle) % 360) + 360) % 360, wasA = this.prev ? this.prev[i] : a; this.now[i] = a;
      if (wasA > 300 && a < 60 && this.puffs.length < 70) this.puffs.push({ b: this.dual ? i : 0, row: 0, x: cx - 58, s: 0, p: lit ? 0.5 + 0.5 * load : 0.25 });
      if (lit && a < 24) { g.fillStyle = '#fff'; for (const o of [-14, 14]) { g.beginPath(); g.arc(cx + R - e + 1, cy + o, 3, 0, TAU); g.fill(); } }
    });
    this.prev = this.now; this.now = [];
    this.pipe([[L.x0 + 34, 330], [L.x1 + 34, 330]], this.pick.coletor === 'longo' ? 19 : 15, '#6d625a', C.hot, this.tm.rpm > 1 ? 0.35 : 0);
    this.zone('pistoes', L.x0, 106, L.w, 188); this.zone('comando', L.x0 + 20, this.inY + 10, L.w - 20, 40); this.zone('coletor', L.x0, 302, L.w + 34, 40);
  }

  /* ---------------- gas saindo ---------------- */
  exhaust(dt) {
    const { g, L, p, pick, tm, t } = this, on = tm.rpm > 1 ? 0.35 + 0.4 * this.load : 0, turbo = p.turbo.enabled, wall = '#6d625a';
    const yRow = (b) => (t.rotary ? 330 : L.crankY + (b ? 1 : -1) * L.railEx), rows = L.vee && !t.rotary ? [0, 1] : [0];
    const units = turbo ? (p.turbo.count > 1 ? 2 : 1) : 0, R = clamp(20 + p.turbo.torqueGain * 6.5, 26, 38) * (units > 1 ? 0.82 : 1);
    // onde cada turbina fica
    const ty = units > 1 ? (rows.length > 1 ? [L.midY - 74, L.midY + 74] : [L.midY - 50, L.midY + 50]) : [L.midY];
    const pathOf = (row, bank) => {
      const y = yRow(row), out = L.pipeY[Math.min(bank, L.pipeY.length - 1)], pts = [[L.x1 + 34, y]];
      if (units) { const u = units > 1 ? (rows.length > 1 ? row : bank || 0) : 0; pts.push([L.tx - R * 1.2, ty[u]], [L.tx + R * 0.6, ty[u]]); }
      pts.push([L.catX - 46, out], [L.end - (L.side ? 16 : 0), out]); if (L.side) pts.push([L.end, out + 34]);
      return pts;
    };
    for (const row of rows) for (const b of (rows.length > 1 ? [row] : L.pipeY.map((_, i) => i))) this.pipe(pathOf(row, b), 17, wall, C.hot, on);
    if (units > 1 && rows.length === 1 && L.pipeY.length === 1) this.pipe(pathOf(0, 0).map((q, i) => (i === 1 || i === 2 ? [q[0], ty[1]] : q)), 17, wall, C.hot, on);
    this.zone('escape', L.catX + 46, Math.min(...L.pipeY) - 18, L.end - L.catX - 40, Math.max(...L.pipeY) - Math.min(...L.pipeY) + 36 + (L.side ? 28 : 0));
    this.tags.escape = [L.side ? L.end + 40 : L.end - 34, Math.max(...L.pipeY) + (L.side ? 52 : 32)];

    // pulsos viajando, do cilindro a ponteira
    for (const f of this.puffs) {
      f.s += dt * (170 + 420 * this.rn);
      const y = yRow(f.row), pts = [[f.x, y], ...pathOf(f.row, L.vee ? f.row : f.b)]; let left = f.s, pos = null;
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (left <= d) { const k = left / d; pos = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; break; } left -= d; }
      if (!pos) { f.dead = true; continue; }
      const cool = clamp(f.s / 900, 0, 1); g.globalAlpha = f.p * (1 - 0.6 * cool); g.fillStyle = cool < 0.45 ? '#ffb27a' : '#cdb8aa'; g.beginPath(); g.arc(pos[0], pos[1], 5.5 - 1.8 * cool, 0, TAU); g.fill(); g.globalAlpha = 1;
    }
    this.puffs = this.puffs.filter((f) => !f.dead);

    // turbina (quente) e compressor (frio) no mesmo eixo
    for (let u = 0; u < units; u++) {
      const x = L.tx, y = ty[u], cy = units > 1 ? (u ? y - R * 0.2 : y - R * 0.2) : y;
      for (const [ox, tone, d, nb] of [[-R * 0.92, C.hot, 1, 9], [R * 0.92, C.cold, 1, 6]]) {
        g.beginPath(); g.arc(x + ox, cy, R, 0, TAU); g.fillStyle = C.block; g.fill(); g.strokeStyle = tone; g.lineWidth = 2.5; g.stroke();
        g.beginPath(); g.arc(x + ox, cy, R * 0.74, 0, TAU); g.fillStyle = C.dark; g.fill(); this.rotorWheel(x + ox, cy, R * 0.72, nb, C.metal, d);
      }
      this.pipe([[x + R * 0.92, cy - R * 0.9], [x + R * 0.92, u ? cy - R * 1.2 : 50]], 13, C.edge, C.cold, this.load);
      this.zone('turbo', x - R * 2, cy - R, R * 4, R * 2);
      if (!u) this.tags.turbo = [x, cy - R - 13 < 70 ? cy + R + 16 : cy + R + 16];
      // alivio: o ar que sobra quando o pe sai
      if (!u && tm.valve > 0.05) { g.strokeStyle = C.cold; g.lineWidth = 2; g.globalAlpha = clamp(tm.valve, 0, 1); for (let k = -3; k <= 3; k++) { const q = -Math.PI / 2 + k * 0.22, l = 14 + 12 * Math.random(); g.beginPath(); g.moveTo(x + 64 + Math.cos(q) * 8, 32 + Math.sin(q) * 8); g.lineTo(x + 64 + Math.cos(q) * l, 32 + Math.sin(q) * l); g.stroke(); } g.globalAlpha = 1; }
    }

    // catalisador e abafador
    const cat = t.noCat ? pick.catalisador === 'rua' : pick.catalisador !== 'sem', sport = pick.catalisador === 'esportivo';
    for (const y of L.pipeY) {
      const cw = 58, ch = 34;
      if (cat) {
        this.box(L.catX - cw / 2, y - ch / 2, cw, ch, 9, C.block, C.metal2); g.strokeStyle = '#c9a77c'; g.lineWidth = 1; const st = sport ? 7 : 4;
        for (let q = -ch / 2 + 5; q < ch / 2 - 3; q += st) { g.beginPath(); g.moveTo(L.catX - cw / 2 + 7, y + q); g.lineTo(L.catX + cw / 2 - 7, y + q); g.stroke(); }
      }
      const kind = pick.abafador, mw = L.mufW, mh = kind === 'silencioso' ? 62 : kind === 'esportivo' ? 40 : 52, x = L.mufX;
      if (kind !== 'direto') {
        const hh = this.dual ? Math.min(mh, 62) : mh; this.box(x, y - hh / 2, mw, hh, 12, C.block, C.metal2);
        if (kind === 'esportivo') { g.strokeStyle = C.metal; g.lineWidth = 2; g.setLineDash([3, 5]); for (const o of [-7, 7]) { g.beginPath(); g.moveTo(x + 6, y + o); g.lineTo(x + mw - 6, y + o); g.stroke(); } g.setLineDash([]); }
        else { g.fillStyle = C.metal2; const nb = kind === 'silencioso' ? 4 : 3; for (let k = 1; k < nb; k++) g.fillRect(x + mw * k / nb - 1.5, y + (k % 2 ? -hh / 2 + 4 : -4), 3, hh / 2); }
      }
      // ponteira
      if (!L.side) this.box(L.end - 8, y - 12, 22, 24, 4, C.metal, C.edge);
      if (tm.rpm > 1) { g.fillStyle = '#cdb8aa'; for (let k = 0; k < 3; k++) { const q = ((this.flow * 0.012 + k / 3) % 1); g.globalAlpha = 0.28 * (1 - q) * (0.4 + this.load); g.beginPath(); g.arc((L.side ? L.end + 6 : L.end + 14) + q * (L.side ? 10 : 24), (L.side ? y + 40 + q * 26 : y), 3 + q * 8, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    }
    const ya = Math.min(...L.pipeY), yz = Math.max(...L.pipeY);
    this.zone('catalisador', L.catX - 32, ya - 20, 64, yz - ya + 40); this.zone('abafador', L.mufX, ya - 32, L.mufW, yz - ya + 64);
    this.tags.catalisador = [L.catX, ya - 34]; this.tags.abafador = [L.mufX + L.mufW / 2, ya - 48];
  }

  /* ---------------- combustivel ---------------- */
  fuelTank() {
    const { g, L } = this, x = 50, y = L.vee || this.t.rotary ? 306 : 132, w = 84, h = 58, wave = this.tm.rpm > 1 ? Math.sin(this.flow * 0.05) * 1.5 : 0;
    this.box(x, y, w, h, 9, C.block, C.edge); g.save(); g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 6); g.clip();
    g.fillStyle = this.fuel.color; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, y + 22 + wave); g.quadraticCurveTo(x + w / 2, y + 20 - wave * 2, x + w, y + 22 - wave); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); g.restore(); g.globalAlpha = 1;
    const tx = L.x0 - 6, ty = this.t.rotary ? 150 : L.vee ? L.crankY + L.top + 14 : L.crankY - L.top - 14;
    g.strokeStyle = this.fuel.color; g.lineWidth = 2.5; g.setLineDash(this.load > 0.01 ? [7, 5] : []); g.lineDashOffset = -this.flow * 0.4;
    g.beginPath(); g.moveTo(x + w, y + h / 2); g.lineTo(L.x0 - 52, y + h / 2); g.lineTo(L.x0 - 52, ty); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
    this.zone('combustivel', x, y, w, h); this.tags.combustivel = [x + w / 2, y + h + 15];
  }

  tags = {}; now = [];
  labels(sel) {
    const { g } = this; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 13px "Bahnschrift","DIN Alternate","Franklin Gothic Medium",sans-serif';
    const short = { admissao: 'Admissão', turbo: this.p.whine.enabled ? 'Compressor' : 'Turbo', catalisador: 'Catalisador', abafador: 'Abafador', escape: 'Saída', combustivel: this.t.diesel ? 'Diesel' : 'Combustível', cambio: 'Câmbio' };
    const has = { turbo: this.p.turbo.enabled || this.p.whine.enabled };
    for (const [id, txt] of Object.entries(short)) { if (has[id] === false) continue; const q = this.tags[id]; if (!q) continue; g.fillStyle = id === sel || id === this.hover ? C.ink : C.mute; g.fillText(txt, q[0], q[1]); }
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--tab').trim() || C.hot;
    for (const z of this.zones) {
      if (z.id !== sel && z.id !== this.hover) continue;
      g.strokeStyle = z.id === sel ? accent : '#ffffff55'; g.lineWidth = z.id === sel ? 2 : 1.5; g.beginPath(); g.roundRect(z.x - 4, z.y - 4, z.w + 8, z.h + 8, 8); g.stroke();
    }
  }
}
