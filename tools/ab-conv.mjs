/* Mesma passada com e sem convolucao, para comparar lado a lado */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { applyConvolution } from './convolve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
const { renderImpulse } = await import(pathToFileURL(path.join(ROOT, 'js/audio/impulse.js')).href);
globalThis.sampleRate = SR;
let R = null;
globalThis.registerProcessor = (n, c) => { R = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));

function writeWav(f, a, b) {
  const n = a.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(a[i] * 32767))), o); o += 2;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(b[i] * 32767))), o); o += 2;
  }
  fs.writeFileSync(f, buf);
}

const file = process.argv[2] || 'js/engines/corvette-v8-cam.js';
const mod = await import(pathToFileURL(path.join(ROOT, file)).href);
const profile = Object.values(mod).find((v) => v && v.cylinders);
const proc = new R({ processorOptions: { profile } });
const send = (m) => proc.port.onmessage({ data: m });
const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
const L = [], Rr = [];
const run = (sec) => {
  for (let i = 0; i < Math.round(sec * SR / 128); i++) {
    const l = new Float32Array(128), r = new Float32Array(128);
    proc.process([], [[l, r]]);
    for (let s = 0; s < 128; s++) { L.push(l[s]); Rr.push(r[s]); }
  }
};
ctl({ ignition: true, starter: true }); run(1.3); ctl({ starter: false }); run(3.5);
ctl({ gear: 0, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(2.0);
ctl({ gear: 1, throttle: 1 }); run(2.5); ctl({ throttle: 0 }); run(2.5);

const dry = Float32Array.from(L), dryR = Float32Array.from(Rr);
const ir = renderImpulse(SR, profile.cabin);
const [wL, wR] = applyConvolution(dry, dryR, ir, profile.cabin.wet);
// junta: primeiro sem convolucao, 0,6 s de silencio, depois com
const gap = Math.round(0.6 * SR);
const outL = new Float32Array(dry.length * 2 + gap);
const outR = new Float32Array(dry.length * 2 + gap);
outL.set(dry, 0); outR.set(dryR, 0);
outL.set(wL, dry.length + gap); outR.set(wR, dry.length + gap);
const name = `ab-convolucao-${profile.id}.wav`;
writeWav(path.join(ROOT, 'tools/out', name), outL, outR);
console.log(`${name}: primeiro SEM convolucao, pausa de 0,6 s, depois COM (${(dry.length / SR).toFixed(1)}s cada)`);
