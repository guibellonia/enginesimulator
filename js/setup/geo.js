/*
 * geo.js - matrizes e formas do motor 3D.
 *
 * Uma forma e um punhado de listas: posicao, normal, extra e indices. O extra
 * leva a distancia percorrida no tubo (para o calor andar nele) e a posicao na
 * superficie, em metros da cena (para o carbono e o escovado terem escala).
 *
 * Lote (Batch) junta muitas formas num bloco so, no formato da placa de video.
 * O motor parado inteiro cabe num lote, e e desenhado de uma vez.
 */
const TAU = Math.PI * 2;

/* ================= matrizes (coluna a coluna) ================= */
export const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const RX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const RY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export const RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
export const I4 = T(0, 0, 0);
export function mul2(a, b, o = new Array(16)) {
  for (let c = 0; c < 16; c += 4) {
    const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3];
    o[c] = a[0] * x + a[4] * y + a[8] * z + a[12] * w; o[c + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w;
    o[c + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w; o[c + 3] = a[3] * x + a[7] * y + a[11] * z + a[15] * w;
  }
  return o;
}
export const mul = (...m) => m.reduce((a, b) => mul2(a, b));
export const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export const turn = (m, d) => [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function look(eye, at, up = [0, 1, 0]) {
  const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
export const persp = (fov, asp, n, f) => { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
export const ortho = (w, h, n, f) => [1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
/** poe uma peca de eixo Y em `at`, apontando para `d`; o X dela fica deitado */
export function aim(at, d) {
  const [a, b, c] = norm(d), h = Math.hypot(a, c), x = h > 1e-6 ? [c / h, 0, -a / h] : [1, 0, 0], z = [x[1] * c - x[2] * b, x[2] * a - x[0] * c, x[0] * b - x[1] * a];
  return [...x, 0, a, b, c, 0, ...z, 0, ...at, 1];
}
export const LAY = RZ(-Math.PI / 2);   // deita no eixo x o que foi torneado em y

/* ================= formas ================= */
const mk = () => ({ p: [], n: [], e: [], i: [] });
const put = (g, x, y, z, a, b, c, s, u, v) => { g.p.push(x, y, z); g.n.push(a, b, c); g.e.push(s, u, v); return g.p.length / 3 - 1; };
const cell = (g, a, b, c, d) => g.i.push(a, b, c, a, c, d);
const strip = (g, a, b, n) => { for (let j = 0; j < n; j++) cell(g, a + j, b + j, b + j + 1, a + j + 1); };

/** formas prontas ficam guardadas: ao trocar uma peca, quase todas as outras se repetem */
const shelf = new Map();
const keep = (name, fn) => (...a) => { const k = name + a.join(','); let g = shelf.get(k); if (!g) { if (shelf.size > 1400) shelf.clear(); g = fn(...a); g.P = Float32Array.from(g.p); g.N = Float32Array.from(g.n); g.E = Float32Array.from(g.e); g.I = Uint32Array.from(g.i); shelf.set(k, g); } return g; };

/** copia transformada */
export function xf(g, m) {
  const o = { p: new Array(g.p.length), n: new Array(g.n.length), e: g.e, i: g.i, len: g.len };
  for (let k = 0; k < g.p.length; k += 3) {
    const x = g.p[k], y = g.p[k + 1], z = g.p[k + 2], a = g.n[k], b = g.n[k + 1], c = g.n[k + 2];
    o.p[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; o.p[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o.p[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    const u = m[0] * a + m[4] * b + m[8] * c, v = m[1] * a + m[5] * b + m[9] * c, w = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(u, v, w) || 1;
    o.n[k] = u / l; o.n[k + 1] = v / l; o.n[k + 2] = w / l;
  }
  return o;
}
export function join(list) {
  const o = mk();
  for (const g of list) { const k = o.p.length / 3; for (const v of g.p) o.p.push(v); for (const v of g.n) o.n.push(v); for (const v of g.e) o.e.push(v); for (const v of g.i) o.i.push(v + k); }
  return o;
}

/** torneado em volta de y. perfil de baixo para cima: [[raio, y], ...]. Quina mais aberta que `soft` vira curva */
export function lathe(prof, seg = 28, a0 = 0, a1 = TAU, soft = 0.75) {
  const g = mk(), P = prof.filter((q, k) => !k || Math.abs(q[0] - prof[k - 1][0]) + Math.abs(q[1] - prof[k - 1][1]) > 1e-6), N = P.length - 1, sn = [], cs = Math.cos(soft);
  let top = 0; for (const q of P) top = Math.max(top, q[0]);
  for (let k = 0; k < N; k++) { const dr = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], l = Math.hypot(dr, dy); sn.push([dy / l, -dr / l, l]); }
  const C = [], Z = []; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg; C.push(Math.cos(a)); Z.push(Math.sin(a)); }
  const ringAt = (k, nr, ny, v) => { const base = g.p.length / 3, r = P[k][0], y = P[k][1]; for (let j = 0; j <= seg; j++) put(g, r * C[j], y, r * Z[j], nr * C[j], ny, nr * Z[j], 0, (a0 + (a1 - a0) * j / seg) * top, v); return base; };
  let len = 0, prev = ringAt(0, sn[0][0], sn[0][1], 0);
  for (let k = 0; k < N; k++) {
    len += sn[k][2]; const q = sn[k + 1], join2 = q && sn[k][0] * q[0] + sn[k][1] * q[1] > cs; let nr = sn[k][0], ny = sn[k][1];
    if (join2) { nr += q[0]; ny += q[1]; const l = Math.hypot(nr, ny); nr /= l; ny /= l; }
    const cur = ringAt(k + 1, nr, ny, len); strip(g, prev, cur, seg); if (q) prev = join2 ? cur : ringAt(k + 1, q[0], q[1], len);
  }
  return g;
}
export const cyl = keep('c', (r, h, seg = 24, c = Math.min(r, h) * 0.12) => lathe([[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]], seg));
/** cilindro deitado no eixo x */
export const rod = keep('r', (r, l, seg = 24, c) => xf(cyl(r, l, seg, c), LAY));
/** arruela, solda, abracadeira: anel de secao redonda em volta de y */
export const torus = keep('t', (R, r, seg = 28, k = 8) => { const p = []; for (let a = 0; a <= k; a++) { const t = a / k * TAU; p.push([R + Math.cos(t) * r, Math.sin(t) * r]); } return lathe(p, seg, 0, TAU, 1.2); });

/** caixa de quinas redondas; k = quantos passos na curva */
export const box = keep('b', (w, h, d, b = 0.02, k = 1) => {
  const g = mk(), H = [w / 2, h / 2, d / 2], r = Math.min(b, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98), n = 2 * k + 2, tg = [], sg = [];
  for (let i = 0; i < n; i++) { const lo = i <= k; tg.push(Math.tan(lo ? -Math.PI / 4 + i * Math.PI / 4 / k : (i - k - 1) * Math.PI / 4 / k)); sg.push(lo ? -1 : 1); }
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, base = g.p.length / 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const N = [0, 0, 0], q = [0, 0, 0]; N[ax] = s; N[u] = tg[i]; N[v] = tg[j]; const l = Math.hypot(N[0], N[1], N[2]);
      for (let c = 0; c < 3; c++) { N[c] /= l; q[c] = (c === ax ? s : c === u ? sg[i] : sg[j]) * (H[c] - r) + N[c] * r; }
      put(g, q[0], q[1], q[2], N[0], N[1], N[2], 0, q[u], q[v]);
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) cell(g, base + i * n + j, base + (i + 1) * n + j, base + (i + 1) * n + j + 1, base + i * n + j + 1);
  }
  return g;
});

/* ---- contornos planos ---- */
export const circle = (r, n = 28, cx = 0, cy = 0) => Array.from({ length: n }, (_, k) => [cx + Math.cos(k / n * TAU) * r, cy + Math.sin(k / n * TAU) * r]);
/** retangulo de cantos redondos */
export function rrect(w, h, r, k = 4) { const o = []; for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let j = 0; j <= k; j++) { const t = (a + j / k) * Math.PI / 2; o.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r]); } return o; }
const turnSign = (p) => { let a = 0; for (let k = 0; k < p.length; k++) { const q = p[(k + 1) % p.length]; a += p[k][0] * q[1] - q[0] * p[k][1]; } return a; };
/** corta um contorno (com furos) em triangulos, orelha por orelha */
function fill(outer, holes = []) {
  let P = turnSign(outer) > 0 ? outer.slice() : outer.slice().reverse();
  for (const h0 of holes.map((h) => (turnSign(h) < 0 ? h.slice() : h.slice().reverse())).sort((a, b) => Math.max(...b.map((q) => q[0])) - Math.max(...a.map((q) => q[0])))) {
    let m = 0; h0.forEach((q, k) => { if (q[0] > h0[m][0]) m = k; }); const M = h0[m]; let best = -1, bd = 1e9;
    P.forEach((q, k) => { const d = Math.hypot(q[0] - M[0], q[1] - M[1]); if (q[0] >= M[0] - 1e-9 && d < bd) { let ok = true; for (let a = 0; a < P.length && ok; a++) { const c = P[a], e = P[(a + 1) % P.length]; if (c !== q && e !== q && cuts(M, q, c, e)) ok = false; } if (ok) { bd = d; best = k; } } });
    if (best < 0) continue; P = [...P.slice(0, best + 1), ...h0.slice(m), ...h0.slice(0, m + 1), ...P.slice(best)];
  }
  const ix = P.map((_, k) => k), tr = []; let guard = P.length * P.length;
  const ar = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let k = 0; ix.length > 3 && guard-- > 0;) {
    const n = ix.length, a = P[ix[(k + n - 1) % n]], b = P[ix[k % n]], c = P[ix[(k + 1) % n]]; let ear = ar(a, b, c) > 1e-12;
    for (let j = 0; ear && j < n; j++) { const q = P[ix[j]]; if (q === a || q === b || q === c || (q[0] === a[0] && q[1] === a[1]) || (q[0] === b[0] && q[1] === b[1]) || (q[0] === c[0] && q[1] === c[1])) continue; if (ar(a, b, q) >= 0 && ar(b, c, q) >= 0 && ar(c, a, q) >= 0) ear = false; }
    if (ear) { tr.push(ix[(k + n - 1) % n], ix[k % n], ix[(k + 1) % n]); ix.splice(k % n, 1); k = k % n; } else k = (k + 1) % n;
  }
  if (ix.length === 3) tr.push(...ix); return { P, tr };
}
const cuts = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
/** normais de cada ponta das arestas de um contorno: curva onde a quina e aberta, viva onde fecha */
function edges(pts, soft, open = false) {
  const n = pts.length, sg = turnSign(pts) >= 0 || open ? 1 : -1, E = pts.map((p, k) => { const q = pts[(k + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [sg * (q[1] - p[1]) / l, -sg * (q[0] - p[0]) / l, l]; }), cs = Math.cos(soft);
  const mix = (a, b) => { if (a[0] * b[0] + a[1] * b[1] < cs) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
  return E.map((e, k) => [open && !k ? e : mix(e, E[(k + n - 1) % n]), open && k >= n - 2 ? e : mix(e, E[(k + 1) % n]), e[2]]);
}
/** chapa: contorno no plano xy, espessura em z, com furos e chanfro */
export function plate(pts, d, { holes = [], bevel = 0, soft = 0.6 } = {}) {
  const g = mk(), z = d / 2, sides = (c, sg, bv) => {
    const N = edges(c, soft), n = c.length; let u = 0;
    for (let k = 0; k < n; k++) {
      const p = c[k], q = c[(k + 1) % n], [a, b, l] = N[k], k0 = sg;
      const a0 = put(g, p[0], p[1], -z + bv, a[0] * k0, a[1] * k0, 0, 0, u, 0), b0 = put(g, q[0], q[1], -z + bv, b[0] * k0, b[1] * k0, 0, 0, u + l, 0), b1 = put(g, q[0], q[1], z - bv, b[0] * k0, b[1] * k0, 0, 0, u + l, d), a1 = put(g, p[0], p[1], z - bv, a[0] * k0, a[1] * k0, 0, 0, u, d); cell(g, a0, b0, b1, a1); u += l;
    }
  };
  let face = pts;
  if (bevel) {
    const N = edges(pts, 3), n = pts.length; face = pts.map((p, k) => [p[0] - N[k][0][0] * bevel, p[1] - N[k][0][1] * bevel]);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = N[k][0], b = N[k][1], q = Math.SQRT1_2; cell(g, put(g, ...pts[k], s * (z - bevel), a[0] * q, a[1] * q, s * q, 0, 0, 0), put(g, ...pts[j], s * (z - bevel), b[0] * q, b[1] * q, s * q, 0, 0, 0), put(g, ...face[j], s * z, b[0] * q, b[1] * q, s * q, 0, 0, 0), put(g, ...face[k], s * z, a[0] * q, a[1] * q, s * q, 0, 0, 0)); }
  }
  sides(pts, 1, bevel); for (const h of holes) sides(h, -1, 0);
  const { P, tr } = fill(face, holes); for (const s of [-1, 1]) { const k = g.p.length / 3; for (const [x, y] of P) put(g, x, y, s * z, 0, 0, s, 0, x, y); for (const t of tr) g.i.push(t + k); }
  return g;
}
/** perfil [z, y] puxado ao longo de x */
export function prism(prof, xa, xb, { soft = 0.6, caps = true, open = false } = {}) {
  const g = mk(), n = prof.length, N = edges(prof, soft, open); let u = 0;
  for (let k = 0; k < (open ? n - 1 : n); k++) {
    const p = prof[k], q = prof[(k + 1) % n], [a, b, l] = N[k];
    cell(g, put(g, xa, p[1], p[0], 0, a[1], a[0], 0, u, xa), put(g, xa, q[1], q[0], 0, b[1], b[0], 0, u + l, xa), put(g, xb, q[1], q[0], 0, b[1], b[0], 0, u + l, xb), put(g, xb, p[1], p[0], 0, a[1], a[0], 0, u, xb)); u += l;
  }
  if (caps) { const { P, tr } = fill(prof); for (const [x, s] of [[xa, -1], [xb, 1]]) { const k = g.p.length / 3; for (const [z, y] of P) put(g, x, y, z, s, 0, 0, 0, z, y); for (const t of tr) g.i.push(t + k); } }
  return g;
}

export function smoothPath(pts, sub2 = 8) {
  const o = [], n = pts.length;
  for (let k = 0; k < n - 1; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(n - 1, k + 2)];
    for (let j = 0; j < sub2; j++) { const t = j / sub2, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3))); }
  }
  o.push(pts[n - 1]); return o;
}
/** tubo ao longo de um caminho. r pode ser uma funcao de 0 a 1; flat achata a secao */
export function tube(path, r, seg = 14, { s0 = 0, flat = 1, up = null } = {}) {
  const g = mk(), n = path.length, R = typeof r === 'function' ? r : () => r; let u = up, len = s0, prev = -1;
  for (let k = 0; k < n; k++) {
    const t = norm(sub(path[Math.min(n - 1, k + 1)], path[Math.max(0, k - 1)]));
    if (!u) u = norm(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else { const d = dot(u, t); u = norm([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]); }
    const v = cross(t, u); if (k) len += Math.hypot(...sub(path[k], path[k - 1]));
    const rr = R(k / (n - 1)), base = g.p.length / 3, c = path[k];
    for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, x = Math.cos(a), y = Math.sin(a), d = [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y], w = flat === 1 ? d : norm([u[0] * x + v[0] * y / flat, u[1] * x + v[1] * y / flat, u[2] * x + v[2] * y / flat]); put(g, c[0] + (u[0] * x + v[0] * y * flat) * rr, c[1] + (u[1] * x + v[1] * y * flat) * rr, c[2] + (u[2] * x + v[2] * y * flat) * rr, w[0], w[1], w[2], len, a * rr, len); }
    if (prev >= 0) strip(g, prev, base, seg); prev = base;
  }
  g.len = len; return g;
}
/** ponto e direcao do caminho na fracao f */
export function along(path, f) { const L = [0]; for (let k = 1; k < path.length; k++) L.push(L[k - 1] + Math.hypot(...sub(path[k], path[k - 1]))); const d = f * L.at(-1); let k = 1; while (k < path.length - 1 && L[k] < d) k++; const t = (d - L[k - 1]) / (L[k] - L[k - 1] || 1), a = path[k - 1], b = path[k]; return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], norm(sub(b, a))]; }
/** duto que muda de secao, em volta de y: [[y, meia largura, meia altura, quina]]; quina 2 = redondo, 6 = quase retangulo */
export function duct(secs, N = 40) {
  const g = mk(), pw = (v, e) => Math.sign(v) * Math.abs(v) ** e; let prev = -1;
  for (const [y, a, b, k] of secs) {
    const base = g.p.length / 3;
    for (let j = 0; j <= N; j++) { const t = j / N * TAU, u = pw(Math.cos(t), 2 / k), v = pw(Math.sin(t), 2 / k), nx = pw(u, k - 1) / a, nz = pw(v, k - 1) / b, l = Math.hypot(nx, nz) || 1; put(g, u * a, y, v * b, nx / l, 0, nz / l, 0, t * a, y); }
    if (prev >= 0) strip(g, prev, base, N); prev = base;
  }
  return g;
}

/** engrenagem no eixo x; helix em radianos de torcao; hole = furo central */
export const gear = keep('g', (z, r, w, helix = 0, hole = 0) => {
  const g = mk(), h = Math.min(0.045, r * 0.22), st = helix ? 4 : 1, P = [];
  for (let k = 0; k < z; k++) for (const [f, rr] of [[0, r - h], [0.24, r - h], [0.36, r], [0.64, r], [0.76, r - h]]) P.push([(k + f) / z * TAU, rr]);
  const n = P.length, at = ([a, rr], t) => { const q = a + helix * (t - 0.5); return [(t - 0.5) * w, Math.cos(q) * rr, Math.sin(q) * rr]; };
  for (let k = 0; k < n; k++) {
    const p = P[k], q = k + 1 < n ? P[k + 1] : [P[0][0] + TAU, P[0][1]], a = at(p, 0), b = at(q, 0), d = at(p, 1), N = norm(cross(sub(b, a), sub(d, a)));
    let last = -1; for (let s = 0; s <= st; s++) { const x = at(p, s / st), y = at(q, s / st), c = helix * s / st, cc = Math.cos(c), ss = Math.sin(c), ny = N[1] * cc - N[2] * ss, nz = N[1] * ss + N[2] * cc, i0 = put(g, ...x, N[0], ny, nz, 0, 0, 0); put(g, ...y, N[0], ny, nz, 0, 0, 0); if (last >= 0) cell(g, last, last + 1, i0 + 1, i0); last = i0; }
  }
  for (const t of [0, 1]) { const s = t ? 1 : -1, base = g.p.length / 3; for (let k = 0; k <= n; k++) { const q = P[k % n], a = at(q, t), c = Math.hypot(a[1], a[2]); put(g, ...a, s, 0, 0, 0, a[1], a[2]); put(g, a[0], a[1] / c * hole, a[2] / c * hole, s, 0, 0, 0, 0, 0); } for (let k = 0; k < n; k++) cell(g, base + k * 2, base + k * 2 + 2, base + k * 2 + 3, base + k * 2 + 1); }
  return g;
});
/** roda de compressor ou turbina, eixo x, boca virada para +x. split: pas curtas entre as longas */
export const wheel = keep('w', (r, h, blades, curl, split = true) => {
  const hub = xf(lathe([[0, 0], [r * 0.98, 0], [r * 0.96, h * 0.08], [r * 0.45, h * 0.35], [r * 0.24, h * 0.8], [r * 0.16, h * 1.05], [r * 0.10, h * 1.1], [0, h * 1.1]], 20), LAY), g = mk(), N = 7, nb = split ? blades * 2 : blades;
  for (let b = 0; b < nb; b++) {
    const t0 = split && b % 2 ? 0.34 : 0; let prev = -1;
    for (let k = 0; k <= N; k++) {
      const t = t0 + (1 - t0) * k / N, a = b / nb * TAU + curl * t * t, x0 = h * (0.95 - 0.87 * t), r0 = r * (0.20 + 0.76 * t ** 1.5), x1 = h * (1.0 - 0.55 * t * t), r1 = r * (0.68 + 0.30 * t ** 3), c = Math.cos(a), s = Math.sin(a), q = put(g, x0, c * r0, s * r0, -0.35, -s, c, 0, 0, 0); put(g, x1, c * r1, s * r1, 0.25, -s, c, 0, 0, 0); if (prev >= 0) cell(g, prev, prev + 1, q + 1, q); prev = q;
    }
  }
  return join([hub, g]);
});
/** parafuso sextavado com flange, em y, cabeca para cima */
const boltMemo = new Map();
export function bolt(r = 0.022, h = 0.022) {
  const k = r + ':' + h; if (!boltMemo.has(k)) boltMemo.set(k, join([lathe([[r * 1.45, 0], [r * 1.45, h * 0.25], [r * 1.05, h * 0.40]], 12), lathe([[r, h * 0.3], [r, h * 0.92], [r * 0.86, h], [0, h]], 6, 0, TAU, 0.3)]));
  return boltMemo.get(k);
}
export const helix = keep('h', (r, h, turns, wire, seg = 5) => { const p = [], n = Math.round(turns * 14); for (let k = 0; k <= n; k++) { const a = k / n * TAU * turns; p.push([Math.cos(a) * r, k / n * h, Math.sin(a) * r]); } return tube(p, wire, seg); });
/** correia: a volta mais curta em torno de varias polias [y, z, raio], no plano x */
export function loop(pulleys, x) {
  const P = []; for (const [y, z, r] of pulleys) for (let k = 0; k < 40; k++) P.push([y + Math.cos(k / 40 * TAU) * r, z + Math.sin(k / 40 * TAU) * r]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H = [...half(P), ...half(P.slice().reverse())], o = []; H.forEach((p, k) => { const q = H[(k + 1) % H.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 0.12)); for (let j = 0; j < n; j++) o.push([x, p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); }); o.push(o[0]); return o;
}
/** correia chata: fita de largura w ao longo de um laco no plano x */
export function band(path, w, t = 0.014) {
  const g = mk(), n = path.length - 1; let len = 0; const N = path.map((_, k) => { const a = path[(k + n - 1) % n], b = path[(k + 1) % n], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1; return [(b[2] - a[2]) / l, -(b[1] - a[1]) / l]; });
  const rows = [[-1, 1], [1, 1], [1, 0], [-1, 0]]; let prev = -1;
  for (let k = 0; k <= n; k++) { const p = path[k], m = N[k % n]; if (k) len += Math.hypot(p[1] - path[k - 1][1], p[2] - path[k - 1][2]); const base = g.p.length / 3; for (let f = 0; f < 4; f++) for (const [sx, o] of [rows[f], rows[(f + 1) % 4]]) { const nn = [[0, 1], [1, 0], [0, -1], [-1, 0]][f]; put(g, p[0] + sx * w / 2, p[1] + m[0] * t * o, p[2] + m[1] * t * o, nn[0], m[0] * nn[1], m[1] * nn[1], len, sx * w / 2, len); } if (prev >= 0) for (let f = 0; f < 4; f++) cell(g, prev + f * 2, base + f * 2, base + f * 2 + 1, prev + f * 2 + 1); prev = base; }
  return g;
}

/* ---- letreiros: a posicao na superficie vira a posicao na folha de rotulos ---- */
export function tag(w, h, uv) { const g = mk(), [a, b, c, d] = uv; cell(g, put(g, -w / 2, -h / 2, 0, 0, 0, 1, 0, a, d), put(g, w / 2, -h / 2, 0, 0, 0, 1, 0, c, d), put(g, w / 2, h / 2, 0, 0, 0, 1, 0, c, b), put(g, -w / 2, h / 2, 0, 0, 0, 1, 0, a, b)); return g; }
/** letreiro enrolado num corpo de eixo x, centrado no angulo a (0 = para cima, PI/2 = para a camera).
    r e o raio, ou uma funcao do angulo quando o corpo nao e redondo */
export function tagRound(r, w, h, a, uv, n = 14) {
  const g = mk(), [u0, v0, u1, v1] = uv, at = typeof r === 'function' ? r : () => r, sp = h / at(a); let prev = -1;
  for (let k = 0; k <= n; k++) {
    const t = k / n, q = a - sp / 2 + sp * t, y = Math.cos(q) * at(q), z = Math.sin(q) * at(q), e = 0.01, dy = Math.cos(q + e) * at(q + e) - Math.cos(q - e) * at(q - e), dz = Math.sin(q + e) * at(q + e) - Math.sin(q - e) * at(q - e), l = Math.hypot(dy, dz), v = v0 + (v1 - v0) * t, base = put(g, -w / 2, y, z, 0, dz / l, -dy / l, 0, u0, v); put(g, w / 2, y, z, 0, dz / l, -dy / l, 0, u1, v);
    if (prev >= 0) cell(g, base, base + 1, prev + 1, prev); prev = base;
  }
  return g;
}

/* ================= lote ================= */
export const STRIDE = 40;
/** 40 bytes por vertice: posicao 3f | normal 4 x int16 | extra 3f | corte f | material, peca, tubo, tipo (4 x byte) */
export class Batch {
  constructor(nv = 4096, ni = 16384) { this.nv = this.ni = 0; this.alloc(nv); this.idx = new Uint32Array(ni); }
  empty() { this.nv = this.ni = 0; return this; }
  alloc(n) { const b = new ArrayBuffer(n * STRIDE); if (this.B) new Uint8Array(b).set(this.B.subarray(0, this.nv * STRIDE)); this.cap = n; this.F = new Float32Array(b); this.H = new Int16Array(b); this.B = new Uint8Array(b); }
  /** plane: [a, b, c, d]; o lado positivo dele some quando o motor abre */
  add(g, m, slot, part = 0, { tube: tb = 0, kind = 0, plane = null } = {}) {
    const n = g.p.length / 3, b0 = this.nv; if (b0 + n > this.cap) this.alloc(Math.max(this.cap * 2, b0 + n)); if (this.ni + g.i.length > this.idx.length) { const x = new Uint32Array(Math.max(this.idx.length * 2, this.ni + g.i.length)); x.set(this.idx.subarray(0, this.ni)); this.idx = x; }
    const { F, H, B } = this, P = g.P || g.p, N = g.N || g.n, E = g.E || g.e; let lo0 = 1e9, lo1 = 1e9, lo2 = 1e9, hi0 = -1e9, hi1 = -1e9, hi2 = -1e9;
    for (let k = 0; k < n; k++) {
      const j = k * 3, f = (b0 + k) * 10, h = f * 2, c = f * 4; let x = P[j], y = P[j + 1], z = P[j + 2], a = N[j], b = N[j + 1], d = N[j + 2];
      if (m) { const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14], A = m[0] * a + m[4] * b + m[8] * d, D = m[1] * a + m[5] * b + m[9] * d, G = m[2] * a + m[6] * b + m[10] * d; x = X; y = Y; z = Z; a = A; b = D; d = G; }
      const l = 32767 / (Math.hypot(a, b, d) || 1); F[f] = x; F[f + 1] = y; F[f + 2] = z; H[h + 6] = a * l; H[h + 7] = b * l; H[h + 8] = d * l; H[h + 9] = 0;
      F[f + 5] = E[j]; F[f + 6] = E[j + 1]; F[f + 7] = E[j + 2]; F[f + 8] = plane ? plane[0] * x + plane[1] * y + plane[2] * z + plane[3] : -1; B[c + 36] = slot; B[c + 37] = part; B[c + 38] = tb; B[c + 39] = kind;
      if (x < lo0) lo0 = x; if (x > hi0) hi0 = x; if (y < lo1) lo1 = y; if (y > hi1) hi1 = y; if (z < lo2) lo2 = z; if (z > hi2) hi2 = z;
    }
    const I = g.I || g.i, q = this.ni; for (let k = 0; k < I.length; k++) this.idx[q + k] = I[k] + b0; this.ni += I.length; this.nv += n; return [[lo0, lo1, lo2], [hi0, hi1, hi2]];
  }
}
