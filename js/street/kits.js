/*
 * kits.js - monta o desenho de lado: o carro, as pecas encaixadas nele, faixas
 * e vinil. Nada tem posicao fixa: tudo se mede pelas rodas, pela saia, pela
 * tampa traseira e pelo capo daquela carroceria.
 */
import { CODE, PART } from './stack.js';
import { hex } from './paint.js';
import { BODIES, TINTED } from './data.js';

const isPaint = (r, g, b) => g - Math.max(r, b) > 14, LUM = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
const ML = 18, MR = 14, MT = 52;   // folga para asa, blower, lip e ponteira

/* capos desenhados aqui, ponto a ponto: P p q = lataria clara, media e escura; M m d k = metal claro, medio, escuro e preto */
const INK = { P: [132, 0], p: [100, 0], q: [62, 0], k: [[18, 17, 22]], d: [[56, 58, 66]], m: [[128, 132, 142]], M: [[214, 218, 226]], r: [[196, 34, 40]] };
const HOOD = {
  tomada: ['................PPPPPP...', '..........PPPPPPppppkkP..', '.....PPPPPpppppppppkkkk..', '..PPPppppppppppppqqkkkkP.', 'PPpppppppppppqqqqqqqkkqqP'],
  cowl: ['..PPPPPPPPPPPPP..............', '.kkppppppppppppPPPPPPP.......', 'kkkkqppppppppppppppppPPPPP...', 'kkkkqqqqqqpppppppppppppppPPPP'],
  ram: ['............PPPPPPPPP..', '.......PPPPPppppppppkk.', '....PPPppppppppppppkkkk', '..PPppppppppppppppqkkkk', '.Ppppppppppppppppqqkkkk', 'Pppppqqqqqqqqqqqqqqqkkq'],
  grelhas: ['...PP...PP...PP...PP....', '.PPpk.PPpk.PPpk.PPpk....', 'PpqkkPpqkkPpqkkPpqkkPPPP'],
  blower: ['.........MMMMMMMMMM...', '........MrrrMrrrMrrkM.', '........mkkkmkkkmkkkm.', '.........mmmmmmmmmmm..', '..........dddddddd....', '......MMMMMMMMMMMMMMM.', '.....mmdmdmdmdmdmdmmmM', '.....mdmdmdmdmdmdmdmmm', '.....mmdmdmdmdmdmdmmdd', '.....dddddddddddddddkk', '....mmmmmmmmmmmmmmmmkk', '....dddddddddddddddddk'],
  cornetas: ['MMMM.MMMM.MMMM.MMMM..', '.mM...mM...mM...mM...', '.md...md...md...md...', '.md...md...md...md...', '.mM...mM...mM...mM...', 'dmmddmmmddmmmddmmmdd.', 'kddddddddddddddddddk.']
};
function sketch(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), d = new Uint8ClampedArray(w * h * 4);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = INK[ch]; if (!c) return; const i = (y * w + x) * 4; if (c.length === 2) { d.fill(c[0], i, i + 3); d[i + 3] = CODE.paint; } else { d.set(c[0], i); d[i + 3] = 255; } })); return { w, h, d, ready: true };
}
const GROW = { blower: 1.5, cornetas: 1.3, ram: 1.25, tomada: 1.2, cowl: 1.25, grelhas: 1.2 }, hoods = {};

/** amplia um desenho daqui, sem misturar cores */
function grow(im, k) { const w = Math.round(im.w * k), h = Math.round(im.h * k), o = { w, h, d: new Uint8ClampedArray(w * h * 4) }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y / k | 0) * im.w + (x / k | 0)) * 4; o.d.set(im.d.subarray(s, s + 4), (y * w + x) * 4); } return o; }

/** muda o tamanho de uma peca por media de area e ja separa lataria do resto */
export function resize(im, w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const o = { w, h, d: new Uint8ClampedArray(w * h * 4), ready: true }, kx = im.w / w, ky = im.h / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0, t = 0; const x1 = Math.max((x + 1) * kx, x * kx + 1), y1 = Math.max((y + 1) * ky, y * ky + 1);
    for (let v = y * ky | 0; v < y1 && v < im.h; v++) for (let u = x * kx | 0; u < x1 && u < im.w; u++) { const i = (v * im.w + u) * 4; t++; if (im.d[i + 3] < 128) continue; r += im.d[i]; g += im.d[i + 1]; b += im.d[i + 2]; n++; }
    if (n * 2 < t || !n) continue; const i = (y * w + x) * 4; r /= n; g /= n; b /= n;
    if (isPaint(r, g, b)) { o.d.fill(LUM(r, g, b), i, i + 3); o.d[i + 3] = CODE.paint; } else { o.d[i] = r; o.d[i + 1] = g; o.d[i + 2] = b; o.d[i + 3] = 255; }
  }
  return o;
}

/** abertura do arco de um para-lama: raio de dentro e a linha do centro, no tamanho original */
function archOf(im) {
  const on = (x, y) => im.d[(y * im.w + x) * 4 + 3] > 127, y = Math.round(im.h * 0.86), c = im.w >> 1; let a = c, b = c;
  while (a > 0 && !on(a, y)) a--; while (b < im.w - 1 && !on(b, y)) b++; const r = (b - a - 1) / 2, cx = (a + b) / 2; let top = 0, hit = false; for (let v = 0; v < im.h; v++) { if (on(Math.round(cx), v)) hit = true; else if (hit) { top = v; break; } }
  return { r, cx, cy: top + r };
}

/** parts: { asas, arcos, aero, escapes, vinis } -> listas de { w, h, d } */
export function compose(src, id, look, parts, tip) {
  const meta = BODIES[id], W = src.w + ML + MR, H = src.h + MT, d = new Uint8ClampedArray(W * H * 4), p = new Uint8Array(W * H), b = new Uint8Array(W * H);   // b: ha lataria atras desta peca
  const at = (x, z) => ((H - 1 - z) * W + x) * 4, has = (x, z) => x >= 0 && x < W && z >= 0 && z < H && d[at(x, z) + 3] > 0;
  const wheels = src.wheels.map(([x, r]) => [x + ML, r]), [[bx, br], [fx, fr]] = wheels;

  /* ---- a carroceria ---- */
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const s = (y * src.w + x) * 4; if (src.d[s + 3] < 128) continue; const z = src.h - 1 - y, i = at(x + ML, z); let r = src.d[s], g = src.d[s + 1], b = src.d[s + 2], code = 255;
    if (look.wing !== 'original' && meta.cut) { const [x0, x1, a, c] = meta.cut; if (x >= x0 && x <= x1 && y < a + (c - a) * (x - x0) / (x1 - x0)) continue; }
    if (isPaint(r, g, b)) { r = g = b = LUM(r, g, b); code = CODE.paint; }
    else if (z > src.h * 0.45 && x > src.w * 0.10 && x < src.w * 0.90 && b >= r + 3 && r + g + b < 400 && b < 170) code = CODE.glass;
    else if (x < src.w * 0.16 && z > src.h * 0.3 && r > g + 26 && r > b + 22) code = CODE.lamp;
    else if (x > src.w * 0.86 && z > src.h * 0.25 && z < src.h * 0.72 && r + g + b > 400) code = CODE.lamp;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = code;
  }
  /* sobra do contorno no alto do perfil: vira lataria como a de baixo, senao a beira do capo fica tracejada */
  for (let x = ML; x < ML + src.w; x++) { let t = -1; for (let z = H - 1; z >= 0; z--) if (d[at(x, z) + 3]) { t = z; break; } if (t < 12) continue; const b = at(x, t - 3); if (d[b + 3] !== CODE.paint) continue; for (let k = 0; k < 3; k++) { const i = at(x, t - k); if (d[i + 3] === CODE.paint ? d[i] < d[b] * 0.9 : d[i] + d[i + 1] + d[i + 2] < 190) { d.fill(d[b], i, i + 3); d[i + 3] = CODE.paint; } } }
  const lowest = (a, b) => { let m = 99; for (let x = a | 0; x < b; x++) for (let z = 0; z < 40; z++) if (has(x, z)) { m = Math.min(m, z); break; } return m === 99 ? 4 : m; };
  const top = (x) => { for (let z = H - 1; z >= 0; z--) if (has(x, z) && !p[(H - 1 - z) * W + x]) return z; return -1; };
  const rear = lowest(ML + 2, bx - br - 3), side = lowest(bx + br + 6, fx - fr - 6), nose = lowest(fx + fr + 4, ML + src.w - 3), tail = ML, end = ML + src.w - 1;

  /* x0: coluna da esquerda; z0: altura da base. under: so onde nao ha nada */
  const put = (im, x0, z0, part, under = false) => { x0 = Math.round(x0); z0 = Math.round(z0); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const s = (y * im.w + x) * 4; if (!im.d[s + 3]) continue; const X = x0 + x, z = z0 + im.h - 1 - y; if (X < 0 || X >= W || z < 0 || z >= H || (under && has(X, z))) continue; const i = at(X, z); if (d[i + 3] && !p[i >> 2]) b[i >> 2] = 1; d[i] = im.d[s]; d[i + 1] = im.d[s + 1]; d[i + 2] = im.d[s + 2]; d[i + 3] = im.d[s + 3]; p[i >> 2] = part; } };

  /* peca baixa deita na lataria: a base segue a reta entre as duas pontas dela, e cada coluna
     ainda sobe se a chapa no meio for mais alta */
  const lay = (im, x0, part) => { x0 = Math.round(x0); const a = Math.max(0, top(x0 + 1), top(x0 + 3)), b = Math.max(0, top(x0 + im.w - 2), top(x0 + im.w - 4)), one = { w: 1, h: im.h, d: null }, zs = []; for (let x = 0; x < im.w; x++) zs.push(Math.max(a + (b - a) * x / (im.w - 1), Math.min(top(x0 + x), a + (b - a) * x / (im.w - 1) + 3))); for (let x = 0; x < im.w; x++) { const d = new Uint8ClampedArray(im.h * 4); for (let y = 0; y < im.h; y++) d.set(im.d.subarray((y * im.w + x) * 4, (y * im.w + x) * 4 + 4), y * 4); one.d = d; put(one, x0 + x, zs[x], part, true); } };

  /* ---- escape ---- */
  const E = tip !== null && tip !== undefined && parts.escapes[tip]; let pipe = { x: tail - 1, z: rear + 4, part: 'rear' };
  if (E) {
    const sideways = tip >= 11 && tip <= 15, up = tip === 16 || tip === 17 || tip === 18;
    if (!sideways) for (let z = 2; z < src.h * 0.32; z++) { let first = -1; for (let x = tail; x < tail + 26; x++) if (has(x, z) && d[at(x, z) + 3] === CODE.paint) { first = x; break; } for (let x = tail; x < tail + 13; x++) { const i = at(x, z); if (d[i + 3] === 255 && d[i] + d[i + 1] + d[i + 2] > 190 && Math.abs(d[i] - d[i + 2]) < 40 && (first < 0 || x < first)) d[i + 3] = 0; } }   // a ponteira de fabrica sai
    if (tip === 13 || tip === 14) { const w = (fx - fr) - (bx + br) - 6, im = resize(E, w, E.h * 0.42); put(im, bx + br + 3, Math.max(1, side - 3), PART.side); pipe = { x: bx + br + 3, z: side, part: 'side' }; }
    else if (sideways) { const k = tip === 15 ? 0.56 : 0.44, im = resize(E, E.w * k, E.h * k), x = tip === 15 ? fx - fr - im.w - 3 : bx + br + 5; put(im, x, Math.max(1, side - (tip === 15 ? 0 : 3)), PART.side); pipe = { x, z: side + (tip === 15 ? im.h : 2), part: 'side', up: tip === 15 }; }
    else if (up) { const k = meta.truck ? 1.05 : tip === 16 ? 0.44 : 0.60, im = resize(E, E.w * k, E.h * k), x = meta.truck ? tail + src.w * (id === 'scania-v8' ? 0.50 : 0.56) : tip === 16 ? tail + src.w * (meta.mid ? 0.22 : 0.10) : tail + src.w * 0.70, z = Math.max(4, Math.min(top(Math.round(x + 2)), top(Math.round(x + im.w - 2))) - 3); put(im, x, z, PART.tip, true); pipe = { x: x + 3, z: z + im.h, part: 'up', up: true }; }
    else { const k = tip === 19 ? 0.46 : 0.40, im = resize(E, E.w * k, E.h * k), x = tail - Math.min(9, im.w * 0.42), z = Math.max(1, rear + 1 - (im.h > 15 ? 2 : 0)); put(im, x, z, PART.tip, true); pipe = { x, z: z + im.h * (tip === 19 ? 0.85 : 0.5), part: 'rear' }; }
  }

  /* ---- asa ---- */
  if (typeof look.wing === 'number' && parts.asas[look.wing]) {
    const A = parts.asas[look.wing], k = 0.5 * (meta.truck ? 1.3 : 1), im = resize(A, A.w * k, A.h * k), c = meta.hatch ? tail + meta.hatch + im.w * 0.36 : meta.truck ? fx : tail + 15 + (meta.cut ? 1 : 0), x0 = Math.max(0, Math.round(c - im.w / 2)); let base = 999;
    if ([0, 1, 2, 3, 15, 17, 19].includes(look.wing)) lay(im, x0, PART.wing);
    else { for (let x = x0 + 3; x < x0 + im.w - 3; x++) { const t = top(x); if (t > 20) base = Math.min(base, t); } if (base < 999) put(im, x0, base - 1, PART.wing, true); }
  }
  /* ---- capo, ou a tampa do motor de quem o tem atras ---- */
  const hood = look.hood && HOOD[look.hood] && (hoods[look.hood] = hoods[look.hood] || grow(sketch(HOOD[look.hood]), GROW[look.hood]));
  if (hood && !meta.truck) { const c = tail + src.w * (meta.mid ? 0.235 : 0.765); lay(hood, c - hood.w / 2, PART.hood); }

  /* ---- por baixo: lip, saia e difusor ---- */
  const A = parts.aero;
  if (look.lip !== null && A[look.lip]) { const im0 = A[look.lip], w = Math.max(20, end - (fx + fr) + 3), im = resize(im0, w, Math.min(im0.h * 0.5, im0.h * w / im0.w * 1.15)); put(im, fx + fr + 2, Math.max(1, nose - 2), PART.under); }
  if (look.skirt !== null && A[6 + look.skirt]) { const im0 = A[6 + look.skirt], w = (fx - fr) - (bx + br) - 5, im = resize(im0, w, im0.h * 0.5); put(im, bx + br + 3, Math.max(1, side - 2), PART.skirt); }
  if (look.diff !== null && A[14 + look.diff]) { const im0 = A[14 + look.diff], w = Math.max(18, (bx - br) - tail), im = resize(im0, w, im0.h * 0.5); put(im, tail - 1, Math.max(1, rear - 2), PART.under); }
  /* ---- para-lamas ---- */
  if (look.flare !== null && parts.arcos[look.flare]) { const im0 = parts.arcos[look.flare], a = archOf(im0); for (const [x, r] of wheels) { const k = (r + 2) / a.r, im = resize(im0, im0.w * k, im0.h * k), x0 = Math.round(x - a.cx * k), z0 = Math.round(r - (im0.h - a.cy) * k); for (let u = 0; u < im.w; u++) { const lid = top(x0 + u) + 1; for (let v = 0; v < im.h; v++) if (z0 + im.h - 1 - v > lid) im.d[(v * im.w + u) * 4 + 3] = 0; } put(im, x0, z0, PART.flare); } }   // nao passa da linha do capo

  /* ---- faixas e vinil: so em cima da lataria ---- */
  const tinge = (i, c) => { const t = d[i] / 100, f = Math.min(1.3, 0.34 + 0.70 * t); d[i] = c[0] * f; d[i + 1] = c[1] * f; d[i + 2] = c[2] * f; d[i + 3] = 255; };
  let belt = H; for (let x = tail + src.w * 0.35 | 0; x < tail + src.w * 0.62; x++) for (let z = src.h * 0.42 | 0; z < src.h; z++) if (d[at(x, z) + 3] === CODE.glass) { belt = Math.min(belt, z); break; } if (belt === H) belt = src.h * 0.6;
  const SC = hex(look.stripeColor), kind = look.stripe; let stripe = null;
  if (kind === 'dupla') stripe = (t) => (t > 0.10 && t < 0.34 ? SC : null);
  if (kind === 'larga') stripe = (t) => (t < 0.34 ? SC : t > 0.39 && t < 0.43 ? SC : null);
  if (kind === 'abelha') stripe = (t, x) => (x > tail + 18 && x < tail + 31 || x > tail + 34 && x < tail + 37 ? SC : null);
  const onSide = { lateral: (x, z) => (z >= side + 7 && z < side + 11) || z === side + 13, rali: (x, z) => { const s = (x - tail) - (z - side) * 0.9 - src.w * 0.20; return s > 0 && s < 46 && s % 16 < 11; }, abelha: (x) => (x > tail + 18 && x < tail + 31) || (x > tail + 34 && x < tail + 37) }[kind];
  if (onSide) for (let z = 0; z <= belt + 3; z++) for (let x = tail; x <= end; x++) { const i = at(x, z); if (d[i + 3] === CODE.paint && onSide(x, z)) tinge(i, SC); }
  if (look.vinyl !== null && parts.vinis[look.vinyl]) {
    const V = parts.vinis[look.vinyl], w = src.w * 0.94 * look.vinylSize, h = Math.min(V.h * w / V.w, belt * 1.25), im = resize({ ...V, d: V.d }, w, h), C = look.vinyl < TINTED ? hex(look.vinylColor) : null, x0 = Math.round(tail + src.w / 2 - w / 2 - 2), z0 = Math.round((side + belt) / 2 + 1 - h / 2 + look.vinylY);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const s = (y * im.w + x) * 4; if (!im.d[s + 3]) continue; const X = x0 + x, z = z0 + im.h - 1 - y; if (X < tail || X > end || z < 0 || z > belt + 9) continue; const i = at(X, z); if (d[i + 3] !== CODE.paint || (p[i >> 2] && p[i >> 2] !== PART.skirt)) continue;
      const own = im.d[s + 3] === CODE.paint; let c = own ? null : [im.d[s], im.d[s + 1], im.d[s + 2]];
      if (C) { const v = (own ? im.d[s] : LUM(...c)) / 255; c = v > 0.62 ? C : v > 0.36 ? C.map((q) => q * 0.66) : C.map((q) => q * 0.30); } else if (own) { const v = im.d[s] / 175; c = [164 * v, 236 * v, 12 * v]; }   // o verde-limao do vinil tambem e verde
      tinge(i, c);
    }
  }
  /* luzes, para o brilho de noite e o do freio */
  const spot = (code, a, b) => { let n = 0, sx = 0, sz = 0; for (let x = a | 0; x < b; x++) for (let z = 0; z < src.h; z++) if (d[at(x, z) + 3] === code) { n++; sx += x; sz += z; } return n > 2 ? { x: sx / n, z: sz / n } : null; };
  const lamps = { tail: spot(CODE.lamp, tail, tail + src.w * 0.2) || { x: tail + 4, z: src.h * 0.52 }, head: spot(CODE.lamp, tail + src.w * 0.8, end + 1) || { x: end - 7, z: src.h * 0.44 } };
  return { art: { w: W, h: H, d, p, b }, car: { wheels, wide: meta.wide, ox: tail, len: src.w, high: src.h, boxy: !!meta.boxy, stripe }, lamps, pipe, clear: Math.min(rear, side, nose) };
}

/** a roda de fabrica, recortada do proprio desenho */
export function stockRim(src) {
  const [x, r] = src.wheels[1], D = Math.round(r * 2), d = new Uint8ClampedArray(D * D * 4);
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const X = Math.round(x - r + i), Y = Math.round(src.h - 2 * r + j), s = (Y * src.w + X) * 4, o = (j * D + i) * 4, ok = X >= 0 && X < src.w && Y >= 0 && Y < src.h && src.d[s + 3] > 127; if (ok && !isPaint(src.d[s], src.d[s + 1], src.d[s + 2])) { d[o] = src.d[s]; d[o + 1] = src.d[s + 1]; d[o + 2] = src.d[s + 2]; } else { d[o] = d[o + 1] = 20; d[o + 2] = 25; } d[o + 3] = 255; }
  return { w: D, h: D, d };
}
