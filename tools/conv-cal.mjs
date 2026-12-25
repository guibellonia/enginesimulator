/* Mede o ganho real da convolucao para calibrar a mistura seco/molhado */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { convolve } from './convolve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let R = null;
globalThis.registerProcessor = (n, c) => { R = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const { renderImpulse } = await import(pathToFileURL(path.join(ROOT, 'js/audio/impulse.js')).href);
const { ENGINE_PROFILES } = await import(pathToFileURL(path.join(ROOT, 'js/engines/index.js')).href);

const db = (x) => 20 * Math.log10(x + 1e-12);
console.log('\nperfil             seco rms   molhado rms   ganho    fator sugerido');
let soma = 0, n = 0;
for (const profile of ENGINE_PROFILES) {
  const proc = new R({ processorOptions: { profile } });
  const send = (m) => proc.port.onmessage({ data: m });
  const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
  const L = [];
  const run = (sec) => {
    for (let i = 0; i < Math.round(sec * SR / 128); i++) {
      const l = new Float32Array(128), r = new Float32Array(128);
      proc.process([], [[l, r]]);
      for (let s = 0; s < 128; s++) L.push(l[s]);
    }
  };
  ctl({ ignition: true, starter: true }); run(1.4); ctl({ starter: false }); run(2.0);
  const mark = L.length;
  ctl({ gear: 0, throttle: 0.8 }); run(3.0);
  const dry = Float32Array.from(L.slice(mark));
  const ir = renderImpulse(SR, profile.cabin);
  const wet = convolve(dry, ir[0]);
  const rms = (a) => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };
  const rd = rms(dry), rw = rms(wet);
  const g = rw / rd;
  soma += g; n++;
  console.log(`${profile.id.padEnd(18)} ${db(rd).toFixed(1).padStart(7)}   ${db(rw).toFixed(1).padStart(9)}   ${db(g).toFixed(1).padStart(6)} dB   ${(1 / g).toFixed(3)}`);
}
console.log(`\nfator medio para igualar molhado e seco: ${(n / soma).toFixed(3)}\n`);
