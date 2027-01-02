/*
 * wing.js - os aerofolios. As ferramentas estao em solid.js; aqui, so as pecas
 * de uma asa (lamina, placa da ponta, pe, rampa, arco) e a lista delas.
 */
import { PITCH } from './stack.js';
import { MAT, Model, within, box, span, norm, clamp, rod, portrait, FINE as F } from './solid.js';

/* ---------------- pecas ---------------- */
/** lamina: perfil de asa de tras (x) para a frente. aoa: quanto a beira de tras sobe; lip: a aba em pe na ponta;
    arch: barriga no meio; sweep: pontas para a frente; ends: fecha as pontas */
function foil(m, { x, z, c, S, t = 1.5, aoa = 3, arch = 0, sweep = 0, lip = 0.9, mat = MAT.tinta, lipMat = null, ends = true, y0 = -S, y1 = S, seam = false, droop = 0 }) {
  const at = (y) => { const q = Math.abs(y) / S; return [x + sweep * q * q, z + arch * (1 - q * q) - droop * Math.pow(q, 5)]; }, rise = (u) => aoa * Math.pow(1 - u, 1.7), thick = (u) => t * (0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)));
  const ny = 10, nu = 9, top = span(ny, (i) => { const y = y0 + (y1 - y0) * i, [X, Z] = at(y); return span(nu, (u) => [X + u * c, y, Z + rise(u) + thick(u) * 0.5]); }), bot = span(ny, (i) => { const y = y0 + (y1 - y0) * i, [X, Z] = at(y); return span(nu, (u) => [X + u * c, y, Z + rise(u) - thick(u) * 0.5]); });
  const id = m.skin(top, mat, { tone: seam ? (u, v, a, b) => (Math.abs(b - 0.34) < 0.035 ? 0.72 : 1) : null }); m.skin(bot, mat, { id, tone: () => 0.55 });
  for (const [k, y] of [[0, y0], [ny, y1]]) if (ends) m.skin([top[k], bot[k]], mat, { id, tone: () => (y > 0 ? 0.92 : 0.7) });
  if (lip) { const g = span(ny, (i) => { const y = y0 + (y1 - y0) * i, [X, Z] = at(y); return [[X + 0.5, y, Z + rise(0) + lip + t * 0.2], [X - 0.1, y, Z + rise(0) + lip + t * 0.2], [X, y, Z + rise(0)]]; }); m.skin(g, lipMat || mat, { id: lipMat ? ++m.id : id, tone: () => 1.16 }); }
  m.shade.push({ x, c, S: Math.max(Math.abs(y0), Math.abs(y1)), h: z }); return { at, rise, t };
}
/** placa da ponta, dos dois lados. poly em [x, z]; bolts: parafusos */
function ends(m, S, poly, mat = MAT.tinta, { bolts = [], cut = null, trim = null } = {}) {
  const inA = within(poly), inside = cut ? (x, z) => inA(x, z) && !cut(x, z) : inA, b = box(poly);
  const tone = (x, z) => { for (const [p, q] of bolts) if (Math.hypot(x - p, z - q) < 0.52) return 2.1; return inside(x, z + 0.55) ? (inside(x, z - 0.55) ? 1 : 0.74) : 1.34; };   // a beira de cima pega luz, a de baixo escurece
  for (const y of [-S, S]) m.plate(y, b, inside, trim && y > 0 ? (u, v, l) => trim(u, v, l) || mat(u, v, l) : mat, { tone: y > 0 ? tone : (x, z) => tone(x, z) * 0.62, lift: y > 0 ? 0.3 : 0 });
}
/** suporte: chapa que vai do pe ate a lamina, dos dois lados. hole: janela no meio */
function legs(m, s, foot, head, mat = MAT.preto, { w0 = 4.5, w1 = 3, hole = 0, base = 0, mid = false } = {}) {
  const poly = [[foot[0] - w0 / 2, foot[1]], [foot[0] + w0 / 2, foot[1]], [head[0] + w1 / 2, head[1]], [head[0] - w1 / 2, head[1]]], inA = within(poly), h = head[1] - foot[1];
  const inner = hole && within([[foot[0] - w0 / 2 + hole, foot[1] + hole], [foot[0] + w0 / 2 - hole, foot[1] + hole], [head[0] + w1 / 2 - hole, head[1] - hole * 1.2], [head[0] - w1 / 2 + hole, head[1] - hole * 1.2]]), bar = (x, z) => Math.abs((z - foot[1]) / h - 0.5 - (x - foot[0]) / (w0 * 1.6)) < 0.11;
  const inside = inner ? (x, z) => inA(x, z) && (!inner(x, z) || bar(x, z)) : inA, tone = (x, z) => (inA(x - 0.55, z) ? (inA(x + 0.55, z) ? 1 : 1.3) : 0.72);
  for (const y of mid ? [-s, 0, s] : [-s, s]) { m.plate(y, box(poly), inside, mat, { tone: y < 0 ? (x, z) => tone(x, z) * 0.66 : tone }); if (base) { const b = [[foot[0] - base, foot[1] - 0.6], [foot[0] + base, foot[1] - 0.6], [foot[0] + base, foot[1] + 0.9], [foot[0] - base, foot[1] + 0.9]]; m.plate(y + 0.2, box(b), within(b), mat, { tone: (x, z) => (Math.abs(Math.abs(x - foot[0]) - base * 0.66) < 0.34 && z > foot[1] - 0.1 ? 2.2 : 1.2) }); } }
}
/** rampa que nasce na tampa e sobe ate a beira de tras: lip e ducktail */
function duck(m, e, { h, len, S = e.S, mat = MAT.tinta, over = 1, pow = 2, round = 9, edge = null }) {
  const X0 = e.x - over, up = (u, y) => h * Math.pow(1 - u, pow) * (1 - 0.55 * Math.pow(Math.abs(y) / S, round)), g = span(16, (i) => { const y = S * 0.97 * (i * 2 - 1); return span(12, (u) => { const x = X0 + u * len + Math.pow(Math.abs(y) / S, 5) * 1.8 * (1 - u); return [x, y, e.z(x) + up(u, y) + 0.15]; }); });
  const id = m.skin(g, mat, { tone: (u, v, a, b) => (b < 0.05 && !edge ? 1.30 : 1 + 0.14 * Math.pow(1 - b, 1.5)) }), k = S * 0.97; m.soft = true;
  m.plate(k, [X0 - 1, e.z(X0 + 3) - 2, X0 + len, e.z(X0 + 3) + h + 4], (x, z) => { const u = (x - X0 - 1.8 * (1 - (x - X0) / len)) / len; return u > 0 && u < 0.96 && z > e.z(x) - 0.5 && z < e.z(x) + up(u, k) + 0.2; }, mat, { id, lift: 0.2, tone: (x, z) => { const u = (x - X0 - 1.8 * (1 - (x - X0) / len)) / len; return z > e.z(x) + up(u, k) - 0.5 ? 1.34 : 0.84; } });
  if (edge) m.skin(g.map((row) => { const [x, y, z] = row[0], [x2, , z2] = row[1]; return [[x - 0.8, y, z + 1.5], [x + 0.5, y, z + 1.5], [(x + x2) / 2, y, (z + z2) / 2 + 0.3]]; }), edge, { tone: () => 1.25, lift: 0.4 });
}
/** arco: a lamina faz a curva nas pontas e desce ate a tampa */
function hoop(m, e, { h, c, S = e.S, x = e.x, lean = 2, t = 1.6, aoa = 1.6, mat = MAT.tinta, foot = 1.35, corner = 0.30, light = false }) {
  const path = []; const R = Math.min(h, S * corner), n = 7; path.push([-S, 0]); for (let i = 0; i <= n; i++) { const a = Math.PI - Math.PI / 2 * i / n; path.push([-S + R + Math.cos(a) * R * 0.94, h - R + Math.sin(a) * R]); } for (let i = 1; i < 6; i++) path.push([(-S + R) + (S - R) * 2 * i / 6, h]); for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - Math.PI / 2 * i / n; path.push([S - R + Math.cos(a) * R * 0.94, h - R + Math.sin(a) * R]); } path.push([S, 0]);
  const mk = (s) => path.map(([y, q], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], [, ny, nz] = norm([0, -(b[1] - a[1]), b[0] - a[0]]), k = q / h, cc = c * (foot + (1 - foot) * Math.pow(k, 0.7)), X = x + lean * (1 - k) * 1.6, th = (u) => t * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14))) * 0.5 * s; return span(8, (u) => [X + u * cc, y + ny * th(u), e.z(X + u * cc * 0.5 + 2) + q + aoa * Math.pow(1 - u, 1.7) * k + nz * th(u)]); });
  const id = m.skin(mk(1), mat, { tone: (u, v, a, b) => (b < 0.09 ? 1.2 : 1) }); m.skin(mk(-1), mat, { id, tone: () => 0.62 }); m.shade.push({ x, c, S: S * 0.9, h });
  if (light) foil(m, { x: x - 0.35, z: e.z(x + 2) + h - 0.5, c: 1, S: S * 0.16, t: 1, aoa: 0, lip: 0, mat: MAT.lanterna });
}
/** bandeja: fundo plano com a beira levantada em volta, de borracha */
function tray(m, e, { z, c, S, x, rim = 2.4, mat = MAT.tinta, rimMat = MAT.borracha, grille = true, neck = 0.62, flare = 1, bead = false }) {
  const Z = z, ring = (k, up) => span(28, (i) => { const a = i * Math.PI * 2, p = 3.4, cs = Math.cos(a), sn = Math.sin(a), q = Math.pow(Math.pow(Math.abs(cs), p) + Math.pow(Math.abs(sn), p), -1 / p); return [x + c / 2 + cs * q * (c / 2 + k), sn * q * (S + k * 1.3), Z + up + (cs < 0 ? 1.4 * -cs : 0)]; });
  /* o pescoco: abre da tampa ate a bandeja */
  const low = ring(-c * 0.5 * (1 - neck), 0).map(([X, Y]) => [X + 1.5, Y * 0.92, e.z(X + 1.5) - 0.3]), mid = ring(-c * 0.5 * (1 - neck) * 0.66, 0).map(([X, Y]) => [X + 0.6, Y, (Z + e.z(X)) / 2]), edge = ring(0, 0); m.skin([low, mid, edge], mat, { tone: () => 0.94 });
  const floor = within(ring(-1.2, 0).map((p) => [p[0], p[1]])), id = m.skin(span(10, (i) => span(10, (j) => { const X = x + 0.8 + (c - 1.6) * j, Y = S * 0.985 * (i * 2 - 1); return [X, Y, Z + 0.5 + (j < 0.25 ? (0.25 - j) * 4 : 0)]; })), grille ? (u, v, l) => mat(u, v, l) : mat, { uv: (p) => [p[0], p[1]], tone: null });
  for (const f of m.faces) if (f.id === id) { f.inside = (u, v) => floor(u, v); if (grille) { const base = mat; f.mat = (u, v, l) => { const a = (u - x) / c, b = Math.abs(v) / S; return a > 0.34 && a < 0.86 && b < 0.70 ? (Math.floor(u * F / 2) % 2 ? MAT.preto(u, v, 54) : MAT.preto(u, v, 128)) : base(u, v, l); }; } }
  m.skin([ring(0, -0.9), ring(flare, rim * 0.5), ring(flare * 0.8, rim)], rimMat, { tone: () => 1 }); m.skin([ring(flare * 0.8, rim), ring(-0.5, rim * 0.85), ring(-1, 0.4)], rimMat, { tone: () => (bead ? 0.8 : 1.5) }); if (bead) m.skin([ring(flare * 0.8 + 0.2, rim - 0.1), ring(flare * 0.8, rim + 0.8), ring(-0.1, rim + 0.5)], MAT.borracha, { tone: () => 1.3, lift: 0.2 }); m.shade.push({ x, c, S: S * 0.9, h: Z - e.z(x + c / 2) });
}

/** a comum: lamina pintada sobre dois pes, com a ponta fechada */
const rest = (m, e, { h, c = 12, S = 0.92, x = -2, s = 0.6, w0 = 8, w1 = 6, aoa = 2, t = 2.2, mat = MAT.tinta, leg = MAT.tinta, mid = false, lamp = true, lip = 0.8, lo = 2.2, hi = 0.2, lean = 0 }) => {
  const f = e.x + 8, z = e.z(f) + h, X = e.x + x; legs(m, e.S * s, [f + lean, e.z(f) - 0.5], [X + c * 0.52, z + 0.4], leg, { w0, w1, mid }); foil(m, { x: X, z, c, S: e.S * S, t, aoa, mat, lip, ends: false });
  ends(m, e.S * S, [[X - 0.9, z - lo * 0.3], [X - 0.9, z + aoa + lip + hi], [X + 1.4, z + aoa + lip + hi], [X + c * 0.6, z + t * 0.5 + aoa * 0.25 + hi], [X + c + 0.4, z + 0.4], [X + c + 0.2, z - 0.8], [X + c - 2.4, z - lo], [X + 2.6, z - lo]], mat, {}); if (lamp) foil(m, { x: X - 0.5, z: z + aoa, c: 1, S: e.S * 0.18, t: 1, aoa: 0, lip: 0, mat: MAT.lanterna });
};
/* ---------------- a lista da garagem, na ordem de WINGS ----------------
   e: { x: a beira de tras, S: meia largura, z(x): altura da lataria ali, k: escala } */
const plateOf = (x, z, c, hi, lo, rise = 0) => [[x - 1.4, z - lo * 0.55], [x - 1.4, z + rise + hi], [x + 1.6, z + rise + hi + 0.5], [x + c * 0.62, z + hi + rise * 0.18 + 0.3], [x + c + 1.2, z + hi * 0.35], [x + c + 1.4, z - lo * 0.45], [x + c - 1.6, z - lo], [x + 2.6, z - lo]];
export const MODELS = [
  (m, e) => duck(m, e, { h: 2.6, len: 8, pow: 1.7 }),                                        // lip discreto
  (m, e) => duck(m, e, { h: 6.2, len: 16, pow: 2 }),                                         // ducktail
  (m, e) => duck(m, e, { h: 9.5, len: 20, pow: 2.3, edge: MAT.borracha }),                   // ducktail alto, com borracha
  (m, e) => rest(m, e, { h: 8, c: 13, s: 0.6, w0: 9, w1: 6.5, aoa: 2.4, t: 2.4, lo: 2.6 }),                 // de fabrica esportivo
  (m, e) => hoop(m, e, { h: 10, c: 11, S: e.S * 0.93, x: e.x - 1, light: true }),            // arco
  (m, e) => tray(m, e, { z: e.z(e.x + 10) + 5.4, c: 23, S: e.S * 0.84, x: e.x - 4 }),        // rabo de baleia
  (m, e) => {                                                                                // bandeja: prateleira larga, fina, com a beira virada para cima
    const z = e.z(e.x + 8) + 8, x = e.x - 6, c = 22, S = e.S * 0.94; legs(m, S * 0.56, [e.x + 10, e.z(e.x + 10) - 0.5], [x + 13, z + 0.2], MAT.preto, { w0: 9, w1: 12 }); foil(m, { x, z, c, S, t: 1.5, aoa: 0.9, lip: 2.6, ends: false, lipMat: MAT.borracha });
    m.skin(span(4, (i) => span(8, (q) => [x + 5 + 11 * q, S * 0.72 * (i * 2 - 1), z + 1.25])), MAT.preto, { tone: (u) => (Math.floor(u * F / 2) % 2 ? 0.5 : 1.5), lift: 0.5 });
    ends(m, S, [[x - 1, z - 0.8], [x - 1, z + 4.2], [x + 2.4, z + 4], [x + c * 0.5, z + 2.2], [x + c + 0.4, z + 0.9], [x + c, z - 0.9]], MAT.tinta, {});
  },
  (m, e) => decks(m, e, 2), (m, e) => decks(m, e, 3),
  (m, e) => gt(m, e, { blade: MAT.tinta, h: 15 }),
  (m, e) => gt(m, e, { blade: MAT.carbono, h: 15, swan: true, feet: MAT.aluminio }),
  (m, e) => gt(m, e, { blade: MAT.carbono, h: 17, c: 16, hi: 1.6, lo: 7.5, feet: MAT.aluminio, hole: 1.1 }),
  (m, e) => {                                                                                // arrancada: alta, comprida, toda de aluminio
    const z = e.z(e.x + 10) + 21, x = e.x - 9; legs(m, e.S * 0.5, [e.x + 9, e.z(e.x + 9)], [x + 9, z], MAT.aluminio, { w0: 3, w1: 2.4, base: 3 }); rod(m, [-e.S * 0.5, e.S * 0.5], [[e.x + 18, e.z(e.x + 18) + 0.4], [x + 11, z - 1]], 1, MAT.cromo); rod(m, [-e.S * 0.5, e.S * 0.5], [[e.x + 3, e.z(e.x + 3) + 1], [x + 12, z - 1]], 0.9, MAT.cromo);
    foil(m, { x, z, c: 17, S: e.S * 0.94, t: 1.3, aoa: 3.6, lip: 1.6, mat: MAT.aluminio, seam: true }); ends(m, e.S * 0.94, [[x - 2, z + 8], [x + 9, z + 8], [x + 19, z + 3], [x + 19, z - 2.5], [x - 2, z - 2.5]], MAT.aluminio, { bolts: [[x + 2, z], [x + 8, z], [x + 14, z]] });
  },
  (m, e) => {                                                                                // chapa de arrancada: sai da tampa para tras
    const X = e.x + 10, Z = e.z(X), g = span(8, (i) => span(6, (u) => [X - u * 21, e.S * 0.9 * (i * 2 - 1), Z + 0.6 + u * 5.5 + u * u * 1.2])); m.skin(g, MAT.aluminio, { tone: (u, v, a, b) => (Math.abs(b - 0.5) < 0.04 ? 0.7 : b > 0.94 ? 1.18 : 1) }); m.skin(g.map((r) => [r[6], [r[6][0] - 0.3, r[6][1], r[6][2] + 1.8]]), MAT.aluminio, { tone: () => 1.15 }); m.shade.push({ x: e.x - 6, c: 15, S: e.S * 0.85, h: 4 });
    ends(m, e.S * 0.9, [[X - 22, Z + 11], [X - 9, Z + 9], [X + 2, Z + 2.5], [X + 2, Z], [X - 20, Z + 2.5]], MAT.aluminio, { bolts: [[X - 4, Z + 2.6], [X - 11, Z + 4.4], [X - 18, Z + 6.2]] }); rod(m, [e.S * 0.5, -e.S * 0.5], [[X - 16, Z + 4.4], [e.x + 3, Z - 5]], 1, MAT.cromo);
  },
  (m, e) => {                                                                                // rali: duas laminas numa moldura aberta
    const x = e.x - 5, z = e.z(e.x + 8), S = e.S * 0.9, out = [[x - 1.6, z + 18], [x + 4, z + 18.2], [x + 15, z + 14.6], [x + 18.6, z + 6], [x + 20, z + 0.2], [x + 8, z - 0.2], [x + 4.4, z + 4], [x - 1.6, z + 12.4]], win = within([[x + 3.2, z + 11.4], [x + 13.4, z + 11], [x + 16, z + 5.6], [x + 16.8, z + 2.4], [x + 9, z + 2.2], [x + 6.6, z + 5.4]]);
    legs(m, S * 0.42, [x + 15, z], [x + 12, z + 12], MAT.preto, { w0: 3.6, w1: 2.6 }); foil(m, { x: x + 5.5, z: z + 4.6, c: 11, S, t: 1.6, aoa: 2.2, mat: MAT.carbono, ends: true }); foil(m, { x: x - 0.5, z: z + 13.6, c: 15, S, t: 2, aoa: 2.8, ends: false, lipMat: MAT.preto });
    ends(m, S, out, MAT.tinta, { bolts: [[x + 4, z + 14.4], [x + 11.6, z + 13], [x + 17.4, z + 3.6]], cut: win });
  },
  (m, e) => roof(m, e, { len: 10, h: 1.6 }), (m, e) => roof(m, e, { len: 14, h: 3, gap: true }),
  (m, e) => {                                                                                // barbatana: desce do teto e termina alta, atras
    const a = e.x + 2, b = a + (e.fin || 34), za = e.z(a + 3), zb = e.z(b), line = (x) => { const u = (x - a) / (b - a); return za + 13.5 + (zb + 1.2 - za - 13.5) * Math.pow(u, 1.5); }, inA = (x, z) => x > a + (z - za) * 0.20 && x < b && z > e.z(x) - 0.8 && z < line(x);
    m.plate(0, [a - 3, za - 3, b + 1, Math.max(za + 14, zb + 3)], inA, MAT.tinta, { tone: (x, z) => (!inA(x, z + 0.9) ? 1.3 : !inA(x - 0.9, z) ? 0.7 : Math.abs(z - e.z(x) - (line(x) - e.z(x)) * 0.5) < 0.3 && x > a + 5 && x < b - 7 ? 0.8 : 1) });
  },
  (m, e) => tall(m, e),
  (m, e) => { const z = e.z(e.x + 6) + 6; legs(m, e.S * 0.62, [e.x + 6.5, z - 6.4], [e.x + 4.5, z + 0.4], MAT.preto, { w0: 3.4, w1: 2.4, base: 2.6 }); foil(m, { x: e.x - 3, z, c: 14, S: e.S * 0.96, t: 1.1, aoa: 1.8, lip: 0.7, lipMat: MAT.preto, ends: false }); ends(m, e.S * 0.96, plateOf(e.x - 3, z, 14, 0.3, 1.5, 1.8), MAT.preto, {}); },
  (m, e) => { const r = gt(m, e, { blade: MAT.carbono, h: 14, feet: MAT.preto, w0: 5, plates: MAT.aluminio }); rod(m, [-e.S * 0.52, e.S * 0.52], [[e.x + 14, e.z(e.x + 14) + 0.5], [r.x + 9, r.z - 0.6]], 1.25, MAT.cromo); },
  (m, e) => gt(m, e, { blade: MAT.tinta, h: 13, c: 14, hi: 1.4, lo: 3.4, lamps: true }),
  (m, e) => {                                                                                // chapa dobrada em casa
    const z = e.z(e.x + 7) + 9, x = e.x - 2, S = e.S * 0.84; legs(m, S * 0.66, [e.x + 9, e.z(e.x + 9)], [x + 7, z], MAT.aco, { w0: 4, w1: 4, base: 3.4 }); const g = span(6, (i) => { const y = S * (i * 2 - 1), d = Math.sin(i * 9) * 0.35; return [[x, y, z + 4.2 + d], [x + 3.5, y, z + 1.4 + d], [x + 8, y, z + 0.4 + d], [x + 13, y, z + 0.9 + d]]; }); m.skin(g, MAT.aluminio, { tone: (u, v, a, b) => (b < 0.06 ? 1.2 : Math.abs(b - 0.33) < 0.05 ? 0.7 : 1) }); m.shade.push({ x, c: 13, S, h: 9 });
    ends(m, S, [[x - 1, z + 6], [x + 6, z + 4.4], [x + 14, z + 3.4], [x + 13.4, z - 1.6], [x + 0.6, z - 1]], MAT.aco, { bolts: [[x + 2.4, z + 2.4], [x + 8, z + 0.6], [x + 11.8, z + 0.4]] });
  },
  (m, e) => { const r = gt(m, e, { blade: MAT.tinta, h: 14, c: 14, legsOff: true }); for (const s of [0.55]) { const ys = [-e.S * s, e.S * s]; rod(m, ys, [[e.x + 4, e.z(e.x + 4) + 0.5], [e.x + 6.4, r.z - 5]], 2.6, MAT.preto); rod(m, ys, [[e.x + 6.2, r.z - 5.4], [e.x + 7, r.z]], 1.3, MAT.cromo); rod(m, ys, [[e.x + 15, e.z(e.x + 15) + 0.5], [r.x + 11, r.z]], 1.2, MAT.aco); } }
];
function gt(m, e, { blade, h, c = 15, S = e.S * 0.97, hi = 1.3, lo = 2.6, swan = false, feet = MAT.preto, plates = MAT.tinta, hole = 0, w0 = 5, lamps = false, legsOff = false, x = e.x - 4, aoa = 3.2, flap = false }) {
  const foot = e.x + 8, z = e.z(foot) + h, s = e.S * 0.56;
  if (swan) { rod(m, [-s, s], [[foot + 2, z - h], [foot + 5, z - h * 0.55], [x + c + 2.6, z - 0.6], [x + c + 1.6, z + 2.6], [x + c * 0.74, z + 3.6], [x + c * 0.58, z + 1.4]], 1.5, feet); const q = [[foot - 1.6, z - h - 0.5], [foot + 5.4, z - h - 0.5], [foot + 5.4, z - h + 0.8], [foot - 1.6, z - h + 0.8]]; for (const y of [-s, s]) m.plate(y + 0.2, box(q), within(q), feet, { tone: () => 1.3 }); } else if (!legsOff) legs(m, s, [foot + 1, z - h], [x + c * 0.5, z], feet, { w0, w1: 3, hole, base: 3.4 });
  foil(m, { x, z, c, S, t: 1.9, aoa, mat: blade, ends: false, lip: 1, lipMat: blade === MAT.tinta ? null : MAT.preto }); if (flap) foil(m, { x: x - 4.5, z: z + aoa + 1.4, c: 5.4, S, t: 1.1, aoa: 2, mat: blade, ends: false, lip: 0.6 });
  const poly = plateOf(x - (flap ? 4 : 0), z, c + (flap ? 4 : 0), hi + (flap ? 2.4 : 0), lo, aoa); ends(m, S, poly, plates, { bolts: [[x + c * 0.30, z + 0.1], [x + c * 0.74, z - 0.9]], trim: lamps ? (u, v, l) => (u < x + 2.2 && v > z - 1.4 && v < z + aoa + 0.6 ? MAT.lanterna(u, v, l) : null) : null });
  return { x, z, c, s };
}
function decks(m, e, n) {   // andares de aluminio entre duas chapas furadas
  const x = e.x - 3, z0 = e.z(e.x + 8), step = n === 2 ? 8.5 : 7, S = e.S * 0.95, s = e.S * 0.50, top = 5 + step * (n - 1), poly = [[x + 5, z0], [x + 16, z0], [x + 12.4, z0 + top * 0.5], [x + 10.6, z0 + top + 0.5], [x + 4, z0 + top + 0.5], [x + 3.6, z0 + top * 0.5]], inA = within(poly), holes = Array.from({ length: n * 2 - 1 }, (_, i) => [x + 9 - i * 0.55, z0 + 2.6 + step * 0.5 * i]);
  for (const y of [-s, s]) m.plate(y, box(poly), (a, b) => inA(a, b) && !holes.some(([p, q]) => Math.hypot(a - p, b - q) < 1.25), MAT.preto, { tone: (a, b) => (inA(a - 0.6, b) ? 1.1 : 1.7) * (y < 0 ? 0.7 : 1) });
  for (let i = 0; i < n; i++) { const last = i === n - 1, z = z0 + 5 + step * i, xx = x + (last ? -1 : 0.6), c = last ? 14 : 13, q = S * (last ? 1 : 0.90); foil(m, { x: xx, z, c, S: q, t: 1.5, aoa: 2.2, mat: last ? MAT.tinta : MAT.aluminio, lip: 0.9, ends: true }); if (last) ends(m, q, plateOf(xx, z, c, 0.8, 2, 2.2), MAT.aluminio, { bolts: [[xx + 4, z + 0.2], [xx + 10.5, z - 0.6]] }); }
}
/** continua o teto para tras, por cima do vidro */
function roof(m, e, { len, h, gap = false }) {
  const z0 = e.z(e.x + 8), S = e.S * 0.93, x = e.x - len + 5; if (gap) { legs(m, S * 0.72, [e.x + 4, z0 - 0.4], [e.x + 1, z0 + h + 0.5], MAT.tinta, { w0: 8, w1: 6 }); foil(m, { x, z: z0 + h, c: len + 3, S, t: 2, aoa: 1.8, lip: 1, ends: false }); ends(m, S, [[x - 0.6, z0 + h + 2.8], [x + 2, z0 + h + 2.9], [x + len * 0.6, z0 + h + 1.5], [x + len + 3, z0 + h + 0.2], [x + len + 2.4, z0 + h - 1.4], [x + 6, z0 + h - 2.6], [x + 0.6, z0 + h - 1.4]], MAT.tinta, {}); return; }
  const g = span(12, (i) => { const y = S * (i * 2 - 1), q = Math.abs(y) / S; return span(7, (u) => { const X = x + q * q * 2 + u * (len + 2); return [X, y, (u > 0.72 ? e.z(Math.max(X, e.x + 3)) : z0) + 0.5 + h * Math.pow(1 - u, 1.6) - Math.pow(q, 5) * 2]; }); }); const id = m.skin(g, MAT.tinta, { tone: (u, v, a, b) => (b < 0.09 ? 1.2 : 1) }); m.skin(g.map((r) => r.map((p) => [p[0], p[1], p[2] - 1.7])), MAT.preto, { tone: () => 0.8 }); m.skin([g[12], g[12].map((p) => [p[0] + 0.8, p[1], p[2] - 2.2])], MAT.tinta, { id, tone: () => 0.86 }); foil(m, { x: x - 0.4, z: z0 + h + 0.4, c: 1, S: S * 0.2, t: 1, aoa: 0, lip: 0, mat: MAT.lanterna }); m.shade.length = 0;
}
/** a de 1970: duas barbatanas altas e finas, varridas para tras, e a lamina la em cima */
function tall(m, e) {
  const z0 = e.z(e.x + 9), H = 27, x = e.x - 4, S = e.S * 0.92, lead = (z) => x + 12 + 15.5 * Math.pow(1 - clamp((z - z0) / H, 0, 1), 1.9), back = (z) => x - 0.6 + 10 * Math.pow(1 - clamp((z - z0) / H, 0, 1), 1.25), inA = (a, z) => z > e.z(a) - 0.5 && z < z0 + H + 2.6 - (a - x) * 0.11 && a > back(z) && a < lead(z);
  const tone = (a, z) => (a > lead(z) - 1 ? 1.34 : a < back(z) + 0.9 ? 0.70 : z < e.z(a) + 1.1 ? 0.52 : !inA(a, z + 0.9) ? 1.34 : Math.abs(a - (back(z) * 0.45 + lead(z) * 0.55)) < 0.28 && z < z0 + H - 4 && z > z0 + 4 ? 0.80 : 0.90 + 0.16 * (a - back(z)) / (lead(z) - back(z)));
  for (const y of [-S, S]) m.plate(y, [x - 2, z0 - 3, x + 30, z0 + H + 4], inA, MAT.tinta, { tone: y > 0 ? tone : (a, z) => tone(a, z) * 0.55, lift: y > 0 ? 0.3 : 0 });
  foil(m, { x: x + 0.4, z: z0 + H - 0.4, c: 12.5, S, t: 2.4, aoa: 1.8, ends: false, lip: 0.9, lipMat: MAT.preto }); m.shade[m.shade.length - 1].c = 20;
}

/* ---------------- as de fabrica, por carroceria ---------------- */
export const OWN = {
  'nissan-skyline-r34': (m, e) => { rest(m, e, { h: 10.5, c: 13, s: 0.66, w0: 9, w1: 6, aoa: 2.6, t: 2.4, lo: 3.2 }); foil(m, { x: e.x, z: e.z(e.x + 8) + 6.4, c: 9, S: e.S * 0.64, t: 1, aoa: 1.2, lip: 0, mat: MAT.carbono, ends: false }); },
  'toyota-supra-mk4': (m, e) => hoop(m, e, { h: 13, c: 11, S: e.S * 0.94, x: e.x - 1, lean: 5, foot: 1.5, corner: 0.36, light: true }),
  'honda-nsx': (m, e) => hoop(m, e, { h: 6.5, c: 9, S: e.S * 0.98, x: e.x - 0.5, lean: 1, foot: 1.3, corner: 0.2, light: true }),
  'ford-mustang-2005': (m, e) => rest(m, e, { h: 6.4, c: 12, s: 0.62, w0: 7.5, w1: 6.5, lamp: false }),
  'mitsubishi-evo-8': (m, e) => { const f = e.x + 9, z = e.z(f) + 12, S = e.S * 0.94, x = e.x - 2; legs(m, S * 0.60, [f, e.z(f) - 0.4], [x + 8, z], MAT.tinta, { w0: 7, w1: 4 }); foil(m, { x, z, c: 14, S, t: 1.9, aoa: 3, mat: MAT.carbono, ends: false, lip: 1, lipMat: MAT.preto }); ends(m, S, plateOf(x, z, 14, 1.4, 3, 3), MAT.tinta, { bolts: [[x + 4, z + 1], [x + 10, z + 0.4]] }); },
  'mazda-rx7-fd': (m, e) => hoop(m, e, { h: 8, c: 10.5, S: e.S * 0.9, x: e.x - 1, lean: 3, foot: 1.35, corner: 0.28, light: true }),
  'vw-golf-mk3': (m, e) => roof(m, e, { len: 9, h: 1.2 }),
  'toyota-chaser-jzx100': (m, e) => rest(m, e, { h: 6.2, c: 12, s: 0.68, w0: 8, w1: 7, aoa: 1.5 }),
  'bmw-m3-e30': (m, e) => rest(m, e, { h: 6, c: 11, S: 0.94, s: 0.8, w0: 8, w1: 7.5, aoa: 1.2, t: 1.9, lamp: false }),
  'porsche-930': (m, e) => tray(m, e, { z: e.z(e.x + 12) + 3.6, c: 24, S: e.S * 0.80, x: e.x - 3 }),
  'porsche-992-gt3-rs': (m, e) => gt(m, e, { blade: MAT.carbono, h: 15, c: 15, swan: true, hi: 1.2, lo: 2.8, flap: true, x: e.x - 2, feet: MAT.aco }),
  'porsche-991-gt2-rs': (m, e) => gt(m, e, { blade: MAT.tinta, h: 13, c: 14, hi: 1.2, lo: 2.6, feet: MAT.preto, w0: 6 }),
  'porsche-carrera-gt': (m, e) => rest(m, e, { h: 7.5, c: 12, S: 0.84, s: 0.4, w0: 4.5, w1: 3.5, leg: MAT.aluminio, lamp: false, lo: 1.6 }),
  'porsche-918': (m, e) => rest(m, e, { h: 5.5, c: 10.5, S: 0.84, s: 0.5, w0: 4.5, w1: 3.5, leg: MAT.carbono, aoa: 1.6, lamp: false, lo: 1.4 }),
  'nissan-gtr-r35': (m, e) => { rest(m, e, { h: 9, c: 13, S: 0.93, s: 0.78, w0: 7.5, w1: 5.5, aoa: 2.4, t: 2.3, lo: 2.6 }); legs(m, e.S * 0.34, [e.x + 8, e.z(e.x + 8) - 0.5], [e.x + 4.6, e.z(e.x + 8) + 9.4], MAT.tinta, { w0: 7, w1: 5 }); }
};

/* as coladas na lataria ficam na largura toda dela; as que sobem sao achatadas */
const DEEP = { 0: 1, 1: 1, 2: 1, 4: 0.62, 5: 0.60, 6: 0.46, 13: 0.55, 15: 1, 16: 0.8, 17: 1, 18: 0.58, 14: 0.52, 'toyota-supra-mk4': 0.62, 'honda-nsx': 0.8, 'mazda-rx7-fd': 0.7, 'vw-golf-mk3': 1, 'porsche-930': 0.66 };

/** monta o modelo sobre um carro. spec: numero da lista ou id da carroceria, para a de fabrica */
export function buildWing(spec, e, full = false) { const f = typeof spec === 'number' ? MODELS[spec] : OWN[spec]; if (!f) return null; const m = new Model(), q = DEEP[spec] ?? 0.42; f(m, e); if (q < 1 && !full) m.shallow(q, e.S * (0.84 - q)); return { faces: m.faces, shade: m.shade, soft: m.soft, z: e.z, x: e.x }; }

/** a asa sozinha, para o cartao da garagem */
export const wingIcon = (i, look, light) => portrait(buildWing(i, { x: 0, S: 34, z: () => 0, fin: 34 }, true), look, light);
