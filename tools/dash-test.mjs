/*
 * dash-test.mjs - confere os interiores sem navegador: toda peca veste em todo
 * interior, montagem estragada no armazenamento nao quebra nada, e os sensores
 * ficam em faixas de carro de verdade.
 *
 *   node tools/dash-test.mjs
 */
import { SKINS, MATCH } from '../js/ui/skins.js';
import { GAUGES, KITS, FACES, NEEDLES, BEZELS, LIGHTS, DIGITS, CLUSTERS, MOUNTS, SHIFTS, MATERIALS, KNOBS, dress, dial, tidyCfg, sameCfg } from '../js/ui/dash-parts.js';
import { scales } from '../js/ui/cluster.js';
import { Senders } from '../js/ui/senders.js';
import { ENGINE_PROFILES } from '../js/engines/index.js';

let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('  FALHOU', what); } };
const LISTS = { face: FACES, needle: NEEDLES, bezel: BEZELS, light: LIGHTS, digits: DIGITS, cluster: CLUSTERS, mount: MOUNTS, shift: SHIFTS, dash: MATERIALS, con: MATERIALS, top: MATERIALS, knob: KNOBS };

for (const p of ENGINE_PROFILES) {
  const e = scales(p); check(SKINS.some((s) => s.id === MATCH[p.id]), `${p.id}: sem interior automatico`);
  for (const g of GAUGES) for (const small of [false, true]) {
    const d = dial(g.id, e, { small, k: 0.3 }); if (!d) continue;
    check(d.max > d.min && d.minor > 0 && Math.abs(d.major / d.minor - Math.round(d.major / d.minor)) < 1e-6, `${p.id}/${g.id}: escala torta (${d.min}..${d.max}, ${d.major}/${d.minor})`);
    check((d.max - d.min) / d.minor < 90, `${p.id}/${g.id}: tracos demais`);
  }
}
const e = scales(ENGINE_PROFILES[0]); let looks = 0;
for (const s of SKINS) {
  const cfgs = [{}, ...KITS.map((k) => k.cfg), ...Object.entries(LISTS).flatMap(([k, l]) => l.map((o) => ({ [k]: o.id }))), { main: ['rpm'], left: ['oilP', 'clock'] }];
  for (const c of cfgs) { const d = dress(s, c, SKINS); looks++; check(d.screen || (d.dials(e).filter(Boolean).length && d.style.font(12)), `${s.id} com ${JSON.stringify(c)}`); check(d.needle && d.style && d.vars.accent, `${s.id}: sem ponteiro ou fundo`); }
}
check(Object.keys(tidyCfg({ face: 'xyz', main: ['nada', 'rpm', 'rpm'], left: 'a', knob: 3 })).join() === 'main', 'montagem estragada passou');
check(sameCfg({ mount: 'coluna' }, {}), 'peca de fabrica conta como troca');

// uma volta: lenta fria, dez minutos de estrada, pe embaixo, freio motor
for (const id of ['vf-skyline-r34', 'mclaren-f1', 'cummins-6bt']) {
  const p = ENGINE_PROFILES.find((x) => x.id === id), s = new Senders(0), L = p.engine.limiterRpm, peak = Math.max(...p.engine.torqueCurve.map((c) => c[1])); s.setProfile(p, {});
  const run = (sec, t) => { for (let i = 0; i < sec * 60; i++) s.step({ ignition: true, running: true, starter: false, fuelCut: false, limiter: false, boost: 0, throttle: 0, speed: 0, torque: 0, rpm: p.engine.idleRpm, ...t }, 1 / 60); return Object.fromEntries(Object.entries(s.v).map(([k, v]) => [k, +v.toFixed(2)])); };
  const cold = run(2, {}), road = run(120, { rpm: L * 0.4, throttle: 0.25, speed: 90, torque: peak * 0.3 }), hot = run(20, { rpm: L * 0.85, throttle: 1, speed: 160, torque: peak }), lift = run(2, { rpm: L * 0.6, speed: 120, fuelCut: true }), idle = run(30, {});
  console.log(id, '\n  estrada', JSON.stringify(road), '\n  no fundo', JSON.stringify(hot), '\n  soltou  ', JSON.stringify(lift));
  check(cold.oilP > 1.5, `${id}: oleo frio sem pressao`); check(road.water > 82 && road.water < 100, `${id}: agua a ${road.water}`); check(hot.water < 112 && hot.oilT < 135, `${id}: ferveu`);
  check(hot.oilP > 4 && hot.oilP < 6.5 && idle.oilP > 1, `${id}: pressao do oleo`); check(p.engine.fuel === 'diesel' ? hot.egt > 450 : hot.afr < 13 && hot.egt > 750 && lift.vac < -0.7, `${id}: mistura, escape ou vacuo`);
}
console.log(bad ? `${bad} problemas` : `ok: ${looks} montagens, ${ENGINE_PROFILES.length} motores, ${GAUGES.length} relogios`);
process.exit(bad ? 1 : 0);
