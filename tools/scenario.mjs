/* Cenario parametrizavel por perfil, com turbo e freio.
   uso: node tools/scenario.mjs js/engines/2jz-gte.js */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { applyConvolution } from './convolve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
const { renderImpulse } = await import(
  pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../js/audio/impulse.js')).href);
globalThis.sampleRate = SR;
let Registered = null;
globalThis.registerProcessor = (n, c) => { Registered = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));

const file = process.argv[2] || 'js/engines/generic-i4.js';
const mod = await import(pathToFileURL(path.join(ROOT, file)).href);
const profile = Object.values(mod).find((v) => v && v.cylinders);

const proc = new Registered({ processorOptions: { profile } });
const send = (m) => proc.port.onmessage({ data: Object.assign({ type: 'controls' }, m) });
const L = [], R = [], marks = [];
function run(sec, label) {
  const start = L.length;
  for (let i = 0; i < Math.round(sec * SR / 128); i++) {
    const l = new Float32Array(128), r = new Float32Array(128);
    proc.process([], [[l, r]]);
    for (let s = 0; s < 128; s++) { L.push(l[s]); R.push(r[s]); }
  }
  if (label) {
    const p = proc.phys;
    marks.push({ label, start, end: L.length, rpm: p.rpm, kmh: p.speed * 3.6,
      gear: p.gear, boost: p.boost, spool: p.spool, fuel: p.fuelOn, brake: p.brake });
  }
}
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

run(0.3);
send({ ignition: true, starter: true });
run(1.2, 'partida');
send({ starter: false });
run(3.0, 'marcha lenta');
send({ throttle: 1 });
run(1.2, 'acelerada em neutro');
send({ throttle: 0 });
run(1.6, 'solta em neutro');
send({ gear: 0, throttle: 1 });
run(3.0, '1a a fundo');
send({ gear: 1 });
run(3.5, '2a a fundo');
send({ gear: 2 });
run(3.5, '3a a fundo (boost pleno)');
send({ throttle: 0 });
run(0.6, 'tira o pe (alivio)');
run(2.4, 'freio motor');
send({ brake: 0.85 });
run(3.0, 'FREANDO');
send({ brake: 0 , gear: -1 });
run(2.0, 'neutro');
send({ ignition: false });
run(2.5, 'desligando');

const out = path.join(ROOT, 'tools/out');
fs.mkdirSync(out, { recursive: true });
const name = profile.id + '.wav';
// mesma convolucao que o ConvolverNode faz no navegador
const ir = renderImpulse(SR, profile.cabin);
const [cL, cR] = applyConvolution(Float32Array.from(L), Float32Array.from(R), ir, profile.cabin.wet);
writeWav(path.join(out, name), cL, cR);

const db = (x) => 20 * Math.log10(x + 1e-12);
let gpeak = 0; for (const v of cL) gpeak = Math.max(gpeak, Math.abs(v));
console.log(`\n${profile.label}`);
console.log(`tools/out/${name}  (${(L.length / SR).toFixed(1)} s)  pico global ${db(gpeak).toFixed(1)} dBFS\n`);
console.log('trecho                        rpm   km/h  mar  boost  spool  fuel  freio   pico dB  rms dB');
console.log('-'.repeat(96));
for (const m of marks) {
  const a = m.start + Math.floor((m.end - m.start) * 0.5);
  let pk = 0, sum = 0;
  for (let i = a; i < m.end; i++) { pk = Math.max(pk, Math.abs(L[i])); sum += L[i] * L[i]; }
  const rms = Math.sqrt(sum / (m.end - a));
  console.log(
    m.label.padEnd(28) + m.rpm.toFixed(0).padStart(6) + m.kmh.toFixed(0).padStart(7) +
    (m.gear < 0 ? 'N' : String(m.gear + 1)).padStart(5) +
    m.boost.toFixed(2).padStart(7) + m.spool.toFixed(2).padStart(7) +
    (m.fuel ? 'sim' : 'nao').padStart(6) + m.brake.toFixed(2).padStart(7) +
    db(pk).toFixed(1).padStart(10) + db(rms).toFixed(1).padStart(8)
  );
}
console.log('');
