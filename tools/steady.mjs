/* Renderiza trechos em rpm ESTAVEL (controlador P no acelerador, em neutro)
   e mede a estrutura harmonica da ordem de ignicao. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let Registered = null;
globalThis.registerProcessor = (n, c) => { Registered = c; };
globalThis.AudioWorkletProcessor = class {
  constructor() { this.port = { postMessage: () => {}, onmessage: null }; }
};
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const { genericI4 } = await import(pathToFileURL(path.join(ROOT, 'js/engines/generic-i4.js')).href);

function goertzel(a, i0, i1, hz) {
  const k = (2 * Math.PI * hz) / SR, c = 2 * Math.cos(k);
  let s1 = 0, s2 = 0, s0;
  for (let i = i0; i < i1; i++) { s0 = a[i] + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.abs(s1 * s1 + s2 * s2 - c * s1 * s2)) / (i1 - i0);
}
const db = (x) => 20 * Math.log10(x + 1e-12);

function writeWav(file, L, R) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), o); o += 2;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), o); o += 2;
  }
  fs.writeFileSync(file, buf);
}

const outDir = path.join(ROOT, 'tools/out');
fs.mkdirSync(outDir, { recursive: true });

const targets = [820, 1500, 2500, 3500, 5000];
const perRev = genericI4.cylinders.length * (360 / genericI4.engine.cycleDeg);
const allL = [], allR = [];

console.log('rpm    thr   rms dB  |  harmonicos da ordem de ignicao (dB)                    | banda larga');
console.log('-'.repeat(104));

for (const target of targets) {
  const proc = new Registered({ processorOptions: { profile: genericI4 } });
  const send = (m) => proc.port.onmessage({ data: m });
  send({ type: 'controls', ignition: true, starter: true });
  const L = [], R = [];
  let thr = 0;
  const total = Math.round((5.0 * SR) / 128);
  const settle = Math.round((3.2 * SR) / 128);
  for (let i = 0; i < total; i++) {
    if (i === Math.round((1.2 * SR) / 128)) send({ type: 'controls', starter: false });
    if (i > Math.round((1.6 * SR) / 128)) {
      const err = (target - proc.phys.rpm) / 3000;
      thr = Math.max(0, Math.min(1, thr + err * 0.05));
      send({ type: 'controls', throttle: thr });
    }
    const l = new Float32Array(128), r = new Float32Array(128);
    proc.process([], [[l, r]]);
    if (i >= settle) for (let s = 0; s < 128; s++) { L.push(l[s]); R.push(r[s]); }
  }
  const rpm = proc.phys.rpm;
  const f = (rpm / 60) * perRev;
  const n = L.length;
  let sum = 0; for (let i = 0; i < n; i++) sum += L[i] * L[i];
  const rms = Math.sqrt(sum / n);

  const hs = [0.5, 1, 2, 3, 4, 5, 6, 8, 10];
  const line = hs.map((h) => `${h}f:${db(goertzel(L, 0, n, f * h)).toFixed(0)}`).join(' ');
  // energia entre harmonicos (piso de ruido) para comparar
  const floorE = (goertzel(L, 0, n, f * 2.5) + goertzel(L, 0, n, f * 3.5)) / 2;

  console.log(
    `${rpm.toFixed(0).padStart(4)}  ${thr.toFixed(2)}  ${db(rms).toFixed(1).padStart(6)}  | ${line} | piso:${db(floorE).toFixed(0)}`
  );
  for (let i = 0; i < L.length; i++) { allL.push(L[i]); allR.push(R[i]); }
  writeWav(path.join(outDir, `steady-${target}.wav`), L, R);
}
writeWav(path.join(outDir, 'steady-todos.wav'), allL, allR);
console.log('\nwav em tools/out/steady-*.wav');
