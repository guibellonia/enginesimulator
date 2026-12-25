/*
 * offline-render.mjs
 * ------------------------------------------------------------------
 * Roda o AudioWorklet fora do navegador (Node) para calibrar o DSP:
 * gera arquivos .wav de cenarios e imprime nivel/espectro de cada trecho.
 *
 *   node tools/offline-render.mjs
 * ------------------------------------------------------------------
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;

/* ---- stubs do ambiente AudioWorklet ---- */
globalThis.sampleRate = SR;
globalThis.currentTime = 0;
let Registered = null;
globalThis.registerProcessor = (name, cls) => { Registered = cls; };
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = { postMessage: () => {}, onmessage: null };
  }
};

const src = fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8');
vm.runInThisContext(src, { filename: 'engine-processor.js' });

const { genericI4 } = await import(
  pathToFileURL(path.join(ROOT, 'js/engines/generic-i4.js')).href
);

/* ---- driver ---- */
class Rig {
  constructor(profile) {
    this.proc = new Registered({ processorOptions: { profile } });
    this.L = [];
    this.R = [];
    this.marks = [];
    this.t = 0;
  }
  send(msg) { this.proc.port.onmessage({ data: msg }); }
  controls(c) { this.send(Object.assign({ type: 'controls' }, c)); }
  run(seconds, label) {
    const start = this.L.length;
    const blocks = Math.round((seconds * SR) / 128);
    for (let i = 0; i < blocks; i++) {
      const l = new Float32Array(128);
      const r = new Float32Array(128);
      this.proc.process([], [[l, r]]);
      for (let s = 0; s < 128; s++) { this.L.push(l[s]); this.R.push(r[s]); }
    }
    if (label) this.marks.push({ label, start, end: this.L.length, rpm: this.proc.phys.rpm, run: this.proc.phys.running, fuel: this.proc.phys.fuelOn, spd: this.proc.phys.speed * 3.6 });
    this.t += seconds;
  }
}

/* ---- analise ---- */
function stats(arr, a, b) {
  let peak = 0, sum = 0;
  for (let i = a; i < b; i++) {
    const v = arr[i];
    const m = Math.abs(v);
    if (m > peak) peak = m;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / Math.max(1, b - a));
  return { peak, rms, dbPeak: 20 * Math.log10(peak + 1e-12), dbRms: 20 * Math.log10(rms + 1e-12) };
}

/** Goertzel: energia numa frequencia especifica */
function goertzel(arr, a, b, hz) {
  const n = b - a;
  const k = (2 * Math.PI * hz) / SR;
  const coeff = 2 * Math.cos(k);
  let s0 = 0, s1 = 0, s2 = 0;
  for (let i = a; i < b; i++) {
    s0 = arr[i] + coeff * s1 - s2;
    s2 = s1; s1 = s0;
  }
  return Math.sqrt(s1 * s1 + s2 * s2 - coeff * s1 * s2) / n;
}

/** Centroide espectral aproximado (brilho) via banco de bandas */
function brightness(arr, a, b) {
  const bands = [60, 120, 250, 500, 1000, 2000, 4000, 8000];
  let num = 0, den = 0;
  for (const f of bands) {
    const e = goertzel(arr, a, b, f);
    num += e * f; den += e;
  }
  return den > 0 ? num / den : 0;
}

function writeWav(file, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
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

/* ---- cenario ---- */
const outDir = path.join(ROOT, 'tools', 'out');
fs.mkdirSync(outDir, { recursive: true });

const rig = new Rig(genericI4);
rig.run(0.3);
rig.controls({ ignition: true });
rig.controls({ starter: true });
rig.run(1.1, 'partida (cranking)');
rig.controls({ starter: false });
rig.run(1.4, 'pegando / flare');
rig.run(3.0, 'marcha lenta');
rig.controls({ throttle: 1 });
rig.run(0.9, 'blip WOT em neutro');
rig.controls({ throttle: 0 });
rig.run(1.6, 'desacelera livre (neutro)');
rig.controls({ gear: 0, throttle: 0.9 });
rig.run(3.0, '1a marcha acelerando');
rig.controls({ gear: 1 });
rig.run(2.5, '2a marcha acelerando');
rig.controls({ throttle: 0 });
rig.run(3.0, 'FREIO MOTOR (pe fora, em marcha)');
rig.controls({ gear: -1 });
rig.run(1.5, 'neutro voltando pra lenta');
rig.controls({ ignition: false });
rig.run(2.5, 'desligando');

writeWav(path.join(outDir, 'cenario.wav'), rig.L, rig.R);

const g = stats(rig.L, 0, rig.L.length);
console.log(`\narquivo: tools/out/cenario.wav  (${(rig.L.length / SR).toFixed(1)} s)`);
console.log(`global: pico ${g.dbPeak.toFixed(1)} dBFS   rms ${g.dbRms.toFixed(1)} dBFS\n`);

const perRev = genericI4.cylinders.length * (360 / genericI4.engine.cycleDeg);
console.log('trecho                              rpm   km/h  on fuel  pico dB  rms dB  f.ign  E@f    brilho');
console.log('-'.repeat(96));
for (const m of rig.marks) {
  const a = m.start + Math.floor((m.end - m.start) * 0.45);
  const b = m.end;
  const st = stats(rig.L, a, b);
  const fFire = (m.rpm / 60) * perRev;
  const eFire = fFire > 5 ? goertzel(rig.L, a, b, fFire) : 0;
  const br = brightness(rig.L, a, b);
  console.log(
    m.label.padEnd(36) +
    m.rpm.toFixed(0).padStart(6) +
    m.spd.toFixed(0).padStart(7) +
    (m.run ? '  S' : '  N') +
    (m.fuel ? '   S' : '   N') +
    st.dbPeak.toFixed(1).padStart(9) +
    st.dbRms.toFixed(1).padStart(8) +
    fFire.toFixed(0).padStart(7) +
    eFire.toFixed(4).padStart(8) +
    br.toFixed(0).padStart(9)
  );
}
console.log('');
