/* Mostra o carater da marcha lenta: envelope do escapamento e vaivem do rpm */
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
const mod = await import(pathToFileURL(path.join(ROOT, process.argv[2])).href);
const profile = Object.values(mod).find((v) => v && v.cylinders);

const proc = new R({ processorOptions: { profile } });
const send = (m) => proc.port.onmessage({ data: Object.assign({ type: 'controls' }, m) });
send({ ignition: true, starter: true });
const L = [], rpms = [];
for (let i = 0; i < Math.round(9 * SR / 128); i++) {
  if (i === Math.round(1.5 * SR / 128)) send({ starter: false });
  const l = new Float32Array(128), r = new Float32Array(128);
  proc.process([], [[l, r]]);
  if (i > Math.round(5 * SR / 128)) { for (let s = 0; s < 128; s++) L.push(l[s]); rpms.push(proc.phys.rpm); }
}
const cols = 108;
const step = Math.floor(L.length / cols);
const e = [];
let mx = 0, mn = 1;
for (let c = 0; c < cols; c++) {
  let p = 0;
  for (let k = 0; k < step; k++) p = Math.max(p, Math.abs(L[c * step + k]));
  e.push(p); mx = Math.max(mx, p); mn = Math.min(mn, p);
}
const rows = 11, g = Array.from({ length: rows }, () => new Array(cols).fill(' '));
for (let c = 0; c < cols; c++) {
  const d = 20 * Math.log10(e[c] / mx + 1e-9);
  const h = Math.round((1 + d / 26) * (rows - 1));
  for (let r2 = 0; r2 <= Math.max(0, h); r2++) g[rows - 1 - r2][c] = '#';
}
const rmin = Math.min(...rpms), rmax = Math.max(...rpms);
console.log(`\n${profile.label}`);
console.log(`marcha lenta: rpm entre ${rmin.toFixed(0)} e ${rmax.toFixed(0)} (vaivem ${(rmax - rmin).toFixed(0)} rpm)`);
console.log(`envelope do escapamento em ~4 s, modulacao ${(20 * Math.log10(mx / mn)).toFixed(1)} dB:`);
g.forEach((r2) => console.log('  |' + r2.join('')));
