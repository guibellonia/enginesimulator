/* Testa backfire (padrao / 2-step / 3-step) e os modos de alivio do turbo */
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

/* Nivel e fator de crista. Contar picos nao serve quando os estouros sao
   continuos (2-step): eles sobem o proprio rms e somem do limiar. */
function metrics(sig, from, to) {
  let pk = 0, sum = 0;
  for (let i = from; i < to; i++) { const v = Math.abs(sig[i]); if (v > pk) pk = v; sum += v * v; }
  const rms = Math.sqrt(sum / (to - from));
  return { pk, rms, crista: 20 * Math.log10(pk / (rms + 1e-12)) };
}

const outDir = path.join(ROOT, 'tools/out');
fs.mkdirSync(outDir, { recursive: true });

async function load(f) {
  const mod = await import(pathToFileURL(path.join(ROOT, f)).href);
  return Object.values(mod).find((v) => v && v.cylinders);
}

async function test(file, label, ecu, script) {
  const profile = await load(file);
  const proc = new R({ processorOptions: { profile } });
  const send = (m) => proc.port.onmessage({ data: m });
  const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
  send({ type: 'ecu', values: ecu });
  const L = [], Rr = [];
  const run = (sec) => {
    for (let i = 0; i < Math.round(sec * SR / 128); i++) {
      const l = new Float32Array(128), r = new Float32Array(128);
      proc.process([], [[l, r]]);
      for (let s = 0; s < 128; s++) { L.push(l[s]); Rr.push(r[s]); }
    }
  };
  ctl({ ignition: true, starter: true });
  run(1.4); ctl({ starter: false }); run(2.2);
  const mark = L.length;
  script({ ctl, run, send });
  const m = metrics(L, mark, L.length);
  const name = `ecu-${profile.id}-${label}.wav`;
  writeWav(path.join(outDir, name), L, Rr);
  console.log(
    `${label.padEnd(20)} ${profile.id.padEnd(16)}` +
    ` pico ${(20 * Math.log10(m.pk)).toFixed(1).padStart(6)} dB` +
    `  rms ${(20 * Math.log10(m.rms)).toFixed(1).padStart(6)} dB` +
    `  crista ${m.crista.toFixed(1).padStart(5)} dB` +
    `  rpm ${proc.phys.rpm.toFixed(0).padStart(5)}  -> ${name}`);
}

console.log('');
await test('js/engines/corvette-v8-cam.js', 'backfire-manual', { backfireMode: 'off' }, ({ ctl, run, send }) => {
  for (let k = 0; k < 5; k++) { send({ type: 'backfire', strength: 1 }); run(0.5); }
});
for (const modo of ['off', 'overrun']) {
  await test('js/engines/corvette-v8-cam.js', `desacel-${modo}`, { backfireMode: modo, popIntensity: 1 }, ({ ctl, run }) => {
    ctl({ gear: 0, throttle: 1 }); run(2.5); ctl({ gear: 1 }); run(2.5);
    ctl({ throttle: 0 }); run(4.0);
  });
}
for (const modo of ['off', '2step']) {
  await test('js/engines/corvette-v8-cam.js', `largada-${modo}`, { backfireMode: modo, twoStepRpm: 3800 }, ({ ctl, run }) => {
    ctl({ throttle: 1 }); run(4.0);
  });
}
await test('js/engines/corvette-v8-cam.js', '3step', { backfireMode: '3step', threeStepRpm: 5000 }, ({ ctl, run }) => {
  ctl({ gear: 0, throttle: 1 }); run(3.0); ctl({ gear: 1 }); run(4.0);
});
await test('js/engines/2jz-gte.js', 'bov-valvula', { bovMode: 'valve' }, ({ ctl, run }) => {
  ctl({ gear: 0, throttle: 1 }); run(3.5); ctl({ throttle: 0 }); run(1.6);
  ctl({ gear: 1, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(2.0);
});
await test('js/engines/2jz-gte.js', 'bov-flutter', { bovMode: 'flutter' }, ({ ctl, run }) => {
  ctl({ gear: 0, throttle: 1 }); run(3.5); ctl({ throttle: 0 }); run(1.6);
  ctl({ gear: 1, throttle: 1 }); run(3.0); ctl({ throttle: 0 }); run(2.0);
});
console.log('');
