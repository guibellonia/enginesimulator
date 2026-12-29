/*
 * shift-test.mjs - troca de marcha com o pe no fundo, em todos os motores.
 * Confere que o giro nao dispara com a embreagem aberta, que ela acopla logo,
 * e que na reducao o motor chega ao giro da marcha nova.
 *
 *   node tools/shift-test.mjs [trecho do nome ...] [--ver]
 */
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.sampleRate = 48000; globalThis.registerProcessor = () => {}; globalThis.AudioWorkletProcessor = class {};
vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8') + ';globalThis.EnginePhysics = EnginePhysics;');
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { buildProfile } = await import('../js/setup/parts.js');
const see = process.argv.includes('--ver'), want = process.argv.slice(2).filter((a) => !a.startsWith('--')), DT = 32 / 48000, bad = [];

for (const b of ENGINE_PROFILES.filter((p) => !want.length || want.some((w) => p.id.includes(w)))) {
  const p = buildProfile(b, {}), L = p.engine.limiterRpm, G = p.drivetrain.gearRatios, T = p.drivetrain.shiftTime, truck = G.length > 8, k = truck ? 5 : 1;
  /** ja andando na marcha g, no giro pedido, troca para `to` com o pe em `foot`: [disparo rpm, s ate acoplar, giro na hora de acoplar / alvo] */
  const shift = (g, to, rpm, foot) => {
    const ph = new EnginePhysics(p); ph.setEcu({ ...p.ecu, bovMode: p.turbo.bovMode }); ph.warmStart();
    ph.gear = ph.pendingGear = g; ph.clutch = 1; ph.omega = rpm * Math.PI / 30; ph.rpm = rpm; ph.speed = ph.omega / (G[g] * p.drivetrain.finalDrive) * p.drivetrain.wheelRadius;
    ph.setControls({ throttle: foot }); for (let i = 0; i < 150; i++) ph.step(DT);
    const r0 = ph.rpm, aim = r0 * G[to] / G[g], t0 = ph.time; ph.setControls({ gear: to }); let top = r0, open = r0;
    while (ph.time - t0 < 3) { ph.step(DT); top = Math.max(top, ph.rpm); if (ph.shiftTimer > 0) open = ph.rpm; if (ph.gear === to && ph.shiftTimer <= 0 && ph.clutch > 0.985 && Math.abs(ph.slip) < 1.2) break; }
    return { over: top - Math.max(r0, aim), t: ph.time - t0, open: open / aim, ok: Number.isFinite(ph.rpm) && ph.running };
  };
  const up = shift(k, k + 1, L * 0.90, 1), mid = shift(k, k + 1, L * 0.6, 0.6), dn = shift(k + 1, k, L * 0.5, 0);
  for (const [n, q] of [['sobe', up], ['meio gas', mid], ['reduz', dn]]) {
    if (!q.ok) bad.push(`${b.id} ${n}: apagou`);
    if (q.over > L * 0.03) bad.push(`${b.id} ${n}: disparou ${q.over.toFixed(0)} rpm`);
    if (q.t > T + 0.16) bad.push(`${b.id} ${n}: ${q.t.toFixed(2)} s para acoplar, cambio de ${T.toFixed(2)}`);
  }
  if (see) console.log(b.id.padEnd(24), `cambio ${T.toFixed(2)}`, ...[up, mid, dn].map((q) => `| +${q.over.toFixed(0)} rpm ${q.t.toFixed(2)} s ${q.open.toFixed(2)}x`));
}
for (const x of bad) console.log('  ' + x);
console.log(bad.length ? `${bad.length} problemas` : 'tudo certo nas trocas'); process.exit(bad.length ? 1 : 0);
