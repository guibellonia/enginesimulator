import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { renderImpulse } = await import(pathToFileURL(path.join(ROOT, 'js/audio/impulse.js')).href);
const { ENGINE_PROFILES } = await import(pathToFileURL(path.join(ROOT, 'js/engines/index.js')).href);
const SR = 48000;
function goertzel(a, hz) {
  const k = 2 * Math.PI * hz / SR, c = 2 * Math.cos(k);
  let s1 = 0, s2 = 0, s0;
  for (let i = 0; i < a.length; i++) { s0 = a[i] + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.abs(s1 * s1 + s2 * s2 - c * s1 * s2));
}
console.log('\nperfil            IR ms  pico    ganho de banda (dB) @ 60 125 250 500 1k 2k 4k');
for (const p of ENGINE_PROFILES) {
  const ir = renderImpulse(SR, p.cabin);
  let pk = 0; for (const v of ir[0]) pk = Math.max(pk, Math.abs(v));
  const sp = [60, 125, 250, 500, 1000, 2000, 4000]
    .map((f) => (20 * Math.log10(goertzel(ir[0], f) + 1e-9)).toFixed(0).padStart(4)).join('');
  console.log(`${p.id.padEnd(17)} ${(ir[0].length / 48).toFixed(0).padStart(4)}  ${pk.toFixed(3)}  ${sp}`);
}
console.log('');
