/*
 * timer-skins.js - as telas do tablet do cronometro, em 960 x 640, a partir do
 * estado montado em timer-view.js.
 *
 *   racha        o notebook do filme de 2001
 *   arrancada    a pista: placar de lampadas, semaforo e o papel do tempo
 *   led          relogio digital de bancada
 *   gps          aparelho de GPS de bolso
 */
import { text, box, line, grad, seg7, bulbs, plot, pin, br, clamp, TAU, UI, SANS, BLACK, MONO } from './kit.js';

export const W = 960, H = 640;
export const clockText = (t) => (t >= 60 ? `${Math.floor(t / 60)}:${br(t % 60, 2).padStart(5, '0')}` : br(t, 2));
const sec = (m) => (m ? clockText(m.t) : '–'), kmh = (v) => `${br(v)} km/h`;

/** velocidade contra o tempo, com as trocas e as marcas */
function curve(c, b, s, k) {
  const P = s.pts, y = (a) => a.map((p) => [p.t, p.v]), g = plot(c, b, { ...k, x0: 0, x1: s.x1, xs: s.xs, y0: 0, y1: s.y1, ys: s.ys, xf: (v) => br(v, s.xs % 1 ? 1 : 0), series: [s.old && { pts: y(s.old), color: k.dim, w: 2, dash: [7, 6] }, { pts: y(P), color: k.color, w: k.w || 3.5, glow: k.glow, fill: k.fill }].filter(Boolean) });
  const at = (t) => { let i = P.findIndex((p) => p.t >= t); if (i < 0) i = P.length - 1; return P[i]; };
  if (s.run) for (const h of s.run.shifts) { const x = g.X(h.t), yy = g.Y(h.v); line(c, [[x, yy - 9], [x, yy + 9]], k.ink, 1.5); if (b.w > 300 && s.run.shifts.length < 9) text(c, `${h.to + 1}ª`, x + 4, yy + 24, { size: (k.size || 14), font: k.font, color: k.ink, italic: k.italic }); }
  let lx = -1e9; for (const r of s.rows) { const m = s.marks[r.id]; if (!m || !r.main) continue; const x = g.X(m.at); pin(c, g, m.at, m.v, Math.abs(x - lx) > 50 ? r.name.replace('0–', '') : '', { color: k.mark || k.color, ring: k.paper || '#000', ink: k.pinInk || k.ink, size: (k.size || 14) + 1, font: k.font, back: k.pinBack, italic: k.italic }); lx = x; }
  if (s.probe && P.length) { const p = at(s.probe), x = g.X(p.t), rows = [`${br(p.t, 2)} s`, kmh(p.v), `${br(p.d)} m`, `${br(p.rpm)} rpm, ${p.gear + 1}ª`, `${br(p.g, 2)} g`], w = 142, h = 22 * rows.length + 12, bx = x + 12 + w > b.x + b.w ? x - 12 - w : x + 12, by = b.y + b.h - h - 8; line(c, [[x, b.y], [x, b.y + b.h]], k.ink, 1); box(c, bx, by, w, h, { fill: k.tip || 'rgba(0,0,0,.86)', stroke: k.grid, r: 4 }); rows.forEach((t, i) => text(c, t, bx + 10, by + 23 + i * 22, { size: 15, font: k.font, color: k.tipInk || '#fff', weight: i ? 400 : 600 })); }
  return g;
}
/** diferenca para a passada anterior */
const delta = (s, id) => { const a = s.marks[id], b = s.oldMarks && s.oldMarks[id]; if (!a || !b) return null; const d = a.t - b.t; if (Math.abs(d) < 0.005) return null; return { good: d < 0, t: `${d < 0 ? '−' : '+'}${br(Math.abs(d), 2)}` }; };

/* ================= racha ================= */
function tube(c, x, y, w, h, k, name, foot) {
  box(c, x, y, w, 26, { fill: '#e9edf5' }); text(c, name, x + w / 2, y + 19, { size: 14.5, font: BLACK, color: '#0a0d18', align: 'center' }); box(c, x, y + 30, w, h - 30, { fill: '#01040f', stroke: '#2a49b8' });
  const Y = y + 40, T = h - 78, up = T * k; for (let i = 0; i < 2; i++) { const z = (w - 28) / 2, q = x + 11 + i * (z + 6); box(c, q, Y, z, T, { fill: grad(c, q, 0, q + z, 0, '#050d33', '#12308a', '#050d33') }); if (k > 0) box(c, q, Y + T - up, z, up, { fill: grad(c, q, 0, q + z, 0, '#0a4fd6', '#5fe0ff', '#eafcff', '#36a8ff', '#0a3fbf') }); }
  c.strokeStyle = 'rgba(1,4,15,.75)'; c.lineWidth = 2; c.beginPath(); for (let v = 1; v < 12; v++) { c.moveTo(x + 10, Y + T * v / 12); c.lineTo(x + w - 10, Y + T * v / 12); } c.stroke(); box(c, x + 6, y + h - 31, w - 12, 25, { fill: k >= 1 ? '#c3182b' : '#0b1d63' }); text(c, foot, x + w / 2, y + h - 13, { size: 15, color: '#fff', align: 'center', weight: 600 });
}
export function racha(c, s) {
  box(c, 0, 0, W, H, { fill: '#01020a' }); const blue = '#2a49b8', ink = '#dfe7ff', dim = '#8ea4e6', off = 'rgba(90,130,255,.10)', pane = (x, y, w, h) => box(c, x, y, w, h, { fill: '#020618', stroke: blue });
  box(c, 0, 0, W, 42, { fill: '#0a1026' }); const lcd = (x, w, t) => { box(c, x, 7, w, 28, { fill: '#02061c', stroke: '#5a76d8' }); text(c, t, x + 9, 27, { size: 16.5, font: MONO, color: '#9ed8ff', max: w - 16 }); }; lcd(12, 104, s.clock); lcd(122, 66, `#${String(s.n).padStart(3, '0')}`); lcd(194, 440, s.car); lcd(640, 308, (s.mode === 'auto' ? 'AUTOMATICO, ' : 'MANUAL, ') + s.goalName.toUpperCase());
  s.stages.forEach(([a, b], i) => tube(c, 12 + i * 92, 52, 86, 284, clamp((s.vmax - a) / (b - a), 0, 1), `ETAPA ${i + 1}`, `${a}–${b}`));
  pane(290, 52, 658, 160); seg7(c, s.time, 924, 190, 112, { on: s.done ? '#ffd23a' : '#45d6ff', off, align: 'right' }); text(c, s.head, 308, 84, { size: 22, color: ink, weight: 600 }); text(c, s.msg, 308, 110, { size: 16.5, color: dim, max: 330 });
  if (s.mode === 'auto') for (let i = 0; i < 4; i++) { const on = s.phase === 'luzes' ? s.lights > i : s.green && i === 3, k = i === 3 ? '#4dff5e' : '#ffb52e'; c.beginPath(); c.arc(324 + i * 40, 172, 13, 0, TAU); c.fillStyle = on ? k : '#0a1540'; if (on) { c.shadowColor = k; c.shadowBlur = 20; } c.fill(); c.shadowBlur = 0; c.strokeStyle = '#4a6df0'; c.lineWidth = 1.5; c.stroke(); }
  [['km/h', br(s.live.kmh), 230], ['marcha', s.live.gear < 0 ? 'N' : String(s.live.gear + 1), 116], ['rpm', br(s.live.rpm).replace('.', ''), 300]].reduce((x, [u, v, w]) => { pane(x, 220, w, 116); text(c, u, x + 14, 246, { size: 16.5, color: dim }); seg7(c, v, x + w - 14, 324, 62, { on: '#e9f1ff', off, align: 'right' }); return x + w + 6; }, 290);
  pane(12, 344, 520, 284); text(c, 'Velocidade, km/h', 28, 366, { size: 15, color: dim }); curve(c, { x: 62, y: 376, w: 456, h: 214 }, s, { paper: '#020618', fine: 'rgba(42,73,184,.22)', grid: 'rgba(70,105,225,.55)', frame: '#4a6df0', ink: '#b9c8f6', minor: 2, color: '#2fd0ff', dim: '#3b7f9c', mark: '#ff5b2e', glow: 10, size: 14, pinInk: '#fff', pinBack: 'rgba(2,6,24,.85)' }); text(c, 'segundos', 518, 366, { size: 15, color: dim, align: 'right' });
  pane(540, 344, 408, 284); s.rows.slice(0, 12).forEach((r, i) => { const x = 552 + (i % 2) * 198, y = 352 + Math.floor(i / 2) * 45, m = s.marks[r.id], hot = s.last === r.id && s.lastAge < 1.2; box(c, x, y, 190, 40, { fill: hot ? '#c3182b' : m ? '#0b1d63' : '#050b26' }); text(c, r.name, x + 9, y + 27, { size: 16.5, color: m ? '#fff' : dim }); text(c, sec(m), x + 181, y + 28, { size: 22, color: m ? '#fff' : '#4a5fa8', align: 'right', weight: 600 }); });
  if (s.flash) { c.save(); c.translate(610, 132); c.rotate(-0.03); box(c, -270, -58, 540, 116, { fill: Math.floor(s.now * 7) % 2 ? '#ff5a22' : '#b8d13a' }); text(c, s.flash, 0, 20, { size: 54, font: BLACK, color: '#120403', align: 'center' }); c.restore(); }
}

/* ================= arrancada ================= */
export function arrancada(c, s) {
  box(c, 0, 0, W, H, { fill: grad(c, 0, 0, 0, H, '#0a0f1c', '#131a22', '#0d0f10') }); for (const x of [90, 480, 870]) { const g = c.createRadialGradient(x, -20, 4, x, -20, 420); g.addColorStop(0, 'rgba(255,240,200,.30)'); g.addColorStop(1, 'rgba(255,240,200,0)'); box(c, 0, 0, W, 420, { fill: g }); }
  const board = (x, w, t, v, u) => { box(c, x, 14, w, 168, { fill: '#0c0a07', stroke: '#4b4f53', r: 6, lw: 4 }); text(c, t, x + 18, 42, { size: 17, color: '#e8e4d8', weight: 600 }); text(c, u, x + w - 18, 42, { size: 17, color: '#a9a596', align: 'right' }); bulbs(c, v, x + w - 20, 166, 108, { align: 'right', off: '#241c10' }); };
  board(16, 490, s.head, s.time.replace(':', '-'), 'segundos'); board(522, 422, s.done ? 'Velocidade final' : 'Velocidade', br(s.done && s.run ? s.run.pts.at(-1).v : s.live.kmh), 'km/h');
  /* semaforo */
  box(c, 30, 196, 124, 430, { fill: '#17191b', stroke: '#33373a', r: 10, lw: 2 }); const lamp = (y, k, on, r = 24) => { for (const x of [62, 122]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = on ? k : '#2a2c2e'; if (on) { c.shadowColor = k; c.shadowBlur = 34; } c.fill(); c.shadowBlur = 0; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.34, 0, TAU); c.fillStyle = `rgba(255,255,255,${on ? 0.55 : 0.08})`; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } };
  const st = s.mode === 'auto' ? ['linha', 'luzes', 'valendo'].includes(s.phase) : s.phase === 'armado' || s.phase === 'valendo'; lamp(226, '#ffe9a8', st, 15); lamp(264, '#ffe9a8', st, 15); for (let i = 0; i < 3; i++) lamp(322 + i * 58, '#ffae1f', s.phase === 'luzes' && s.lights > i); lamp(498, '#39e34d', s.green); lamp(562, '#ff2d22', s.phase === 'livre'); text(c, st ? 'na linha' : '', 92, 612, { size: 15, color: '#c9c5b8', align: 'center' });
  /* grafico */
  box(c, 170, 196, 430, 430, { fill: '#0b0d0e', stroke: '#33373a', r: 6 }); text(c, s.msg, 186, 224, { size: 18, color: '#ffcf6a', weight: 600, max: 400 }); curve(c, { x: 224, y: 244, w: 360, h: 290 }, s, { grid: '#25292c', frame: '#4b5155', ink: '#b9b5a8', color: '#ffb52e', dim: '#7a5f2c', mark: '#fff3c9', glow: 8, size: 14, pinInk: '#fff', pinBack: 'rgba(11,13,14,.85)', paper: '#0b0d0e' }); text(c, 'velocidade (km/h) por tempo (s)', 404, 574, { size: 15, color: '#8f8b80', align: 'center' }); const n = 30; for (let i = 0; i < n; i++) box(c, 224 + i * 12.05, 590, 9, 20, { fill: i / n < s.live.rpm / s.L ? (i > n * 0.88 ? '#ff2d22' : '#ffb52e') : '#201c14' });
  /* papel */
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18; box(c, 618, 196, 324, 438, { fill: '#f6f3e8' }); c.restore(); const T = (t, y, o) => text(c, t, 780, y, { font: MONO, color: '#23211c', align: 'center', size: 16, ...o }); T('PISTA DE ARRANCADA', 224, { size: 19, weight: 600 }); T(`passada ${s.n}   ${s.dateShort}`, 246, { size: 15 }); T(s.car, 270, { max: 296, weight: 600 }); T('- '.repeat(17), 288, { size: 14, color: '#8a867a' });
  const R = s.rows, dy = Math.min(26, 306 / R.length); R.forEach((r, i) => { const y = 310 + i * dy, m = s.marks[r.id]; text(c, r.name, 634, y, { font: MONO, size: 17, color: '#23211c' }); text(c, m ? sec(m) : '....', 824, y, { font: MONO, size: 17, color: m ? '#111' : '#aaa698', align: 'right', weight: 600 }); if (m && (r.d || r.from)) text(c, r.d ? `${br(m.v)} km/h` : '', 928, y, { font: MONO, size: 15, color: '#4a463c', align: 'right' }); });
}

/* ================= led ================= */
export function led(c, s) {
  box(c, 0, 0, W, H, { fill: grad(c, 0, 0, 0, H, '#c9cccf', '#a4a8ab', '#8b8f92') }); c.globalAlpha = 0.10; for (let y = 0; y < H; y += 2) { c.fillStyle = (y * 7919) % 5 < 2 ? '#fff' : '#000'; c.fillRect(0, y, W, 1); } c.globalAlpha = 1; for (const [x, y] of [[20, 20], [940, 20], [20, 620], [940, 620]]) { c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fillStyle = grad(c, x, y - 8, x, y + 8, '#eee', '#666'); c.fill(); line(c, [[x - 5, y - 5], [x + 5, y + 5]], '#333', 2); }
  const well = (x, y, w, h) => box(c, x, y, w, h, { fill: '#0a0202', stroke: '#3a3d40', r: 8, lw: 3 }), pl = { font: SANS, size: 16, color: '#1a1c1e', weight: 600 }, red = '#ff2a16', off = 'rgba(255,50,25,.075)';
  text(c, s.car, 40, 30, { ...pl, size: 18, max: 560 }); text(c, s.mode === 'auto' ? `Automático, ${s.goalName}` : 'Manual', 920, 30, { ...pl, align: 'right' }); well(36, 42, 888, 222); seg7(c, s.time, 896, 240, 174, { on: red, off, align: 'right' }); text(c, s.head, 62, 80, { font: SANS, size: 21, color: '#ff8a78', weight: 600 }); text(c, s.msg, 62, 108, { font: SANS, size: 16, color: '#c06a5e', max: 300 }); if (s.mode === 'auto') for (let i = 0; i < 4; i++) { const on = s.green ? i === 3 : s.lights > i, k = i === 3 ? '#4dff5e' : '#ffb52e'; c.beginPath(); c.arc(74 + i * 34, 232, 10, 0, TAU); c.fillStyle = on ? k : '#2a0e0a'; if (on) { c.shadowColor = k; c.shadowBlur = 16; } c.fill(); c.shadowBlur = 0; }
  const R = s.rows.slice(0, 12); R.forEach((r, i) => { const x = 36 + (i % 4) * 150, y = 276 + Math.floor(i / 4) * 88, m = s.marks[r.id], hot = s.last === r.id && s.lastAge < 1.2; text(c, r.name, x + 6, y + 17, pl); well(x, y + 23, 142, 54); seg7(c, m ? sec(m).replace(':', '-') : '--,--', x + 132, y + 68, 34, { on: hot ? '#fff2c0' : m ? '#ffa51f' : 'rgba(255,165,31,.28)', off: 'rgba(255,165,31,.06)', align: 'right', glow: !!m }); });
  well(640, 299, 284, 230); curve(c, { x: 684, y: 316, w: 228, h: 178 }, s, { grid: 'rgba(120,255,140,.14)', frame: 'rgba(120,255,140,.35)', ink: '#7fd98f', color: '#7dff8d', dim: '#3a7a45', mark: '#e9ffea', glow: 8, size: 13, pinInk: '#e9ffea', pinBack: 'rgba(10,2,2,.8)', paper: '#050a06' }); text(c, 'km/h por segundo', 646, 293, pl);
  [['km/h', br(s.live.kmh), 200, 36], ['marcha', s.live.gear < 0 ? 'N' : String(s.live.gear + 1), 100, 250]].forEach(([u, v, w, x]) => { text(c, u, x + 6, 556, pl); well(x, 562, w, 62); seg7(c, v, x + w - 12, 614, 42, { on: red, off, align: 'right' }); }); text(c, `${br(s.live.rpm)} rpm`, 368, 556, pl); well(362, 562, 562, 62); const n = 34; for (let i = 0; i < n; i++) { const on = i / n < s.live.rpm / s.L, k = i > n * 0.88 ? '#ff2a16' : i > n * 0.7 ? '#ffd23a' : '#45ff5a'; c.beginPath(); c.arc(382 + i * 15.9, 593, 6, 0, TAU); c.fillStyle = on ? k : '#1d1210'; if (on) { c.shadowColor = k; c.shadowBlur = 12; } c.fill(); c.shadowBlur = 0; }
}

/* ================= gps ================= */
export function gps(c, s) {
  const bg = '#0d1114', card = '#171c21', edge = '#262e35', ink = '#f1f5f7', dim = '#93a0aa', acc = '#1fb6a6', F = { font: SANS };
  box(c, 0, 0, W, H, { fill: bg }); text(c, s.car, 24, 38, { ...F, size: 22, color: ink, weight: 600, max: 560 }); text(c, `${s.spec}, ${s.parts}`, 24, 62, { ...F, size: 15.5, color: dim, max: 560 }); text(c, s.clock.slice(0, 5), 936, 36, { ...F, size: 17, color: dim, align: 'right' }); for (let i = 0; i < 4; i++) box(c, 846 + i * 8, 36 - 5 - i * 3, 5, 5 + i * 3, { fill: acc, r: 1 }); text(c, `passada ${s.n}`, 936, 62, { ...F, size: 15.5, color: dim, align: 'right' });
  box(c, 16, 78, 560, 172, { fill: card, r: 12 }); text(c, s.head, 38, 112, { ...F, size: 20, color: dim }); text(c, s.time, 35, 200, { ...F, size: 98, color: ink, weight: 600 }); const w = (c.font = `600 98px ${SANS}`, c.measureText(s.time).width); text(c, 's', 45 + w, 200, { ...F, size: 34, color: dim }); text(c, s.msg, 38, 238, { ...F, size: 16.5, color: s.done ? acc : dim, weight: 600 }); text(c, br(s.live.kmh), 552, 160, { ...F, size: 46, color: ink, align: 'right', weight: 600 }); text(c, 'km/h', 552, 182, { ...F, size: 15.5, color: dim, align: 'right' }); text(c, `${s.live.gear < 0 ? 'N' : `${s.live.gear + 1}ª`}  ${br(s.live.g, 2)} g`, 552, 214, { ...F, size: 17, color: dim, align: 'right' });
  if (s.mode === 'auto' && ['linha', 'luzes'].includes(s.phase)) for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(390 + i * 40, 112, 12, 0, TAU); c.fillStyle = s.lights > i ? (i === 3 ? '#35d06a' : '#f5a524') : edge; c.fill(); }
  box(c, 16, 262, 560, 362, { fill: card, r: 12 }); text(c, 'Velocidade, km/h', 38, 290, { ...F, size: 15.5, color: dim }); if (s.old) text(c, 'tracejado: anterior', 556, 290, { ...F, size: 14.5, color: dim, align: 'right' }); const K = { grid: edge, ink: dim, font: SANS, size: 14.5, color: '#338ced', dim: '#5b6b78', mark: '#e76624', fill: 'rgba(51,140,237,.10)', w: 3, pinInk: ink, pinBack: card, paper: card, tip: '#0d1114' }; curve(c, { x: 72, y: 304, w: 486, h: 188 }, s, { ...K, xl: false });
  text(c, 'Aceleração, g', 38, 520, { ...F, size: 15.5, color: dim }); const top = Math.max(1, Math.ceil(Math.max(0.5, ...s.pts.map((p) => p.g)) * 2) / 2); plot(c, { x: 72, y: 530, w: 486, h: 62 }, { ...K, x0: 0, x1: s.x1, xs: s.xs, y0: 0, y1: top, ys: top, yf: (v) => br(v, 1), series: [{ pts: s.pts.map((p) => [p.t, Math.max(0, p.g)]), color: '#e76624', w: 2.5 }] });
  box(c, 592, 78, 352, 546, { fill: card, r: 12 }); const dy = Math.min(48, 530 / s.rows.length); s.rows.forEach((r, i) => { const y = 78 + 8 + i * dy, m = s.marks[r.id], d = delta(s, r.id), mid = y + dy / 2 + 7; if (s.last === r.id && s.lastAge < 1.2) box(c, 596, y, 344, dy, { fill: 'rgba(31,182,166,.24)', r: 8 }); if (i) line(c, [[610, y], [926, y]], edge, 1); text(c, r.name, 612, mid, { ...F, size: 18, color: m ? ink : dim, weight: r.main ? 600 : 400 }); if (m && r.d) text(c, kmh(m.v), 702, mid, { ...F, size: 14.5, color: dim }); if (d) text(c, d.t, 846, mid, { ...F, size: 15, color: d.good ? '#45d483' : '#f07f77', align: 'right' }); text(c, sec(m), 926, mid, { ...F, size: 21, color: m ? ink : '#4d5963', align: 'right', weight: 600 }); });
}

export const TIMER_SKINS = [
  { id: 'racha', name: 'Notebook do racha', note: 'Como no filme de 2001', draw: racha, plot: { x: 62, w: 456 } },
  { id: 'arrancada', name: 'Placar de arrancada', note: 'Lâmpadas, semáforo e papel', draw: arrancada, plot: { x: 224, w: 360 } },
  { id: 'led', name: 'Relógio digital', note: 'Alumínio e LED vermelho', draw: led, plot: { x: 684, w: 228 } },
  { id: 'gps', name: 'GPS de bolso', note: 'Aparelho moderno', draw: gps, plot: { x: 72, w: 486 } }
];
