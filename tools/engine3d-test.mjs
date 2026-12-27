/*
 * engine3d-test.mjs - monta todos os motores 3D com cada opcao de cada peca,
 * sem placa de video, procurando erro e numero quebrado. Divide o trabalho em
 * processos.
 *
 *   node tools/engine3d-test.mjs            # tudo
 *   node tools/engine3d-test.mjs --tempo    # so o tempo de montagem
 */
import { fork } from 'node:child_process';
import os from 'node:os';

const me = new URL(import.meta.url), part = process.argv.find((a) => a.startsWith('--parte='));
if (!part && !process.argv.includes('--tempo')) {
  // a matriz que aponta uma peca nao pode achatar em nenhuma direcao, nem reta para cima
  const { aim } = await import('../js/setup/geo.js'); for (const d of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1], [0.3, 1, -0.2]]) { const m = aim([0, 0, 0], d), det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]); if (Math.abs(Math.abs(det) - 1) > 1e-6) { console.log(`aim achata em ${d}: ${det}`); process.exit(1); } }
  const N = Math.max(2, Math.min(6, os.cpus().length - 2)); let left = N, builds = 0; const bad = [];
  for (let k = 0; k < N; k++) fork(me, [`--parte=${k}/${N}`]).on('message', (m) => { builds += m.n; bad.push(...m.bad); }).on('exit', (c) => { if (c) bad.push(`processo ${k} caiu`); if (!--left) { for (const b of bad.slice(0, 20)) console.log('  ' + b); console.log(bad.length ? `${bad.length} problemas em ${builds} montagens` : `tudo certo: ${builds} montagens`); process.exit(bad.length ? 1 : 0); } });
} else {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? (s) => ({ width: s.length * 44 }) : t[k] || (() => {})), set: (t, k, v) => { t[k] = v; return true; } });
  const node = () => ({ getContext: () => ctx, appendChild() {}, style: {}, set innerHTML(_) {} }); globalThis.document = { createElement: node, documentElement: {} }; globalThis.window = { devicePixelRatio: 1 }; globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#e08a48' });
  const { Engine3D } = await import('../js/setup/engine3d.js'), { Signs, AREAS, SLOTS } = await import('../js/setup/looks.js'), { Inst } = await import('../js/setup/stage.js'), { ENGINE_PROFILES } = await import('../js/engines/index.js'), { PARTS, optionsOf, buildProfile, tidy, presetsFor } = await import('../js/setup/parts.js');
  /** faz as vezes da placa: so confere o que recebe */
  class Fake { constructor() { this.kinds = new Map(); this.bad = []; this.w = this.h = 1; } check(b, what) { if (!b.nv || !b.ni) this.bad.push(what + ' vazio'); for (let k = 0; k < b.nv * 10; k++) { const j = k % 10; if ((j < 3 || (j > 4 && j < 9)) && !Number.isFinite(b.F[k])) { this.bad.push(what + ': numero quebrado'); break; } } for (let k = 0; k < b.ni; k++) if (b.idx[k] >= b.nv) { this.bad.push(what + ': indice fora'); break; } for (let k = 0; k < b.nv; k++) if (b.B[k * 40 + 36] >= SLOTS.length) { this.bad.push(what + ': material'); break; } this.nv = b.nv; }
    still(a) { this.check(a, 'parado'); this.all = a.nv; } tags(d) { if (d.nv) this.check(d, 'letreiros'); } kind(n, b, o = {}) { this.check(b, n); const i = new Inst(16, o.glow ? 16 : 13); this.kinds.set(n, i); return i; } clear() { this.kinds.clear(); } mats() {} pulses() {} atlas() {} size() {} pace() {}
    draw(e) { for (const [n, i] of this.kinds) for (let k = 0; k < i.n * i.w; k++) if (!Number.isFinite(i.f[k])) { this.bad.push(n + ': copia quebrada'); break; } if (![...e.V, ...e.eye].every(Number.isFinite)) this.bad.push('camera quebrada'); } }
  const make = () => Object.assign(Object.create(Engine3D.prototype), { st: new Fake(), c: {}, lab: node(), signs: new Signs(), yaw: 0.3, yawT: 0.3, pitch: 0.3, pitchT: 0.3, zoom: 1, zoomT: 1, at: [0, 0, 0], dist: 12, deg: 0, time: 0, wheelA: 0, gearA: 0, roll: 0, pops: 0, bang: 0, pts: [], hover: null, focused: null, open: 1, openT: 1, dots: { f: new Float32Array(7200), n: 0 }, look: {}, box: [1000, 340] });
  const TM = { rpm: 5200, running: true, throttle: 1, fuelCut: false, gear: 2, clutch: 1, rotor: 0.6, valve: 0.5, surge: 0.5, pops: 3 }, brands = [...new Set(AREAS.flatMap((a) => a.brands || []))];
  if (!part) { const e = make(); for (const id of ['cb-corvette-cross', 'mclaren-f1', '2jz-gte', 'porsche-gt2-rs']) { const b = ENGINE_PROFILES.find((p) => p.id === id), p = buildProfile(b, {}), t = []; for (let k = 0; k < 12; k++) { const t0 = performance.now(); e.set(b, {}, p, {}); t.push(performance.now() - t0); } t.sort((a, b2) => a - b2); console.log(id.padEnd(18), `${t[6].toFixed(0)} ms, ${e.st.all} vertices`); } }
  else {
    // montagens com varias pecas trocadas de uma vez, sorteadas sempre iguais
    const mixed = (b, q) => Array.from({ length: 14 }, (_, k) => { let z = (q * 977 + k * 7919 + 1) >>> 0; const rnd = () => ((z = (z * 1664525 + 1013904223) >>> 0) >>> 8) / 16777216, s = {}; for (const pt of PARTS) if (rnd() < 0.6) { const o = optionsOf(pt, b, s).filter((x) => !x.off); s[pt.id] = o[Math.floor(rnd() * o.length)].id; } return s; });
    const [k0, N] = part.slice(8).split('/').map(Number), bad = []; let n = 0; const e = make();
    ENGINE_PROFILES.forEach((b, q) => { if (q % N !== k0) return; const jobs = [{}, ...PARTS.flatMap((pt) => optionsOf(pt, b, {}).filter((o) => o.id !== 'original' && !o.off).map((o) => ({ [pt.id]: o.id }))), ...presetsFor(b).map((s) => s.setup), ...mixed(b, q)]; jobs.forEach((s, j) => { const setup = tidy(b, s), look = {}, m = brands[(q * 7 + j) % brands.length]; for (const a of AREAS) if ((a.brands || []).includes(m)) look[a.id] = { b: m }; n++; try { e.st.bad = []; e.set(b, setup, buildProfile(b, setup), look); for (let f = 0; f < 3; f++) e.draw(TM, 1 / 60, 'turbo'); for (const w of e.st.bad) bad.push(`${b.id} ${JSON.stringify(setup)} ${m}: ${w}`); } catch (err) { bad.push(`${b.id} ${JSON.stringify(setup)} ${m}: ${err.message}`); } }); });
    process.send({ n, bad }, () => process.exit(0));
  }
}
