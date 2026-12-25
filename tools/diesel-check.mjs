/* Mede a batida do diesel na marcha lenta e compara com o que foi medido em
   gravacoes reais (VW 2.0 TDI, Toyota D-4D, vans e caminhao).

     node tools/diesel-check.mjs [perfil.js ...]

   modulacao : quanto a banda pulsa na frequencia de ignicao (0 = chiado liso)
   crista    : pico sobre rms; baixo demais vira ruido, alto demais vira clique */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { applyConvolution } from './convolve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let R = null;
globalThis.registerProcessor = (n, c) => { R = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const { renderImpulse } = await import(pathToFileURL(path.join(ROOT, 'js/audio/impulse.js')).href);

function bandpass(x, lo, hi) {
  let y = Float64Array.from(x);
  for (const [hz, high] of [[lo, true], [lo, true], [hi, false], [hi, false]]) {
    const w = 2 * Math.PI * hz / SR, a = Math.sin(w) / Math.SQRT2, c = Math.cos(w), a0 = 1 + a;
    const b1 = (high ? -(1 + c) : 1 - c) / a0, b0 = (high ? -b1 : b1) / 2;
    let z1 = 0, z2 = 0;
    for (let i = 0; i < y.length; i++) {
      const s = y[i], o = b0 * s + z1;
      z1 = b1 * s + 2 * c / a0 * o + z2; z2 = b0 * s - (1 - a) / a0 * o; y[i] = o;
    }
  }
  return y;
}

const files = process.argv.length > 2 ? process.argv.slice(2)
  : ['vw-20-tdi', 'cummins-6bt', 'mb-om352', 'scania-v8'].map((n) => `js/engines/${n}.js`);
console.log('\nmarcha lenta             ignicao   banda 1,5-4 kHz: modulacao   crista');
console.log('gravacoes reais        25-33 Hz                   0,33-0,62   14-17 dB');
for (const f of files) {
  const mod = await import(pathToFileURL(path.join(ROOT, f)).href);
  const p = Object.values(mod).find((v) => v && v.cylinders);
  const proc = new R({ processorOptions: { profile: p } });
  const ctl = (c) => proc.port.onmessage({ data: { type: 'controls', ...c } });
  const L = [], Q = [];
  const run = (sec, keep) => {
    for (let i = 0; i < Math.round(sec * SR / 128); i++) {
      const l = new Float32Array(128), r = new Float32Array(128);
      proc.process([], [[l, r]]);
      if (keep) for (let s = 0; s < 128; s++) { L.push(l[s]); Q.push(r[s]); }
    }
  };
  ctl({ ignition: true, starter: true }); run(1.5); ctl({ starter: false }); run(3); run(6, true);
  const ff = proc.phys.rpm / 60 * p.cylinders.length / 2;
  const [out] = applyConvolution(Float32Array.from(L), Float32Array.from(Q), renderImpulse(SR, p.cabin), p.cabin.wet);
  const y = bandpass(out, 1500, 4000).subarray(SR / 2);
  let pk = 0, e2 = 0; for (const v of y) { pk = Math.max(pk, Math.abs(v)); e2 += v * v; }
  // envelope em 1 kHz e a componente dele em torno da frequencia de ignicao
  const env = []; for (let i = 0; i + 48 <= y.length; i += 48) { let s = 0; for (let k = 0; k < 48; k++) s += Math.abs(y[i + k]); env.push(s / 48); }
  const m = env.reduce((a, b) => a + b, 0) / env.length;
  let best = 0;
  for (let hz = ff - 1.5; hz <= ff + 1.5; hz += 0.05) {
    let re = 0, im = 0;
    env.forEach((v, i) => { const h = 1 - Math.cos(2 * Math.PI * i / env.length), a = 2 * Math.PI * hz * i / 1000; re += (v - m) * h * Math.cos(a); im += (v - m) * h * Math.sin(a); });
    best = Math.max(best, 2 * Math.hypot(re, im) / env.length / m);
  }
  console.log(`${p.id.padEnd(22)} ${ff.toFixed(1).padStart(5)} Hz ${best.toFixed(2).padStart(26)} ${(20 * Math.log10(pk / Math.sqrt(e2 / y.length))).toFixed(1).padStart(9)} dB`);
}
console.log('');
