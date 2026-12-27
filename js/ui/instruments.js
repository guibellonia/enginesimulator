/*
 * instruments.js - pecas para desenhar instrumentos em canvas 2D:
 * mostradores de ponteiro, displays de sete segmentos e barras.
 * Nao sabe nada de skins nem de telemetria.
 *
 * Um relogio de verdade e uma pilha de camadas, e cada funcao daqui e uma:
 * caneca (housing) -> aro (bezel) -> chapa e impressao (face) -> ponteiro
 * (needle) -> tampa do eixo -> vidro (glass). A luz vem sempre de cima e um
 * pouco da esquerda, como a do para-brisa.
 */
export const TAU = Math.PI * 2;
export const rad = (d) => d * Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LIGHT = rad(-115);   // de onde vem a luz

/** divide uma escala em passos redondos */
export function niceStep(max, parts) {
  const raw = max / parts, p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.98);
}

export const num = (v, d = 0) => v.toFixed(d).replace('.', ',');

/** posicao angular de um valor dentro de um mostrador */
export function angleOf(d, v) {
  return d.a0 + (d.a1 - d.a0) * clamp((v - d.min) / (d.max - d.min), -0.015, 1.02);
}

function ring(g, cx, cy, r, w, style) {
  g.beginPath(); g.arc(cx, cy, r - w / 2, 0, TAU);
  g.lineWidth = w; g.strokeStyle = style; g.stroke();
}
function disc(g, cx, cy, r, style) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = style; g.fill(); }

/** metal torneado: os reflexos giram em volta do eixo */
function metal(g, cx, cy, stops, turn = -90) {
  const c = g.createConicGradient(rad(turn), cx, cy);
  stops.forEach((s, i) => c.addColorStop(i / (stops.length - 1), s));
  return c;
}
/** chanfro: claro no lado que olha para a luz, escuro no outro */
function bevel(g, cx, cy, r, hi, lo, inward) {
  const s = inward ? -1 : 1, x = Math.cos(LIGHT) * r * s, y = Math.sin(LIGHT) * r * s;
  const f = g.createLinearGradient(cx + x, cy + y, cx - x, cy - y);
  f.addColorStop(0, hi); f.addColorStop(0.55, lo); f.addColorStop(1, lo); return f;
}

/* reflexos do ambiente em cada acabamento, em volta do aro */
const CHROME = ['#ffffff', '#c3cacd', '#5a6368', '#2b3033', '#8a9397', '#e9edee', '#767f83', '#33393c', '#596266', '#cfd5d7', '#f6f8f8', '#6a7377', '#3a4144', '#a9b1b4', '#ffffff'];
const DARK = ['#77797c', '#2c2d2f', '#141516', '#1c1d1f', '#3c3d40', '#1a1b1c', '#101112', '#2a2b2d', '#4a4b4e', '#1d1e20', '#77797c'];
const BRASS = ['#fff3cf', '#d9b160', '#7c5a1f', '#4d3712', '#b98f3f', '#f4dc9c', '#94702c', '#5a4116', '#c49a48', '#fff3cf'];
const BURNT = ['#9fb6d8', '#5a62b8', '#7a4aa0', '#b06a4a', '#d3a45a', '#c9ccd0', '#6f86c8', '#5b4a9c', '#a4605a', '#d8b478', '#9fb6d8'];
const ALU = ['#e8eaeb', '#aab0b3', '#d3d7d9', '#8d9497', '#c3c8ca', '#eef0f1', '#9ba1a4', '#cdd1d3', '#83898c', '#d9dcdd', '#e8eaeb'];

/**
 * Aro. Devolve o raio util da face.
 *   chrome  bojudo e cromado, dos anos 50 a 70     black  plastico preto fundo
 *   slim    preto com filete polido, alemao        lip    embutido, so um degrau
 *   brass, burnt, alu  metais coloridos            screws aluminio com parafusos
 */
export function bezel(g, d, kind) {
  const { cx, cy, r } = d;
  const drop = (k = 1) => { g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = r * 0.12 * k; g.shadowOffsetY = r * 0.045 * k; disc(g, cx, cy, r * 0.985, '#0b0c0d'); g.restore(); };
  // parede interna: o relogio e um copo, e a face esta la no fundo
  const wall = (R, w) => { ring(g, cx, cy, R, w, bevel(g, cx, cy, R, 'rgba(0,0,0,.95)', '#34373a', false)); return R - w; };

  if (kind === 'chrome' || kind === 'brass') {
    const m = kind === 'chrome' ? CHROME : BRASS; drop();
    // meia-cana: tres faixas com o reflexo deslocado leem como superficie curva
    ring(g, cx, cy, r, r * 0.030, metal(g, cx, cy, m, -70));
    ring(g, cx, cy, r * 0.972, r * 0.042, metal(g, cx, cy, m, -112));
    ring(g, cx, cy, r * 0.932, r * 0.022, metal(g, cx, cy, m, 95));
    ring(g, cx, cy, r * 0.995, r * 0.010, bevel(g, cx, cy, r, 'rgba(255,255,255,.95)', 'rgba(255,255,255,0)'));
    return wall(r * 0.911, r * 0.030);
  }
  if (kind === 'alu' || kind === 'screws' || kind === 'burnt') {
    const w = kind === 'screws' ? 0.115 : 0.080; drop();
    ring(g, cx, cy, r, r * w, metal(g, cx, cy, kind === 'burnt' ? BURNT : ALU, -100));
    for (let i = 0; i < 9; i++) ring(g, cx, cy, r * (0.996 - w * i / 9), r * 0.003, i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)');   // marcas do torno
    ring(g, cx, cy, r, r * 0.012, bevel(g, cx, cy, r, 'rgba(255,255,255,.9)', 'rgba(0,0,0,.35)'));
    if (kind === 'screws') for (let i = 0; i < 6; i++) screw(g, cx + Math.cos(rad(30 + 60 * i)) * r * 0.942, cy + Math.sin(rad(30 + 60 * i)) * r * 0.942, r * 0.036, i * 47);
    return wall(r * (1 - w), r * 0.028);
  }
  if (kind === 'slim') {
    drop(0.7);
    ring(g, cx, cy, r, r * 0.050, metal(g, cx, cy, DARK, -100));
    ring(g, cx, cy, r, r * 0.008, bevel(g, cx, cy, r, 'rgba(255,255,255,.55)', 'rgba(255,255,255,.04)'));
    ring(g, cx, cy, r * 0.952, r * 0.013, metal(g, cx, cy, CHROME, -110));
    return wall(r * 0.939, r * 0.024);
  }
  if (kind === 'black') {
    drop();
    ring(g, cx, cy, r, r * 0.075, metal(g, cx, cy, DARK, -100));
    ring(g, cx, cy, r, r * 0.010, bevel(g, cx, cy, r, 'rgba(255,255,255,.42)', 'rgba(255,255,255,.03)'));
    ring(g, cx, cy, r * 0.926, r * 0.010, bevel(g, cx, cy, r, 'rgba(255,255,255,.03)', 'rgba(255,255,255,.22)'));
    return wall(r * 0.918, r * 0.040);
  }
  if (kind === 'lip') {
    ring(g, cx, cy, r, r * 0.016, bevel(g, cx, cy, r, '#08090a', '#54575c', false));
    return wall(r * 0.984, r * 0.018);
  }
  return r;
}

function screw(g, x, y, r, turn) {
  disc(g, x, y + r * 0.25, r * 1.08, 'rgba(0,0,0,.45)');
  const f = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
  f.addColorStop(0, '#f2f4f4'); f.addColorStop(0.6, '#9da4a7'); f.addColorStop(1, '#565c5f'); disc(g, x, y, r, f);
  g.save(); g.translate(x, y); g.rotate(rad(turn));
  g.fillStyle = 'rgba(15,17,18,.85)'; g.fillRect(-r * 0.62, -r * 0.13, r * 1.24, r * 0.26); g.fillRect(-r * 0.13, -r * 0.62, r * 0.26, r * 1.24);
  g.restore();
}

/** suporte preso ao painel: uma caneca por relogio, ou a capa da coluna que segura todos */
export function housing(g, list, kind, color) {
  if (!list.length || kind === 'embutido') return;
  const shell = (path, x0, y0, x1, y1) => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = list[0].r * 0.22; g.shadowOffsetY = list[0].r * 0.10;
    path(); g.fillStyle = color; g.fill(); g.restore();
    const f = g.createLinearGradient(x0, y0, x1, y1);
    f.addColorStop(0, 'rgba(255,255,255,.20)'); f.addColorStop(0.35, 'rgba(255,255,255,.03)'); f.addColorStop(1, 'rgba(0,0,0,.45)');
    path(); g.fillStyle = f; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.10)'; g.stroke();
  };
  if (kind === 'coluna') {
    const cols = new Map(); list.forEach((d) => { const k = Math.round(d.cx); cols.set(k, [...(cols.get(k) || []), d]); });
    for (const c of cols.values()) {
      const m = c[0].r * 1.10, x = c[0].cx - m, y = Math.min(...c.map((d) => d.cy)) - m, h = Math.max(...c.map((d) => d.cy)) + m - y;
      shell(() => roundRect(g, x, y, m * 2, h, m), x, y, x + m * 1.4, y + h);
    }
  } else for (const d of list) shell(() => { g.beginPath(); g.arc(d.cx, d.cy, d.r * 1.085, 0, TAU); }, d.cx - d.r, d.cy - d.r, d.cx + d.r * 0.5, d.cy + d.r);
}

/* ---- a chapa ---- */
/** acabamento da face por cima da cor: cada um e um processo de fabrica */
function finish(g, d, R, kind) {
  const { cx, cy } = d;
  if (kind === 'escovado') {   // aluminio girado: brilho em leque
    const c = g.createConicGradient(rad(20), cx, cy), n = 48;
    for (let i = 0; i <= n; i++) { const a = i / n, k = 0.5 + 0.5 * Math.cos(a * TAU * 2); c.addColorStop(a, `rgba(${k > 0.5 ? '255,255,255' : '0,0,0'},${(Math.abs(k - 0.5) * (i % 2 ? 0.50 : 0.34)).toFixed(3)})`); }
    disc(g, cx, cy, R, c);
  } else if (kind === 'carbono') {   // sarja 2x2, a mesma do acabamento do painel
    const s = Math.max(2.2, R * 0.045); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    for (let y = -R, j = 0; y < R; y += s, j++) for (let x = -R, i = 0; x < R; x += s, i++) { g.fillStyle = ((i - j) % 4 + 4) % 4 < 2 ? 'rgba(255,255,255,.075)' : 'rgba(0,0,0,.28)'; g.fillRect(cx + x, cy + y, s * 0.94, s * 0.94); }
    g.restore();
  } else if (kind === 'discos') {   // sulcos concentricos, dos relogios alemaes
    for (let r = R * 0.16; r < R * 0.62; r += Math.max(1.6, R * 0.018)) ring(g, cx, cy, r, 0.7, 'rgba(255,255,255,.045)');
  }
}

/**
 * Face parada de um mostrador.
 * d: { cx, cy, r, a0, a1, min, max, major, minor, label(v), redFrom, lowTo, zone, title, icon, marks }
 * s: { bezel, face, ink, red, font(px), numSize, finish, step, screws, glow }
 */
export function face(g, d, s) {
  const { cx, cy } = d;
  const R = d.in = bezel(g, d, s.bezel);
  if (s.face) {
    const f = g.createRadialGradient(cx - R * 0.12, cy - R * 0.28, R * 0.08, cx, cy, R);
    const [a, b] = Array.isArray(s.face) ? s.face : [s.face, s.face]; f.addColorStop(0, a); f.addColorStop(1, b);
    disc(g, cx, cy, R, f);
    finish(g, d, R, s.finish);
    if (s.step) {   // chapa em dois niveis: o centro e rebaixado
      ring(g, cx, cy, R * s.step, R * 0.012, bevel(g, cx, cy, R, 'rgba(0,0,0,.55)', 'rgba(255,255,255,.20)', false));
      disc(g, cx, cy, R * s.step * 0.988, 'rgba(0,0,0,.09)');
    }
    // sombra do aro: mais longa do lado de onde vem a luz
    const sx = Math.cos(LIGHT) * R * -0.05, sy = Math.sin(LIGHT) * R * -0.05, sh = g.createRadialGradient(cx + sx, cy + sy, R * 0.80, cx + sx, cy + sy, R * 1.03);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, s.shade || 'rgba(0,0,0,.55)');
    disc(g, cx, cy, R, sh);
  }

  if (s.glow) { g.shadowColor = s.glow; g.shadowBlur = R * 0.05; }
  const o = R * (s.tickR || 0.94), small = d.small;
  const arc = (from, to, r, w, color) => {
    g.beginPath(); g.arc(cx, cy, r, angleOf(d, from), angleOf(d, to));
    g.lineWidth = w; g.strokeStyle = color; g.lineCap = 'butt'; g.stroke();
  };
  const band = R * (small ? 0.075 : 0.055);
  if (d.zone) arc(d.zone[0], d.zone[1], o - band / 2, band, s.zone || '#3f8f4a');
  if (d.redFrom !== undefined && d.redFrom < d.max) arc(d.redFrom, d.max, o - band / 2, band, s.red);
  if (d.lowTo !== undefined) arc(d.min, d.lowTo, o - band / 2, band, s.red);
  const hot = (v) => s.redInk && ((d.redFrom !== undefined && v >= d.redFrom - 1e-6) || (d.lowTo !== undefined && v <= d.lowTo + 1e-6));

  const steps = Math.round((d.max - d.min) / d.minor);
  const every = Math.round(d.major / d.minor);
  const half = every % 2 === 0 ? every / 2 : 0;
  for (let i = 0; i <= steps; i++) {
    const v = d.min + i * d.minor, a = angleOf(d, v);
    const big = i % every === 0, mid = half && i % half === 0;
    const len = R * (big ? s.bigTick || (small ? 0.16 : 0.13) : mid ? 0.095 : 0.06);
    const c = Math.cos(a), n = Math.sin(a), w = Math.max(1, R * (big ? (s.bigW || 0.022) * (small ? 1.5 : 1) : small ? 0.018 : 0.011));
    /* traco grande afina para dentro, como na serigrafia de verdade */
    const w1 = big && s.taper ? w * 0.45 : w, i0 = o - len;
    g.beginPath();
    g.moveTo(cx + c * o - n * w / 2, cy + n * o + c * w / 2); g.lineTo(cx + c * o + n * w / 2, cy + n * o - c * w / 2);
    g.lineTo(cx + c * i0 + n * w1 / 2, cy + n * i0 - c * w1 / 2); g.lineTo(cx + c * i0 - n * w1 / 2, cy + n * i0 + c * w1 / 2); g.closePath();
    g.fillStyle = hot(v) ? s.redInk : s.ink; g.fill();
    const text = big && (!d.skip || Math.round(v / d.major) % d.skip === 0) ? d.label(v) : '';
    if (text) {
      const px = Math.max(small ? 8 : 9, R * (small ? 0.215 : s.numSize || 0.17) * (d.numK || 1));
      g.font = s.font(px);
      // encosta a CAIXA do numero no traco, e nao o centro: '400' e '4' ficam a mesma distancia
      const nr = o - len - R * 0.045 - Math.abs(c) * g.measureText(text).width / 2 - Math.abs(n) * px * 0.36;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hot(v) ? s.redInk : s.ink;
      g.fillText(text, cx + c * nr, cy + n * nr);
    }
  }
  g.fillStyle = s.sub || s.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (d.title) {
    g.font = s.font(Math.max(small ? 8 : 9, R * (small ? 0.155 : 0.115)));
    g.fillText(d.title, cx, cy + R * (d.titleY ?? (small ? 0.62 : -0.30)));
  }
  if (d.icon) symbol(g, d.icon, cx, cy + R * (d.iconY ?? 0.34), R * 0.36, s.ink);
  g.shadowBlur = 0; g.shadowColor = 'transparent';
  if (d.odo) odometer(g, d, R, s, true);
  if (s.screws) for (const a of [rad(60), rad(120)]) screw(g, cx + Math.cos(a) * R * 0.30, cy + Math.sin(a) * R * 0.30, R * 0.024, a * 90);
  // pino onde o ponteiro descansa, do lado de fora da escala
  if (!small && d.a1 - d.a0 < TAU - 0.1 && !d.center) { const a = d.a0 - 0.075, x = cx + Math.cos(a) * R * 0.80, y = cy + Math.sin(a) * R * 0.80; disc(g, x + R * 0.005, y + R * 0.010, R * 0.013, 'rgba(0,0,0,.6)'); disc(g, x, y, R * 0.011, s.pin || '#8f9497'); }
}

/* simbolos ISO 2575, os mesmos das luzes-espia, na serigrafia dos relogios pequenos */
export const SYMBOL = {
  battery: 'M4 8h16v10H4zM7 8V5.5h3V8M14 8V5.5h3V8M6.8 13h3.4M13.8 13h3.4M15.5 11.3v3.4',
  oil: 'M3 11h3l2-2h6l2 3 5-2.5-4.5 7.5H8l-2-3H3zM10.5 9V6.5M8.5 6.5h4',
  water: 'M12 3.5v9.2M12 3.5h3M12 6.5h3M12 9.5h3M10.4 13.2a2.4 2.4 0 1 0 3.2 0M3 17c1.4 0 1.4 1 2.9 1s1.4-1 2.5-1M21 17c-1.4 0-1.4 1-2.9 1s-1.4-1-2.5-1M3 20.5c1.5 0 1.5 1 3 1s1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1',
  fuel: 'M5 20V4.5h8V20M3.5 20h11M5 10h8M13 12h2.5v4.5a1.5 1.5 0 0 0 3 0V9L16 6.5',
  egt: 'M3 14h9a3 3 0 0 0 3-3V9h6M3 19h11a6 6 0 0 0 6-6V9M6 10c-1.5-1.5 1.5-2.5 0-4.5M10 10c-1.5-1.5 1.5-2.5 0-4.5',
  turbo: 'M20 5h-7.5a6.5 6.5 0 1 0 6.5 6.5M20 5v4.5h-7.5a2.2 2.2 0 1 0 2.2 2.2'
};
const paths = new Map();
export function symbol(g, name, x, y, size, color) {
  if (!SYMBOL[name]) return;
  if (!paths.has(name)) paths.set(name, new Path2D(SYMBOL[name]));
  g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24);
  g.strokeStyle = color; g.lineWidth = 1.9; g.lineCap = g.lineJoin = 'round'; g.stroke(paths.get(name)); g.restore();
}

/* ---- hodometro de tambores ----
   Cada tambor gira junto com o ultimo decimo do anterior, e por isso os
   numeros aparecem subindo pela janela, e nao trocando de uma vez. */
export function odometer(g, d, R, s, still, km = 0) {
  const n = 6, h = R * 0.120, w = R * 0.090, x0 = d.cx - n * w / 2, y0 = d.cy + R * (d.odoY ?? 0.36);
  if (still) {
    roundRect(g, x0 - R * 0.018, y0 - R * 0.018, n * w + R * 0.036, h + R * 0.036, R * 0.012); g.fillStyle = bevel(g, d.cx, y0, R * 0.2, '#050505', '#5b5f62', false); g.fill();
    g.fillStyle = '#0c0d0e'; g.fillRect(x0, y0, n * w, h); return;
  }
  g.save(); g.beginPath(); g.rect(x0, y0, n * w, h); g.clip();
  g.font = `600 ${(h * 0.80).toFixed(1)}px "Bahnschrift","DIN Alternate","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  let carry = (km * 10) % 1;   // o ultimo tambor anda sem parar
  for (let i = 0; i < n; i++) {
    const unit = Math.pow(10, i) / 10, digit = Math.floor(km / unit + 1e-6) % 10, roll = i ? carry : carry, x = x0 + (n - 1 - i) * w, last = i === 0;
    g.fillStyle = last ? '#ece8dc' : '#141516'; g.fillRect(x + 0.5, y0, w - 1, h);
    g.fillStyle = last ? '#a82418' : '#f1efe8';
    for (let k = 0; k < 2; k++) g.fillText(String((digit + k) % 10), x + w / 2, y0 + h * (0.54 + k - roll));
    carry = digit === 9 ? roll : 0;
  }
  const sh = g.createLinearGradient(0, y0, 0, y0 + h); sh.addColorStop(0, 'rgba(0,0,0,.72)'); sh.addColorStop(0.32, 'rgba(0,0,0,0)'); sh.addColorStop(0.72, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = sh; g.fillRect(x0, y0, n * w, h); g.restore();
}

/* ---- ponteiro ----
   Flutua alguns milimetros acima da face, entao a sombra cai deslocada para
   longe da luz, seja qual for o angulo dele. E uma peca dobrada no meio: a
   metade virada para a luz e mais clara. */
const SHAPES = {
  // contorno da metade de cima, em fracoes de L (x) e da largura w (y)
  lanca: (L, T, w) => [[-T, 0.72 * w], [L * 0.94, 0.24 * w], [L, 0]],
  haste: (L, T, w) => [[-T, 0.40 * w], [L, 0.40 * w]],
  espada: (L, T, w) => [[-T, 0.30 * w], [L * 0.10, 0.62 * w], [L * 0.72, 0.62 * w], [L, 0]],
  agulha: (L, T, w) => [[-T, 0.55 * w], [0, 0.42 * w], [L, 0.10 * w]],
  seta: (L, T, w) => [[-T, 0.36 * w], [L * 0.74, 0.30 * w], [L * 0.74, 1.15 * w], [L, 0]]
};
export function needle(g, d, v, n, lit = 0) {
  const R = d.in || d.r, a = angleOf(d, v), k = d.small ? 1.45 : 1, w = R * (n.width ?? 0.04) * k, L = R * (n.len ?? 0.84), T = R * (n.tail ?? 0.18);
  const half = (SHAPES[n.shape] || SHAPES.lanca)(L, T, w);
  const outline = () => { g.beginPath(); half.forEach(([x, y], i) => (i ? g.lineTo(x, -y) : g.moveTo(x, -y))); [...half].reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
  const lift = R * 0.030;   // altura do ponteiro: quanto a sombra se afasta
  g.save(); g.translate(d.cx - Math.cos(LIGHT) * lift, d.cy - Math.sin(LIGHT) * lift); g.rotate(a);
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = R * 0.03; outline(); g.fillStyle = 'rgba(0,0,0,.38)'; g.fill(); g.restore();

  g.save(); g.translate(d.cx, d.cy); g.rotate(a);
  if (n.glow && lit > 0.02) { g.shadowColor = n.glow; g.shadowBlur = R * 0.09 * lit; }
  outline(); g.fillStyle = n.color; g.fill(); g.shadowBlur = 0; g.shadowColor = 'transparent';
  // as duas aguas da peca
  const up = Math.cos(a - Math.PI / 2 - LIGHT);
  g.save(); outline(); g.clip();
  g.fillStyle = `rgba(255,255,255,${(0.26 * Math.max(0, up)).toFixed(3)})`; g.fillRect(-T, -w * 1.3, L + T, w * 1.3);
  g.fillStyle = `rgba(255,255,255,${(0.26 * Math.max(0, -up)).toFixed(3)})`; g.fillRect(-T, 0, L + T, w * 1.3);
  g.fillStyle = `rgba(0,0,0,${(0.24 * Math.abs(up)).toFixed(3)})`; g.fillRect(-T, up > 0 ? 0 : -w * 1.3, L + T, w * 1.3);
  if (n.tip) { g.fillStyle = n.tip; g.fillRect(L * 0.72, -w * 1.3, L * 0.28, w * 2.6); }
  g.restore(); g.restore();
  if (d.hubless) return;

  // tampa do eixo: torneada, com um degrau e um ponto de luz
  const hr = R * (d.small ? Math.min(0.17, (n.hubR || 0.10) * 1.15) : n.hubR || 0.10), x = d.cx, y = d.cy, [c0, c1] = n.hub || ['#4a4c4f', '#101112'];
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = R * 0.045; g.shadowOffsetX = -Math.cos(LIGHT) * lift * 0.8; g.shadowOffsetY = -Math.sin(LIGHT) * lift * 0.8; disc(g, x, y, hr, c1); g.restore();
  const h = g.createLinearGradient(x + Math.cos(LIGHT) * hr, y + Math.sin(LIGHT) * hr, x - Math.cos(LIGHT) * hr, y - Math.sin(LIGHT) * hr);
  h.addColorStop(0, c0); h.addColorStop(1, c1); disc(g, x, y, hr * 0.97, h);
  ring(g, x, y, hr, Math.max(0.8, hr * 0.07), bevel(g, x, y, hr, 'rgba(255,255,255,.50)', 'rgba(0,0,0,.25)'));
  if (hr > R * 0.09 && hr < R * 0.3) {
    const inner = g.createLinearGradient(x, y - hr * 0.6, x, y + hr * 0.6); inner.addColorStop(0, c1); inner.addColorStop(1, c0); disc(g, x, y, hr * 0.60, inner);
    const sp = g.createRadialGradient(x - hr * 0.42, y - hr * 0.56, 0, x - hr * 0.42, y - hr * 0.56, hr * 0.42); sp.addColorStop(0, 'rgba(255,255,255,.38)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); disc(g, x, y, hr * 0.95, sp);
  }
}

/** ponteiros do relogio de horas: hora, minuto e segundo */
export function clock(g, d, n, lit) {
  const t = new Date(), s = t.getSeconds() + t.getMilliseconds() / 1000, m = t.getMinutes() + s / 60, h = t.getHours() % 12 + m / 60, R = d.in || d.r;
  const c = { ...d, a0: rad(-90), a1: rad(270), min: 0, max: 1, in: R };
  needle(g, { ...c, hubless: true }, h / 12, { ...n, len: 0.50, tail: 0, width: (n.width || 0.04) * 1.35, tip: null }, lit);
  needle(g, { ...c, hubless: true }, m / 60, { ...n, len: 0.76, tail: 0, tip: null }, lit);
  needle(g, c, Math.floor(s) / 60, { ...n, shape: 'agulha', color: '#d8321c', len: 0.80, tail: 0.18, width: 0.022, hubR: 0.075 }, 0);
}

/** vidro: reflexo do ceu, o da janela do motorista e a borda que escurece */
export function glass(g, d, k = 0.10) {
  const R = d.in || d.r, { cx, cy } = d;
  g.save();
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
  // ceu: meia-lua que acompanha a curva do vidro
  const f = g.createLinearGradient(0, cy - R, 0, cy - R * 0.05);
  f.addColorStop(0, `rgba(236,244,255,${k * 1.25})`); f.addColorStop(1, 'rgba(236,244,255,0)');
  g.fillStyle = f; g.beginPath(); g.ellipse(cx - R * 0.05, cy - R * 0.78, R * 0.98, R * 0.62, rad(-5), 0, TAU); g.fill();
  // janela lateral: faixa inclinada, bem fraca
  g.save(); g.translate(cx, cy); g.rotate(rad(28));
  const w = g.createLinearGradient(-R * 0.50, 0, R * 0.06, 0); w.addColorStop(0, 'rgba(255,255,255,0)'); w.addColorStop(0.42, `rgba(255,255,255,${k * 0.42})`); w.addColorStop(0.58, `rgba(255,255,255,${k * 0.42})`); w.addColorStop(0.60, `rgba(255,255,255,${k * 0.10})`); w.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = w; g.fillRect(-R * 0.50, -R, R * 0.56, R * 2); g.restore();
  // luz que volta pela borda de baixo
  const e = g.createRadialGradient(cx, cy, R * 0.90, cx, cy, R); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, `rgba(255,255,255,${k * 0.9})`);
  g.beginPath(); g.arc(cx, cy, R, rad(35), rad(125)); g.lineWidth = R * 0.05; g.strokeStyle = e; g.stroke();
  g.restore();
}

/** lampada de troca: copo preto, refletor e lente. on = 0..1 */
export function shiftLamp(g, x, y, r, on, rgb = '255,196,40') {
  disc(g, x, y + r * 0.10, r * 1.16, 'rgba(0,0,0,.45)');
  disc(g, x, y, r * 1.10, bevel(g, x, y, r, '#6a6d70', '#141516'));
  const f = g.createRadialGradient(x, y - r * 0.15, r * 0.05, x, y, r * 0.88);
  f.addColorStop(0, `rgba(${rgb},${0.30 + 0.70 * on})`); f.addColorStop(0.6, `rgba(${rgb},${0.16 + 0.80 * on})`); f.addColorStop(1, `rgba(${rgb},${0.10 + 0.50 * on})`);
  disc(g, x, y, r * 0.90, '#1a1712'); if (on) { g.shadowColor = `rgba(${rgb},.95)`; g.shadowBlur = r * 1.7; } disc(g, x, y, r * 0.88, f); g.shadowBlur = 0; g.shadowColor = 'transparent';
  if (on) disc(g, x, y, r * 0.40, 'rgba(255,255,240,.85)');
  g.save(); g.beginPath(); g.arc(x, y, r * 0.88, 0, TAU); g.clip(); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = Math.max(0.7, r * 0.05);
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x + i * r * 0.28, y - r); g.lineTo(x + i * r * 0.28, y + r); g.stroke(); }
  g.restore();
}

/* ---- sete segmentos ---- */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', N: 'abcef', ' ': '' };

/** texto em sete segmentos, alinhado a direita em x. off = cor do segmento apagado */
export function segments(g, text, x, y, h, on, off) {
  const w = h * 0.52, t = h * 0.105, gap = h * 0.018, step = w + h * 0.17;
  const chars = [...text];
  g.save(); g.translate(x, y); g.transform(1, 0, -0.09, 1, 0, 0);
  let px = 0;
  for (let i = chars.length - 1; i >= 0; i--) {
    const c = chars[i];
    if (c === ',') { g.fillStyle = on; g.fillRect(px - t * 0.95, h - t, t, t); px -= t * 1.6; continue; }
    px -= w;
    const lit = SEG[c] ?? '', m = h / 2;
    const H = (yy) => [[px + t * 0.6 + gap, yy + t / 2], [px + t * 1.1 + gap, yy], [px + w - t * 1.1 - gap, yy], [px + w - t * 0.6 - gap, yy + t / 2], [px + w - t * 1.1 - gap, yy + t], [px + t * 1.1 + gap, yy + t]];
    const V = (xx, y0, y1) => [[xx + t / 2, y0 + t * 0.6 + gap], [xx + t, y0 + t * 1.1 + gap], [xx + t, y1 - t * 1.1 - gap], [xx + t / 2, y1 - t * 0.6 - gap], [xx, y1 - t * 1.1 - gap], [xx, y0 + t * 1.1 + gap]];
    const S = { a: H(0), g: H(m - t / 2), d: H(h - t), f: V(px, 0, m), b: V(px + w - t, 0, m), e: V(px, m, h), c: V(px + w - t, m, h) };
    for (const k of 'abcdefg') {
      const isOn = lit.includes(k);
      if (!isOn && !off) continue;
      g.fillStyle = isOn ? on : off;
      g.beginPath(); S[k].forEach(([a, b], n) => (n ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill();
    }
    px -= step - w;
  }
  g.restore();
}

export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
