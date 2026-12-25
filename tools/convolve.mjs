/* Convolucao offline por FFT, para as ferramentas ouvirem o mesmo que o
   ConvolverNode produz no navegador. */
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inverse ? 2 : -2) * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2], bi = im[i + k + len / 2];
        const tr = br * cr - bi * ci, ti = br * ci + bi * cr;
        re[i + k] = ar + tr; im[i + k] = ai + ti;
        re[i + k + len / 2] = ar - tr; im[i + k + len / 2] = ai - ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

export function convolve(sig, ir) {
  const n = sig.length + ir.length - 1;
  let N = 1; while (N < n) N <<= 1;
  const ar = new Float64Array(N), ai = new Float64Array(N);
  const br = new Float64Array(N), bi = new Float64Array(N);
  ar.set(sig); br.set(ir);
  fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < N; i++) {
    const r = ar[i] * br[i] - ai[i] * bi[i];
    const m = ar[i] * bi[i] + ai[i] * br[i];
    ar[i] = r; ai[i] = m;
  }
  fft(ar, ai, true);
  const out = new Float32Array(sig.length);
  for (let i = 0; i < sig.length; i++) out[i] = ar[i];
  return out;
}

/** Mistura seco/molhado com potencia constante, igual ao setConvolution(). */
export function applyConvolution(L, R, ir, wet) {
  const a = wet * Math.PI * 0.5;
  const gd = Math.cos(a), gw = Math.sin(a) * 0.82;
  const wl = convolve(L, ir[0]);
  const wr = convolve(R, ir[1]);
  const oL = new Float32Array(L.length), oR = new Float32Array(R.length);
  for (let i = 0; i < L.length; i++) {
    oL[i] = L[i] * gd + wl[i] * gw;
    oR[i] = R[i] * gd + wr[i] * gw;
  }
  return [oL, oR];
}
