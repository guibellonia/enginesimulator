/*
 * chase-test.mjs - rachas pegados e perseguicao, jogados por motoristas de mentira.
 *   racha:   com carro fraco ou forte, da para ganhar e da para perder, e quase
 *            sempre chega perto; ninguem passa por dentro de ninguem
 *   policia: quem para e preso; quem foge bem escapa, mas nem sempre; do comeco
 *            ao fim ha pelo menos tres viaturas, e toda fuga acaba
 *
 *   node tools/chase-test.mjs [racha|policia] [--ver]
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const part = process.argv.slice(2).find((a) => !a.startsWith('--')), see = process.argv.includes('--ver');
if (!part) { const codes = await Promise.all(['racha', 'policia'].map((p) => new Promise((ok) => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), p, ...(see ? ['--ver'] : [])]); let t = ''; c.stdout.on('data', (d) => { t += d; }); c.stderr.on('data', (d) => { t += d; }); c.on('close', (k) => { console.log(`[${p}] ${t.trim()}`); ok(k); }); }))); process.exit(codes.some((c) => c) ? 1 : 0); }

const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem(k, v) { mem[k] = v; } };
const { ENGINE_PROFILES } = await import('../js/engines/index.js'), { Traffic, Sim, real, skillFor } = await import('../js/street/traffic.js'), { tuneTo } = await import('../js/street/style.js');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], DT = 1 / 30, bad = []; let over = 0, frames = 0, reach;
const CARS = [['gm-vectra-8v', 0], ['golf-vr6', 0.6], ['2jz-gte', 1], ['cb-corvette-cross', 1], ['mclaren-f1', 1]];
/** jogador com a mesma fisica dos rivais. react: s entre uma decisao e outra; brake: sabe frear para abrir a caixa */
function world(id, level) {
  const P = tuneTo(ENGINE_PROFILES.find((p) => p.id === id), level).profile, me = { x: 0, y: 2, lane: 2, v: 30, len: 4.5, profile: () => P, nudge: (d) => { me.lane = clamp(Math.round(me.y) + d, 0, 3); } };
  const T = new Traffic({ shop: null, engines: ENGINE_PROFILES, audio: { ready: false, blip() {} }, me, say() {}, build: async (b) => ({ kit: { car: { len: /om352|scania/.test(b.id) ? 330 : 216 } }, sets: [{ r: 17 }], wear() {} }) }), sim = new Sim(P, skillFor(P, real(P))); T.reach = reach; sim.v = 30; sim.gear = sim.fit(false);
  const w = { me, T, sim, t: 0, wait: 0, slow: -9, async tick(mode, react = 0.5) {
    const C = T.police.chase, seen = T.others({}).filter((o) => !o.me), bot = { x: me.x, y: me.y, lane: me.lane, len: me.len, sim, going: null, rest: w.wait }; w.wait -= DT;
    if (mode === 'corre') { T.weave(bot, seen); if (bot.going) { me.lane = bot.going.to; w.wait = react; } } const lead = T.lead(bot, seen); if (lead) lead.rush = 2.6;
    if (mode === 'corre' && C && lead && lead.gap < 9 && w.slow < -2.5 && T.hunters?.length !== 0) w.slow = Math.random() < 0.7 ? 0.8 : -0.5; w.slow -= DT;
    if (mode === 'para') sim.v = Math.max(0, sim.v - 7 * DT); else if (w.slow > 0 && C) sim.v = Math.max(3, sim.v - 7.5 * DT); else sim.step(DT, 30, mode === 'corre', mode === 'corre' ? lead : null);
    me.v = sim.v; me.x += me.v * DT; const dy = me.lane - me.y; me.y += clamp(dy, -2.5 * DT, 2.5 * DT) * Math.min(1, me.v / 7); await null; await null; T.step(DT, w.t); w.t += DT; frames++; for (const e of T.events) if (e.keep) sim.v *= e.keep;
    for (const a of T.list) for (const b of T.list) if (a.id < b.id && a.ride && b.ride && Math.abs(a.y - b.y) < 0.6 && Math.abs(a.x - b.x) < (a.len + b.len) / 2 - 0.4 && Math.abs(a.x - me.x) < 40) over++;
  } }; return w;
}
async function pair(w, lane = 1) { for (let i = 0; i < 40; i++) await w.tick('anda'); reach = w.T.reach; const r = w.T.list.find((q) => q.tier && q.ride); if (!r) return null; for (const o of w.T.list) if (o !== r && Math.abs(o.x - w.me.x) < 22) o.x += 60; r.lane = r.y = r.py = lane; r.x = w.me.x + 1; r.sim.v = w.me.v; w.T.fit(r); w.T.call = null; return r; }

if (part === 'racha') {
  let won = 0, all = 0; const near = [], tiers = {}; for (const [id, level] of CARS) { let here = 0; for (let k = 0; k < 24; k++) { const w = world(id, level), r = await pair(w); if (!r) continue; let end = null; const f = w.T.end; w.T.end = function (a, b, c) { end = [a, this.race.gap]; f.call(this, a, b, c); }; w.T.police.next = 1e9; w.T.race = { r, state: 'valendo', scout: true, time: 0, t: 0, finish: w.me.x + 1000, bias: Math.random() * 26 - 7, gap: 0 }; while (!end && w.t < 110) await w.tick('corre'); if (!end) { bad.push(`${id}: racha sem fim`); continue; } all++; won += !!end[0]; here += !!end[0]; if (r.tier === 'pegado') near.push(Math.abs(end[1])); (tiers[r.tier] = tiers[r.tier] || []).push(end[0] ? 1 : 0); } if (see) console.log(`${id} ${level}: venceu ${here} de 24`); if (here < 2 || here > 22) bad.push(`${id} ${level}: venceu ${here} de 24`); }
  const rate = (l) => Math.round((l || [0]).reduce((a, b) => a + b, 0) / (l || [0]).length * 100); console.log(`venceu ${won} de ${all}; pegados decididos por ${med(near).toFixed(0)} m (mediana); vitorias: ${Object.entries(tiers).map(([k, l]) => `${k} ${rate(l)}% de ${l.length}`).join(', ')}`); if (med(near) > 75) bad.push('os pegados nao estao pegados'); if (won / all < 0.22 || won / all > 0.78) bad.push('racha desequilibrado');
} else {
  let free = 0, all = 0; const times = [], kept = []; for (const [id, level] of CARS.filter((c) => c[0] !== 'cb-corvette-cross')) for (const mode of ['para', 'corre']) { let here = 0; const N = mode === 'para' ? 3 : 14; for (let k = 0; k < N; k++) { const w = world(id, level), r = await pair(w); if (!r) continue; w.T.race = { r, state: 'valendo', scout: true, time: 0, t: 0, finish: w.me.x + 1000, bias: 0, gap: 0 }; await w.T.police.send(90, 18, false); let end = null, few = 0, sec = 0; while (!end && w.t < 260) { await w.tick(w.T.police.chase ? mode : 'corre', 0.55); const C = w.T.police.chase; if (C) { sec = C.t; if (C.t > 5 && w.T.police.hunters.length + w.T.police.coming < 3) few++; } for (const e of w.T.events) if (/preso|fugiu/.test(e.kind)) end = e.kind; } if (!end) { bad.push(`${id} ${mode}: perseguicao sem fim`); continue; } if (few > 30) bad.push(`${id} ${mode}: ${(few / 30).toFixed(0)} s com menos de tres viaturas`); if (mode === 'para') { if (end !== 'preso' || sec > 25) bad.push(`${id}: parou e ${end} em ${sec.toFixed(0)} s`); continue; } all++; times.push(sec); if (end === 'fugiu') { free++; here++; } } if (mode === 'corre') kept.push(`${id} ${here}/${N}`); }
  console.log(`escapou ${free} de ${all} (${kept.join(', ')}); duracao ${med(times).toFixed(0)} s, a maior ${Math.max(...times).toFixed(0)} s`); if (free / all < 0.15 || free / all > 0.92) bad.push('perseguicao desequilibrada');
}
if (over / frames > 0.004) bad.push(`carro dentro de carro em ${(over / frames * 100).toFixed(1)}% dos quadros`); for (const x of bad) console.log('  ' + x); console.log(bad.length ? `${bad.length} problemas` : `certo (carro dentro de carro: ${(over / frames * 100).toFixed(2)}% dos quadros)`); process.exit(bad.length ? 1 : 0);
