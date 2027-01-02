/*
 * hood.js - o que vai no capo: tomada, cowl, ram air, grelhas, blower e
 * cornetas. Mesmas ferramentas dos aerofolios (solid.js).
 */
import { MAT, Model, span, within, box, portrait, clamp } from './solid.js';

const TAU = Math.PI * 2, pw = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

/* ---------------- pecas ---------------- */
/** tunel com a boca numa ponta. x: onde ele nasce da lataria; len: comprimento, com sinal: positivo abre para a
    frente, negativo para tras. w: meia largura; rake: quanto o teto passa do piso na boca; p: 2 redondo, 6 quadrado */
function scoop(m, e, { x, len, w, h, yc = 0, rake = 2, p = 4, grow = 0.62, mat = MAT.tinta, slit = 1.5, base = null, start = 0, mesh = true, lip = null }) {
  const d = Math.sign(len), L = Math.abs(len), at = (u, a, k = 1, back = 0) => { const H = start + (h - start) * Math.pow(Math.sin(Math.PI / 2 * Math.min(1, u * 1.02)), 1.25), c = pw(Math.cos(a), 2 / p), s = pw(Math.sin(a), 2 / p), W = w * (grow + (1 - grow) * Math.pow(u, 0.8)), X = x + d * (u * L + rake * s * Math.pow(u, 3) - back); return [X, yc + c * W * k, (base ?? e.z(X)) + H * s * k - 0.15]; };
  const arc = 12, shell = (u0, u1, n, M, o) => m.skin(span(n, (i) => { const u = u0 + (u1 - u0) * i; return span(arc, (q) => at(u, Math.PI * (1 - q))); }), M, o);
  const s = slit / L, id = shell(0.42, 1 - s * 2, 9, mat, { tone: (u, v, a) => 1 + 0.07 * a }); if (base === null) m.blend.add(shell(0, 0.42, 6, mat, { tone: () => 1 })); else shell(0, 0.42, 5, mat, { id, tone: () => 1 });   // a primeira parte nasce da lataria
   shell(1 - s * 2, 1 - s, 2, MAT.preto, { tone: () => 0.5, id }); shell(1 - s, 1, 2, lip || mat, { tone: () => 1.26, id: ++m.id });   // um fio de sombra antes da boca: e o que diz que ela e oca
  m.skin(span(4, (i) => span(arc, (q) => { const a = at(1, Math.PI * (1 - q), 0.94, slit * 0.6), f = at(1, 0, 0, slit * 0.6); return [a[0], a[1], f[2] + (a[2] - f[2]) * i]; })), MAT.preto, { tone: mesh ? (u, v, a, b) => ((Math.floor(a * 7) + Math.floor(b * 14)) % 2 ? 0.95 : 0.45) : () => 0.5 });
  return id;
}
/** bloco reto: frente, tampo e topo. Nada do que fica abaixo da lataria aparece */
function block(m, e, [x0, x1], [y0, y1], [z0, z1], mat, { side = null, top = null, id = ++m.id } = {}) {
  m.plate(y1, [x0, z0, x1, z1], (x, z) => z > e.z(x) - 0.2, mat, { id, tone: side }); m.skin([[[x0, y0, z1], [x1, y0, z1]], [[x0, y1, z1], [x1, y1, z1]]], mat, { id, tone: top }); m.skin([[[x1, y0, z0], [x1, y0, z1]], [[x1, y1, z0], [x1, y1, z1]]], mat, { id, tone: () => 0.9 }); return id;
}
/** peca torneada, em pe. prof: [raio, altura], de baixo para cima */
function lathe(m, x, y, prof, mat, { tone = null, id = ++m.id } = {}) { return m.skin(span(18, (i) => prof.map(([r, z]) => [x + Math.cos(i * TAU) * r, y + Math.sin(i * TAU) * r, z])), mat, { id, tone }); }
const disc = (m, x, y, z, r, mat, tone) => m.skin(span(16, (i) => span(3, (q) => [x + Math.cos(i * TAU) * r * q, y + Math.sin(i * TAU) * r * q, z])), mat, { tone, lift: 0.4 });

/* ---------------- a lista ----------------
   e: { x: meio do capo, z(x): altura da lataria, k: escala, glass: cai sobre o vidro } */
export const HOOD = {
  tomada: (m, e) => scoop(m, e, { x: e.x - 16, len: 30, w: 11.5, h: 8, rake: 3.4, p: 4.4, grow: 0.62 }),
  cowl: (m, e) => scoop(m, e, { x: e.x + 20, len: -40, w: 14, h: 7.2, rake: 2.2, p: 5.5, grow: 0.50, mesh: false }),
  ram: (m, e) => {   // duas narinas compridas, com um vale no meio
    for (const s of [-1, 1]) scoop(m, e, { x: e.x - 17, len: 33, w: 6.6, h: 6.6, yc: s * 10.4, rake: 3, p: 3.6, grow: 0.66 });
  },
  grelhas: (m, e) => {   // duas fileiras de aletas: cada uma e um degrau com a fresta escura atras
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = e.x - 15 + i * 5.6, y = (a) => s * (4 + 12.5 * a), up = (a) => 2.1 * Math.pow(Math.sin(Math.PI * clamp(a * 0.92 + 0.04, 0, 1)), 0.4), g = span(8, (a) => span(4, (q) => { const X = x + q * 4.2 + a * 1.2; return [X, y(a), e.z(X) + 0.08 + Math.pow(1 - q, 1.4) * up(a)]; }));
      m.blend.add(m.skin(g, e.glass ? MAT.preto : MAT.tinta, { tone: (u, v, a, b) => (b < 0.14 ? (e.glass ? 2.2 : 1.36) : 1.04 - 0.06 * b) }));   // em cima do vigia e persiana preta
      m.blend.add(m.skin(g.map((r) => [r[0], [r[0][0] - 1.7, r[0][1], e.z(r[0][0] - 1.7) + 0.06]]), MAT.preto, { tone: (u, v, a, b) => 0.42 + 0.3 * b }));
    }
  },
  blower: (m, e) => {
    const b = e.z(e.x), B = MAT.aluminio; const rib = (p, d = 0.6) => (x) => (((x / p) % 1 + 1) % 1 < 0.38 ? d : 1.12);
    block(m, e, [e.x - 14, e.x + 13], [-9, 9], [b - 5, b + 4.4], MAT.aco, { side: (x, z) => (z > b + 3.5 ? 1.35 : Math.abs(((x - e.x) % 6 + 6) % 6 - 3) < 0.5 && z > b + 1.4 && z < b + 2.6 ? 1.9 : 0.95) });                               // coletor
    block(m, e, [e.x - 12.5, e.x + 11], [-7.6, 7.6], [b + 4.4, b + 13], B, { side: (x, z) => rib(2.5, 0.52)(x) * (z > b + 12.2 ? 1.25 : z < b + 5.2 ? 0.7 : 1), top: (u) => rib(2.5, 0.6)(u) });                                                // o compressor, aletado
    block(m, e, [e.x + 11, e.x + 13.4], [-6.4, 6.4], [b + 4, b + 13.2], MAT.aco, { side: (x, z) => (Math.abs(z - b - 5.6) < 0.5 || Math.abs(z - b - 11.6) < 0.5 ? 1.9 : 1.05) });
    block(m, e, [e.x + 14, e.x + 18.4], [-4.2, 4.2], [b - 5, b + 12.4], MAT.borracha, { side: (x, z) => (((z / 1.5) % 1 + 1) % 1 < 0.4 ? 0.6 : 1.55) });                                                                                         // correia
    block(m, e, [e.x + 13.6, e.x + 18.8], [-4.6, 4.6], [b + 12.2, b + 13.6], MAT.cromo, {});
    block(m, e, [e.x - 9, e.x + 8], [-6.4, 6.4], [b + 13, b + 14.6], MAT.preto, { side: () => 1.2 });
    scoop(m, { z: () => b + 14.6 }, { x: e.x - 10, len: 19, w: 8.2, h: 10.6, start: 5.2, rake: 3.4, p: 3.4, grow: 0.84, mat: MAT.cromo, slit: 1.6, mesh: false });                                                              // a tomada em cima
    for (const y of [-4.6, 0, 4.6]) m.skin([[[e.x + 9.6, y - 1.9, b + 16], [e.x + 10.6, y - 1.9, b + 23]], [[e.x + 9.6, y + 1.9, b + 16], [e.x + 10.6, y + 1.9, b + 23]]], MAT.lanterna, { lift: 9, tone: () => 1.1 }); m.shade.push({ x: e.x - 15, c: 30, S: 11, h: 1, flat: true });
  },
  cornetas: (m, e) => {
    const b = e.z(e.x); block(m, e, [e.x - 15, e.x + 15], [-9.5, 9.5], [b - 5, b + 2.6], MAT.aco, { side: (x, z) => (z > b + 1.7 ? 1.4 : 0.95) });
    for (const y of [-5.2, 5.2]) { block(m, e, [e.x - 14, e.x + 14], [y - 2.6, y + 2.6], [b + 2, b + 4.4], MAT.aluminio, { side: (x, z) => (Math.abs(z - b - 3.2) < 0.45 && Math.abs(((x - e.x) % 7 + 7) % 7 - 3.5) < 0.5 ? 0.45 : 1) }); for (let i = 0; i < 4; i++) { const x = e.x - 10.5 + i * 7, z = b + 4.4; lathe(m, x, y, [[1.7, z], [1.7, z + 1], [1.35, z + 1.4], [1.4, z + 6.6], [1.7, z + 8.6], [2.5, z + 10], [3.25, z + 10.7]], MAT.cromo, { tone: (u, v, a, k) => (k < 0.16 ? 0.72 : 1) }); disc(m, x, y, z + 10.55, 2.75, MAT.preto, (u, v, a, q) => (q > 0.86 ? 2.4 : 0.35 + q * 0.5)); } }
    m.shade.push({ x: e.x - 16, c: 32, S: 11, h: 1, flat: true });
  }
};

/** monta a peca no capo. Sai menor em carro pequeno */
export function buildHood(id, e) {
  const f = HOOD[id]; if (!f) return null; const m = new Model(), k = e.k || 1; f(m, { x: 0, z: (x) => e.z(e.x + x * k) / k, k, glass: e.glass }); for (const q of m.faces) { q.p = q.p.map(([x, y, z]) => [e.x + x * k, y * k, z * k]); }
  return { faces: m.faces, blend: m.blend, shade: m.shade.map((s) => ({ ...s, x: e.x + s.x * k, c: s.c * k, S: s.S * k, y: (s.y || 0) * k })), z: e.z, x: -1e9 };
}
export const hoodIcon = (id, look, light) => portrait(buildHood(id, { x: 0, z: () => 0 }), look, light, 0, 0.58, 0.5);
