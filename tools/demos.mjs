/* Gera uma demonstracao curta por motor, destacando o carater de cada um. */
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

async function demo(file, name, ecu, script) {
  const mod = await import(pathToFileURL(path.join(ROOT, file)).href);
  const profile = Object.values(mod).find((v) => v && v.cylinders);
  const proc = new R({ processorOptions: { profile } });
  const send = (m) => proc.port.onmessage({ data: m });
  const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
  if (ecu) send({ type: 'ecu', values: ecu });
  const L = [], Rr = [];
  const run = (sec) => {
    for (let i = 0; i < Math.round(sec * SR / 128); i++) {
      const l = new Float32Array(128), r = new Float32Array(128);
      proc.process([], [[l, r]]);
      for (let s = 0; s < 128; s++) { L.push(l[s]); Rr.push(r[s]); }
    }
  };
  ctl({ ignition: true, starter: true }); run(1.3); ctl({ starter: false }); run(2.5);
  script({ ctl, run, send });
  const ir = renderImpulse(SR, profile.cabin);
  const [cL, cR] = applyConvolution(Float32Array.from(L), Float32Array.from(Rr), ir, profile.cabin.wet);
  let pk = 0; for (const v of cL) pk = Math.max(pk, Math.abs(v));
  const out = path.join(ROOT, 'tools/out', name);
  writeWav(out, cL, cR);
  console.log(`${name.padEnd(28)} ${(L.length / SR).toFixed(1)}s  pico ${(20 * Math.log10(pk)).toFixed(1)} dBFS`);
}

fs.mkdirSync(path.join(ROOT, 'tools/out'), { recursive: true });
console.log('');

// V8 com comando bravo: lenta longa (o "prap prap"), giro e 2-step
await demo('js/engines/corvette-v8-cam.js', 'demo-corvette-chop.wav',
  { backfireMode: '2step', twoStepRpm: 3800, popIntensity: 1 }, ({ ctl, run }) => {
    run(7.0);                                   // marcha lenta batendo
    ctl({ throttle: 1 }); run(1.0); ctl({ throttle: 0 }); run(2.0);   // giro rapido
    run(2.0);
    ctl({ throttle: 1 }); run(4.0);             // 2-step estourando
    ctl({ throttle: 0 }); run(3.0);
  });

// Mustang biturbo: largada, boost, tirar o pe com flutter e estalos
await demo('js/engines/mustang-v8-turbo.js', 'demo-mustang-flutter.wav',
  { bovMode: 'flutter', backfireMode: 'overrun', popIntensity: 1 }, ({ ctl, run }) => {
    run(2.0);
    ctl({ gear: 0, throttle: 1 }); run(3.5);
    ctl({ throttle: 0 }); run(2.0);             // stututu
    ctl({ gear: 1, throttle: 1 }); run(3.5);
    ctl({ throttle: 0 }); run(3.0);             // stututu + estalos no corte
  });

// 2JZ: comparacao dos dois alivios na mesma passada
await demo('js/engines/2jz-gte.js', 'demo-2jz-valvula.wav',
  { bovMode: 'valve' }, ({ ctl, run }) => {
    ctl({ gear: 0, throttle: 1 }); run(3.5); ctl({ throttle: 0 }); run(2.0);
    ctl({ gear: 1, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(2.5);
  });
await demo('js/engines/2jz-gte.js', 'demo-2jz-stututu.wav',
  { bovMode: 'flutter' }, ({ ctl, run }) => {
    ctl({ gear: 0, throttle: 1 }); run(3.5); ctl({ throttle: 0 }); run(2.0);
    ctl({ gear: 1, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(2.5);
  });

// 1JZ: turbo que responde antes
await demo('js/engines/1jz-gte.js', 'demo-1jz.wav',
  { bovMode: 'valve', backfireMode: 'overrun' }, ({ ctl, run }) => {
    ctl({ gear: 0, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(1.2);
    ctl({ gear: 1, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(3.0);
  });
// Diesels: lenta batendo, acelerada em neutro e duas marchas em carga
for (const [arq, nome, ecu] of [
  ['vw-20-tdi', 'demo-diesel-tdi.wav', { bovMode: 'none' }],
  ['cummins-6bt', 'demo-diesel-cummins.wav', { bovMode: 'flutter' }],
  ['mb-om352', 'demo-diesel-1113.wav', { bovMode: 'none' }],
  ['scania-v8', 'demo-diesel-scania.wav', { bovMode: 'none' }]
]) {
  await demo(`js/engines/${arq}.js`, nome, ecu, ({ ctl, run }) => {
    run(3.5);
    ctl({ throttle: 1 }); run(0.8); ctl({ throttle: 0 }); run(2.2);
    ctl({ gear: 1, throttle: 1 }); run(3.5);
    ctl({ gear: 2, throttle: 0 }); run(0.6); ctl({ throttle: 1 }); run(4.0);
    ctl({ throttle: 0 }); run(3.0);
  });
}
console.log('');
