import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.sampleRate = 48000;
let R = null;
globalThis.registerProcessor = (n, c) => { R = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));
const { jz2jzGte } = await import(pathToFileURL(path.join(ROOT, 'js/engines/2jz-gte.js')).href);

const proc = new R({ processorOptions: { profile: jz2jzGte } });
const send = (m) => proc.port.onmessage({ data: m });
const ctl = (c) => send(Object.assign({ type: 'controls' }, c));
send({ type: 'ecu', values: { bovMode: 'flutter' } });
const run = (sec) => {
  for (let i = 0; i < Math.round(sec * 48000 / 128); i++) {
    proc.process([], [[new Float32Array(128), new Float32Array(128)]]);
  }
};
ctl({ ignition: true, starter: true }); run(1.4); ctl({ starter: false }); run(2.2);
console.log('turboOn no synth:', proc.synth.turboOn, ' modo:', proc.phys.ecu.bovMode);
ctl({ gear: 0, throttle: 1 }); run(4);
console.log('em carga: rpm', proc.phys.rpm.toFixed(0), 'kmh', (proc.phys.speed*3.6).toFixed(0), 'boost', proc.phys.boost.toFixed(3), 'spool', proc.phys.spool.toFixed(3), 'bov', proc.phys.bov.toFixed(3));
ctl({ throttle: 0 });
for (const t of [0.02, 0.05, 0.1, 0.2, 0.35]) {
  run(t);
  console.log(`  +${t}s  bov=${proc.phys.bov.toFixed(3)}  rotor=${proc.phys.rotor.toFixed(3)}  vazao=${proc.phys.phi.toFixed(3)}  boost=${proc.phys.boost.toFixed(3)}`);
}
