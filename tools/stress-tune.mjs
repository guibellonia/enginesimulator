/* Varre TODOS os ajustes em rotacao alta e verifica que a rede nunca
   emudece nem produz NaN. */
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

const files = process.argv.slice(2);
const profiles = [];
for (const f of files.length ? files : ['js/engines/generic-i4.js']) {
  const mod = await import(pathToFileURL(path.join(ROOT, f)).href);
  for (const v of Object.values(mod)) if (v && v.cylinders) profiles.push(v);
}

let failures = 0;
for (const profile of profiles) {
  const proc = new Registered({ processorOptions: { profile } });
  const send = (m) => proc.port.onmessage({ data: m });
  const run = (sec) => {
    let peak = 0, bad = 0;
    for (let i = 0; i < Math.round(sec * SR / 128); i++) {
      const l = new Float32Array(128), r = new Float32Array(128);
      proc.process([], [[l, r]]);
      for (let s = 0; s < 128; s++) {
        if (!Number.isFinite(l[s])) bad++; else peak = Math.max(peak, Math.abs(l[s]));
      }
    }
    return { peak, bad };
  };
  send({ type: 'controls', ignition: true, starter: true });
  run(1.4);
  send({ type: 'controls', starter: false, throttle: 1 });
  run(2.5);   // sobe ate o corte

  const tune = { pipeScale: 1, muffler: 1, harshness: 1 };
  const ranges = {
    pipeScale: [0.45, 2.2],
    muffler: [0, 1.3],
    harshness: [0.35, 1.8]
  };
  let worst = Infinity, nan = 0;
  for (const key of Object.keys(ranges)) {
    const [lo, hi] = ranges[key];
    for (let k = 0; k <= 40; k++) {
      tune[key] = lo + (hi - lo) * (k / 40);
      send({ type: 'tune', values: { ...tune } });
      const r = run(0.06);
      nan += r.bad;
      worst = Math.min(worst, r.peak);
      if (r.peak < 1e-4) {
        console.log(`  FALHA ${profile.id}: mudo com ${key}=${tune[key].toFixed(3)}`);
        failures++;
      }
    }
    tune[key] = 1;
    send({ type: 'tune', values: { ...tune } });
  }
  const fim = run(1.0);
  // a protecao do sintetizador troca NaN por silencio: contar so NaN na saida nao ve nada
  const zerou = proc.synth.rescues;
  const ok = failures === 0 && nan === 0 && zerou === 0 && fim.peak > 1e-3;
  console.log(
    `${ok ? 'OK  ' : 'FALHA'} ${profile.id.padEnd(14)} ` +
    `pico min durante a varredura ${worst.toFixed(4)}  NaN ${nan}  zeradas ${zerou}  pico final ${fim.peak.toFixed(4)}`
  );
  if (!ok) failures++;
}
process.exit(failures ? 1 : 0);
