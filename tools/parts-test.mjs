/*
 * parts-test.mjs - ouve as montagens da oficina: cada opcao sozinha e varias
 * pecas trocadas de uma vez, sorteadas sempre iguais. Varre o giro com o pe
 * no fundo e solta. Procura som que emudece, estoura, vira NaN ou precisa da
 * protecao, e peca que muda o volume mais do que um carro mudaria.
 *
 *   node tools/parts-test.mjs [trecho do nome ...]
 */
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';

const SR = 48000, me = new URL(import.meta.url), part = process.argv.find((a) => a.startsWith('--parte=')), want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!part) {
  const P = Math.max(2, Math.min(8, os.cpus().length - 2)); let left = P, n = 0; const bad = [];
  for (let k = 0; k < P; k++) fork(me, [...want, `--parte=${k}/${P}`]).on('message', (m) => { n += m.n; bad.push(...m.bad); }).on('exit', (c) => { if (c) bad.push(`processo ${k} caiu`); if (--left) return; for (const b of bad.slice(0, 25)) console.log('  ' + b); console.log(bad.length ? `${bad.length} problemas em ${n} montagens` : `tudo certo: ${n} montagens`); process.exit(bad.length ? 1 : 0); });
} else {
  globalThis.sampleRate = SR; let Proc = null; globalThis.registerProcessor = (n, c) => { Proc = c; }; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
  vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8'));
  const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { PARTS, optionsOf, buildProfile, tidy, presetsFor } = await import('../js/setup/parts.js'), [k0, P] = part.slice(8).split('/').map(Number), bad = []; let n = 0;
  const jobs = []; ENGINE_PROFILES.filter((p) => !want.length || want.some((w) => p.id.includes(w))).forEach((b, q) => {
    const mix = Array.from({ length: 8 }, (_, k) => { let z = (q * 977 + k * 7919 + 5) >>> 0; const rnd = () => ((z = (z * 1664525 + 1013904223) >>> 0) >>> 8) / 16777216, s = {}; for (const pt of PARTS) if (rnd() < 0.7) { const o = optionsOf(pt, b, s).filter((x) => !x.off); s[pt.id] = o[Math.floor(rnd() * o.length)].id; } return s; });
    const one = ['admissao', 'coletor', 'abafador', 'ponteira', 'escape'].flatMap((id) => optionsOf(PARTS.find((p) => p.id === id), b, {}).filter((o) => o.id !== 'original' && !o.off).map((o) => ({ [id]: o.id })));
    jobs.push([b, [{}, ...one.filter((_, i) => (i + q) % 4 === 0), ...mix, ...presetsFor(b).map((p) => p.setup)]]);
  });
  jobs.forEach(([b, list], q) => {
    if (q % P !== k0) return; let base = 0;
    list.forEach((s, j) => {
      const p = buildProfile(b, tidy(b, s)), L = p.engine.limiterRpm, proc = new Proc({ processorOptions: { profile: p } }), send = (m) => proc.port.onmessage({ data: m }); n++;
      send({ type: 'profile', profile: p, warm: true }); send({ type: 'mix', values: p.mix }); send({ type: 'tune', values: { pipeScale: 1, muffler: 1, harshness: 1, ...p.synth, leveling: 0 } }); send({ type: 'ecu', values: p.ecu }); send({ type: 'controls', gear: 2, throttle: 1 });
      const N = Math.round(1.1 * SR / 128); let e = 0, m = 0, pk = 0, nan = false;
      for (let i = 0; i < N; i++) { const t = i / N; if (i === Math.round(N * 0.8)) send({ type: 'controls', gear: 2, throttle: 0 }); if (t < 0.8) { proc.phys.rpm = L * (0.25 + 0.88 * t); proc.phys.omega = proc.phys.rpm * Math.PI / 30; } const l = new Float32Array(128), r = new Float32Array(128); proc.process([], [[l, r]]); for (let k = 0; k < 128; k++) { const v = (l[k] + r[k]) / 2; if (!Number.isFinite(v)) nan = true; pk = Math.max(pk, Math.abs(v)); if (t > 0.1 && t < 0.8) { e += v * v; m++; } } }
      const db = 10 * Math.log10(e / m + 1e-12), say = (w) => bad.push(`${b.id} ${JSON.stringify(s)}: ${w}`); if (!j) base = db;
      if (nan) say('NaN'); if (proc.synth.rescues) say(`${proc.synth.rescues} resgates`); if (pk > 1.6) say(`pico ${pk.toFixed(2)}`); if (db < -45) say(`mudo, ${db.toFixed(0)} dB`); if (Object.keys(s).length === 1 && !('silencioso' in Object.fromEntries(Object.entries(s).map(([, v]) => [v, 1]))) && Math.abs(db - base) > 9) say(`${(db - base).toFixed(1)} dB contra o original`);
    });
  });
  process.send({ n, bad }, () => process.exit(0));
}
