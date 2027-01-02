/*
 * kits.js - monta o desenho de lado: o carro, as pecas encaixadas nele, faixas
 * e vinil. Nada tem posicao fixa: tudo se mede pelas rodas, pela saia, pela
 * tampa traseira e pelo capo daquela carroceria.
 */
import { CODE, PART } from './stack.js';
import { hex } from './paint.js';
import { write, width } from './type.js';
import { BODIES, TINTED, WING_KIND, ARCHES, TARPS, BACKWARD } from './data.js';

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


/** vira para a direita as pecas que vieram com a frente para a esquerda */
export function face(parts) {
  for (const [k, list] of Object.entries(BACKWARD)) for (const i of list) { const a = parts[k][i], d = new Uint8ClampedArray(a.d.length); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) d.set(a.d.subarray((y * a.w + x) * 4, (y * a.w + x) * 4 + 4), (y * a.w + a.w - 1 - x) * 4); a.d = d; }
  return parts;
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
    else if (meta.truck ? x < src.w * 0.16 && z < src.h * 0.5 && r > 120 && r > g * 2 && r > b * 2 : x < src.w * 0.16 && z > src.h * 0.3 && r > g + 26 && r > b + 22) code = CODE.lamp;   // no caminhao a lanterna e baixa, e a madeira da carroceria nao conta
    else if (x > src.w * 0.86 && z > src.h * (meta.head ? meta.head[0] : 0.25) && z < src.h * (meta.head ? meta.head[1] : 0.72) && r + g + b > 400) code = CODE.lamp;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = code;
  }
  /* sobra do contorno no alto do perfil: vira lataria como a de baixo, senao a beira do capo fica tracejada */
  for (let x = ML; x < ML + src.w; x++) { let t = -1; for (let z = H - 1; z >= 0; z--) if (d[at(x, z) + 3]) { t = z; break; } if (t < 12) continue; const b = at(x, t - 3); if (d[b + 3] !== CODE.paint) continue; for (let k = 0; k < 3; k++) { const i = at(x, t - k); if (d[i + 3] === CODE.paint ? d[i] < d[b] * 0.9 : d[i] + d[i + 1] + d[i + 2] < 190) { d.fill(d[b], i, i + 3); d[i + 3] = CODE.paint; } } }
  /* teto de outra cor: a beirada dele, vista de lado, tambem */
  if (Array.isArray(meta.top)) { const ts = []; for (let x = ML; x < ML + src.w; x++) { let t = -1; for (let z = H - 1; z >= 0; z--) if (d[at(x, z) + 3]) { t = z; break; } ts.push(t); } const peak = Math.max(...ts); ts.forEach((t, k) => { if (t < peak - 7) return; for (let n = 0; n < 4; n++) { const i = at(ML + k, t - n); if (d[i + 3] === CODE.paint) { d[i] = meta.top[0]; d[i + 1] = meta.top[1]; d[i + 2] = meta.top[2]; d[i + 3] = 255; } } }); }
  const lowest = (a, b) => { let m = 99; for (let x = a | 0; x < b; x++) for (let z = 0; z < 40; z++) if (has(x, z)) { m = Math.min(m, z); break; } return m === 99 ? 4 : m; };
  const top = (x) => { for (let z = H - 1; z >= 0; z--) if (has(x, z) && !p[(H - 1 - z) * W + x]) return z; return -1; };
  const rear = lowest(ML + 2, bx - br - 3), side = lowest(bx + br + 6, fx - fr - 6), nose = lowest(fx + fr + 4, ML + src.w - 3), tail = ML, end = ML + src.w - 1;

  /* x0: coluna da esquerda; z0: altura da base. under: so onde nao ha nada */
  const put = (im, x0, z0, part, under = false) => { x0 = Math.round(x0); z0 = Math.round(z0); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const s = (y * im.w + x) * 4; if (!im.d[s + 3]) continue; const X = x0 + x, z = z0 + im.h - 1 - y; if (X < 0 || X >= W || z < 0 || z >= H || (under && has(X, z))) continue; const i = at(X, z); if (d[i + 3] && !p[i >> 2]) b[i >> 2] = 1; d[i] = im.d[s]; d[i + 1] = im.d[s + 1]; d[i + 2] = im.d[s + 2]; d[i + 3] = im.d[s + 3]; p[i >> 2] = part; } };

  /* peca baixa deita na lataria: a base segue a reta entre as duas pontas dela */
  const lay = (im, x0, part) => { x0 = Math.round(x0); const a = Math.max(0, top(x0 + 1), top(x0 + 3)), b = Math.max(0, top(x0 + im.w - 2), top(x0 + im.w - 4)), one = { w: 1, h: im.h, d: null }, zs = []; for (let x = 0; x < im.w; x++) zs.push(a + (b - a) * x / (im.w - 1) - (part === PART.hood ? 0 : 1)); for (let x = 0; x < im.w; x++) { const d = new Uint8ClampedArray(im.h * 4); for (let y = 0; y < im.h; y++) d.set(im.d.subarray((y * im.w + x) * 4, (y * im.w + x) * 4 + 4), y * 4); one.d = d; put(one, x0 + x, zs[x], part, true); } };

  /* ---- escape ---- */
  const E = tip !== null && tip !== undefined && parts.escapes[tip]; let pipe = { x: tail - 1, z: rear + 4, part: 'stock' };
  /* a boca do escape de fabrica: o metal claro la embaixo, na ponta de tras */
  { let n = 0, sz = 0, left = 999; for (let x = tail; x < tail + 13; x++) for (let z = 2; z < src.h * 0.32; z++) { const i = at(x, z); if (d[i + 3] === 255 && d[i] + d[i + 1] + d[i + 2] > 230 && Math.abs(d[i] - d[i + 2]) < 50) { n++; sz += z; left = Math.min(left, x); } } if (n > 5) pipe = { x: left, z: sz / n, part: 'stock' }; }
  const sideways = E && tip >= 11 && tip <= 15;
  if (E) {
    const up = tip === 16 || tip === 17 || tip === 18;
    for (let z = 2; z < src.h * 0.32; z++) { let first = -1; for (let x = tail; x < tail + 26; x++) if (has(x, z) && d[at(x, z) + 3] === CODE.paint) { first = x; break; } for (let x = tail; x < tail + 13; x++) { const i = at(x, z); if (d[i + 3] === 255 && d[i] + d[i + 1] + d[i + 2] > 190 && Math.abs(d[i] - d[i + 2]) < 40 && (first < 0 || x < first)) d[i + 3] = 0; } }   // a ponteira de fabrica sai
    if (sideways) ;   // o lateral entra depois da saia e do para-lama, que senao o cobrem
    else if (up) { const k = meta.truck ? 0.95 : tip === 16 ? 0.34 : 0.46, im = resize(E, E.w * k, E.h * k), x = meta.truck ? tail + src.w * (id === 'scania-v8' ? 0.50 : 0.56) : tip === 16 ? (meta.mid ? tail + src.w * (meta.back === 'grelha' ? 0.22 : 0.13) : Math.min(end - im.w - 14, tail + src.w * 0.765 + (HOOD[look.hood] ? 12 : -im.w / 2))) : tail + src.w * 0.70,   // por cima do motor: no capo, ou atras em quem o tem atras
       z = Math.max(4, Math.min(top(Math.round(x + 2)), top(Math.round(x + im.w - 2))) - 3); put(im, x, z, PART.tip, true); pipe = { x: x + 3, z: z + im.h, part: 'up', up: true }; }
    else { const k = tip === 19 ? 0.36 : 0.30, im = resize(E, E.w * k, E.h * k), x = tail - Math.min(6, im.w * 0.40), z = Math.max(1, rear + 2); put(im, x, z, PART.tip, true); pipe = { x, z: z + im.h * (tip === 19 ? 0.85 : 0.5), part: 'rear' }; }
  }

  /* ---- asa ---- */
  /* lamina e suporte sao pecas separadas: a lamina atravessa o carro, o suporte so existe do lado de ca,
     e o vao entre eles deixa ver a tampa. `rows` e a espessura da lamina quando tudo tem a mesma cor */
  const split = (im, kind, rows, x0, z0) => { const P1 = { w: im.w, h: im.h, d: new Uint8ClampedArray(im.d.length) }, P2 = { ...P1, d: new Uint8ClampedArray(im.d.length) }; for (let x = 0; x < im.w; x++) { let n = 0, off = false; for (let y = 0; y < im.h; y++) { const i = (y * im.w + x) * 4, c = im.d[i + 3]; if (!c) { off = n > 0; continue; } n++; const blade = kind === 'cor' ? c === CODE.paint : !off && n <= rows; (blade ? P1 : P2).d.set(im.d.subarray(i, i + 4), i); } } put(P2, x0, z0, PART.post, true); put(P1, x0, z0, PART.blade, true); };
  if (typeof look.wing === 'number' && parts.asas[look.wing]) {
    const A = parts.asas[look.wing], kind = WING_KIND[look.wing] || 'topo', big = meta.truck ? 1.3 : 1, flat = kind === 'deitada' || kind === 'barbatana', fin = kind === 'barbatana' ? 1.45 : 1, im = resize(A, A.w * (flat ? 0.36 : 0.34) * big * fin, A.h * (flat ? 0.34 : 0.46) * big * fin), c = meta.hatch ? tail + meta.hatch + im.w * 0.36 : meta.truck ? fx : tail + 2 + im.w / 2, x0 = Math.max(0, Math.round(c - im.w / 2)); let base = 999;
    if (flat) for (let i = 0; i < im.d.length; i += 4) if (im.d[i + 3] === CODE.paint && im.d[i] < 72) im.d.fill(90, i, i + 3); else if (im.d[i + 3] === 255 && im.d[i] + im.d[i + 1] + im.d[i + 2] < 130) { im.d.fill(90, i, i + 3); im.d[i + 3] = CODE.paint; }   // sem o contorno de dentro: a rampa ficava pontilhada
    if (flat) lay(im, x0, kind === 'barbatana' ? PART.fin : PART.tail); else { const hs = []; for (let x = x0 + im.w * 0.25 | 0; x < x0 + im.w * 0.9; x++) if (top(x) > 20) hs.push(top(x)); hs.sort((a, b) => a - b); if (hs.length) { base = hs[hs.length >> 1]; split(im, kind, 4, x0, base - 1); } }   // apoia na altura da tampa, e nao na lanterna
  } else if (look.wing === 'original' && meta.cut && !meta.fixed) {   // a de fabrica ja esta no desenho: so se separa
    const [x0, x1, a, c] = meta.cut, edge = (x) => a + (c - a) * (x - x0) / (x1 - x0); for (let x = x0; x <= Math.min(x1, src.w - 1); x++) { let n = 0, off = false; for (let y = 0; y < edge(x); y++) { const i = at(x + ML, src.h - 1 - y); if (!d[i + 3]) { off = n > 0; continue; } n++; p[i >> 2] = meta.solid ? PART.blade : !off && n <= 4 ? PART.blade : PART.post; } }
  }
  /* ---- rack e escada: o desenho ja mostra a profundidade, entao e uma chapa fina na beira de ca do teto ---- */
  const K = look.rack !== null && look.rack !== undefined && meta.rack && parts.teto && parts.teto[look.rack];
  if (K) { let peak = 0, a = W, e = 0; for (let x = tail; x < end; x++) peak = Math.max(peak, top(x)); for (let x = tail; x < end; x++) if (top(x) >= peak - 2) { a = Math.min(a, x); e = Math.max(e, x); } const im = resize(K, K.w * 0.5, K.h * 0.5), c = Math.max((a + e) / 2, tail + im.w * 0.42), h = []; for (let x = c - im.w * 0.3 | 0; x < c + im.w * 0.3; x++) h.push(top(x)); h.sort((x, y) => x - y); put(im, c - im.w / 2, h[h.length >> 1] - 1, PART.rack, true); }
  /* ---- capo, ou a tampa do motor de quem o tem atras ---- */
  const hood = look.hood && HOOD[look.hood] && (hoods[look.hood] = hoods[look.hood] || grow(sketch(HOOD[look.hood]), GROW[look.hood]));
  if (hood && !meta.truck) { const c = tail + src.w * (meta.mid ? 0.235 : 0.765); lay(hood, c - hood.w / 2, PART.hood); }

  /* ---- por baixo: lip, saia e difusor ----
     A parte pintada se funde no para-choque: em cima vale a claridade da lataria, embaixo a da peca, sem
     contorno no meio. `rise` e quanto a base sobe na ponta de tras, como em todo difusor */
  const A = parts.aero, fuse = (im, x0, z0, part, rise = 0) => {
    x0 = Math.round(x0); z0 = Math.round(z0); for (let u = 0; u < im.w; u++) { const lift = rise ? Math.round(rise * Math.pow(Math.max(0, 1 - u / (im.w * 0.8)), 1.3)) : 0; for (let v = 0; v < im.h; v++) {
      const s = (v * im.w + u) * 4; if (!im.d[s + 3]) continue; const X = x0 + u, z = z0 + im.h - 1 - v; if (X < 0 || X >= W || z < 0 || z >= H) continue; const i = at(X, z), body = d[i + 3] === CODE.paint && !p[i >> 2], paint = im.d[s + 3] === CODE.paint, l = paint ? im.d[s] : LUM(im.d[s], im.d[s + 1], im.d[s + 2]), down = v / Math.max(1, im.h - 1);
      if (z - z0 < lift) { if (!body && !p[i >> 2]) d[i + 3] = 0; continue; }   // a rampa: o que estava embaixo dela sai
      if (paint && body) { if (l < 60) { if (down > 0.5) d.fill(d[i] * 0.62, i, i + 3); continue; } const w = Math.min(0.75, Math.max(0, (down - 0.12) * 1.3)); d.fill(d[i] * (1 - w) + l * w, i, i + 3); continue; }
      if (!paint && l < 42 && down < 0.30 && body) continue;   // contorno de cima
      if (d[i + 3] && !p[i >> 2]) b[i >> 2] = 1; const k = !paint && part === PART.under && rise ? 0.80 + 0.35 * down : 1; d[i] = im.d[s] * k; d[i + 1] = im.d[s + 1] * k; d[i + 2] = im.d[s + 2] * k; d[i + 3] = im.d[s + 3]; p[i >> 2] = part;
    } }
  };
  if (look.lip !== null && A[look.lip]) { const im0 = A[look.lip], w = Math.max(20, end - (fx + fr) + 3), im = resize(im0, w, Math.min(im0.h * 0.46, im0.h * w / im0.w * 1.1)); fuse(im, fx + fr + 2, Math.max(1, nose - 2), PART.under); }
  if (look.skirt !== null && A[6 + look.skirt]) { const im0 = A[6 + look.skirt], w = (fx - fr) - (bx + br) - 5, im = resize(im0, w, im0.h * 0.46); fuse(im, bx + br + 3, Math.max(1, side - 2), PART.skirt); }
  if (look.diff !== null && A[14 + look.diff]) { const im0 = A[14 + look.diff], w = Math.max(18, (bx - br) - tail - 1), im = resize(im0, w, im0.h * 0.40); fuse(im, tail, Math.max(1, rear - 1), PART.under, 4); }
  /* ---- para-lamas ----
     O alargado nao muda a forma do carro: e uma aba que acompanha a roda. A espessura sai do estilo, mas
     nunca passa de metade da chapa que existe ali, e por isso o carro baixo ganha uma aba fina. A claridade
     e a da lataria vizinha, entao ela cabe em qualquer pintura, e o arco de fabrica some debaixo. Nada fora
     dela e tocado: farol, entrada de ar e linha de porta continuam onde estavam. */
  const F = look.flare === null ? null : ARCHES[look.flare];
  if (F) for (const [x, r] of wheels) {
    const N = 48, deg = (k) => -40 + 260 * k / (N - 1), plain = (i) => d[i + 3] === CODE.paint && !p[i >> 2], sheet = (i) => (d[i + 3] === CODE.paint || d[i + 3] === 255) && !p[i >> 2], want = F.t * Math.max(0.85, Math.min(1.7, r / 17)), R0 = r + 0.9;
    /* distancia ate a borda da roda. Do eixo para baixo a aba desce reta, como numa caixa de roda de verdade */
    const rho = (dx, dz) => (dz >= 0 ? Math.hypot(dx, dz) : Math.abs(dx)) - R0, along = (k, q) => { const g = deg(k) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g); return s >= 0 ? at(Math.floor(x + c * (R0 + q)), Math.floor(r + s * (R0 + q))) : at(Math.floor(x + Math.sign(c) * (R0 + q)), Math.floor(r + s * r)); };
    let T = [], base = []; for (let k = 0; k < N; k++) { let q = 1; while (q < 22 && sheet(along(k, q))) q++; const g = deg(k) * Math.PI / 180, box = F.box && g > 0 && g < Math.PI ? 1 + F.box * Math.pow(Math.sin(2 * g), 2) : 1; T.push(Math.max(1.6, Math.min(want * box, q * 0.5))); }
    const soft = (l, n) => l.map((_, k) => { let s = 0, c = 0; for (let j = -n; j <= n; j++) if (l[k + j] !== undefined) { s += l[k + j]; c++; } return s / c; }); T = soft(T, 2);
    for (let k = 0; k < N; k++) { const l = []; for (let q = T[k] + 2; q < T[k] + 7; q++) { const i = along(k, q); if (plain(i) && d[i] > 50) l.push(d[i]); } l.sort((a, b) => a - b); base.push(l.length ? l[l.length >> 1] : 0); } const known = base.filter((v) => v), mean = known.length ? known.reduce((a, b) => a + b) / known.length : 92; base = soft(base.map((v) => v || mean), 3);
    const pick = (l, g) => { const f = Math.max(0, Math.min(N - 1.001, (g + 40) / 260 * (N - 1))), k = f | 0; return l[k] + (l[k + 1] - l[k]) * (f - k); }, grain = (X, z) => { const v = Math.sin(X * 12.9898 + z * 78.233) * 43758.5; return v - Math.floor(v); };
    for (let z = 0; z < r * 2 + want * 2 + 6; z++) for (let X = Math.floor(x - r - want * 2 - 6); X <= x + r + want * 2 + 6; X++) {
      const i = at(X, z); if (X < 0 || X >= W || !sheet(i)) continue; const dx = X + 0.5 - x, dz = z + 0.5 - r, q = rho(dx, dz); if (q < 0) continue; let g = Math.atan2(dz, dx) * 180 / Math.PI; if (g < -90) g += 360;
      const low = Math.max(0, -dz / r); if (d[i + 3] !== CODE.paint && !F.raw && z < side + 4) continue;   // a soleira preta continua preta
      const t = pick(T, g) * (1 - 0.50 * low), L = pick(base, g) * (1 - 0.26 * low), up = Math.max(0, dz / Math.hypot(dx, dz)); if (q > t + 3) continue;
      if (q > t) { const near = q - t; if (F.seam && near < 1) { d.fill(L * 0.58, i, i + 3); d[i + 3] = CODE.paint; continue; } const w = 0.85 * (1 - near / 3); if (d[i + 3] === CODE.paint) d.fill(d[i] * (1 - w) + L * w, i, i + 3); else if (near < 2 && d[i] + d[i + 1] + d[i + 2] < 190) { d.fill(L, i, i + 3); d[i + 3] = CODE.paint; } continue; }   // o arco de fabrica some
      const v = Math.max(0, Math.min(1, (q - 0.9) / Math.max(1, t - 0.9))); let f = q < 0.9 ? 0.46 : F.bubble ? 0.80 + 0.62 * Math.exp(-Math.pow((v - 0.60) / 0.30, 2)) * (0.25 + 0.75 * up) : 0.80 + 0.17 * v + 0.46 * Math.exp(-Math.pow((v - (F.seam ? 0.80 : 0.62)) / 0.24, 2)) * (0.15 + 0.85 * up);
      if (!F.seam && !F.raw && v > 0.72) f = f + (1 - f) * (v - 0.72) / 0.28;   // se dissolve na chapa
      if (F.twin && Math.abs(v - 0.48) < 0.5 / Math.max(1, t - 0.9)) f = 0.60; else if (F.twin && v < 0.48) f *= 0.94 + 0.24 * up * v;
      if (F.slots && q > 1.4 && q < t - 0.4) { const [g0, g1, n] = F.slots, s = (g - g0) / (g1 - g0) * n; if (s > 0 && s < n && s % 1 > 0.30 && s % 1 < 0.72) { d[i] = 22; d[i + 1] = 21; d[i + 2] = 27; d[i + 3] = 255; continue; } }
      if (F.raw === 'plastico') { const b = F.blocks && v > 0.5 && Math.floor((g + 400) / 17) % 2 ? 0.72 : 1, l = (q < 0.9 ? 20 : 44 + 34 * Math.exp(-Math.pow((v - 0.66) / 0.24, 2)) * (0.2 + 0.8 * up)) * b + grain(X, z) * 5; d[i] = l; d[i + 1] = l; d[i + 2] = l + 4; d[i + 3] = 255; continue; }
      if (F.raw === 'chapa') { const n = Math.floor((g + 400) / 41), e = ((g + 400) / 41) % 1 < 0.07, l = e ? 58 : (q < 0.9 ? 52 : 104 + 46 * v * (0.3 + 0.7 * up)) + (n % 3) * 9 + grain(X, z) * 16, o = grain(X >> 1, z >> 1) > 0.86 ? 1 : 0; d[i] = l + o * 46; d[i + 1] = l - o * 8; d[i + 2] = l - 2 - o * 40; d[i + 3] = 255; continue; }
      d.fill(Math.max(18, Math.min(215, L * f)), i, i + 3); d[i + 3] = CODE.paint;
    }
    if (F.bolts) { const [n, big] = F.bolts; for (let k = 0; k < n; k++) { const g = (14 + 152 * k / (n - 1)) * Math.PI / 180, t = pick(T, g * 180 / Math.PI), q = R0 + 0.9 + (t - 0.9) * 0.55, X = Math.floor(x + Math.cos(g) * q), z = Math.floor(r + Math.sin(g) * q); if (t < 2.6) continue; for (let j = 0; j < big; j++) for (let h = 0; h < big; h++) { const i = at(X + j, z + h); if (sheet(i)) { const l = h === big - 1 ? 208 : 168; d[i] = l; d[i + 1] = l + 2; d[i + 2] = l + 8; d[i + 3] = 255; } } const i = at(X, z - 1); if (sheet(i)) { const l = d[i] * 0.55; d.fill(l, i, i + 3); } } }
    if (F.foot) { const dir = x < (bx + fx) / 2 ? 1 : -1, e = R0 + pick(T, dir > 0 ? 0 : 180); for (let k = 0; k < 11; k++) for (let h = 0; h < 3; h++) { const X = Math.floor(x + dir * (e + k)), i = at(X, side + 2 + h); if (sheet(i) && k < 11 - h * 2) { d.fill(mean * [0.58, 0.95, 1.22][h], i, i + 3); d[i + 3] = CODE.paint; } } }
  }

  /* ---- escape lateral: por fora de tudo, na soleira ---- */
  if (sideways) {
    const big = meta.truck ? 1.7 : 1, gap = look.flare === null ? 4 : 8, x0 = bx + br + gap, room = fx - fr - gap - x0, long = tip === 13, k = { 11: 0.50, 12: 0.42, 14: 0.44, 15: 0.44 }[tip] * big;
    const im = long ? resize(E, room, E.h * 0.38 * big) : resize(E, E.w * k, E.h * k), x = tip === 15 ? fx - fr - gap - im.w : x0, z = Math.max(1, side - (tip === 15 ? 0 : 1)); put(im, x, z, PART.side);
    pipe = tip === 15 ? { x: x + im.w * 0.45, z: z + im.h, part: 'side', up: true } : { x, z: z + im.h * (tip === 12 ? 0.15 : 0.45), part: 'side' };
  }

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
  /* ---- viatura: porta clara, faixa do lugar, a palavra e a barra de luz no teto ---- */
  const cop = /^(viatura|panda|patrulha):(.*)$/.exec(kind || ''); let bar = null;
  if (cop) {
    const a = bx + br + 5, z1 = fx - fr - 4, word = cop[2], mid = (side + belt) / 2, band = { viatura: (x, z) => x >= a && x <= z1 && z > side + 1, panda: (x, z) => z < mid - 3, patrulha: (x, z) => z > side + 3 && z < side + 10 }[cop[1]];
    for (let z = 0; z <= belt + 4; z++) for (let x = tail; x <= end; x++) { const i = at(x, z); if (d[i + 3] === CODE.paint && band(x, z)) tinge(i, SC); }
    const k = width(word, 2) < z1 - a - 8 ? 2 : 1, ink = hex(cop[1] === 'patrulha' ? look.stripeColor : '#17181d'), y0 = H - 1 - Math.round(cop[1] === 'viatura' ? mid + 4 : mid + (belt - mid) * 0.5 + 3), pen = { fillStyle: '', fillRect(x, y, w, h) { for (let j = y; j < y + h; j++) for (let q = x; q < x + w; q++) { const i = at(q, H - 1 - j), lit = 0.75 + d[i] / 900; if (d[i + 3] && d[i + 3] !== CODE.glass) { d[i] = ink[0] * lit; d[i + 1] = ink[1] * lit; d[i + 2] = ink[2] * lit; d[i + 3] = 255; } } } };
    write(pen, word, Math.round((a + z1) / 2 - width(word, k) / 2), y0, '', k);
    let peak = 0, sum = 0, n = 0; for (let x = tail; x < end; x++) peak = Math.max(peak, top(x)); for (let x = tail; x < end; x++) if (top(x) >= peak - 1) { sum += x; n++; } bar = { x: sum / n, z: peak }; if (cop[1] === 'viatura') { const lid = new Set(); for (let x = tail; x < end; x++) if (top(x) >= peak - 6) lid.add(x); stripe = (t, x) => (lid.has(x) ? SC : null); }
  }
  /* luzes, para o brilho de noite e o do freio */
  const spot = (code, a, b) => { let n = 0, sx = 0, sz = 0; for (let x = a | 0; x < b; x++) for (let z = 0; z < src.h; z++) if (d[at(x, z) + 3] === code) { n++; sx += x; sz += z; } return n > 2 ? { x: sx / n, z: sz / n } : null; };
  const lamps = { tail: spot(CODE.lamp, tail, tail + src.w * 0.2) || { x: tail + 4, z: src.h * 0.52 }, head: spot(CODE.lamp, tail + src.w * 0.8, end + 1) || { x: end - 7, z: src.h * 0.44 } };
  return { art: { w: W, h: H, d, p, b }, car: { wheels, wide: meta.wide, ox: tail, len: src.w, high: src.h, boxy: !!meta.boxy, stripe, poke: F ? 1 : 0, front: meta.front, back: meta.back, hatch: meta.hatch, up: pipe.part === 'up', top: meta.top, band: meta.band, lid: meta.deck ? { x: tail + meta.deck - 1, c: null } : meta.fixed && !meta.hatch ? { x: tail + meta.cut[1] - 1, c: Array.isArray(meta.fixed) && look.wing === 'original' ? meta.fixed : null } : null, cabin: !!cop, bed: meta.bed ? { a: tail + meta.bed.from, b: tail + meta.bed.to, floor: meta.bed.floor, wall: meta.bed.wall, skin: meta.bed.skin, bows: meta.bed.bows, tarp: (TARPS.find((t) => t.id === look.bed) || {}).c || null } : null }, lamps, pipe, bar, clear: Math.min(rear, side, nose) };
}

/** a roda de fabrica, recortada do proprio desenho. O centro e o do aro, medido pela borda clara dele:
    meio pixel de erro ja faz a roda girar bamba */
export function stockRim(car) {
  const A = car.aro, src = A || car, f = A ? A.r / car.wheels[1][1] : 1, [x, r] = A ? [A.w / 2, A.r] : car.wheels[1], mid = A ? A.h / 2 : car.h - r;   // f: quantos pixels do recorte cabem num da lataria
  const lit = (px, py) => { const X = Math.floor(px), Y = Math.floor(py); if (X < 0 || X >= src.w || Y < 0 || Y >= src.h) return false; const s = (Y * src.w + X) * 4, [a, b, c] = [src.d[s], src.d[s + 1], src.d[s + 2]]; return src.d[s + 3] > 127 && !isPaint(a, b, c) && LUM(a, b, c) > 80; };
  let cx = x, cy = mid; for (let pass = 0; pass < 4; pass++) {
    const pts = []; for (let k = 0; k < 90; k++) { const th = k / 90 * Math.PI * 2, c = Math.cos(th), q = Math.sin(th); for (let d = r * 0.92; d > r * 0.45; d -= 0.2 * f) if (lit(cx + c * d, cy + q * d) && lit(cx + c * (d - 1), cy + q * (d - 1))) { pts.push([cx + c * d, cy + q * d, d]); break; } }
    if (pts.length < 40) break; const at = pts.map((p) => p[2]).sort((a, b) => a - b)[pts.length >> 1], ok = pts.filter((p) => Math.abs(p[2] - at) < (pass ? 1.3 : 2.4) * f); if (ok.length < 30) break;
    /* circulo por minimos quadrados */
    let sx = 0, sy = 0; for (const p of ok) { sx += p[0]; sy += p[1]; } sx /= ok.length; sy /= ok.length; let uu = 0, vv = 0, uv = 0, bu = 0, bv = 0; for (const p of ok) { const u = p[0] - sx, v = p[1] - sy, w = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; bu += u * w; bv += v * w; } const det = (uu * vv - uv * uv) * 2; if (Math.abs(det) < 1e-6) break;
    const nx = sx + (bu * vv - bv * uv) / det, ny = sy + (bv * uu - bu * uv) / det; if (Math.hypot(nx - x, ny - mid) > 3 * f) break; cx = nx; cy = ny;
  }
  const D = Math.round(r * 2) + 4, ox = Math.round(cx - D / 2), oy = Math.round(cy - D / 2), d = new Uint8ClampedArray(D * D * 4);
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const X = ox + i, Y = oy + j, s = (Y * src.w + X) * 4, o = (j * D + i) * 4, near = Math.hypot(X + 0.5 - cx, Y + 0.5 - cy) < r * 0.90, ok = near && X >= 0 && X < src.w && Y >= 0 && Y < src.h && src.d[s + 3] > 127 && !isPaint(src.d[s], src.d[s + 1], src.d[s + 2]); if (ok) { d[o] = src.d[s]; d[o + 1] = src.d[s + 1]; d[o + 2] = src.d[s + 2]; } else { d[o] = d[o + 1] = 22; d[o + 2] = 27; } d[o + 3] = 255; }
  return { w: D, h: D, d, cx: cx - ox, cy: cy - oy, r };
}
