/*
 * engine3d.js - o motor da oficina em 3D, montado peca por peca.
 *
 * Tudo sai do perfil e da montagem: cilindros, angulo das bancadas, ordem de
 * ignicao e pecas. O movimento e o giro real em camera lenta (1/25). As
 * queimas iluminam o metal em volta, e o calor de cada uma desce pelo
 * coletor ate a ponteira.
 *
 * Aberto, ele e serrado ao meio como os de museu, com a face do corte pintada
 * de vermelho. Cada carcaca e modelada inteira e leva um plano de corte: quem
 * serra e a placa de video, e por isso da para abrir e fechar na hora.
 *
 * As cores e as marcas estao em looks.js; trocar cor nao remonta nada.
 */
import { traits, chosen, PARTS, fuelLook, boosted } from './parts.js';
import { SLOT, FACTORY, AREAS, areaOf, table, Signs, signOf } from './looks.js';
import { T, S, RX, RY, RZ, I4, LAY, mul, apply, turn, look, persp, aim, xf, join, lathe, cyl, rod, torus, box, circle, rrect, plate, prism, smoothPath, tube, along, duct, gear, wheel, bolt, helix, loop, band, tag, tagRound, norm, Batch } from './geo.js';
import { Stage } from './stage.js';

const TAU = Math.PI * 2, SLOW = 25, UP = -Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lin = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);
const onX = (g) => xf(g, RY(Math.PI / 2));   // peca desenhada em xy passa a olhar para x
/** numero de cada peca clicavel, gravado em cada vertice */
const NAMES = [...new Set([...PARTS.map((p) => p.id), ...AREAS.map((a) => a.id)])], PID = Object.fromEntries(NAMES.map((n, k) => [n, k + 1]));

/** rotor de lobulos do compressor mecanico, deitado em x e torcido */
function lobes(n, r, len, twist) {
  const g = { p: [], n: [], e: [], i: [] }, A = 40, L = 12;
  for (let q = 0; q <= L; q++) for (let a = 0; a <= A; a++) {
    const th = a / A * TAU, rr = r * (0.72 + 0.28 * Math.cos(n * th)), f = th + twist * q / L, d = -0.28 * n * Math.sin(n * th) * r, nx = Math.cos(f) * rr + Math.sin(f) * d, nz = Math.sin(f) * rr - Math.cos(f) * d, l = Math.hypot(nx, nz) || 1;
    g.p.push((q / L - 0.5) * len, Math.cos(f) * rr, Math.sin(f) * rr); g.n.push(0, nx / l, nz / l); g.e.push(0, 0, 0); if (q < L && a < A) { const k = q * (A + 1) + a; g.i.push(k, k + 1, k + A + 2, k, k + A + 2, k + A + 1); }
  }
  return g;
}
/** filtro conico de papel sanfonado, eixo y */
function pleats(r0, r1, h, n = 34) {
  const g = { p: [], n: [], e: [], i: [] }, N = n * 2;
  for (let k = 0; k < N; k++) { const a = k / N * TAU, b = (k + 1) / N * TAU, u = k % 2 ? 0.86 : 1, v = k % 2 ? 1 : 0.86, q = g.p.length / 3, P = [[r0 * u, 0, a], [r0 * v, 0, b], [r1 * v, h, b], [r1 * u, h, a]], m = (a + b) / 2 + (k % 2 ? -0.85 : 0.85); for (const [r, y, t] of P) { g.p.push(Math.cos(t) * r, y, Math.sin(t) * r); g.n.push(Math.cos(m), 0.1, Math.sin(m)); g.e.push(0, t * r0, y); } g.i.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  return g;
}

export class Engine3D {
  constructor(canvas, labels, onPick) {
    this.st = new Stage(canvas); this.c = canvas; this.lab = labels; this.onPick = onPick; this.signs = new Signs();
    this.yaw = this.yawT = 0.34; this.pitch = this.pitchT = 0.30; this.zoom = this.zoomT = 1; this.at = [0.4, 0.5, 0]; this.dist = 12; this.deg = 0; this.time = 0; this.wheelA = 0; this.gearA = 0; this.roll = 0; this.pops = 0; this.bang = 0; this.pts = []; this.hover = null; this.focused = null;
    this.open = this.openT = 1; this.names = false; this.dots = { f: new Float32Array(8 * 900), n: 0 }; this.look = {}; this.fresh = true;
    const fingers = new Map(); let drag = null, pinch = 0;
    canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, e); drag = { x: e.clientX, y: e.clientY, yaw: this.yawT, pitch: this.pitchT, far: fingers.size > 1 }; pinch = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) { this.hover = this.pick(e); canvas.style.cursor = this.hover ? 'pointer' : 'grab'; return; }
      fingers.set(e.pointerId, e); if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) this.zoomT = clamp(this.zoomT * pinch / d, 0.28, 1.25); pinch = d; drag.far = true; return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.far = true;
      if (drag.far) { this.yawT = drag.yaw - dx * 0.006; this.pitchT = clamp(drag.pitch + dy * 0.005, -0.06, 1.35); canvas.style.cursor = 'grabbing'; }
    });
    const up = (e) => { fingers.delete(e.pointerId); if (e.type === 'pointerup' && drag && !drag.far) { const id = this.pick(e); if (id) this.onPick(id); } if (!fingers.size) drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { this.hover = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomT = clamp(this.zoomT * Math.exp(e.deltaY * 0.0011), 0.28, 1.25); }, { passive: false });
    canvas.addEventListener('dblclick', () => this.home());
    this.box = [0, 0]; new ResizeObserver(([e]) => { this.box = [e.contentRect.width, e.contentRect.height]; this.fresh = true; }).observe(canvas);
  }

  /** volta a camera para o motor inteiro */
  home() { this.focused = null; this.zoomT = 1; const turns = Math.round(this.yawT / TAU) * TAU; this.yawT = turns + 0.34; this.pitchT = this.boxer ? 0.62 : 0.30; }
  /** aproxima de uma peca */
  focus(id) { this.focused = id && this.boxes[id] ? id : null; this.zoomT = 1; }
  /** 1 = serrado, 0 = fechado */
  cut(open) { this.openT = open ? 1 : 0; this.fresh = true; }

  /** false enquanto a placa ainda compila os programas */
  get ready() { return this.st.ready(); }

  set(base, setup, profile, look = {}) {
    const same = this.base && this.base.id === base.id; this.base = base; this.p = profile; this.t = traits(base); this.setup = setup; this.look = look; this.pickd = {};
    for (const part of PARTS) this.pickd[part.id] = chosen(part, base, setup).id;
    this.f = FACTORY[base.id] || {}; this.fuel = fuelLook(base, setup); this.boost = boosted(this.t, setup); this.boxer = (base.layout || '').startsWith('Boxer');
    this.dual = profile.exhaust.banks > 1 && profile.cylinders.some((c) => c.bank === 1 || c.line === 1);
    this.accent = null; this.build(); if (!same) { this.home(); this.pitch = this.pitchT; this.snap = true; }
  }
  /** so cor, acabamento e letreiros: nao mexe na geometria */
  restyle(look) {
    const was = this.look, brand = (k) => ((was[k] || {}).b || '') !== ((look[k] || {}).b || ''); this.look = look;
    if (brand('admissao') || brand('ponteira') || brand('abafador') || brand('alivio')) return this.build();   // estas mudam de forma com a marca
    this.st.mats(table(this.base.id, look)); this.letter(); this.fresh = true;
  }

  /* ================= montagem ================= */
  put(slot, part, g, m = null, o) { const b = this.B.add(g, m, SLOT[slot], part ? PID[part] : 0, o); this.span(b, this.bb); if (part) this.span(b, this.boxes[part] ||= [[9, 9, 9], [-9, -9, -9]]); }
  span(b, to) { for (let j = 0; j < 3; j++) { if (b[0][j] < to[0][j]) to[0][j] = b[0][j]; if (b[1][j] > to[1][j]) to[1][j] = b[1][j]; } }
  /** tubo por onde o calor anda; devolve o registro dele */
  pipe(slot, part, path, r, seg, heat, late = 0, o = {}) { const g = tube(path, r, seg), it = { len: g.len, puls: [], heat, late }; this.pipes.push(it); this.put(slot, part, g, null, { ...o, tube: this.pipes.length }); return it; }
  /** lugar para um letreiro: retangulo w x h na matriz m, ou enrolado num cilindro de eixo x */
  sign(area, m, w, h, o = {}) { if (!o.round) { const r = turn(m, [1, 0, 0]), u = turn(m, [0, 1, 0]); if (Math.abs(u[1]) > 0.3 ? u[1] < 0 : r[0] < 0) m = mul(m, RZ(Math.PI)); } this.places.push({ area, m, w, h, ...o }); }
  bolts(slot, part, list, m, r = 0.020, o) { for (const [x, y, z, q] of list) this.put(slot, part, bolt(r, r), mul(m || I4, T(x, y, z), q || I4), o); }

  build() {
    const { p, t } = this, n = p.cylinders.length, rows = [[], []]; this.B = this.big ? this.big.empty() : (this.big = new Batch(90000, 330000)); this.places = []; this.anchor = {}; this.boxes = {}; this.bb = [[9, 9, 9], [-9, -9, -9]]; this.pipes = []; this.runs = []; this.mainOf = []; this.downs = []; this.tips = []; this.wheels = []; this.air = []; this.bov = null; this.prev = null; this.camAt = null; this.fan = null; this.bl = null; this.st.clear(); this.K = {};
    p.cylinders.forEach((c, i) => rows[t.vee && (c.bank || 0) ? 1 : 0].push(i)); const per = Math.max(rows[0].length, rows[1].length); this.x0 = -2.75; this.mec = this.f.mec || 'dohc'; this.tx = this.f.air ? 0.36 : 0;   // a ventoinha do 911 empurra turbo e linha para o lado
    if (t.rotary) { this.w = 3.3; this.xE = this.x0 + this.w; this.yPl = 1.86; this.zPl = -0.45; this.floor = -0.55; this.ground = -1.05; }
    else {
      const s = this.s = clamp(3.65 / per, 0.66, 0.86); this.w = s * per; this.xE = this.x0 + this.w; this.R = s * 0.375; this.cr = 0.25; this.L = t.vee && !this.boxer ? 0.72 : 0.84; if (this.boxer) this.L = 0.66;
      this.slim = this.pickd.pistoes === 'giro'; this.crown = this.slim ? 0.13 : 0.16; this.yD = this.cr + this.L + this.crown + 0.02; this.hh = 0.42; this.y0 = 0.40; this.yCam = this.yD + this.hh + 0.14; this.D = 0.52; this.lift = { manso: 0.85, esportivo: 1.15, bravo: 1.35 }[this.pickd.comando] || 1;
      const x0 = this.x0, w = this.w, xm = x0 + w / 2, mk = (row, m, iz, off, flip) => { const N = turn(m, [0, 0, 1]), o = apply(m, [0, 0, 0]); return { row, m, iz, flip, X: (x) => (flip ? 2 * xm - x : x), xs: row.map((_, k) => { const x = x0 + s * (k + 0.5) + off; return flip ? 2 * xm - x : x; }), plane: { plane: [...N, -(N[0] * o[0] + N[1] * o[1] + N[2] * o[2])] } }; };
      this.banks = this.boxer ? [mk(rows[0], RX(UP), 1, -0.05), mk(rows[1], [-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 2 * xm, 0, 0, 1], 1, 0.05, true)] : t.vee ? [mk(rows[0], RX(-0.72), 1, -0.05), mk(rows[1], RX(0.72), -1, 0.05)] : [mk(rows[0], I4, -1, 0)];
      this.yPl = this.boxer ? 0.98 : t.vee ? 1.72 : this.yD + 0.84; this.zPl = t.vee ? 0 : -0.94; this.floor = this.boxer ? -0.72 : -0.52; this.ground = this.boxer ? -1.30 : -1.06;
    }
    if (t.rotary) this.rotaryBlock(); else { this.banks.forEach((b, k) => { this.casting(b); this.cover(b); this.timing(b, k); }); this.crankcase(); this.moving(); this.front(); }
    this.gearbox(); this.intake(); this.exhaust(); this.fuelCell(); this.ecu();
    const G = this.K; G.gas = this.st.kind('gas', this.solo('nada', 0, lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 24)), { glow: 'gas' }); G.ball = this.st.kind('bola', this.solo('nada', 0, lathe(Array.from({ length: 13 }, (_, k) => { const a = -Math.PI / 2 + k / 12 * Math.PI; return [Math.cos(a), Math.sin(a)]; }), 20)), { glow: 'gas' });
    this.st.still(this.B); this.st.mats(table(this.base.id, this.look)); this.letter(); this.makeLabels(); this.fresh = true;
  }
  /** lote com uma peca movel: [[material, peca, forma, matriz], ...] */
  solo(slot, part, g, m) { return this.kit([[slot, part, g, m]]); }
  kit(list) { const b = new Batch(512, 2048); for (const [slot, part, g, m] of list) b.add(g, m || null, SLOT[slot], part ? PID[part] : 0); return b; }

  /** monta a folha de letreiros e cola cada um no lugar */
  letter() {
    const G = this.signs, B = new Batch(400, 1200); G.reset(); const got = this.places.map((q) => { const s = signOf(areaOf(q.area), this.base.id, this.look, q.plain); return s && G.ask(q.area + (q.plain ? '*' : ''), s); }); G.layout();
    this.places.forEach((q, k) => { const r = got[k]; if (!r) return; let w = q.w, h = q.h; if (w / h > r.k) w = h * r.k; else h = w / r.k; const o = { kind: 2, plane: q.plane || null }; B.add(q.round ? tagRound(q.round, w, h, q.ang, r.uv) : tag(w, h, r.uv), q.m, SLOT.tinta, PID[q.area] || 0, o); });
    this.st.atlas(got.some(Boolean) ? G.paint() : null); this.st.tags(B);
  }

  /* ---- bloco e cabecote de uma bancada, com y no eixo dos cilindros e o corte em z = 0 ---- */
  casting(b) {
    const { x0, w, y0, yD, hh, R, s, D } = this, m = b.m, xa = x0 - 0.09, xb = x0 + w + 0.09, W = xb - xa, xm = (xa + xb) / 2, cut = b.plane, only = { kind: 1 }, yH = yD + hh, P = (x, y, z) => mul(m, T(x, y, z)), air = !!this.f.air;
    if (air) {   // cilindros soltos, cada um com suas aletas
      const f = []; for (let y = y0 + 0.05; y < yD - 0.03; y += 0.052) f.push([R + 0.045, y], [R + 0.150, y + 0.006], [R + 0.150, y + 0.015], [R + 0.045, y + 0.021]);
      for (const x of b.xs) this.put('bloco', 'bloco', lathe(f, 34, 0, TAU, 0.2), P(x, 0, 0), cut);
    } else {
      this.put('bloco', 'bloco', prism([[-D, y0], [-D, y0 + 0.10], [-D + 0.05, y0 + 0.15], [-D + 0.05, yD - 0.17], [-D, yD - 0.11], [-D, yD], [D, yD], [D, yD - 0.11], [D - 0.05, yD - 0.17], [D - 0.05, y0 + 0.15], [D, y0 + 0.10], [D, y0]], xa, xb, { soft: 0.3 }), m, cut);
      const rb = R + 0.07; for (const sg of [-1, 1]) {
        const a = sg > 0 ? 0.35 : Math.PI + 0.35, bulge = lathe([[rb - 0.05, y0 + 0.12], [rb, y0 + 0.17], [rb, yD - 0.19], [rb - 0.05, yD - 0.14]], 18, a, a + Math.PI - 0.70);
        for (const x of b.xs) this.put('bloco', 'bloco', bulge, P(x, 0, sg * (D + 0.015 - rb)), cut); for (let k = 0; k <= b.row.length; k++) this.put('bloco', 'bloco', box(0.035, yD - y0 - 0.26, 0.05, 0.012), P(clamp(x0 + s * k, xa + 0.03, xb - 0.03), (y0 + yD) / 2, sg * (D - 0.035)), cut);
        this.put('bloco', 'bloco', box(W - 0.06, 0.03, 0.035, 0.010), P(xm, y0 + (yD - y0) * 0.42, sg * (D - 0.035)), cut); b.xs.forEach((x, k) => { if (k % 2 === 0) this.put('latao', 'bloco', lathe([[0, 0], [0.05, 0.004], [0.058, 0.016], [0.066, 0.016], [0.066, -0.01]], 20), P(x, y0 + 0.055, sg * D) && mul(P(x, y0 + 0.055, sg * (D - 0.004)), RX(sg * Math.PI / 2)), cut); });
      }
    }
    // face serrada: vermelho entre os cilindros, com a camisa d'agua aberta
    const cuts = [xa, ...b.xs.slice().sort((q, r) => q - r).flatMap((x) => [x - R - 0.022, x + R + 0.022]), xb], h = yD - y0;
    for (let k = 0; k < cuts.length; k += 2) {
      const a = cuts[k], c = cuts[k + 1]; if (c - a < 0.02) continue; if (!air) this.put('corte', 'bloco', box(c - a, h, D, 0.004), P((a + c) / 2, y0 + h / 2, -D / 2), only);
      if (c - a > 0.07 && !air) this.put('poco', 'bloco', plate(rrect(Math.min(0.055, (c - a) * 0.42), h * 0.52, 0.018), 0.006), P((a + c) / 2, yD - h * 0.33, 0.002), only);
    }
    for (const x of b.xs) { this.put('alu', 'bloco', lathe([[R + 0.004, y0], [R + 0.004, yD]], 26, Math.PI, TAU), P(x, 0, 0), only); for (const q of [-1, 1]) this.put(air ? 'corte' : 'aco', 'bloco', box(air ? 0.032 : 0.020, h, 0.03, 0.003), P(x + q * (R + (air ? 0.020 : 0.012)), y0 + h / 2, -0.012), only); }
    this.put('junta', 'comando', box(W + 0.02, 0.022, 2 * D + 0.01, 0.004), P(xm, yD + 0.004, 0), cut);
    // cabecote
    this.put('cabecote', 'comando', prism([[-D, yD + 0.015], [-D, yH - 0.07], [-D + 0.04, yH], [D - 0.04, yH], [D, yH - 0.07], [D, yD + 0.015]], xa, xb, { soft: 0.5 }), m, cut);
    if (air) for (let y = yD + 0.07; y < yH - 0.05; y += 0.055) for (const sg of [-1, 1]) this.put('cabecote', 'comando', box(W, 0.016, 0.07, 0.006), P(xm, y, sg * (D + 0.02)), cut);
    this.put('corte', 'comando', box(W, hh - 0.015, 0.30, 0.004), P(xm, yD + hh / 2 + 0.008, -0.153), only);
    const chamber = plate([[-R * 0.92, 0], [R * 0.92, 0], [R * 0.62, 0.066], [0, 0.105], [-R * 0.62, 0.066]], 0.006), well = plate(rrect(0.125, 0.30, 0.03), 0.006), guide = lathe([[0.030, 0], [0.030, 0.13]], 12);
    b.xs.forEach((x) => { this.put('poco', 'comando', chamber, P(x, yD + 0.016, 0), only); for (const o of [-1, 1]) { this.put('poco', 'comando', well, P(x + o * R * 0.46, yD + 0.25, 0), only); this.put('bronze', 'comando', guide, P(x + o * R * 0.46, yD + 0.20, 0), only); } });
    for (let k = 0; k <= b.row.length; k++) this.put('cabecote', 'comando', box(0.07, 0.16, 0.20, 0.02), P(clamp(x0 + s * k, x0 - 0.03, x0 + w + 0.03), yH + 0.08, -0.06), only);
    this.put('eixo', 'comando', rod(0.040, w + 0.24, 18), P(xm, this.yCam, 0));
    // bocas de escape: flange com dois parafusos
    for (const x of b.xs) { const z = -b.iz, q = mul(P(x + R * 0.46, yD + 0.17, z * (D + 0.012)), RY(z > 0 ? 0 : Math.PI)); this.put('aco', 'coletor', plate(rrect(0.24, 0.17, 0.06), 0.03, { bevel: 0.006 }), q); for (const o of [-1, 1]) this.put('parafuso', 'coletor', bolt(0.016, 0.018), mul(q, T(o * 0.095, 0, 0.014), RX(Math.PI / 2))); }
    this.anchor.comando ||= apply(m, [b.X(x0 - 0.30), this.yCam, 0]); if (b === this.banks.at(-1)) this.anchor.bloco = apply(m, [b.X(x0 + w * 0.82), y0 + 0.2, D + 0.1]);
  }

  /* ---- tampa de valvulas, bobinas e velas ---- */
  cover(b) {
    const { x0, w, yD, hh, D, mec, t } = this, m = b.m, xa = x0 - 0.09, xb = x0 + w + 0.09, W = xb - xa, xm = (xa + xb) / 2, yc = yD + hh, cut = b.plane, only = { kind: 1 }, P = (x, y, z) => mul(m, T(x, y, z)), two = mec === 'dohc';
    this.put('tampa', 'tampa', box(W + 0.05, 0.045, 2 * D - 0.05, 0.018), P(xm, yc + 0.023, 0), cut);
    const humps = two ? [-0.262, 0.262] : [0], hw = two ? 0.36 : mec === 'ohv' ? 0.62 : 0.70, ht = 0.31;
    for (const z of humps) {
      this.put('tampa', 'tampa', box(W - 0.03, ht, hw, 0.085, 3), P(xm, yc + 0.03 + ht / 2, z), cut); const side = two ? [-0.105, 0.105] : [-0.20, -0.145, 0.145, 0.20];
      for (const o of side) this.put('tampa', 'tampa', box(W - 0.30, 0.020, 0.018, 0.008), P(xm, yc + 0.03 + ht + 0.006, z + o), cut);
      this.sign('tampa', mul(P(xm, yc + 0.03 + ht + 0.004, z), RX(UP)), W * 0.62, two ? 0.165 : 0.23, { plane: cut.plane });
    }
    if (two) this.put('tampa', 'tampa', box(W - 0.06, 0.15, 0.20, 0.02), P(xm, yc + 0.10, 0), cut);
    for (const sg of [-1, 1]) this.sign('tampa', mul(P(xm, yc + 0.03 + ht * 0.48, sg * (humps.at(-1) + hw / 2 + 0.003)), sg > 0 ? I4 : RY(Math.PI)), W * 0.5, 0.15, sg > 0 ? { plane: cut.plane } : {});
    // borda serrada
    if (two) { this.put('corte', 'tampa', box(W - 0.06, 0.028, 0.02, 0.003), P(xm, yc + 0.160, -0.011), only); this.put('corte', 'tampa', box(W + 0.05, 0.045, 0.02, 0.003), P(xm, yc + 0.023, -0.011), only); }
    else this.put('corte', 'tampa', plate(rrect(W - 0.03, ht, 0.085), 0.02, { holes: [rrect(W - 0.10, ht - 0.07, 0.055)] }), P(xm, yc + 0.03 + ht / 2, -0.011), only);
    const n = b.row.length * 2, list = []; for (let k = 0; k <= n; k++) for (const sg of [-1, 1]) list.push([xa + 0.03 + (W - 0.06) * k / n, yc + 0.045, sg * (D - 0.055)]); this.bolts('parafuso', 'tampa', list, m, 0.018, cut);
    // bocal do oleo, do lado que nao e serrado
    if (b === this.banks.at(-1) || this.banks.length === 1) { const z = two ? -0.262 : -0.18, x = b.X(this.xE - 0.22), q = P(x, yc + 0.03 + ht, z); this.put('preto', 'tampa', lathe([[0.075, -0.02], [0.080, 0.03], [0.074, 0.055], [0.055, 0.060], [0.050, 0.052], [0, 0.052]], 26), q); for (let k = 0; k < 10; k++) this.put('preto', 'tampa', box(0.012, 0.05, 0.02, 0.004), mul(q, RY(k / 10 * TAU), T(0.080, 0.018, 0))); }
    // o que acende: bobina por cilindro, cabo de vela ou bico
    const top = yc + 0.03 + (two ? 0.15 : ht), plug = lathe([[0, 0], [0.018, 0.01], [0.026, 0.05], [0.026, 0.12], [0.040, 0.12], [0.040, 0.18], [0.022, 0.18], [0.022, 0.24], [0.030, 0.25], [0.030, top - yD - 0.05]], 14);
    b.xs.forEach((x, k) => {
      if (t.diesel) { this.put('latao', 'combustivel', lathe([[0, 0], [0.012, 0.02], [0.030, 0.10], [0.030, 0.30], [0.045, 0.30], [0.045, top - yD], [0.028, top - yD + 0.01], [0.028, top - yD + 0.10], [0, top - yD + 0.10]], 14), P(x, yD + 0.03, 0.02)); const a = [x, top + 0.10, 0.02], e = [x, yc + 0.18, b.iz * (D + 0.20)]; this.put('aco', 'combustivel', tube(smoothPath([a, [x, top + 0.22, b.iz * 0.10], [x, top + 0.14, b.iz * (D + 0.06)], e].map((q) => apply(m, q)), 7), 0.014, 8)); return; }
      this.put('aco', 'ignicao', plug, P(x, yD + 0.05, 0.02));
      if (two) { this.put('bobina', 'ignicao', box(0.115, 0.075, 0.17, 0.018, 1), P(x, top + 0.035, 0)); this.put('bobina', 'ignicao', box(0.06, 0.05, 0.09, 0.012), P(x, top + 0.028, 0.115)); this.put('parafuso', 'ignicao', bolt(0.014, 0.014), P(x + 0.035, top + 0.072, -0.05)); }
      else { this.put('borracha', 'ignicao', lathe([[0.036, 0], [0.040, 0.02], [0.034, 0.05], [0.028, 0.14], [0.020, 0.16]], 14), P(x, top - 0.01, 0.02)); const u = k / Math.max(1, b.row.length - 1), pts = [[x, top + 0.14, 0.02], [x - 0.03, top + 0.24, -0.06], [x - 0.12, top + 0.10 + u * 0.02, -0.30 - u * 0.03], [(x + xa) / 2 - 0.10, top + 0.03 + u * 0.03, -0.36], [b.X(xa) === xa ? xa - 0.10 : xb + 0.10, top - 0.06, -0.30]]; if (b.flip) pts[2][0] = x + 0.12, pts[3][0] = (x + xb) / 2 + 0.10; this.put('fio', 'ignicao', tube(smoothPath(pts.map((q) => apply(m, q)), 7), 0.017, 8)); }
    });
    if (two && !t.diesel) { this.put('preto', 'ignicao', tube([apply(m, [xa + 0.06, top + 0.03, 0.18]), apply(m, [xb - 0.06, top + 0.03, 0.18])], 0.018, 8), null, cut); this.sign('ignicao', mul(P(b.xs[0], top + 0.075, 0), RX(UP)), 0.105, 0.05, { plain: true }); for (const x of b.xs.slice(1)) this.sign('ignicao', mul(P(x, top + 0.075, 0), RX(UP)), 0.105, 0.05, { plain: true }); }
    this.anchor.tampa ||= apply(m, [xm, yc + ht + 0.10, 0]); this.anchor.ignicao ||= apply(m, [b.xs.at(-1), top + 0.16, 0]);
  }

  /* ---- polias do comando e a correia que as une ao virabrequim ---- */
  timing(b, k) {
    if (this.mec === 'ohv' || this.t.diesel) return; const x = this.xE + 0.165 + (this.banks.length > 1 ? k * 0.085 : 0), zs = this.mec === 'dohc' ? [-0.205, 0.205] : [0], lx = b.X(x), r = this.mec === 'dohc' ? 0.185 : 0.235;
    this.put('correia', 'polias', band(loop([[0, 0, 0.115], ...zs.map((z) => [this.yCam, z, r])], lx), 0.062), b.m); this.camAt ||= []; for (const z of zs) this.camAt.push([b.m, lx, z, r]);
    for (const z of zs) this.put('eixo', 'comando', rod(0.034, 0.22, 14), mul(b.m, T(b.X(this.xE + 0.07), this.yCam, z)));
  }

  crankcase() {
    const { x0, w } = this, xa = x0 - 0.09, xb = x0 + w + 0.09, W = xb - xa, xm = (xa + xb) / 2, vee = this.t.vee, bx = this.boxer, only = { kind: 1 };
    if (bx) {   // carcaca deitada: o corte e na horizontal
      const cut = { plane: [0, 1, 0, 0] }; this.caseCut = cut; this.put('bloco', 'bloco', prism([[-0.42, -0.46], [-0.47, -0.30], [-0.47, 0.30], [-0.42, 0.44], [0.42, 0.44], [0.47, 0.30], [0.47, -0.30], [0.42, -0.46]], xa, xb, { soft: 0.4 }), null, cut);
      this.put('corte', 'bloco', plate(rrect(W, 0.94, 0.02), 0.02, { holes: [rrect(W - 0.12, 0.84, 0.02)] }), mul(T(xm, -0.011, 0), RX(UP)), only); this.put('carter', 'bloco', box(W - 0.10, 0.16, 0.66, 0.05, 2), T(xm, -0.53, 0)); for (let k = 0; k < 9; k++) this.put('carter', 'bloco', box(0.02, 0.05, 0.60, 0.008), T(xa + 0.15 + (W - 0.30) * k / 8, -0.62, 0));
      for (let k = 0; k <= this.banks[0].row.length; k++) this.put('bloco', 'bloco', box(0.045, 0.42, 0.84, 0.01), T(clamp(x0 + this.s * k, x0 + 0.02, x0 + w - 0.02), -0.24, 0), only); this.oil = [mul(T(xm, -0.36, 0)), box(W - 0.14, 0.10, 0.80, 0.01)]; this.anchor.pistoes = [xm + 0.3, 0.12, 0.75];
    } else {
      const cut = { plane: [0, 0, 1, 0] }, z0 = vee ? 0.60 : 0.52, y1 = vee ? 0.30 : 0.42; this.caseCut = cut;
      this.put('bloco', 'bloco', prism([[-z0 + 0.03, y1], [-z0 - 0.02, 0.18], [-z0 - 0.02, -0.08], [-z0 + 0.04, -0.14], [z0 - 0.04, -0.14], [z0 + 0.02, -0.08], [z0 + 0.02, 0.18], [z0 - 0.03, y1]], xa, xb, { soft: 0.4 }), null, cut);
      this.put('carter', 'bloco', prism([[-z0 + 0.05, -0.14], [-z0 + 0.07, -0.40], [-z0 + 0.15, -0.50], [z0 - 0.15, -0.50], [z0 - 0.07, -0.40], [z0 - 0.05, -0.14]], xa + 0.02, xb - 0.02, { soft: 0.9 }), null, cut); this.put('carter', 'bloco', box(W, 0.030, 2 * z0 + 0.04, 0.008), T(xm, -0.145, 0), cut);
      const list = []; for (let k = 0; k <= 9; k++) for (const sg of [-1, 1]) list.push([xa + 0.04 + (W - 0.08) * k / 9, -0.158, sg * (z0 + 0.002), RX(Math.PI)]); this.bolts('parafuso', 'bloco', list, null, 0.015, cut); for (let k = 0; k < 7; k++) this.put('carter', 'bloco', box(0.022, 0.26, 2 * z0 - 0.09, 0.008), T(xa + 0.22 + (W - 0.44) * k / 6, -0.375, 0), cut);
      this.put('corte', 'bloco', plate(rrect(W, y1 + 0.50, 0.03), 0.02, { holes: [rrect(W - 0.12, y1 + 0.40, 0.03)] }), T(xm, (y1 - 0.50) / 2, -0.011), only); this.put('corte', 'bloco', box(W, 0.030, 0.02, 0.003), T(xm, -0.145, -0.008), only);
      for (let k = 0; k <= Math.round(w / this.s); k++) this.put('bloco', 'bloco', box(0.045, 0.44, z0 - 0.06, 0.008), T(clamp(x0 + this.s * k, x0 + 0.02, x0 + w - 0.02), 0.10, -z0 / 2), only);
      this.oil = [T(xm, -0.40, -z0 / 2 + 0.05), box(W - 0.10, 0.10, z0 - 0.14, 0.01)]; this.anchor.pistoes = [x0 + w * 0.5, -0.72, 0.55];
      this.put('preto', 'bloco', lathe([[0, 0], [0.098, 0.005], [0.108, 0.03], [0.108, 0.24], [0.090, 0.27], [0, 0.275]], 28), mul(T(x0 + w * 0.90, -0.02, -(z0 + 0.02)), RX(UP)));
    }
    this.put('virabrequim', 'pistoes', rod(0.082, w + 0.62, 26), T(xm + 0.06, 0, 0)); this.K.oil = this.st.kind('oleo', this.solo('nada', 0, this.oil[1]), { glow: 'liquido' });
  }

  /** pecas que se mexem: um molde de cada, e quantas copias precisar */
  moving() {
    const { R, L, K, st } = this, forged = this.pickd.pistoes !== 'original', sk = this.slim ? -0.10 : -0.21, c = this.crown, q = R - 0.006, prof = [[q - 0.04, sk], [q - 0.004, sk], [q, sk + 0.02]];
    let y = c - 0.135; for (let k = 0; k < 3; k++) { prof.push([q, y], [q - 0.026, y], [q - 0.026, y + 0.014], [q, y + 0.014]); y += 0.036; } prof.push([q, c - 0.012], [q - 0.012, c], [R * 0.62, c], [R * 0.52, c - 0.022], [0, c - 0.022]);
    K.piston = st.kind('pistao', this.kit([['pistao', 'pistoes', lathe(prof, 34, 0, TAU, 0.5)], ...[0, 1, 2].map((k) => ['escuro', 'pistoes', lathe([[R - 0.02, c - 0.133 + k * 0.036], [R + 0.001, c - 0.133 + k * 0.036], [R + 0.001, c - 0.123 + k * 0.036], [R - 0.02, c - 0.123 + k * 0.036]], 28)]), ['aco', 'pistoes', rod(0.046, R * 1.86, 18)]]));
    const beam = forged ? [xf(box(0.032, L - 0.17, 0.040, 0.006), T(0, L / 2 + 0.01, 0)), ...[-1, 1].map((o) => xf(box(0.085, L - 0.19, 0.022, 0.006), T(0, L / 2 + 0.01, o * 0.030)))] : [xf(box(0.026, L - 0.17, 0.085, 0.006), T(0, L / 2 + 0.01, 0)), ...[-1, 1].map((o) => xf(box(0.062, L - 0.18, 0.020, 0.006), T(0, L / 2 + 0.01, o * 0.042)))];
    const eye = (r0, r1, d) => onX(plate(circle(r0, 30), d, { holes: [circle(r1, 30)], bevel: 0.006, soft: 0.8 }));
    K.rod = st.kind('biela', this.kit([['biela', 'pistoes', join([...beam, eye(0.128, 0.080, 0.095), xf(eye(0.080, 0.046, 0.085), T(0, L, 0))])], ...[-1, 1].flatMap((o) => [['biela', 'pistoes', box(0.075, 0.13, 0.045, 0.01), T(0, 0, o * 0.118)], ['parafuso', 'pistoes', bolt(0.017, 0.02), mul(T(0, -0.065, o * 0.120), RX(Math.PI))]]), ['bronze', 'pistoes', onX(plate(circle(0.081, 28), 0.098, { holes: [circle(0.074, 28)], soft: 0.8 }))]]));
    // contrapeso: leque de um lado, moente do outro
    const web = []; for (let k = 0; k <= 10; k++) { const a = Math.PI / 2 - 1.25 + k / 10 * 2.5; web.push([Math.cos(a) * 0.105, this.cr + Math.sin(a) * 0.105]); } web.push([-0.125, 0.02]); for (let k = 0; k <= 14; k++) { const a = Math.PI + 0.32 + k / 14 * (Math.PI - 0.64); web.push([Math.cos(a) * 0.32, Math.sin(a) * 0.32]); } web.push([0.125, 0.02]);
    const Wb = onX(plate(web, 0.062, { bevel: 0.010, soft: 0.5 })); K.throw = st.kind('virabrequim', this.kit([['virabrequim', 'pistoes', Wb, T(-0.098, 0, 0)], ['virabrequim', 'pistoes', Wb, T(0.098, 0, 0)], ['munhao', 'pistoes', rod(0.072, 0.16, 20), T(0, this.cr, 0)]]));
    // valvulas, molas e comando
    const vr = R * 0.42, s2 = this.yCam - 0.075 - this.yD; K.valve = st.kind('valvula', this.kit([['valvula', 'comando', lathe([[0, -0.006], [vr, -0.004], [vr, 0.010], [vr * 0.4, 0.035], [0.017, 0.075], [0.017, s2], [0, s2]], 20)], ['aco', 'comando', cyl(0.062, 0.022, 18), T(0, s2 - 0.035, 0)]]));
    K.spring = st.kind('mola', this.solo(forged || this.lift > 1.2 ? 'ouro' : 'mola', 'comando', helix(0.050, 0.2, 5, 0.0095, 6))); this.springBase = this.yD + 0.33;
    const lobe = []; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, d = Math.max(0, Math.cos(a)) ** 3; lobe.push([Math.sin(a) * (0.070 + 0.052 * this.lift * d), Math.cos(a) * (0.070 + 0.052 * this.lift * d)]); } K.lobe = st.kind('came', this.solo('eixo', 'comando', onX(plate(lobe, 0.095, { bevel: 0.006, soft: 1 }))));
    if (this.camAt) { const r = this.camAt[0][3], hole = (a) => circle(r * 0.20, 14, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); K.cam = st.kind('polia-comando', this.kit([['polcam', 'comando', onX(plate(circle(r * 0.97, 44), 0.045, { holes: [0, 1, 2, 3, 4].map((k) => hole(k / 5 * TAU)), bevel: 0.006, soft: 1 }))], ['polcam', 'comando', gear(38, r, 0.058, 0, r * 0.86)], ['parafuso', 'comando', xf(cyl(0.040, 0.075, 6, 0.005), LAY)], ...[0, 1, 2, 3, 4].map((k) => ['parafuso', 'comando', bolt(0.012, 0.012), mul(RX(k / 5 * TAU + 0.62), T(0.022, r * 0.36, 0), LAY)])])); }
  }

  /** o que anda na frente do motor: polia do virabrequim, alternador, bomba d'agua, correia */
  front() {
    const x = this.xA = this.xE + 0.165 + (this.banks.length > 1 ? 0.27 : 0.17), rib = (r, w2 = 0.09) => lathe([[r * 0.30, -w2 / 2], [r * 0.86, -w2 / 2], [r, -w2 / 2 + 0.008], ...[0, 1, 2, 3].flatMap((k) => { const a = -w2 / 2 + 0.014 + k * (w2 - 0.028) / 4, d = (w2 - 0.028) / 4; return [[r, a], [r - 0.012, a + d / 2], [r, a + d]]; }), [r, w2 / 2 - 0.008], [r * 0.86, w2 / 2], [r * 0.82, w2 / 2 - 0.022], [r * 0.34, w2 / 2 - 0.022], [r * 0.30, w2 / 2]], 40, 0, TAU, 0.3), bx = this.boxer, vee = this.t.vee;
    const P = this.pul = bx ? [[0, 0, 0.19], [0.74, 0.30, 0.070], [0.60, -0.30, 0.10]] : vee ? [[0, 0, 0.20], [1.02, 0.40, 0.070], [0.70, -0.02, 0.13]] : [[0, 0, 0.20], [0.60, 0.56, 0.070], [0.70, 0.00, 0.12]];
    if (this.f.air) P.splice(1, 2, [0.86, 0, 0.115]);
    this.put('correia', 'polias', band(loop(P, x), 0.066), null); this.K.damper = this.st.kind('damper', this.kit([['polia', 'polias', rib(0.20, 0.10), LAY], ['preto', 'polias', torus(0.155, 0.008, 40, 6), mul(T(0.046, 0, 0), LAY)], ['parafuso', 'polias', xf(cyl(0.050, 0.09, 6, 0.006), LAY), T(0.04, 0, 0)], ...[0, 1, 2].map((k) => ['poco', 'polias', cyl(0.022, 0.012, 14), mul(RX(k / 3 * TAU), T(0.030, 0.105, 0), LAY)])])); this.K.pulley = this.st.kind('polia', this.kit([['polia', 'polias', rib(1, 0.09), LAY], ['parafuso', 'polias', xf(cyl(0.25, 0.11, 6, 0.02), LAY)]]));
    if (this.f.air) {   // a ventoinha do 911, dentro do anel de fibra
      const y = 0.86, r = 0.47, X = x + 0.16; this.fan = [X, y]; this.put('fibra', 'polias', lathe([[r + 0.030, -0.16], [r + 0.012, -0.15], [r + 0.012, 0.12], [r + 0.055, 0.17], [r + 0.070, 0.165], [r + 0.030, 0.11], [r + 0.030, -0.16]], 52), mul(T(X, y, 0), LAY)); this.put('fibra', 'polias', box(0.60, 0.20, 1.5, 0.09, 3), T(X - 0.52, y - 0.05, 0));
      const blade = (k) => { const a = k / 11 * TAU, g = { p: [], n: [], e: [], i: [] }; for (let q = 0; q <= 6; q++) { const u = q / 6, rr = 0.14 + (r - 0.15) * u, tw = 0.95 - 0.35 * u; for (const e of [-1, 1]) { const b = a + e * 0.17 * (1 - 0.25 * u); g.p.push(e * 0.075 * Math.cos(tw) * -1, Math.cos(b) * rr, Math.sin(b) * rr); g.n.push(Math.sin(tw), -Math.sin(a) * Math.cos(tw), Math.cos(a) * Math.cos(tw)); g.e.push(0, 0, 0); } if (q) { const o = q * 2; g.i.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); } } return ['ventoinha', 'polias', g]; };
      this.K.fan = this.st.kind('ventoinha', this.kit([...Array.from({ length: 11 }, (_, k) => blade(k)), ['ventoinha', 'polias', lathe([[0, -0.08], [0.15, -0.08], [0.155, 0.03], [0.12, 0.07], [0.05, 0.085], [0, 0.085]], 30), LAY], ['parafuso', 'polias', xf(cyl(0.030, 0.06, 6, 0.004), LAY), T(0.10, 0, 0)]]));
    } else {
      const [ay, az] = P[1], X = x - 0.19; this.put('carcaca', 'polias', lathe([[0, -0.13], [0.10, -0.13], [0.135, -0.10], [0.140, -0.02], [0.128, -0.015], [0.128, 0.015], [0.140, 0.02], [0.135, 0.10], [0.08, 0.13], [0, 0.13]], 30), mul(T(X, ay, az), LAY)); for (let k = 0; k < 12; k++) this.put('poco', 'polias', box(0.075, 0.006, 0.030, 0.002), mul(T(X + (k % 2 ? 0.06 : -0.06), ay, az), RX(k / 12 * TAU), T(0, 0.139, 0))); this.put('cobre', 'polias', lathe([[0.129, -0.014], [0.129, 0.014]], 30), mul(T(X, ay, az), LAY)); this.put('aco', 'polias', box(0.05, 0.05, Math.abs(az) * 0.5 + 0.12, 0.012), T(X - 0.02, ay - 0.05, az * 0.6));
      const [wy, wz] = P[2]; this.put('carcaca', 'polias', lathe([[0.03, -0.20], [0.15, -0.18], [0.155, -0.10], [0.07, -0.05], [0.05, 0.02]], 26), mul(T(x - 0.01, wy, wz), LAY));
    }
    this.put('carcaca', 'polias', lathe([[0.05, -0.16], [0.24, -0.16], [0.25, -0.13], [0.16, -0.10], [0.15, -0.06], [0.05, -0.05]], 30), mul(T(this.xE + 0.24, 0, 0), LAY)); this.sign('polias', mul(T(x + 0.050, 0, 0), RY(Math.PI / 2), T(0, 0.10, 0)), 0.16, 0.05, { plain: true }); this.anchor.polias = [x + 0.25, 0.02, 0.35];
  }

  gearbox() {
    const { p } = this, pick = this.pickd, y = this.t.rotary ? 0.55 : 0, light = pick.volante === 'leve', xf0 = this.x0 - 0.30, part = 'cambio', cut = { plane: [0, 0, 1, 0] }, only = { kind: 1 }; this.gy = y; const st = this.st;
    const holes = Array.from({ length: 9 }, (_, k) => circle(0.062, 16, Math.cos(k / 9 * TAU) * 0.32, Math.sin(k / 9 * TAU) * 0.32));
    this.K.fly = st.kind('volante', this.kit([['volante', 'volante', gear(84, light ? 0.50 : 0.52, light ? 0.05 : 0.08, 0, 0.44)], light ? ['volante', 'volante', onX(plate(circle(0.46, 48), 0.030, { holes, bevel: 0.005, soft: 1 }))] : ['volante', 'volante', rod(0.47, 0.09, 48), T(0.04, 0, 0)],
      ['embreagem', 'volante', lathe([[0.13, 0.13], [0.20, 0.125], [0.32, 0.085], [0.40, 0.075], [0.41, 0.03], [0.41, 0.0]], 44), LAY && mul(RZ(Math.PI / 2))], ...Array.from({ length: 12 }, (_, k) => ['aco', 'volante', box(0.012, 0.15, 0.040, 0.004), mul(RX(k / 12 * TAU), T(-0.125, 0.20, 0), RZ(0.12))]), ...Array.from({ length: 9 }, (_, k) => ['parafuso', 'volante', bolt(0.017, 0.016), mul(RX(k / 9 * TAU), T(-0.030, 0.445, 0), RZ(Math.PI / 2))])])); this.flyX = xf0; this.span([[xf0 - 0.2, y - 0.5, -0.5], [xf0 + 0.1, y + 0.5, 0.5]], this.boxes.volante ||= [[9, 9, 9], [-9, -9, -9]]);
    this.anchor.volante = [xf0, y + 0.64, 0]; this.signFly = true;
    const n = p.drivetrain.gearRatios.length, show = Math.min(6, n), straight = pick.cambio === 'retos' || (p.gearWhine.enabled && pick.cambio === 'original'), X0 = this.x0 - 1.98, W = 1.40, step = (W - 0.30) / show; this.gears = [];
    for (let k = 0; k < show; k++) {
      const idx = Math.round(k * (n - 1) / Math.max(1, show - 1)), a = 0.135 + 0.155 * k / Math.max(1, show - 1), b = 0.46 - a, x = X0 + W - 0.17 - step * (k + 0.5), za = Math.round(a * 92), zb = Math.round(b * 92), hx = straight ? 0 : 0.42;
      this.gears.push({ idx, x, a: st.kind('ga' + k, this.solo('engrenagem', part, gear(za, a + 0.018, step * 0.60, hx))), b: st.kind('gb' + k, this.solo('engrenagem', part, gear(zb, b + 0.018, step * 0.60, -hx * a / b))), k: za / zb });
    }
    this.gyA = y + 0.17; this.gyB = y - 0.29; const xm = X0 + W / 2, yc = y - 0.05, xb = X0 + W;
    // carcaca: sino da embreagem, corpo com nervuras e a saida
    this.put('caixa', part, prism([[-0.46, yc - 0.44], [-0.50, yc - 0.30], [-0.50, yc + 0.34], [-0.40, yc + 0.54], [0.40, yc + 0.54], [0.50, yc + 0.34], [0.50, yc - 0.30], [0.46, yc - 0.44], [0.34, yc - 0.58], [-0.34, yc - 0.58]], X0, xb, { soft: 0.55 }), null, cut);
    this.put('caixa', part, lathe([[0.52, 0], [0.62, 0.16], [0.63, 0.34], [0.66, 0.34], [0.66, 0.38], [0.61, 0.38]], 44), mul(T(xb - 0.02, y, 0), LAY), cut); for (let k = 0; k < 10; k++) this.put('parafuso', part, bolt(0.018, 0.018), mul(T(xb + 0.33, y, 0), RX(k / 10 * TAU + 0.3), T(0, 0.635, 0), RZ(Math.PI / 2)), cut);
    for (let k = 1; k < 7; k++) { const x = X0 + W * k / 7; for (const sg of [-1, 1]) this.put('caixa', part, box(0.030, 0.62, 0.05, 0.010), T(x, yc + 0.02, sg * 0.505), cut); this.put('caixa', part, box(0.030, 0.045, 0.76, 0.010), T(x, yc + 0.550, 0), cut); }
    this.put('caixa', part, box(W - 0.02, 0.035, 0.045, 0.01), T(xm, yc + 0.10, 0.51), cut); this.put('caixa', part, box(W - 0.02, 0.035, 0.045, 0.01), T(xm, yc + 0.10, -0.51), cut);
    this.put('corte', part, plate(rrect(W, 1.12, 0.05), 0.02, { holes: [rrect(W - 0.13, 0.99, 0.04)] }), T(xm, yc - 0.02, -0.011), only); for (const q of [[this.gyA, 0.10], [this.gyB, 0.11]]) for (const x of [X0 + 0.055, xb - 0.055]) this.put('aco', part, lathe([[q[1] * 0.55, -0.03], [q[1], -0.03], [q[1], 0.03], [q[1] * 0.55, 0.03]], 24), mul(T(x, q[0], 0), LAY), only);
    this.put('caixa', part, lathe([[0.20, 0], [0.17, 0.10], [0.12, 0.17], [0.10, 0.17]], 28), mul(T(X0 + 0.01, this.gyB, 0), RZ(Math.PI / 2))); this.put('aco', part, lathe([[0, 0], [0.12, 0], [0.12, 0.03], [0.055, 0.04], [0.055, 0.12], [0, 0.12]], 26), mul(T(X0 - 0.15, this.gyB, 0), RZ(Math.PI / 2)));
    this.put('aco', part, rod(0.042, W + 0.42, 18), T(xm + 0.18, this.gyA, 0)); this.put('aco', part, rod(0.050, W + 0.10, 18), T(xm - 0.04, this.gyB, 0));
    this.sign('cambio', T(xm, yc + 0.24, 0.535), W * 0.62, 0.17, cut); this.sign('cambio', mul(T(xm, yc + 0.576, -0.20), RX(UP)), W * 0.6, 0.18); this.anchor.cambio = [xm, y - 0.86, 0.3];
  }

  /* ---- ar ---- */
  intake() {
    this.scoop = false;
    const { p, t, yPl, zPl, x0, xE, w, f, boxer } = this, pick = this.pickd, turbo = p.turbo.enabled, blower = p.whine.enabled, horns = pick.admissao.startsWith('cornetas'), long = pick.admissao === 'cornetaslongas', open = !['original', 'painel'].includes(pick.admissao) || t.openAir, xm = x0 + w / 2, D = this.D, part = 'admissao', itb = f.itb && !blower;
    const ends = t.rotary ? [0, 1].map((k) => ({ s: [[x0 + 0.62 + k * 1.62, 0.95, 0], [x0 + 0.52 + k * 1.62, 1.16, -0.06], [x0 + 0.50 + k * 1.62, 1.30, -0.16]], x: x0 + 0.50 + k * 1.62, z: -0.16 }))
      : this.banks.flatMap((b) => b.xs.map((x, k) => { const a = -this.R * 0.46, z = b.iz, q = (y, c) => apply(b.m, [x + a, this.yD + y, c]), at = mul(b.m, T(x + a, this.yD + 0.20, z * (D + 0.012)), RY(z > 0 ? 0 : Math.PI)); this.put('aco', part, plate(rrect(0.22, 0.17, 0.06), 0.03, { bevel: 0.006 }), at); for (const o of [-1, 1]) this.put('parafuso', part, bolt(0.015, 0.016), mul(at, T(o * 0.088, 0, 0.014), RX(Math.PI / 2))); const s = [q(0.10, 0), q(0.17, z * 0.20), q(0.21, z * D), q(0.27, z * (D + 0.13))]; return { s, x: s[3][0], b, k }; }));
    ends.forEach(({ s, x, b }) => {
      const e = s.at(-1), z1 = t.rotary ? zPl : boxer ? Math.sign(e[2]) * 0.34 : t.vee ? Math.sign(e[2] || 1) * 0.20 : zPl;
      if (horns) {
        const more = long ? 0.36 : 0, up = t.rotary ? [x, 1.62 + more, -0.2] : boxer ? [x, 1.02 + more, e[2] * 0.97] : t.vee ? [x, 1.50 + more, e[2] * 0.62] : [x, this.yD + 0.86 + more, -1.02 - more * 0.4], d = t.rotary ? [0, 1, -0.1] : boxer ? [0, 1, 0] : t.vee ? [0, 1, Math.sign(e[2]) * 0.16] : [0, 1, -0.38], path = smoothPath([...s, up], 7);
        this.put('plenum', part, tube(path, 0.064, 16)); const m = aim(up, d); this.put('carcaca', part, lathe([[0.066, -0.10], [0.088, -0.09], [0.088, 0.03], [0.066, 0.04]], 24), m); this.put('borboleta', part, cyl(0.060, 0.006, 22), mul(m, T(0, -0.03, 0), RX(0.5)));
        this.put('ouro', part, lathe([[0.064, 0.02], [0.067, 0.12], [0.085, 0.22], [0.128, 0.30], [0.142, 0.302], [0.146, 0.292], [0.140, 0.284], [0.126, 0.282], [0.078, 0.20], [0.058, 0.10], [0.058, 0.02]], 28, 0, TAU, 0.9), m); const n = norm(d); this.air.push(up.map((v, k) => v + n[k] * 0.34)); return;
      }
      const g = [x + (boxer || t.vee ? 0 : 0.02), yPl - 0.10, z1], mid = boxer ? [x, 0.96, e[2] * 0.92] : t.vee && !t.rotary ? [x, (e[1] + yPl) / 2 + 0.02, e[2] * 0.72 + z1 * 0.2] : [x, (e[1] + yPl) / 2 - 0.02, Math.min(e[2], zPl) - 0.10], path = smoothPath(boxer ? [...s, mid, [x, yPl + 0.06, z1 * 1.5], [x, yPl, z1]] : t.vee && !t.rotary ? [...s, mid, [x, yPl - 0.06, z1]] : [...s, mid, [x, yPl - 0.08, zPl]], 7);
      this.put('plenum', part, tube(path, 0.066, 16)); if (itb && !t.rotary) { const [c, d] = along(path, 0.55), m = aim(c, d); this.put('carcaca', part, lathe([[0.070, -0.07], [0.092, -0.06], [0.092, 0.06], [0.070, 0.07]], 24), m); this.put('aco', part, rod(0.012, 0.26, 10), m); }
      void g; void b;
    });
    if (horns) { this.anchor.admissao = [x0 + 0.1, yPl + 0.25, zPl]; return; }
    if (pick.admissao === 'quadrijet' && !blower) return this.fourBarrel(xm, yPl, zPl);
    if (pick.admissao === 'carbono' && !blower) this.carbonBox(xm, yPl, zPl);
    if (blower) this.blower(xm, yPl + 0.06, zPl);
    else if (boxer) {
      const cap = lathe([[0, -w / 2 - 0.03], [0.09, -w / 2 - 0.03], [0.135, -w / 2 + 0.04], [0.135, w / 2 - 0.04], [0.09, w / 2 + 0.03], [0, w / 2 + 0.03]], 30, 0, TAU, 0.9); for (const z of [-0.34, 0.34]) this.put('plenum', part, cap, mul(T(xm, yPl, z), LAY)); for (const x of [x0 + 0.12, xE - 0.12]) this.put('plenum', part, tube(smoothPath([[x, yPl, -0.34], [x, yPl + 0.13, 0], [x, yPl, 0.34]], 8), 0.075, 16)); this.sign(part, null || T(xm, yPl, 0.34), w * 0.42, 0.11, { round: 0.1365, ang: 0.62 });
    } else if (t.vee && !t.rotary) {
      this.put('plenum', part, box(w + 0.06, 0.30, 0.66, 0.11, 3), T(xm, yPl + 0.04, zPl)); for (let k = 0; k < 7; k++) this.put('plenum', part, box(w - 0.30, 0.022, 0.016, 0.007), T(xm, yPl + 0.198, zPl - 0.27 + k * 0.09)); this.put('plenum', part, box(w * 0.60, 0.018, 0.26, 0.008), T(xm, yPl + 0.200, zPl)); this.sign(part, mul(T(xm, yPl + 0.211, zPl), RX(UP)), w * 0.54, 0.20); this.sign(part, T(xm, yPl + 0.05, zPl + 0.332), w * 0.5, 0.14);
    } else {
      const cap = lathe([[0, -w / 2 - 0.03], [0.11, -w / 2 - 0.03], [0.175, -w / 2 + 0.05], [0.165, w / 2 - 0.06], [0.10, w / 2 + 0.02], [0, w / 2 + 0.02]], 32, 0, TAU, 0.9); this.put('plenum', part, cap, mul(T(xm, yPl, zPl), LAY)); for (let k = 1; k < 6; k++) this.put('plenum', part, torus(0.171, 0.010, 32, 6), mul(T(x0 + w * k / 6, yPl, zPl), LAY)); this.sign(part, T(xm, yPl, zPl), w * 0.5, 0.15, { round: 0.182, ang: 0.95 });
    }
    if (this.scoop) { this.throat = [this.bl.x - this.bl.W / 2, this.bl.y, zPl]; this.anchor.admissao = [this.bl.x, this.bl.y + 0.95, zPl]; return; }
    // corpo de borboleta na ponta e o caminho ate o filtro
    const top = blower ? [this.bl.x - this.bl.W / 2, this.bl.y, zPl] : [x0 - 0.03, yPl, zPl], z0 = boxer ? 0 : top[2]; if (boxer && !blower) { top[2] = 0; this.put('plenum', part, tube(smoothPath([[x0 + 0.12, yPl + 0.13, 0], [x0 - 0.05, yPl + 0.10, 0], [x0 - 0.14, yPl + 0.04, 0]], 6), 0.085, 18)); top[0] = x0 - 0.12; top[1] = yPl + 0.04; }
    this.put('carcaca', part, lathe([[0.098, 0], [0.118, 0.01], [0.118, 0.05], [0.104, 0.06], [0.104, 0.15], [0.116, 0.16], [0.116, 0.19], [0.096, 0.20]], 30), mul(T(top[0] + 0.02, top[1], z0), RZ(Math.PI / 2))); this.put('borboleta', part, cyl(0.092, 0.007, 26), mul(T(top[0] - 0.10, top[1], z0), RZ(Math.PI / 2 + 0.45))); this.put('aco', part, cyl(0.045, 0.05, 18), T(top[0] - 0.10, top[1] + 0.13, z0));
    this.throat = [top[0] - 0.18, top[1], z0];
    if (!turbo) {
      const q = this.throat, kind = pick.admissao, metal = kind === 'curta' || kind === 'frio' || kind === 'grosso', rr = kind === 'grosso' ? 0.135 : kind === 'curta' ? 0.090 : 0.098;
      if (kind === 'frio') { const e = [x0 - 0.92, q[1] - 1.02, z0 + 0.52], d = norm([-0.35, -0.90, 0.10]); this.put('pressao', part, tube(smoothPath([q, [q[0] - 0.20, q[1] + 0.02, z0 + 0.04], [q[0] - 0.44, q[1] - 0.14, z0 + 0.24], [e[0] + 0.03, e[1] + 0.34, e[2] - 0.02], e], 8), rr, 22)); this.clamp(q, [-1, 0, 0], rr + 0.002); this.filter(e, d, true); return; }   // desce ate o para-choque
      const e = [x0 - (kind === 'curta' ? 0.62 : 0.80), q[1] + 0.02, z0 + 0.02]; this.put(metal ? 'pressao' : 'preto', part, tube(smoothPath([q, [q[0] - (kind === 'curta' ? 0.10 : 0.18), q[1], z0], e], 6), rr, 20)); this.clamp(q, [-1, 0, 0], rr + 0.002); this.filter(e, [-1, 0, 0], open, kind === 'grosso' ? 1.32 : 1);
    }
  }
  /** quadrijet: corpo do carburador em cima do coletor, quatro bocas abertas */
  fourBarrel(x, y, z) {
    const part = 'admissao', top = y + 0.62, w = this.w; this.put('plenum', part, box(w * 0.92, 0.24, 0.62, 0.09, 3), T(x, y + 0.02, z)); this.put('plenum', part, lathe([[0.36, 0.10], [0.30, 0.20], [0.29, 0.28]], 30), T(x, y, z)); this.put('aco', part, box(0.62, 0.03, 0.56, 0.02), T(x, y + 0.29, z));
    this.put('carcaca', part, box(0.56, 0.26, 0.50, 0.04, 2), T(x, y + 0.44, z)); for (const o of [-1, 1]) { this.put('latao', part, box(0.13, 0.17, 0.40, 0.03, 2), T(x + o * 0.33, y + 0.42, z)); this.put('parafuso', part, bolt(0.016, 0.02), mul(T(x + o * 0.40, y + 0.42, z), RZ(-o * Math.PI / 2))); }
    for (const a of [-0.125, 0.125]) for (const c of [-0.115, 0.115]) { const r = c > 0 ? 0.088 : 0.100; this.put('carcaca', part, lathe([[r, -0.05], [r + 0.012, 0], [r + 0.026, 0.03], [r + 0.020, 0.036], [r - 0.006, 0.01], [r - 0.010, -0.10]], 28), T(x + a, top - 0.03, z + c)); this.put('poco', part, lathe([[0.002, -0.10], [r - 0.010, -0.10]], 24), T(x + a, top - 0.03, z + c)); this.put('borboleta', part, cyl(r - 0.016, 0.006, 22), mul(T(x + a, top - 0.085, z + c), RX(c > 0 ? 0.35 : 0.9))); this.air.push([x + a, top + 0.30, z + c]); }
    this.put('aco', part, rod(0.010, 0.62, 10), T(x, top - 0.115, z + 0.115)); this.put('malha', part, tube(smoothPath([[x + 0.34, y + 0.50, z + 0.12], [x + 0.48, y + 0.62, z + 0.20], [x + 0.62, y + 0.40, z + 0.30], [x + w * 0.42, y + 0.16, z + 0.36]], 6), 0.018, 8)); this.sign(part, T(x, y + 0.03, z + 0.312), w * 0.5, 0.13); this.sign(part, T(x, y + 0.44, z + 0.252), 0.40, 0.12, { plain: true });
    this.throat = [x, top, z]; this.anchor.admissao = [x, top + 0.34, z];
  }
  /** caixa de ar de fibra em cima do motor, com a boca virada para a frente */
  carbonBox(x, y, z) {
    const part = 'admissao', w = this.w * 0.96, h = 0.44, cy = y + (this.boxer ? 0.36 : 0.34), d = this.boxer ? 0.74 : 0.66;
    this.put('fibra3', part, box(w, h, d, 0.13, 4), T(x, cy, z)); this.put('aco', part, box(w + 0.012, 0.020, d + 0.012, 0.006), T(x, cy - 0.05, z)); for (let k = 0; k < 5; k++) for (const o of [-1, 1]) this.put('parafuso', part, bolt(0.013, 0.012), mul(T(x - w * 0.40 + k * w * 0.20, cy - 0.034, z + o * (d / 2 + 0.002)), RX(o * Math.PI / 2)));
    this.sign(part, mul(T(x, cy + h / 2 + 0.002, z), RX(UP)), w * 0.55, 0.22, { plain: true }); this.sign(part, T(x, cy + 0.06, z + d / 2 + 0.003), w * 0.5, 0.13, { plain: true });
  }
  clamp(at, d, r) { const m = aim(at, d); this.put('aco', 'mangueiras', lathe([[r, -0.018], [r + 0.006, -0.014], [r + 0.006, 0.014], [r, 0.018]], 26), m); this.put('parafuso', 'mangueiras', box(0.045, 0.022, 0.026, 0.005), mul(m, T(r + 0.014, 0, 0))); }

  /** compressor mecanico em cima do motor, com a tomada de ar de arrancada no Charger */
  blower(x, y, z) {
    const { w, xE } = this, W = Math.min(w * 0.72, 1.9), part = 'turbo', cut = { plane: [0, 0, 1, -(z + 0.10)] }, only = { kind: 1 }; this.bl = { x, y, W };
    this.put('turbofrio', part, box(W, 0.56, 0.70, 0.10, 3), T(x, y, z), cut); for (let k = 0; k < 13; k++) this.put('turbofrio', part, box(0.022, 0.03, 0.60, 0.008), T(x - W / 2 + 0.10 + k * (W - 0.2) / 12, y + 0.285, z)); for (const o of [-1, 1]) { this.put('turbofrio', part, box(0.09, 0.62, 0.76, 0.05, 2), T(x + o * W / 2, y, z), cut); this.put('corte', part, box(0.09, 0.60, 0.02, 0.004), T(x + o * W / 2, y, z + 0.092), only); } this.put('corte', part, box(W, 0.035, 0.02, 0.004), T(x, y + 0.262, z + 0.092), only); this.put('corte', part, box(W, 0.035, 0.02, 0.004), T(x, y - 0.262, z + 0.092), only);
    this.put('plenum', 'admissao', box(w * 0.94, 0.10, 0.60, 0.03, 1), T(x, y - 0.32, z)); this.K.lobA = this.st.kind('lobA', this.solo('roda', part, lobes(3, 0.165, W - 0.12, 1.0))); this.K.lobB = this.st.kind('lobB', this.solo('roda', part, lobes(3, 0.165, W - 0.12, -1.0))); this.blM = [T(x, y + 0.02, z - 0.13), T(x, y - 0.02, z + 0.145)];
    const px = (this.xA || xE + 0.3) + 0.13; this.put('aco', part, rod(0.035, px - x - W / 2 + 0.05, 14), T((px + x + W / 2) / 2, y, z)); this.blP = [px, y, z]; this.put('correia', part, band(loop([[this.gy, 0, 0.185], [y, z, 0.125]], px), 0.11)); this.put('aco', part, rod(0.06, 0.2, 16), T(px - 0.08, this.gy, 0));
    this.scoop = ['vf-charger-toretto', 'cb-charger-angie'].includes(this.base.id); if (this.scoop) { this.put('turbofrio', 'admissao', box(0.98, 0.14, 0.50, 0.05, 2), T(x, y + 0.36, z)); this.put('turbofrio', 'admissao', box(1.02, 0.34, 0.54, 0.11, 3), T(x, y + 0.60, z)); for (const o of [-0.31, 0, 0.31]) { this.put('poco', 'admissao', lathe([[0, 0], [0.125, 0]], 26), mul(T(x + o, y + 0.61, z + 0.272), RX(Math.PI / 2))); this.put('latao', 'admissao', cyl(0.116, 0.010, 26, 0.004), mul(T(x + o, y + 0.61, z + 0.262), RX(Math.PI / 2 - 0.35))); this.put('aco', 'admissao', rod(0.010, 0.25, 10), T(x + o, y + 0.61, z + 0.272)); this.put('cromo', 'admissao', torus(0.128, 0.010, 28, 7), mul(T(x + o, y + 0.61, z + 0.274), RX(Math.PI / 2))); this.air.push([x + o, y + 0.61, z + 0.5]); } }
    this.sign('turbo', mul(T(x, y + 0.29, z), RX(UP)), W * 0.62, 0.24); this.sign('turbo', T(x, y, z + 0.352), W * 0.62, 0.22, cut); this.anchor.turbo = [x, y + 0.50, z];
  }

  /** filtro em e, na direcao d: caixa de fabrica, cone, ou cogumelo da HKS */
  filter(e, d, open, big = 1) {
    const part = 'admissao', m = big === 1 ? aim(e, d) : mul(aim(e, d), S(big, big, big)), b = ((this.look.admissao || {}).b) || null; this.airDir = d;
    if (open && b === 'hks') { this.put('carcaca', part, lathe([[0.10, 0], [0.13, 0.02], [0.15, 0.10], [0.27, 0.13], [0.28, 0.16], [0.24, 0.17]], 36), m); this.put('filtro', part, lathe([[0.265, 0.15], [0.285, 0.22], [0.275, 0.32], [0.225, 0.42], [0.13, 0.48], [0, 0.50]], 36, 0, TAU, 1), m); for (let k = 0; k < 8; k++) this.put('aco', part, tube(Array.from({ length: 9 }, (_, j) => { const a = j / 8 * 1.35, q = k / 8 * TAU, r = 0.292 * Math.cos(a), y = 0.20 + 0.305 * Math.sin(a); return apply(m, [Math.cos(q) * r, y, Math.sin(q) * r]); }), 0.006, 6)); this.put('cromo', part, cyl(0.075, 0.02, 26), mul(m, T(0, 0.508, 0))); this.sign(part, mul(m, T(0, 0.521, 0), RX(UP)), 0.13, 0.06, { plain: true }); }
    else if (open) { this.put('borracha', part, lathe([[0.100, -0.03], [0.120, -0.02], [0.120, 0.05], [0.215, 0.07], [0.222, 0.10], [0.20, 0.115]], 34), m); this.put('filtro', part, pleats(0.205, 0.145, 0.40), mul(m, T(0, 0.105, 0))); this.put('borracha', part, lathe([[0.150, 0.495], [0.158, 0.505], [0.156, 0.545], [0.12, 0.556], [0, 0.556]], 34), m); this.put('cromo', part, lathe([[0.112, 0.557], [0.100, 0.575], [0, 0.578]], 30), m); for (const k of [0.18, 0.40]) this.put('aco', part, torus(0.206 - k * 0.11, 0.004, 34, 5), mul(m, T(0, 0.05 + k, 0))); this.sign(part, mul(m, T(0, 0.580, 0), RX(UP)), 0.17, 0.08, { plain: true }); }
    else { const q = [e[0] + d[0] * 0.34, e[1] + d[1] * 0.34, e[2] + d[2] * 0.34]; this.put('caixaar', part, box(0.64, 0.24, 0.62, 0.06, 2), T(q[0], q[1] - 0.12, q[2])); this.put('caixaar', part, box(0.64, 0.22, 0.62, 0.08, 2), T(q[0], q[1] + 0.12, q[2])); this.put('caixaar', part, box(0.70, 0.035, 0.68, 0.012), T(...q)); for (const o of [-0.2, 0.2]) this.put('aco', part, box(0.05, 0.10, 0.012, 0.004), T(q[0] + o, q[1], q[2] + 0.345)); for (let k = 0; k < 4; k++) this.put('caixaar', part, box(0.46, 0.014, 0.03, 0.006), T(q[0], q[1] + 0.232, q[2] - 0.18 + k * 0.12)); this.put('caixaar', part, tube(smoothPath([[q[0] + d[0] * 0.28, q[1] - 0.10, q[2]], [q[0] + d[0] * 0.48, q[1] - 0.10, q[2] + 0.04], [q[0] + d[0] * 0.58, q[1] - 0.18, q[2] + 0.10]], 5), 0.09, 18, { flat: 0.7 })); this.sign(part, T(q[0], q[1] + 0.12, q[2] + 0.313), 0.40, 0.11); }
    this.air.push(e.map((v, k) => v + d[k] * 0.72)); this.anchor.admissao = [e[0] + d[0] * 0.3, e[1] + 0.40, e[2] + d[2] * 0.3];
  }

  /* ---- escape ---- */
  exhaust() {
    const { p, t, xE, floor, boxer } = this, pick = this.pickd, turbo = p.turbo.enabled, kind = pick.coletor, iron = kind === 'fundido' || kind === 'log', thick = iron ? 0.092 : kind === 'curto' ? 0.085 : kind === 'pulsativo' ? 0.074 : 0.064, slot = iron || kind === 'curto' ? 'turboquente' : 'coletor', two = turbo && p.turbo.count > 1, vee = t.vee, D = this.D;
    const zL = this.dual ? (boxer ? [0.62, -0.62] : [0.70, -0.52]) : [vee ? 0.44 : 0.42], hot = []; this.zL = zL;
    const groups = t.rotary ? [{ z: 0.30, tubes: [0, 1].map((k) => ({ i: k, s: [[this.x0 + 0.60 + k * 1.62, 0.16, 0], [this.x0 + 0.46 + k * 1.62, 0.0, 0.06], [this.x0 + 0.50 + k * 1.62, -0.25, 0.22]] })) }]
      : this.banks.map((b) => { const z = -b.iz, side = boxer ? Math.sign(apply(b.m, [0, 1, 0])[2]) : z; return { z: boxer ? side * 0.94 : vee ? side * 1.40 : 0.74, side, tubes: b.xs.map((x, k) => { const q = (a, y, c) => apply(b.m, [x + a, this.yD + y, c]), e = this.R * 0.46, g = this.s / 2 * (b.flip ? -1 : 1), s = [q(e, 0.10, 0), q(e, 0.15, z * 0.20), q(e, 0.17, z * D), q(e + (g - e) * 0.3, 0.16, z * (D + 0.10))]; if (!boxer) s.push(q(g, -0.02, z * (D + 0.20))); else s.push(q(e + (g - e) * 0.6, 0.02, z * (D + 0.19))); if (!vee) s.push([x + g, 0.62, 0.75], [x + g, 0.15, 0.74]); return { i: b.row[k], s }; }) }; });
    if (pick.ponteira === 'zoomies' && !t.rotary) return this.zoomies(groups, slot);
    const rails = groups.map((g) => [xE + 0.34, floor + (g.side < 0 && !boxer ? 0.24 : 0.10), g.z]);
    groups.forEach((g, gi) => {
      const rail = [xE + 0.34, floor + (g.side < 0 && !boxer ? 0.24 : 0.10), g.z], n = g.tubes.length;
      g.tubes.sort((a, b) => a.s.at(-1)[0] - b.s.at(-1)[0]).forEach((q, k) => {
        const last = q.s.at(-1), lane = kind === 'longo' ? (n - 1 - k) * 0.060 : 0, wob = kind === 'desigual' ? (k % 2 ? 0.17 : -0.02) : 0, rx = last[0] + 0.15, a = k / Math.max(1, n) * TAU, fan = 0.045;
        const pts = [...q.s, [rx, rail[1] + 0.05 + lane + wob * 0.5, g.z + wob * 0.6], [Math.max(rx + 0.14, last[0] + 0.40), rail[1] + lane + wob, g.z], ...(kind === 'desigual' && k % 2 ? [[(rx + xE) / 2, rail[1] - 0.10, g.z + 0.12]] : []), [xE + 0.12, rail[1] + lane * 0.4 + Math.cos(a) * fan, g.z + Math.sin(a) * fan], [rail[0] - 0.02, rail[1] + Math.cos(a) * fan * 0.8, rail[2] + Math.sin(a) * fan * 0.8]].filter((v, j, all) => !j || j < q.s.length || v[0] > all[j - 1][0] + 0.02 || j === all.length - 1);
        const line = p.cylinders[q.i].line, over = kind === 'cruzado' && groups.length > 1 && line !== undefined && line !== (p.cylinders[q.i].bank || 0), step = kind === 'escalonado' ? (v) => 0.054 + 0.012 * Math.min(2, Math.floor(v * 3)) : null;
        let path = pts;
        if (iron) path = [...q.s.slice(0, -1), [last[0], last[1] + 0.05, last[2]], [last[0] + 0.05, rail[1] + 0.02, g.z]];                     // boca curta que cai no tronco
        else if (over) { const o = rails[1 - gi], dy = -0.20 - 0.10 * (k % 2); path = [...q.s, [rx, rail[1] + 0.05 + lane, g.z], [xE - 0.10, rail[1] + dy * 0.7, g.z * 0.72], [xE + 0.08, Math.min(rail[1], o[1]) + dy, 0], [xE + 0.24, o[1] + dy * 0.5, o[2] * 0.72], [o[0] + 0.02, o[1] + Math.cos(a) * fan, o[2] + Math.sin(a) * fan]].filter((v, j, all) => !j || j < q.s.length || v[0] > all[j - 1][0] + 0.02); }   // atravessa por baixo ate o outro lado
        else if (kind === 'triy' && n >= 4 || kind === 'pulsativo') { const e = [xE + 0.02, rail[1] + (k % 2 ? 0.105 : -0.075), g.z + (k % 2 ? 0.05 : -0.05)]; path = [...q.s, [rx, e[1] + 0.04, g.z], [Math.max(rx + 0.12, last[0] + 0.36), e[1] + lane, e[2]], [e[0], e[1] + Math.cos(a) * 0.03, e[2] + Math.sin(a) * 0.03]].filter((v, j, all) => !j || j < q.s.length || v[0] > all[j - 1][0] + 0.02 || j === all.length - 1); }
        this.runs[q.i] = { it: this.pipe(slot, 'coletor', smoothPath(path, 7), step || thick * (kind === 'desigual' && k % 2 ? 0.86 : 1), 16, 0.75), g: over ? 1 - gi : gi };
      });
      if (iron) { const xa = Math.min(...g.tubes.map((q) => q.s.at(-1)[0])) - 0.10; this.put(slot, 'coletor', tube([[xa - 0.02, rail[1] + 0.01, g.z], [xa, rail[1], g.z], [rail[0] - 0.02, rail[1], g.z]], (v) => (v < 0.02 ? 0.05 : 0.118), 20)); for (const q of g.tubes) this.put(slot, 'coletor', box(0.26, 0.05, 0.22, 0.015), T(q.s.at(-1)[0], rail[1] + 0.10, g.z)); }
      if (kind === 'triy' && n >= 4 || kind === 'pulsativo') for (const u of [0, 1]) { const e = [xE + 0.02, rail[1] + (u ? 0.105 : -0.075), g.z + (u ? 0.05 : -0.05)]; this.put('aco', 'coletor', xf(lathe([[0.088, -0.09], [0.094, -0.05], [0.082, 0.05]], 24), LAY), T(e[0], e[1], e[2])); this.put(slot, 'coletor', tube(smoothPath([[e[0] + 0.02, e[1], e[2]], [e[0] + 0.14, e[1], e[2]], [rail[0] + 0.02, rail[1] + (u ? 0.03 : -0.03), g.z]], 6), 0.080, 18)); }
      const m = mul(T(rail[0] - 0.02, rail[1], rail[2]), LAY); this.put(slot, 'coletor', lathe([[0.105, -0.12], [0.128, -0.09], [0.130, 0.02], [0.096, 0.13]], 28), m); this.put('aco', 'coletor', lathe([[0.096, 0.13], [0.135, 0.13], [0.135, 0.155], [0.096, 0.155]], 28), m); this.put('aco', 'coletor', lathe([[0.096, 0.160], [0.135, 0.160], [0.135, 0.185], [0.096, 0.185]], 28), m); for (let k = 0; k < 3; k++) this.put('parafuso', 'coletor', bolt(0.014, 0.014), mul(m, RY(k / 3 * TAU), T(0.116, 0.185, 0)));
      this.put('aco', 'coletor', lathe([[0, 0], [0.020, 0], [0.020, 0.05], [0.028, 0.05], [0.028, 0.09], [0.016, 0.10], [0.016, 0.15], [0, 0.15]], 12), mul(m, T(0.06, 0.02, 0.10), RX(0.9))); this.sign('coletor', mul(m, T(0, -0.035, 0), RZ(Math.PI / 2)), 0.17, 0.055, { round: 0.1315, ang: g.side < 0 ? 0.6 : 1.1, plain: true }); hot.push([rail[0] + 0.16, rail[1], rail[2]]);
    });
    this.anchor.coletor = t.rotary ? [this.x0 + 1.3, floor - 0.30, 0.4] : [this.x0 + 0.25, floor - 0.22, groups.at(-1).z];

    const y = floor + 0.10, k0 = turbo ? clamp(0.80 + p.turbo.torqueGain * 0.16, 0.95, 1.30) * (two ? 0.84 : 1) : 1, line0 = xE + this.tx + (turbo ? 1.62 : 0.98);
    if (turbo) {
      const units = two ? (hot.length > 1 ? hot.map((h) => [h]) : [[hot[0]], [hot[0]]]) : [hot]; this.cold = [];
      units.forEach((src, u) => {
        const s2 = src[0][2] > 0 ? 1 : -1, c = two ? (hot.length > 1 ? [xE + 1.14 + this.tx, boxer ? 0.10 : s2 > 0 ? 0.40 : 0.72, s2 * (boxer ? 0.88 : 0.84)] : [xE + 1.14 + this.tx + (u ? 0.10 : 0), u ? 0.98 : 0.46, u ? -0.60 : 0.62]) : [xE + 1.14 + this.tx, 0.74, 0.16], inl = [c[0] - 0.24 * k0, c[1] - 0.42 * k0, c[2] + 0.05]; this.turbine(c, k0, u);
        src.forEach((h) => { const it = this.pipe('coletor', 'coletor', smoothPath([h, [h[0] + 0.14, h[1] + 0.02, h[2]], [inl[0] - 0.02, inl[1] - 0.18, (inl[2] + h[2]) / 2], inl], 8), 0.092, 18, 0.75); hot.forEach((q, gi) => { if (q === h) (this.mainOf[gi] ||= []).push({ it, next: u }); }); });
        const L = zL[Math.min(u, zL.length - 1)], out = [c[0] - 0.52 * k0, c[1], c[2]]; (this.dual && !two ? zL : [L]).forEach((z, q) => { this.downs[u * 2 + q] = this.pipe('linha', 'escape', smoothPath([out, [out[0] - 0.14, out[1] - 0.08, out[2] - 0.10 * (q ? 1 : -1)], [out[0] - 0.08, out[1] - 0.50, (out[2] + z) / 2 - 0.08], [c[0] - 0.05, y + 0.08, z], [line0, y, z]], 8), 0.098, 18, 0.10, 1); });
      });
      this.cooler();
    } else hot.forEach((h, gi) => { const go = this.dual && hot.length === 1 ? zL : [zL.reduce((a, q) => (Math.abs(q - h[2]) < Math.abs(a - h[2]) ? q : a))]; go.forEach((z) => { const it = this.pipe('linha', 'escape', smoothPath([h, [h[0] + 0.14, h[1], h[2]], [(h[0] + line0) / 2 + 0.08, (h[1] + y) / 2, (h[2] + z) / 2], [line0 - 0.08, y, z], [line0, y, z]], 8), 0.092, 18, 0.10, 1); (this.mainOf[gi] ||= []).push({ it, next: -1 }); }); });
    const cr = this.dual && p.exhaust.cross, far = cr ? line0 + (cr.kind === 'h' ? 0.62 : 1.05) : line0;
    if (!cr) { zL.forEach((z, k) => this.line(z, k, line0, y)); return; }
    this.crossing(cr.kind, line0, far, y, zL);
    if (cr.kind === 'y') { this.zL = [(zL[0] + zL[1]) / 2]; this.dual = false; this.line(this.zL[0], 0, far, y); } else zL.forEach((z, k) => this.line(z, k, far, y));
    this.anchor.escape = [(line0 + far) / 2, y + 0.34, (zL[0] + zL[1]) / 2];
  }

  /** X, H ou Y entre as duas linhas, de xa ate xb */
  crossing(kind, xa, xb, y, zL) {
    const pr = 0.092, m = (xa + xb) / 2, c = (zL[0] + zL[1]) / 2, weld = (x, z, d) => this.put('aco', 'escape', torus(pr + 0.002, 0.007, 26, 6), mul(aim([x, y, z], d)));
    for (const z of zL) {
      const s = Math.sign(z - c);
      if (kind === 'h') { this.put('linha', 'escape', tube([[xa, y, z], [m, y, z], [xb, y, z]], pr, 20)); weld(m - 0.16, z, [1, 0, 0]); weld(m + 0.16, z, [1, 0, 0]); }
      else if (kind === 'x') { this.put('linha', 'escape', tube(smoothPath([[xa, y, z], [xa + 0.10, y, z], [m - 0.16, y, c + s * 0.10], [m, y, c + s * 0.060], [m + 0.16, y, c + s * 0.10], [xb - 0.10, y, z], [xb, y, z]], 8), pr, 20)); weld(xa + 0.10, z, [1, 0, 0]); weld(xb - 0.10, z, [1, 0, 0]); }
      else { this.put('linha', 'escape', tube(smoothPath([[xa, y, z], [xa + 0.10, y, z], [m + 0.02, y, c + s * 0.11], [xb - 0.26, y, c + s * 0.035]], 8), pr, 20)); weld(xa + 0.10, z, [1, 0, 0]); }
    }
    if (kind === 'h') { this.put('linha', 'escape', tube([[m, y, zL[0]], [m, y, c], [m, y, zL[1]]], 0.074, 18)); for (const z of zL) this.put('aco', 'escape', torus(0.077, 0.007, 24, 6), aim([m, y, z + Math.sign(c - z) * 0.10], [0, 0, 1])); }
    if (kind === 'x') this.put('aco', 'escape', box(0.30, 0.012, 0.018, 0.004), T(m, y + pr * 0.76, c));   // o cordao de solda no meio do X
    if (kind === 'y') this.put('linha', 'escape', xf(lathe([[0.125, -0.16], [0.130, -0.10], [0.112, 0.10], [0.090, 0.18]], 28), LAY), T(xb - 0.17, y, c));
  }

  /** catalisador, abafador e ponteira de um lado */
  line(z, first, line0, y) {
    const { t } = this, pick = this.pickd, side = pick.escape === 'lateral', cat = t.noCat ? pick.catalisador === 'rua' : pick.catalisador !== 'sem', sport = pick.catalisador === 'esportivo', muf = pick.abafador, exit = pick.ponteira, short = side || exit === 'boomtube' || exit === 'sidepipe' || exit === 'topo', pr = 0.082;
    const cx = line0 + 0.40, mx = line0 + (short ? 1.10 : 1.34), mw = short ? 0.60 : 1.02, end = line0 + (short ? 1.62 : 2.24), out = z < 0 ? -1 : 1, X = (x) => mul(T(x, y, z), LAY), cut = { plane: [0, 0.55, 0.835, -(0.55 * y + 0.835 * z)] }, only = { kind: 1 }, face = (x) => mul(T(x, y, z), RX(-0.585)), seg = (a, b, part = 'escape') => { if (b - a > 0.03) this.put('linha', part, xf(lathe([[pr, -(b - a) / 2], [pr, (b - a) / 2]], 22), LAY), T((a + b) / 2, y, z)); };
    const ringAt = (x, r, part) => this.put('aco', part, torus(r, 0.008, 28, 6), X(x)); this.put('la', 0, box(0.001, 0.001, 0.001), T(line0, y, z));
    if (cat) {
      seg(line0 - 0.02, cx - 0.30); this.put('catalisador', 'catalisador', lathe([[pr, -0.34], [0.110, -0.30], [0.205, -0.20], [0.205, 0.20], [0.110, 0.30], [pr, 0.34]], 40, 0, TAU, 0.5), X(cx), cut); for (const o of [-0.20, 0.20]) this.put('aco', 'catalisador', torus(0.207, 0.010, 40, 6), X(cx + o), cut); for (const o of sport ? [0] : [-0.095, 0.095]) this.put(sport ? 'ouro' : 'colmeia', 'catalisador', gear(sport ? 26 : 46, 0.190, sport ? 0.20 : 0.155), T(cx + o, y, z));
      this.sign('catalisador', T(cx, y, z), 0.30, 0.11, { round: 0.2065, ang: 2.05 }); this.sign('catalisador', T(cx, y, z), 0.30, 0.11, { round: 0.2065, ang: -0.72 }); seg(cx + 0.30, muf === 'direto' ? end : mx - mw / 2);
    } else { seg(line0 - 0.02, muf === 'direto' ? end : mx - mw / 2); if (!first) this.span([[cx - 0.3, y - 0.15, z - 0.15], [cx + 0.3, y + 0.15, z + 0.15]], this.boxes.catalisador ||= [[9, 9, 9], [-9, -9, -9]]); }
    if (muf !== 'direto') {
      const R = { original: 0.255, silencioso: 0.305, esportivo: 0.20, rua: 0.255, camaras: 0.26, glasspack: 0.150, valvula: 0.235, ressonador: 0.170 }[muf] * (this.dual ? 0.94 : 1), sq = muf === 'camaras' ? [0.76, 1.20] : muf === 'original' || muf === 'silencioso' || muf === 'rua' || muf === 'valvula' ? [0.88, 1.16] : [1, 1], at = mul(X(mx), S(sq[0], 1, sq[1])), k = muf === 'camaras' ? 4.5 : sq[0] < 1 ? 2.8 : 2;
      this.put('abafador', 'abafador', duct([[-mw / 2 - 0.03, pr, pr, 2], [-mw / 2 - 0.005, R * 0.80, R * 0.80, k], [-mw / 2 + 0.03, R, R, k], [mw / 2 - 0.03, R, R, k], [mw / 2 + 0.005, R * 0.80, R * 0.80, k], [mw / 2 + 0.03, pr, pr, 2]], 48), at, cut); for (const o of [-1, 1]) this.put('abafador', 'abafador', duct([[-0.012, R + 0.002, R + 0.002, k], [-0.008, R + 0.012, R + 0.012, k], [0.008, R + 0.012, R + 0.012, k], [0.012, R + 0.002, R + 0.002, k]], 48), mul(X(mx + o * (mw / 2 - 0.035)), S(sq[0], 1, sq[1])), cut);
      // a chapa serrada em volta da janela
      const skin = (q) => (Math.abs(Math.cos(q) / (R * sq[0])) ** k + Math.abs(Math.sin(q) / (R * sq[1])) ** k) ** (-1 / k) + 0.003;
      for (const q of [-0.582, Math.PI - 0.582]) this.put('corte', 'abafador', box(mw - 0.07, 0.016, 0.012, 0.003), mul(T(mx, y, z), RX(q), T(0, skin(q) - 0.012, 0)), only);
      if (muf === 'camaras') { const L = mw * 0.24; for (const [q, a] of short ? [[-0.12, 1], [0.24, -1]] : [[-0.27, 1], [0.04, -1], [0.32, 1]]) for (const o of [-1, 1]) this.put('ouro', 'abafador', box(L, 0.018, R * 1.8, 0.004), mul(T(mx + mw * q, y + o * a * 0.055, z), RZ(o * a * 0.62))); }
      else {
        this.put('miolo', 'abafador', rod(0.066, mw * 0.94, 20, 0.002), T(mx, y, z)); const holes = []; for (let q = 0; q < Math.round(mw / 0.075); q++) for (let a = 0; a < 7; a++) holes.push(xf(lathe([[0, 0], [0.012, 0]], 7), mul(T(-mw * 0.44 + q * 0.075, 0, 0), RX(a / 7 * TAU + (q % 2) * 0.45), T(0, 0.0672, 0)))); this.put('poco', 'abafador', join(holes), T(mx, y, z));
        if (muf === 'esportivo' || muf === 'glasspack' || muf === 'ressonador') this.put('la', 'abafador', lathe([[0.075, -mw * 0.43], [R * 0.93, -mw * 0.43], [R * 0.93, mw * 0.43], [0.075, mw * 0.43]], 30), X(mx), { plane: [0, 0.55, 0.835, -(0.55 * y + 0.835 * z) + 0.035] });
        else { const nb = muf === 'silencioso' ? 5 : 3; for (let q = 1; q <= nb; q++) this.put('aco', 'abafador', lathe([[0.070, -0.010], [R * 0.97, -0.010], [R * 0.97, 0.010], [0.070, 0.010]], 36), mul(X(mx - mw / 2 + mw * q / (nb + 1)), S(sq[0], 1, sq[1])), cut); }
      }
      for (const a of [-0.95, 0.95]) this.sign('abafador', T(mx, y, z), mw * 0.62, Math.min(0.19, R * 0.85), { round: skin, ang: a, plane: a > 0 ? cut.plane : null });
      if (muf === 'ressonador') { const zz = z + 0.27 * out; this.put('linha', 'abafador', tube(smoothPath([[mx - mw / 2 - 0.10, y, z + 0.04 * out], [mx - mw / 2 - 0.08, y - 0.03, zz - 0.06 * out], [mx - mw / 2 + 0.06, y - 0.05, zz], [mx + mw * 0.36, y - 0.05, zz]], 7), 0.052, 16)); this.put('aco', 'abafador', xf(lathe([[0, 0], [0.056, 0], [0.056, 0.03], [0, 0.034]], 22), LAY), T(mx + mw * 0.36, y - 0.05, zz)); }   // tubo cego do ressonador
      if ((this.look.abafador || {}).b === 'valvetronic' || muf === 'valvula') this.valve(mx + mw / 2 + 0.13, y, z); seg(mx + mw / 2, end);
    } else if (!first) this.span([[mx - 0.5, y - 0.15, z - 0.15], [mx + 0.5, y + 0.15, z + 0.15]], this.boxes.abafador ||= [[9, 9, 9], [-9, -9, -9]]);
    for (const x of cat ? [cx - 0.35, cx + 0.35] : []) ringAt(x, pr, 'escape'); ringAt(end - 0.06, pr, 'escape'); this.exit(exit, side, end, y, z, pr, out);
    if (!first) { this.anchor.catalisador = [cx, y + 0.42, z]; this.anchor.abafador = [mx, y + 0.48, z]; this.anchor.escape = [end + (side ? 0.3 : -0.20), y + 0.34, z]; if (!side) this.anchor.ponteira = short ? [end + 0.75, y + 0.40, z + 0.35 * out] : [end + 0.35, y + 0.40, z]; }
  }
  /** valvula do escape: borboleta no cano com o motorzinho em cima */
  valve(x, y, z) { const m = mul(T(x, y, z), LAY); this.put('carcaca', 'abafador', lathe([[0.084, -0.05], [0.104, -0.045], [0.104, 0.045], [0.084, 0.05]], 28), m); this.put('aco', 'abafador', cyl(0.012, 0.30, 10), T(x, y + 0.06, z)); this.put('preto', 'abafador', box(0.13, 0.10, 0.11, 0.02, 1), T(x, y + 0.23, z)); this.put('aco', 'abafador', box(0.15, 0.012, 0.13, 0.004), T(x, y + 0.175, z)); this.put('fio', 'abafador', tube(smoothPath([[x - 0.06, y + 0.23, z], [x - 0.16, y + 0.26, z - 0.05], [x - 0.24, y + 0.16, z - 0.16]], 6), 0.012, 7)); }

  /** fim da linha: ponteira atras, ou um dos canos que saem do lado do carro */
  exit(kind, side, end, y, z, pr, out) {
    const part = 'ponteira';
    if (kind === 'boomtube') {   // o cano dobra para fora e abre numa boca chata, com duas divisorias
      const e = [end + 0.42, y - 0.03, z + 0.34 * out], d = [0.34, -0.06, 0.94 * out], m = aim(e, d), rim = 0.40; this.put('linha', part, tube(smoothPath([[end - 0.02, y, z], [end + 0.16, y, z + 0.03 * out], [end + 0.33, y - 0.01, z + 0.16 * out], e], 7), pr, 20));
      this.put('ponteira', part, duct([[-0.03, pr, pr, 2], [0.04, pr * 1.12, pr, 2.2], [0.20, 0.215, 0.076, 3.4], [0.28, 0.248, 0.070, 5], [rim, 0.250, 0.070, 6]]), m); this.put('ponteira', part, duct([[rim - 0.035, 0.254, 0.074, 6], [rim, 0.256, 0.076, 6], [rim + 0.008, 0.250, 0.070, 6], [rim, 0.240, 0.060, 6], [rim - 0.16, 0.238, 0.058, 6]]), m);
      for (const o of [-0.080, 0.080]) this.put('aco', part, box(0.010, 0.15, 0.116, 0.002), mul(m, T(o, rim - 0.085, 0))); this.put('poco', part, box(0.47, 0.006, 0.114, 0.002), mul(m, T(0, rim - 0.15, 0))); this.sign(part, mul(m, T(0, 0.31, 0.074), RZ(0)), 0.30, 0.06); const h = Math.hypot(...d); this.tips.push([...e.map((v, k) => v + d[k] / h * rim), ...d]); return;
    }
    if (kind === 'sidepipe') {   // corre ao longo da soleira, com protecao furada por fora
      const zz = z + 0.34 * out, a = end + 0.46, len = 1.10, b = a + len, r = 0.128, R = 0.158; this.put('ponteira', part, tube(smoothPath([[end - 0.02, y, z], [end + 0.12, y, z + 0.05 * out], [end + 0.30, y, zz - 0.05 * out], [a, y, zz]], 7), (q) => pr + (r - pr) * q * q, 20)); this.put('ponteira', part, xf(lathe([[r, 0], [r, len], [r * 0.9, len + 0.05], [0.090, len + 0.10]], 32), LAY), T(a, y, zz));
      const from = out > 0 ? -0.35 : Math.PI - 0.95, arc = 1.3 + Math.PI * 0.55, holes = []; this.put('aco', part, xf(lathe([[R - 0.006, 0.05], [R, 0.06], [R, len - 0.06], [R - 0.006, len - 0.05]], 30, from, from + arc), LAY), T(a, y, zz)); for (let k = 0; k < 14; k++) for (let j = 0; j < 7; j++) { const q = from + arc * (j + 0.5 + (k % 2 ? 0.25 : -0.25)) / 7; holes.push(xf(cyl(0.017, 0.010, 10), mul(T(a + 0.11 + k * (len - 0.22) / 13, y, zz), LAY, RY(-q), T(R, 0, 0), LAY))); }
      this.put('poco', part, join(holes)); const e = [b + 0.36, y - 0.05, zz + 0.16 * out], d = [0.78, -0.12, 0.60 * out], m = aim(e, d); this.put('ponteira', part, tube(smoothPath([[b + 0.08, y, zz], [b + 0.18, y, zz + 0.01 * out], e], 7), 0.092, 20)); this.put('ponteira', part, lathe([[0.092, -0.01], [0.100, 0], [0.100, 0.03], [0.092, 0.036], [0.082, 0.03], [0.080, -0.06]], 28), m); this.put('poco', part, lathe([[0.002, -0.05], [0.081, -0.05]], 28), m); this.tips.push([...e, ...d]); return;
    }
    if (side) { const e = [end + 0.30, y - 0.04, z + 0.50]; this.put('linha', 'escape', tube(smoothPath([[end - 0.02, y, z], [end + 0.14, y, z + 0.06], e], 7), pr, 18)); this.put('ponteira', part, lathe([[0.088, 0], [0.100, 0.02], [0.105, 0.24], [0.098, 0.245], [0.088, 0.22], [0.080, 0.02]], 26), mul(T(e[0] - 0.02, e[1], e[2] - 0.03), RY(-0.42), RX(Math.PI / 2))); this.tips.push([e[0] + 0.10, e[1], e[2] + 0.22, 0.4, 0, 1]); return; }
    if (this.tail(kind, end, y, z, pr, out)) return;
    const L = mul(T(end - 0.04, y, z), LAY), b = (this.look.ponteira || {}).b, twin = !kind || kind === 'original' ? ['valvetronic', 'akrapovic', 'capristo', 'eisenmann', 'supersprint', 'remus', 'milltek', 'ipe', 'armytrix', 'fi', 'borla', 'corsa'].includes(b) : false;
    if (twin) { for (const o of [-1, 1]) { const e = [end + 0.24, y, z + o * 0.135]; this.put('linha', part, tube(smoothPath([[end - 0.08, y, z], [end + 0.03, y, z + o * 0.025], [end + 0.14, y, z + o * 0.11], e], 6), 0.066, 18)); this.muzzle('original', mul(T(e[0] - 0.03, y, e[2]), LAY)); this.tips.push([e[0] + 0.30, y, e[2], 1, 0, 0]); } return; }
    const len = this.muzzle(kind || 'original', L); this.tips.push([end + len - 0.02, y, z, 1, 0, 0]);
  }

  /** saidas com mais de uma boca, e as que saem para cima */
  tail(kind, end, y, z, pr, out) {
    const part = 'ponteira', bend = (pts, r) => this.put('linha', part, tube(smoothPath(pts, 7), r, 18)), c = this.zL.length > 1 ? (this.zL[0] + this.zL[1]) / 2 : z, two = this.zL.length > 1;
    const row = (zs, r, k, far = 0.34) => { for (const q of zs) { bend([[end - 0.08, y, z], [end + 0.03, y, z + (q - z) * 0.15], [end + far - 0.12, y, z + (q - z) * 0.88], [end + far, y, q]], r); const len = this.muzzle(k, mul(T(end + far - 0.03, y, q), LAY)); this.tips.push([end + far + len - 0.04, y, q, 1, 0, 0]); } return true; };
    if (kind === 'titanio') return row(two ? [c + out * 0.135] : [z - 0.135, z + 0.135], 0.070, 'titanio', two ? 0.62 : 0.34);
    if (kind === 'tripla') return row(two ? (out > 0 ? [c + 0.215, c] : [c - 0.215]) : [z - 0.215, z, z + 0.215], 0.058, 'tripla', two ? 0.62 : 0.36);
    if (kind === 'quadrupla') return row(two ? [z - 0.135, z + 0.135] : [z - 0.43, z - 0.16, z + 0.16, z + 0.43], 0.062, 'original', two ? 0.30 : 0.46);
    if (kind === 'italiana') return row(two ? [z - 0.085, z + 0.085] : [z - 0.36, z - 0.19, z + 0.19, z + 0.36], 0.044, 'italiana', 0.34);
    if (kind === 'flauta') return row([z - 0.10, z + 0.10], 0.042, 'flauta', 0.30);
    if (kind === 'topo' || kind === 'chamine') {
      const tall = kind === 'chamine', top = y + (tall ? 1.95 : 1.30), x = end + (tall ? 0.34 : 0.30), lean = tall ? 0 : 0.10, zz = z * (tall ? 1 : 0.62), r = tall ? 0.105 : 0.088, e = [x + lean, top, zz];
      bend([[end - 0.04, y, z], [end + 0.10, y, z], [x, y + 0.14, (z + zz) / 2], [x + lean * 0.4, y + (tall ? 0.42 : 0.60), zz], [x + lean * 0.6, y + (tall ? 0.50 : 0.72), zz]], pr); const at = [x + lean * 0.6, y + (tall ? 0.48 : 0.70), zz], d = norm([lean * 0.4, 1, 0]), m = aim(at, d), h = top - at[1];
      this.put('ponteira', part, lathe([[pr, 0], [r, 0.05], [r, h - (tall ? 0.16 : 0.03)], [r + 0.010, h - 0.01], [r, h], [r - 0.012, h - 0.02], [r - 0.012, h - 0.20]], 30), m); this.put('poco', part, lathe([[0.002, h - 0.18], [r - 0.013, h - 0.18]], 28), m);
      if (tall) { const R = 0.150, holes = []; this.put('aco', part, lathe([[R - 0.006, 0.10], [R, 0.11], [R, h - 0.42], [R - 0.006, h - 0.41]], 34), m); for (let k = 0; k < 9; k++) for (let j = 0; j < 12; j++) holes.push(xf(cyl(0.017, 0.010, 10), mul(m, RY((j + (k % 2) / 2) / 12 * TAU), T(R, 0.17 + k * (h - 0.66) / 8, 0), RZ(Math.PI / 2)))); this.put('poco', part, join(holes)); }   // protecao furada para ninguem encostar
      this.sign(part, mul(m, T(0, h * 0.86, 0), RZ(Math.PI / 2)), 0.20, 0.07, { round: r + 0.002, ang: 0.8 }); this.tips.push([...e, d[0], d[1], d[2]]); return true;
    }
    return false;
  }

  /** zoomies: cada cilindro tem o seu cano, varrido para tras e para cima. Nao ha coletor nem linha */
  zoomies(groups, slot) {
    void slot; for (const g of groups) { const out = g.side < 0 ? -1 : 1; g.tubes.forEach((q, k) => { const s = q.s.slice(0, 4), l = s[3], r = 0.074, b = [l[0] + 0.52, l[1] - 0.06, l[2] + 0.46 * out], e = [l[0] + 0.88, l[1] + 0.32, l[2] + 0.60 * out], d = [e[0] - b[0], (e[1] - b[1]) * 1.25, (e[2] - b[2]) * 0.8], m = aim(e, d);
      this.runs[q.i] = { it: this.pipe('ponteira', 'ponteira', smoothPath([...s, [l[0] + 0.14, l[1] - 0.20, l[2] + 0.20 * out], b, e], 8), r, 18, 0.75), g: 0 }; this.put('ponteira', 'ponteira', lathe([[r, -0.012], [r + 0.007, 0], [r + 0.004, 0.012], [r - 0.006, 0.006], [r - 0.010, -0.06]], 24), m); this.put('poco', 'ponteira', lathe([[0.002, -0.05], [r - 0.008, -0.05]], 24), m); this.tips.push([...e, ...d]); if (out > 0 && k === g.tubes.length - 1) this.anchor.ponteira = [e[0] + 0.10, e[1] + 0.24, e[2]]; if (out > 0 && !k) this.anchor.coletor = [l[0] + 0.1, l[1] - 0.50, l[2] + 0.2]; }); }
    this.boxes.coletor ||= this.boxes.ponteira;
  }

  /** turbina quente a esquerda, compressor frio a direita, no mesmo eixo */
  turbine([x, y, z], k, u) {
    const p = this.p, part = 'turbo', cut = { plane: [0.25, 0, 0.97, -(0.25 * (x + 0.27 * k) + 0.97 * z)] }, snail = (r0, r1, rho, turns = 0.93) => { const c = []; for (let a = 0; a <= 38; a++) { const q = -0.5 * Math.PI + a / 38 * TAU * turns, rr = rho * (0.93 + 0.12 * a / 38); c.push([0, Math.cos(q) * rr, Math.sin(q) * rr]); } return tube(c, (q) => (r0 + (r1 - r0) * q) * k, 20); }, C = (dx, m = I4) => mul(T(x + dx * k, y, z), m);
    this.put('turboquente', part, snail(0.075, 0.150, 0.265 * k), C(-0.24)); this.put('turboquente', part, lathe([[0, -0.085 * k], [0.27 * k, -0.085 * k], [0.27 * k, 0.085 * k], [0, 0.085 * k]], 32), C(-0.24, LAY)); this.put('turboquente', part, lathe([[0.17 * k, 0], [0.165 * k, 0.20 * k], [0.195 * k, 0.20 * k], [0.195 * k, 0.25 * k], [0.12 * k, 0.25 * k]], 30), C(-0.32, RZ(Math.PI / 2))); this.put('turboquente', part, box(0.22 * k, 0.05 * k, 0.26 * k, 0.012), C(-0.28, T(0, -0.46 * k, 0.05))); this.put('turboquente', part, box(0.17 * k, 0.20 * k, 0.20 * k, 0.03), C(-0.28, T(0, -0.35 * k, 0.05)));
    for (const o of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.put('parafuso', part, bolt(0.015, 0.016), C(-0.28, T(o[0] * 0.085 * k, -0.435 * k, 0.05 + o[1] * 0.10 * k)));
    this.put('carcaca', part, lathe([[0.20 * k, -0.15 * k], [0.12 * k, -0.09 * k], [0.12 * k, 0.09 * k], [0.21 * k, 0.15 * k]], 28), C(0.02, LAY)); for (const o of [-0.135, 0.150]) { this.put('aco', part, lathe([[0.205 * k, -0.022 * k], [0.225 * k, -0.018 * k], [0.225 * k, 0.018 * k], [0.205 * k, 0.022 * k]], 34), C(0.02 + o, LAY)); this.put('parafuso', part, box(0.03 * k, 0.05 * k, 0.05 * k, 0.006), C(0.02 + o, T(0, 0.235 * k, 0.05 * k))); }
    this.put('conexao', part, cyl(0.030 * k, 0.05 * k, 6, 0.004), C(0.02, T(0, 0.14 * k, 0))); this.put('malha', part, tube(smoothPath([[x + 0.02 * k, y + 0.16 * k, z], [x + 0.02 * k, y + 0.30 * k, z - 0.04], [x - 0.22, y + 0.34 * k, z - 0.20], [this.xE + 0.35, y + 0.10, z - 0.34]], 7), 0.016, 8)); this.put('malha', part, tube(smoothPath([[x + 0.02 * k, y - 0.12 * k, z], [x + 0.02 * k, y - 0.28 * k, z - 0.05], [x - 0.16, y - 0.42, z - 0.20], [this.xE + 0.30, this.floor + 0.20, -0.30]], 7), 0.024, 9));
    this.put('turbofrio', part, snail(0.060, 0.130, 0.285 * k), C(0.27), cut); this.put('turbofrio', part, lathe([[0, -0.050 * k], [0.26 * k, -0.050 * k], [0.26 * k, 0.050 * k], [0.24 * k, 0.055 * k]], 34), C(0.24, LAY), cut); this.put('turbofrio', part, lathe([[0.240 * k, 0], [0.200 * k, 0.05 * k], [0.188 * k, 0.10 * k], [0.184 * k, 0.24 * k], [0.202 * k, 0.24 * k], [0.202 * k, 0.21 * k], [0.196 * k, 0.20 * k]], 36), C(0.29, LAY), cut); this.put('corte', part, plate(rrect(0.030, 0.10 * k, 0.004), 0.010), mul(C(0.47), RY(0.252), T(0, 0.205 * k, 0)), { kind: 1 });
    this.wheels.push({ m: T(x + 0.30 * k, y, z), k }); if (!this.K.wheel) { this.K.wheel = this.st.kind('roda', this.kit([['roda', part, wheel(0.176, 0.17, 7, 0.75)], ['latao', part, xf(cyl(0.020, 0.03, 6, 0.003), LAY), T(0.19, 0, 0)]])); }
    this.span([[x - 0.6 * k, y - 0.46 * k, z - 0.4 * k], [x + 0.6 * k, y + 0.46 * k, z + 0.4 * k]], this.boxes.turbo ||= [[9, 9, 9], [-9, -9, -9]]); for (const a of [0.15, 1.15]) this.sign('turbo', C(0.27, I4), 0.23 * k, 0.12 * k, { round: 0.442 * k, ang: a, plane: a > 1 ? cut.plane : null }); if (!u) this.anchor.turbo = [x + 0.05, y + 0.60 * k, z];
    // valvula de descarga com o atuador
    this.put('latao', part, lathe([[0, -0.055], [0.062, -0.05], [0.068, 0], [0.062, 0.05], [0.02, 0.06], [0, 0.06]], 22), C(0.36, T(0, -0.42 * k, 0.20 * k))); this.put('aco', part, tube([[x + 0.36 * k, y - 0.42 * k, z + 0.20 * k], [x - 0.30 * k, y - 0.24 * k, z + 0.27 * k]], 0.009, 8));
    const zz = z >= -0.2 ? 1 : -1, a = [x + 0.56 * k, y, z], f = [x + 0.98 * k, y + (this.boxer ? 0.10 : 0.08), z + 0.34 * zz]; this.put('preto', 'admissao', tube(smoothPath([[a[0] - 0.03, a[1], a[2]], [a[0] + 0.10, a[1] + 0.01, a[2] + 0.02 * zz], f], 7), 0.108 * k, 20)); this.clamp([a[0], a[1], a[2]], [1, 0, 0], 0.112 * k); this.filter(f, norm([0.80, 0.04, 0.60 * zz]), true, { painel: 0.92, curta: 1.05, frio: 1.10, grosso: 1.34 }[this.pickd.admissao] || 1);
    this.cold.push([x + 0.27 * k, y + 0.34 * k, z + 0.16 * k, k]); void p;
  }

  /** intercooler de lado para a camera e os tubos de pressao: do turbo a ele, dele a borboleta */
  cooler() {
    const { xE, throat, yPl } = this, W = 1.56, H = 0.64, x = xE + 2.60 + this.tx, y = this.boxer ? 1.35 : 1.62, z = this.boxer ? -1.10 : -0.86, part = 'intercooler', fins = [];
    this.put('poco', part, box(W - 0.02, H - 0.04, 0.14, 0.01), T(x, y, z)); for (let k = 0; k < 9; k++) this.put('aleta', part, box(W, 0.026, 0.20, 0.008), T(x, y - H / 2 + 0.03 + k * (H - 0.06) / 8, z));
    for (let k = 0; k < 8; k++) { const g = { p: [], n: [], e: [], i: [] }, N = 62, yy = y - H / 2 + 0.043 + k * (H - 0.06) / 8, h = (H - 0.06) / 8 - 0.026; for (let j = 0; j < N; j++) { const a = -W / 2 + W * j / N, b = a + W / N, o = j % 2, q = g.p.length / 3; for (const [px, py] of [[a, o ? h : 0], [b, o ? 0 : h]]) for (const s of [-0.085, 0.085]) { g.p.push(px, py, s); g.n.push(o ? 0.8 : -0.8, 0.6, 0); g.e.push(0, 0, 0); } g.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } fins.push(xf(g, T(x, yy, z))); } this.put('aleta', part, join(fins));
    const tank = (sx) => { this.put('tanque', part, box(0.20, H + 0.03, 0.24, 0.07, 3), T(x + sx * (W / 2 + 0.08), y, z)); this.put('aco', part, box(0.014, H + 0.04, 0.22, 0.004), T(x + sx * (W / 2 + 0.003), y, z)); }; tank(-1); tank(1); this.put('tanque', part, box(W + 0.02, 0.028, 0.23, 0.01), T(x, y + H / 2, z)); this.put('tanque', part, box(W + 0.02, 0.028, 0.23, 0.01), T(x, y - H / 2, z)); this.sign(part, T(x, y, z + 0.108), W * 0.80, H * 0.52, { plain: true }); this.anchor.intercooler = [x, y + H / 2 + 0.12, z];
    const hose = (at, d, r, l = 0.13) => { const g = lathe([[r + 0.004, -l], [r + 0.012, -l + 0.01], [r + 0.012, l - 0.01], [r + 0.004, l]], 26); this.put('manga', 'mangueiras', g, aim(at, d)); for (const o of [-0.65, 0.65]) this.clamp(at.map((v, k) => v + norm(d)[k] * l * o), d, r + 0.012); }, R = 0.078, line = (pts, spots) => { const path = smoothPath(pts, 9); this.put('pressao', 'mangueiras', tube(path, R, 20)); for (const f of spots) { const [c, d] = along(path, f); hose(c, d, R); } return path; };
    this.cold.forEach(([cx, cy, cz, k], u) => { const xr = x + W / 2 + 0.10, back = Math.min(z + 0.32, cz - 0.10), end = u ? [x + W * 0.18, y - H / 2 - 0.02, z] : [xr, y - H / 2 + 0.06, z]; line(u ? [[cx, cy - 0.05, cz + 0.12 * k], [cx, cy + 0.14, cz], [cx + 0.30, cy + 0.26, (cz + z) / 2], [end[0] - 0.02, end[1] - 0.22, end[2]], end] : [[cx, cy - 0.06, cz + 0.12 * k], [cx + 0.03, cy + 0.12, cz + 0.02], [cx + 0.42, cy + 0.17, back], [(cx + xr) / 2 + 0.25, cy + 0.12, z + 0.10], [xr - 0.10, y - H / 2 - 0.26, z], end], [0.07, 0.93]); });
    const xl = x - W / 2 - 0.12, side = this.boxer ? 0 : throat[2], right = [xE + 0.02, yPl, side];   // a borboleta passa para o lado de ca
    const path = line([[xl + 0.03, y + 0.05, z], [xl - 0.16, y + 0.08, z], [(xl + right[0]) / 2 + 0.10, (y + yPl) / 2 + 0.10, (z + side) / 2], [right[0] + 0.22, yPl + 0.01, side], right], [0.09, 0.90]);
    const [c, d] = along(path, 0.42), b = [c[0], c[1] + 0.19, c[2]], tw = (this.look.alivio || {}).b; this.bov = b; this.put('aco', 'alivio', cyl(0.040, 0.14, 18), T(c[0], c[1] + 0.10, c[2])); this.put('aco', 'alivio', cyl(0.074, 0.018, 24), T(b[0], b[1] - 0.035, b[2])); void d;
    if (tw === 'hks') { this.put('alivio', 'alivio', lathe([[0.066, -0.03], [0.090, -0.01], [0.098, 0.05], [0.098, 0.11], [0.080, 0.145], [0.045, 0.155], [0, 0.155]], 30), T(...b)); for (let k = 0; k < 16; k++) this.put('poco', 'alivio', box(0.012, 0.060, 0.010, 0.003), mul(T(...b), RY(k / 16 * TAU), T(0.0965, 0.075, 0))); this.put('anodo' in SLOT ? 'anodo' : 'conexao', 'alivio', cyl(0.030, 0.012, 20), T(b[0], b[1] + 0.160, b[2])); this.sign('alivio', mul(T(b[0], b[1] + 0.158, b[2] + 0.052), RX(UP)), 0.10, 0.028, { plain: true }); }
    else { this.put('alivio', 'alivio', lathe([[0.058, -0.03], [0.074, -0.02], [0.074, 0.05], [0.060, 0.058], [0.060, 0.066], [0.074, 0.074], [0.074, 0.120], [0.060, 0.135], [0, 0.138]], 30), T(...b)); this.put('preto', 'alivio', lathe([[0.050, 0], [0.056, 0.01], [0.056, 0.09], [0.047, 0.09], [0.045, 0.02]], 22), mul(T(b[0], b[1] + 0.02, b[2]), RX(Math.PI / 2), T(0, 0.055, 0))); this.put('conexao', 'alivio', cyl(0.016, 0.03, 6, 0.003), T(b[0], b[1] + 0.150, b[2])); this.sign('alivio', T(...b), 0.12, 0.040, { round: 0, plain: true, flat: 1 }); this.places.at(-1).m = mul(T(b[0], b[1] + 0.098, b[2] + 0.0755)); this.places.at(-1).round = 0; }
    this.anchor.alivio = [b[0], b[1] + 0.28, b[2]]; this.anchor.mangueiras = [x - 0.2, y - H / 2 - 0.30, z + 0.2];
  }

  fuelCell() {
    const part = 'combustivel', x = this.x0 - 1.08, y = this.t.rotary ? 1.72 : 1.42, z = -0.55, W = 0.80; this.put('galao', part, box(W, 0.05, 0.62, 0.012), T(x, y - 0.32, z)); this.put('galao', part, box(W, 0.05, 0.62, 0.012), T(x, y + 0.32, z)); this.put('galao', part, box(W, 0.64, 0.03, 0.008), T(x, y, z - 0.29)); for (const o of [-1, 1]) for (const q of [-1, 1]) { this.put('galao', part, box(0.045, 0.64, 0.045, 0.01), T(x + o * (W / 2 - 0.022), y, z + q * 0.288)); this.put('parafuso', part, bolt(0.015, 0.014), T(x + o * (W / 2 - 0.022), y + 0.345, z + q * 0.288)); }
    this.put('conexao', part, lathe([[0.10, 0], [0.105, 0.02], [0.105, 0.05], [0.095, 0.065], [0, 0.065]], 30), T(x + 0.16, y + 0.345, z)); for (let k = 0; k < 12; k++) this.put('parafuso', part, bolt(0.009, 0.008), mul(T(x + 0.16, y + 0.345, z), RY(k / 12 * TAU), T(0.125, 0, 0))); this.fuelM = T(x, y - 0.30, z); this.K.fuel = this.st.kind('tanque', this.solo('nada', 0, xf(box(W - 0.09, 0.40, 0.52, 0.006), T(0, 0.20, 0))), { glow: 'liquido' }); this.anchor.combustivel = [x - 0.05, y + 0.50, z + 0.2];
    if (this.t.rotary) return; const fit = (c, d) => { const m = aim(c, d); this.put('conexao', part, xf(cyl(0.034, 0.05, 6, 0.004), I4), m); this.put('preto', part, cyl(0.030, 0.03, 16), mul(m, T(0, 0.04, 0))); };
    this.banks.forEach((b, k) => {   // flauta e bicos, ao lado dos dutos de admissao
      if (this.t.diesel) { const q = (X, Y, Z) => apply(b.m, [X, this.yD + Y, Z]), zz = b.iz * (this.D + 0.20); this.put('flauta', part, tube([q(this.x0 - 0.02, this.hh + 0.18, zz), q(this.xE + 0.02, this.hh + 0.18, zz)], 0.040, 16)); return; }
      const q = (X, Y, Z) => apply(b.m, [X, this.yD + Y, Z]), zz = b.iz * (this.D + 0.19), Y = 0.46, a = q(b.X(this.x0 - 0.05), Y, zz), e = q(b.X(this.xE - 0.02), Y, zz), ax = a[0] < e[0] ? a : e, ex = a[0] < e[0] ? e : a; this.put('flauta', part, tube([ax, ex], 0.034, 16)); fit([ax[0] - 0.02, ax[1], ax[2]], [-1, 0, 0]); fit([ex[0] + 0.02, ex[1], ex[2]], [1, 0, 0]);
      for (const X of b.xs) { const c = X - this.R * 0.46, m = aim(q(c, 0.27, b.iz * (this.D + 0.06)), [0, 1, 2].map((j) => q(c, Y, zz)[j] - q(c, 0.27, b.iz * (this.D + 0.06))[j])); this.put('bico', part, lathe([[0.012, 0], [0.018, 0.02], [0.026, 0.03], [0.026, 0.10], [0.018, 0.11], [0.018, 0.22]], 14), m); this.put('conexao', part, box(0.030, 0.045, 0.050, 0.008), mul(m, T(0, 0.075, b.iz * 0.030))); }
      if (!k) this.put('malha', part, tube(smoothPath([[x + W / 2 - 0.02, y - 0.20, z + 0.1], [x + W / 2 + 0.14, y - 0.22, z + 0.1], [ax[0] - 0.26, ax[1] + 0.04, ax[2] * 0.8 + z * 0.2], [ax[0] - 0.09, ax[1], ax[2]]], 9), 0.024, 10)); else { const o = this.railEnd; this.put('malha', part, tube(smoothPath([o, [o[0] + 0.16, o[1] + 0.06, o[2] * 0.7], [ex[0] + 0.24, ex[1] + 0.06, ex[2] * 0.7], [ex[0] + 0.09, ex[1], ex[2]]], 8), 0.022, 10)); } this.railEnd = [ex[0] + 0.09, ex[1], ex[2]];
      this.sign(part, mul(T((ax[0] + ex[0]) / 2, ax[1], ax[2])), this.w * 0.4, 0.05, { round: 0.0355, ang: this.boxer || this.t.vee ? 0.5 : 0.9, plain: true });
    });
  }

  /** a central, num suporte ao lado do tanque */
  ecu() {
    const part = 'remap', x = this.x0 - 1.98, y = this.t.rotary ? 1.62 : 1.34, z = -0.30, m = mul(T(x, y, z), RX(-0.16)); this.put('central', part, box(0.62, 0.40, 0.11, 0.03, 2), m); for (let k = 0; k < 9; k++) this.put('central', part, box(0.012, 0.34, 0.03, 0.004), mul(m, T(-0.24 + k * 0.06, 0, -0.065))); this.put('preto', part, box(0.40, 0.09, 0.09, 0.012), mul(m, T(0, -0.235, -0.01))); for (const o of [-1, 1]) for (const q of [-1, 1]) this.put('parafuso', part, bolt(0.012, 0.010), mul(m, T(o * 0.275, q * 0.165, 0.053), RX(Math.PI / 2)));
    this.put('poco', part, box(0.46, 0.17, 0.006, 0.002), mul(m, T(0, 0.055, 0.056))); for (let k = 0; k < 12; k++) this.put(k < 9 ? 'tela' : 'conexao', part, box(0.024, 0.030 + k * 0.007, 0.004, 0.001), mul(m, T(-0.195 + k * 0.0355, 0.0 + (0.030 + k * 0.007) / 2, 0.061)));
    this.sign(part, mul(m, T(0, -0.110, 0.0565)), 0.44, 0.11); for (let k = 0; k < 5; k++) this.put(k % 2 ? 'fio' : 'preto', part, tube(smoothPath([apply(m, [-0.14 + k * 0.07, -0.27, 0]), [x - 0.14 + k * 0.07, y - 0.40, z - 0.02], [x + 0.30 + k * 0.03, y - 0.52 - k * 0.012, z - 0.20], [this.x0 - 0.70, y - 0.46 - k * 0.015, z - 0.34], [this.x0 - 0.12, (this.yD || 1.2) * 0.80, -0.50]], 7), 0.012, 6)); this.anchor.remap = [x, y + 0.32, z];
  }

  rotaryBlock() {
    const R = 0.60, e = 0.098, N = 72, st = this.st, K = this.K, tro = (k) => Array.from({ length: N }, (_, a) => { const q = a / N * TAU, x = (R + k) * Math.cos(q) + e * Math.cos(3 * q), y = (R + k) * Math.sin(q) + e * Math.sin(3 * q); return [-y, x]; }), only = { kind: 1 }; this.rx = [this.x0 + 0.92, this.x0 + 2.54]; this.ry = 0.55; this.rR = R; this.re = e; const cut = { plane: [0, 0, 1, 0.02] };
    for (const x of this.rx) {
      const at = T(x, this.ry, 0); this.put('bloco', 'bloco', plate(tro(0.17), 0.46, { holes: [tro(0)], bevel: 0.015, soft: 1 }), mul(at, T(0, 0, -0.24)));
      this.put('bloco', 'tampa', plate(tro(0.165), 0.14, { bevel: 0.03, soft: 1 }), mul(at, T(0, 0, 0.09)), cut); for (let k = 0; k < 8; k++) this.put('bloco', 'tampa', box(0.03, 0.50, 0.03, 0.01), mul(at, T(0, 0, 0.165), RZ(k / 8 * TAU), T(0, 0.38, 0)), cut); this.put('bloco', 'tampa', lathe([[0.26, 0], [0.26, 0.05], [0.20, 0.08], [0, 0.08]], 34), mul(at, T(0, 0, 0.15), RX(Math.PI / 2)), cut); this.sign('tampa', mul(at, T(0, 0.02, 0.234)), 0.36, 0.12, cut);
      this.put('corte', 'bloco', plate(tro(0.155), 0.010, { holes: [tro(0.020)] }), mul(at, T(0, 0, -0.006)), only); this.put('cromo', 'bloco', plate(tro(0.012), 0.47, { holes: [tro(0)], soft: 1 }), mul(at, T(0, 0, -0.24)), only); this.put('escuro', 'bloco', plate(tro(0.16), 0.05, { soft: 1 }), mul(at, T(0, 0, -0.49)));
      for (let k = 0; k < 14; k++) { const [a, b] = tro(0.085)[Math.round(k * N / 14) % N]; this.put(k % 2 ? 'poco' : 'parafuso', 'bloco', k % 2 ? lathe([[0, 0], [0.030, 0]], 14) : bolt(0.024, 0.02), mul(at, T(a, b, 0.001), RX(Math.PI / 2)), only); const [c, d] = tro(0.13)[Math.round((k + 0.5) * N / 14) % N]; this.put('parafuso', 'bloco', bolt(0.022, 0.02), mul(at, T(c, d, 0.165), RX(Math.PI / 2)), cut); }
      this.put('virabrequim', 'pistoes', cyl(0.12, 0.62, 26), mul(at, T(0, 0, -0.24), RX(Math.PI / 2)));
      for (const o of [-0.13, 0.13]) { this.put('aco', 'ignicao', rod(0.030, 0.16, 14), T(x + R + 0.13, this.ry + o, -0.05)); this.put('bobina', 'ignicao', box(0.16, 0.085, 0.10, 0.02), T(x + R + 0.28, this.ry + o, -0.05)); }
    }
    this.put('bloco', 'bloco', box(this.w - 0.1, 0.13, 0.62, 0.05, 2), T(this.x0 + 1.73, -0.33, -0.24)); this.put('virabrequim', 'pistoes', rod(0.08, 0.5, 22), T(this.x0 - 0.1, this.ry, -0.24));
    const V = [0, 1, 2].map((k) => k * TAU / 3), pts = []; for (let k = 0; k < 3; k++) { const a = [Math.sin(V[k]) * (R - 0.006), Math.cos(V[k]) * (R - 0.006)], b = [Math.sin(V[(k + 1) % 3]) * (R - 0.006), Math.cos(V[(k + 1) % 3]) * (R - 0.006)], m = [(a[0] + b[0]) * 0.72, (a[1] + b[1]) * 0.72]; for (let j = 0; j < 14; j++) { const q = j / 14; pts.push([0, 1].map((i) => (1 - q) ** 2 * a[i] + 2 * q * (1 - q) * m[i] + q * q * b[i])); } }
    K.rotor = st.kind('rotor', this.kit([['pistao', 'pistoes', plate(pts, 0.40, { holes: [circle(0.235, 42)], bevel: 0.012, soft: 0.8 })], ['ouro', 'pistoes', plate(circle(0.236, 42), 0.408, { holes: [Array.from({ length: 60 }, (_, k) => { const a = k / 60 * TAU, r = k % 2 ? 0.20 : 0.178; return [Math.cos(a) * r, Math.sin(a) * r]; })] })], ...V.map((v) => ['bronze', 'pistoes', box(0.022, 0.05, 0.41, 0.004), mul(RZ(-v), T(0, R - 0.022, 0))]), ...V.map((v) => ['poco', 'pistoes', plate(rrect(0.26, 0.06, 0.028), 0.012), mul(RZ(-v - TAU / 6), T(0, R * 0.60, 0.201))])])); K.ecc = st.kind('excentrico', this.solo('munhao', 'pistoes', xf(cyl(0.172, 0.42, 30), RX(Math.PI / 2))));
    this.span([[this.x0 + 0.2, 0, -0.5], [this.xE, 1.2, 0]], this.boxes.pistoes = [[9, 9, 9], [-9, -9, -9]]); this.boxes.comando = this.boxes.pistoes; this.anchor.pistoes = [this.x0 + 1.73, 1.40, 0]; this.anchor.bloco = [this.x0 + 0.35, 1.28, 0.1]; this.oil = null;
  }

  /* A ponteira, com o eixo em Y a partir da ponta do cano. Devolve o comprimento.
     As japonesas sao um tubo gordo soldado no fim da linha: corpo, cinta com
     a marca, bainha dobrada para dentro e o miolo escuro la no fundo. */
  muzzle(kind, m) {
    const part = 'ponteira', add = (mat, prof, n = 36, soft) => this.put(mat, part, lathe(prof, n, 0, TAU, soft), m), hole = (r, at) => add('poco', [[0.002, at], [r, at], [r, at + 0.004], [0.002, at + 0.004]]), mark = (r, at, w, h = 0.085) => { for (const a of [0.55, 0.55 + Math.PI]) this.sign(part, mul(m, T(0, at, 0), RZ(Math.PI / 2)), w, h, { round: r + 0.0015, ang: a }); };
    if (kind === 'canhao' || kind === 'canhaofechado') {
      add('ponteira', [[0.084, 0], [0.178, 0.09], [0.182, 0.12], [0.182, 0.62], [0.176, 0.70], [0.146, 0.74]]); add('ponteira', [[0.146, 0.70], [0.152, 0.72], [0.152, 0.98], [0.146, 0.992], [0.132, 0.985], [0.130, 0.72]]); for (const k of [0.16, 0.56]) add('cromo', [[0.183, k], [0.190, k + 0.006], [0.190, k + 0.026], [0.183, k + 0.032]]); mark(0.182, 0.37, 0.30, 0.11);
      if (kind === 'canhao') { hole(0.130, 0.74); return 0.98; } add('aco', [[0.052, 0.900], [0.129, 0.900], [0.129, 0.925], [0.066, 0.930], [0.062, 0.965], [0.052, 0.965]]); hole(0.052, 0.905); for (const a of [0, 1, 2]) this.put('parafuso', part, bolt(0.013, 0.012), mul(m, RY(a / 3 * TAU), T(0.098, 0.926, 0))); return 0.98;
    }
    if (kind === 'pista') { add('abafador', [[0.084, 0], [0.138, 0.06], [0.140, 0.50], [0.112, 0.56]]); add('ponteira', [[0.112, 0.54], [0.118, 0.56], [0.128, 0.80], [0.122, 0.812], [0.110, 0.80], [0.104, 0.56]]); add('cromo', [[0.141, 0.10], [0.147, 0.106], [0.147, 0.126], [0.141, 0.132]]); mark(0.140, 0.32, 0.26, 0.09); hole(0.104, 0.58); return 0.80; }
    if (kind === 'abafada') { add('ponteira', [[0.084, 0], [0.196, 0.10], [0.200, 0.13], [0.200, 0.74], [0.194, 0.80], [0.122, 0.84]]); add('cromo', [[0.122, 0.80], [0.128, 0.82], [0.128, 1.00], [0.122, 1.010], [0.112, 1.00], [0.110, 0.82]]); add('la', [[0.002, 0.90], [0.109, 0.90], [0.109, 0.91], [0.002, 0.91]]); mark(0.200, 0.44, 0.34, 0.12); return 1.00; }
    if (kind === 'titanio') { add('ponteira', [[0.070, -0.01], [0.098, 0.03], [0.118, 0.07], [0.121, 0.34], [0.121, 0.40], [0.117, 0.402], [0.115, 0.34], [0.112, 0.07]], 40, 0.9); mark(0.121, 0.20, 0.20, 0.06); hole(0.111, 0.09); return 0.41; }
    if (kind === 'tripla') { add('ponteira', [[0.058, -0.01], [0.082, 0.02], [0.094, 0.05], [0.096, 0.30], [0.092, 0.306], [0.088, 0.30], [0.086, 0.05]], 34, 0.9); mark(0.096, 0.17, 0.15, 0.045); hole(0.085, 0.07); return 0.31; }
    if (kind === 'italiana') { add('ponteira', [[0.044, -0.01], [0.058, 0.02], [0.062, 0.05], [0.064, 0.44], [0.070, 0.47], [0.067, 0.480], [0.059, 0.46], [0.056, 0.06]], 28, 0.9); mark(0.063, 0.25, 0.20, 0.032); hole(0.056, 0.08); return 0.48; }
    if (kind === 'flauta') { add('ponteira', [[0.042, -0.01], [0.056, 0.02], [0.058, 0.04], [0.058, 0.52], [0.054, 0.526], [0.050, 0.52], [0.048, 0.36]], 26); for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) this.put('poco', part, cyl(0.008, 0.004, 8), mul(m, RY((j + (k % 2) / 2) / 6 * TAU), T(0.0575, 0.36 + k * 0.034, 0), RZ(Math.PI / 2))); add('aco', [[0.016, 0.47], [0.049, 0.47], [0.049, 0.476], [0.016, 0.476]], 24); mark(0.058, 0.18, 0.18, 0.030); hole(0.016, 0.474); return 0.53; }
    if (kind === 'megafone') { add('ponteira', [[0.084, 0], [0.090, 0.04], [0.150, 0.52], [0.205, 0.92], [0.212, 0.95], [0.205, 0.958], [0.196, 0.93], [0.140, 0.52], [0.090, 0.12]], 44, 0.9); add('aco', [[0.092, 0.03], [0.100, 0.035], [0.102, 0.06], [0.094, 0.065]]); mark(0.158, 0.52, 0.26, 0.075); hole(0.092, 0.15); return 0.95; }
    if (kind === 'discreta') { add('ponteira', [[0.084, 0], [0.124, 0.05], [0.128, 0.42], [0.122, 0.436], [0.108, 0.428], [0.104, 0.10]]); add('aco', [[0.086, 0.12], [0.092, 0.13], [0.092, 0.39], [0.084, 0.395], [0.080, 0.13]]); mark(0.128, 0.24, 0.24, 0.075); hole(0.080, 0.16); return 0.43; }
    add('ponteira', [[0.070, -0.01], [0.090, 0.02], [0.116, 0.05], [0.120, 0.29], [0.117, 0.302], [0.108, 0.300], [0.104, 0.285], [0.102, 0.05]], 36, 0.9); mark(0.119, 0.17, 0.18, 0.055); hole(0.101, 0.07); return 0.31;
  }

  /* ================= quadro a quadro ================= */
  draw(tm, dt, sel) {
    const [bw, bh] = this.box; if (!bw || !bh || !this.p) return; const dpr = Math.min(2, window.devicePixelRatio || 1) * (this.st.scale || 1), W = Math.round(bw * dpr), H = Math.round(bh * dpr), p = this.p, rpm = tm.rpm, cyc = p.engine.cycleDeg, turning = rpm > 1;
    const ease = (a, b, k) => a + (b - a) * Math.min(1, dt * k); this.yaw = ease(this.yaw, this.yawT, 9); this.pitch = ease(this.pitch, this.pitchT, 9); this.zoom = ease(this.zoom, this.zoomT, 9); if (this.open !== this.openT) { const d = dt / 0.9; this.open = Math.abs(this.openT - this.open) <= d ? this.openT : this.open + Math.sign(this.openT - this.open) * d; this.fresh = true; }
    const view = this.camera(bw / bh, dt), moved = !this.was || view.some((v, k) => Math.abs(v - this.was[k]) > 4e-4); this.was = view; const hov = this.hover ? PID[this.hover] || 0 : 0, mark = PID[sel] || 0;
    // a peca escolhida acende e apaga: um brilho fixo esconderia a cor que se esta escolhendo
    if (mark !== this.sel0) this.glow = 1; this.glow = (this.glow || 0) * Math.exp(-dt * 2.4); if (this.glow > 0.012) this.fresh = true; else this.glow = 0;
    // parado e sem ninguem mexer: o quadro anterior continua valendo
    if (!turning && !moved && !this.fresh && !this.pts.length && this.st.w === W && this.st.h === H && hov === this.hov0 && mark === this.sel0 && this.bang < 0.03) { this.idle = true; return; }
    this.hov0 = hov; this.sel0 = mark; this.fresh = this.open !== this.openT || this.glow > 0; this.st.size(W, H); const lit = tm.running && !tm.fuelCut, load = lit ? clamp(0.16 + 0.84 * tm.throttle, 0, 1) : 0, rn = clamp(rpm / p.engine.limiterRpm, 0, 1.1);
    this.time += dt; this.deg = (this.deg + rpm * 6 * dt / SLOW) % (cyc * 60); this.wheelA += dt * (tm.rotor || 0) * 16; this.gearA += rpm * 6 * dt / SLOW * Math.PI / 180; this.heat = (this.heat || 0) + ((lit ? load * rn : 0) - (this.heat || 0)) * Math.min(1, dt * 0.55);
    for (const k of Object.values(this.K)) k.n = 0; for (const g of this.gears) g.a.n = g.b.n = 0; const fires = [], now = [], D = this.dots, fl = this.fuel.flame.map((v) => (v / 255) ** 1.8); D.n = 0;
    const ctx = { lit, load, fl, cyc, rpm, inside: this.open > 0.02 }; if (this.t.rotary) this.rotors(fires, now, ctx); else this.cylinders(fires, now, ctx);

    /* pulso de calor: nasce na valvula e percorre tubo, coletor e downpipe */
    const v = dt * (1.5 + 3.4 * rn); now.forEach((a, i) => { const was = this.prev ? this.prev[i] : a, run = this.runs[i]; if (run && was < 132 && a >= 132 && a < 330) run.it.puls.push([0, lit ? 0.45 + 0.85 * load : 0.10]); }); this.prev = now;
    const step = (it, on) => { for (const q of it.puls) q[0] += v; const end = it.puls.filter((q) => q[0] > it.len); it.puls = it.puls.filter((q) => q[0] <= it.len); if (on) for (const q of end) on(q[1]); };
    this.runs.forEach((run) => step(run.it, (k) => (this.mainOf[run.g] || []).forEach((m) => m.it.puls.push([0, k * 0.85])))); this.mainOf.forEach((list) => list.forEach((m) => step(m.it, (k) => { if (m.next >= 0) this.downs.filter((_, q) => (q >> 1) === m.next).forEach((d) => d.puls.push([0, k * 0.45])); }))); this.downs.forEach((d) => step(d));
    const F = this.pf ||= new Float32Array(64 * 20); F.fill(0); this.pipes.forEach((it, k) => { const o = (k + 1) * 20; it.puls.slice(-8).forEach((q, j) => { F[o + j * 2] = q[0]; F[o + j * 2 + 1] = q[1]; }); F[o + 16] = it.heat; F[o + 17] = it.late; }); this.st.pulses(F);

    this.machinery(tm, ctx.inside); this.effects(fires, tm, dt, { lit, load, rn, rpm }); if (this.oil && ctx.inside) this.K.oil.add(this.oil[0], 0.30, 0.13, 0.015, 0.85); { const c = lin(this.fuel.color).map((q) => q * 1.1); this.K.fuel.add(mul(this.fuelM, RZ(Math.sin(this.time * 7) * 0.006 * (turning ? 1 : 0))), ...c, 0.85); }
    this.accent ||= lin((getComputedStyle(document.documentElement).getPropertyValue('--tab').trim() || '#e08a48').padEnd(7, '0').slice(0, 7)); this.roll += rpm * 6 * dt / SLOW * Math.PI / 180 * 0.20; const xs = this.bb[0][0] - 0.3, xe = this.bb[1][0] + 0.3; fires.sort((a, b) => b[3] - a[3]);
    this.st.draw({ eye: this.eye, V: this.V, P: this.P, fires, fireCol: fl, accent: this.accent, sel: mark, selK: this.glow * 0.9, hover: hov, time: this.time, heat: this.heat, roll: this.roll % 0.9, sweep: this.open <= 0 ? -99 : this.open >= 1 ? 99 : xs + (xe - xs) * this.open, wipe: this.open > 0 && this.open < 1 ? 1 : 0, points: D, k: 1 / Math.tan(0.15), turn: this.yaw - 0.34, ground: this.ground, mid: (this.bb[0][0] + this.bb[1][0]) / 2 });
    if (turning) this.st.pace(dt * 1000); this.placeLabels(sel);
  }

  /** enquadra o motor inteiro, ou a peca em foco: a distancia exata para caber o canto que mais sobra */
  camera(asp, dt) {
    const fov = 0.30, k = Math.tan(fov / 2), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), F = [sy * cp, sp, cy * cp], R = [cy, 0, -sy], U = [-sy * sp, cp, -cy * sp], list = this.focused ? [this.boxes[this.focused]] : Object.values(this.boxes);
    let r0 = 9e9, r1 = -9e9, u0 = 9e9, u1 = -9e9; const each = (fn) => { for (const [lo, hi] of list) for (let c = 0; c < 8; c++) { const x = c & 1 ? hi[0] : lo[0], y = c & 2 ? hi[1] : lo[1], z = c & 4 ? hi[2] : lo[2]; fn(x * R[0] + z * R[2], x * U[0] + y * U[1] + z * U[2], x * F[0] + y * F[1] + z * F[2]); } };
    each((a, b) => { if (a < r0) r0 = a; if (a > r1) r1 = a; if (b < u0) u0 = b; if (b > u1) u1 = b; }); const rm = (r0 + r1) / 2, um = (u0 + u1) / 2, pad = this.focused ? 2.1 : 1.04, kx = k * asp / pad, ky = k / (this.focused ? 2.1 : 1.10); let want = this.focused ? 3.2 : 4; each((a, b, c) => { want = Math.max(want, c + Math.abs(a - rm) / kx, c + Math.abs(b - um) / ky); });
    const g = this.snap ? 1 : Math.min(1, dt * 5), mid = [0, 1, 2].map((j) => R[j] * rm + U[j] * um); this.snap = false; for (let j = 0; j < 3; j++) this.at[j] += (mid[j] - this.at[j]) * g; this.dist += (want - this.dist) * g;
    const d = this.dist * this.zoom, eye = [this.at[0] + F[0] * d, Math.max(this.ground + 0.12, this.at[1] + F[1] * d), this.at[2] + F[2] * d]; this.eye = eye; this.P = persp(fov, asp, Math.max(0.3, d - 9), d + 26); this.V = mul(this.P, look(eye, this.at)); return [...eye, ...this.at];
  }

  dot(x, y, z, s, r, g, b, a) { const D = this.dots; if (D.n >= 900) return; const k = D.n++ * 8, f = D.f; f[k] = x; f[k + 1] = y; f[k + 2] = z; f[k + 3] = s; f[k + 4] = r; f[k + 5] = g; f[k + 6] = b; f[k + 7] = a; }

  cylinders(fires, now, { lit, load, fl, cyc, rpm, inside }) {
    const { p, R, cr, L, yD, yCam, K } = this;
    for (const b of this.banks) b.row.forEach((i, k) => {
      const x = b.xs[k], a = (((this.deg - p.cylinders[i].fireAngle + 132) % cyc) + cyc) % cyc; now[i] = a; if (!inside) { if (a < 200 && lit) fires.push([...apply(b.m, [x + R * 0.46, yD + 0.2, -b.iz * 0.9]), 0.25 * Math.exp(-a / 62) * load]); return; }
      const th = a * Math.PI / 180, s = cr * Math.sin(th), c = cr * Math.cos(th), py = c + Math.sqrt(L * L - s * s), B = b.m, at = (y, z = 0, xx = x) => mul(B, T(xx, y, z)); K.piston.add(at(py)); K.rod.add(mul(at(c, s), RX(Math.asin(-s / L)))); K.throw.add(mul(B, T(x, 0, 0), RX(th)));
      const hump = (q, w) => { let d = Math.abs(a - q); d = Math.min(d, cyc - d); return d < w ? Math.cos(d / w * Math.PI / 2) ** 2 : 0; }, W = 118 + 14 * this.lift;
      for (const [o, q] of [[-1, 465], [1, 250]]) {
        const v = hump(q, W), down = v * 0.092 * this.lift, vx = x + o * R * 0.46, top = yCam - 0.075 - down; K.valve.add(at(yD - down, 0, vx)); K.spring.add(mul(at(this.springBase, 0, vx), S(1, (top - 0.045 - this.springBase) / 0.2, 1))); K.lobe.add(mul(at(yCam, 0, vx), RX(Math.PI + (a - q) * Math.PI / 360)));
        if (o < 0 && v > 0.2 && lit && !this.t.diesel && rpm > 1) { const w = apply(B, [vx, yD + 0.12 - Math.random() * 0.3, b.iz * 0.02 + (Math.random() - 0.5) * 0.06]); this.dot(...w, 0.028, ...lin(this.fuel.color), 0.5 * v); }
      }
      const h = yD - (py + this.crown); if (h > 0.004 && rpm > 1) {
        const m = mul(at(py + this.crown), S(R * 0.985, h + 0.05, R * 0.985)), gas = (r, g, bl, al) => K.gas.add(m, r, g, bl, al);
        if (a < 200 && lit) { const q = Math.exp(-a / 62) * (0.35 + 0.65 * load), e = 2.6 * q + 0.12; gas(fl[0] * e, fl[1] * e, fl[2] * e, clamp(0.35 + q, 0, 1)); fires.push([...apply(B, [x, yD - h * 0.45, 0.16]), 1.7 * q]); if (a < 30) this.dot(...apply(B, [x, yD - 0.01, 0.10]), 0.55, 1, 0.92, 0.8, 0.8 * (1 - a / 30)); }
        else if (a >= 330 && a < 590) gas(0.05, 0.22, 0.46, 0.20 + 0.25 * load); else if (a >= 590) gas(0.10, 0.30, 0.52, 0.25 + 0.4 * (a - 590) / 130 * (0.4 + load)); else if (lit) gas(0.34, 0.13, 0.05, 0.30);
      }
    });
  }

  rotors(fires, now, { lit, load, fl, cyc, inside }) {
    void cyc; this.rx.forEach((x, i) => {
      const local = this.deg - this.p.cylinders[i].fireAngle, th = local * Math.PI / 180, ox = x + this.re * Math.sin(th), oy = this.ry + this.re * Math.cos(th), ra = th / 3; now[i] = ((local % 360) + 360) % 360; if (!inside) return; this.K.rotor.add(mul(T(ox, oy, -0.24), RZ(-ra))); this.K.ecc.add(T(ox, oy, -0.24));
      for (let k = 0; k < 3; k++) {
        const q = ((ra + (k + 0.5) * TAU / 3) % TAU + TAU) % TAU, d = 0.53, c = [x + Math.sin(q) * d, this.ry + Math.cos(q) * d, -0.16], burn = q > 1.25 && q < 3.0, f = burn ? Math.exp(-(q - 1.25) * 1.1) * (0.4 + 0.6 * load) : 0, mm = mul(T(...c), RZ(-q), S(0.40, 0.17, 0.17));
        if (burn && lit) { const e = 3.2 * f + 0.2; this.K.ball.add(mm, fl[0] * e, fl[1] * e, fl[2] * e, 1); fires.push([c[0], c[1], 0.10, 2.0 * f]); } else if (q > 4.4 || q <= 1.25) this.K.ball.add(mm, 0.10, 0.34, 0.62, 0.35 + 0.45 * load); else if (lit) this.K.ball.add(mm, 0.34, 0.12, 0.04, 0.45);
      }
    });
  }

  machinery(tm, inside) {
    const g = this.gearA, K = this.K, gy = this.gy; if (inside) K.fly.add(mul(T(this.flyX, gy, 0), RX(g))); else K.fly.add(mul(T(this.flyX, gy, 0), RX(g)));
    const on = tm.gear < 0 ? null : this.gears.reduce((a, q) => (Math.abs(q.idx - tm.gear) < Math.abs(a.idx - tm.gear) ? q : a));   // cambio de 12 mostra 6 pares
    this.outA = this.outA || 0; if (on && this.lastG !== undefined) this.outA -= (g - this.lastG) * on.k * tm.clutch; this.lastG = g; if (inside) for (const q of this.gears) { const act = q === on && tm.clutch > 0.03, s = act ? SLOT.ativa : -1; q.a.add(mul(T(q.x, this.gyA, 0), RX(g)), s); q.b.add(mul(T(q.x, this.gyB, 0), RX(act ? this.outA : -g * q.k)), s); }
    if (K.wheel) for (const w of this.wheels) K.wheel.add(mul(w.m, RX(-this.wheelA), S(w.k))); if (K.damper) { K.damper.add(mul(T(this.xA, 0, 0), RX(g))); this.pul.slice(1).forEach(([y, z, r]) => K.pulley.add(mul(T(this.xA, y, z), RX(g * 0.2 / r), S(1, r, r)))); } if (K.fan && this.fan) K.fan.add(mul(T(this.fan[0], this.fan[1], 0), RX(g * 1.8)));
    if (K.cam && this.camAt) for (const [m, x, z] of this.camAt) K.cam.add(mul(m, T(x, this.yCam, z), RX(g / 2)));
    if (this.bl) { const a = g * 0.9; K.lobA.add(mul(this.blM[0], RX(a))); K.lobB.add(mul(this.blM[1], RX(-a + Math.PI / 3))); if (K.pulley) { const [x, y, z] = this.blP; K.pulley.add(mul(T(x, y, z), RX(g * 1.5), S(1.3, 0.125, 0.125))); K.pulley.add(mul(T(x, gy, 0), RX(g), S(1.3, 0.185, 0.185))); } }
  }

  effects(fires, tm, dt, { lit, load, rn, rpm }) {
    void lit; const P = this.pts, add = (o) => { if (P.length < 420) P.push(o); }, rnd = (a) => (Math.random() - 0.5) * a, horns = this.pickd.admissao === 'cornetas';
    if (rpm > 1) for (const a of this.air) for (let k = 0; k < 2; k++) if (Math.random() < 0.25 + 0.6 * load * rn) { const d = this.airDir || [0, 0, 0], q = 0.35 + Math.random() * 0.4, o = horns ? [rnd(0.34), q * 0.9, rnd(0.34)] : [d[0] * q + rnd(0.4), d[1] * q + rnd(0.6), d[2] * q + rnd(0.4)]; add({ x: a[0] + o[0], y: a[1] + o[1], z: a[2] + o[2], vx: -o[0] * 2.6, vy: -o[1] * 2.6, vz: -o[2] * 2.6, l: 0.38, t: 0.38, s: 0.035, c: [0.22, 0.52, 0.85], a: 0.55 }); }
    if (tm.valve > 0.06 && this.bov) for (let k = 0; k < 7; k++) add({ x: this.bov[0], y: this.bov[1] + 0.16, z: this.bov[2], vx: rnd(1.3), vy: 1.6 + Math.random() * 1.6, vz: 0.6 + rnd(1.3), l: 0.30, t: 0.30, s: 0.09, c: [0.42, 0.62, 0.85], a: 0.34 * tm.valve });
    if (tm.surge > 0.12 && this.wheels[0]) { const w = this.wheels[0]; for (let k = 0; k < 5; k++) add({ x: w.m[12] + 0.22 * w.k, y: w.m[13] + rnd(0.2), z: w.m[14] + rnd(0.2), vx: 1.4 + Math.random(), vy: rnd(0.8), vz: 0.4 + rnd(0.8), l: 0.22, t: 0.22, s: 0.09, c: [0.42, 0.62, 0.85], a: 0.5 * tm.surge }); }
    const pop = (tm.pops || 0) > this.pops; this.pops = tm.pops || 0; if (pop) this.bang = 1; this.bang *= Math.exp(-dt * 9);
    for (const [x, y, z, dx, dy, dz] of this.tips) {
      if (rpm > 1 && Math.random() < 0.35 + 0.5 * rn) add({ x, y: y + rnd(0.05), z, vx: dx * (0.6 + 1.4 * load) + rnd(0.2), vy: 0.16 + dy * (0.6 + 1.4 * load) + rnd(0.2), vz: dz * (0.6 + 1.4 * load) + rnd(0.2), l: 0.8, t: 0.8, s: 0.13, grow: 0.5, c: this.t.diesel && load > 0.8 ? [0.05, 0.05, 0.05] : [0.10, 0.105, 0.115], a: 0.055 + 0.05 * load });
      if (this.bang > 0.05) { for (let k = 0; k < 6; k++) add({ x: x + dx * 0.05, y: y + rnd(0.06), z: z + rnd(0.06), vx: dx * (2.2 + Math.random() * 3) + rnd(0.7), vy: dy * (2.2 + Math.random() * 3) + rnd(0.9), vz: dz * (2.2 + Math.random() * 3) + rnd(0.7), l: 0.17, t: 0.17, s: 0.24, c: Math.random() < 0.3 ? [0.35, 0.5, 1] : [1, 0.42, 0.10], a: 0.8 * this.bang }); fires.push([x + dx * 0.3, y + 0.1, z + 0.2, 3.2 * this.bang]); }
    }
    for (const q of P) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.grow) q.s += q.grow * dt; } this.pts = P.filter((q) => q.t > 0); for (const q of this.pts) this.dot(q.x, q.y, q.z, q.s, ...q.c, q.a * Math.min(1, q.t / q.l * 1.6));
  }

  /* ================= rotulos e escolha ================= */
  makeLabels() {
    const r = this.t.rotary, names = { admissao: 'Admissão', turbo: this.p.whine.enabled ? 'Compressor' : 'Turbo', alivio: 'Válvula de alívio', intercooler: 'Intercooler', mangueiras: 'Mangueiras', catalisador: 'Catalisador', abafador: 'Abafador', ponteira: 'Ponteira', escape: 'Saída', combustivel: this.t.diesel ? 'Diesel' : 'Combustível', remap: 'Central', cambio: 'Câmbio', volante: 'Volante', coletor: 'Coletor', pistoes: r ? 'Rotores' : 'Pistões e bielas', comando: r ? 'Janelas' : 'Comando', tampa: 'Tampa de válvulas', ignicao: 'Ignição', bloco: 'Bloco', polias: 'Polias' };
    this.lab.innerHTML = ''; this.tags = []; for (const [id, txt] of Object.entries(names)) { if (!this.anchor[id]) continue; const e = document.createElement('span'); e.textContent = txt; this.lab.appendChild(e); this.tags.push({ id, e }); }
  }
  project([x, y, z]) { const V = this.V, w = V[3] * x + V[7] * y + V[11] * z + V[15]; return [(V[0] * x + V[4] * y + V[8] * z + V[12]) / w * 0.5 + 0.5, 0.5 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / w * 0.5]; }
  placeLabels(sel) { const [w, h] = this.box; for (const t of this.tags) { const c = t.id === this.hover ? 'hover' : t.id === sel ? 'on' : this.names ? 'all' : ''; if (t.c !== c) { t.c = c; t.e.className = c; } if (!c) continue; const [x, y] = this.project(this.anchor[t.id]); t.e.style.transform = `translate(${(x * w).toFixed(1)}px, ${clamp(y * h, 12, h - 12).toFixed(1)}px) translate(-50%, -50%)`; } }
  /** que peca esta debaixo do ponteiro: a menor caixa que contem o ponto */
  pick(e) {
    if (!this.V) return null; const r = this.c.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width, my = (e.clientY - r.top) / r.height; let best = null, small = 1e9;
    for (const [id, [lo, hi]] of Object.entries(this.boxes)) { let a = 9, b = 9, c = -9, d = -9; for (let k = 0; k < 8; k++) { const [x, y] = this.project([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const s2 = (c - a) * (d - b); if (mx > a && mx < c && my > b && my < d && s2 < small) { small = s2; best = id; } }
    return best;
  }
}
