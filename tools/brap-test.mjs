/*
 * brap-test.mjs - a lenta dos rotativos de janela brava.
 * O brap e um ciclo: queima umas tantas vezes, gira muda outras tantas, e
 * recomeca. Confere o ritmo, o silencio entre as batidas, que ele some com o
 * pe no fundo e com janelas de rua, e que o motor pega e segura a lenta.
 *
 *   node tools/brap-test.mjs [--ver]
 */
import fs from 'node:fs';
import vm from 'node:vm';

const SR = 48000; let Proc = null; globalThis.sampleRate = SR; globalThis.registerProcessor = (n, c) => { Proc = c; }; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8'));
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { buildProfile, optionsOf, PARTS } = await import('../js/setup/parts.js'), bad = [], see = process.argv.includes('--ver');

const car = (p, warm = true) => { const pr = new Proc({ processorOptions: { profile: p } }), send = (m) => pr.port.onmessage({ data: m }), out = []; send({ type: 'mix', values: p.mix }); send({ type: 'ecu', values: { ...p.ecu, bovMode: p.turbo.bovMode, backfireMode: 'off' } }); send({ type: 'profile', profile: p, warm });
  return { pr, send, run(s, rpm) { out.length = 0; for (let i = 0; i < s * SR / 128; i++) { if (rpm) pr.phys.omega = rpm * Math.PI / 30; const l = new Float32Array(128), r = new Float32Array(128); pr.process([], [[l, r]]); for (const v of l) out.push(v); } return out; } }; };
/** envelope de 200 a 2500 Hz: quanto ele bate, em que ritmo, e a queda entre as batidas */
const beat = (x) => { let a = 0, b = 0; const kh = 1 - Math.exp(-2 * Math.PI * 200 / SR), kl = 1 - Math.exp(-2 * Math.PI * 2500 / SR), e = []; let q = 0, n = 0; for (const v of x) { a += (v - a) * kh; b += (v - a - b) * kl; q += b * b; if (++n === 960) { e.push(Math.sqrt(q / n)); q = n = 0; } } const m = e.reduce((s, v) => s + v, 0) / e.length, so = [...e].sort((s, v) => s - v); let top = 0, hz = 0; for (let f = 2; f < 12; f += 0.05) { let c = 0, s = 0; e.forEach((v, i) => { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / e.length); c += w * (v - m) * Math.cos(2 * Math.PI * f * i * 0.02); s += w * (v - m) * Math.sin(2 * Math.PI * f * i * 0.02); }); const d = Math.hypot(c, s) * 4 / e.length / m; if (d > top) { top = d; hz = f; } } return { hz, depth: top, drop: 20 * Math.log10(so[so.length * 0.92 | 0] / so[so.length * 0.10 | 0]) }; };

const ports = PARTS.find((p) => p.id === 'comando');
for (const b of ENGINE_PROFILES.filter((p) => p.engine.cycleDeg === 360)) for (const o of optionsOf(ports, b, {})) {
  const p = buildProfile(b, { comando: o.id }), brap = p.combustion.brap, name = `${b.id}, ${o.name}`, c = car(p); c.run(2); const q = beat(c.run(5)), idle = c.pr.phys.rpm;
  c.send({ type: 'controls', throttle: 1 }); c.run(0.6, 4500); const wot = beat(c.run(2, 4500));
  const cold = car(p, false); cold.send({ type: 'controls', ignition: true, starter: true }); let t = 0; while (t < 6 && !cold.pr.phys.running) { cold.run(0.2); t += 0.2; } cold.send({ type: 'controls', starter: false }); cold.run(4); const r = cold.pr.phys;
  if (see) console.log(name.padEnd(36), `${idle.toFixed(0)} rpm  ${q.hz.toFixed(2)} batidas/s  forca ${(q.depth * 100).toFixed(0)}%  queda ${q.drop.toFixed(0)} dB | no fundo ${(wot.depth * 100).toFixed(0)}% | partida ${t.toFixed(1)} s, ${r.rpm.toFixed(0)} rpm`);
  if (!r.running || Math.abs(r.rpm - p.engine.idleRpm) > p.engine.idleRpm * 0.08) bad.push(`${name}: partida fria parou em ${r.rpm.toFixed(0)} rpm`);
  if (wot.depth > 0.25) bad.push(`${name}: brap com o pe no fundo (${(wot.depth * 100).toFixed(0)}%)`);
  if (!brap) { if (q.depth > 0.35) bad.push(`${name}: lenta devia ser lisa (${(q.depth * 100).toFixed(0)}%)`); continue; }
  const want = idle / 30 / brap.fires.length; if (Math.abs(q.hz - want) > want * 0.08) bad.push(`${name}: ${q.hz.toFixed(2)} batidas/s, devia ser ${want.toFixed(2)}`);
  if (q.depth < 0.6) bad.push(`${name}: brap fraco (${(q.depth * 100).toFixed(0)}%)`); if (q.drop < 15) bad.push(`${name}: so ${q.drop.toFixed(0)} dB entre as batidas`);
}
for (const x of bad) console.log('  ' + x);
console.log(bad.length ? `${bad.length} problemas` : 'tudo certo no brap'); process.exit(bad.length ? 1 : 0);
