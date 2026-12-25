/*
 * instruments.js - pecas para desenhar instrumentos em canvas 2D:
 * mostradores de ponteiro, displays de sete segmentos e barras.
 * Nao sabe nada de skins nem de telemetria.
 */
export const TAU = Math.PI * 2;
export const rad = (d) => d * Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

function metal(g, cx, cy, stops) {
  const c = g.createConicGradient(rad(-90), cx, cy);
  stops.forEach((s, i) => c.addColorStop(i / (stops.length - 1), s));
  return c;
}
const CHROME = ['#fbfcfc', '#8e979b', '#4d5559', '#c4cbcd', '#7c8589', '#3f4649', '#aeb6b9', '#5c6569', '#fbfcfc'];
const DARK = ['#6b6d70', '#2a2b2d', '#141516', '#232426', '#3a3b3e', '#1a1b1c', '#141516', '#303133', '#6b6d70'];

export function bezel(g, d, kind) {
  const { cx, cy, r } = d;
  if (kind === 'chrome') {
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = r * 0.10; g.shadowOffsetY = r * 0.035;
    ring(g, cx, cy, r, r * 0.075, metal(g, cx, cy, CHROME)); g.restore();
    ring(g, cx, cy, r * 0.93, r * 0.018, '#1b1e1f');
    return r * 0.915;
  }
  if (kind === 'slim') {
    ring(g, cx, cy, r, r * 0.05, metal(g, cx, cy, DARK));
    ring(g, cx, cy, r * 0.955, r * 0.014, metal(g, cx, cy, CHROME));
    return r * 0.94;
  }
  if (kind === 'black') {
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = r * 0.09; g.shadowOffsetY = r * 0.04;
    ring(g, cx, cy, r, r * 0.11, metal(g, cx, cy, DARK)); g.restore();
    return r * 0.89;
  }
  if (kind === 'lip') {
    ring(g, cx, cy, r, r * 0.022, '#3b3d41');
    return r * 0.975;
  }
  return r;
}

/**
 * Face parada de um mostrador.
 * d: { cx, cy, r, a0, a1, min, max, major, minor, label(v), redFrom, zone, title, unit }
 * s: { bezel, face, ink, red, font(px), numR, numSize, title..., glow }
 */
export function face(g, d, s) {
  const { cx, cy } = d;
  const R = d.in = bezel(g, d, s.bezel);
  if (s.face) {
    g.beginPath(); g.arc(cx, cy, R, 0, TAU);
    if (Array.isArray(s.face)) {
      const f = g.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R);
      f.addColorStop(0, s.face[0]); f.addColorStop(1, s.face[1]); g.fillStyle = f;
    } else g.fillStyle = s.face;
    g.fill();
    // sombra que o aro projeta sobre a face funda
    const sh = g.createRadialGradient(cx, cy + R * 0.05, R * 0.86, cx, cy, R);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, s.shade || 'rgba(0,0,0,.42)');
    g.fillStyle = sh; g.fill();
  }

  if (s.glow) { g.shadowColor = s.glow; g.shadowBlur = R * 0.05; }
  const o = R * (s.tickR || 0.94);
  const arc = (from, to, r, w, color) => {
    g.beginPath(); g.arc(cx, cy, r, angleOf(d, from), angleOf(d, to));
    g.lineWidth = w; g.strokeStyle = color; g.lineCap = 'butt'; g.stroke();
  };
  if (d.zone) arc(d.zone[0], d.zone[1], o - R * 0.03, R * 0.055, s.zone || '#3f8f4a');
  if (d.redFrom !== undefined && d.redFrom < d.max) arc(d.redFrom, d.max, o - R * 0.03, R * 0.055, s.red);

  const steps = Math.round((d.max - d.min) / d.minor);
  const every = Math.round(d.major / d.minor);
  const half = every % 2 === 0 ? every / 2 : 0;
  for (let i = 0; i <= steps; i++) {
    const v = d.min + i * d.minor, a = angleOf(d, v);
    const big = i % every === 0, mid = half && i % half === 0;
    const len = R * (big ? s.bigTick || 0.13 : mid ? 0.095 : 0.06);
    const c = Math.cos(a), n = Math.sin(a);
    g.beginPath(); g.moveTo(cx + c * o, cy + n * o); g.lineTo(cx + c * (o - len), cy + n * (o - len));
    g.lineWidth = Math.max(1, R * (big ? s.bigW || 0.022 : 0.011));
    g.strokeStyle = d.redFrom !== undefined && v >= d.redFrom && s.redInk ? s.redInk : s.ink;
    g.stroke();
    if (big && (!d.skip || Math.round(v / d.major) % d.skip === 0)) {
      const px = Math.max(9, R * (s.numSize || 0.17) * (d.numK || 1));
      g.font = s.font(px);
      // encosta a CAIXA do numero no traco, e nao o centro: '400' e '4' ficam a mesma distancia
      const nr = o - len - R * 0.045 - Math.abs(c) * g.measureText(d.label(v)).width / 2 - Math.abs(n) * px * 0.36;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = d.redFrom !== undefined && v >= d.redFrom && s.redInk ? s.redInk : s.ink;
      g.fillText(d.label(v), cx + c * nr, cy + n * nr);
    }
  }
  g.fillStyle = s.sub || s.ink;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (d.title) {
    g.font = s.font(Math.max(9, R * 0.115));
    g.fillText(d.title, cx, cy + R * (d.titleY ?? -0.30));
  }
  g.shadowBlur = 0; g.shadowColor = 'transparent';
}

/** ponteiro com sombra curta: ele flutua alguns milimetros acima da face */
export function needle(g, d, v, n) {
  const R = d.in || d.r, a = angleOf(d, v), w = R * (n.width ?? 0.04), L = R * (n.len ?? 0.84), T = R * (n.tail ?? 0.18);
  g.save();
  g.translate(d.cx, d.cy);
  g.shadowColor = n.glow || 'rgba(0,0,0,.5)';
  g.shadowBlur = n.glow ? R * 0.06 : R * 0.035;
  if (!n.glow) g.shadowOffsetY = R * 0.03;
  g.rotate(a);
  g.beginPath();
  if (n.shape === 'stick') { g.rect(-T, -w * 0.4, L + T, w * 0.8); }
  else {
    g.moveTo(-T, -w * 0.72); g.lineTo(L * 0.94, -w * 0.24); g.lineTo(L, 0);
    g.lineTo(L * 0.94, w * 0.24); g.lineTo(-T, w * 0.72); g.closePath();
  }
  g.fillStyle = n.color; g.fill();
  g.restore();
  const hr = R * (n.hubR || 0.10);
  const h = g.createRadialGradient(d.cx, d.cy - hr * 0.5, hr * 0.1, d.cx, d.cy, hr);
  h.addColorStop(0, n.hub?.[0] || '#4a4c4f'); h.addColorStop(1, n.hub?.[1] || '#101112');
  g.beginPath(); g.arc(d.cx, d.cy, hr, 0, TAU); g.fillStyle = h; g.fill();
}

/** reflexo do ceu no vidro curvo do mostrador */
export function glass(g, d, k = 0.10) {
  const R = d.in || d.r;
  g.save();
  g.beginPath(); g.arc(d.cx, d.cy, R, 0, TAU); g.clip();
  const f = g.createLinearGradient(0, d.cy - R, 0, d.cy);
  f.addColorStop(0, `rgba(255,255,255,${k})`); f.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = f;
  g.beginPath(); g.ellipse(d.cx, d.cy - R * 0.72, R * 0.92, R * 0.62, 0, 0, TAU); g.fill();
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
