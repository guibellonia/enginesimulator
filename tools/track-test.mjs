/*
 * track-test.mjs - dinamometro e cronometro, sem navegador: a mesma logica dos
 * tablets em cima da mesma fisica do AudioWorklet, so que mais depressa que o
 * tempo real. Cada motor faz uma puxada, uma passada automatica e uma manual.
 *
 * Confere a potencia medida contra a da ficha, e os tempos contra os que a
 * imprensa mediu no carro de verdade (REF: 0 a 100, 0 a 200, 402 m).
 *
 *   node tools/track-test.mjs [trecho do nome ...] [--ver]
 */
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.sampleRate = 48000; globalThis.registerProcessor = () => {}; globalThis.AudioWorkletProcessor = class {};
vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8') + ';globalThis.EnginePhysics = EnginePhysics;');
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { buildProfile, presetsFor, tidy } = await import('../js/setup/parts.js'), { Senders } = await import('../js/ui/senders.js');
const { Bench } = await import('../js/track/bench.js'), { Watch, splitsOf } = await import('../js/track/watch.js');

const REF = {
  'bmw-m3-e30': [6.8, 27.5, 14.9], 'bmw-m3-e46': [5.1, 17.6, 13.2], 'bmw-m5-e60': [4.5, 14.1, 12.6], 'bmw-m5-f90': [3.4, 11.1, 11.3], 'bmw-m3-g80': [3.9, 12.6, 11.8], 'porsche-boxster-s': [5.7, 21, 13.9], 'porsche-930-turbo': [5.4, 19.1, 13.6],
  'porsche-gt3-rs': [3.2, 10.6, 11.1], 'porsche-992-gt3-rs': [3.2, 10.9, 11.1], 'porsche-gt2-rs': [2.8, 8.3, 10.5], 'porsche-carrera-gt': [3.7, 9.9, 11.2], 'gtr-r35': [3.5, 12, 11.6], 'murcielago-lp640': [3.4, 10.8, 11.4], 'mclaren-f1': [3.3, 9.4, 11.1], 'ferrari-599': [3.7, 11, 11.4],
  'golf-vr6': [7.4, 30, 15.5], 'gm-vectra-8v': [10.8, 0, 17.4], 'gm-vectra-16v': [9.4, 0, 16.7], 'gm-vectra-v6': [8.5, 0, 16.2], 'alfa-busso': [6.3, 24, 14.6], 'mw-cayman-baron': [5.4, 18.8, 13.5], 'vf-nsx-mia': [5.4, 19.5, 13.5], 'u2-350z-rachel': [5.8, 21, 14.1], 'u2-g35': [6.1, 23, 14.4], 'cb-db9-wolf': [4.9, 15.8, 13.1], 'vw-20-tdi': [9.3, 0, 16.7], '2jz-gte': [5.6, 20, 13.8], 'cb-corvette-cross': [3.9, 12.2, 11.8]
};
const see = process.argv.includes('--ver'), want = process.argv.slice(2).filter((a) => !a.startsWith('--')), bad = [], DT = 32 / 48000; let n = 0;

/** o que main.js faz no navegador */
function rig(p) {
  const ph = new EnginePhysics(p), sens = new Senders(); ph.setEcu({ ...p.ecu, bovMode: p.turbo.bovMode }); sens.setProfile(p, {});
  const io = { rig: (r) => ph.setRig(r && { ...r }), controls: (c) => ph.setControls(c), start: () => ph.setControls({ ignition: true, starter: true }), done() {} };
  const tele = () => ({ time: ph.time, dist: ph.dist, rpm: ph.rpm, speed: ph.speed * 3.6, gear: ph.gear, running: ph.running, ignition: ph.ignition, limiter: ph.limiterCut > 0 || (ph.diesel && ph.running && ph.govern < 0.6), clutch: ph.clutch, slipping: Math.abs(ph.slip) > 1.2 && ph.gear >= 0, shifting: ph.shiftTimer > 0, throttle: ph.throttle, foot: ph.throttleIn, brake: ph.brake, torque: ph.lastTorque, boost: ph.boost, spool: ph.spool });
  return { ph, io, sens, tele, tick(to) { for (let i = 0; i < 16; i++) ph.step(DT); if (ph.running && ph.starter) ph.setControls({ starter: false }); const t = tele(); sens.step(t, DT * 16); to.feed(t, sens.v); return t; } };
}
const until = (r, to, ok, max) => { const t0 = r.ph.time; while (!ok() && r.ph.time - t0 < max) r.tick(to); return ok(); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

for (const b of ENGINE_PROFILES.filter((p) => !want.length || want.some((w) => p.id.includes(w)))) {
  const setups = [{}, ...(want.length ? [] : presetsFor(b).slice(-1).map((x) => x.setup))];
  for (const s of setups) {
    const p = buildProfile(b, tidy(b, s)), tag = b.id + (Object.keys(s).length ? ' preparado' : ''), say = (w) => bad.push(`${tag}: ${w}`); n++;

    /* ---- puxada, com o motor frio e desligado ---- */
    let r = rig(p); const bench = new Bench(r.io, rnd); bench.begin(p, { car: b.car });
    if (!until(r, bench, () => bench.phase === 'fim' || bench.phase === 'parado', 70) || bench.phase !== 'fim') { say(`puxada nao terminou: ${bench.phase} ${bench.note || ''}`); continue; }
    const run = bench.run, R = run.res, w = run.want, took = r.ph.time;
    if (Math.abs(R.cv / w.cv - 1) > 0.02) say(`${R.cv.toFixed(0)} cv medidos, ficha ${w.cv.toFixed(0)}`);
    if (R.nm / w.nm > 1.015 || R.nm / w.nm < 0.88) say(`${R.nm.toFixed(0)} Nm medidos, ficha ${w.nm.toFixed(0)}`);
    if (!(R.lossPct > 7 && R.lossPct < (p.drivetrain.mass > 5000 ? 34 : 26))) say(`perda de ${R.lossPct.toFixed(0)}%`);
    const len = run.pts.at(-1).t; if (len < 8 || len > 14.5) say(`puxada de ${len.toFixed(1)} s`);
    if (took > 34) say(`${took.toFixed(0)} s para chegar ao resultado`);
    if (![...Object.values(R).flat(), ...run.pts.flatMap((q) => Object.values(q))].every(Number.isFinite)) say('numero quebrado na puxada');
    if (!until(r, bench, () => !bench.tied, 10) || r.ph.rig) say('nao soltou o carro dos rolos');
    if (r.ph.speed || !r.ph.running) say('saiu dos rolos andando ou apagado');

    /* ---- passada automatica ---- */
    const watch = new Watch(r.io); watch.goal = 'd1000'; watch.begin(p, { car: b.car });
    if (!until(r, watch, () => watch.phase === 'fim' || watch.phase === 'parado', 120) || watch.phase !== 'fim') { say(`passada nao terminou: ${watch.phase} ${watch.note || ''}`); continue; }
    const m = splitsOf(watch.run), f = splitsOf(watch.run, true), ref = Object.keys(s).length ? null : REF[b.id];
    if (ref) [['v100', 0, 0.13], ['v200', 1, 0.14], ['d402', 2, 0.05]].forEach(([k, i, tol]) => { if (!ref[i]) return; const q = m[k] || splitsOf(watch.run)[k]; if (q && Math.abs(q.t / ref[i] - 1) > tol) say(`${k} em ${q.t.toFixed(2)} s, o de verdade faz ${ref[i]}`); });
    const order = ['v60', 'v100', 'v150', 'v200', 'v250', 'v300'].filter((k) => m[k]).map((k) => m[k].t); if (order.some((x, i) => i && x <= order[i - 1])) say('marcas fora de ordem');
    if (m.v60 && !(f.v60.t < m.v60.t && m.v60.t - f.v60.t < 0.6)) say('desconto de 1 pe errado');
    const hit = watch.run.pts.filter((q) => q.rpm > p.engine.limiterRpm * 1.004).length; if (hit > 40 && p.engine.fuel !== 'diesel') say(`piloto bateu no corte em ${hit} leituras`);
    if (!until(r, watch, () => !watch.tied, 45) || r.ph.rig) say('piloto nao devolveu o carro');

    /* ---- passada na mao: gas, troca perto do corte, freio ---- */
    watch.setMode('manual'); until(r, watch, () => watch.phase === 'armado', 5); r.ph.setControls({ gear: 0, throttle: 1 }); let g = 0;
    const t1 = r.ph.time; while (r.ph.time - t1 < (p.drivetrain.mass > 2500 ? 50 : Math.max(9, (m.v60 ? m.v60.t : 5) * 1.6))) { r.tick(watch); if (r.ph.rpm > p.engine.limiterRpm * 0.97 && r.ph.shiftTimer <= 0 && r.ph.clutch > 0.98 && !r.ph.slip && r.ph.gear === g && g < p.drivetrain.gearRatios.length - 1) r.ph.setControls({ gear: ++g }); }
    const going = watch.phase; r.ph.setControls({ throttle: 0, brake: 1 }); until(r, watch, () => watch.phase === 'armado', 40); const man = watch.run;
    if (going !== 'valendo' || watch.phase !== 'armado' || !man || man.mode !== 'manual') say(`manual: ${going} -> ${watch.phase}`);
    else if (m.v60 && !(splitsOf(man).v60 && splitsOf(man).v60.t < m.v60.t * 2.3)) say('manual nao marcou 0 a 60');

    if (see) console.log(tag.padEnd(30), `${R.cv.toFixed(0)}/${w.cv.toFixed(0)} cv`, `${R.nm.toFixed(0)}/${w.nm.toFixed(0)} Nm`, `rodas ${R.w.toFixed(0)} (-${R.lossPct.toFixed(0)}%)`, `${R.kmh.toFixed(0)} km/h`, `${len.toFixed(1)}/${took.toFixed(0)} s`, '|', ...['v60', 'v100', 'v200', 'd402', 'd1000'].map((k) => (m[k] ? `${k.slice(1)}: ${m[k].t.toFixed(2)}` : '')), m.d402 ? `@${m.d402.v.toFixed(0)}` : '');
  }
}
for (const x of bad.slice(0, 30)) console.log('  ' + x);
console.log(bad.length ? `${bad.length} problemas em ${n} carros` : `tudo certo: ${n} carros na puxada, no automatico e no manual`);
process.exit(bad.length ? 1 : 0);
