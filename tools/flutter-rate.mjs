/* Conta os golpes do surge e mede a cadencia ao longo do evento */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let R = null;
globalThis.registerProcessor = (n, c) => { R = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const mod = await import(pathToFileURL(path.join(ROOT, process.argv[2] || 'js/engines/2jz-gte.js')).href);
const profile = Object.values(mod).find((v) => v && v.cylinders);
const rate = Number(process.argv[3] || 1);

const proc = new R({ processorOptions: { profile } });
const send = (m) => proc.port.onmessage({ data: m });
const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
send({ type: 'ecu', values: { bovMode: 'flutter', flutterRate: rate } });
const run = (sec) => { for (let i = 0; i < Math.round(sec * SR / 128); i++) proc.process([], [[new Float32Array(128), new Float32Array(128)]]); };
ctl({ ignition: true, starter: true }); run(1.4); ctl({ starter: false }); run(2.2);
ctl({ gear: 0, throttle: 1 }); run(4);
console.log(`\n${profile.label}   flutterRate ${rate}`);
console.log(`boost antes de tirar o pe: ${proc.phys.boost.toFixed(2)} bar`);

// tira o pe e registra cada vez que a vazao INVERTE no compressor (= um golpe).
// Ninguem programa os golpes: eles saem do modelo de Greitzer em stepTurbo().
ctl({ throttle: 0 });
let t = 0;
const golpes = [];
for (let i = 0; i < Math.round(1.6 * SR / 128); i++) {
  const before = proc.phys.phi;
  proc.process([], [[new Float32Array(128), new Float32Array(128)]]);
  t += 128 / SR;
  if (proc.phys.surging && proc.phys.phi < 0 && before >= 0) golpes.push(t);
}
console.log(`golpes: ${golpes.length} em 1,6 s`);
if (golpes.length > 1) {
  const int = [];
  for (let i = 1; i < golpes.length; i++) int.push(golpes[i] - golpes[i - 1]);
  console.log('intervalos (ms): ' + int.map((x) => (x * 1000).toFixed(0)).join(' '));
  console.log(`cadencia: ${(1 / int[0]).toFixed(1)} Hz no inicio -> ${(1 / int[int.length - 1]).toFixed(1)} Hz no fim`);
}
