/* Imprime harmonicos da frequencia de ignicao e bandas de oitava
   para os trechos gerados por offline-render.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;

function readWav(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(40) / 4;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = b.readInt16LE(44 + i * 4) / 32767;
  return L;
}

function goertzel(a, i0, i1, hz) {
  const k = (2 * Math.PI * hz) / SR;
  const c = 2 * Math.cos(k);
  let s1 = 0, s2 = 0, s0;
  for (let i = i0; i < i1; i++) { s0 = a[i] + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.abs(s1 * s1 + s2 * s2 - c * s1 * s2)) / (i1 - i0);
}

const L = readWav(path.join(ROOT, 'tools/out/cenario.wav'));
const segs = [
  ['marcha lenta       ', 4.5, 6.5, 819],
  ['WOT neutro (pico)  ', 8.4, 8.7, 6400],
  ['1a marcha WOT      ', 13.5, 14.3, 5800],
  ['freio motor        ', 17.5, 18.5, 4300]
];
const perRev = 2; // I4 quatro tempos: 2 ignicoes por volta

for (const [name, t0, t1, rpm] of segs) {
  const i0 = (t0 * SR) | 0, i1 = (t1 * SR) | 0;
  const f = (rpm / 60) * perRev;
  const parts = [];
  for (const h of [0.5, 1, 2, 3, 4, 6, 8, 12]) {
    const e = goertzel(L, i0, i1, f * h);
    parts.push(`${h}f=${(20 * Math.log10(e + 1e-12)).toFixed(0)}`);
  }
  const oct = [];
  for (const b of [63, 125, 250, 500, 1000, 2000, 4000, 8000]) {
    let s = 0;
    for (let k = 0; k < 5; k++) s += goertzel(L, i0, i1, b * (0.85 + k * 0.075)) ** 2;
    oct.push(`${b}:${(10 * Math.log10(s + 1e-12)).toFixed(0)}`);
  }
  console.log(`${name} f=${f.toFixed(0)}Hz  ${parts.join(' ')}`);
  console.log(`${' '.repeat(name.length)} oitavas  ${oct.join(' ')}`);
}
