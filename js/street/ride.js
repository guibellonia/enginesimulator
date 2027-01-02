/*
 * ride.js - um carro pronto para andar: guarda os quadros de cada angulo, as
 * rodas e desenha tudo na ordem certa. Tambem mora aqui a suspensao, que so
 * existe nesta vista: a carroceria sobe e desce e as rodas ficam no chao.
 */
import { buildStack, renderStack, PITCH } from './stack.js';
import { dress, hex } from './paint.js';
import { compose, stockRim, face } from './kits.js';
import { wheelSet } from './wheel.js';
import { renderSolid } from './solid.js';
import { CAR_OF } from './data.js';

export const TURN = 4, STEP = 0.024;   // quadros de cada lado, e o angulo entre eles
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const paintCv = (d, w, h) => { const c = canvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c; };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/* ---------------- arquivos ---------------- */
export const ART = new URL('../../art/', import.meta.url).href;
const read = async (url) => { const i = new Image(); i.src = ART + url; await i.decode(); const c = canvas(i.width, i.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data, c }; };
export class Shop {
  constructor() { this.cars = {}; this.wait = {}; }
  async open() {
    if (this.parts) return; const json = (f) => fetch(`${ART}${f}.json`).then((r) => r.json()); const [cars, boxes, scenes] = await Promise.all(['cars', 'parts', 'scenes'].map(json)); this.index = cars; this.scenes = scenes; const [where, rims] = await Promise.all([json('aros'), read('aros.png')]); this.aro = (id) => { const [x, y, n, r] = where[id], d = new Uint8ClampedArray(n * n * 4); for (let j = 0; j < n; j++) d.set(rims.d.subarray(((y + j) * rims.w + x) * 4, ((y + j) * rims.w + x + n) * 4), j * n * 4); return { w: n, h: n, d, r }; };
    const parts = {}; await Promise.all(Object.entries(boxes).map(async ([k, list]) => { const a = await read(`parts/${k}.png`); parts[k] = list.map(([x, y, w, h]) => { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) d.set(a.d.subarray(((y + j) * a.w + x) * 4, ((y + j) * a.w + x + w) * 4), j * w * 4); return { w, h, d }; }); }));
    face(parts); this.parts = parts;
  }
  async body(id) {
    if (this.cars[id]) return this.cars[id];
    this.wait[id] = this.wait[id] || read(`cars/${id}.png`).then((im) => { const rs = this.index[id].wheels.map((w) => w[1]), cap = Math.min(...rs) * 1.07; this.cars[id] = { ...im, aro: this.aro(id), wheels: this.index[id].wheels.map(([x, r]) => [x, Math.min(r, cap)]) }; return this.cars[id]; }); return this.wait[id];
  }
}

const GLOWS = new Map();
export const DAY = { tint: [1, 1, 1], ink: [20, 14, 26] };

export class Ride {
  constructor(shop, engine) { this.shop = shop; this.engine = engine; this.id = (CAR_OF[engine] || CAR_OF['generic-i4'])[0]; this.light = DAY; this.key = ''; }
  async load() { this.src = await this.shop.body(this.id); return this; }

  /** aparencia, ponteira e luz. So refaz o que mudou */
  wear(look, tip, light = this.light) {
    const shape = JSON.stringify([look.wing, look.flare, look.lip, look.skirt, look.diff, look.hood, tip, look.vinyl, look.vinylColor, look.vinylY, look.vinylSize, look.stripe, look.stripeColor, look.bed, look.rack]);
    const skin = JSON.stringify([look.paint, look.finish, look.second, look.glass, light.id || 0]), rim = JSON.stringify([look.rim, look.rimColor, look.size, look.tire, look.caliper, look.camber, light.id || 0]);
    this.look = look; this.light = light;
    if (shape !== this.shape) { this.shape = shape; this.kit = compose(this.src, this.id, look, this.shop.parts, tip); this.stack = buildStack(this.kit.art, this.kit.car); this.raw = {}; this.cv = {}; }
    if (skin !== this.skin) { this.skin = skin; this.cv = {}; }
    if (rim !== this.rimKey) {
      this.rimKey = rim; const own = look.rim === null, im = own ? (this.own = this.own || stockRim(this.src)) : this.shop.parts.rodas[look.rim];
      this.sets = this.kit.car.wheels.map(([, r]) => r * look.size).map((r, i, all) => (i && Math.abs(r - all[0]) < 0.3 ? null : wheelSet({ rim: im, stock: own, color: look.rimColor, r, ratio: look.tire, caliper: look.caliper, light, camber: look.camber }))); if (!this.sets[1]) this.sets[1] = this.sets[0];
    }
    return this;
  }
  frame(k) {
    const f = this.cv[k]; if (f) return f; const raw = this.raw[k] = this.raw[k] || renderStack(this.stack, k * STEP), { front, back } = dress(raw, this.look, this.light);
    const solid = (m) => { if (!m) return null; const w = renderSolid(m, { cx: this.stack.L / 2, ox: raw.ox, oy: raw.oy }, k * STEP, this.look, this.light); return { x: w.x, y: w.y, w: w.w, h: w.h, cv: paintCv(w.front, w.W, w.H), shade: paintCv(w.shade, w.W, w.H) }; };
    return (this.cv[k] = { ...raw, d: null, front: paintCv(front, raw.w, raw.h), back: back && paintCv(back, raw.w, raw.h), solids: [solid(this.kit.hood), solid(this.kit.wing)].filter(Boolean) });
  }
  /** prepara um quadro que falta; devolve false quando nao falta nenhum */
  warm() { for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (!this.cv[k]) { this.frame(k); return true; } return false; }

  /** quanto a carroceria pode descer sem raspar */
  get floor() { return -Math.max(1, this.kit.clear - 1); }

  /** o que fica no chao: sombra, neon e o facho dos farois. Na rua vai antes de todos os carros, para a
      luz de um nao passar por cima da lataria do outro */
  ground(g, s) {
    const L = this.look, f = this.frame(Math.max(-TURN, Math.min(TURN, Math.round(-s.turn * TURN)))), { car, lamps } = this.kit, half = car.wide / 2 * PITCH, len = car.len / 2, hy = half + 3; g.fillStyle = s.shade || 'rgb(12 8 18 / .5)';
    for (let j = -Math.round(hy); j <= hy + 1; j++) { const e = Math.sqrt(Math.max(0, 1 - j * j / (hy * hy + 8))) * (len - 1) | 0; g.fillRect(Math.round(s.x - e - 3), Math.round(s.y + j), e * 2 + 3, 1); }
    if (L.neon) this.glow(g, s, hex(L.neon), len, hy);
    if (s.siren) { const on = s.siren % 6 < 3; this.glow(g, { x: s.x + (on ? -len * 0.35 : len * 0.35), y: s.y }, on ? [s.night ? 190 : 70, 20, 30] : [20, 50, s.night ? 220 : 90], len * 0.75, hy + 5); }   // giroflex no asfalto
    if (s.night) this.beam(g, f.put(lamps.head.x, half / PITCH, lamps.head.z).x + Math.round(s.x - f.ox) + 4, s.y);
  }

  /**
   * s: { x, y } onde o meio do carro toca o chao; turn -1..1; pitch em pixels (traseira desce);
   * bounce; angle e omega das rodas; brake 0..1; night; neon;
   * laid: o chao (sombra e luzes) ja foi desenhado
   */
  draw(g, s) {
    const L = this.look, f = this.frame(Math.max(-TURN, Math.min(TURN, Math.round(-s.turn * TURN)))), { car } = this.kit, half = car.wide / 2 * PITCH, x0 = Math.round(s.x - f.ox), y0 = Math.round(s.y - f.oy);
    const lift = Math.max(this.floor, L.ride), rear = Math.max(this.floor, lift + L.rake) + (s.bounce || 0) - (s.pitch || 0), front = Math.max(this.floor, lift - L.rake * 0.4) + (s.bounce || 0) + (s.pitch || 0);

    if (!s.laid) this.ground(g, s);

    /* rodas do lado de la, escuras, so aparecem por baixo */
    const wheels = car.wheels.map(([x, r], i) => { const set = this.sets[i], R = set.r, out = L.track + 2 + car.poke, near = f.put(x + 0.5 - f.co * 0, half / PITCH - 5 + out); return { set, R, x: near.x + x0, y: near.y + y0 - R, back: f.put(x, -(half / PITCH) + 9) }; });
    const turn = (i) => (s.push && (s.push.axle === 'integral' || (s.push.axle === 'dianteira') === (i === 1)) ? s.push : s);   // so a roda que empurra patina
    g.globalAlpha = 1; for (const [i, w] of wheels.entries()) { const c = w.set.frame(turn(i).angle, turn(i).omega); g.filter = 'none'; g.drawImage(c, Math.round(w.back.x + x0 - w.R), Math.round(w.back.y + y0 - 2 * w.R), w.set.D, w.set.D); g.globalAlpha = 0.72; g.fillStyle = '#0c0a12'; g.beginPath(); g.arc(w.back.x + x0, w.back.y + y0 - w.R, w.R, 0, 7); g.fill(); g.globalAlpha = 1; }

    /* caixa de roda, roda, e a carroceria por cima, em fatias: cada fatia desce o tanto da suspensao dela */
    const n = 14, sw = Math.ceil(f.w / n), off = (i) => -Math.round(rear + (front - rear) * (i + 0.5) / n), slices = (c) => { for (let i = 0; i < n; i++) { const a = i * sw, w = Math.min(sw, f.w - a); if (w > 0) g.drawImage(c, a, 0, w, f.h, x0 + a, y0 + off(i), w, f.h); } };
    if (f.back) slices(f.back);
    for (const [i, w] of wheels.entries()) { const D = w.set.D; g.drawImage(w.set.frame(turn(i).angle, turn(i).omega), Math.round(w.x - D / 2), Math.round(w.y - D / 2), D, D); }
    slices(f.front);
    for (const w of f.solids) { const y = y0 + w.y + off(Math.max(0, Math.min(n - 1, (w.x + w.w / 2) / sw | 0))); g.drawImage(w.shade, x0 + w.x, y, w.w, w.h); g.drawImage(w.cv, x0 + w.x, y, w.w, w.h); }

    if (this.kit.bar) this.bar(g, s, (y) => { const q = this.kit.bar, o = f.put(q.x, y, q.z); return [Math.round(o.x + x0), Math.round(o.y + y0 + off(n / 2 | 0))]; });

    /* luzes */
    const { lamps, pipe } = this.kit, at = (q, y = half / PITCH) => { const o = f.put(q.x, y, q.z), i = Math.max(0, Math.min(n - 1, o.x / sw | 0)); return { x: o.x + x0, y: o.y + y0 + off(i) }; };
    if (s.brake > 0.05 || s.night) this.flare(g, at(lamps.tail), s.brake > 0.05 ? 17 : 9, s.brake > 0.05 ? '#ff3a2a' : '#a01420', '#5a0c18');
    if (s.night || s.flash) { const h = at(lamps.head); this.flare(g, h, s.flash ? 22 : 12, '#fff3cf', '#6a5a3a'); }
    if (s.blink) for (const q of [lamps.tail, lamps.head]) this.flare(g, at(q), 7, '#ffb52e', '#8a4a08');   // seta
    this.pipeAt = at(pipe, pipe.part === 'rear' ? half / PITCH * 0.53 : half / PITCH);
    return { w: f.w, rear, front };
  }

  /* brilho em pontilhado: nada de degrade liso num desenho de pixels. Cada um e feito uma vez e reaproveitado */
  light_(g, key, x, y, w, h, f) { let c = GLOWS.get(key); if (!c) { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = f(i - w / 2 + 0.5, j - h / 2 + 0.5, BAY[(j & 3) * 4 + (i & 3)], i); if (q) { const k = (j * w + i) * 4; d[k] = q[0]; d[k + 1] = q[1]; d[k + 2] = q[2]; d[k + 3] = 255; } } c = paintCv(d, w, h); GLOWS.set(key, c); } g.globalCompositeOperation = 'lighter'; g.drawImage(c, Math.round(x - w / 2), Math.round(y - h / 2)); g.globalCompositeOperation = 'source-over'; }
  flare(g, p, r, hot, warm) { const H = hex(hot), W = hex(warm); this.light_(g, `f${r}${hot}`, p.x, p.y, r * 2 + 1, r * 2 + 1, (i, j, b) => { const v = 1 - Math.hypot(i, j) / r; return v > b + 0.08 ? (v > 0.72 ? H : W) : null; }); }
  glow(g, s, c, len, hy) { const b = Math.round(hy + 9), a = Math.round(len + 12), C = c.map((v) => v * 0.62); this.light_(g, `n${c}${a}${b}`, s.x, s.y + 2, a * 2 + 1, b * 2 + 1, (i, j, t) => (1 - Math.pow(Math.abs(i) / a, 4) - Math.pow(Math.abs(j) / b, 2) > t ? C : null)); }
  /** a barra atravessa o teto: vermelho do lado de la, azul do de ca, e cada metade pisca em dois tempos */
  bar(g, s, at) {
    const R = Math.round(this.kit.car.wide * 0.34), p = s.siren ? s.siren % 6 : -1, red = p === 0 || p === 2, blue = p === 3 || p === 5, [nx, ny] = at(R), [fx, fy] = at(-R); let last = null;
    for (let y = -R; y <= R; y++) { const [x, yy] = at(y); if (yy === last) continue; last = yy; g.fillStyle = '#15161b'; g.fillRect(x - 7, yy - 2, 14, 3); const mid = Math.abs(y) < 4; g.fillStyle = mid ? '#c9ced6' : y < 0 ? (red ? '#ff6a5a' : '#8f1a20') : blue ? '#6aa8ff' : '#1a3a9a'; g.fillRect(x - 6, yy - 5, 12, 3); }
    g.fillStyle = blue ? '#e6f0ff' : '#2f5bd0'; g.fillRect(nx - 6, ny - 5, 12, 1); g.fillStyle = '#15161b'; g.fillRect(nx - 7, ny - 5, 1, 4); g.fillRect(nx + 6, ny - 5, 1, 4); if (red) this.flare(g, { x: fx, y: fy - 4 }, s.night ? 26 : 15, '#ff8a7a', s.night ? '#a01420' : '#5a1018'); if (blue) this.flare(g, { x: nx, y: ny - 4 }, s.night ? 28 : 16, '#a8c8ff', s.night ? '#1a3ab0' : '#12205a');
  }
  /** os dois farois na pista: cada um com o seu facho, que se abrem e se juntam la na frente */
  beam(g, x0, ground) {
    const half = this.kit.car.wide / 2 * PITCH, n = 190, h = 54, C = [[96, 84, 56], [62, 54, 38]];
    this.light_(g, `b${half | 0}`, x0 + n / 2, ground + 1, n, h, (_, j, t, i) => { const u = i / n, w = 2.6 + i * 0.062, off = half * (0.62 - u * 0.10), fade = Math.pow(1 - u, 0.9) * Math.min(1, i / 7), one = (c) => Math.exp(-Math.pow((j - c) / w, 2)), v = Math.max(one(-off), one(off)) * fade; return v * 1.08 > t + 0.04 ? (v > 0.55 ? C[0] : C[1]) : null; });
  }
}
