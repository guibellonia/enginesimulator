/*
 * wheel.js - a roda girando.
 *
 * A camera fica aberta uma fracao de segundo, e nesse tempo a roda anda um arco.
 * O desenho e a media da roda ao longo desse arco: em baixa os raios aparecem,
 * depois se arrastam, e em alta viram um disco translucido. Tres coisas nao
 * rodam junto e sao o que faz parecer de verdade: o brilho (a luz esta parada),
 * a pinca de freio e a sombra da caixa em cima.
 */
/* a roda tem o dobro dos pixels da lataria: os raios sao finos demais para a grade do carro */
export const FINE = 2;
const ANG = 288, SHUTTER = 1 / 52;
/* arco de borrao de cada nivel, em radianos; o ultimo e a volta toda */
const LEVELS = [0, 0.10, 0.22, 0.42, 0.75, 1.3, Math.PI * 2], PHASES = [24, 24, 24, 20, 16, 12, 8];

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** rim: { w, h, d } (aro visto de frente) ou a roda de fabrica recortada do carro (stock: true) */
export function wheelSet({ rim, stock, color, r, ratio, caliper, light, camber = 0 }) {
  const RB = 64, pol = new Float32Array(RB * ANG * 4), disc = new Float32Array(RB * ANG * 3), R0 = rim.r || rim.w / 2, CX = rim.cx ?? rim.w / 2, CY = rim.cy ?? rim.h / 2, tint = color && !stock ? hex(color) : null;
  const edge = stock ? 1 : ratio;                 // o que o desenho do aro ocupa do raio
  /* ---- em coordenadas polares: raio por linha, angulo por coluna ---- */
  for (let i = 0; i < RB; i++) for (let a = 0; a < ANG; a++) {
    const rad = (i + 0.5) / RB, th = a / ANG * Math.PI * 2, o = (i * ANG + a) * 4, q = (i * ANG + a) * 3; let c = [20, 19, 24], al = 1;
    if (rad <= edge) {
      const x = Math.floor(CX + Math.cos(th) * rad / edge * R0 * 0.985), y = Math.floor(CY + Math.sin(th) * rad / edge * R0 * 0.985), k = (Math.min(rim.h - 1, Math.max(0, y)) * rim.w + Math.min(rim.w - 1, Math.max(0, x))) * 4;
      al = rim.d[k + 3] > 0 ? 1 : 0; c = [rim.d[k], rim.d[k + 1], rim.d[k + 2]];
      if (stock && c[0] - c[2] > 34 && rad > 0.2 && rad < 0.66) c = [70, 70, 76];   // a pinca pintada no aro sai: ela vai parada, atras
      if (tint) { const v = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255, gold = c[0] - c[2] > 40; if (!gold) c = v < 0.72 ? tint.map((t) => t * (v / 0.72) * 1.02) : tint.map((t) => t + (255 - t) * (v - 0.72) / 0.28 * 0.85); }
    } else { const e = (rad - edge) / (1 - edge); const g = 21 + (e > 0.18 && e < 0.34 ? 15 : 0) + (e > 0.86 ? -7 : 0) + (e > 0.5 && e < 0.66 && (a / ANG * 48 | 0) % 12 < 5 ? 9 : 0); c = [g, g, g + 5]; }
    if (!al && !stock) c = [0, 0, 0];
    pol.set([c[0] * al, c[1] * al, c[2] * al, al], o);
    const dr = rad / edge, hole = Math.hypot(((a % 36) - 18) / 36 * dr * 6, (dr - 0.52) * 9) < 0.55; disc.set(dr < 0.74 ? (dr < 0.2 ? [58, 58, 64] : hole ? [40, 40, 46] : [112, 112, 120]) : [17, 16, 21], q);
  }
  /* ---- media corrida ao longo do arco ---- */
  const smear = (src, ch, arc) => {
    if (!arc) return src; const n = Math.max(1, Math.round(arc / (Math.PI * 2) * ANG)), out = new Float32Array(src.length), half = n >> 1;
    for (let i = 0; i < RB; i++) for (let c = 0; c < ch; c++) { let s = 0; const at = (a) => src[(i * ANG + ((a % ANG) + ANG) % ANG) * ch + c]; for (let a = -half; a < n - half; a++) s += at(a); for (let a = 0; a < ANG; a++) { out[(i * ANG + a) * ch + c] = s / n; s += at(a + n - half) - at(a - half); } }
    return out;
  };
  const size = Math.ceil(r) * 2, D = size * FINE, C = D / 2, cal = caliper ? hex(caliper) : null, [lr, lg, lb] = light.tint, cache = new Map();
  const at = (src, ch, rad, th, out) => { const i = Math.min(RB - 1, rad * RB | 0), a = ((th / (Math.PI * 2) * ANG | 0) % ANG + ANG) % ANG, k = (i * ANG + a) * ch; for (let c = 0; c < ch; c++) out[c] = src[k + c]; };
  const soft = LEVELS.map((arc) => null), softD = LEVELS.map(() => null), p = [0, 0, 0, 0], q = [0, 0, 0], ghost = [0, 0, 0, 0];

  const R1 = r * FINE, draw = (lv, ph) => {
    soft[2] = soft[2] || smear(pol, 4, LEVELS[2]); soft[lv] = soft[lv] || smear(pol, 4, LEVELS[lv]); softD[lv] = softD[lv] || smear(disc, 3, LEVELS[lv]);
    const o = new Uint8ClampedArray(D * D * 4), turn = ph / PHASES[lv] * Math.PI * 2, full = lv === LEVELS.length - 1, blur = lv / (LEVELS.length - 1);
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      let R = 0, G = 0, B = 0, n = 0;
      for (let s = 0; s < 4; s++) {
        /* cambagem negativa: o topo entra para dentro do carro. Mais longe, ele fica mais estreito; o pe,
           mais perto, mais largo */
        const Y = y + 0.25 + (s >> 1) * 0.5 - C, v = Y / R1, lean = camber ? 1 - camber * 0.028 * (0.5 - v / 2) + camber * 0.006 * (0.5 + v / 2) : 1, X = (x + 0.25 + (s & 1) * 0.5 - C) / lean, rad = Math.hypot(X, Y) / R1; if (rad > 1) continue; n++;
        const th = Math.atan2(Y, X); at(soft[lv], 4, rad, th - turn, p); let [cr, cg, cb, ca] = p;
        if (full) { at(soft[2], 4, rad, th - turn * 0.25, ghost); cr += (ghost[0] - cr) * 0.16; cg += (ghost[1] - cg) * 0.16; cb += (ghost[2] - cb) * 0.16; ca += (ghost[3] - ca) * 0.16; }
        if (ca < 0.999) {   // pelo vao dos raios: disco girando, pinca parada
          at(softD[lv], 3, rad, th - turn, q); const dr = rad / edge; let b = q; if (cal && dr > 0.44 && dr < 0.80 && Math.abs(th) < 0.62) b = dr > 0.75 || dr < 0.48 ? cal.map((v) => v * 0.6) : cal;
          const shade = v < 0 ? 1 + v * 0.45 : 1; cr += b[0] * (1 - ca) * shade; cg += b[1] * (1 - ca) * shade; cb += b[2] * (1 - ca) * shade;
        }
        /* brilho parado no ar: metal torneado girando reflete em dois leques opostos */
        if (rad < edge * 0.97 && rad > 0.12) { const fan = Math.pow(Math.abs(Math.cos(th + 1.05)), 5), k = blur * (fan * 0.55 - 0.10) * (stock ? 0.8 : 1); cr *= 1 + k; cg *= 1 + k; cb *= 1 + k; }
        const top = (1 - Math.max(0, -v - 0.35) * 0.5) * (1 - camber * 0.040 * (0.5 - v / 2)); R += cr * top; G += cg * top; B += cb * top;
      }
      if (n < 2) continue; const k = (y * D + x) * 4; o[k] = R / n * lr; o[k + 1] = G / n * lg; o[k + 2] = B / n * lb; o[k + 3] = 255;
    }
    return o;
  };
  return {
    D: size, r,
    /** angle: quanto a roda ja girou; speed: rad/s */
    frame(angle, speed) {
      const arc = Math.abs(speed) * SHUTTER; let lv = 0; while (lv < LEVELS.length - 1 && arc > (LEVELS[lv] + LEVELS[lv + 1]) / 2) lv++;
      const n = PHASES[lv], t = lv === LEVELS.length - 1 ? angle * 0.07 : angle, ph = ((Math.floor(t / (Math.PI * 2) * n) % n) + n) % n, key = lv * 32 + ph; let c = cache.get(key);
      if (!c) { c = document.createElement('canvas'); c.width = c.height = D; c.getContext('2d').putImageData(new ImageData(draw(lv, ph), D, D), 0, 0); cache.set(key, c); }
      return c;
    }
  };
}
