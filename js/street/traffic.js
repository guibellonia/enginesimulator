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
import { outfit, tuneUp, kindOf } from './style.js';
import { Ride } from './ride.js';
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
  /** want: velocidade desejada; flat: pe no fundo; lead: { gap, v } de quem vai na frente na mesma faixa */
  step(dt, want, flat, lead, soft) {
    const e = this.p.engine, d = this.d, last = d.gearRatios.length - 1;
    /* distancia segura (modelo IDM): o tanto que se anda em um segundo, mais o que custa frear a diferenca */
    let hold = 99; if (lead) { const dv = this.v - lead.v, safe = 3.2 + this.v * 1.0 + Math.max(0, this.v * dv / 5.2); hold = 2.4 * (1 - Math.pow(safe / Math.max(0.5, lead.gap), 2)); if (dv > 0 && lead.gap < dv * dv / 12 + 2) hold = -9; }
    if (hold < 0) { this.cut = Math.max(0, this.cut - dt); this.throttle = 0; this.v = Math.max(0, this.v + Math.max(-9, hold) * dt); while (this.gear > 0 && this.rpm() < 0.28 * this.p.engine.limiterRpm) this.gear--; return; }
    if (this.cut > 0) { this.cut -= dt; this.throttle = 0; this.v = Math.max(0, this.v - roadLoad(this.p, this.v * 3.6) / d.mass * dt); return; }
    const r = Math.max(e.idleRpm, this.rpm()), F = this.nm(Math.min(r, e.limiterRpm)) * d.gearRatios[this.gear] * d.finalDrive * d.efficiency / d.wheelRadius, drag = roadLoad(this.p, this.v * 3.6), max = Math.min(d.grip * 9.81, (F * this.skill - drag) / ((d.mass + 80) * 1.035));
    if (flat) { this.throttle = 1; this.v += Math.min(hold, r >= e.limiterRpm ? Math.min(0, max) : max) * dt; if (this.gear < last && this.rpm() > this.plan.up[this.gear]) { this.gear = this.plan.next[this.gear]; this.cut = d.shiftTime * 1.1 + 0.05; } return; }
    const a = Math.min(hold, clamp((want - this.v) * 0.7, soft ? -1.1 : -3, Math.max(0.1, max))); this.v = Math.max(0, this.v + a * dt); this.throttle = clamp(0.22 + a / Math.max(0.4, max) * 0.7, 0, 1);
    const g = this.fit(false); if (g > this.gear && this.rpm() > 0.60 * e.limiterRpm) { this.gear++; this.cut = d.shiftTime; } else if (g < this.gear && this.rpm() < 0.30 * e.limiterRpm) this.gear--;
  }
}

const power = (p) => peaks(dyno(p)).cv / (p.drivetrain.mass + 80);

export class Traffic {
  constructor({ shop, engines, audio, me, say, build }) { Object.assign(this, { shop, engines, audio, me, say }); this.build = build || (async (base, look, tip) => (await new Ride(this.shop, base.id).load()).wear(look, tip, this.light)); this.list = []; this.pace = 22; this.race = null; this.score = { won: 0, lost: 0 }; try { this.score = JSON.parse(localStorage.getItem('rua-placar')) || this.score; } catch (_) { /* sem armazenamento */ } this.heavy = engines.filter((p) => kindOf(p.id) === 'pesado'); this.byPower = engines.filter((p) => !this.heavy.includes(p)).map((p) => [power(p), p]).sort((a, b) => a[0] - b[0]); }

  /** quem aparece: quase sempre alguem do tamanho do jogador, as vezes qualquer um, as vezes um caminhao */
  choose() {
    const r = Math.random(); if (r < 0.12) return pick(this.heavy); if (r < 0.34) return pick(this.byPower)[1];
    const w = power(this.me.profile()), i = this.byPower.findIndex(([q]) => q >= w), at = i < 0 ? this.byPower.length - 1 : i; return this.byPower[clamp(at + (Math.random() * 11 | 0) - 5, 0, this.byPower.length - 1)][1];
  }
  async add(ahead = true) {
    let base = this.choose(); for (let n = 0; n < 6 && this.list.some((o) => o.base === base); n++) base = this.choose();   // sem repetir carro na mesma tela
    /* o preparo conta: quase sempre alguem que da briga, as vezes um bem mais forte ou mais fraco */
    let tuned = tuneUp(base); const mine = power(this.me.profile()), fair = Math.random() < 0.82; for (let n = 0; n < 7 && fair && !this.heavy.includes(base); n++) { const q = power(tuned.profile) / mine; if (q > 0.72 && q < 1.30) break; if (n > 3) base = this.choose(); tuned = tuneUp(base); }
    const { setup, profile: p, label } = tuned, heavy = this.heavy.includes(base), free = NAMES.filter((n) => !this.list.some((o) => o.name === n)), r = { id: Math.random(), base, p, label, name: pick(free), heavy, sim: new Sim(p, 0.93 + Math.random() * 0.14), k: heavy ? 0.52 + Math.random() * 0.16 : 0.68 + Math.random() * 0.22, s: Math.random() * 99, dare: !heavy && Math.random() < 0.5, lane: Math.random() * 4 | 0, turn: 0, a: 0, angle: 0, think: 3 + Math.random() * 8, hit: 0, len: 4.6, kind: Math.random() < 0.55 }; r.y = r.lane;
    this.list.push(r); this.drop(r, ahead); r.ride = null; r.look = outfit(base.id, this.light && this.light.lamps); r.tip = tipOf(setup); const ride = await this.build(base, r.look, r.tip); r.len = ride.kit.car.len / M; r.ride = ride;
  }
  /** coloca o rival longe da tela, na frente ou atras */
  drop(r, ahead) {
    const me = this.me, far = ahead ? 70 + Math.random() * 230 : -(30 + Math.random() * 50); r.x = me.x + far; r.sim.v = Math.max(8, this.want(r)); r.sim.gear = r.sim.fit(false); r.passed = false; r.warned = 0;
    for (let n = 0; n < 9 && this.list.some((o) => o !== r && Math.abs(o.x - r.x) < 11 && Math.round(o.y) === r.lane); n++) { r.lane = Math.random() * 4 | 0; r.x += ahead ? 9 : -9; } r.y = r.lane;
  }
  want(r) { const calm = 15 + (r.s % 7); return clamp(Math.max(calm, this.pace * r.k) * (1 + 0.03 * Math.sin(this.t * 0.6 + r.s)), 7, r.sim.top * 0.86); }
  get nearest() { let b = null; for (const r of this.list) if (r.ride && (!b || Math.abs(r.x - this.me.x) < Math.abs(b.x - this.me.x))) b = r; return b; }

  /* ---- o que cada motorista ve ----
     O jogador conta como carro, nas duas faixas quando esta no meio de uma troca. */
  others(r) { const me = this.me, out = []; for (const o of this.list) if (o !== r) out.push({ x: o.x, v: o.sim.v, y: o.y, lane: o.lane, len: o.len }); out.push({ x: me.x, v: me.v, y: me.y, lane: me.lane, len: me.len, me: true }); return out; }
  /** quem vai na frente, na faixa em que ele esta ou para onde esta indo */
  lead(r, seen) { let b = null; for (const o of seen) { const on = Math.abs(o.y - r.y) < 0.8 || Math.abs(o.y - r.lane) < 0.7 || (o.lane === r.lane && Math.abs(o.y - r.lane) < 1.1), gap = o.x - r.x - (o.len + r.len) / 2; if (on && o.x > r.x && (!b || gap < b.gap)) b = { gap, v: o.v, me: o.me }; } return b; }
  /** cabe na faixa `to`? Devolve a distancia livre na frente, ou -1. Com o jogador a folga e maior */
  room(r, to, seen) {
    if (to < 0 || to > 3) return -1; let free = 200; for (const o of seen) {
      if (Math.abs(o.y - to) > 0.85 && o.lane !== to) continue; const dx = o.x - r.x, gap = Math.abs(dx) - (o.len + r.len) / 2, far = o.me ? 7 : 4;
      if (dx >= 0) { if (gap < far + Math.max(0, r.sim.v - o.v) * 1.6) return -1; free = Math.min(free, gap); } else if (gap < far + Math.max(0, o.v - r.sim.v) * (o.me ? 3.2 : 2)) return -1;
    } return free;
  }
  /** da seta e so depois vai, se ainda couber */
  plan(r, to, wait = 0.7) { if (!r.going && r.rest <= 0 && to !== r.lane) r.going = { to, t: wait }; }
  best(r, seen) { let pick = null, most = 0; for (const to of [r.lane - 1, r.lane + 1]) { const f = this.room(r, to, seen); if (f > most) { most = f; pick = to; } } return [pick, most]; }
  drive(r, dt, seen, hurry) {
    r.rest = Math.max(0, (r.rest || 0) - dt); const mid = Math.abs(r.lane - r.y) > 0.12;
    if (r.going) { r.going.t -= dt; if (this.room(r, r.going.to, seen) < 0) r.going = null; else if (r.going.t <= 0) { r.from = r.lane; r.lane = r.going.to; r.going = null; r.rest = hurry ? 1.4 : 3.5; } }
    else if (mid && r.from !== undefined && Math.abs(r.lane - r.y) > 0.45 && this.room(r, r.lane, seen) < 0 && this.room(r, r.from, seen) >= 0) { const back = r.from; r.from = r.lane; r.lane = back; r.rest = 2; }   // alguem entrou ali: volta
  }

  step(dt, t) {
    this.t = t; const me = this.me; this.pace += (Math.max(me.v, 0) - this.pace) * (1 - Math.exp(-dt / 5)); this.events = [];
    while (this.list.length < 5 && !this.waiting) { this.waiting = true; this.add(this.list.length < 4).catch((e) => console.warn('[rua] rival nao carregou:', e.message)).finally(() => { this.waiting = false; }); }
    const race = this.race;
    for (const r of this.list) {
      const inRace = race && race.r === r, dx = r.x - me.x, seen = this.others(r), lead = this.lead(r, seen), behind = -dx - (me.len + r.len) / 2 < 0 ? dx - (me.len + r.len) / 2 : -1, sameLane = Math.abs(me.y - r.y) < 0.8 || me.lane === r.lane; let want = this.want(r), flat = false;
      if (inRace) { if (race.state === 'conta') want = Math.max(6, me.v + clamp((me.x - r.x) * 0.5, -4, 5)); else if (race.state === 'valendo') flat = true; }
      const called = !!this.call && this.call.r === r; if (called) want = this.call.hold;   // chamou: segura a velocidade e espera
      const blocked = lead && lead.gap < 9 + r.sim.v * (flat ? 1.5 : 1.0) && lead.v < (flat ? r.sim.v + 3 : want - 0.5);
      if (blocked) { const [to, free] = this.best(r, seen); if (to !== null && free > lead.gap + 6) this.plan(r, to, flat ? 0.25 : 0.7); }
      /* o jogador vem rapido por tras: quem e gentil abre passagem, e ninguem freia na cara dele */
      else if (!inRace && !called && r.kind && sameLane && dx > 0 && behind < 55 && me.v - r.sim.v > 3 && behind / (me.v - r.sim.v) < 5) { const [to] = this.best(r, seen); if (to !== null) this.plan(r, to, 0.5); }
      this.drive(r, dt, seen, flat); const soft = sameLane && dx > 0 && behind < 30;
      const was = r.sim.v; r.sim.step(dt, want, flat, lead, soft); r.a += ((r.sim.v - was) / Math.max(dt, 1e-3) - r.a) * Math.min(1, dt * 7); r.x += r.sim.v * dt;
      r.think -= dt; if (r.think < 0 && !inRace && !called) { r.think = 7 + Math.random() * 12; const to = r.lane + (Math.random() < 0.5 ? 1 : -1); if (Math.abs(dx) > 14 && this.room(r, to, seen) > 30) this.plan(r, to); }
      const dy = r.lane - r.y, go = clamp(dy * 3, -1, 1) * 1.7 * dt; r.y += Math.abs(go) > Math.abs(dy) ? dy : go; r.turn += (clamp(dy * 1.6, -1, 1) - r.turn) * Math.min(1, dt * 7); if (Math.abs(r.turn) < 0.02) r.turn = 0;
      if (r.ride) r.angle += r.sim.v / (r.ride.sets[0].r / M) * dt; r.hit = Math.max(0, r.hit - dt); r.flash = Math.max(0, (r.flash || 0) - dt);
      if (r.ride && !inRace) { this.touch(r, dx); this.invite(r, dx, dt); }
      const gone = inRace ? false : dx < -48 || dx > 420; if (gone && r.ride) { if (called) this.call = null; const i = this.list.indexOf(r); if (Math.random() < 0.55) this.list.splice(i, 1); else { r.dare = !r.heavy && Math.random() < 0.5; this.drop(r, me.v > 6 ? true : Math.random() < 0.3); } }
    }
    if (race && this.race === race) this.runRace(dt, race);   // depois que todos andaram: o placar e a distancia deste quadro
    this.sound();
  }

  /** encostou: quem bate atras perde velocidade, e o outro sai da frente */
  touch(r, dx) {
    const me = this.me, over = (me.len + r.len) / 2 - 0.15 - Math.abs(dx), side = Math.abs(me.y - r.y); if (over <= 0 || side > 0.52 || r.hit > 0) return;
    r.hit = 1.1; const closing = (me.v - r.sim.v) * Math.sign(dx || 1);
    if (Math.abs(dx) < (me.len + r.len) / 2 * 0.72) { this.events.push({ kind: 'lado', r, force: 0.4 }); me.nudge(r.y > me.y ? -1 : 1); return; }   // raspou de lado: volta para a faixa
    if (closing <= 0.3) return; const keep = dx > 0 ? clamp(r.sim.v / Math.max(1, me.v) * 0.94, 0.45, 0.97) : 1;
    this.events.push({ kind: 'bateu', r, keep, force: clamp(closing / 14, 0.25, 1) }); if (dx > 0) { r.sim.v += closing * 0.45; const [to] = this.best(r, this.others(r)); if (to !== null) { r.going = null; r.from = r.lane; r.lane = to; r.rest = 2; } } else r.sim.v = Math.max(4, me.v - 3);
  }

  /* ---- racha ----
     Ninguem e puxado para um racha so por passar perto. Quem quer pisca o farol e segura a velocidade; vale
     se o jogador emparelhar, na mesma velocidade, por um instante. Passou direto, o convite acaba. */
  invite(r, dx, dt) {
    const me = this.me, c = this.call;
    if (!c) {
      if (this.race || !r.dare || me.v < 11 || this.quiet > this.t || Math.abs(dx) > 13) return; this.call = { r, hold: Math.max(11, r.sim.v), sync: 0, t: 0 }; r.flash = 0.9;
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
      if (q.t <= 0) { q.state = 'valendo'; q.time = 0; q.finish = Math.max(me.x, r.x) + RACE; r.sim.gear = r.sim.fit(true); this.audio.blip(880, 420); }
    }
    if (q.state !== 'valendo') return; const left = (x) => 1 - (q.finish - x) / RACE; q.mine = left(me.x); q.his = left(r.x); q.time += dt; const won = q.gap >= 0, lead = `${Math.abs(q.gap).toFixed(0)} metros`;
    if (me.x >= q.finish || r.x >= q.finish) this.end(won, won ? 'Você venceu' : `${r.name} venceu`, `Diferença de ${lead}, em ${q.time.toFixed(1).replace('.', ',')} s`);
    else if (Math.abs(q.gap) > 220) this.end(won, won ? 'Você venceu' : `${r.name} venceu`, won ? `${r.name} ficou ${lead} para trás` : `Você ficou ${lead} para trás`);
    else if (me.v < 4 && q.time > 4) this.end(false, `${r.name} venceu`, 'Você desistiu');
  }
  end(won, title, note) {
    const r = this.race.r; this.race = null; this.quiet = this.t + 14; r.k = won ? 0.72 : 0.95; if (won !== null) { this.score[won ? 'won' : 'lost']++; try { localStorage.setItem('rua-placar', JSON.stringify(this.score)); } catch (_) { /* sem armazenamento */ } this.audio.blip(won ? 784 : 262, 180); setTimeout(() => this.audio.blip(won ? 1046 : 196, 380), 190); }
    this.say(title, note, 4.2); this.events.push({ kind: won ? 'venceu' : 'perdeu', r });
  }

  /* ---- avisos ----
     Quem esta chegando, de que lado, em que faixa e em quantos segundos. */
  alerts(seeL, seeR) {
    const me = this.me, out = []; for (const r of this.list) { if (!r.ride) continue; const dx = r.x - me.x, gap = Math.abs(dx) - (me.len + r.len) / 2, close = (me.v - r.sim.v) * Math.sign(dx); if (close < 1.2) continue; const s = gap / close, same = Math.abs(r.y - me.y) < 0.75 || Math.abs(r.lane - me.lane) < 0.5; if (gap < 0 || s > 7) continue;
      if (dx < seeR && dx > -seeL) continue; out.push({ r, gap, s, level: same ? (s < 3.2 ? 2 : 1) : 0, ahead: dx > 0 }); }
    return out.sort((a, b) => b.level - a.level || a.s - b.s);
  }

  /* ---- o motor de quem esta perto ---- */
  sound() {
    const r = this.race ? this.race.r : this.nearest, near = r && r.ride && Math.abs(r.x - this.me.x) < 46; if (!this.audio.ready) return; this.voice = this.voice || this.audio.rivalVoice();
    if (!near) { this.voice.hush(); return; } this.voice.play(r.p, r.id); this.voice.set({ speed: r.sim.v, gear: r.sim.gear, throttle: r.sim.throttle, dist: r.x - this.me.x });
  }
  silence() { if (this.voice) { this.voice.close(); this.voice = null; } this.race = this.call = null; }
  relight(light) { this.light = light; for (const r of this.list) if (r.ride) r.ride.wear(r.look, r.tip, light); }
}
