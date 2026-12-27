/*
 * dyno-skins.js - as telas do tablet do dinamometro. Cada skin e uma funcao
 * que desenha a tela inteira em 1280 x 800, a partir do mesmo estado `s`
 * (montado em dyno-view.js). Nenhuma copia marca ou logotipo de fabricante.
 *
 *   racha        o notebook do filme de 2001
 *   underground  o dinamometro da garagem do jogo de 2004
 *   rolo         programa americano de rolo inercial: papel branco e ponteiros
 *   bancada      aparelho alemao: perdas medidas, papel milimetrado, tabela
 *   fosforo      osciloscopio de fosforo verde
 */
import { text, box, line, grad, seg7, segWidth, dial, plot, pin, br, clamp, TAU, UI, SANS, BLACK, MONO } from './kit.js';

export const W = 1280, H = 800;
const rpmK = (v) => br(v / 1000, v % 1000 ? 1 : 0);
const pts = (a, k) => a.map((p) => [p.rpm, p[k]]);
const signed = (v, d = 0) => `${v < 0 ? '−' : '+'}${br(Math.abs(v), d)}`;

/** o grafico principal: potencia e torque na mesma escala, contra o giro */
function curves(c, b, s, k) {
  const g = plot(c, b, { ...k, x0: s.x0, x1: s.x1, xs: s.xs, y0: 0, y1: s.y1, ys: s.ys, xf: rpmK, series: [
    s.old && { pts: pts(s.old, 'nm'), color: k.nmOld, w: 2, dash: [7, 6] }, s.old && { pts: pts(s.old, 'cv'), color: k.cvOld, w: 2, dash: [7, 6] },
    k.loss && s.done && { pts: s.cur.map((p) => [p.rpm, p.cv - p.w]), color: k.loss, w: 2.5 }, k.wheel && { pts: pts(s.cur, 'w'), color: k.wheel, w: 2.5 },
    { pts: pts(s.cur, 'nm'), color: k.nm, w: k.w || 3.5, glow: k.glow, fill: k.nmFill, dash: k.nmDash }, { pts: pts(s.cur, 'cv'), color: k.cv, w: k.w || 3.5, glow: k.glow, fill: k.cvFill }
  ].filter(Boolean) });
  const P = { ring: k.paper || '#000', ink: k.pinInk || k.ink, size: 18, font: k.font, italic: k.italic, back: k.pinBack }, last = s.cur.at(-1);
  if (s.done && s.res) {
    const r = s.res, near = Math.abs(g.X(r.cvRpm) - g.X(r.nmRpm)) < 78 && Math.abs(g.Y(r.cv) - g.Y(r.nm)) < 44, low = r.cv < r.nm;
    pin(c, g, r.nmRpm, r.nm, `${br(r.nm)} Nm`, { ...P, color: k.nm, dy: near && low === false ? 30 : -14 }); pin(c, g, r.cvRpm, r.cv, `${br(r.cv)} cv`, { ...P, color: k.cv, dy: near && low ? 30 : -14 });
  } else if (last && s.phase === 'puxada') { pin(c, g, last.rpm, last.nm, '', { ...P, color: k.nm }); pin(c, g, last.rpm, last.cv, '', { ...P, color: k.cv }); }
  if (s.probe && s.cur.length) {
    const p = s.probe, x = g.X(p.rpm), rows = [`${br(p.rpm)} rpm`, `${br(p.cv)} cv`, `${br(p.nm)} Nm`, `${br(p.w)} cv nas rodas`], q = s.old && s.old.reduce((a, z) => (Math.abs(z.rpm - p.rpm) < Math.abs(a.rpm - p.rpm) ? z : a));
    if (q && Math.abs(q.rpm - p.rpm) < 120) rows.push(`${signed(p.cv - q.cv)} cv contra a outra`);
    line(c, [[x, b.y], [x, b.y + b.h]], k.ink, 1); const w = 216, h = 26 * rows.length + 14, bx = x + 14 + w > b.x + b.w ? x - 14 - w : x + 14, by = b.y + b.h - h - 12;
    box(c, bx, by, w, h, { fill: k.tip || 'rgba(0,0,0,.86)', stroke: k.grid, r: 4 }); rows.forEach((t, i) => text(c, t, bx + 12, by + 28 + i * 26, { size: i ? 18 : 16, font: k.font, color: k.tipInk || '#fff', weight: i ? 600 : 400 }));
  }
  return g;
}
/** faixa estreita embaixo: mistura ou pressao, no mesmo eixo de giro */
function strip(c, b, s, key, k, o) {
  return plot(c, b, { ...k, minor: 0, x0: s.x0, x1: s.x1, xs: s.xs, xl: !!o.xl, xf: rpmK, y0: o.y0, y1: o.y1, ys: o.ys, yf: o.yf, series: [s.old && { pts: pts(s.old, key), color: o.old, w: 2, dash: [7, 6] }, { pts: pts(s.cur, key), color: o.color, w: 3, glow: k.glow }].filter(Boolean) });
}
const strips = (s) => [{ key: 'afr', name: 'Ar/combustível', y0: s.afr[0], y1: s.afr[1], ys: s.afr[2], yf: (v) => br(v), v: br(s.live.afr, 1) }, ...(s.turbo ? [{ key: 'bar', name: 'Pressão do turbo, bar', y0: 0, y1: s.bar[0], ys: s.bar[1], yf: (v) => br(v, 1), v: br(s.live.bar, 2) }] : [])];

/* ================= racha: o notebook do filme ================= */
function map3d(c, x, y, w, h, s) {
  const N = 18, M = 9, P = (i, j) => { const u = i / N, v = j / M, z = s.shape(u) * (0.16 + 0.84 * v ** 1.15); return [x + w * (0.05 + 0.62 * u + 0.30 * v), y + h * (0.94 - 0.40 * v + 0.10 * u - 0.50 * z), z]; };
  const ink = (z) => `hsl(${230 - 215 * clamp(z, 0, 1)} 95% 58%)`, hi = s.live.running ? clamp((s.live.rpm - s.x0) / (s.x1 - s.x0), 0, 1) : -1, lo = clamp(s.live.foot, 0, 1);
  for (let j = M - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fillStyle = 'rgba(3,10,38,.90)'; c.fill(); c.strokeStyle = ink((a[2] + d[2]) / 2); c.lineWidth = 1.1; c.stroke(); }
  if (hi >= 0) { const p = P(hi * N, lo * M), q = P(hi * N, 0); line(c, Array.from({ length: M + 1 }, (_, j) => P(hi * N, j).slice(0, 2)), '#fff', 1.6); c.beginPath(); c.arc(p[0], p[1], 6, 0, TAU); c.fillStyle = '#fff'; c.shadowColor = '#7ff'; c.shadowBlur = 14; c.fill(); c.shadowBlur = 0; line(c, [[q[0], q[1]], [q[0], y + h * 0.99]], 'rgba(255,255,255,.35)', 1); }
}
function tube(c, x, y, w, h, k, name, foot) {
  box(c, x, y, w, 34, { fill: '#e9edf5' }); text(c, name, x + w / 2, y + 25, { size: 20, font: BLACK, color: '#0a0d18', align: 'center' });
  box(c, x, y + 40, w, h - 40, { fill: '#01040f', stroke: '#2a49b8' }); const X = x + 14, Y = y + 54, B = w - 28, T = h - 104;
  for (let i = 0; i < 2; i++) { const q = X + i * (B / 2 + 3), z = B / 2 - 3, up = T * k; box(c, q, Y, z, T, { fill: grad(c, q, 0, q + z, 0, '#050d33', '#12308a', '#050d33') }); if (k > 0) { box(c, q, Y + T - up, z, up, { fill: grad(c, q, 0, q + z, 0, '#0a4fd6', '#5fe0ff', '#eafcff', '#36a8ff', '#0a3fbf') }); box(c, q, Y + T - up, z, 5, { fill: '#f2ffff' }); } }
  c.strokeStyle = 'rgba(1,4,15,.75)'; c.lineWidth = 2; c.beginPath(); for (let v = 1; v < 16; v++) { c.moveTo(X, Y + T * v / 16); c.lineTo(X + B, Y + T * v / 16); } c.stroke();
  box(c, x + 8, y + h - 42, w - 16, 32, { fill: k >= 1 ? '#c3182b' : '#0b1d63' }); text(c, foot, x + w / 2, y + h - 20, { size: 17, color: '#fff', align: 'center', weight: 600 });
}
export function racha(c, s) {
  box(c, 0, 0, W, H, { fill: '#01020a' }); const blue = '#2a49b8', ink = '#dfe7ff', dim = '#8ea4e6', K = { paper: '#020618', fine: 'rgba(42,73,184,.22)', grid: 'rgba(70,105,225,.55)', frame: '#4a6df0', ink: '#b9c8f6', minor: 2, cv: '#ff5b2e', nm: '#2fd0ff', cvOld: '#a2513c', nmOld: '#3b7f9c', glow: 10, size: 16, pinInk: '#fff', tip: 'rgba(3,10,40,.94)' };
  /* barra de ferramentas */
  box(c, 0, 0, W, 50, { fill: '#0a1026' }); for (let i = 0; i < 9; i++) { const x = 12 + i * 34; box(c, x, 9, 29, 31, { fill: grad(c, 0, 9, 0, 40, '#c9d3ea', '#7a88ac'), stroke: '#e9efff' }); c.fillStyle = '#10183a'; c.beginPath(); const y = 24.5, q = x + 14.5; if (i < 2) { const d = i ? 1 : -1; c.moveTo(q + 6 * d, y); c.lineTo(q - 5 * d, y - 8); c.lineTo(q - 5 * d, y + 8); } else if (i === 2) { c.rect(q - 6, y - 7, 4, 14); c.rect(q + 2, y - 7, 4, 14); } else if (i === 3) c.rect(q - 6, y - 6, 12, 12); else for (let j = 0; j < 3; j++) c.rect(q - 7 + j * 5, y + 7 - 4 - ((i * 5 + j * 7) % 10), 3, 4 + ((i * 5 + j * 7) % 10)); c.fill(); }
  const lcd = (x, w, t) => { box(c, x, 9, w, 31, { fill: '#02061c', stroke: '#5a76d8' }); text(c, t, x + 10, 31, { size: 18, font: MONO, color: '#9ed8ff', max: w - 18 }); };
  lcd(330, 118, s.clock); lcd(456, 78, `#${String(s.n).padStart(3, '0')}`); lcd(542, 360, s.car); lcd(910, 358, s.done ? 'PUXADA COMPLETA' : s.msg.toUpperCase());
  /* etapas: tres tercos do giro */
  const third = (s.x1 - s.x0) / 3; ['ETAPA 1', 'ETAPA 2', 'ETAPA 3'].forEach((n, i) => { const a = s.from + (s.L - s.from) / 3 * i, b = s.from + (s.L - s.from) / 3 * (i + 1); tube(c, 16 + i * 128, 64, 120, 380, clamp(s.k * 3 - i, 0, 1), n, `${br(a / 1000, 1)}–${br(b / 1000, 1)}`); });
  /* numeros */
  box(c, 410, 64, 336, 380, { fill: '#020618', stroke: blue });
  const big = (y, v, u, col, extra) => { text(c, u, 430, y - 78, { size: 18, color: dim, weight: 600 }); seg7(c, v, 724, y, 68, { on: col, off: 'rgba(90,130,255,.10)', align: 'right' }); if (extra) text(c, extra, 430, y - 54, { size: 16, color: dim }); };
  const R = s.res; big(166, br(s.done ? R.cv : s.live.cv).replace('.', ''), s.done ? 'cv, pico' : 'cv', '#ff6a3a', s.done ? `a ${br(R.cvRpm)} rpm` : ''); big(276, br(s.done ? R.nm : s.live.nm).replace('.', ''), s.done ? 'Nm, pico' : 'Nm', '#45d6ff', s.done ? `a ${br(R.nmRpm)} rpm` : '');
  text(c, 'rpm', 430, 322, { size: 18, color: dim, weight: 600 }); seg7(c, br(s.live.rpm).replace('.', ''), 724, 350, 40, { on: '#e9f1ff', off: 'rgba(90,130,255,.10)', align: 'right' });
  const seg = 28; for (let i = 0; i < seg; i++) box(c, 430 + i * 10.6, 372, 8, 46, { fill: i / seg < s.live.rpm / s.L ? (i > seg * 0.86 ? '#ff2d3f' : i > seg * 0.7 ? '#ffd23a' : '#36a8ff') : '#0a1540' });
  /* mapa */
  box(c, 762, 64, 502, 250, { fill: grad(c, 0, 64, 0, 314, '#07124a', '#0b1f86'), stroke: '#5a76d8' }); map3d(c, 770, 70, 486, 238, s); text(c, 'Mapa de injeção', 778, 90, { size: 16, color: '#cfdcff' }); text(c, `ar/comb. ${br(s.live.afr, 1)}`, 1250, 90, { size: 16, color: '#cfdcff', align: 'right' });
  /* grafico */
  text(c, 'Potência (cv)', 828, 340, { size: 16, color: ink }); line(c, [[800, 335], [822, 335]], K.cv, 4); text(c, 'Torque (Nm)', 978, 340, { size: 16, color: ink }); line(c, [[950, 335], [972, 335]], K.nm, 4); if (s.old) text(c, `- - ${s.oldShort}`, 1262, 340, { size: 15, color: dim, align: 'right', max: 180 });
  curves(c, { x: 810, y: 352, w: 452, h: 398 }, s, K); text(c, 'mil rpm', 1262, 790, { size: 14, color: dim, align: 'right' });
  /* sensores */
  const cells = s.done ? [['Nas rodas', `${br(R.w)} cv`], ['Perda', `${br(R.lossPct, 1)}%`], ['Nos rolos', `${br(R.kmh)} km/h`], s.turbo ? ['Pressão', `${br(R.bar, 2)} bar`] : ['Giro final', br(R.rpm)], ['Peso/potência', `${br(R.kgcv, 1)} kg/cv`], ['Correção', br(s.amb.k, 3)]]
    : [['Rolos', `${br(s.live.kmh)} km/h`], ['Marcha', s.live.gear < 0 ? 'N' : `${s.live.gear + 1}ª`], ['Pressão', s.turbo ? `${br(s.live.bar, 2)} bar` : 'aspirado'], ['Escape', `${br(s.live.egt)} °C`], ['Óleo', `${br(s.live.oil)} °C`], ['Sala', `${br(s.amb.t)} °C`]];
  cells.forEach(([a, b], i) => { const x = 16 + (i % 3) * 244, y = 460 + Math.floor(i / 3) * 90; box(c, x, y, 236, 80, { fill: '#020618', stroke: blue }); text(c, a, x + 14, y + 28, { size: 17, color: dim }); text(c, b, x + 222, y + 62, { size: 30, color: ink, align: 'right', weight: 600 }); });
  box(c, 16, 640, 730, 144, { fill: '#020618', stroke: blue }); const T = strips(s), one = T.length < 2;
  T.forEach((o, i) => { const w = one ? 652 : 296, x = 64 + i * 364; text(c, o.name, x, 662, { size: 15, color: dim }); text(c, o.v, x + w, 662, { size: 17, color: ink, align: 'right', weight: 600 }); strip(c, { x, y: 670, w, h: 100 }, s, o.key, { ...K, size: 13, glow: 6 }, { ...o, color: '#9ef04a', old: '#5d7a45' }); });
  /* o aviso */
  if (s.warn) { const f = Math.floor(s.now * 7) % 3; c.save(); c.translate(560, 330); c.rotate(-0.035); box(c, -330, -118, 660, 236, { fill: ['#ff5a22', '#e81b2c', '#b8d13a'][f], stroke: '#200' }); text(c, 'Cuidado!!!', 0, -10, { size: 78, font: BLACK, color: '#120403', align: 'center' }); text(c, 'Perigo no coletor', 0, 66, { size: 46, font: BLACK, color: '#120403', align: 'center' }); c.restore(); }
}

/* ================= underground: a garagem do jogo ================= */
function garage(c, s) {
  box(c, 0, 0, W, H, { fill: grad(c, 0, 0, 0, H, '#0b0f0d', '#161b17', '#0a0c0b') }); const vx = 640, vy = 250;
  c.save(); c.globalAlpha = 0.9; const cool = c.createRadialGradient(vx, 150, 20, vx, 150, 620); cool.addColorStop(0, 'rgba(120,170,190,.34)'); cool.addColorStop(1, 'rgba(0,0,0,0)'); box(c, 0, 0, W, H, { fill: cool }); c.restore();
  for (let i = 0; i < 3; i++) { const x = 470 + i * 210; box(c, x, 30, 130, 7, { fill: '#dff3ff' }); const g = grad(c, 0, 37, 0, 240, 'rgba(200,235,255,.20)', 'rgba(200,235,255,0)'); c.beginPath(); c.moveTo(x, 37); c.lineTo(x + 130, 37); c.lineTo(x + 210, 240); c.lineTo(x - 80, 240); c.closePath(); c.fillStyle = g; c.fill(); }
  c.strokeStyle = 'rgba(150,190,200,.13)'; c.lineWidth = 1.5; c.beginPath(); for (let i = -14; i <= 14; i++) { c.moveTo(vx + i * 20, vy); c.lineTo(vx + i * 210, H); } for (let k = 0; k < 11; k++) { const y = vy + (H - vy) * (k / 10) ** 2.1; c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
  // rolos com a faixa zebrada; eles giram com o carro
  const quad = (x0, x1, y0, y1) => { const X = (x, y) => vx + x * (y - vy) / (H - vy); c.beginPath(); c.moveTo(X(x0, y0), y0); c.lineTo(X(x1, y0), y0); c.lineTo(X(x1, y1), y1); c.lineTo(X(x0, y1), y1); c.closePath(); return X; };
  for (const [y0, y1] of [[600, 760]]) for (const m of [-1, 1]) { const a = m < 0 ? -900 : 180, b = m < 0 ? -180 : 900; c.save(); quad(a, b, y0, y1); c.clip(); box(c, 0, y0, W, y1 - y0, { fill: '#e6b91f' }); c.fillStyle = '#14150f'; for (let i = -4; i < 40; i++) { const x = i * 58; c.beginPath(); c.moveTo(x, y1); c.lineTo(x + 28, y1); c.lineTo(x + 78, y0); c.lineTo(x + 50, y0); c.closePath(); c.fill(); } c.restore(); quad(a * 0.955, b * 0.955, y0 + 12, y1 - 14); c.fillStyle = grad(c, 0, y0, 0, y1, '#0e1011', '#6b7378', '#1a1d1f', '#0a0b0c'); c.fill(); c.save(); quad(a * 0.955, b * 0.955, y0 + 12, y1 - 14); c.clip(); c.strokeStyle = 'rgba(210,220,225,.25)'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const f = (i / 9 + s.roll) % 1, y = y0 + 12 + (y1 - y0 - 26) * (0.5 - 0.5 * Math.cos(f * Math.PI)); line(c, [[0, y], [W, y]], 'rgba(220,230,235,.20)', 2); } c.restore(); }
}
export function underground(c, s) {
  garage(c, s); const lime = '#a6d831', ink = '#eef3e6', dim = '#a9b3a0', F = { font: UI, italic: true }, R = s.res, K = { paper: 'rgba(6,9,8,.74)', grid: 'rgba(190,205,180,.22)', frame: 'rgba(190,205,180,.55)', ink: '#c9d2be', cv: '#35d3d6', nm: '#f4a21c', cvOld: '#3f7f80', nmOld: '#94702f', cvFill: 'rgba(53,211,214,.16)', nmFill: 'rgba(244,162,28,.10)', size: 17, italic: true, w: 4, pinInk: '#fff', pinBack: 'rgba(6,9,8,.80)' };
  const pane = (x, y, w, h, t) => { box(c, x, y, w, h, { fill: 'rgba(8,11,9,.72)' }); box(c, x, y, w, 30, { fill: 'rgba(0,0,0,.45)' }); box(c, x, y + 30, w, 2, { fill: lime }); text(c, t, x + 14, y + 22, { ...F, size: 18, color: ink, weight: 600 }); };
  text(c, 'Teste no dinamômetro', 40, 48, { ...F, size: 32, color: '#fff', weight: 600 }); text(c, `${s.car}, ${s.spec}`, 40, 76, { ...F, size: 19, color: dim, max: 760 }); text(c, s.done ? `Puxada ${s.n}` : s.msg, 1240, 48, { ...F, size: 22, color: lime, align: 'right', weight: 600 }); text(c, s.done ? s.date : `puxada ${s.n}`, 1240, 76, { ...F, size: 17, color: dim, align: 'right' });
  pane(40, 96, 790, 478, 'Gráfico'); [['Potência, cv', K.cv], ['Torque, Nm', K.nm]].forEach(([t, k], i) => { const x = 560 + i * 140; box(c, x, 107, 14, 10, { fill: k }); text(c, t, x + 20, 118, { ...F, size: 16, color: ink }); });
  curves(c, { x: 104, y: 146, w: 706, h: 380 }, s, K); text(c, 'giro, x1000', 810, 566, { ...F, size: 14, color: dim, align: 'right' });
  /* resultado: atual, anterior, melhor */
  pane(850, 96, 390, 330, 'Resultado'); const cols = [['Atual', s.done ? R : null, 1036], ['Anterior', s.prev, 1132], ['Melhor', s.best, 1226]]; cols.forEach(([t, , x]) => text(c, t, x, 152, { ...F, size: 16, color: dim, align: 'right' }));
  [['Potência, cv', 'cv'], ['a, rpm', 'cvRpm'], ['Torque, Nm', 'nm'], ['a, rpm', 'nmRpm'], ['Rodas, cv', 'w'], ['Rolos, km/h', 'kmh'], s.turbo ? ['Pressão, bar', 'bar', 2] : ['kg por cv', 'kgcv', 1]].forEach(([t, q, d], i) => { const y = 186 + i * 34; if (i % 2 === 0) box(c, 850, y - 24, 390, 34, { fill: 'rgba(255,255,255,.05)' }); text(c, t, 864, y, { ...F, size: 18, color: ink }); cols.forEach(([, r, x], j) => text(c, r ? br(r[q], d || 0) : '–', x, y, { ...F, size: 19, color: j ? (j === 2 ? '#f4c33a' : dim) : '#fff', align: 'right', weight: j ? 400 : 600 })); });
  /* ao vivo */
  pane(850, 440, 390, 134, 'Agora'); [['Potência', s.live.cv / s.y1, `${br(s.live.cv)} cv`, K.cv], ['Torque', s.live.nm / s.y1, `${br(s.live.nm)} Nm`, K.nm], [s.turbo ? 'Pressão' : 'Rolos', s.turbo ? s.live.bar / s.bar[0] : s.live.kmh / 300, s.turbo ? `${br(s.live.bar, 2)} bar` : `${br(s.live.kmh)} km/h`, lime]].forEach(([t, v, l, k], i) => { const y = 496 + i * 28; text(c, t, 864, y, { ...F, size: 17, color: ink }); box(c, 950, y - 12, 180, 12, { fill: 'rgba(255,255,255,.10)' }); box(c, 950, y - 12, 180 * clamp(v, 0, 1), 12, { fill: k }); text(c, l, 1226, y, { ...F, size: 17, color: '#fff', align: 'right', weight: 600 }); });
  /* conta-giros de barra */
  const n = 44, f = clamp(s.live.rpm / s.L, 0, 1); for (let i = 0; i < n; i++) { const u = i / (n - 1), h = 34 + 62 * u ** 1.5, x = 210 + i * 17.6; box(c, x, 716 - h, 13, h, { fill: u <= f ? (u > 0.88 ? '#ff3320' : u > 0.72 ? '#f4c33a' : lime) : 'rgba(0,0,0,.55)', stroke: 'rgba(255,255,255,.10)' }); }
  text(c, br(s.live.rpm), 1000, 712, { ...F, size: 58, color: '#fff', weight: 600, glow: '#000' }); text(c, 'rpm', 1160, 712, { ...F, size: 22, color: ink }); text(c, s.live.gear < 0 ? 'N' : s.live.gear + 1, 150, 712, { ...F, size: 92, color: lime, weight: 600, align: 'center' });
  text(c, `Sala ${br(s.amb.t, 1)} °C, ${br(s.amb.p)} hPa, ${br(s.amb.h)}%. Correção ${br(s.amb.k, 3)}`, 40, 784, { ...F, size: 16, color: dim }); if (s.old) text(c, `Tracejado: ${s.oldName}`, 1240, 784, { ...F, size: 16, color: dim, align: 'right', max: 560 });
}

/* ================= rolo: programa americano ================= */
export function rolo(c, s) {
  box(c, 0, 0, W, H, { fill: grad(c, 0, 0, 0, 240, '#2a2c2f', '#141517') }); box(c, 0, 0, W, 44, { fill: '#b3141c' }); box(c, 0, 44, W, 3, { fill: '#f2f2f0' }); text(c, 'DINAMÔMETRO', 24, 31, { size: 24, font: BLACK, color: '#fff', italic: true }); text(c, `${s.car}, ${s.spec}`, 252, 30, { size: 19, font: SANS, color: '#ffe3e3', max: 680 }); text(c, s.done ? `Puxada ${s.n}, ${s.date}` : s.msg, 1256, 30, { size: 18, font: SANS, color: '#fff', align: 'right' });
  const step = s.L > 5000 ? 1 : 0.5, mx = Math.ceil(s.L / 1000 / step + 0.4) * step; dial(c, 134, 156, 92, s.live.rpm / 1000, { max: mx, step, minor: 5, red: s.L / 1000, label: 'rpm', unit: 'x1000', fmt: (v) => br(v, step < 1 ? 1 : 0), size: mx / step > 10 ? 0.13 : 0.165 });
  const vs = s.vmax > 160 ? 40 : 20; dial(c, 356, 156, 92, s.live.kmh, { max: Math.ceil(s.vmax / vs) * vs, step: vs, minor: 4, label: 'rolos', unit: 'km/h', size: 0.14 });
  const R = s.res, lcd = (i, t, v, u, on = '#7dff5a') => { const x = 480 + (i % 3) * 262, y = 62 + Math.floor(i / 3) * 96; box(c, x, y, 250, 86, { fill: '#050805', stroke: '#565b60', r: 4 }); text(c, t, x + 12, y + 23, { size: 16, font: SANS, color: '#c7ccc9' }); text(c, u, x + 238, y + 23, { size: 15, font: SANS, color: '#8f9693', align: 'right' }); seg7(c, v, x + 236, y + 76, 42, { on, off: 'rgba(120,255,90,.07)', align: 'right' }); };
  lcd(0, s.done ? 'Potência máxima' : 'Potência', br(s.done ? R.cv : s.live.cv, 1).replace('.', ''), 'cv'); lcd(1, s.done ? 'Torque máximo' : 'Torque', br(s.done ? R.nm : s.live.nm, 1).replace('.', ''), 'Nm'); lcd(2, 'Ar/combustível', br(s.done ? R.afr : s.live.afr, 1), 'no escape');
  lcd(3, s.done ? 'Máxima nas rodas' : 'Nas rodas', br(s.done ? R.w : s.live.w, 1).replace('.', ''), 'cv', '#ffcf3d'); lcd(4, s.turbo ? 'Pressão do turbo' : 'Temperatura do óleo', s.turbo ? br(s.done ? R.bar : Math.max(0, s.live.bar), 2) : br(s.live.oil), s.turbo ? 'bar' : '°C', '#ffcf3d'); lcd(5, 'Velocidade nos rolos', br(s.done ? R.kmh : s.live.kmh), 'km/h', '#ffcf3d');
  /* a folha */
  box(c, 16, 262, W - 32, H - 278, { fill: '#fdfdfb' }); const K = { paper: '#fdfdfb', fine: '#eceeef', grid: '#c4c9cd', frame: '#6d7479', ink: '#33383c', minor: 5, cv: '#c81420', nm: '#1550c4', cvOld: '#e3a3a6', nmOld: '#a3b8e4', size: 15, font: SANS, w: 3, pinInk: '#111', pinBack: 'rgba(253,253,251,.9)', tip: 'rgba(255,255,255,.96)', tipInk: '#111' }, T = strips(s), sh = 62, top = 298, bot = H - 60, gh = bot - top - T.length * (sh + 16);
  line(c, [[84, 283], [110, 283]], K.cv, 4); text(c, 'Potência (cv)', 118, 289, { size: 16, font: SANS, color: '#222' }); line(c, [[240, 283], [266, 283]], K.nm, 4); text(c, 'Torque (Nm)', 274, 289, { size: 16, font: SANS, color: '#222' }); if (s.old) text(c, `Tracejado: ${s.oldName}`, 400, 289, { size: 15, font: SANS, color: '#666', max: 380 });
  text(c, `Correção DIN 70020: ${br(s.amb.k, 3)}   ${br(s.amb.t, 1)} °C   ${br(s.amb.p)} hPa   ${br(s.amb.h)}%   alisamento ${s.smooth}`, 1248, 289, { size: 15, font: SANS, color: '#555', align: 'right' });
  curves(c, { x: 84, y: top, w: 1164, h: gh }, s, { ...K, xl: false }); T.forEach((o, i) => { const y = top + gh + 16 + i * (sh + 16); strip(c, { x: 84, y, w: 1164, h: sh }, s, o.key, { ...K, size: 13 }, { ...o, color: i ? '#7a3cc0' : '#0c8a3a', old: '#bbb', xl: i === T.length - 1 }); text(c, o.name, 92, y + 17, { size: 14, font: SANS, color: '#333', weight: 600 }); });
  text(c, 'giro do motor, x1000 rpm', 666, H - 22, { size: 14, font: SANS, color: '#555', align: 'center' });
}

/* ================= bancada: aparelho alemao ================= */
export function bancada(c, s) {
  box(c, 0, 0, W, H, { fill: '#9fb0c2' }); box(c, 0, 0, W, 46, { fill: grad(c, 0, 0, 0, 46, '#2d4f86', '#18315c') }); text(c, 'Medição de potência', W / 2, 32, { size: 24, font: SANS, color: '#fff', weight: 600, align: 'center' }); text(c, s.clock, 1258, 31, { size: 17, font: SANS, color: '#cfdcf2', align: 'right' }); text(c, `Ensaio ${s.n}`, 22, 31, { size: 17, font: SANS, color: '#cfdcf2' });
  const pane = (x, y, w, h, t) => { box(c, x, y, w, h, { fill: '#d5dee8', stroke: '#6d8098' }); if (t) { box(c, x, y, w, 28, { fill: '#7f95b0' }); text(c, t, x + 10, y + 20, { size: 16, font: SANS, color: '#fff', weight: 600 }); } }, ink = '#12202f', R = s.res;
  const K = { paper: '#fffdf4', fine: '#f1e6c4', grid: '#ddc98a', frame: '#9c8a4e', ink: '#3c3520', minor: 5, cv: '#d11a26', nm: '#e08a00', wheel: '#1e55c8', loss: '#1c8f3c', cvOld: '#e4a9ab', nmOld: '#edcd92', size: 15, font: SANS, w: 3, pinInk: '#111', pinBack: 'rgba(255,253,244,.92)', tip: 'rgba(255,255,255,.97)', tipInk: '#111' };
  pane(16, 60, 800, 610); box(c, 24, 68, 784, 594, { fill: '#fffdf4' }); let lx = 84; for (const [t, k] of [['P-Norma', K.cv], ['P-Roda', K.wheel], ...(s.done ? [['P-Perda', K.loss]] : []), ['Torque', K.nm]]) { line(c, [[lx, 87], [lx + 24, 87]], k, 4); lx += 34 + text(c, t, lx + 30, 93, { size: 16, font: SANS, color: '#222' }) + 24; } if (s.old) text(c, `Tracejado: ${s.oldName}`, 796, 93, { size: 14, font: SANS, color: '#666', align: 'right', max: 280 });
  curves(c, { x: 84, y: 106, w: 710, h: 502 }, s, K); text(c, 'giro, x1000 rpm', 440, 652, { size: 15, font: SANS, color: '#555', align: 'center' }); text(c, 'cv e Nm', 34, 98, { size: 13, font: SANS, color: '#555' });
  /* tabela */
  const row = (x, y, w, t, v, u, k) => { if (k) box(c, x + 10, y - 13, 12, 12, { fill: k }); text(c, t, x + (k ? 30 : 10), y, { size: 17, font: SANS, color: ink }); box(c, x + w - 168, y - 18, 112, 25, { fill: '#f7fafd', stroke: '#8fa2b8' }); text(c, v, x + w - 64, y, { size: 18, font: SANS, color: ink, align: 'right', weight: 600 }); text(c, u, x + w - 50, y, { size: 15, font: SANS, color: '#3d4f63' }); };
  pane(832, 60, 432, 346, 'Potência'); const L = s.live, f = s.done && R;
  [['P-Norma', br(f ? R.cv : L.cv, 1), 'cv', K.cv], ['P-Motor', br((f ? R.cv : L.cv) / s.amb.k, 1), 'cv'], ['P-Roda', br(f ? R.w : L.w, 1), 'cv', K.wheel], ['P-Perda', f ? br(R.loss, 1) : '–', 'cv', K.loss], ['Potência a', f ? br(R.cvRpm) : br(L.rpm), 'rpm'], ['Torque', br(f ? R.nm : L.nm, 1), 'Nm', K.nm], ['Torque a', f ? br(R.nmRpm) : br(L.rpm), 'rpm'], [s.turbo ? 'Pressão máx.' : 'Giro máx.', s.turbo ? br(f ? R.bar : L.bar, 2) : f ? br(R.rpm) : br(L.rpm), s.turbo ? 'bar' : 'rpm'], ['Vel. máx. nos rolos', br(f ? R.kmh : L.kmh, 1), 'km/h']].forEach((r, i) => row(832, 118 + i * 33, 432, ...r));
  pane(832, 420, 432, 162, 'Ambiente'); [['Temperatura', br(s.amb.t, 1), '°C'], ['Umidade', br(s.amb.h, 1), '%'], ['Pressão do ar', br(s.amb.p, 1), 'hPa'], ['Correção DIN 70020', br(s.amb.k, 3), '']].forEach((r, i) => row(832, 476 + i * 31, 432, ...r));
  /* rodape: carro e barras */
  pane(832, 596, 432, 74); text(c, s.car, 842, 626, { size: 20, font: SANS, color: ink, weight: 600, max: 410 }); text(c, `${s.spec}. ${s.parts}`, 842, 654, { size: 15, font: SANS, color: '#33455a', max: 410 });
  pane(16, 684, 1248, 100); const bar = (x, w, t, v, lab, k, red) => { text(c, t, x, 712, { size: 16, font: SANS, color: ink }); text(c, lab, x + w, 712, { size: 18, font: SANS, color: ink, align: 'right', weight: 600 }); box(c, x, 722, w, 24, { fill: '#33414f', stroke: '#1b2632' }); for (let i = 0; i < 40; i++) if (i / 40 < v) box(c, x + 2 + i * (w - 3) / 40, 725, (w - 3) / 40 - 2, 18, { fill: red && i > 35 ? '#e8462a' : k }); };
  bar(34, 372, 'Giro', L.rpm / s.L, `${br(L.rpm)} rpm`, '#3fc75a', true); bar(436, 300, 'Rolos', L.kmh / s.vmax, `${br(L.kmh, 1)} km/h`, '#3fc75a'); bar(766, 210, 'Carga', L.foot, `${br(L.foot * 100)}%`, '#f0b429'); text(c, s.done ? 'Medição concluída' : s.msg, 34, 772, { size: 17, font: SANS, color: '#12316b', weight: 600 });
  box(c, 1000, 698, 248, 72, { fill: s.phase === 'puxada' ? '#c81e28' : s.done ? '#1f8a3c' : '#5b728e' }); text(c, s.phase === 'puxada' ? 'Acelerando' : s.done ? 'Pronto' : 'Aguarde', 1124, 744, { size: 28, font: SANS, color: '#fff', weight: 600, align: 'center' });
}

/* ================= fosforo ================= */
export function fosforo(c, s) {
  box(c, 0, 0, W, H, { fill: '#020a05' }); const G = '#5dff8f', d = '#2f9c57', q = '#164d2b', F = { font: MONO, color: G }, R = s.res, K = { grid: '#0f3a20', fine: '#0a2614', frame: '#2f9c57', ink: '#46c274', minor: 5, cv: '#b6ffce', nm: '#3fdc74', nmDash: [12, 7], cvOld: '#1d6a3a', nmOld: '#1d6a3a', size: 16, font: MONO, glow: 16, w: 3, pinInk: '#d5ffe2', pinBack: '#020a05', tip: '#04130a', tipInk: G };
  const row = (x, y, a, b, w = 330) => { text(c, a, x, y, { ...F, size: 19, color: d }); const l = c.measureText(a).width; c.font = `400 19px ${MONO}`; const r = c.measureText(b).width; text(c, '.'.repeat(Math.max(0, Math.floor((w - l - r) / 10.45) - 2)), x + l + 8, y, { ...F, size: 19, color: q }); text(c, b, x + w, y, { ...F, size: 19, align: 'right', glow: G }); };
  text(c, 'DINAMOMETRO DE ROLO', 40, 52, { ...F, size: 26, glow: G }); text(c, `ENSAIO ${String(s.n).padStart(3, '0')}  ${s.clock}`, 1240, 52, { ...F, size: 20, align: 'right', color: d }); text(c, `> ${s.car}, ${s.spec}`.toUpperCase(), 40, 84, { ...F, size: 19, color: d, max: 1200 });
  curves(c, { x: 96, y: 112, w: 760, h: 500 }, s, K); text(c, '— POTENCIA (CV)', 110, 136, { ...F, size: 16, color: K.cv }); text(c, '- - TORQUE (NM)', 290, 136, { ...F, size: 16, color: K.nm }); text(c, 'X1000 RPM', 856, 660, { ...F, size: 15, color: d, align: 'right' }); if (s.old) text(c, `FRACO: ${s.oldName}`.toUpperCase(), 96, 660, { ...F, size: 15, color: d, max: 560 });
  const L = s.live, f = s.done && R; text(c, f ? 'PICO' : 'AGORA', 900, 136, { ...F, size: 18, color: d }); seg7(c, br(f ? R.cv : L.cv).replace('.', ''), 1150, 220, 74, { on: K.cv, off: false, align: 'right', slant: 0 }); text(c, 'CV', 1240, 220, { ...F, size: 26, align: 'right' }); seg7(c, br(f ? R.nm : L.nm).replace('.', ''), 1150, 320, 74, { on: K.nm, off: false, align: 'right', slant: 0 }); text(c, 'NM', 1240, 320, { ...F, size: 26, align: 'right' });
  [['GIRO', `${br(f ? R.cvRpm : L.rpm)} RPM`], ['RODAS', `${br(f ? R.w : L.w)} CV`], ['ROLOS', `${br(f ? R.kmh : L.kmh)} KM/H`], ['PERDA', f ? `${br(R.lossPct, 1)}%` : '--'], ['AR/COMB', br(f ? R.afr : L.afr, 1)], s.turbo ? ['PRESSAO', `${br(f ? R.bar : L.bar, 2)} BAR`] : ['OLEO', `${br(L.oil)} C`], ['ESCAPE', `${br(L.egt)} C`], ['MARCHA', L.gear < 0 ? 'N' : L.gear + 1], ['CORRECAO', br(s.amb.k, 3)]].forEach(([a, b], i) => row(900, 372 + i * 31, a, String(b), 340));
  const n = 76; text(c, 'RPM', 40, 712, { ...F, size: 19, color: d }); for (let i = 0; i < n; i++) box(c, 96 + i * 15.1, 692, 10, 26, { fill: i / n < L.rpm / s.L ? (i > n * 0.9 ? '#d5ffe2' : '#3fdc74') : '#0a2614' }); text(c, `${s.done ? 'ENSAIO CONCLUIDO' : s.msg.toUpperCase()}${Math.floor(s.now * 2) % 2 ? ' _' : ''}`, 40, 764, { ...F, size: 21, glow: G }); text(c, `SALA ${br(s.amb.t, 1)} C  ${br(s.amb.p)} HPA  ${br(s.amb.h)}%`, 1240, 764, { ...F, size: 17, color: d, align: 'right' });
  scan(c, W, H);
}
export function scan(c, w, h) { c.fillStyle = 'rgba(0,0,0,.20)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.6); const v = c.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = v; c.fillRect(0, 0, w, h); }

export const DYNO_SKINS = [
  { id: 'racha', name: 'Notebook do racha', note: 'Como no filme de 2001', draw: racha, plot: { x: 810, w: 452 } },
  { id: 'underground', name: 'Garagem underground', note: 'Como no jogo de 2004', draw: underground, plot: { x: 104, w: 706 } },
  { id: 'rolo', name: 'Rolo americano', note: 'Papel branco e ponteiros', draw: rolo, plot: { x: 84, w: 1164 } },
  { id: 'bancada', name: 'Bancada alemã', note: 'Perdas e tabela de norma', draw: bancada, plot: { x: 84, w: 710 } },
  { id: 'fosforo', name: 'Fósforo verde', note: 'Osciloscópio antigo', draw: fosforo, plot: { x: 96, w: 760 } }
];
