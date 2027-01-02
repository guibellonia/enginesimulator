/*
 * solid.js - pecas modeladas aqui, em tres dimensoes: aerofolios e capos.
 *
 * Um modelo e uma lista de chapas e cascas com medida. Um pintor pequeno desenha
 * isso no mesmo angulo do carro e com o dobro dos pixels dele, entao vao e vao de
 * verdade, e a peca vira junto quando o carro troca de faixa.
 *
 * Medidas em pixels da lataria (48 por metro). x: da traseira para a frente.
 * y: 0 no meio do carro, + do lado de ca. z: para cima.
 */
import { CODE, PITCH } from './stack.js';
import { dress } from './paint.js';
import { FINE } from './wheel.js';
export { FINE };
const F = FINE;

export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const SUN = norm([0.30, 0.50, 0.82]), EYE = norm([0, 1, PITCH]), HALF = norm([SUN[0] + EYE[0], SUN[1] + EYE[1], SUN[2] + EYE[2]]);

/* ---------------- materiais ----------------
   (u, v) em pixels da lataria sobre a peca; l: claridade, 100 = a cor cheia */
const flat = (c) => (u, v, l) => [c[0] * l / 100, c[1] * l / 100, c[2] * l / 100, 255];
export const MAT = {
  tinta: (u, v, l) => [l, l, l, CODE.paint],
  carbono: (u, v, l) => { const a = Math.floor(u * F / 2), b = Math.floor(v * F / 2), t = ((a + b) % 4 + 4) % 4 < 2 ? 62 : 40; const k = t * (0.45 + l / 150) + Math.max(0, l - 108) * 0.9; return [k, k, k * 1.08 + 2, 255]; },
  aluminio: (u, v, l) => { const s = Math.sin(Math.floor(v * F) * 12.9898) * 43758.5, n = (s - Math.floor(s) - 0.5) * 10, k = l * 1.72 + n; return [k * 0.98, k, k * 1.04, 255]; },
  aco: flat([118, 122, 132]), preto: flat([44, 45, 52]), borracha: flat([33, 33, 39]), cromo: (u, v, l) => { const k = l > 92 ? 236 : l > 74 ? 172 : 88; return [k, k + 2, k + 8, 255]; },
  lanterna: (u, v, l) => [196 + l * 0.4, 26 + l * 0.14, 30, CODE.lamp]
};

/* ---------------- o modelo ---------------- */
export class Model {
  constructor() { this.faces = []; this.id = 0; this.shade = []; this.blend = new Set(); }   // blend: cascas que nascem da lataria, sem contorno
  /** achata a profundidade. De lado, uma lamina da largura do carro vira uma parede em pe: com a fundura pela
      metade se ve a placa da ponta na frente, a lamina fina atras e o vao por baixo */
  shallow(q, y0) { for (const f of this.faces) f.p = f.p.map(([x, y, z]) => [x, y * q + y0, z]); for (const s of this.shade) { s.S *= q; s.y = y0; } }
  /** grade de pontos [x, y, z]: a casca lisa que passa por eles. uv diz a textura de cada ponto */
  skin(grid, mat, { uv, lift = 0, id = ++this.id, tone = null } = {}) {
    const R = grid.length, C = grid[0].length, N = grid.map((row, i) => row.map((_, j) => norm(cross(sub(grid[Math.min(R - 1, i + 1)][j], grid[Math.max(0, i - 1)][j]), sub(grid[i][Math.min(C - 1, j + 1)], grid[i][Math.max(0, j - 1)]))))), T = uv || ((p) => [p[0], p[1] * PITCH - p[2]]);
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; this.faces.push({ p: k.map(([a, b]) => grid[a][b]), n: k.map(([a, b]) => N[a][b]), t: k.map(([a, b]) => T(grid[a][b], a / (R - 1), b / (C - 1))), g: k.map(([a, b]) => [a / (R - 1), b / (C - 1)]), mat, id, lift, tone }); }
    return id;
  }
  /** chapa em pe, paralela a lateral do carro. inside(x, z): onde ha chapa */
  plate(y, [x0, z0, x1, z1], inside, mat, { id = ++this.id, tone = null, lift = 0 } = {}) { const p = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; this.faces.push({ p, n: p.map(() => [0.12, 0.93, 0.35]), t: p.map((q) => [q[0], q[2]]), mat, id, inside, tone, lift }); return id; }
}
export const within = (poly) => (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
export const box = (poly, m = 0) => [Math.min(...poly.map((p) => p[0])) - m, Math.min(...poly.map((p) => p[1])) - m, Math.max(...poly.map((p) => p[0])) + m, Math.max(...poly.map((p) => p[1])) + m];
export const span = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** haste redonda por um caminho de pontos */
export function rod(m, ys, path, w, mat) {
  const d = (x, z) => { let best = 99; for (let i = 0; i < path.length - 1; i++) { const [a, b] = path[i], [c, e] = path[i + 1], t = clamp(((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 || 1), 0, 1), px = x - a - t * (c - a), pz = z - b - t * (e - b), q = Math.hypot(px, pz); if (q < Math.abs(best)) best = (px * 0.8 + pz) < 0 ? -q : q; } return best; };
  for (const y of ys) m.plate(y, box(path, w), (x, z) => Math.abs(d(x, z)) < w / 2, mat, { tone: (x, z) => { const k = d(x, z) / (w / 2); return k > 0.35 ? 1.35 : k < -0.35 ? 0.66 : 1; } });
}
/* ---------------- o pintor ---------------- */
/** at: { cx, ox, oy } do quadro do carro. Devolve a asa ja pintada, a sombra dela e onde encaixar, em pixels da lataria */
export function renderSolid(w, at, yaw, look, light, tilt = PITCH) {
  const co = Math.cos(yaw), si = Math.sin(yaw), put = (p) => { const X = p[0] - at.cx, d = -X * si + p[1] * co; return [(X * co + p[1] * si + at.ox) * F, (at.oy + d * tilt - p[2]) * F, d]; }, turn = (n) => [n[0] * co + n[1] * si, -n[0] * si + n[1] * co, n[2]];
  const P = w.faces.map((f) => f.p.map(put)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const X0 = Math.floor(x0 / F) - 2, Y0 = Math.floor(y0 / F) - 2, W = (Math.ceil(x1 / F) + 2 - X0) * F, H = (Math.ceil(y1 / F) + 2 - Y0) * F, d = new Uint8ClampedArray(W * H * 4), depth = new Float32Array(W * H).fill(-1e9), who = new Uint16Array(W * H);
  w.faces.forEach((f, k) => {
    const Q = P[k], N = f.n.map(turn);
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      const [ax, ay, ad] = Q[a], [bx, by, bd] = Q[b], [cx, cy, cd] = Q[c], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-6) continue;
      const xa = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - X0 * F), xb = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)) - X0 * F), ya = Math.max(0, Math.floor(Math.min(ay, by, cy)) - Y0 * F), yb = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)) - Y0 * F);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const px = x + X0 * F + 0.5, py = y + Y0 * F + 0.5, v = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area, t = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area, u = 1 - v - t; if (u < -1e-4 || v < -1e-4 || t < -1e-4) continue;
        const z = ad * u + bd * v + cd * t + f.lift, i = y * W + x; if (z <= depth[i]) continue; const U = f.t[a][0] * u + f.t[b][0] * v + f.t[c][0] * t, V = f.t[a][1] * u + f.t[b][1] * v + f.t[c][1] * t; if (f.inside && !f.inside(U, V)) continue;
        let n = norm([0, 1, 2].map((q) => N[a][q] * u + N[b][q] * v + N[c][q] * t)); if (n[1] * EYE[1] + n[2] * EYE[2] < 0) n = n.map((q) => -q);
        const sun = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]), gloss = Math.pow(Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]), 30); let l = 50 + 62 * sun + 30 * gloss; if (f.tone) l *= f.g ? f.tone(U, V, f.g[a][0] * u + f.g[b][0] * v + f.g[c][0] * t, f.g[a][1] * u + f.g[b][1] * v + f.g[c][1] * t) : f.tone(U, V); l = Math.round(l / 4) * 4;
        depth[i] = z; who[i] = f.id; d.set(f.mat(U, V, l), i * 4);
      }
    }
  });
  /* onde uma peca passa na frente de outra, a de tras escurece na beira */
  const src = d.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!src[i * 4 + 3]) continue; let k = 1; for (const j of [i - 1, i + 1, i - W, i + W]) if (src[j * 4 + 3] && who[j] !== who[i] && depth[j] > depth[i] + 0.8) k = Math.min(k, 0.46); if (k < 1) { d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; } }
  /* sombra na tampa */
  const sh = new Uint8ClampedArray(W * H * 4); for (const s of w.shade) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sx = (x + 0.5) / F + X0 - at.ox, sy = (y + 0.5) / F + Y0 - at.oy, z = w.z(s.x + s.c / 2), D = (sy + z) / tilt, X = sx * co - D * si + at.cx, Y = sx * si + D * co; const q = Math.abs(Y - (s.y || 0)) / s.S; if (q < 1 && X > s.x + 2 + q * q * 2 && X < s.x + s.c + 2 - q * q * 3 && X > w.x + 1) { const i = (y * W + x) * 4; sh[i] = 8; sh[i + 1] = 6; sh[i + 2] = 14; sh[i + 3] = 74; } }
  const { front } = dress({ w: W, h: H, d }, look, light, true, F);
  if (w.blend && w.blend.size) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (d[i * 4 + 3] || !front[i * 4 + 3]) continue; let hard = false; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < H - 1]]) if (ok && d[j * 4 + 3] && !w.blend.has(who[j])) hard = true; if (!hard) front[i * 4 + 3] = 0; }
  if (w.soft) for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) { const i = (y * W + x) * 4; if (!d[i + 3] && front[i + 3] && d[i - 1]) front[i + 3] = 0; }   // nasce da tampa: sem risco na emenda
  return { x: X0, y: Y0, w: W / F, h: H / F, W, H, front, shade: sh };
}

/** a peca sozinha, vista em 3/4, para o cartao da garagem */
export const portrait = (w, look, light, cx = 8, yaw = -0.62, tilt = 0.46) => renderSolid({ ...w, shade: [], soft: false }, { cx, ox: 0, oy: 0 }, yaw, { ...look, finish: look.finish === 'cromada' ? 'cromada' : 'solida' }, light, tilt);
