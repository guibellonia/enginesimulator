/*
 * kit.js - ferramentas de desenho das telas dos tablets (canvas 2D).
 * Letras, visor de sete segmentos, placar de lampadas, mostrador de ponteiro
 * e o grafico. Nenhuma guarda estado: a tela e refeita inteira a cada quadro,
 * e por isso a mesma funcao serve a tela, a foto e o video.
 */
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
export const br = (v, d = 0) => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const UI = 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif', SANS = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif', BLACK = '"Arial Black", Impact, sans-serif', MONO = 'Consolas, "Lucida Console", monospace';

export function text(c, s, x, y, { size = 18, font = UI, color = '#fff', align = 'left', weight = 400, italic = false, max, glow } = {}) {
  c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (glow) { c.shadowColor = glow; c.shadowBlur = size * 0.45; }
  let t = String(s); if (max && c.measureText(t).width > max) { while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
  c.fillText(t, x, y); if (glow) c.shadowBlur = 0; return c.measureText(t).width;
}
export function box(c, x, y, w, h, { fill, stroke, r = 0, lw = 1 } = {}) {
  c.beginPath(); if (r) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
export const line = (c, pts, color, lw = 1, dash) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); };
export function grad(c, x0, y0, x1, y1, ...stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s))); return g; }

/* ---- sete segmentos ---- */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', N: 'abcef', ' ': '' };
function bar(c, x0, y0, x1, y1, w) { const h = y0 === y1, k = w / 2; c.beginPath(); if (h) { c.moveTo(x0, y0); c.lineTo(x0 + k, y0 - k); c.lineTo(x1 - k, y0 - k); c.lineTo(x1, y0); c.lineTo(x1 - k, y0 + k); c.lineTo(x0 + k, y0 + k); } else { c.moveTo(x0, y0); c.lineTo(x0 + k, y0 + k); c.lineTo(x0 + k, y1 - k); c.lineTo(x0, y1); c.lineTo(x0 - k, y1 - k); c.lineTo(x0 - k, y0 + k); } c.closePath(); c.fill(); }
export function segWidth(s, h) { let w = 0; for (const ch of s) w += ch === ',' || ch === '.' || ch === ':' ? h * 0.24 : h * 0.68; return w - h * 0.12; }
/** visor: `y` e a base dos digitos; os segmentos apagados aparecem de leve */
export function seg7(c, s, x, y, h, { on = '#ff3b21', off = 'rgba(255,60,30,.08)', align = 'left', glow = true, slant = 0.07, fat = 0.13 } = {}) {
  s = String(s); const W = segWidth(s, h), w = h * 0.5, t = h * fat, gap = h * 0.018;
  c.save(); c.translate(align === 'right' ? x - W : align === 'center' ? x - W / 2 : x, y); c.transform(1, 0, -slant, 1, 0, 0); let px = 0;
  for (const ch of s) {
    if (ch === ',' || ch === '.' || ch === ':') { c.fillStyle = on; if (glow) { c.shadowColor = on; c.shadowBlur = h * 0.18; } const r = t * 0.55, q = px + h * 0.02; for (const yy of ch === ':' ? [-h * 0.3, -h * 0.7] : [-t * 0.55]) { c.beginPath(); c.arc(q, yy, r, 0, TAU); c.fill(); } c.shadowBlur = 0; px += h * 0.24; continue; }
    const l = px + t / 2, r = px + w - t / 2, T = -h + t / 2, B = -t / 2, M = -h / 2, lit = SEG[ch] || '';
    for (const [k, a] of [['a', [l + gap, T, r - gap, T]], ['b', [r, T + gap, r, M - gap]], ['c', [r, M + gap, r, B - gap]], ['d', [l + gap, B, r - gap, B]], ['e', [l, M + gap, l, B - gap]], ['f', [l, T + gap, l, M - gap]], ['g', [l + gap, M, r - gap, M]]]) {
      const L = lit.includes(k); if (!L && !off) continue; c.fillStyle = L ? on : off; if (L && glow) { c.shadowColor = on; c.shadowBlur = h * 0.18; } else c.shadowBlur = 0; bar(c, ...a, t);
    }
    c.shadowBlur = 0; px += h * 0.68;
  }
  c.restore(); return W;
}

/* ---- placar de lampadas, 5 x 7 ---- */
const BULB = { 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12], '-': [0, 0, 0, 14, 0, 0, 0], ' ': [0, 0, 0, 0, 0, 0, 0] };
export function bulbs(c, s, x, y, h, { on = '#ffb52e', off = '#2a2113', align = 'left', cells = 0 } = {}) {
  s = String(s); const p = h / 7, r = p * 0.40, items = [...s], need = items.filter((k) => k !== ',').length; while (cells && items.filter((k) => k !== ',').length < cells && need) items.unshift(' ');
  const W = items.reduce((a, k) => a + (k === ',' ? 1.4 : 6), 0) * p - p; let px = align === 'right' ? x - W : align === 'center' ? x - W / 2 : x;
  const lamp = (cx, cy, lit) => { c.beginPath(); c.arc(cx, cy, r, 0, TAU); if (lit) { const g = c.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 0, cx, cy, r); g.addColorStop(0, '#fffbe2'); g.addColorStop(0.45, on); g.addColorStop(1, on); c.fillStyle = g; c.shadowColor = on; c.shadowBlur = p * 1.1; } else { c.fillStyle = off; c.shadowBlur = 0; } c.fill(); };
  for (const ch of items) { if (ch === ',') { lamp(px + p * 0.2, y - p / 2, true); px += p * 1.4; continue; } const g = BULB[ch] || BULB[' ']; for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) lamp(px + (i + 0.5) * p, y - h + (j + 0.5) * p, (g[j] >> (4 - i)) & 1); px += 6 * p; }
  c.shadowBlur = 0; return W;
}

/* ---- mostrador de ponteiro ---- */
export function dial(c, cx, cy, r, v, { min = 0, max = 8, step = 1, minor = 5, a0 = 135, a1 = 405, face = '#0c0d0e', ink = '#f2f2ef', rim = '#5a5f64', needle = '#ff5a1f', label = '', unit = '', red = null, redInk = '#d8291c', font = UI, italic = false, fmt = (n) => br(n), glow, size = 0.17, hub = '#1a1b1d' } = {}) {
  const A = (q) => (a0 + (a1 - a0) * clamp((q - min) / (max - min), -0.02, 1.02)) * Math.PI / 180, P = (a, q) => [cx + Math.cos(a) * r * q, cy + Math.sin(a) * r * q];
  if (rim) { c.beginPath(); c.arc(cx, cy, r * 1.06, 0, TAU); c.fillStyle = grad(c, cx - r, cy - r, cx + r, cy + r, '#e8ebed', rim, '#1d2022', '#8f969b'); c.fill(); }
  if (face) { c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fillStyle = face; c.fill(); }
  if (red !== null) { c.beginPath(); c.arc(cx, cy, r * 0.93, A(red), A(max)); c.strokeStyle = redInk; c.lineWidth = r * 0.07; c.stroke(); }
  c.strokeStyle = ink; const n = Math.round((max - min) / step * minor);
  for (let i = 0; i <= n; i++) { const q = min + i * step / minor, a = A(q), M = i % minor === 0; c.lineWidth = M ? r * 0.024 : r * 0.011; c.beginPath(); c.moveTo(...P(a, 0.96)); c.lineTo(...P(a, M ? 0.84 : 0.90)); c.stroke(); if (M) { const [x, y] = P(a, 0.70); text(c, fmt(q), x, y + r * size * 0.36, { size: r * size, font, color: ink, align: 'center', weight: 600, italic }); } }
  if (label) text(c, label, cx, cy - r * 0.26, { size: r * 0.12, font, color: ink, align: 'center' }); if (unit) text(c, unit, cx, cy + r * 0.42, { size: r * 0.12, font, color: ink, align: 'center' });
  const a = A(v), [x, y] = P(a, 0.88), nx = Math.cos(a + Math.PI / 2) * r * 0.030, ny = Math.sin(a + Math.PI / 2) * r * 0.030, [bx, by] = P(a + Math.PI, 0.18);
  c.save(); c.shadowColor = glow || 'rgba(0,0,0,.5)'; c.shadowBlur = r * (glow ? 0.12 : 0.05); if (!glow) c.shadowOffsetY = r * 0.03; c.beginPath(); c.moveTo(bx + nx, by + ny); c.lineTo(x, y); c.lineTo(bx - nx, by - ny); c.closePath(); c.fillStyle = needle; c.fill(); c.restore();
  if (hub) { c.beginPath(); c.arc(cx, cy, r * 0.09, 0, TAU); c.fillStyle = grad(c, cx, cy - r * 0.09, cx, cy + r * 0.09, '#5b6065', hub); c.fill(); }
}

/** passo redondo para `n` divisoes, e o topo da escala */
export function scale(top, n = 5) { const raw = Math.max(top, 1e-6) / n, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw * 0.999); return { step: st, max: Math.ceil(top / st - 0.02) * st }; }

/* ---- grafico ----
   b: {x, y, w, h} da area de desenho. o: x0 x1 xs, y0 y1 ys, minor, cores e
   letras. Devolve as funcoes de escala, para quem quiser marcar coisas. */
export function plot(c, b, o) {
  const X = (v) => b.x + (v - o.x0) / (o.x1 - o.x0) * b.w, Y = (v) => b.y + b.h - (v - o.y0) / (o.y1 - o.y0) * b.h, first = Math.ceil(o.x0 / o.xs) * o.xs, m = o.minor || 0;
  if (o.paper) box(c, b.x, b.y, b.w, b.h, { fill: o.paper });
  c.lineWidth = 1;
  if (m) { c.strokeStyle = o.fine; c.beginPath(); for (let v = Math.ceil(o.x0 / (o.xs / m)) * o.xs / m; v <= o.x1; v += o.xs / m) { const x = Math.round(X(v)) + 0.5; c.moveTo(x, b.y); c.lineTo(x, b.y + b.h); } for (let v = o.y0; v <= o.y1 + 1e-6; v += o.ys / m) { const y = Math.round(Y(v)) + 0.5; c.moveTo(b.x, y); c.lineTo(b.x + b.w, y); } c.stroke(); }
  c.strokeStyle = o.grid; c.beginPath(); for (let v = first; v <= o.x1 + 1e-6; v += o.xs) { const x = Math.round(X(v)) + 0.5; c.moveTo(x, b.y); c.lineTo(x, b.y + b.h); } for (let v = o.y0; v <= o.y1 + 1e-6; v += o.ys) { const y = Math.round(Y(v)) + 0.5; c.moveTo(b.x, y); c.lineTo(b.x + b.w, y); } c.stroke();
  if (o.frame) box(c, b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, { stroke: o.frame });
  const st = { size: o.size || 16, font: o.font || UI, color: o.ink, italic: o.italic, weight: o.weight || 400 };
  if (o.yl !== false) for (let v = o.y0; v <= o.y1 + 1e-6; v += o.ys) text(c, o.yf ? o.yf(v) : br(v), b.x - 9, Y(v) + st.size * 0.35, { ...st, align: 'right' });
  if (o.xl !== false) for (let v = first; v <= o.x1 + 1e-6; v += o.xs) text(c, o.xf ? o.xf(v) : br(v), X(v), b.y + b.h + st.size * 1.35, { ...st, align: 'center' });
  c.save(); c.beginPath(); c.rect(b.x, b.y - 4, b.w + 3, b.h + 8); c.clip();
  for (const s of o.series || []) {
    const p = s.pts; if (!p || p.length < 2) continue; const path = () => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])))); };
    if (s.fill) { path(); c.lineTo(X(p.at(-1)[0]), Y(o.y0)); c.lineTo(X(p[0][0]), Y(o.y0)); c.closePath(); c.fillStyle = s.fill; c.fill(); }
    path(); c.strokeStyle = s.color; c.lineWidth = s.w || 3; c.lineJoin = c.lineCap = 'round'; c.setLineDash(s.dash || []); if (s.glow) { c.shadowColor = s.color; c.shadowBlur = s.glow; } c.stroke(); c.shadowBlur = 0; c.setLineDash([]);
  }
  c.restore(); return { X, Y, b, o };
}
/** ponto com anel da cor do fundo, e o rotulo ao lado sem sair do grafico */
export function pin(c, g, x, y, label, { color, ring, ink, size = 17, font = UI, dy = -14, weight = 600, italic, back } = {}) {
  const px = g.X(x), py = g.Y(y); c.beginPath(); c.arc(px, py, 6, 0, TAU); c.fillStyle = color; c.fill(); c.lineWidth = 2; c.strokeStyle = ring; c.stroke();
  if (!label) return; c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; const w = c.measureText(label).width, lx = clamp(px - w / 2, g.b.x + 6, g.b.x + g.b.w - w - 6), ly = Math.max(g.b.y + size + 2, py + dy);
  if (back) box(c, lx - 6, ly - size * 0.92, w + 12, size * 1.25, { fill: back, r: 3 }); text(c, label, lx, ly, { size, font, color: ink, weight, italic });
}
