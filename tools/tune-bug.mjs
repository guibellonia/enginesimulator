/* Reproduz: mexer nos ajustes de escapamento durante a execucao */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let Registered = null;
globalThis.registerProcessor = (n, c) => { Registered = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const { genericI4 } = await import(pathToFileURL(path.join(ROOT, 'js/engines/generic-i4.js')).href);

const proc = new Registered({ processorOptions: { profile: genericI4 } });
const send = (m) => proc.port.onmessage({ data: m });
function run(sec) {
  let peak = 0, bad = 0;
  for (let i = 0; i < Math.round(sec * SR / 128); i++) {
    const l = new Float32Array(128), r = new Float32Array(128);
    proc.process([], [[l, r]]);
    for (let s = 0; s < 128; s++) {
      const v = l[s];
      if (!Number.isFinite(v)) bad++; else peak = Math.max(peak, Math.abs(v));
    }
  }
  return { peak: +peak.toFixed(4), bad };
}
send({ type: 'controls', ignition: true, starter: true });
run(1.3);
send({ type: 'controls', starter: false, throttle: 0.5 });
console.log('antes         ', run(2.0));

const tune = { pipeScale: 1, muffler: 1, harshness: 1 };
// simula o arrastar de um slider: muitos eventos seguidos
for (let k = 0; k <= 20; k++) {
  tune.pipeScale = 1 - k * 0.0275;   // 1.00 -> 0.45
  send({ type: 'tune', values: { ...tune } });
  const r = run(0.05);
  if (r.bad || r.peak === 0) { console.log(`  QUEBROU em pipeScale=${tune.pipeScale.toFixed(3)}`, r); break; }
}
console.log('depois do sweep', run(1.5));
tune.pipeScale = 1;
send({ type: 'tune', values: { ...tune } });
console.log('voltando a 1.0 ', run(1.5));

const s2 = { pipeScale: 1, muffler: 1, harshness: 1 };
for (let k = 0; k <= 20; k++) {
  s2.muffler = k * 0.065;
  send({ type: 'tune', values: { ...s2 } });
  const r = run(0.05);
  if (r.bad || r.peak === 0) { console.log(`  QUEBROU em muffler=${s2.muffler.toFixed(3)}`, r); break; }
}
console.log('sweep abafador ', run(1.5));
