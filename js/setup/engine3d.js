/*
 * engine3d.js - o motor da oficina em 3D, serrado ao meio como os de museu
 * (a face do corte e pintada de vermelho).
 *
 * Tudo sai do perfil e da montagem: cilindros, angulo das bancadas, ordem de
 * ignicao e pecas. O movimento e o giro real em camera lenta (1/25). As
 * queimas iluminam o metal em volta, e o calor de cada uma desce pelo
 * coletor ate a ponteira.
 */
import { traits, chosen, PARTS, fuelLook, boosted } from './parts.js';
import { Renderer, MATS as M, T, S, RX, RY, RZ, mul, apply, look, persp, xf, join, lathe, cyl, rod, box, extrude, ring, smoothPath, tube, gear, wheel } from './gl.js';

const TAU = Math.PI * 2, SLOW = 25;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lin = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);
const circle = (r, n = 28) => Array.from({ length: n }, (_, k) => [Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r]);
const onX = (g) => xf(g, RY(Math.PI / 2));   // peca desenhada em xy passa a olhar para x
const GROUND = -1.02;

/** rotor de lobulos do compressor mecanico, deitado em x e torcido */
function lobes(n, r, len, twist) {
  const g = { p: [], n: [], s: [], i: [] }, A = 42, L = 12;
  for (let q = 0; q <= L; q++) for (let a = 0; a <= A; a++) {
    const th = a / A * TAU, rr = r * (0.72 + 0.28 * Math.cos(n * th)), f = th + twist * q / L, d = -0.28 * n * Math.sin(n * th) * r;
    g.p.push((q / L - 0.5) * len, Math.cos(f) * rr, Math.sin(f) * rr);
    const nx = Math.cos(f) * rr + Math.sin(f) * d, nz = Math.sin(f) * rr - Math.cos(f) * d, l = Math.hypot(nx, nz) || 1; g.n.push(0, nx / l, nz / l); g.s.push(0);
    if (q < L && a < A) { const k = q * (A + 1) + a; g.i.push(k, k + 1, k + A + 2, k, k + A + 2, k + A + 1); }
  }
  return g;
}

/** poe uma peca de eixo Y em `at`, apontando para `d`; o X dela fica deitado */
function aim(at, d) {
  const l = Math.hypot(...d), [a, b, c] = d.map((v) => v / l), h = Math.hypot(a, c) || 1, x = [c / h, 0, -a / h], z = [x[1] * c - x[2] * b, x[2] * a - x[0] * c, x[0] * b - x[1] * a];
  return [...x, 0, a, b, c, 0, ...z, 0, ...at, 1];
}
/** duto que muda de secao: [[y, meia largura, meia altura, quina]]; quina 2 = redondo, 6 = quase retangulo */
function duct(secs, N = 44) {
  const g = { p: [], n: [], s: [], i: [] }, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  secs.forEach(([y, a, b, k], q) => {
    for (let j = 0; j <= N; j++) {
      const t = j / N * TAU, u = pw(Math.cos(t), 2 / k), v = pw(Math.sin(t), 2 / k), nx = pw(u, k - 1) / a, nz = pw(v, k - 1) / b, l = Math.hypot(nx, nz) || 1;
      g.p.push(u * a, y, v * b); g.n.push(nx / l, 0, nz / l); g.s.push(0);
      if (q && j < N) { const m = q * (N + 1) + j; g.i.push(m - N - 1, m, m + 1, m - N - 1, m + 1, m - N); }
    }
  });
  return g;
}

export class Engine3D {
  constructor(canvas, labels, onPick) {
    this.r = new Renderer(canvas); this.c = canvas; this.lab = labels; this.onPick = onPick;
    this.yaw = this.yawT = 0.30; this.pitch = this.pitchT = 0.30; this.deg = 0; this.time = 0; this.wheelA = 0; this.gearA = 0; this.pops = 0; this.bang = 0; this.pts = []; this.hover = null;
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: this.yawT, pitch: this.pitchT, far: false }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) { this.hover = this.at(e); canvas.style.cursor = this.hover ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.far = true;
      if (drag.far) { this.yawT = clamp(drag.yaw - dx * 0.005, -0.75, 0.95); this.pitchT = clamp(drag.pitch + dy * 0.004, 0.04, 0.85); canvas.style.cursor = 'grabbing'; }
    });
    canvas.addEventListener('pointerup', (e) => { if (drag && !drag.far) { const id = this.at(e); if (id) this.onPick(id); } drag = null; });
    canvas.addEventListener('pointerleave', () => { this.hover = null; });
    canvas.addEventListener('dblclick', () => { this.yawT = 0.30; this.pitchT = 0.30; });
  }

  set(base, setup, profile) {
    this.p = profile; this.t = traits(base); this.pick = {};
    for (const part of PARTS) this.pick[part.id] = chosen(part, base, setup).id;
    this.fuel = fuelLook(base, setup); this.boost = boosted(this.t, setup);
    this.dual = profile.exhaust.banks > 1 && profile.cylinders.some((c) => c.bank === 1);
    this.build();
  }

  /* ================= montagem ================= */
  build() {
    this.r.free(); this.bag = new Map(); this.stat = []; this.anchor = {}; this.boxes = {}; this.runs = []; this.mains = []; this.prev = null;
    const { p, t } = this, n = p.cylinders.length, rows = [[], []];
    p.cylinders.forEach((c, i) => rows[t.vee && (c.bank || 0) ? 1 : 0].push(i));
    const per = Math.max(rows[0].length, rows[1].length);
    this.x0 = -2.75;
    if (t.rotary) { this.w = 3.3; this.xE = this.x0 + this.w; this.yPl = 1.95; this.zPl = -0.2; }
    else {
      const s = this.s = clamp(3.65 / per, 0.66, 0.86); this.w = s * per; this.xE = this.x0 + this.w;
      this.R = s * 0.375; this.cr = 0.25; this.L = t.vee ? 0.72 : 0.84; this.slim = this.pick.pistoes === 'giro'; this.crown = this.slim ? 0.13 : 0.16;
      this.yD = this.cr + this.L + this.crown + 0.02; this.hh = 0.42; this.y0 = 0.40; this.yCam = this.yD + this.hh + 0.14;
      this.lift = { manso: 0.85, esportivo: 1.15, bravo: 1.35 }[this.pick.comando] || 1;
      this.banks = t.vee ? [{ row: rows[0], f: -0.72, iz: 1 }, { row: rows[1], f: 0.72, iz: -1 }] : [{ row: rows[0], f: 0, iz: -1 }];
      this.banks.forEach((b) => { b.m = RX(b.f); b.xs = b.row.map((_, k) => this.x0 + s * (k + 0.5) + (t.vee ? (b.iz > 0 ? -0.05 : 0.05) : 0)); });
      this.yPl = t.vee ? 1.98 : this.yD + 0.98; this.zPl = t.vee ? -0.05 : -0.62;
    }
    this.floor = t.rotary ? -0.55 : -0.50;
    if (t.rotary) this.rotaryBlock(); else { this.banks.forEach((b) => this.block(b)); this.crankcase(); this.moving(); }
    this.gearbox(); this.intake(); this.exhaust(); this.fuelCell();
    this.add(null, null, null);   // despeja os lotes
    this.gas = this.r.mesh(lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 24)); this.ball = this.r.mesh(lathe(Array.from({ length: 13 }, (_, k) => { const a = -Math.PI / 2 + k / 12 * Math.PI; return [Math.cos(a), Math.sin(a)]; }), 20));
    this.ground = this.r.mesh({ p: [-14, GROUND, -7, 16, GROUND, -7, 16, GROUND, 9, -14, GROUND, 9], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], s: [0, 0, 0, 0], i: [0, 1, 2, 0, 2, 3] });
    this.makeLabels();
  }

  /** acumula geometria parada em lotes por material e peca */
  add(mat, part, g, m) {
    if (mat === null) {
      for (const { mat: a, part: b, list, extra } of this.bag.values()) { const mesh = this.r.mesh(join(list)); this.stat.push({ mesh, m: T(0, 0, 0), mat: a, part: b, ...extra }); }
      this.bag.clear(); return;
    }
    const k = Object.keys(M).find((q) => M[q] === mat) + '|' + part; if (!this.bag.has(k)) this.bag.set(k, { mat, part, list: [], extra: {} });
    const q = m ? xf(g, m) : g; this.bag.get(k).list.push(q); this.grow(part, q);
  }
  /** peca parada com brilho proprio (tubos quentes) */
  solo(mat, part, g, extra) { const it = { mesh: this.r.mesh(g), m: T(0, 0, 0), mat, part, ...extra }; this.stat.push(it); this.grow(part, g); return it; }
  grow(part, g) {
    if (!part) return; const b = this.boxes[part] ||= [[9, 9, 9], [-9, -9, -9]];
    for (let k = 0; k < g.p.length; k += 3) for (let j = 0; j < 3; j++) { const v = g.p[k + j]; if (v < b[0][j]) b[0][j] = v; if (v > b[1][j]) b[1][j] = v; }
  }

  block(b) {
    const { x0, w, y0, yD, hh, R, s } = this, h = yD - y0, m = b.m, D = 0.52, xm = x0 + w / 2, pad = 0.09, P = (g, x, y, z) => xf(g, mul(m, T(x, y, z)));
    const mat = this.t.diesel ? M.iron : M.cast, add = (a, q, g, x, y, z) => this.add(a, q, P(g, x, y, z));
    // corpo: costas, topos e nervuras de fundicao
    add(mat, null, box(w + pad * 2, h, 0.10), xm, y0 + h / 2, -D + 0.05); for (const sx of [-1, 1]) add(mat, null, box(0.10, h, D - 0.02), xm + sx * (w / 2 + pad - 0.05), y0 + h / 2, -D / 2 - 0.01);
    for (let k = 0; k <= b.row.length; k++) add(mat, null, box(0.05, h, 0.05), clamp(x0 + s * k, x0 - 0.04, x0 + w + 0.04), y0 + h / 2, -D - 0.02);
    // face serrada: vermelho entre os cilindros, com a camisa d'agua aberta
    const cuts = [x0 - pad, ...b.xs.flatMap((x) => [x - R - 0.022, x + R + 0.022]), x0 + w + pad];
    for (let k = 0; k < cuts.length; k += 2) {
      const a = cuts[k], c = cuts[k + 1]; if (c - a < 0.02) continue; add(M.cut, null, box(c - a, h, 0.5, 0.004), (a + c) / 2, y0 + h / 2, -0.25);
      if (c - a > 0.07) add(M.pit, null, box(Math.min(0.055, (c - a) * 0.42), h * 0.52, 0.012, 0.004), (a + c) / 2, yD - h * 0.33, 0);
    }
    for (const x of b.xs) { add(M.alu, null, lathe([[R + 0.004, y0], [R + 0.004, yD]], 26, Math.PI, TAU, true), x, 0, 0); add(M.steel, null, join([[Math.PI, -1], [0, 1]].map(([, q]) => xf(box(0.022, h, 0.03, 0.003), T(q * (R + 0.013), y0 + h / 2, -0.012)))), x, 0, 0); }
    // cabecote
    add(M.cast, 'comando', box(w + pad * 2, hh, 0.09), xm, yD + hh / 2, -D + 0.05); for (const sx of [-1, 1]) add(M.cast, 'comando', box(0.09, hh, D), xm + sx * (w / 2 + pad - 0.045), yD + hh / 2, -D / 2);
    add(M.cut, 'comando', box(w + pad * 2, hh, 0.30, 0.004), xm, yD + hh / 2 + 0.012, -0.16); add(M.dark, null, box(w + pad * 2 + 0.02, 0.022, D + 0.01, 0.004), xm, yD + 0.004, -D / 2 + 0.01);
    b.xs.forEach((x) => {
      add(M.pit, null, extrude([[-R * 0.92, 0.012], [R * 0.92, 0.012], [R * 0.62, 0.075], [0, 0.115], [-R * 0.62, 0.075]], 0.02), x, yD + 0.004, 0);
      for (const o of [-1, 1]) { add(M.pit, null, box(0.125, 0.30, 0.02, 0.004), x + o * R * 0.46, yD + 0.24, 0); add(M.brass, null, lathe([[0.030, 0], [0.030, 0.13]], 12), x + o * R * 0.46, yD + 0.20, 0); }
      if (this.t.diesel) { add(M.brass, 'combustivel', lathe([[0, 0], [0.012, 0.02], [0.030, 0.10], [0.030, 0.30], [0.045, 0.30], [0.045, 0.50], [0, 0.52]], 14), x, yD + 0.03, 0.02); }
      else { add(M.steel, null, lathe([[0, 0], [0.018, 0.01], [0.026, 0.05], [0.026, 0.12], [0.040, 0.12], [0.040, 0.18], [0, 0.18]], 14), x, yD + 0.05, 0.02); add(M.chrome, null, lathe([[0.022, 0], [0.022, 0.16], [0, 0.17]], 14), x, yD + 0.23, 0.02); }
    });
    for (let k = 0; k <= b.row.length; k++) add(M.cast, 'comando', box(0.07, 0.17, 0.22), clamp(x0 + s * k, x0 - 0.03, x0 + w + 0.03), yD + hh + 0.085, -0.06);
    this.grow('comando', P(box(w, 0.4, 0.3), xm, this.yCam - 0.1, 0)); this.grow('pistoes', P(box(w, h, 0.5), xm, y0 + h / 2, 0));
    this.anchor.comando ||= apply(m, [x0 - 0.42, this.yCam + 0.16, 0]);
  }

  crankcase() {
    const { x0, w } = this, xm = x0 + w / 2, vee = this.t.vee, zb = vee ? -0.60 : -0.52, y1 = vee ? 0.24 : 0.42, y2 = -0.44, mat = this.t.diesel ? M.iron : M.cast;
    this.add(mat, null, box(w + 0.18, y1 - y2, 0.09), T(xm, (y1 + y2) / 2, zb + 0.04)); this.add(M.cut, null, box(w + 0.20, 0.045, -zb + 0.12, 0.004), T(xm, y2 - 0.02, zb / 2 + 0.06)); this.add(M.dark, null, box(w + 0.16, 0.05, 0.9), T(xm, y2 - 0.062, zb / 2 + 0.05));
    for (const sx of [-1, 1]) { this.add(M.cut, null, box(0.05, y1 - y2, 0.03, 0.004), T(xm + sx * (w / 2 + 0.065), (y1 + y2) / 2, 0.0)); this.add(mat, null, box(0.05, y1 - y2, -zb), T(xm + sx * (w / 2 + 0.065), (y1 + y2) / 2, zb / 2 - 0.02)); }
    const per = Math.round(w / this.s); for (let k = 0; k <= per; k++) this.add(mat, null, box(0.045, 0.62, 0.30), T(clamp(x0 + this.s * k, x0 + 0.02, x0 + w - 0.02), y2 + 0.31, zb + 0.18));
    this.oil = this.r.mesh(box(w + 0.10, 0.07, -zb - 0.02, 0.004)); this.oilM = T(xm, y2 + 0.045, zb / 2 + 0.03);
    this.add(M.steel, null, rod(0.082, w + 0.52, 26), T(xm - 0.02, 0, 0)); this.anchor.pistoes = [x0 + w * 0.5, -0.80, 0.55];
  }

  /** pecas que se mexem */
  moving() {
    const { R, L, r } = this, forged = this.pick.pistoes !== 'original', sk = this.slim ? -0.10 : -0.21, c = this.crown, q = R - 0.006, prof = [[q - 0.04, sk], [q - 0.004, sk], [q, sk + 0.02]];
    let y = c - 0.135; for (let k = 0; k < 3; k++) { prof.push([q, y], [q - 0.026, y], [q - 0.026, y + 0.014], [q, y + 0.014]); y += 0.036; } prof.push([q, c - 0.012], [q - 0.012, c], [R * 0.62, c], [R * 0.52, c - 0.022], [0, c - 0.022]);
    this.piston = r.mesh(join([lathe(prof, 34)])); this.rings = r.mesh(join([0, 1, 2].map((k) => lathe([[R - 0.02, c - 0.133 + k * 0.036], [R + 0.001, c - 0.133 + k * 0.036], [R + 0.001, c - 0.123 + k * 0.036], [R - 0.02, c - 0.123 + k * 0.036]], 30)))); this.wrist = r.mesh(rod(0.046, R * 1.86, 18));
    const beam = forged ? join([xf(box(0.032, L - 0.17, 0.040, 0.006), T(0, L / 2 + 0.01, 0)), ...[-1, 1].map((o) => xf(box(0.085, L - 0.19, 0.022, 0.006), T(0, L / 2 + 0.01, o * 0.030)))]) : join([xf(box(0.026, L - 0.17, 0.085, 0.006), T(0, L / 2 + 0.01, 0)), ...[-1, 1].map((o) => xf(box(0.062, L - 0.18, 0.020, 0.006), T(0, L / 2 + 0.01, o * 0.042)))]);
    this.conrod = r.mesh(join([beam, onX(ring(circle(0.128), circle(0.080), 0.095)), xf(onX(ring(circle(0.080), circle(0.046), 0.085)), T(0, L, 0)), ...[-1, 1].map((o) => xf(cyl(0.020, 0.20, 10), T(0, 0.0, o * 0.118)))])); this.shell = r.mesh(onX(ring(circle(0.081), circle(0.074), 0.098)));
    // contrapeso: leque de um lado, moente do outro
    const web = []; for (let k = 0; k <= 10; k++) { const a = Math.PI / 2 - 1.25 + k / 10 * 2.5; web.push([Math.cos(a) * 0.105, this.cr + Math.sin(a) * 0.105]); } web.push([-0.125, 0.02]); for (let k = 0; k <= 14; k++) { const a = Math.PI + 0.32 + k / 14 * (Math.PI - 0.64); web.push([Math.cos(a) * 0.32, Math.sin(a) * 0.32]); } web.push([0.125, 0.02]);
    const W = onX(extrude(web, 0.062)); this.throwM = r.mesh(join([xf(W, T(-0.098, 0, 0)), xf(W, T(0.098, 0, 0))])); this.pinM = r.mesh(xf(rod(0.072, 0.16, 20), T(0, this.cr, 0)));
    // valvulas, molas e comando
    const vr = R * 0.42, st = this.yCam - 0.075 - this.yD; this.valve = r.mesh(lathe([[0, -0.006], [vr, -0.004], [vr, 0.010], [vr * 0.4, 0.035], [0.017, 0.075], [0.017, st], [0, st]], 20)); this.cap = r.mesh(join([xf(cyl(0.062, 0.022, 18), T(0, st - 0.035, 0))]));
    const h = []; for (let k = 0; k <= 72; k++) { const a = k / 72 * TAU * 5; h.push([Math.cos(a) * 0.050, k / 72, Math.sin(a) * 0.050]); } this.spring = r.mesh(tube(h.map(([x, y2, z]) => [x, y2 * 0.2, z]), 0.0095, 6)); this.springBase = this.yD + 0.33;
    const lobe = []; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, d = Math.max(0, Math.cos(a)) ** 3; lobe.push([Math.sin(a) * (0.070 + 0.052 * this.lift * d), Math.cos(a) * (0.070 + 0.052 * this.lift * d)]); } this.lobe = r.mesh(onX(extrude(lobe, 0.095, true))); this.camShaft = r.mesh(xf(rod(0.040, this.w + 0.30, 18), T(this.x0 + this.w / 2, 0, 0)));
    this.pulley = r.mesh(gear(30, 0.17, 0.07));
  }

  gearbox() {
    const { p, pick } = this, y = this.t.rotary ? 0.55 : 0, light = pick.volante === 'leve', xf0 = this.x0 - 0.30; this.gy = y;
    const f = light ? [xf(gear(84, 0.50, 0.05), T(0, 0, 0)), xf(rod(0.44, 0.028, 40), T(0.03, 0, 0))] : [gear(84, 0.52, 0.10), xf(rod(0.46, 0.09, 40), T(0.08, 0, 0))];
    this.fly = this.r.mesh(join(f)); this.flyHoles = light ? this.r.mesh(join(Array.from({ length: 9 }, (_, k) => xf(rod(0.062, 0.11, 14), T(0.0, Math.cos(k / 9 * TAU) * 0.32, Math.sin(k / 9 * TAU) * 0.32))))) : null; this.flyX = xf0; this.grow('volante', xf(join(f), T(xf0, y, 0))); this.anchor.volante = [xf0, y + 0.68, 0];
    this.clutch = this.r.mesh(join([xf(rod(0.36, 0.04, 36), T(0, 0, 0)), xf(rod(0.16, 0.10, 24), T(-0.05, 0, 0))]));
    const n = p.drivetrain.gearRatios.length, show = Math.min(6, n), straight = pick.cambio === 'retos' || (p.gearWhine.enabled && pick.cambio === 'original'), X0 = this.x0 - 1.98, W = 1.40, step = (W - 0.30) / show; this.gears = [];
    for (let k = 0; k < show; k++) {
      const idx = Math.round(k * (n - 1) / Math.max(1, show - 1)), a = 0.135 + 0.155 * k / Math.max(1, show - 1), b = 0.46 - a, x = X0 + W - 0.17 - step * (k + 0.5), za = Math.round(a * 92), zb = Math.round(b * 92), hx = straight ? 0 : 0.42;
      this.gears.push({ idx, x, a: this.r.mesh(gear(za, a + 0.018, step * 0.60, hx)), b: this.r.mesh(gear(zb, b + 0.018, step * 0.60, -hx * a / b)), k: za / zb });
    }
    this.gyA = y + 0.17; this.gyB = y - 0.29; const xm = X0 + W / 2, C = this.t.diesel ? M.iron : M.cast;
    this.add(C, 'cambio', box(W, 1.12, 0.08), T(xm, y - 0.05, -0.46)); this.add(C, 'cambio', box(W, 0.06, 0.50), T(xm, y + 0.50, -0.23)); this.add(C, 'cambio', box(W, 0.06, 0.50), T(xm, y - 0.62, -0.23)); for (const sx of [-1, 1]) { this.add(C, 'cambio', box(0.07, 1.16, 0.48), T(xm + sx * W / 2, y - 0.06, -0.24)); this.add(M.cut, 'cambio', box(0.072, 1.16, 0.02, 0.004), T(xm + sx * W / 2, y - 0.06, 0.005)); }
    this.add(M.cut, 'cambio', box(W, 0.062, 0.02, 0.004), T(xm, y + 0.50, 0.02)); this.add(M.cut, 'cambio', box(W, 0.062, 0.02, 0.004), T(xm, y - 0.62, 0.02)); for (let k = 1; k < 6; k++) this.add(C, 'cambio', box(0.035, 1.0, 0.05), T(X0 + W * k / 6, y - 0.05, -0.51));
    this.add(M.steel, 'cambio', rod(0.042, W + 0.42, 18), T(xm + 0.18, this.gyA, 0)); this.add(M.steel, 'cambio', rod(0.050, W + 0.42, 18), T(xm - 0.18, this.gyB, 0)); this.add(M.steel, 'cambio', gear(18, 0.10, 0.12), T(X0 - 0.30, this.gyB, 0)); this.anchor.cambio = [xm, y - 0.92, 0.3];
  }

  /* ---- ar ---- */
  intake() {
    const { p, pick, t, yPl, zPl, x0, xE, w } = this, turbo = p.turbo.enabled, blower = p.whine.enabled, horns = pick.admissao === 'cornetas', open = pick.admissao !== 'original' || t.openAir, xm = x0 + w / 2;
    this.air = [];
    const port = (b, x, k) => { const m = b.m, z = b.iz, q = (a, y, c) => apply(m, [x + a, this.yD + y, c]); return [q(-this.R * 0.46, 0.10, 0), q(-this.R * 0.46, 0.24, z * 0.03), q(-this.R * 0.46, 0.34, z * 0.22)]; };
    const ends = t.rotary ? [0, 1].map((k) => ({ s: [[this.x0 + 0.62 + k * 1.62, 0.95, 0], [this.x0 + 0.48 + k * 1.62, 1.12, 0.0], [this.x0 + 0.44 + k * 1.62, 1.30, -0.05]], x: this.x0 + 0.44 + k * 1.62 })) : this.banks.flatMap((b) => b.xs.map((x, k) => ({ s: port(b, x, k), x: x - this.R * 0.46 })));
    ends.forEach(({ s, x }, k) => {
      const last = s[s.length - 1];
      if (horns) {
        const e = t.vee ? [x, 1.62, last[2] * 0.42] : [x, this.yD + 0.78, -0.52]; this.add(M.alu, 'admissao', tube(smoothPath([...s, e], 6), 0.062, 14));
        const d = t.vee ? RX(last[2] > 0 ? 0.16 : -0.16) : RX(-0.42); this.add(M.gold, 'admissao', lathe([[0.062, 0], [0.066, 0.12], [0.085, 0.22], [0.125, 0.29], [0.140, 0.295], [0.128, 0.275], [0.078, 0.20], [0.056, 0.10], [0.056, 0]], 26), mul(T(...e), d)); this.air.push([e[0], e[1] + 0.32, e[2] - (t.vee ? 0 : 0.13)]);
      } else this.add(M.alu, 'admissao', tube(smoothPath([...s, [x, (last[1] + yPl) / 2 + 0.05, (last[2] + zPl) / 2 + (t.vee ? 0 : -0.06)], [x, yPl - 0.08, zPl]], 7), 0.060, 14));
    });
    if (horns) { this.anchor.admissao = [x0 + 0.1, yPl + 0.25, zPl]; return; }
    if (blower) {
      const y = yPl + 0.12, W = Math.min(w * 0.72, 1.9), bx = xm; this.bl = { y, x: bx };
      this.add(M.cast, 'turbo', box(W, 0.07, 0.60), T(bx, y - 0.24, zPl)); this.add(M.cast, 'turbo', box(W, 0.07, 0.60), T(bx, y + 0.24, zPl)); this.add(M.cast, 'turbo', box(W, 0.50, 0.06), T(bx, y, zPl - 0.29)); for (const o of [-1, 1]) { this.add(M.cast, 'turbo', box(0.09, 0.56, 0.62), T(bx + o * W / 2, y, zPl)); this.add(M.cut, 'turbo', box(0.09, 0.56, 0.02, 0.004), T(bx + o * W / 2, y, zPl + 0.315)); }
      for (let k = 0; k < 13; k++) this.add(M.cast, 'turbo', box(0.022, 0.05, 0.58), T(bx - W / 2 + 0.10 + k * (W - 0.2) / 12, y + 0.29, zPl)); this.add(M.dark, null, box(w * 0.94, 0.05, 0.40), T(xm, y - 0.29, zPl));
      this.lobA = this.r.mesh(lobes(3, 0.165, W - 0.12, 1.0)); this.lobB = this.r.mesh(lobes(3, 0.165, W - 0.12, -1.0)); this.blM = [T(bx, y + 0.02, zPl - 0.13), T(bx, y - 0.02, zPl + 0.145)];
      const px = xE + 0.22; this.add(M.steel, 'turbo', rod(0.035, px - bx - W / 2 + 0.05, 14), T((px + bx + W / 2) / 2, y, zPl)); this.beltX = px; this.belt = [[y, zPl, 0.10], [this.gy, 0, 0.19]]; const A = [], B = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI; A.push([Math.cos(a) * 0.105, Math.sin(a) * 0.105]); B.push([Math.cos(a + Math.PI) * 0.195, Math.sin(a + Math.PI) * 0.195]); }
      const tilt = Math.atan2(zPl, y - this.gy), loop = [...A.map(([c, s]) => [c, s]), ...B.map(([c, s]) => [c, s - Math.hypot(y - this.gy, zPl)])].map(([z, yy]) => { const Y = yy, Z = z; return [px, y + Y * Math.cos(tilt) - Z * Math.sin(tilt), zPl + Y * Math.sin(tilt) + Z * Math.cos(tilt)]; }); this.add(M.black, 'turbo', tube([...loop, loop[0]], 0.022, 8));
      this.anchor.turbo = [bx, y + 0.52, zPl]; this.grow('turbo', xf(box(W, 0.6, 0.6), T(bx, y, zPl)));
    } else {
      this.add(M.cast, 'admissao', join([xf(lathe([[0, -w / 2 - 0.02], [0.10, -w / 2 - 0.02], [0.165, -w / 2 + 0.06], [0.165, w / 2 - 0.06], [0.10, w / 2 + 0.02], [0, w / 2 + 0.02]], 28), RZ(-Math.PI / 2))]), T(xm, yPl, zPl));
      for (let k = 1; k < 6; k++) this.add(M.alu, 'admissao', xf(lathe([[0.166, -0.012], [0.174, -0.008], [0.174, 0.008], [0.166, 0.012]], 26), RZ(Math.PI / 2)), T(x0 + w * k / 6, yPl, zPl));
    }
    const left = [x0 - 0.02, yPl, zPl];
    if (!turbo) {
      const q = blower ? [this.bl.x - Math.min(w * 0.72, 1.9) / 2, this.bl.y, zPl] : left, e = [x0 - 0.85, q[1] - 0.05, zPl + 0.02]; this.add(M.dark, 'admissao', tube(smoothPath([q, [q[0] - 0.25, q[1], zPl], e], 6), 0.095, 18)); this.add(M.steel, 'admissao', rod(0.115, 0.10, 24), T(x0 - 0.18, q[1] - 0.005, zPl)); this.filter(e, -1, open);
    }
  }
  filter([x, y, z], dir, open) {
    if (open) { this.add(M.red, 'admissao', gear(34, 0.225, 0.44), T(x + dir * 0.26, y, z)); this.add(M.chrome, 'admissao', rod(0.150, 0.05, 26), T(x + dir * 0.50, y, z)); this.add(M.black, 'admissao', rod(0.205, 0.06, 26), T(x + dir * 0.03, y, z)); }
    else { this.add(M.black, 'admissao', box(0.62, 0.46, 0.60, 0.06), T(x + dir * 0.34, y, z)); this.add(M.dark, 'admissao', box(0.66, 0.035, 0.64, 0.01), T(x + dir * 0.34, y + 0.06, z)); this.add(M.black, 'admissao', rod(0.09, 0.30, 20), T(x + dir * 0.75, y - 0.06, z + 0.08)); }
    this.air.push([x + dir * 0.72, y, z]); this.airDir = dir; this.anchor.admissao = [x + dir * 0.3, y + 0.42, z];
  }

  /* ---- escape ---- */
  exhaust() {
    const { p, pick, t, xE, floor } = this, turbo = p.turbo.enabled, kind = pick.coletor, thick = kind === 'curto' ? 0.085 : 0.062, mat = kind === 'curto' ? M.hot : M.inox, two = turbo && p.turbo.count > 1, vee = t.vee;
    const zL = this.dual ? [0.66, -0.52] : [vee ? 0.42 : 0.40]; this.zL = zL; const hot = [];   // de onde sai cada linha principal
    const groups = t.rotary ? [{ z: 0.12, back: false, tubes: [0, 1].map((k) => ({ i: k, s: [[this.x0 + 0.60 + k * 1.62, 0.16, 0], [this.x0 + 0.46 + k * 1.62, 0.0, 0.02], [this.x0 + 0.48 + k * 1.62, -0.25, 0.10]] })) }]
      : this.banks.map((b) => { const z = -b.iz, front = z > 0; return { z: vee ? (front ? 1.02 : -1.05) : 0.47, back: !front, tubes: b.xs.map((x, k) => { const q = (a, y, c) => apply(b.m, [x + a, this.yD + y, c]), g = this.s / 2; return { i: b.row[k], s: front ? [q(this.R * 0.46, 0.10, 0), q(this.R * 0.50, 0.16, 0.14), q(g * 0.92, 0.08, 0.27), q(g, -0.14, 0.32), ...(vee ? [q(g, -0.42, 0.36)] : [[x + g, 0.55, 0.36], [x + g, 0.10, 0.40]])] : [q(this.R * 0.46, 0.10, 0), q(this.R * 0.46, 0.18, z * 0.2), q(g * 0.9, 0.12, z * 0.55), q(g, -0.25, z * 0.68)] }; }) }; });
    this.wheels = []; this.tips = []; this.mainOf = []; if (pick.ponteira === 'zoomies' && !t.rotary) return this.zoomies(groups, mat);
    groups.forEach((g, gi) => {
      const rail = [xE + 0.30, floor + (g.back ? 0.25 : 0.10), g.z]; g.end = rail;
      g.tubes.forEach((q, k) => {
        const last = q.s[q.s.length - 1], n = g.tubes.length, lane = kind === 'longo' ? (n - 1 - k) * 0.055 : 0, wob = kind === 'desigual' ? (k % 2 ? 0.17 : -0.02) : 0, rx = last[0] + 0.16;
        const pts = [...q.s, [rx, rail[1] + 0.03 + lane + wob * 0.5, g.z + wob * 0.6], [Math.max(rx + 0.12, last[0] + 0.40), rail[1] + lane + wob, g.z], ...(kind === 'desigual' && k % 2 ? [[(rx + xE) / 2, rail[1] - 0.10, g.z + 0.12]] : []), [xE + 0.12, rail[1] + lane * 0.4, g.z], rail].filter((v, a, all) => !a || a < q.s.length || v[0] > all[a - 1][0] + 0.02 || a === all.length - 1);
        const tb = tube(smoothPath(pts, 7), thick * (kind === 'desigual' && k % 2 ? 0.86 : 1), 14); const it = this.solo(mat, 'coletor', tb, { tint: kind === 'curto' ? 0 : 1, pulsCol: [1, 0.36, 0.08], puls: [] }); this.runs[q.i] = { it, len: tb.len, g: gi, hot: true };
      });
      this.add(M.inox, 'coletor', lathe([[0.075, -0.10], [0.115, 0], [0.105, 0.09]], 22), mul(T(rail[0] - 0.02, rail[1], rail[2]), RZ(-Math.PI / 2)));
      hot.push(rail);
    });
    this.anchor.coletor = t.rotary ? [this.x0 + 1.3, floor - 0.32, 0.3] : [this.x0 + 0.25, floor - 0.26, vee ? 1.05 : 0.6];

    const y = floor + 0.10, k0 = turbo ? clamp(0.80 + p.turbo.torqueGain * 0.16, 0.95, 1.30) * (two ? 0.84 : 1) : 1, line0 = xE + (turbo ? 1.62 : 1.05);
    const units = turbo ? (two ? (hot.length > 1 ? hot.map((h) => [h]) : [[hot[0]], [hot[0]]]) : [hot]) : null;
    if (units) {
      units.forEach((src, u) => {
        const c = two ? [xE + 1.12 + (u ? 0.10 : 0), u ? 1.02 : 0.52, u ? -0.72 : 0.62] : [xE + 1.12, 0.78, 0.18], inl = [c[0] - 0.30 * k0, c[1] - 0.42 * k0, c[2] + 0.06]; this.turbine(c, k0, u);
        src.forEach((h) => { const tb = tube(smoothPath([h, [h[0] + 0.24, h[1] + 0.02, h[2]], [inl[0] - 0.04, inl[1] - 0.22, (inl[2] + h[2]) / 2], inl], 8), 0.092, 16); const it = this.solo(M.inox, 'coletor', tb, { tint: 0.55, pulsCol: [1, 0.36, 0.08], puls: [] }); hot.forEach((q, gi) => { if (q === h) (this.mainOf[gi] ||= []).push({ it, len: tb.len, next: u }); }); });
        // downpipe ate a linha
        const L = zL[Math.min(u, zL.length - 1)], out = [c[0] - 0.52 * k0, c[1], c[2]]; (this.dual && !two ? zL : [L]).forEach((z, q) => { const tb = tube(smoothPath([out, [out[0] - 0.16, out[1] - 0.08, out[2] - 0.10 * (q ? 1 : -1)], [out[0] - 0.10, out[1] - 0.55, (out[2] + z) / 2 - 0.10], [c[0] - 0.05, y + 0.10, z], [line0, y, z]], 8), 0.098, 16); const it = this.solo(M.inox, 'escape', tb, { tint: 0.35, pulsCol: [1, 0.42, 0.14], puls: [] }); (this.downs ||= [])[u * 2 + q] = it; });
      });
    } else hot.forEach((h, gi) => { const z = zL[Math.min(gi, zL.length - 1)], go = this.dual && hot.length === 1 ? zL : [z]; go.forEach((zz) => { const tb = tube(smoothPath([h, [h[0] + 0.25, h[1], h[2]], [(h[0] + line0) / 2 + 0.10, (h[1] + y) / 2, (h[2] + zz) / 2], [line0, y, zz]], 8), 0.092, 16); const it = this.solo(M.inox, 'escape', tb, { tint: 0.5, pulsCol: [1, 0.38, 0.10], puls: [] }); (this.mainOf[gi] ||= []).push({ it, len: tb.len, next: -1 }); }); });

    // linha: catalisador, abafador, ponteira
    const side = pick.escape === 'lateral', cat = t.noCat ? pick.catalisador === 'rua' : pick.catalisador !== 'sem', sport = pick.catalisador === 'esportivo', muf = pick.abafador, exit = pick.ponteira, short = side || exit === 'boomtube' || exit === 'sidepipe'; const win = [2.95, 7.73];   // janela aberta para cima e para a camera
    for (const z of zL) {
      const cx = line0 + 0.42, mx = short ? line0 + 1.15 : line0 + 1.42, mw = short ? 0.60 : 1.12, end = short ? line0 + 1.72 : line0 + 2.95, out = z < 0 ? -1 : 1, pr = 0.080, X = (g, x) => mul(T(x, y, z), RZ(-Math.PI / 2));
      const seg = (a, b, part = 'escape') => { if (b - a > 0.03) this.add(M.inox, part, rod(pr, b - a, 20, 0.002), T((a + b) / 2, y, z)); };
      if (cat) {
        seg(line0 - 0.02, cx - 0.30); this.add(M.inox, 'catalisador', lathe([[pr, -0.36], [0.205, -0.20], [0.205, 0.20], [pr, 0.36]], 34, win[0], win[1]), X(0, cx)); for (const o of [-0.21, 0.21]) this.add(M.steel, 'catalisador', lathe([[0.206, -0.016], [0.222, -0.010], [0.222, 0.010], [0.206, 0.016]], 34, win[0], win[1]), X(0, cx + o));
        for (const o of sport ? [0] : [-0.095, 0.095]) this.add(sport ? M.gold : M.comb, 'catalisador', gear(sport ? 26 : 46, 0.186, sport ? 0.20 : 0.155), T(cx + o, y, z)); seg(cx + 0.30, muf === 'direto' ? end : mx - mw / 2);
      } else seg(line0 - 0.02, muf === 'direto' ? end : mx - mw / 2);
      if (muf !== 'direto') {
        const R = { original: 0.265, silencioso: 0.31, esportivo: 0.195, rua: 0.265, camaras: 0.27, glasspack: 0.150 }[muf] * (this.dual ? 0.92 : 1), body = lathe([[pr, -mw / 2 - 0.03], [R * 0.9, -mw / 2], [R, -mw / 2 + 0.05], [R, mw / 2 - 0.05], [R * 0.9, mw / 2], [pr, mw / 2 + 0.03]], 40, win[0], win[1]); this.add({ esportivo: M.chrome, glasspack: M.red }[muf] || M.steel, 'abafador', body, mul(X(0, mx), muf === 'camaras' ? S(0.74, 1, 1.22) : muf === 'glasspack' ? S(1) : S(0.92, 1, 1.12)));
        if (muf === 'camaras') {   // sem miolo: chapas em V jogam o som de um lado para o outro
          const L = mw * 0.24; for (const [k, a] of short ? [[-0.12, 1], [0.24, -1]] : [[-0.27, 1], [0.04, -1], [0.32, 1]]) for (const o of [-1, 1]) this.add(M.gold, 'abafador', box(L, 0.018, R * 1.9, 0.004), T(mx + mw * k, y + o * a * 0.055, z), RZ(o * a * 0.62));
          seg(mx + mw / 2, end); this.exit(M, exit, side, end, y, z, pr, out); this.marks(z === zL[0], cx, mx, end, y, z, short, out); continue;
        }
        this.add(M.inox, 'abafador', rod(0.062, mw * 0.94, 18, 0.002), T(mx, y, z)); const holes = []; for (let k = 0; k < Math.round(mw / 0.075); k++) for (let a = 0; a < 7; a++) holes.push(xf(cyl(0.011, 0.012, 7), mul(T(mx - mw * 0.44 + k * 0.075, y, z), RX(a / 7 * TAU + (k % 2) * 0.45), T(0, 0.062, 0)))); this.add(M.pit, 'abafador', join(holes));
        if (muf === 'esportivo' || muf === 'glasspack') this.add(M.comb, 'abafador', xf(lathe([[0.075, -mw * 0.43], [R * 0.86, -mw * 0.43], [R * 0.86, mw * 0.43], [0.075, mw * 0.43]], 26, win[0] - 0.35, win[1] + 0.35), RZ(-Math.PI / 2)), T(mx, y, z));
        else { const nb = muf === 'silencioso' ? 5 : 3; for (let k = 1; k <= nb; k++) this.add(M.steel, 'abafador', xf(lathe([[0.066, -0.010], [R * 0.95, -0.010], [R * 0.95, 0.010], [0.066, 0.010]], 32), RZ(-Math.PI / 2)), mul(T(mx - mw / 2 + mw * k / (nb + 1), y, z), S(1, 0.92, 1.12))); }
        seg(mx + mw / 2, end);
      }
      this.exit(M, exit, side, end, y, z, pr, out); this.marks(z === zL[0], cx, mx, end, y, z, short, out);
    }
    if (!cat) { this.grow('catalisador', xf(box(0.6, 0.3, 0.3), T(line0 + 0.42, y, zL[0]))); }
    if (muf === 'direto') this.grow('abafador', xf(box(1.0, 0.3, 0.3), T(line0 + (short ? 1.15 : 1.42), y, zL[0])));
  }

  /** nomes por cima da linha de escape */
  marks(first, cx, mx, end, y, z, short, out) {
    if (!first) return; const side = this.pick.escape === 'lateral'; this.anchor.catalisador = [cx, y + 0.46, z]; this.anchor.abafador = [mx, y + 0.52, z]; this.anchor.escape = [end + (side ? 0.3 : short ? -0.12 : -0.35), y + 0.38, z];
    if (!side) this.anchor.ponteira = short ? [end + 0.75, y + 0.44, z + 0.35 * out] : [end + 0.30, y + 0.44, z];
  }

  /** fim da linha: ponteira atras, ou um dos canos que saem do lado do carro */
  exit(M, kind, side, end, y, z, pr, out) {
    if (kind === 'boomtube') {   // o cano dobra para fora e abre numa boca chata, com duas divisorias
      const e = [end + 0.42, y - 0.03, z + 0.34 * out], d = [0.34, -0.06, 0.94 * out], m = aim(e, d), rim = 0.40;
      this.add(M.inox, 'ponteira', tube(smoothPath([[end - 0.02, y, z], [end + 0.16, y, z + 0.03 * out], [end + 0.33, y - 0.01, z + 0.16 * out], e], 7), pr, 20));
      this.add(M.inox, 'ponteira', duct([[-0.03, pr, pr, 2], [0.04, pr * 1.12, pr, 2.2], [0.20, 0.215, 0.076, 3.4], [0.28, 0.248, 0.070, 5], [rim, 0.250, 0.070, 6]]), m);
      this.add(M.chrome, 'ponteira', duct([[rim - 0.035, 0.254, 0.074, 6], [rim, 0.256, 0.076, 6], [rim + 0.008, 0.250, 0.070, 6], [rim, 0.240, 0.060, 6], [rim - 0.16, 0.238, 0.058, 6]]), m);
      for (const o of [-0.080, 0.080]) this.add(M.steel, 'ponteira', box(0.010, 0.15, 0.116, 0.002), m, T(o, rim - 0.085, 0)); this.add(M.pit, 'ponteira', box(0.47, 0.006, 0.114, 0.002), m, T(0, rim - 0.15, 0));
      const h = Math.hypot(...d); this.tips.push([...e.map((v, k) => v + d[k] / h * rim), ...d]); return;
    }
    if (kind === 'sidepipe') {   // corre ao longo da soleira, com protecao furada por fora
      const zz = z + 0.34 * out, a = end + 0.46, len = 1.18, b = a + len, r = 0.128, R = 0.158;
      this.add(M.chrome, 'ponteira', tube(smoothPath([[end - 0.02, y, z], [end + 0.12, y, z + 0.05 * out], [end + 0.30, y, zz - 0.05 * out], [a, y, zz]], 7), (q) => pr + (r - pr) * q * q, 20));
      this.add(M.chrome, 'ponteira', xf(lathe([[r, 0], [r, len], [r * 0.9, len + 0.05], [0.090, len + 0.10]], 32), RZ(-Math.PI / 2)), T(a, y, zz));
      const from = out > 0 ? -0.35 : Math.PI - 0.95, arc = 1.3 + Math.PI * 0.55, holes = []; this.add(M.steel, 'ponteira', xf(lathe([[R - 0.006, 0.05], [R, 0.06], [R, len - 0.06], [R - 0.006, len - 0.05]], 30, from, from + arc), RZ(-Math.PI / 2)), T(a, y, zz));
      for (let k = 0; k < 15; k++) for (let j = 0; j < 7; j++) { const q = from + arc * (j + 0.5 + (k % 2 ? 0.25 : -0.25)) / 7; holes.push(xf(cyl(0.017, 0.010, 10), mul(T(a + 0.11 + k * (len - 0.22) / 14, y, zz), RZ(-Math.PI / 2), RY(-q), T(R, 0, 0), RZ(-Math.PI / 2)))); }
      this.add(M.pit, 'ponteira', join(holes)); for (const o of [0.10, len - 0.10]) this.add(M.chrome, 'ponteira', xf(lathe([[R + 0.001, -0.014], [R + 0.008, -0.009], [R + 0.008, 0.009], [R + 0.001, 0.014]], 30, from, from + arc), RZ(-Math.PI / 2)), T(a + o, y, zz));
      const e = [b + 0.36, y - 0.05, zz + 0.16 * out], d = [0.78, -0.12, 0.60 * out], m = aim(e, d);
      this.add(M.chrome, 'ponteira', tube(smoothPath([[b + 0.08, y, zz], [b + 0.18, y, zz + 0.01 * out], e], 7), 0.092, 20)); this.add(M.chrome, 'ponteira', lathe([[0.092, -0.01], [0.100, 0], [0.100, 0.03], [0.092, 0.036], [0.082, 0.03], [0.080, -0.06]], 28), m); this.add(M.pit, 'ponteira', lathe([[0.002, -0.05], [0.081, -0.05]], 28), m);
      this.tips.push([...e, ...d]); return;
    }
      if (side) { const e = [end + 0.30, y - 0.04, z + 0.50]; this.add(M.inox, 'escape', tube(smoothPath([[end - 0.02, y, z], [end + 0.14, y, z + 0.06], e], 7), pr, 18)); this.add(M.chrome, 'escape', lathe([[0.088, 0], [0.100, 0.02], [0.105, 0.24], [0.098, 0.245], [0.088, 0.22], [0.080, 0.02]], 26), mul(T(e[0] - 0.02, e[1], e[2] - 0.03), RY(-0.42), RX(Math.PI / 2))); this.tips.push([e[0] + 0.10, e[1], e[2] + 0.22, 0.4, 0, 1]); }
      else { const len = this.muzzle(M, kind || 'original', mul(T(end - 0.04, y, z), RZ(-Math.PI / 2))); this.tips.push([end + len - 0.02, y, z, 1, 0, 0]); }
  }

  /** zoomies: cada cilindro tem o seu cano, varrido para tras e para cima. Nao ha coletor nem linha */
  zoomies(groups, mat) {
    for (const g of groups) {
      const out = g.back ? -1 : 1;
      g.tubes.forEach((q, k) => {
        const s = q.s.slice(0, 3), l = s[2], e = [l[0] + 0.86, l[1] + 0.34, l[2] + 0.66 * out], b = [l[0] + 0.52, l[1] - 0.02, l[2] + 0.52 * out], r = 0.074;
        const tb = tube(smoothPath([...s, [l[0] + 0.16, l[1] - 0.22, l[2] + 0.22 * out], b, e], 8), r, 18), d = [e[0] - b[0], (e[1] - b[1]) * 1.25, (e[2] - b[2]) * 0.8], m = aim(e, d);
        const it = this.solo(M.chrome, 'ponteira', tb, { tint: 1, pulsCol: [1, 0.36, 0.08], puls: [] }); this.runs[q.i] = { it, len: tb.len, g: 0, hot: true };
        this.add(M.chrome, 'ponteira', lathe([[r, -0.012], [r + 0.007, 0], [r + 0.004, 0.012], [r - 0.006, 0.006], [r - 0.010, -0.06]], 24), m); this.add(M.pit, 'ponteira', lathe([[0.002, -0.05], [r - 0.008, -0.05]], 24), m);
        this.tips.push([...e, ...d]); if (!g.back && k === g.tubes.length - 1) this.anchor.ponteira = [e[0] + 0.10, e[1] + 0.24, e[2]]; if (!g.back && !k) this.anchor.coletor = [l[0] + 0.1, l[1] - 0.50, l[2] + 0.2];
      });
    }
    this.grow('coletor', xf(box(this.w, 0.3, 0.3), T(this.x0 + this.w / 2, groups[0].tubes[0].s[2][1] - 0.2, groups[0].tubes[0].s[2][2])));
  }

  /** turbina quente a esquerda, compressor frio a direita, no mesmo eixo */
  turbine([x, y, z], k, u) {
    const p = this.p, snail = (r0, r1, rho) => { const c = []; for (let a = 0; a <= 34; a++) { const q = -0.5 * Math.PI + a / 34 * TAU * 0.93, rr = rho * (0.93 + 0.12 * a / 34); c.push([0, Math.cos(q) * rr, Math.sin(q) * rr]); } return tube(c, (q) => (r0 + (r1 - r0) * q) * k, 18); };
    const C = (g, dx) => xf(g, T(x + dx * k, y, z)), disc = (r, h) => xf(lathe([[0, -h], [r * k, -h], [r * k, h], [0, h]], 32), RZ(-Math.PI / 2));
    this.add(M.hot, 'turbo', C(snail(0.075, 0.150, 0.265 * k), -0.24)); this.add(M.hot, 'turbo', C(disc(0.27, 0.085 * k), -0.24)); this.add(M.hot, 'turbo', C(xf(lathe([[0.17 * k, 0], [0.165 * k, 0.20 * k], [0.195 * k, 0.20 * k], [0.195 * k, 0.25 * k], [0.12 * k, 0.25 * k]], 28), RZ(Math.PI / 2)), -0.32)); this.add(M.hot, 'turbo', C(box(0.20 * k, 0.24 * k, 0.24 * k), -0.28), T(0, -0.36 * k, 0.05));
    this.add(M.cast, 'turbo', C(xf(lathe([[0.20 * k, -0.15 * k], [0.11 * k, -0.09 * k], [0.11 * k, 0.09 * k], [0.21 * k, 0.15 * k]], 26), RZ(-Math.PI / 2)), 0.02)); this.add(M.brass, 'turbo', C(cyl(0.035 * k, 0.30 * k, 14), 0.02), T(0, 0.12 * k, 0));
    this.add(M.alu, 'turbo', C(snail(0.060, 0.128, 0.285 * k), 0.27)); this.add(M.alu, 'turbo', C(disc(0.24, 0.050 * k), 0.24)); this.add(M.alu, 'turbo', C(xf(lathe([[0.235 * k, 0], [0.190 * k, 0.07 * k], [0.180 * k, 0.24 * k], [0.196 * k, 0.24 * k], [0.205 * k, 0.07 * k], [0.25 * k, 0]], 34), RZ(-Math.PI / 2)), 0.29));
    this.wheels.push({ m: T(x + 0.30 * k, y, z), mesh: this.r.mesh(wheel(0.176 * k, 0.17 * k, 12, 0.75)), x: x + 0.30 * k, y, z, k });
    this.turboGlow = this.turboGlow || []; this.grow('turbo', C(box(1.1 * k, 0.9 * k, 0.8 * k), 0)); if (!u) this.anchor.turbo = [x + 0.1, y + 0.66 * k, z];
    // pressurizacao: sobe do caracol e volta para o coletor de admissao
    const top = [x + 0.27 * k, y + 0.34 * k, z + 0.16 * k], xe = this.xE + 0.02, Y = this.yPl, zp = this.zPl; const hose = tube(smoothPath([[top[0], y + 0.05, z + 0.30 * k], top, [top[0], Math.max(Y - 0.10, top[1] + 0.35), (z + zp) / 2 + 0.05], [(top[0] + xe) / 2, Y + 0.16, zp + 0.08], [xe + 0.20, Y, zp], [xe - 0.05, Y, zp]], 9), 0.088, 18);
    this.add(u ? M.dark : M.hose, 'turbo', hose); for (const q of [[xe + 0.10, Y, zp]]) this.add(M.chrome, 'turbo', rod(0.100, 0.035, 26), T(...q));
    if (!u) { this.bov = [(top[0] + xe) / 2 + 0.10, Y + 0.30, zp + 0.10]; this.add(M.alu, 'turbo', cyl(0.070, 0.13, 22), T(...this.bov)); this.add(M.red, 'turbo', cyl(0.050, 0.05, 20), T(this.bov[0], this.bov[1] + 0.085, this.bov[2])); }
    // entrada: cotovelo curto, deixando a roda a vista
    if (!u || this.t.vee) { const a = [x + 0.56 * k, y, z], f = [x + 1.05 * k, y + 0.42, z - 0.42]; this.add(M.dark, 'admissao', tube(smoothPath([[a[0] + 0.10, a[1] + 0.02, a[2] - 0.02], [a[0] + 0.26, y + 0.12, z - 0.12], f], 7), 0.105 * k, 18)); if (!u) this.filter(f, 1, this.pick.admissao !== 'original' || this.t.openAir); }
  }

  fuelCell() {
    const x = this.x0 - 1.30, y = this.t.rotary ? 1.75 : 1.38, z = -0.55; this.add(M.alu, 'combustivel', box(1.05, 0.05, 0.62), T(x, y - 0.32, z)); this.add(M.alu, 'combustivel', box(1.05, 0.05, 0.62), T(x, y + 0.32, z)); this.add(M.alu, 'combustivel', box(1.05, 0.64, 0.04), T(x, y, z - 0.29)); for (const o of [-1, 1]) for (const q of [-1, 1]) this.add(M.alu, 'combustivel', box(0.05, 0.64, 0.05), T(x + o * 0.50, y, z + q * 0.285)); this.add(M.red, 'combustivel', cyl(0.085, 0.07, 22), T(x + 0.28, y + 0.38, z));
    this.fuelM = T(x, y - 0.30, z); this.fuelMesh = this.r.mesh(xf(box(0.96, 0.40, 0.52, 0.004), T(0, 0.20, 0))); this.anchor.combustivel = [x - 0.05, y - 0.50, z + 0.3];
    if (this.t.rotary || !this.banks) return; const b = this.banks[0], q = (X, Y, Z) => apply(b.m, [X, this.yD + Y, Z]), zz = b.iz * 0.40, a = q(this.x0 - 0.05, 0.56, zz), e = q(this.xE - 0.05, 0.56, zz);
    this.add(M.gold, 'combustivel', tube([a, e], 0.030, 12)); this.add(M.black, 'combustivel', tube(smoothPath([[x + 0.50, y - 0.10, z], [x + 0.75, y - 0.05, z], [a[0] - 0.20, a[1] + 0.02, a[2]], a], 8), 0.022, 10));
    if (!this.t.diesel) for (const X of b.xs) this.add(M.black, 'combustivel', tube([q(X - this.R * 0.46, 0.55, zz), q(X - this.R * 0.46, 0.38, b.iz * 0.26)], 0.024, 10));
  }

  rotaryBlock() {
    const R = 0.60, e = 0.098, N = 72, tro = (k) => Array.from({ length: N }, (_, a) => { const q = a / N * TAU, x = (R + k) * Math.cos(q) + e * Math.cos(3 * q), y = (R + k) * Math.sin(q) + e * Math.sin(3 * q); return [-y, x]; }); this.rx = [this.x0 + 0.92, this.x0 + 2.54]; this.ry = 0.55; this.rR = R; this.re = e;
    for (const x of this.rx) {
      const at = T(x, this.ry, 0); this.add(M.cast, null, ring(tro(0.17), tro(0), 0.46), mul(at, T(0, 0, -0.24))); this.add(M.cut, null, ring(tro(0.17), tro(0.012), 0.012), mul(at, T(0, 0, 0))); this.add(M.chrome, null, ring(tro(0.012), tro(0), 0.47), mul(at, T(0, 0, -0.24))); this.add(M.dark, null, extrude(tro(0.16), 0.05), mul(at, T(0, 0, -0.49)));
      for (let k = 0; k < 14; k++) { const [a, b] = tro(0.085)[Math.round(k * N / 14) % N]; this.add(k % 2 ? M.pit : M.steel, null, cyl(k % 2 ? 0.030 : 0.024, 0.03, 12), mul(at, T(a, b, 0.004), RX(Math.PI / 2))); }
      this.add(M.steel, null, cyl(0.12, 0.62, 26), mul(at, T(0, 0, -0.24), RX(Math.PI / 2))); for (const o of [-0.13, 0.13]) this.add(M.steel, null, rod(0.032, 0.30, 14), T(x + R + 0.10, this.ry + o, -0.05));
    }
    const V = [0, 1, 2].map((k) => k * TAU / 3), pts = []; for (let k = 0; k < 3; k++) { const a = [Math.sin(V[k]) * (R - 0.006), Math.cos(V[k]) * (R - 0.006)], b = [Math.sin(V[(k + 1) % 3]) * (R - 0.006), Math.cos(V[(k + 1) % 3]) * (R - 0.006)], m = [(a[0] + b[0]) * 0.72, (a[1] + b[1]) * 0.72]; for (let j = 0; j < 14; j++) { const q = j / 14; pts.push([0, 1].map((i) => (1 - q) ** 2 * a[i] + 2 * q * (1 - q) * m[i] + q * q * b[i])); } }
    pts.reverse(); const hole = pts.map(([a, b]) => { const l = Math.hypot(a, b); return [a / l * 0.235, b / l * 0.235]; }); this.rotor = this.r.mesh(join([ring(pts, hole, 0.40)])); this.rotGear = this.r.mesh(ring(pts.map(([a, b], k) => { const l = Math.hypot(a, b), q = 0.236; return [a / l * q, b / l * q]; }), pts.map(([a, b], k) => { const l = Math.hypot(a, b), q = k % 2 ? 0.20 : 0.178; return [a / l * q, b / l * q]; }), 0.41)); this.ecc = this.r.mesh(xf(cyl(0.172, 0.42, 30), RX(Math.PI / 2))); this.seal = this.r.mesh(join(V.map((v) => xf(box(0.022, 0.05, 0.41, 0.004), mul(RZ(-v), T(0, R - 0.022, 0))))));
    this.anchor.pistoes = [this.x0 + 1.73, 1.42, 0]; this.anchor.comando = [this.x0 + 0.35, 1.10, 0.1]; this.grow('pistoes', xf(box(3.1, 1.5, 0.5), T(this.x0 + 1.73, this.ry, -0.2))); this.grow('comando', xf(box(2.2, 0.25, 0.2), T(this.x0 + 1.3, 1.05, 0)));
  }

  /* ================= quadro a quadro ================= */
  draw(tm, dt, sel) {
    const r = this.c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W || !H || !this.p) return; this.r.size(W, H);
    const p = this.p, rpm = tm.rpm, cyc = p.engine.cycleDeg, lit = tm.running && !tm.fuelCut, load = lit ? clamp(0.16 + 0.84 * tm.throttle, 0, 1) : 0, rn = clamp(rpm / p.engine.limiterRpm, 0, 1.1);
    this.time += dt; this.deg = (this.deg + rpm * 6 * dt / SLOW) % (cyc * 60); this.wheelA += dt * (tm.rotor || 0) * 16; this.gearA += rpm * 6 * dt / SLOW * Math.PI / 180;
    this.yaw += (this.yawT - this.yaw) * Math.min(1, dt * 9); this.pitch += (this.pitchT - this.pitch) * Math.min(1, dt * 9);
    const items = this.stat.slice(), fires = [], pts = [], heat = (this.heat = (this.heat || 0) + ((lit ? load * rn : 0) - (this.heat || 0)) * Math.min(1, dt * 0.55));
    items.push({ mesh: this.ground, m: T(0, 0, 0), mode: 3 });
    const now = [], fl = this.fuel.flame.map((v) => (v / 255) ** 1.8);
    if (this.t.rotary) this.rotors(items, fires, now, { lit, load, fl, cyc }); else this.cylinders(items, fires, now, pts, { lit, load, fl, cyc, rpm });

    /* pulso de calor: nasce na valvula e percorre tubo, coletor e downpipe */
    const v = dt * (1.5 + 3.4 * rn);
    now.forEach((a, i) => { const was = this.prev ? this.prev[i] : a, run = this.runs[i]; if (run && was < 132 && a >= 132 && a < 330) run.it.puls.push([0, lit ? 0.45 + 0.85 * load : 0.10]); }); this.prev = now;
    const step = (it, len, on) => { for (const q of it.puls) q[0] += v; const end = it.puls.filter((q) => q[0] > len); it.puls = it.puls.filter((q) => q[0] <= len); if (on) for (const q of end) on(q[1]); };
    this.runs.forEach((run) => step(run.it, run.len, (k) => (this.mainOf[run.g] || []).forEach((m) => m.it.puls.push([0, k * 0.85]))));
    this.mainOf.forEach((list) => list.forEach((m) => step(m.it, m.len, (k) => { if (m.next >= 0) (this.downs || []).filter((_, q) => (q >> 1) === m.next).forEach((d) => d.puls.push([0, k * 0.45])); }))); (this.downs || []).forEach((d) => step(d, d.mesh.len || 2.6));
    for (const it of this.stat) if (it.tint) it.heat = heat * (it.part === 'coletor' ? 0.75 : 0.10);
    for (const it of this.stat) if (it.mat === M.hot && it.part === 'turbo') it.emit = [0.55 * heat * heat, 0.075 * heat * heat, 0.01 * heat];

    this.machinery(items, tm); this.effects(pts, fires, tm, dt, { lit, load, rn, rpm });
    if (this.oil) items.push({ mesh: this.oil, m: this.oilM, mode: 1, col: [0.30, 0.13, 0.015], alpha: 0.85 });
    items.push({ mesh: this.fuelMesh, m: mul(this.fuelM, RZ(Math.sin(this.time * 7) * 0.006 * (rpm > 1 ? 1 : 0))), mode: 1, col: lin(this.fuel.color), emit: lin(this.fuel.color).map((c) => c * 0.35), alpha: 0.85, part: 'combustivel' });

    const at = [0.55, this.t.vee ? 0.50 : 0.56, 0], asp = W / H, fov = 0.30, half = 4.95, dist = Math.max(half / (Math.tan(fov / 2) * asp), 1.95 / Math.tan(fov / 2)) + 1.0, cp = Math.cos(this.pitch);
    const eye = [at[0] + Math.sin(this.yaw) * cp * dist, at[1] + Math.sin(this.pitch) * dist, at[2] + Math.cos(this.yaw) * cp * dist]; this.V = mul(persp(fov, asp, 1, 60), look(eye, at));
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--tab').trim() || '#e08a48';
    fires.sort((a, b) => b[3] - a[3]); this.r.draw(items, { eye, V: this.V, fires, fireCol: fl, accent: lin(acc.length === 7 ? acc : '#e08a48'), sel, hover: this.hover, time: this.time, points: pts, k: 1 / Math.tan(fov / 2) / 1 });
    this.placeLabels(sel, r);
  }

  cylinders(items, fires, now, pts, { lit, load, fl, cyc, rpm }) {
    const { p, R, cr, L, yD, yCam } = this, forged = this.pick.pistoes !== 'original', pm = forged ? M.alu : M.cast;
    for (const b of this.banks) {
      b.row.forEach((i, k) => {
        const x = b.xs[k], a = (((this.deg - p.cylinders[i].fireAngle + 132) % cyc) + cyc) % cyc, th = a * Math.PI / 180, s = cr * Math.sin(th), py = cr * Math.cos(th) + Math.sqrt(L * L - s * s), B = b.m; now[i] = a;
        const at = (y, z = 0, xx = x) => mul(B, T(xx, y, z)), pist = at(py); items.push({ mesh: this.piston, m: pist, mat: pm, part: 'pistoes' }, { mesh: this.rings, m: pist, mat: M.dark, part: 'pistoes' }, { mesh: this.wrist, m: pist, mat: M.steel, part: 'pistoes' });
        const big = at(cr * Math.cos(th), s), rd = mul(big, RX(Math.asin(-s / L))); items.push({ mesh: this.conrod, m: rd, mat: M.steel, part: 'pistoes' }, { mesh: this.shell, m: rd, mat: M.brass, part: 'pistoes' }); const cw = mul(B, T(x, 0, 0), RX(th)); items.push({ mesh: this.throwM, m: cw, mat: M.dark }, { mesh: this.pinM, m: cw, mat: M.chrome });
        // valvulas e comando: um comando so, a meia rotacao
        const hump = (c, w) => { let d = Math.abs(a - c); d = Math.min(d, cyc - d); return d < w ? Math.cos(d / w * Math.PI / 2) ** 2 : 0; }, W = 118 + 14 * this.lift;
        for (const [o, c] of [[-1, 465], [1, 250]]) {
          const v = hump(c, W), down = v * 0.092 * this.lift, vx = x + o * R * 0.46, top = yCam - 0.075 - down; items.push({ mesh: this.valve, m: at(yD - down, 0, vx), mat: M.chrome, part: 'comando' }, { mesh: this.cap, m: at(yD - down, 0, vx), mat: M.steel, part: 'comando' });
          items.push({ mesh: this.spring, m: mul(at(this.springBase, 0, vx), S(1, (top - 0.045 - this.springBase) / 0.2, 1)), mat: forged || this.lift > 1.2 ? M.gold : M.steel, part: 'comando' }, { mesh: this.lobe, m: mul(at(yCam, 0, vx), RX(Math.PI + (a - c) * Math.PI / 360)), mat: M.steel, part: 'comando' });
          if (o < 0 && v > 0.2 && lit && !this.t.diesel && rpm > 1) { const q = apply(B, [vx, yD + 0.12 - Math.random() * 0.3, b.iz * 0.02 + (Math.random() - 0.5) * 0.06]); pts.push([...q, 0.028, ...lin(this.fuel.color), 0.5 * v]); }
        }
        const h = yD - (py + this.crown); if (h > 0.004 && rpm > 1) {
          const m = mul(at(py + this.crown), S(R * 0.985, h + 0.05, R * 0.985));
          if (a < 200 && lit) { const q = Math.exp(-a / 62) * (0.35 + 0.65 * load), e = 2.6 * q + 0.12; items.push({ mesh: this.gas, m, mode: 2, emit: fl.map((c) => c * e), alpha: clamp(0.35 + q, 0, 1) }); fires.push([...apply(B, [x, yD - h * 0.45, 0.16]), 1.7 * q]); if (a < 30) pts.push([...apply(B, [x, yD - 0.01, 0.10]), 0.55, 1, 0.92, 0.8, 0.8 * (1 - a / 30)]); }
          else if (a >= 330 && a < 590) items.push({ mesh: this.gas, m, mode: 2, emit: [0.05, 0.22, 0.46], alpha: 0.20 + 0.25 * load }); else if (a >= 590) items.push({ mesh: this.gas, m, mode: 2, emit: [0.10, 0.30, 0.52], alpha: 0.25 + 0.4 * (a - 590) / 130 * (0.4 + load) }); else if (lit) items.push({ mesh: this.gas, m, mode: 2, emit: [0.34, 0.13, 0.05], alpha: 0.30 });
        }
      });
      items.push({ mesh: this.camShaft, m: mul(b.m, T(0, yCam, 0)), mat: M.steel, part: 'comando' }, { mesh: this.pulley, m: mul(b.m, T(this.x0 - 0.15, yCam, 0), RX(this.deg * Math.PI / 360)), mat: M.dark, part: 'comando' });
    }
  }

  rotors(items, fires, now, { lit, load, fl, cyc }) {
    this.rx.forEach((x, i) => {
      const local = this.deg - this.p.cylinders[i].fireAngle, th = local * Math.PI / 180, ox = x + this.re * Math.sin(th), oy = this.ry + this.re * Math.cos(th), ra = th / 3, m = mul(T(ox, oy, -0.24), RZ(-ra));
      items.push({ mesh: this.rotor, m, mat: this.pick.pistoes === 'original' ? M.steel : M.alu, part: 'pistoes' }, { mesh: this.rotGear, m, mat: M.gold, part: 'pistoes' }, { mesh: this.seal, m, mat: M.brass, part: 'pistoes' }, { mesh: this.ecc, m: T(ox, oy, -0.24), mat: M.chrome });
      for (let k = 0; k < 3; k++) {
        const q = ((ra + (k + 0.5) * TAU / 3) % TAU + TAU) % TAU, d = 0.53, c = [x + Math.sin(q) * d, this.ry + Math.cos(q) * d, -0.16], burn = q > 1.25 && q < 3.0, f = burn ? Math.exp(-(q - 1.25) * 1.1) * (0.4 + 0.6 * load) : 0;
        const mm = mul(T(...c), RZ(-q), S(0.40, 0.17, 0.17)); if (burn && lit) { items.push({ mesh: this.ball, m: mm, mode: 2, emit: fl.map((v) => v * (3.2 * f + 0.2)), alpha: 1 }); fires.push([c[0], c[1], 0.10, 2.0 * f]); } else if (q > 4.4 || q <= 1.25) items.push({ mesh: this.ball, m: mm, mode: 2, emit: [0.10, 0.34, 0.62], alpha: 0.35 + 0.45 * load }); else if (lit) items.push({ mesh: this.ball, m: mm, mode: 2, emit: [0.34, 0.12, 0.04], alpha: 0.45 });
      }
      const a = ((local % 360) + 360) % 360; now[i] = a;
    });
  }

  machinery(items, tm) {
    const g = this.gearA; items.push({ mesh: this.fly, m: mul(T(this.flyX, this.gy, 0), RX(g)), mat: M.steel, part: 'volante' }, { mesh: this.clutch, m: mul(T(this.flyX - 0.10 - 0.05 * (1 - (tm.gear < 0 ? 0 : tm.clutch)), this.gy, 0), RX(g)), mat: M.dark, part: 'volante' }); if (this.flyHoles) items.push({ mesh: this.flyHoles, m: mul(T(this.flyX, this.gy, 0), RX(g)), mat: M.pit, part: 'volante' });
    this.outA = (this.outA || 0); const on = tm.gear < 0 ? null : this.gears.reduce((a, q) => (Math.abs(q.idx - tm.gear) < Math.abs(a.idx - tm.gear) ? q : a));   // cambio de 12 mostra 6 pares if (on && this.lastG !== undefined) this.outA -= (g - this.lastG) * on.k * tm.clutch; this.lastG = g;
    for (const q of this.gears) { const act = q === on && tm.clutch > 0.03; items.push({ mesh: q.a, m: mul(T(q.x, this.gyA, 0), RX(g)), mat: act ? M.gold : M.steel, part: 'cambio' }, { mesh: q.b, m: mul(T(q.x, this.gyB, 0), RX(act ? this.outA : -g * q.k)), mat: act ? M.gold : M.steel, part: 'cambio' }); }
    for (const w of this.wheels) items.push({ mesh: w.mesh, m: mul(w.m, RX(-this.wheelA)), mat: M.chrome, part: 'turbo' });
    if (this.p.whine.enabled) { const a = g * 0.9; items.push({ mesh: this.lobA, m: mul(this.blM[0], RX(a)), mat: M.chrome, part: 'turbo' }, { mesh: this.lobB, m: mul(this.blM[1], RX(-a + Math.PI / 3)), mat: M.chrome, part: 'turbo' }); for (const [y, z, r] of this.belt) items.push({ mesh: this.beltPul ||= this.r.mesh(gear(24, 1, 0.09)), m: mul(T(this.beltX, y, z), RX(g * (r < 0.15 ? 2 : 1)), S(1, r, r)), mat: M.alu, part: 'turbo' }); }
  }

  /* A ponteira, com o eixo em Y a partir da ponta do cano. Devolve o comprimento.
     As japonesas sao um tubo gordo soldado no fim da linha: corpo, cinta com
     a marca, bainha dobrada para dentro e o miolo escuro la no fundo. */
  muzzle(M, kind, m) {
    const add = (mat, prof, n = 34) => this.add(mat, 'ponteira', lathe(prof, n), m), hole = (r, at) => add(M.pit, [[0.002, at], [r, at], [r, at + 0.004], [0.002, at + 0.004]]);
    if (kind === 'canhao' || kind === 'canhaofechado') {
      add(M.inox, [[0.084, 0], [0.178, 0.09], [0.182, 0.12], [0.182, 0.62], [0.176, 0.70], [0.146, 0.74]]);
      add(M.chrome, [[0.146, 0.70], [0.152, 0.72], [0.152, 0.98], [0.146, 0.992], [0.132, 0.985], [0.130, 0.72]]);
      for (const k of [0.16, 0.56]) add(M.chrome, [[0.183, k], [0.190, k + 0.006], [0.190, k + 0.026], [0.183, k + 0.032]]);
      if (kind === 'canhao') { hole(0.130, 0.74); return 0.98; }
      // o miolo: um prato com um cano fino no meio, preso por parafuso
      add(M.steel, [[0.052, 0.900], [0.129, 0.900], [0.129, 0.925], [0.066, 0.930], [0.062, 0.965], [0.052, 0.965]]); hole(0.052, 0.905); return 0.98;
    }
    if (kind === 'pista') { add(M.inox, [[0.084, 0], [0.138, 0.06], [0.140, 0.50], [0.112, 0.56]]); add(M.gold, [[0.112, 0.54], [0.118, 0.56], [0.128, 0.80], [0.122, 0.812], [0.110, 0.80], [0.104, 0.56]]); add(M.chrome, [[0.141, 0.10], [0.147, 0.106], [0.147, 0.126], [0.141, 0.132]]); hole(0.104, 0.58); return 0.80; }
    if (kind === 'abafada') { add(M.steel, [[0.084, 0], [0.196, 0.10], [0.200, 0.13], [0.200, 0.74], [0.194, 0.80], [0.122, 0.84]]); add(M.chrome, [[0.122, 0.80], [0.128, 0.82], [0.128, 1.00], [0.122, 1.010], [0.112, 1.00], [0.110, 0.82]]); add(M.comb, [[0.002, 0.90], [0.109, 0.90], [0.109, 0.91], [0.002, 0.91]]); return 1.00; }
    if (kind === 'discreta') { add(M.chrome, [[0.084, 0], [0.124, 0.05], [0.128, 0.42], [0.122, 0.436], [0.108, 0.428], [0.104, 0.10]]); add(M.inox, [[0.086, 0.12], [0.092, 0.13], [0.092, 0.39], [0.084, 0.395], [0.080, 0.13]]); hole(0.080, 0.16); return 0.43; }
    add(M.chrome, [[0.084, 0], [0.112, 0.03], [0.120, 0.26], [0.112, 0.268], [0.100, 0.245], [0.092, 0.04]], 30); return 0.27;
  }

  effects(pts, fires, tm, dt, { lit, load, rn, rpm }) {
    const P = this.pts, add = (o) => { if (P.length < 420) P.push(o); }, rnd = (a) => (Math.random() - 0.5) * a;
    if (rpm > 1) for (const a of this.air) for (let k = 0; k < 2; k++) if (Math.random() < 0.25 + 0.6 * load * rn) { const up = this.pick.admissao === 'cornetas', d = this.airDir || 0; const o = up ? [rnd(0.34), 0.35 + Math.random() * 0.3, rnd(0.34)] : [d * (0.35 + Math.random() * 0.4), rnd(0.6), rnd(0.6)]; add({ x: a[0] + o[0], y: a[1] + o[1], z: a[2] + o[2], vx: -o[0] * 2.6, vy: -o[1] * 2.6, vz: -o[2] * 2.6, l: 0.38, t: 0.38, s: 0.035, c: [0.22, 0.52, 0.85], a: 0.55 }); }
    if (tm.valve > 0.06 && this.bov) for (let k = 0; k < 7; k++) add({ x: this.bov[0], y: this.bov[1] + 0.12, z: this.bov[2], vx: rnd(1.3), vy: 1.6 + Math.random() * 1.6, vz: 0.6 + rnd(1.3), l: 0.30, t: 0.30, s: 0.09, c: [0.42, 0.62, 0.85], a: 0.34 * tm.valve });
    if (tm.surge > 0.12 && this.wheels[0]) { const w = this.wheels[0]; for (let k = 0; k < 5; k++) add({ x: w.x + 0.22 * w.k, y: w.y + rnd(0.2), z: w.z + rnd(0.2), vx: 1.4 + Math.random(), vy: rnd(0.8), vz: 0.4 + rnd(0.8), l: 0.22, t: 0.22, s: 0.09, c: [0.42, 0.62, 0.85], a: 0.5 * tm.surge }); }
    const pop = (tm.pops || 0) > this.pops; this.pops = tm.pops || 0; if (pop) this.bang = 1; this.bang *= Math.exp(-dt * 9);
    for (const [x, y, z, dx, dy, dz] of this.tips) {
      if (rpm > 1 && Math.random() < 0.35 + 0.5 * rn) add({ x, y: y + rnd(0.05), z, vx: dx * (0.6 + 1.4 * load) + rnd(0.2), vy: 0.16 + dy * (0.6 + 1.4 * load) + rnd(0.2), vz: dz * (0.6 + 1.4 * load) + rnd(0.2), l: 0.8, t: 0.8, s: 0.13, grow: 0.5, c: this.t.diesel && load > 0.8 ? [0.05, 0.05, 0.05] : [0.10, 0.105, 0.115], a: 0.055 + 0.05 * load });
      if (this.bang > 0.05) { for (let k = 0; k < 6; k++) add({ x: x + dx * 0.05, y: y + rnd(0.06), z: z + rnd(0.06), vx: dx * (2.2 + Math.random() * 3) + rnd(0.7), vy: dy * (2.2 + Math.random() * 3) + rnd(0.9), vz: dz * (2.2 + Math.random() * 3) + rnd(0.7), l: 0.17, t: 0.17, s: 0.24, c: Math.random() < 0.3 ? [0.35, 0.5, 1] : [1, 0.42, 0.10], a: 0.8 * this.bang }); fires.push([x + dx * 0.3, y + 0.1, z + 0.2, 3.2 * this.bang]); }
    }
    for (const q of P) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.grow) q.s += q.grow * dt; } this.pts = P.filter((q) => q.t > 0); for (const q of this.pts) pts.push([q.x, q.y, q.z, q.s, ...q.c, q.a * Math.min(1, q.t / q.l * 1.6)]);
  }

  /* ================= rotulos e escolha ================= */
  makeLabels() {
    const names = { admissao: 'Admissão', turbo: this.p.whine.enabled ? 'Compressor' : 'Turbo', catalisador: 'Catalisador', abafador: 'Abafador', ponteira: 'Ponteira', escape: 'Saída', combustivel: this.t.diesel ? 'Diesel' : 'Combustível', cambio: 'Câmbio', volante: 'Volante', coletor: 'Coletor', pistoes: this.t.rotary ? 'Rotores' : 'Pistões e bielas', comando: this.t.rotary ? 'Janelas' : 'Comando' };
    this.lab.innerHTML = ''; this.tags = [];
    for (const [id, txt] of Object.entries(names)) { if (!this.anchor[id] || (id === 'turbo' && !this.p.turbo.enabled && !this.p.whine.enabled)) continue; const e = document.createElement('span'); e.textContent = txt; this.lab.appendChild(e); this.tags.push({ id, e }); }
  }
  project([x, y, z]) { const V = this.V, w = V[3] * x + V[7] * y + V[11] * z + V[15]; return [(V[0] * x + V[4] * y + V[8] * z + V[12]) / w * 0.5 + 0.5, 0.5 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / w * 0.5]; }
  placeLabels(sel, r) { for (const t of this.tags) { const [x, y] = this.project(this.anchor[t.id]); t.e.style.transform = `translate(${(x * r.width).toFixed(1)}px, ${(y * r.height).toFixed(1)}px) translate(-50%, -50%)`; t.e.className = t.id === sel ? 'on' : t.id === this.hover ? 'hover' : ''; } }
  at(e) {
    if (!this.V) return null; const r = this.c.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width, my = (e.clientY - r.top) / r.height; let best = null, small = 1e9;
    for (const [id, [lo, hi]] of Object.entries(this.boxes)) { let a = 9, b = 9, c = -9, d = -9; for (let k = 0; k < 8; k++) { const [x, y] = this.project([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const S2 = (c - a) * (d - b); if (mx > a && mx < c && my > b && my < d && S2 < small) { small = S2; best = id; } }
    return best;
  }
}
