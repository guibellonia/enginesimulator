/*
 * materials.js - texturas dos interiores, geradas por codigo.
 *
 * Cada material e um campo de ALTURA (grao do couro, trama, martelado)
 * iluminado de cima, como a luz que entra pelo para-brisa. Nenhuma imagem
 * e baixada: a tile sai de um canvas e vai para o CSS como data URL.
 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** distancias aos dois pontos mais proximos de uma grade perturbada (repete nas bordas) */
function cells(size, n, seed) {
  const r = rng(seed), px = [], step = size / n;
  for (let i = 0; i < n * n; i++) px.push([r(), r()]);
  return (x, y) => {
    const cx = Math.floor(x / step), cy = Math.floor(y / step);
    let a = 1e9, b = 1e9;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const p = px[((cy + j + n) % n) * n + ((cx + i + n) % n)];
        const dx = (cx + i + p[0]) * step - x, dy = (cy + j + p[1]) * step - y;
        const d = Math.sqrt(dx * dx + dy * dy) / step;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
    }
    return [a, b];
  };
}

/** ilumina um campo de altura e devolve a tile */
function relief(size, color, height, depth, grain = 0, seed = 1) {
  const h = new Float32Array(size * size), r = rng(seed);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x, y);
  return paint(size, (x, y) => {
    const at = (i, j) => h[((j + size) % size) * size + ((i + size) % size)];
    const light = (at(x, y + 1) - at(x, y - 1)) * 0.9 + (at(x + 1, y) - at(x - 1, y)) * 0.35;
    const k = 1 - light * depth + (r() - 0.5) * grain;
    return color.map((c) => c * k);
  });
}

function paint(size, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = fn(x, y), o = (y * size + x) * 4;
      im.data[o] = p[0]; im.data[o + 1] = p[1]; im.data[o + 2] = p[2]; im.data[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return `url(${c.toDataURL()})`;
}

const KINDS = {
  /** couro ou vinil: gomos separados por vincos */
  leather(color, o = {}) {
    const S = 192, f = cells(S, o.n || 30, 11);
    return relief(S, hex(color), (x, y) => { const [a, b] = f(x, y); return Math.min(1, (b - a) * 2.6); }, o.depth || 0.22, 0.05);
  },
  /** plastico injetado: grao miudo */
  plastic(color, o = {}) {
    const S = 160, f = cells(S, o.n || 52, 23);
    return relief(S, hex(color), (x, y) => 1 - f(x, y)[0], o.depth || 0.14, 0.04);
  },
  /** tinta martelada, dos paineis de caminhao */
  hammered(color) {
    const S = 192, f = cells(S, 14, 37);
    return relief(S, hex(color), (x, y) => { const a = f(x, y)[0]; return a * a * 2.4; }, 0.55, 0.02);
  },
  /** chapa pintada lisa */
  paint(color) {
    const S = 128, r = rng(5), c = hex(color);
    return paint(S, () => { const k = 1 + (r() - 0.5) * 0.022; return c.map((v) => v * k); });
  },
  /** camurca sintetica: fibras curtas sem direcao */
  suede(color) {
    const S = 160, r = rng(71), c = hex(color), n = new Float32Array(S * S);
    for (let i = 0; i < S * S * 0.5; i++) {
      const x = r() * S | 0, y = r() * S | 0, l = 2 + (r() * 4 | 0), v = (r() - 0.5) * 0.30, d = r() < 0.5;
      for (let k = 0; k < l; k++) n[((y + (d ? k : 0)) % S) * S + ((x + k) % S)] += v;
    }
    return paint(S, (x, y) => { const k = 1 + Math.max(-0.4, Math.min(0.5, n[y * S + x])); return c.map((v) => v * k); });
  },
  /** vinil trancado dos esportivos dos anos 70 */
  basket(color) {
    const S = 96, C = 12;
    return relief(S, hex(color), (x, y) => {
      const v = ((x / C | 0) + (y / C | 0)) % 2, t = (v ? x : y) % C / C, e = (v ? y : x) % (C / 2) / (C / 2);
      return Math.sin(Math.PI * t) * 0.6 + Math.sin(Math.PI * e) * 0.8;
    }, 0.42, 0.04);
  },
  /** fibra de carbono, sarja 2x2 */
  carbon(color) {
    const S = 32, C = 4, c = hex(color);
    return paint(S, (x, y) => {
      const i = x / C | 0, j = y / C | 0, over = ((i - j) % 4 + 4) % 4 < 2;
      const t = (over ? y : x) % C / C, along = (over ? x : y) % 2 ? 0.97 : 1.02;
      const k = (over ? 1.16 : 0.84) * (0.86 + 0.24 * Math.sin(Math.PI * t)) * along;
      return c.map((v) => v * k);
    });
  },
  /** pepita: urdume e trama de 4 fios em sarja 2/2, que e como o tecido e feito */
  pepita(dark, o = {}) {
    const T = o.thread || 3, S = 8 * T, a = hex(dark), b = hex(o.light || '#d8d4c8'), r = rng(9);
    return paint(S, (x, y) => {
      const i = x / T | 0, j = y / T | 0, warp = ((i - j) % 4 + 4) % 4 < 2;
      const c = (warp ? i : j) % 8 < 4 ? a : b, k = 0.93 + r() * 0.12;
      return c.map((v) => v * k);
    });
  },
  /** aluminio escovado na horizontal */
  brushed(color) {
    const W = 192, r = rng(41), c = hex(color), rows = [];
    for (let y = 0; y < W; y++) rows.push(1 + (r() - 0.5) * 0.16);
    return paint(W, (x, y) => { const k = rows[y] + (r() - 0.5) * 0.03; return c.map((v) => v * k); });
  },
  /** nogueira envernizada: aneis que ondulam de leve, fibra comprida e poros */
  wood(color) {
    const S = 320, c = hex(color), r = rng(83);
    // ruido de valor em grade fechada: emenda sem costura
    const field = (nx, ny, seed) => {
      const q = rng(seed), g = Array.from({ length: nx * ny }, () => q()), ease = (t) => t * t * (3 - 2 * t);
      return (x, y) => {
        const u = x / S * nx, v = y / S * ny, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j), at = (m, n) => g[((n % ny + ny) % ny) * nx + ((m % nx + nx) % nx)];
        return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
      };
    };
    const slow = field(2, 3, 7), warp = field(5, 7, 19), fiber = field(7, 160, 31), thin = field(16, 80, 43), pore = field(40, 160, 59);
    return paint(S, (x, y) => {
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (y / S * 9 + 3.4 * slow(x, y) + 0.9 * warp(x, y)));
      const k = 0.80 + 0.34 * Math.pow(ring, 0.7) + 0.20 * (fiber(x, y) - 0.5) + 0.10 * (thin(x, y) - 0.5) - (pore(x, y) > 0.86 ? 0.13 : 0) + (r() - 0.5) * 0.03;
      return [c[0] * k * 1.05, c[1] * k, c[2] * k * 0.92];
    });
  },
  /** tapete de borracha com frisos verticais */
  ribbed(color) {
    const S = 48;
    return relief(S, hex(color), (x) => Math.pow(Math.abs(Math.sin(Math.PI * x / 12)), 0.6), 0.42, 0.05);
  }
};

const cache = new Map();
/** material(['leather', '#1a1a1a', {n: 30}]) -> 'url(data:...)' */
export function material(spec) {
  if (!spec) return 'none';
  const key = JSON.stringify(spec);
  if (!cache.has(key)) cache.set(key, KINDS[spec[0]](spec[1], spec[2]));
  return cache.get(key);
}
