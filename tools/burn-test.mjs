/*
 * burn-test.mjs - soltar a embreagem com o motor no corte, em todos os motores.
 * De neutro com o pe embaixo, engata primeira: o pneu tem de cantar e o giro
 * ficar alto ate agarrar. Confere tambem que a saida normal, o caminhao e quem
 * tira o pe continuam sem cantar pneu.
 *
 *   node tools/burn-test.mjs [trecho do nome ...] [--ver]
 */
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.sampleRate = 48000; globalThis.registerProcessor = () => {}; globalThis.AudioWorkletProcessor = class {};
vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8') + ';globalThis.EnginePhysics = EnginePhysics;');
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { buildProfile } = await import('../js/setup/parts.js');
const see = process.argv.includes('--ver'), want = process.argv.slice(2).filter((a) => !a.startsWith('--')), DT = 32 / 48000, bad = [];

for (const b of ENGINE_PROFILES.filter((p) => !want.length || want.some((w) => p.id.includes(w)))) {
  const p = buildProfile(b, {}), L = p.engine.limiterRpm, heavy = p.drivetrain.mass > 4500, fail = (t) => bad.push(`${b.id}: ${t}`);
  const car = () => { const ph = new EnginePhysics(p); ph.setEcu({ ...p.ecu, bovMode: p.turbo.bovMode }); ph.warmStart(); return ph; }, run = (ph, s, f) => { for (let t = 0; t < s; t += DT) { ph.step(DT); if (f && f(t) === false) return t; } return s; };
  /* no corte, engata primeira */
  const ph = car(); ph.setControls({ throttle: 1 }); run(ph, 2.2); const r0 = ph.rpm; ph.setControls({ gear: 0 });
  let low = 1, lit = null, hook = null, trace = [], next = 0; run(ph, 6, (t) => { if (t >= next) { trace.push((ph.rpm / L).toFixed(2)); next += 0.4; } if (ph.burning) { if (lit === null) lit = t; low = Math.min(low, ph.rpm / r0); } else if (lit !== null) { hook = t; return false; } });
  const kmh = ph.speed * 3.6; if (!Number.isFinite(ph.rpm) || !ph.running) fail('apagou');
  if (heavy) { if (lit !== null) fail('caminhao cantando pneu'); }
  else if (lit === null) fail('nao cantou pneu'); else {
    if (lit > p.drivetrain.shiftTime + 0.02) fail(`demorou ${lit.toFixed(2)} s para cantar`);
    if (low < 0.62) fail(`o giro caiu para ${(low * 100).toFixed(0)}%`);
    if (hook === null) fail('nunca agarrou'); else { if (hook < 0.5 || hook > 5) fail(`agarrou em ${hook.toFixed(2)} s`); const r = ph.rpm; run(ph, 0.25); if (ph.rpm < r * 0.93 || Math.abs(ph.slip) > 1.2) fail(`tranco ao agarrar: ${r.toFixed(0)} -> ${ph.rpm.toFixed(0)}`); }
  }
  /* tirou o pe no meio: o pneu para de cantar logo, e o motor nao morre */
  const q = car(); q.setControls({ throttle: 1 }); run(q, 2.2); q.setControls({ gear: 0 }); run(q, 0.9); q.setControls({ throttle: 0 }); let off = 0; run(q, 2, (t) => { if (q.burning) off = t; }); if (off > 0.9) fail(`cantou ${off.toFixed(2)} s sem o pe`); if (!q.running) fail('morreu ao tirar o pe');
  /* saida normal: engatado na lenta, pisa. E em neutro com meio pe */
  for (const [n, foot, rev] of [['saida normal', 1, 0], ['meio pe', 0.4, 1]]) { const c = car(); if (rev) { c.setControls({ throttle: foot }); run(c, 1.2); } c.setControls({ gear: 0 }); if (!rev) { run(c, 0.6); c.setControls({ throttle: foot }); } let any = false; run(c, 1.5, () => { any = any || c.burning; }); if (any) fail(`${n}: cantou pneu`); }
  if (see) console.log(b.id.padEnd(23), heavy ? 'pesado' : `minimo ${(low * 100).toFixed(0)}%  agarra ${hook ? hook.toFixed(2) : '-'} s a ${kmh.toFixed(0)} km/h`.padEnd(40), trace.join(' '));
}
for (const x of bad) console.log('  ' + x);
console.log(bad.length ? `${bad.length} problemas` : 'tudo certo nas arrancadas'); process.exit(bad.length ? 1 : 0);
