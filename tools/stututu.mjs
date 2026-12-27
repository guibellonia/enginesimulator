/*
 * stututu.mjs - mede o stututu do app do mesmo jeito que foi medido na
 * gravacao de referencia (R34 com RB26, https://youtu.be/D3djVW3dSGA, 10 s).
 * Cada golpe e uma silaba, e o que importa e a ordem das partes: "tu" grave,
 * virada, chiado, silencio, de novo. Medir so o volume por faixa engana: um
 * chiado picotado passa na conta e soa como vento. Uma puxada, pe fora, escuta.
 *
 *   node tools/stututu.mjs [motor] [--mapa] [--wav] [--proc=outro-processador.js]
 */
import fs from 'node:fs';
import vm from 'node:vm';

const SR = 48000; globalThis.sampleRate = SR; let Proc = null; globalThis.registerProcessor = (n, c) => { Proc = c; }; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
const other = process.argv.find((a) => a.startsWith('--proc=')); vm.runInThisContext(fs.readFileSync(other ? other.slice(7) : new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8'));
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { buildProfile } = await import('../js/setup/parts.js'), id = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'vf-skyline-r34', base = ENGINE_PROFILES.find((p) => p.id === id), p = buildProfile(base, {});
const T_LIFT = 2.6, T_END = 5.2;

function render(mix) {
  const proc = new Proc({ processorOptions: { profile: p } }), send = (m) => proc.port.onmessage({ data: m }), out = new Float32Array(Math.round(T_END * SR / 128) * 128), hits = [], note = [];
  send({ type: 'profile', profile: p, warm: true }); send({ type: 'mix', values: { ...p.mix, ...mix } }); send({ type: 'tune', values: { pipeScale: 1, muffler: 1, harshness: 1, ...p.synth, leveling: 0 } }); send({ type: 'ecu', values: { ...p.ecu, backfireMode: 'off', bovMode: 'flutter' } }); send({ type: 'controls', gear: -1, throttle: 1 });
  proc.phys.rpm = p.turbo.fullRpm; proc.phys.omega = proc.phys.rpm * Math.PI / 30; proc.phys.rotor = 0.8; let was = 0;
  for (let i = 0, off = 0; off < out.length; i++, off += 128) { const t = off / SR; if (Math.abs(t - T_LIFT) < 64 / SR) send({ type: 'controls', gear: -1, throttle: 0 }); if (t < T_LIFT) { proc.phys.rpm = p.engine.limiterRpm * (0.6 + 0.28 * t / T_LIFT); proc.phys.omega = proc.phys.rpm * Math.PI / 30; } const l = new Float32Array(128), r = new Float32Array(128); proc.process([], [[l, r]]); for (let k = 0; k < 128; k++) out[off + k] = (l[k] + r[k]) / 2; const f = proc.phys.phi; if (proc.phys.surging && f < 0 && was >= 0) hits.push(t - T_LIFT); was = f; note.push(proc.phys.rotor * p.turbo.whistleHz); }
  return { out, hits, note };
}
export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = 0; k < l / 2; k++) { const u = i + k, v = u + l / 2, xr = re[v] * cr - im[v] * ci, xi = re[v] * ci + im[v] * cr; re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
const power = (x, t, N) => { const s = Math.round(t * SR - N / 2), re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[s + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); return (a, b) => { let e = 0; for (let k = Math.max(1, Math.ceil(a * N / SR)); k <= b * N / SR; k++) e += re[k] * re[k] + im[k] * im[k]; return 10 * Math.log10(e / (N * N) * 16 + 1e-14); }; };
const rms = (x, a, b) => { let e = 0; for (let i = Math.round(a * SR); i < b * SR; i++) e += x[i] * x[i]; return 10 * Math.log10(e / ((b - a) * SR) + 1e-14); };

/* So o que pulsa no ritmo dos golpes, por quarto de oitava: motor e fundo nao
   entram. Cada linha junta golpes vizinhos, do comeco ao fim do alivio. */
const HOP = 120, F = []; for (let f = 170; f < 13500; f *= 2 ** 0.25) F.push(f);
const GROUPS = [[1, 2], [3, 4], [5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15]];
const REF = ['44 40 35 28 30 34 37 41 46 41 54 42 43 47 39 38 37 39 39 41 32 35 34 36 37 38', '49 38 30 23 33 36 45 42 47 43 38 40 41 42 43 40 39 39 38 32 35 35 35 36 38 39', '47 35 30 26 36 44 47 45 50 48 53 49 50 44 42 41 38 38 28 35 34 35 38 40 42 40', '36 31 29 31 41 43 48 53 56 48 47 43 45 44 41 39 41 34 29 38 35 36 37 39 41 42', '46 39 43 34 41 47 46 47 54 43 58 43 45 44 41 42 39 33 35 37 36 36 40 40 41 44', '46 44 35 36 37 48 48 49 54 46 48 43 45 43 42 41 32 32 36 35 36 38 40 40 42 44'].map((r) => r.split(' ').map((v) => -Number(v)));
function envs(x, t0) { const N = 131072, s0 = Math.round(t0 * SR), re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[s0 + i] || 0; fft(re, im); return F.map((fc) => { const r = new Float64Array(N), q = new Float64Array(N); for (let k = Math.floor(fc * 0.7 * N / SR); k < fc * 1.4 * N / SR; k++) { const d = Math.log2(k * SR / N / fc) * 6, w = Math.exp(-0.5 * (d / 0.75) ** 2); r[k] = re[k] * w * 2; q[k] = -im[k] * w * 2; } fft(r, q); const e = []; for (let i = 0; i * HOP < N; i++) { let u = 0; for (let j = -60; j < 60; j++) { const v = i * HOP + j; if (v >= 0 && v < N) u += (r[v] * r[v] + q[v] * q[v]) / N / N; } e.push(u / 240); } return e; }); }

const all = render({}), solo = render({ exhaust: 0, intake: 0, block: 0, mech: 0, knock: 0, whine: 0 }), h = all.hits, full = rms(all.out, T_LIFT - 0.5, T_LIFT - 0.02), db = (v) => 10 * Math.log10(v + 1e-12), dt = HOP / SR;
console.log(`${base.car}: ${h.length} golpes`); console.log('intervalos, ms:', h.slice(1).map((t, i) => Math.round((t - h[i]) * 1000)).join(' ')); console.log('           R34: 130 110 110 100 95 90 85 85 75 75 80 70 70 70 70 75 65');
const E = envs(solo.out, T_LIFT), lock = (k) => { const a = h[k - 1], m = h[k], b = h[k + 1]; return E.map((e) => { let A = 0, B = 0, W = 0; for (let i = Math.ceil(a / dt); i < b / dt; i++) { const t = i * dt, ph = t < m ? (t - m) / (m - a) : (t - m) / (b - m), w = 0.5 + 0.5 * Math.cos(Math.PI * ph); A += w * (e[i] || 0) * Math.cos(2 * Math.PI * ph); B += w * (e[i] || 0) * Math.sin(2 * Math.PI * ph); W += w; } return [2 * A / W, 2 * B / W]; }); };
const rows = GROUPS.map((g) => { const sum = F.map(() => [0, 0]); let c = 0; for (const k of g) if (k < h.length - 1) { lock(k).forEach(([a, b], i) => { sum[i][0] += a; sum[i][1] += b; }); c++; } return sum.map(([a, b]) => db(Math.hypot(a, b) / Math.max(1, c))); });
const part = (r, a, b) => { let m = [-99, 0], t = 0; F.forEach((f, i) => { if (f >= a && f <= b) { t += 10 ** (r[i] / 10); if (r[i] > m[0]) m = [r[i], f]; } }); return [db(t), m[1], m[0]]; };
/* o assobio e a crista na nota do rotor; o "s" e o resto acima de 1,9 kHz */
const split = (r, u) => { const t = part(r, 160, 700); let i = 0; F.forEach((f, k) => { if (Math.abs(Math.log2(f / u)) < Math.abs(Math.log2(F[i] / u))) i = k; }); const near = [i - 1, i, i + 1].filter((k) => k < F.length), U = Math.max(...near.map((k) => r[k])); let s = 0; F.forEach((f, k) => { if (f > 1900 && Math.abs(k - i) > 1) s += 10 ** (r[k] / 10); }); return { t: t[0], tf: t[1], U, s: db(s) }; };
const refU = [5650, 4900, 4300, 3700, 3150, 2800];
console.log('\ngolpes        app: "u" (Hz)  assobio     "s"      |  R34: "u" (Hz)  assobio     "s"     contra o "u" do comeco, em dB (no app o assobio nao pulsa, de proposito)');
const z = rows.map((r, i) => { const m = GROUPS[i][0], u = solo.note[Math.round((T_LIFT + (h[Math.min(m + 1, h.length - 1)] || 0)) * SR / 128)]; return [split(r, u), split(REF[i], refU[i]), u]; }), a0 = z[0][0].t, r0 = z[1][1].t;
z.forEach(([a, r, u], i) => console.log(`${GROUPS[i].join(',').padEnd(10)}  ${(a.t - a0).toFixed(0).padStart(6)} (${a.tf.toFixed(0)})  ${(a.U - a0).toFixed(0).padStart(5)} (${u.toFixed(0)})  ${(a.s - a0).toFixed(0).padStart(5)}      |      ${(r.t - r0).toFixed(0).padStart(4)} (${r.tf.toFixed(0)})  ${(r.U - r0).toFixed(0).padStart(5)} (${refU[i]})  ${(r.s - r0).toFixed(0).padStart(5)}`));
console.log(`\n"u" do comeco contra o motor de pe embaixo: ${(a0 - full).toFixed(0)} dB`);
if (process.argv.includes('--mapa')) rows.forEach((r, i) => console.log(`${GROUPS[i].join(',').padEnd(9)} ${r.map((v) => String(Math.round(v - a0)).padStart(3)).join(' ')}`));
if (process.argv.includes('--wav')) { const x = all.out, b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); fs.mkdirSync(new URL('out/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL(`out/stututu-${id}.wav`, import.meta.url), b); }
