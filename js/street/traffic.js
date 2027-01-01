/*
 * traffic.js - quem mais esta na estrada.
 *
 * Cada rival e um carro da lista, com motor, peso e cambio de verdade: no racha
 * ele acelera pela propria ficha, e por isso nem sempre da para ganhar. Fora do
 * racha anda um pouco abaixo da media do jogador, para poder ser passado.
 * Distancias em metros, velocidades em m/s, faixas de 0 (a de la) a 3.
 */
import { dragPlan, reader, roadLoad, topSpeed } from '../track/plan.js';
import { dyno, peaks } from '../setup/parts.js';
import { tipOf } from './data.js';
import { outfit, tuneUp, tuneTo, kindOf } from './style.js';
import { Ride } from './ride.js';
import { Police } from './police.js';
import { M } from './scene.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (l) => l[Math.random() * l.length | 0], RPM = Math.PI / 30;
const NAMES = ['Neco', 'Tita', 'Jaca', 'Mirela', 'Kazu', 'Hana', 'Rex', 'Dolores', 'Beto', 'Lia', 'Duda', 'Ryo', 'Nina', 'Zeca', 'Ivone', 'Caco', 'Yumi', 'Tonho', 'Bia', 'Gringo'];
export const RACE = 1000;   // metros de racha

/** um carro sem som nem peca: so a conta de quanto ele anda */
export class Sim {
  constructor(p, skill = 1) { this.p = p; this.d = p.drivetrain; this.nm = reader(dyno(p)); this.plan = dragPlan(p); this.skill = skill; this.v = 0; this.gear = 0; this.cut = 0; this.throttle = 0.3; this.top = topSpeed(p).kmh / 3.6; }
  rpm(g = this.gear) { return this.v / this.d.wheelRadius * this.d.gearRatios[g] * this.d.finalDrive / RPM; }
  /** marcha boa para a velocidade: folgada no passeio, cheia no racha */
  fit(flat) { const L = this.p.engine.limiterRpm, n = this.d.gearRatios.length; let g = 0; while (g < n - 1 && this.rpm(g) > (flat ? 0.84 * Math.min(this.plan.up[g], L) : 0.52 * L)) g++; return g; }
  /** want: velocidade desejada; flat: pe no fundo; lead: { gap, v } de quem vai na frente na mesma faixa.
      lead.rush: quem esta correndo nao guarda distancia de passeio, so freia o que for preciso para nao bater */
  /** perseguindo: pe no fundo ou freio forte, sem meio termo */
  hunt(dt, want, lead) { if (want > this.v + 0.6) { this.gear = Math.min(this.gear, this.fit(true)); this.step(dt, 0, true, lead); this.v = Math.min(this.v, Math.max(want, 0)); return; } const was = this.v; this.step(dt, want, false, lead); if (want < was - 0.6) { this.v = Math.max(0, Math.min(this.v, Math.max(want, was - Math.min(9.5, 1 + (was - want) * 2) * dt))); this.throttle = 0; } }
  step(dt, want, flat, lead, soft) {
    const e = this.p.engine, d = this.d, last = d.gearRatios.length - 1;
    /* distancia segura (modelo IDM): o tanto que se anda em um segundo, mais o que custa frear a diferenca */
    let hold = 99; if (lead && lead.rush) { const dv = this.v - lead.v, room = lead.gap - lead.rush, need = dv > 0 ? dv * dv / (2 * Math.max(0.4, room)) : 0; if (need > 4 || room < 0.2) hold = -Math.min(9.5, Math.max(0.3, need * 1.12)); else if (room < 1.5 + this.v * 0.05) hold = Math.max(0, 0.6 - dv); }
    else if (lead) { const dv = this.v - lead.v, safe = 3.2 + this.v * 1.0 + Math.max(0, this.v * dv / 5.2); hold = 2.4 * (1 - Math.pow(safe / Math.max(0.5, lead.gap), 2)); if (dv > 0 && lead.gap < dv * dv / 12 + 2) hold = -9; }
    if (hold < 0) { this.cut = Math.max(0, this.cut - dt); this.throttle = 0; this.v = Math.max(0, this.v + Math.max(-9, hold) * dt); while (this.gear > 0 && this.rpm() < 0.28 * this.p.engine.limiterRpm) this.gear--; return; }
    if (this.cut > 0) { this.cut -= dt; this.throttle = 0; this.v = Math.max(0, this.v - roadLoad(this.p, this.v * 3.6) / d.mass * dt); return; }
    const r = Math.max(e.idleRpm, this.rpm()), F = this.nm(Math.min(r, e.limiterRpm)) * d.gearRatios[this.gear] * d.finalDrive * d.efficiency / d.wheelRadius, drag = roadLoad(this.p, this.v * 3.6), max = Math.min(d.grip * 9.81 * clamp(this.skill, 1, 1.3), (F * this.skill - drag) / ((d.mass + 80) * 1.035));
    if (flat) { this.throttle = 1; this.v += Math.min(hold, r >= e.limiterRpm ? Math.min(0, max) : max) * dt; if (this.gear < last && this.rpm() > this.plan.up[this.gear]) { this.gear = this.plan.next[this.gear]; this.cut = d.shiftTime * 1.1 + 0.05; } return; }
    const a = Math.min(hold, clamp((want - this.v) * 0.7, soft ? -1.1 : -3, Math.max(0.1, max))); this.v = Math.max(0, this.v + a * dt); this.throttle = clamp(0.22 + a / Math.max(0.4, max) * 0.7, 0, 1);
    const g = this.fit(false); if (g > this.gear && this.rpm() > 0.60 * e.limiterRpm) { this.gear++; this.cut = d.shiftTime; } else if (g < this.gear && this.rpm() < 0.30 * e.limiterRpm) this.gear--;
  }
}

const power = (p) => peaks(dyno(p)).cv / (p.drivetrain.mass + 80);

/* ---------------- quem da briga para quem ----------------
   Cavalo por quilo nao conta cambio, pneu nem aerodinamica. O que vale e o tempo para fazer o
   quilometro do racha, saindo a 90 km/h: cada carro corre ele uma vez aqui, sozinho. */
const START_V = 25, TIMES = new WeakMap();
const lap = (sim) => { sim.v = START_V; sim.gear = sim.fit(true); sim.cut = 0; let x = 0, t = 0; while (x < RACE && t < 90) { sim.step(1 / 30, 0, true); x += sim.v / 30; t += 1 / 30; } return t - (x - RACE) / Math.max(1, sim.v); };
export const pace = (p, skill = 1) => { if (skill !== 1) return lap(new Sim(p, skill)); let t = TIMES.get(p); if (!t) { t = lap(new Sim(p)); TIMES.set(p, t); } return t; };
/** o mesmo, para o carro do jogador: ele anda na fisica inteira, com turbo enchendo e embreagem, que custa um pouco mais */
export const real = (p) => pace(p) * (p.turbo && p.turbo.enabled ? 1.024 : 1.007);
/** o quanto o motor precisa render a mais ou a menos para fazer o quilometro em `goal` segundos */
export function skillFor(p, goal, lo = 0.78, hi = 1.45) { const sim = new Sim(p); for (let n = 0; n < 9; n++) { sim.skill = (lo + hi) / 2; if (lap(sim) > goal) lo = sim.skill; else hi = sim.skill; } return (lo + hi) / 2; }
/* nivel do rival: a chance, e a diferenca de tempo para o jogador (s; negativo anda mais que ele) */
const TIERS = [['pegado', 0.60, -0.05, 0.45], ['fraco', 0.19, 0.9, 2.6], ['forte', 0.13, -0.9, -0.4], ['absurdo', 0.08, -3.4, -1.6]];
const tierOf = () => { let r = Math.random(); for (const t of TIERS) { if (r < t[1]) return t; r -= t[1]; } return TIERS[0]; };

export class Traffic {
  constructor({ shop, engines, audio, me, say, build }) { Object.assign(this, { shop, engines, audio, me, say }); this.build = build || (async (base, look, tip) => (await new Ride(this.shop, base.id).load()).wear(look, tip, this.light)); this.list = []; this.pace = 22; this.race = null; this.score = { won: 0, lost: 0 }; try { this.score = JSON.parse(localStorage.getItem('rua-placar')) || this.score; } catch (_) { /* sem armazenamento */ } this.heavy = engines.filter((p) => kindOf(p.id) === 'pesado'); this.byPower = engines.filter((p) => !this.heavy.includes(p)).map((p) => [power(p), p]).sort((a, b) => a[0] - b[0]); this.police = new Police(this); }

  /** quem aparece: quase sempre alguem do tamanho do jogador, as vezes qualquer um, as vezes um caminhao */
  choose() {
    const r = Math.random(); if (r < 0.12) return pick(this.heavy); if (r < 0.34) return pick(this.byPower)[1];
    const w = power(this.me.profile()), i = this.byPower.findIndex(([q]) => q >= w), at = i < 0 ? this.byPower.length - 1 : i; return this.byPower[clamp(at + (Math.random() * 11 | 0) - 5, 0, this.byPower.length - 1)][1];
  }
  async add(ahead = true) {
    let base = this.choose(); for (let n = 0; n < 6 && this.list.some((o) => o.base === base); n++) base = this.choose();   // sem repetir carro na mesma tela
    let tuned = tuneUp(base), tier = null, goal = 0; if (!this.heavy.includes(base)) { tier = tierOf(); const mine = real(this.me.profile()); goal = mine + (tier[2] + (tier[3] - tier[2]) * Math.random()) * mine / 18; [base, tuned] = this.equal(goal); }
    const { setup, profile: p, label } = tuned, heavy = this.heavy.includes(base), free = NAMES.filter((n) => !this.list.some((o) => o.name === n)), r = { id: Math.random(), base, p, label, name: pick(free), heavy, tier: tier && tier[0], edge: tier ? goal - real(this.me.profile()) : 0, sim: new Sim(p), k: heavy ? 0.52 + Math.random() * 0.16 : 0.68 + Math.random() * 0.22, s: Math.random() * 99, dare: !heavy && Math.random() < 0.55, lane: Math.random() * 4 | 0, turn: 0, a: 0, angle: 0, think: 3 + Math.random() * 8, hit: 0, len: 4.6, kind: Math.random() < 0.55 }; r.y = r.lane;
    this.fit(r); this.list.push(r); this.drop(r, ahead); r.ride = null; r.look = outfit(base.id, this.light && this.light.lamps); r.tip = tipOf(setup); const ride = await this.build(base, r.look, r.tip); r.len = ride.kit.car.len / M; r.ride = ride;
  }
  /** um carro e um preparo que facam o quilometro perto de `goal`. Cada base ja mediu o original e o extremo */
  equal(goal) {
    this.reach = this.reach || this.byPower.map(([, p]) => [p, pace(p), pace(tuneTo(p, 1).profile)]); const free = this.reach.filter(([p]) => !this.list.some((o) => o.base === p));
    let can = free.filter(([, slow, fast]) => goal < slow + 0.8 && goal > fast - 0.5); if (can.length < 3) can = [...free].sort((a, b) => Math.min(Math.abs(a[1] - goal), Math.abs(a[2] - goal)) - Math.min(Math.abs(b[1] - goal), Math.abs(b[2] - goal))).slice(0, 5);
    const [base] = pick(can); let best = null, off = 1e9, lo = 0, hi = 1; for (let n = 0; n < 6; n++) { const at = n ? (lo + hi) / 2 : Math.random(), t = tuneTo(base, at), d = pace(t.profile) - goal; if (Math.abs(d) < off) { off = Math.abs(d); best = t; } if (d > 0) lo = at; else hi = at; if (off < 0.25) break; } return [base, best];
  }
  /** acerta o rival com o carro que o jogador tem agora: ele pode ter mexido no motor depois */
  fit(r) { const p = this.me.profile(); if (!r.tier || r.fitFor === p) return; r.fitFor = p; r.sim.skill = r.skill = skillFor(r.p, real(p) + r.edge); }
  /** coloca o rival longe da tela, na frente ou atras */
  drop(r, ahead) {
    const me = this.me, far = ahead ? 70 + Math.random() * 230 : -(30 + Math.random() * 50); r.x = me.x + far; r.sim.v = Math.max(8, this.want(r)); r.sim.gear = r.sim.fit(false); r.passed = false; r.warned = 0;
    for (let n = 0; n < 9 && this.list.some((o) => o !== r && Math.abs(o.x - r.x) < 11 && Math.round(o.y) === r.lane); n++) { r.lane = Math.random() * 4 | 0; r.x += ahead ? 9 : -9; } r.y = r.lane;
  }
  want(r) { const calm = 15 + (r.s % 7); return clamp(Math.max(calm, this.pace * r.k) * (1 + 0.03 * Math.sin(this.t * 0.6 + r.s)), 7, r.sim.top * 0.86); }
  get nearest() { let b = null; for (const r of this.list) if (r.ride && (!b || Math.abs(r.x - this.me.x) < Math.abs(b.x - this.me.x))) b = r; return b; }

  /* ---- o que cada motorista ve ----
     O jogador conta como carro, nas duas faixas quando esta no meio de uma troca. */
  others(r) { const me = this.me, out = []; for (const o of this.list) if (o !== r) out.push({ x: o.x, v: o.sim.v, y: o.y, lane: o.lane, to: o.going ? o.going.to : o.lane, len: o.len, cop: o.cop && o.cop.on }); out.push({ x: me.x, v: me.v, y: me.y, lane: me.lane, len: me.len, me: true }); return out; }
  /** quem vai na frente, na faixa em que ele esta ou para onde esta indo */
  lead(r, seen) { let b = null; for (const o of seen) { const on = Math.abs(o.y - r.y) < 0.8 || Math.abs(o.y - r.lane) < 0.7 || (o.lane === r.lane && Math.abs(o.y - r.lane) < 1.1), gap = o.x - r.x - (o.len + r.len) / 2; if (on && o.x > r.x && (!b || gap < b.gap)) b = { gap, v: o.v, me: o.me }; } return b; }
  /** cabe na faixa `to`? Devolve a distancia livre na frente, ou -1. Com o jogador a folga e maior */
  room(r, to, seen) {
    if (to < 0 || to > 3) return -1; let free = 200; for (const o of seen) {
      if (Math.abs(o.y - to) > 0.85 && o.lane !== to && o.to !== to) continue; const dx = o.x - r.x, gap = Math.abs(dx) - (o.len + r.len) / 2, far = o.me ? 7 : 4;
      if (dx >= 0) { if (gap < far + Math.max(0, r.sim.v - o.v) * 1.6) return -1; free = Math.min(free, gap); } else if (gap < far + Math.max(0, o.v - r.sim.v) * (o.me ? 3.2 : 2)) return -1;
    } return free;
  }
  /* ---- correndo ----
     Quem corre olha longe: escolhe a faixa que demora mais para acabar em alguem, e entra onde cabe justo. */
  slip(r, to, seen) { if (to < 0 || to > 3) return false; for (const o of seen) { if (Math.abs(o.y - to) > 0.8 && o.lane !== to && o.to !== to) continue; const dx = o.x - r.x, gap = Math.abs(dx) - (o.len + r.len) / 2, dv = dx > 0 ? r.sim.v - o.v : o.v - r.sim.v; if (gap < (o.me ? 1.8 : 1) + Math.max(0, dv) * (o.me ? 0.75 : 0.5)) return false; } return true; }
  clear(r, lane, seen) { let t = 13; if (lane < 0 || lane > 3) return 0; for (const o of seen) if ((Math.abs(o.y - lane) < 0.75 || o.lane === lane) && o.x > r.x) { const close = r.sim.v - o.v + 1.5; if (close > 0.3) t = Math.min(t, Math.max(0, o.x - r.x - (o.len + r.len) / 2) / close); } return t; }
  weave(r, seen, bias = 0) { if (r.going || r.rest > 0 || Math.abs(r.lane - r.y) > 0.3) return; let most = this.clear(r, r.lane, seen) + 1.1, to = null; for (const d of [-1, 1]) { const l = r.lane + d; if (!this.slip(r, l, seen)) continue; const v = Math.max(this.clear(r, l, seen), 0.82 * this.clear(r, l + d, seen)) + (Math.sign(bias) === d ? Math.abs(bias) : 0); if (v > most) { most = v; to = l; } } if (to !== null) r.going = { to, t: 0.10, fast: true }; }
  /** da seta e so depois vai, se ainda couber */
  plan(r, to, wait = 0.7) { if (!r.going && r.rest <= 0 && to !== r.lane) r.going = { to, t: wait }; }
  best(r, seen) { let pick = null, most = 0; for (const to of [r.lane - 1, r.lane + 1]) { const f = this.room(r, to, seen); if (f > most) { most = f; pick = to; } } return [pick, most]; }
  drive(r, dt, seen, hurry) {
    r.rest = Math.max(0, (r.rest || 0) - dt); const mid = Math.abs(r.lane - r.y) > 0.12;
    if (r.going) { r.going.t -= dt; if (r.going.fast ? !this.slip(r, r.going.to, seen) : this.room(r, r.going.to, seen) < 0) r.going = null; else if (r.going.t <= 0) { r.from = r.lane; r.lane = r.going.to; r.going = null; r.rest = hurry ? 0.35 : 3.5; } }
    else if (mid && r.from !== undefined && Math.abs(r.lane - r.y) > 0.45 && this.room(r, r.lane, seen) < 0 && this.room(r, r.from, seen) >= 0) { const back = r.from; r.from = r.lane; r.lane = back; r.rest = 2; }   // alguem entrou ali: volta
  }

  /** lataria nao atravessa lataria. Quem ia entrar na faixa de lado volta; quem vinha atras encosta e fica */
  apart() {
    const L = this.list; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], need = (a.len + b.len) / 2 + 0.35, dx = b.x - a.x; if (Math.abs(a.y - b.y) >= 0.74 || Math.abs(dx) >= need) continue;
      if (Math.abs(a.py - b.py) >= 0.74) { const m = Math.abs(a.y - a.py) > Math.abs(b.y - b.py) ? a : b; m.y = m.py; m.lane = Math.round(m.py); m.going = null; m.rest = 1.2; continue; }
      const [back, front] = dx > 0 ? [a, b] : [b, a]; back.x -= Math.min(need - Math.abs(dx), 0.45); back.sim.v = Math.min(back.sim.v, front.sim.v); back.going = null;
    }
  }

  step(dt, t) {
    this.t = t; const me = this.me; this.pace += (Math.max(me.v, 0) - this.pace) * (1 - Math.exp(-dt / 5)); this.events = [];
    const cops = this.police, chase = cops.chase, civil = this.list.reduce((n, r) => n + !r.cop, 0);   // na perseguicao o transito fica um pouco mais ralo
    cops.step(dt); while (civil < (chase ? 3 : 5) && !this.waiting) { this.waiting = true; this.add(civil < 4).catch((e) => console.warn('[rua] rival nao carregou:', e.message)).finally(() => { this.waiting = false; }); }
    const race = this.race;
    for (const r of [...this.list]) {
      const inRace = race && race.r === r, dx = r.x - me.x, seen = this.others(r), lead = this.lead(r, seen), behind = -dx - (me.len + r.len) / 2 < 0 ? dx - (me.len + r.len) / 2 : -1, sameLane = Math.abs(me.y - r.y) < 0.8 || me.lane === r.lane; let want = this.want(r), flat = false; const hunting = !!(r.cop && r.cop.on && cops.chase);
      if (r.busted || (r.cop && r.cop.stop)) { want = 0; if (r.lane < 3 && r.rest <= 0) this.plan(r, r.lane + 1, 0.2); }   // encostou
      if (inRace) { if (race.state === 'conta') want = Math.max(6, me.v + clamp((me.x - r.x) * 0.5, -4, 5)); else if (race.state === 'valendo') flat = true; } else if (chase && chase.runner && chase.runner.r === r) flat = true;   // o outro corredor tambem foge
      const called = !!this.call && this.call.r === r; if (called) want = this.call.hold;   // chamou: segura a velocidade e espera
      const blocked = lead && lead.gap < 9 + r.sim.v * (flat ? 1.5 : 1.0) && lead.v < (flat ? r.sim.v + 3 : want - 0.5);
      if (hunting) { /* ver police.js */ } else if (flat) { this.weave(r, seen); if (lead) lead.rush = 2.2; }
      else if (chase && !r.cop && !r.busted && cops.hunters.some((u) => u.x < r.x && r.x - u.x < 42 && Math.abs(u.y - r.y) < 0.8)) { const [to] = this.best(r, seen); if (to !== null) this.plan(r, to, 0.25); }   // sirene atras: da passagem
      else if (blocked) { const [to, free] = this.best(r, seen); if (to !== null && free > lead.gap + 6) this.plan(r, to, 0.7); }
      else if (!inRace && !called && r.kind && race && race.state === 'valendo' && race.r.x < r.x && r.x - race.r.x < 60 && Math.abs(race.r.y - r.y) < 0.8) { const [to] = this.best(r, seen); if (to !== null) this.plan(r, to, 0.2); }   // o rival vem voando: abre tambem
      /* o jogador vem rapido por tras: quem e gentil abre passagem, e ninguem freia na cara dele */
      else if (!inRace && !called && r.kind && sameLane && dx > 0 && behind < 55 && me.v - r.sim.v > 3 && behind / (me.v - r.sim.v) < 5) { const [to] = this.best(r, seen); if (to !== null) this.plan(r, to, 0.5); }
      const was = r.sim.v, soft = sameLane && dx > 0 && behind < 30; if (hunting) cops.control(r, dt, seen); else { this.drive(r, dt, seen, flat); r.sim.step(dt, want, flat, lead, soft && !r.busted); } r.a += ((r.sim.v - was) / Math.max(dt, 1e-3) - r.a) * Math.min(1, dt * 7); r.x += r.sim.v * dt;
      r.think -= dt; if (r.think < 0 && !inRace && !called && !hunting) { r.think = 7 + Math.random() * 12; const to = r.lane + (Math.random() < 0.5 ? 1 : -1); if (Math.abs(dx) > 14 && this.room(r, to, seen) > 30) this.plan(r, to); }
      r.py = r.y; const dy = r.lane - r.y, go = clamp(dy * 3, -1, 1) * (flat || hunting ? 2.3 : 1.7) * dt; r.y += Math.abs(go) > Math.abs(dy) ? dy : go; r.turn += (clamp(dy * 1.6, -1, 1) - r.turn) * Math.min(1, dt * 7); if (Math.abs(r.turn) < 0.02) r.turn = 0;
      if (r.ride) r.angle += r.sim.v / (r.ride.sets[0].r / M) * dt; r.hit = Math.max(0, r.hit - dt); r.flash = Math.max(0, (r.flash || 0) - dt);
      if (r.ride && !inRace) { this.touch(r, dx); this.invite(r, dx, dt); }
      if (r.cop) { if (hunting ? dx > 460 : dx < (r.cop.done === 'escolta' ? -70 : -48) || dx > 420) this.list.splice(this.list.indexOf(r), 1); continue; }
      const gone = inRace || (chase && chase.runner && chase.runner.r === r) ? false : dx < -48 || dx > 420; if (gone && r.ride) { if (called) this.call = null; const i = this.list.indexOf(r); if (Math.random() < 0.55 || chase || r.busted) this.list.splice(i, 1); else { r.dare = !r.heavy && Math.random() < 0.5; this.drop(r, me.v > 6 ? true : Math.random() < 0.3); } }
    }
    this.apart();
    if (race && this.race === race) this.runRace(dt, race);   // depois que todos andaram: o placar e a distancia deste quadro
    this.sound();
  }

  /** encostou: quem bate atras perde velocidade, e o outro sai da frente */
  touch(r, dx) {
    this.contact(r, dx); const me = this.me, need = (me.len + r.len) / 2 - 0.1, d = r.x - me.x; if (Math.abs(me.y - r.y) > 0.5 || Math.abs(d) >= need || Math.abs(d) < need * 0.6) return;
    if (d > 0) { r.x = me.x + need; r.sim.v = Math.max(r.sim.v, me.v * 0.97); } else { r.x = me.x - need; r.sim.v = Math.min(r.sim.v, me.v); }   // encostado, mas nunca por dentro
  }
  contact(r, dx) {
    const me = this.me, hot = r.cop && r.cop.on, over = (me.len + r.len) / 2 - 0.15 - Math.abs(dx), side = Math.abs(me.y - r.y); if (over <= 0 || side > 0.52 || r.hit > 0) return;
    r.hit = 1.1; const closing = (me.v - r.sim.v) * Math.sign(dx || 1);
    if (Math.abs(dx) < (me.len + r.len) / 2 * 0.72) { const pit = hot && dx < -1.4 && Math.random() < 0.45 && this.t > (this.pitAt || 0); if (pit) this.pitAt = this.t + 9; this.events.push({ kind: pit ? 'pit' : 'lado', r, force: pit ? 0.9 : 0.4, keep: pit ? 1 - 0.30 * this.police.bite : hot ? 1 - 0.06 * this.police.bite : 1 }); me.nudge(r.y > me.y ? -1 : 1); if (hot) { r.lane = clamp(Math.round(r.y) + (r.y > me.y ? 1 : -1), 0, 3); r.rest = 0.8; } return; }   // raspou de lado: volta para a faixa
    if (closing <= 0.3) return; const keep = dx > 0 ? clamp(r.sim.v / Math.max(1, me.v) * 0.94, 0.45, 0.97) : hot ? 1 - 0.05 * this.police.bite : 1;
    this.events.push({ kind: 'bateu', r, keep, force: clamp(closing / 14, 0.25, 1) }); if (dx > 0 && hot) r.sim.v += closing * 0.4; else if (dx > 0) { r.sim.v += closing * 0.45; const [to] = this.best(r, this.others(r)); if (to !== null) { r.going = null; r.from = r.lane; r.lane = to; r.rest = 2; } } else r.sim.v = Math.max(4, me.v - 3);
  }

  /* ---- racha ----
     Ninguem e puxado para um racha so por passar perto. Quem quer pisca o farol e segura a velocidade; vale
     se o jogador emparelhar, na mesma velocidade, por um instante. Passou direto, o convite acaba. */
  invite(r, dx, dt) {
    const me = this.me, c = this.call;
    if (!c) {
      if (this.race || this.police.chase || !r.dare || me.v < 11 || this.quiet > this.t || Math.abs(dx) > 13) return; this.fit(r); this.call = { r, hold: Math.max(11, r.sim.v), sync: 0, t: 0 }; r.flash = 0.9;
      if (Math.abs(me.v - r.sim.v) < 16) { this.say(`${r.name} quer racha`, 'Emparelhe na mesma velocidade', 2.4); this.audio.blip(520, 90, 0.07); } return;
    }
    if (c.r !== r) return; const was = c.t; c.t += dt; if (Math.floor(c.t / 1.7) !== Math.floor(was / 1.7)) r.flash = 0.45;
    const beside = Math.abs(dx) < 2.8 && Math.abs(me.v - r.sim.v) < 2.8 && Math.abs(me.y - r.y) > 0.7; c.sync = clamp(c.sync + (beside ? dt / 1.3 : -dt / 0.6), 0, 1);
    if (c.sync >= 1) { this.call = null; r.dare = false; this.race = { r, state: 'conta', t: 3, n: 4, mine: 0, his: 0, gap: 0 }; this.say(`${r.name} topou`, `${r.base.car}, ${r.label}. ${RACE} metros`, 2.6); return; }
    if (Math.abs(dx) > 18 || c.t > 30 || me.v < 9) { this.call = null; r.dare = false; this.quiet = this.t + 5; }
  }
  /** a chegada e uma linha so para os dois, 1000 m a frente de quem largou na ponta: quem esta atras tem mais chao */
  runRace(dt, q) {
    const me = this.me, r = q.r; q.t -= dt; q.gap = me.x - r.x;
    if (q.state === 'conta') {
      const n = Math.ceil(q.t); if (n !== q.n && n > 0) { q.n = n; this.audio.blip(440, 130); }
      if (me.v < 6) { this.end(null, 'Racha cancelado', 'Você parou'); return; } if (q.gap > 9) { this.end(null, 'Racha cancelado', 'Você queimou a largada'); return; } if (q.gap < -9) { this.end(null, 'Racha cancelado', 'Você ficou para trás'); return; }
      if (q.t <= 0) { q.state = 'valendo'; q.time = 0; q.finish = Math.max(me.x, r.x) + RACE; r.sim.gear = r.sim.fit(true); q.bias = Math.random() * 26 - 7; this.audio.blip(880, 420); }
    }
    if (q.state !== 'valendo') return; const left = (x) => 1 - (q.finish - x) / RACE; q.mine = left(me.x); q.his = left(r.x); q.time += dt; 
    /* quem da briga nao some nem entrega: o pe dele aperta quando fica e alivia um tico quando abre */
    if (r.tier === 'pegado') r.sim.skill = r.skill * (1 + clamp((q.gap - q.bias) / 85, -0.22, 0.24)); const won = q.gap >= 0, lead = `${Math.abs(q.gap).toFixed(0)} metros`;
    if (me.x >= q.finish || r.x >= q.finish) this.end(won, won ? 'Você venceu' : `${r.name} venceu`, `Diferença de ${lead}, em ${q.time.toFixed(1).replace('.', ',')} s`);
    else if (Math.abs(q.gap) > 220) this.end(won, won ? 'Você venceu' : `${r.name} venceu`, won ? `${r.name} ficou ${lead} para trás` : `Você ficou ${lead} para trás`);
    else if (me.v < 4 && q.time > 4) this.end(false, `${r.name} venceu`, 'Você desistiu');
  }
  end(won, title, note) {
    const r = this.race.r; if (r.skill) r.sim.skill = r.skill; this.race = null; this.quiet = this.t + 14; r.k = won ? 0.72 : 0.95; if (won !== null) { this.score[won ? 'won' : 'lost']++; try { localStorage.setItem('rua-placar', JSON.stringify(this.score)); } catch (_) { /* sem armazenamento */ } this.audio.blip(won ? 784 : 262, 180); setTimeout(() => this.audio.blip(won ? 1046 : 196, 380), 190); }
    this.say(title, note, 4.2); this.events.push({ kind: won ? 'venceu' : 'perdeu', r });
  }

  /* ---- avisos ----
     Quem esta chegando, de que lado, em que faixa e em quantos segundos. */
  alerts(seeL, seeR) {
    const me = this.me, out = []; for (const r of this.list) { if (!r.ride || r.cop) continue; const dx = r.x - me.x, gap = Math.abs(dx) - (me.len + r.len) / 2, close = (me.v - r.sim.v) * Math.sign(dx); if (close < 1.2) continue; const s = gap / close, same = Math.abs(r.y - me.y) < 0.75 || Math.abs(r.lane - me.lane) < 0.5; if (gap < 0 || s > 7) continue;
      if (dx < seeR && dx > -seeL) continue; out.push({ r, gap, s, level: same ? (s < 3.2 ? 2 : 1) : 0, ahead: dx > 0 }); }
    return out.sort((a, b) => b.level - a.level || a.s - b.s);
  }

  /* ---- o motor de quem esta perto ---- */
  sound() {
    const r = this.race ? this.race.r : this.nearest, near = r && r.ride && Math.abs(r.x - this.me.x) < 46; if (!this.audio.ready) return; this.voice = this.voice || this.audio.rivalVoice();
    if (!near) { this.voice.hush(); return; } this.voice.play(r.p, r.id); this.voice.set({ speed: r.sim.v, gear: r.sim.gear, throttle: r.sim.throttle, dist: r.x - this.me.x });
  }
  silence() { if (this.voice) { this.voice.close(); this.voice = null; } this.race = this.call = null; this.police.reset(); }
  relight(light, place) { this.light = light; if (place) this.police.at(place); for (const r of this.list) if (r.ride) r.ride.wear(r.look, r.tip, light); }
}
