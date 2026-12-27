/*
 * noise-check.mjs - quanto de cada motor e motor, e quanto e chiado.
 *
 * Desliga uma fonte por vez e subtrai: o que sobra e a fonte, sozinha. As
 * sementes do acaso sao as mesmas nas duas voltas, entao a conta e exata.
 * Tudo em dB(A), que e como o ouvido pesa, e em relacao ao escape limpo.
 *
 *   ar       turbulencia, fluxo e ruido multiplicativo do escape, mais o sopro da
 *            admissao (so o ruido dela: a puxada de cada valvula e som de motor)
 *   valvula  o trem de valvulas
 *   batida   a voz do diesel no bloco (batida, chiado dela e chocalho)
 *
 *   node tools/noise-check.mjs [trecho do nome ...]
 */
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import { ENGINE_PROFILES } from '../js/engines/index.js';

const SR = 48000, N = 32768, me = new URL(import.meta.url), part = process.argv.find((a) => a.startsWith('--parte=')), want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const LIST = ENGINE_PROFILES.filter((p) => !want.length || want.some((w) => p.id.includes(w)));
/** [nome, giro como fracao entre a lenta e o corte, pe] */
export const CASES = [['lenta', 0, 0], ['passeio', 0.22, 0.22], ['meia', 0.45, 0.45], ['cheio', 0.80, 1]];
/** Limites tirados dos motores que ja soavam limpos (Skyline, Supra, 350Z, M3 GTR,
    Corvette). Na lenta o escape limpo e quase mudo: por isso a folga la. */
const MAX = { ar: [6, -5, -10, -9], valvula: [-2, -14, -24, -30], batida: [9.5, 1, -8, -25] };

if (!part) {
  const P = Math.max(2, Math.min(8, os.cpus().length - 2)), rows = []; let left = P;
  for (let k = 0; k < P; k++) fork(me, [...want, `--parte=${k}/${P}`]).on('message', (m) => rows.push(...m)).on('exit', () => {
    if (--left) return; rows.sort((a, b) => a.k - b.k); let bad = 0; console.log(' '.repeat(20) + ['ar', 'valvula', 'batida'].map((n) => n.padEnd(26)).join('') + '\n' + ' '.repeat(20) + (CASES.map((c) => c[0].slice(0, 5).padStart(6)).join('') + '  ').repeat(2));
    for (const r of rows) { const cell = (n) => (r[n] ? r[n].map((v, i) => { const over = v > MAX[n][i] + 0.05; if (over) bad++; return (v.toFixed(0) + (over ? '!' : ' ')).padStart(6); }).join('') + '  ' : ''); console.log(r.id.padEnd(20) + cell('ar') + cell('valvula') + cell('batida')); }
    console.log(bad ? `${bad} medidas acima do limite (!)` : 'tudo dentro do limite'); process.exit(bad ? 1 : 0);
  });
} else {
  globalThis.sampleRate = SR; let Proc = null; globalThis.registerProcessor = (n, c) => { Proc = c; }; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
  vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8'));
  const [k0, P] = part.slice(8).split('/').map(Number), W = Float64Array.from({ length: N / 2 }, (_, i) => { const f = i * SR / N, q = f * f, a = 12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); return (a * 1.2589) ** 2; });
  const fft = (re, im) => { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let L = 2; L <= N; L <<= 1) { const w = -2 * Math.PI / L; for (let k = 0; k < L / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k); for (let i = 0; i < N; i += L) { const a = i + k, b = a + L / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } } };
  const dbA = (x) => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); let e = 0; for (let i = 1; i < N / 2; i++) e += (re[i] ** 2 + im[i] ** 2) * W[i]; return 10 * Math.log10(e + 1e-20); };
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  function render(profile, rpm, thr, change, calm) {
    const p = structuredClone(profile); p.synth = { ...p.synth, leveling: 0 }; p.mix.turbo = 0; p.mix.whine = 0; change(p); const proc = new Proc({ processorOptions: { profile: p } }), send = (m) => proc.port.onmessage({ data: m });
    if (calm) proc.synth.nzIntake.process = () => 0;
    send({ type: 'profile', profile: p, warm: true }); send({ type: 'mix', values: p.mix }); send({ type: 'tune', values: p.synth }); send({ type: 'ecu', values: { ...p.ecu, backfireMode: 'off', bovMode: 'none' } }); send({ type: 'controls', gear: 2, throttle: thr }); const skip = 90, n = Math.ceil(N / 128), out = new Float64Array(n * 128);
    for (let i = 0; i < skip + n; i++) { proc.phys.rpm = rpm; proc.phys.omega = rpm * Math.PI / 30; const l = new Float32Array(128), r = new Float32Array(128); proc.process([], [[l, r]]); if (i >= skip) for (let s = 0; s < 128; s++) out[(i - skip) * 128 + s] = (l[s] + r[s]) / 2; }
    return out;
  }
  const only = (bus) => (p) => { for (const k of Object.keys(p.mix)) if (k !== 'master' && k !== bus) p.mix[k] = 0; }, still = (p) => { p.combustion.turbulence = 0; p.exhaust.flowNoise = 0; p.synth.airNoise = 0; }, rows = [];
  LIST.forEach((p, k) => {
    if (k % P !== k0) return; const L = p.engine.limiterRpm, I = p.engine.idleRpm, r = { k, id: p.id, ar: [], valvula: [] }; if (p.engine.fuel === 'diesel') r.batida = [];
    for (const [, f, thr] of CASES) {
      const rpm = I + (L - I) * f, ex = render(p, rpm, thr, only('exhaust')), clean = render(p, rpm, thr, (q) => { only('exhaust')(q); still(q); }), ref = dbA(clean), inA = sub(render(p, rpm, thr, only('intake')), render(p, rpm, thr, only('intake'), true)), mech = render(p, rpm, thr, only('mech')), rest = render(p, rpm, thr, (q) => { only('mech')(q); q.mechanical.tickLevel = 0; });
      const pw = (v) => 10 ** (v / 10); r.ar.push(10 * Math.log10(pw(dbA(sub(ex, clean))) + pw(dbA(inA))) - ref); r.valvula.push(dbA(sub(mech, rest)) - ref); if (r.batida) r.batida.push(dbA(render(p, rpm, thr, only('knock'))) - ref);
    }
    rows.push(r);
  });
  process.send(rows, () => process.exit(0));
}
