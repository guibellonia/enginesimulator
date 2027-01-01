/*
 * scene.js - os lugares: ceu, fundo em camadas, beira de estrada e a rodovia.
 *
 * Tudo que se repete e uma tira que anda numa fracao da velocidade do carro:
 * quanto mais longe, mais devagar. O que fica entre o fundo e o asfalto e
 * sorteado pela posicao, entao o mesmo quilometro e sempre igual.
 */
import { ART } from './ride.js';
import { hex } from './paint.js';
import { write, width } from './type.js';

export const LANE = 31, LANES = 4, ROAD = LANE * LANES, VERGE = 8, M = 48, PAVE = 17;   // PAVE: acostamento asfaltado do lado de ca, para o carro da ultima faixa nao pisar fora
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a, b, t) => a + (b - a) * t, BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16), dith = (x, y) => BAY[(y & 3) * 4 + (x & 3)];
const noise = (x, s) => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return mix(rnd(i + s), rnd(i + 1 + s), t); };
const ring = (x, w, s, k) => { const a = x / w * Math.PI * 2; return noise(Math.cos(a) * k + 50, s) * 0.5 + noise(Math.sin(a) * k + 90, s + 7) * 0.5; };   // ruido que emenda no fim da tira
const px = (w, h, f) => { const c = canvas(w, h), g = c.getContext('2d'), m = g.createImageData(w, h), d = m.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = f(x, y); if (!q) continue; const i = (y * w + x) * 4; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } g.putImageData(m, 0, 0); return c; };
const pal = (...c) => c.map(hex), pick = (p, t, x, y) => p[Math.max(0, Math.min(p.length - 1, Math.floor(t * p.length + dith(x, y) - 0.5)))];

/* ---------------- ceus ---------------- */
const SKY_W = 1400, SKY_H = 440;
function streaks(x, y, rows) { for (const [cy, thick, s, hot, mid, cold] of rows) { const k = thick * (ring(x, SKY_W, s, 5) * 2.2 - 1.15) + (rnd((x / 5 | 0) * 3.1 + (y >> 1) * 7.7 + s) - 0.5) * 3, e = cy + (ring(x, SKY_W, s + 30, 3) - 0.5) * 34; if (k > 1 && y > e - k * 0.55 && y < e + k) return y > e + k * 0.45 ? hot : y > e + k * 0.05 ? mid : cold; } return null; }
function puffs(x, y, rows, p) {   // cumulos: bolas empilhadas sobre uma base reta
  for (const [base, size, s, n] of rows) for (let k = 0; k < n; k++) {
    const cx = (k + rnd(s + k) * 0.7) * SKY_W / n, big = size * (0.5 + rnd(s + k * 3)); let dx = ((x - cx + SKY_W * 1.5) % SKY_W) - SKY_W / 2; if (Math.abs(dx) > big * 2.1 || y > base || y < base - big * 1.5) continue;
    let best = 0, lit = 0; for (let j = 0; j < 9; j++) { const r = big * (0.34 + rnd(s + k * 7 + j) * 0.36) * (1 - Math.abs(j - 4) * 0.09), bx = (j - 4) * big * 0.40 + (rnd(s + k * 11 + j) - 0.5) * big * 0.3, by = base - r * 0.5 - rnd(s + k * 5 + j * 2) * big * 0.62 * (1 - Math.abs(j - 4) / 4.4), q = Math.hypot(dx - bx, (y - by) * 1.1), rim = r + (ring(x + y * 3, SKY_W, s + j, 90) - 0.5) * 5; if (q < rim && (rim - q) / rim > best) { best = (rim - q) / rim; lit = ((by - y) / r * 0.62 - (dx - bx) / r * 0.34) * 0.5 + 0.62; } }
    if (best > 0) return pick(p, lit * 0.42 + 0.58 * (0.22 + (base - y) / (big * 1.25) * 0.95), x, y);
  }
  return null;
}
const SKIES = {
  deserto: (x, y) => { const P = pal('#33265a', '#4b2f66', '#70396e', '#9a4770', '#c65b6b', '#e77a60', '#f59c64', '#fbbe7a', '#fdd798'), dx = x - 930, dy = y - 262, r = Math.hypot(dx, dy); if (r < 27) return hex('#fff2c4'); if (r < 30 + dith(x, y) * 8) return hex('#ffe2a0'); const c = streaks(x, y, [[96, 15, 1, ...pal('#ffd08a', '#f0866a', '#8d4674')], [162, 12, 5, ...pal('#ffd794', '#f08f68', '#a04c72')], [216, 8, 9, ...pal('#ffe2a6', '#f5a46e', '#c05f6c')], [250, 5, 3, ...pal('#ffe9b8', '#f8b87c', '#d97a66')]]); if (c) return c; if (y < 120 && rnd(x * 13.7 + y * 91.3) > 0.9985) return hex('#ffe9d0'); return pick(P, Math.pow(y / 330, 1.25), x, y); },
  toquio: (x, y) => { const P = pal('#0b0d22', '#10122c', '#171737', '#221c44', '#33224e', '#4a2a55', '#643451', '#80414a'), dx = x - 380, dy = y - 92, r = Math.hypot(dx, dy); if (r < 17) { const cr = Math.hypot(dx - 5, dy + 4) < 5 || Math.hypot(dx + 6, dy - 5) < 3; return hex(cr ? '#cfd3e6' : '#eef0fa'); } if (r < 20 + dith(x, y) * 12) return hex('#3a3d66'); const c = streaks(x, y, [[140, 22, 2, ...pal('#4a2f58', '#35264e', '#1c1a3a')], [206, 18, 6, ...pal('#6a3d58', '#4a2e54', '#2a2146')], [262, 12, 11, ...pal('#8a4c52', '#613954', '#3a2850')]]); if (c) return c; if (y < 190 && rnd(x * 17.3 + y * 71.9) > 0.9991) return hex('#c9d2ff'); return pick(P, Math.pow(y / 350, 1.5), x, y); },
  rio: (x, y) => { const P = pal('#1f6fc4', '#2b7fd0', '#3a90da', '#4fa2e2', '#6bb5e8', '#8ac8ec', '#a9d9ee', '#c8e8ee'), c = puffs(x, y, [[300, 30, 41, 9], [236, 46, 17, 6], [150, 62, 5, 4]], pal('#8fa6cf', '#b0c0de', '#d3ddec', '#eef3f8', '#fffdf6')); return c || pick(P, Math.pow(y / 350, 0.9), x, y); }
};

/* ---------------- lugares ----------------
   longe e meio: quanto a tira afunda no horizonte e quanto ela anda.
   zones: trechos de estrada, cada um com o que cresce nele.
   bands: fileiras de coisas, da mais funda para a mais perto: [nome, andar, distancia entre elas, altura do pe contada do asfalto, sorte] */
const P = {
  deserto: {
    name: 'Arizona', sky: '#33265a', light: { id: 'deserto', tint: [1.05, 0.95, 0.90], ink: [34, 16, 38] }, shade: 'rgb(38 14 34 / .55)', gh: 52, far: [34, 0.012], mid: [-6, 0.075, 0],
    ground: pal('#8a4a38', '#a4583d', '#bd6a44', '#cf7f4f', '#dd955d', '#e8ab6e'), verge: pal('#7a4a3a', '#8f5a44', '#a46b50', '#b87f60'), asphalt: pal('#332a38', '#3c3240', '#463a48', '#514452', '#5d4f5c'), line: '#efdfc8', edge: '#e9ab3a', rail: pal('#5a4a50', '#85706f', '#b89d92', '#e8ccae'), post: ['#4a2f2c', '#7a5040'],
    zones: [
      { predios: [], coisas: ['cacto1', 'cacto2', 'josue1', 'cacto3', 'pedra1', 'seca1', 'josue2', 'pedra2', 'cacto4'], baixo: ['agave1', 'arbusto1', 'pedrinhas1', 'bola1', 'capim1', 'figueira1', 'ocotillo1', 'cranio', 'figueira2', 'arbusto2', 'barril1', 'ocotillo2'], placas: ['placa', 'losango', 'escudo'] },
      { predios: ['lanchonete', 'posto1', 'hotel', 'saloon', 'oficina', 'adobe', 'posto2', 'oficina2'], coisas: ['motel', 'caixadagua', 'bomba', 'picape', 'motel', 'cacto2'], baixo: ['tambor', 'caixacorreio', 'capim2', 'barril2', 'arbusto1'], placas: ['outdoor', 'escudo', 'placa'] },
      { predios: [], coisas: ['outdoor', 'porteira', 'cacto3', 'picape', 'josue2', 'pedra2', 'seca2', 'caixadagua'], baixo: ['cerca', 'cerca', 'capim1', 'agave2', 'pedrinhas2', 'bola2'], placas: ['placa', 'losango'] }],
    bands: [['predios', 0.52, 300, 24, 0.9], ['coisas', 0.62, 190, 16, 0.85], ['baixo', 0.80, 88, 6, 0.75], ['placas', 0.90, 2300, 2, 1]], pole: ['poste', 620, '#3a2530'], fore: ['arbusto1', 'capim1', 'agave1', 'ocotillo1'],
    signs: [['PHOENIX', '112', 'TUCSON', '225'], ['FLAGSTAFF', '64', 'EL PASO', '538'], ['AMARILLO', '310', 'DALLAS', '672']], ads: ['COMA NO ZÉ', 'GASOLINA 24H', 'RACHA SÓ NA PISTA', 'ÚLTIMO POSTO'], tunnel: { every: 118000, len: 13000, wall: pal('#5a2f2a', '#70392e', '#8a4836', '#a25a42'), trim: '#c98a5c', lamp: '#ffd08a' }
  },
  toquio: {
    name: 'Tóquio', night: true, sky: '#0b0d22', light: { id: 'toquio', lamps: true, tint: [0.66, 0.68, 0.84], ink: [8, 7, 20] }, shade: 'rgb(4 4 14 / .62)', gh: 30, far: [34, 0.012], mid: [-4, 0.06, 0],
    ground: pal('#12141f', '#181b28', '#1f2230', '#282a38', '#343240', '#443a40'), verge: pal('#23242e', '#2b2c37', '#343541', '#3f404c'), asphalt: pal('#1b1c28', '#20212e', '#262735', '#2d2e3d', '#363746'), line: '#e6e9f2', edge: '#e6e9f2', wall: true, rail: pal('#3a3f4e', '#5a6172', '#8890a2', '#b9c2d2'), post: ['#20232e', '#3a3f4e'], wet: true,
    zones: [
      { predios: ['neon1', 'capsula1', 'neon2', 'capsula2', 'mercado2', 'fliperama1'], coisas: ['letreiro', 'caixadagua', 'letreiro'], baixo: [], placas: ['portico', 'placaazul'] },
      { predios: ['izakaya1', 'ramen1', 'fliperama2', 'mercado1', 'izakaya2', 'ramen2', 'neon1', 'fliperama1', 'mercado2'], coisas: ['letreiro', 'semaforo', 'maquina1', 'maquina2', 'moto', 'lanternas'], baixo: ['cone', 'telefone', 'seta', 'maquina2', 'moto'], placas: ['placaazul', 'portico'] },
      { predios: [], coisas: ['cerejeira1', 'torii', 'pinheiro', 'cerejeira2', 'bambu', 'carpas', 'cedro', 'cerejeira1'], baixo: ['lanterna', 'hortensia', 'moita', 'jizo', 'pedra'], placas: ['placaazul'] }],
    bands: [['predios', 0.50, 176, 12, 0.72], ['coisas', 0.66, 210, 8, 0.8], ['baixo', 0.82, 130, 3, 0.6], ['placas', 0.92, 2100, 0, 1]], pole: ['luz', 430, null], fore: ['cone', 'moita', 'hortensia'],
    signs: [['SHIBUYA', '3', 'GINZA', '7'], ['YOKOHAMA', '28', 'WANGAN', '11'], ['SHINJUKU', '5', 'UENO', '9']], ads: [], tunnel: { every: 84000, len: 17000, wall: pal('#3d2b1e', '#63452a', '#94683a', '#c28d52'), trim: '#e2b878', lamp: '#ffb45a' }
  },
  rio: {
    name: 'Rio de Janeiro', sky: '#1f6fc4', light: { id: 'rio', tint: [1.04, 1.02, 0.97], ink: [18, 20, 40] }, shade: 'rgb(16 22 44 / .5)', gh: 68, far: [-2, 0.012], mid: [-2, 0.055, 760],
    ground: pal('#1c7590', '#2489a0', '#2f9dae', '#45b2ba', '#6ac8c8', '#a8e4dc'), water: true, sand: pal('#c9a878', '#dcbf90', '#ead2a6', '#f4e3c0'), verge: pal('#8a8a8c', '#9c9c9e', '#aeaeae', '#c0bfbc'), asphalt: pal('#33363f', '#3b3e48', '#444751', '#4e515b', '#5a5d66'), line: '#f2f2ea', edge: '#f0b428', mosaic: true, rail: pal('#5f6670', '#8a929c', '#b7bfc6', '#e2e7ea'), post: ['#4a4f58', '#7a818a'],
    zones: [
      { predios: [], coisas: ['palmeira', 'coqueiro1', 'quiosque', 'coqueiro1', 'guardasol1', 'palmeira', 'guardasol2', 'quiosque2', 'pipa'], baixo: ['caramelo1', 'frade', 'orelhao', 'caramelo2', 'guardasol1'], placas: ['placa', 'relogio'] },
      { predios: ['padaria1', 'predio1', 'bar1', 'casa1', 'ruina1', 'modernista1', 'padaria2', 'bar2', 'predio2', 'casa2', 'ruina2', 'modernista2'], coisas: ['ipeamarelo', 'iperosa', 'pontoonibus', 'orelhao', 'mangueira', 'palmeira'], baixo: ['frade', 'caramelo1', 'pneus1', 'primavera', 'pneus2'], placas: ['placa', 'losango'] },
      { predios: [], coisas: ['mangueira', 'bananeira', 'embauba', 'ipeamarelo', 'palmeira', 'iperosa', 'bananeira'], baixo: ['costela', 'bromelia', 'primavera', 'pedra', 'costela'], placas: ['placa', 'pedagio'] }],
    bands: [['predios', 0.52, 250, 26, 0.85], ['coisas', 0.66, 180, 19, 0.85], ['baixo', 0.84, 190, 9, 0.7], ['placas', 0.92, 2200, 0, 1]], pole: ['luz', 560, null], fore: ['costela', 'primavera', 'bromelia'],
    signs: [['COPACABANA', '4', 'NITERÓI', '18'], ['LAGOA', '2', 'CENTRO', '9'], ['SÃO PAULO', '429', 'BARRA', '21']], ads: [], tunnel: { every: 98000, len: 15000, wall: pal('#4f5358', '#656a6e', '#7e8484', '#979c98'), trim: '#c8ccc4', lamp: '#eaf4ff' }
  }
};
export const PLACES = Object.entries(P).map(([id, p]) => ({ id, name: p.name }));
const ZONE = 42000;   // pixels de estrada em cada trecho

export class Scene {
  constructor(shop, id) { Object.assign(this, P[id]); this.id = id; this.shop = shop; }
  async load() {
    const im = async (f) => { const i = new Image(); i.src = `${ART}scenes/${this.id}-${f}.png`; await i.decode(); const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c; };
    [this.farCv, this.midCv, this.atlas] = await Promise.all([im('longe'), im('meio'), im('coisas')]); this.box = this.shop.scenes[this.id]; this.paint(); return this;
  }
  paint() {
    const id = this.id; this.skyCv = px(SKY_W, SKY_H, SKIES[id]);
    const G = this.gh, W = 1100, P = this.ground, S = this.sand, sandAt = G - 38;
    this.groundCv = px(W, G, (x, y) => {
      const k = y / G; if (S && y > sandAt + (ring(x, W, 4, 9) - 0.5) * 6) return y < sandAt + 3 + (ring(x, W, 4, 9) - 0.5) * 6 ? [236, 248, 244] : pick(S, 0.55 + (ring(x, W, y * 3, 40) - 0.5) * 0.5 + (rnd(x * 3.3 + y * 17) - 0.5) * 0.4, x, y);
      if (this.water) { const w = ring(x, W, (y >> 1) * 5, 26 - k * 14), s = rnd((x / (3 + k * 6) | 0) + y * 41); return pick(P, 0.18 + k * 0.30 + (w - 0.5) * 0.55 + (s > 0.975 ? 0.6 : 0), x, y); }
      const s = rnd((x / (1 + k * 2) | 0) * 1.37 + y * 53.1); return pick(P, 0.34 + k * 0.28 + (ring(x, W, y * 3.1, 34 - k * 20) - 0.5) * 0.6 + (s > 0.97 ? 0.35 : s < 0.05 ? -0.28 : 0), x, y);
    });
    const A = this.asphalt, V = this.verge, H = ROAD + PAVE + VERGE * 2, WA = 1200;
    this.roadCv = px(WA, H, (x, j) => {
      const y = j - VERGE; if (y < 0 || y >= ROAD + PAVE) { if (this.mosaic && y < 0) { const w = Math.sin(x / WA * Math.PI * 2 * 40) * 2.2 + j; return (w / 3.1 | 0) % 2 ? [226, 224, 216] : [44, 46, 54]; } return pick(V, 0.5 + (rnd(x * 1.9 + j * 77) - 0.5) * 0.9, x, j); }
      const inl = (y % LANE) / LANE, rut = Math.exp(-Math.pow((inl - 0.30) * 9, 2)) + Math.exp(-Math.pow((inl - 0.72) * 9, 2)), s = rnd(x * 1.91 + j * 77.7); let t = 0.50 + (ring(x, WA, (y / 3 | 0) * 7, 18) - 0.5) * 0.30 - rut * 0.20 + (s - 0.5) * 0.34;
      for (const [c, q] of [[40, 3], [92, 9]]) { const d = Math.abs(y - c - Math.sin(x / WA * Math.PI * 2 * 3 + q) * 15 - (ring(x, WA, q, 90) - 0.5) * 9); if (d < 0.6 && ring(x, WA, q + 2, 8) > 0.52) t = -0.2; }
      if (id === 'rio') { const b = Math.floor(x / 150), h = rnd(b * 7 + (y / LANE | 0)); if (h > 0.80 && inl > 0.16 && inl < 0.86 && x % 150 > 20 && x % 150 < 20 + h * 110) t -= 0.26; }   // remendos
      return pick(A, t, x, j);
    });
    /* calcada do lado de ca */
    this.nearCv = px(960, 70, (x, y) => {
      if (this.mosaic) { if (y < 3) return y < 1 ? [90, 92, 98] : [176, 174, 168]; const v = y * 1.9 + Math.sin(x / 960 * Math.PI * 2 * 12) * 13, k = ((v % 44) + 44) % 44, j = (x % 3 === 0 || y % 3 === 0) ? -16 : 0, n = (rnd((x / 3 | 0) * 7 + (y / 3 | 0) * 31) - 0.5) * 26; return k < 21 ? [214 + n + j, 210 + n + j, 198 + n + j] : [48 + n * 0.6 + j * 0.4, 50 + n * 0.6 + j * 0.4, 58 + n * 0.6 + j * 0.4]; }
      if (this.wall) { if (y < 4) return y < 1 ? [20, 21, 30] : [92, 95, 110]; if (y > 15 && y < 23) return (x % 6 < 3) === ((y >> 1) % 2 === 0) ? [172, 134, 44] : [122, 94, 34]; const s = x % 40 === 0 || y % 20 === 5; return pick(V, 0.5 - (s ? 0.5 : 0) + (rnd(x * 2.3 + y * 17) - 0.5) * 0.35, x, y); }
      const k = y / 70, s = rnd((x / (2 + k * 3) | 0) * 1.37 + (y / 2 | 0) * 53.1); return pick(P, 0.62 + (ring(x, 960, y * 2.3, 16) - 0.5) * 0.7 - k * 0.18 + (s > 0.97 ? 0.4 : s < 0.05 ? -0.4 : 0), x, y);
    });
    /* guarda-corpo: defensa de aco ou o muro de concreto da via expressa */
    const R = this.rail, T = this.post.map(hex); this.railCv = this.wall
      ? px(240, 46, (x, y) => { const seam = x % 60; if (y < 22) { if (seam < 2) return R[0]; if (y < 2) return R[2]; const v = (y * 2 + x) % 60; return y > 19 ? R[1] : v < 5 ? [70, 92, 122] : (x + y) % 2 ? [34, 46, 70] : null; } if (y < 25) return R[3]; if (seam < 1) return R[0]; return pick([R[0], R[1], R[2]], 0.52 - (y - 25) / 46 + (rnd(x * 2.1 + y * 31) - 0.5) * 0.28 + (noise(x / 7, 3) > 0.72 ? -0.2 : 0), x, y); })
      : px(120, 20, (x, y) => { const p = x % 60 < 4; if (y < 11) return R[[3, 2, 2, 1, 0, 1, 3, 2, 1, 0, 0][y]]; return p ? T[x % 60 < 2 ? 0 : 1] : null; });
    /* tunel: parede com azulejo, corrimao e fileira de luz, que emenda a cada 240 */
    const K = this.tunnel, L = hex(K.lamp), Tr = hex(K.trim); this.wallCv = px(240, 300, (x, y) => {
      const u = 300 - y; if (u < 12) return pick([K.wall[0]], 0, x, y); if (u < 15) return Tr; if (u > 26 && u < 30) return u === 29 ? Tr : K.wall[0]; const inLamp = Math.abs(x % 120 - 60) < 20 && u > 168 && u < 176; if (inLamp) return L;
      const d = Math.hypot((x % 120 - 60) / 92, (u - 168) / 112), glow = Math.max(0, 1 - d); let t = 0.10 + glow * 0.95 - Math.max(0, u - 190) / 140; if (u < 150) { if (x % 12 === 0 || u % 9 === 0) t -= 0.22; t += (rnd((x / 12 | 0) * 7 + (u / 9 | 0) * 13) - 0.5) * 0.20; } else if (u > 150 && u < 153) t -= 0.3; if (u > 200) t -= (x % 120 < 5 ? -0.1 : 0.1); return pick(K.wall, t, x, y); });
    this.signCv = this.signs.map(([a, b, c, e]) => [[a, b], [c, e]]);
  }

  /** quanto tunel ha no meio da tela: 0 fora, 1 dentro (para o som e a luz) */
  inTunnel(x) { const K = this.tunnel, k = Math.floor(x / K.every), a = k * K.every + K.every * 0.62; return k >= 0 && x > a && x < a + K.len ? 1 : 0; }

  draw(g, BW, BH, x, near) {
    const roadY = this.roadY = BH - ROAD - near, hz = roadY - this.gh, tile = (c, off, y, gap = 0) => { const w = c.width + gap; for (let X = -(((off % w) + w) % w); X < BW; X += w) g.drawImage(c, Math.round(X), Math.round(y)); };
    const rows = (c, sy, h, off, y) => { const w = c.width; for (let X = -(((off % w) + w) % w); X < BW; X += w) g.drawImage(c, 0, sy, w, h, Math.round(X), y, w, h); };
    const K = this.tunnel, spans = []; for (let k = Math.floor((x - K.every) / K.every); k * K.every < x + BW * 2; k++) { const a = k * K.every + K.every * 0.62; if (k >= 0) spans.push([a - x, a + K.len - x]); }
    const hid = spans.some(([a, b]) => a < -40 && b > BW + 40);   // tudo atras da parede: nem desenha
    if (!hid) {
      g.fillStyle = this.sky; g.fillRect(0, 0, BW, BH); tile(this.skyCv, x * 0.0025, hz + 26 - SKY_H + 80);
      tile(this.farCv, x * this.far[1], hz - this.farCv.height + 2 - this.far[0]); tile(this.midCv, x * this.mid[1], hz - this.midCv.height - this.mid[0], this.mid[2]);
      for (let j = 0; j < this.gh; j += 2) rows(this.groundCv, j, 2, x * mix(0.10, 0.84, Math.pow(j / this.gh, 1.25)), hz + j);
      for (const b of this.bands) this.band(g, BW, x, roadY, b);
    }
    /* asfalto: as linhas de ca andam um pouco mais que as de la */
    const far = (j) => mix(0.965, 1.035, j / (ROAD + PAVE + VERGE * 2)); for (let j = 0; j < this.roadCv.height; j += 4) rows(this.roadCv, j, 4, x * far(j), roadY - VERGE + j);
    if (!hid) tile(this.railCv, x * 0.955, roadY - VERGE - this.railCv.height + 3);
    for (const [a, b] of spans) if (b > -60 && a < BW + 60) this.mouth(g, BW, roadY, x, a, b);
    g.fillStyle = this.line; g.fillRect(0, roadY + 2, BW, 2); g.fillStyle = this.edge; g.fillRect(0, roadY + ROAD - 1, BW, 2); if (this.edge !== this.line) g.fillRect(0, roadY + ROAD + 2, BW, 1);
    g.fillStyle = this.line; for (let l = 1; l < LANES; l++) { const s = x * far(VERGE + l * LANE), p = 288; for (let X = -(s % p); X < BW; X += p) g.fillRect(Math.round(X), roadY + l * LANE - 1, 104, 2); }
    if (this.wet && !hid) this.gleam(g, BW, x, roadY);
  }

  zone(w) { return this.zones[((Math.floor(w / ZONE) % this.zones.length) + this.zones.length) % this.zones.length]; }
  band(g, BW, x, roadY, [name, speed, gap, rise, luck]) {
    const o = x * speed, seed = name.length * 31 + gap; for (let k = Math.floor((o - 420) / gap); k * gap < o + BW + 60; k++) {
      const r = rnd(seed + k * 1.7); if (r > luck) continue; const w = k * gap / speed, list = this.zone(w)[name]; if (!list.length) continue; const n = list[Math.floor(rnd(seed * 3 + k * 5.3) * list.length) % list.length], b = this.box[n]; if (!b) continue;
      const X = Math.round(k * gap + rnd(seed + k * 9.1) * Math.max(0, gap - b[2]) * 0.7 - o); if (X > BW || X + b[2] < 0) continue; const Y = roadY - VERGE - rise - b[3] + (n.startsWith('pipa') || n === 'lanternas' ? -70 : 0); g.drawImage(this.atlas, b[0], b[1], b[2], b[3], X, Y, b[2], b[3]); this.letters(g, n, k, X, Y, b);
    }
    if (name === 'coisas' && this.pole) this.poles(g, BW, x, roadY);
  }
  /** o que se le nas placas em branco */
  letters(g, n, k, X, Y, b) {
    if (n === 'placa' || n === 'portico' || n === 'placaazul') { const s = this.signCv[((k % 3) + 3) % 3], [x0, x1, y0] = n === 'placa' ? [8, b[2] - 8, 12] : n === 'portico' ? [72, b[2] - 70, 16] : [7, b[2] - 7, 13]; s.forEach(([a, c], i) => { const k = width(a, 2) + width(c, 2) + 8 < x1 - x0 ? 2 : 1, y = Y + y0 + i * (n === 'portico' ? 25 : 18) + (k === 1 ? 3 : 0); write(g, a, X + x0, y, '#f4f6ee', k); write(g, c, X + x1 - width(c, k), y, '#f4f6ee', k); }); }
    if (n === 'outdoor' && this.ads.length) { const t = this.ads[((k % this.ads.length) + this.ads.length) % this.ads.length], w = width(t, 2); if (w < 150) write(g, t, X + 82 - w / 2, Y + 36, '#8a2f26', 2); else t.match(/.{1,12}(\s|$)/g).forEach((q, i) => { q = q.trim(); write(g, q, X + 82 - width(q, 2) / 2, Y + 26 + i * 22, '#8a2f26', 2); }); }
  }
  poles(g, BW, x, roadY) {
    const [n, gap, wire] = this.pole, b = this.box[n]; if (!b) return; const o = x * 0.74, y = roadY - VERGE - 6 - b[3];
    for (let k = Math.floor((o - gap) / gap); k * gap < o + BW + gap; k++) { const X = Math.round(k * gap - o); if (wire) { g.fillStyle = wire; for (const q of [-26, 26]) for (let i = 0; i < gap; i += 2) { const u = i / gap, sx = X + b[2] / 2 + q + i; if (sx > -2 && sx < BW) g.fillRect(Math.round(sx), Math.round(y + 14 + 4 * u * (1 - u) * 24), 2, 1); } } g.drawImage(this.atlas, b[0], b[1], b[2], b[3], X, y, b[2], b[3]); }
  }
  /** boca do tunel e a parede por dentro */
  mouth(g, BW, roadY, x, a, b) {
    const top = 0, base = roadY - VERGE + 2, A = Math.max(0, a), Z = Math.min(BW, b), w = this.wallCv.width, off = ((x * 0.96) % w + w) % w; g.save(); g.beginPath(); g.rect(A, top, Math.max(0, Z - A), base); g.clip();
    const K = this.tunnel; for (let X = -off; X < BW; X += w) g.drawImage(this.wallCv, Math.round(X), base - 300); if (base > 300) { g.fillStyle = `rgb(${K.wall[0].map((v) => v * 0.72 | 0).join(' ')})`; g.fillRect(A, 0, Z - A, base - 300); g.fillStyle = `rgb(${K.wall[1].join(' ')})`; for (const q of [306, 312, 330]) g.fillRect(A, base - q, Z - A, 2); }   // teto: escuro, com os canos
    g.restore(); for (const [e, side] of [[a, -1], [b, 1]]) { if (e < -60 || e > BW + 60) continue; for (let i = 0; i < 34; i++) { const c = K.wall[i < 3 || i > 30 ? 0 : i < 10 ? 3 : i < 22 ? 2 : 1]; g.fillStyle = `rgb(${c.join(' ')})`; g.fillRect(Math.round(e + side * i - (side < 0 ? 0 : 1)), top, 1, base); } g.fillStyle = K.trim; for (let y = base - 24; y > 0; y -= 24) g.fillRect(Math.round(e + side * 17 - 14), y, 28, 1); }
  }
  /** reflexo das luzes no asfalto molhado */
  gleam(g, BW, x, roadY) { g.globalCompositeOperation = 'lighter'; const C = ['#3a1230', '#0e2c3a', '#3a260c', '#141c40']; for (let k = Math.floor((x - 100) / 150); k * 150 < x + BW; k++) { const X = Math.round(k * 150 + rnd(k) * 90 - x), w = 8 + rnd(k * 3) * 18 | 0; g.fillStyle = C[((k % 4) + 4) % 4]; for (let j = 0; j < ROAD * 0.8; j += 1) { const s = 1 - j / (ROAD * 0.8), e = Math.round(Math.sin(j * 0.5 + k) * 2); if (s > dith(X, j + 1)) g.fillRect(X + e, roadY + j, w, 1); } } g.globalCompositeOperation = 'source-over'; }
  /** o que passa na frente de tudo */
  front(g, BW, BH, x, near) {
    const y = this.roadY + ROAD + PAVE + VERGE, N = this.nearCv, w = N.width, o = x * 1.05; for (let X = -((o % w + w) % w); X < BW; X += w) g.drawImage(N, Math.round(X), y);
    const sp = 1.34, O = x * sp, gap = 520; for (let k = Math.floor((O - 200) / gap); k * gap < O + BW; k++) { const n = this.fore[Math.floor(rnd(k * 3.3) * this.fore.length)], b = this.box[n]; if (!b) continue; const X = Math.round(k * gap + rnd(k) * 300 - O); g.drawImage(this.atlas, b[0], b[1], b[2], b[3], X, BH - b[3] + 10, b[2], b[3]); }
  }
}
