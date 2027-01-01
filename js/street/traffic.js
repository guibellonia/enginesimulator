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
  step(dt, want, flat) {
    const e = this.p.engine, d = this.d, last = d.gearRatios.length - 1;
    if (this.cut > 0) { this.cut -= dt; this.throttle = 0; this.v = Math.max(0, this.v - roadLoad(this.p, this.v * 3.6) / d.mass * dt); return; }
    const r = Math.max(e.idleRpm, this.rpm()), F = this.nm(Math.min(r, e.limiterRpm)) * d.gearRatios[this.gear] * d.finalDrive * d.efficiency / d.wheelRadius, drag = roadLoad(this.p, this.v * 3.6), max = Math.min(d.grip * 9.81, (F * this.skill - drag) / ((d.mass + 80) * 1.035));
    if (flat) { this.throttle = 1; this.v += (r >= e.limiterRpm ? Math.min(0, max) : max) * dt; if (this.gear < last && this.rpm() > this.plan.up[this.gear]) { this.gear = this.plan.next[this.gear]; this.cut = d.shiftTime * 1.1 + 0.05; } return; }
    const a = clamp((want - this.v) * 0.7, -4.5, Math.max(0.1, max)); this.v = Math.max(0, this.v + a * dt); this.throttle = clamp(0.22 + a / Math.max(0.4, max) * 0.7, 0, 1);
    const g = this.fit(false); if (g > this.gear && this.rpm() > 0.60 * e.limiterRpm) { this.gear++; this.cut = d.shiftTime; } else if (g < this.gear && this.rpm() < 0.30 * e.limiterRpm) this.gear--;
  }
}

const power = (p) => peaks(dyno(p)).cv / (p.drivetrain.mass + 80);

export class Traffic {
  constructor({ shop, engines, audio, me, say }) { Object.assign(this, { shop, engines, audio, me, say }); this.list = []; this.pace = 22; this.race = null; this.score = { won: 0, lost: 0 }; try { this.score = JSON.parse(localStorage.getItem('rua-placar')) || this.score; } catch (_) { /* sem armazenamento */ } this.heavy = engines.filter((p) => kindOf(p.id) === 'pesado'); this.byPower = engines.filter((p) => !this.heavy.includes(p)).map((p) => [power(p), p]).sort((a, b) => a[0] - b[0]); }

  /** quem aparece: quase sempre alguem do tamanho do jogador, as vezes qualquer um, as vezes um caminhao */
  choose() {
    const r = Math.random(); if (r < 0.12) return pick(this.heavy); if (r < 0.34) return pick(this.byPower)[1];
    const w = power(this.me.profile()), i = this.byPower.findIndex(([q]) => q >= w), at = i < 0 ? this.byPower.length - 1 : i; return this.byPower[clamp(at + (Math.random() * 11 | 0) - 5, 0, this.byPower.length - 1)][1];
  }
  async add(ahead = true) {
    let base = this.choose(); for (let n = 0; n < 6 && this.list.some((o) => o.base === base); n++) base = this.choose();   // sem repetir carro na mesma tela
    /* o preparo conta: quase sempre alguem que da briga, as vezes um bem mais forte ou mais fraco */
    let tuned = tuneUp(base); const mine = power(this.me.profile()), fair = Math.random() < 0.82; for (let n = 0; n < 7 && fair && !this.heavy.includes(base); n++) { const q = power(tuned.profile) / mine; if (q > 0.72 && q < 1.30) break; if (n > 3) base = this.choose(); tuned = tuneUp(base); }
    const { setup, profile: p, label } = tuned, heavy = this.heavy.includes(base), free = NAMES.filter((n) => !this.list.some((o) => o.name === n)), r = { id: Math.random(), base, p, label, name: pick(free), heavy, sim: new Sim(p, 0.93 + Math.random() * 0.14), k: heavy ? 0.52 + Math.random() * 0.16 : 0.68 + Math.random() * 0.22, s: Math.random() * 99, dare: !heavy && Math.random() < 0.5, lane: Math.random() * 4 | 0, turn: 0, a: 0, angle: 0, think: 3 + Math.random() * 8, hit: 0 }; r.y = r.lane;
    this.list.push(r); this.drop(r, ahead); r.ride = null; const ride = new Ride(this.shop, base.id); await ride.load(); r.look = outfit(base.id, this.light && this.light.lamps); r.tip = tipOf(setup); ride.wear(r.look, r.tip, this.light); r.ride = ride; r.len = ride.kit.car.len / M;
  }
  /** coloca o rival longe da tela, na frente ou atras */
  drop(r, ahead) {
    const me = this.me, far = ahead ? 70 + Math.random() * 230 : -(30 + Math.random() * 50); r.x = me.x + far; r.sim.v = Math.max(8, this.want(r)); r.sim.gear = r.sim.fit(false); r.passed = false; r.warned = 0;
    for (let n = 0; n < 9 && this.list.some((o) => o !== r && Math.abs(o.x - r.x) < 11 && Math.round(o.y) === r.lane); n++) { r.lane = Math.random() * 4 | 0; r.x += ahead ? 9 : -9; } r.y = r.lane;
  }
  want(r) { const calm = 15 + (r.s % 7); return clamp(Math.max(calm, this.pace * r.k) * (1 + 0.03 * Math.sin(this.t * 0.6 + r.s)), 7, r.sim.top * 0.86); }
  get nearest() { let b = null; for (const r of this.list) if (r.ride && (!b || Math.abs(r.x - this.me.x) < Math.abs(b.x - this.me.x))) b = r; return b; }

  /** troca de faixa de um rival, se couber */
  move(r, to) { if (to < 0 || to > 3) return false; const me = this.me; if (Math.abs(me.x - r.x) < 9 && Math.abs(me.y - to) < 0.8) return false; if (this.list.some((o) => o !== r && Math.abs(o.x - r.x) < 9 && Math.round(o.y) === to)) return false; r.lane = to; return true; }

  step(dt, t) {
    this.t = t; const me = this.me; this.pace += (Math.max(me.v, 0) - this.pace) * (1 - Math.exp(-dt / 5)); this.events = [];
    while (this.list.length < 5 && !this.waiting) { this.waiting = true; this.add(this.list.length < 4).catch((e) => console.warn('[rua] rival nao carregou:', e.message)).finally(() => { this.waiting = false; }); }
    const race = this.race; if (race) this.runRace(dt, race);
    for (const r of this.list) {
      const inRace = race && race.r === r, dx = r.x - me.x; let want = this.want(r), flat = false;
      if (inRace) { if (race.state === 'chama' || race.state === 'conta') want = Math.max(6, me.v + clamp((me.x + 1.2 - r.x) * 0.5, -5, 7)); else if (race.state === 'valendo') flat = true; }
      if (!inRace) for (const o of this.list) { const g = o.x - r.x; if (o !== r && Math.abs(o.y - r.y) < 0.7 && g > 0 && g < 14 && o.sim.v < r.sim.v + 0.5) { if (!this.move(r, r.lane + (r.lane > 1 ? -1 : 1)) && !this.move(r, r.lane + (r.lane > 1 ? 1 : -1))) want = Math.min(want, o.sim.v - 0.6); } }
      else if (flat) for (const o of this.list) { const g = o.x - r.x; if (o !== r && Math.abs(o.y - r.y) < 0.7 && g > 0 && g < 24 + (r.sim.v - o.sim.v) * 2) { if (!this.move(r, r.lane + 1) && !this.move(r, r.lane - 1) && g < 9) { flat = false; want = o.sim.v; } } }
      const was = r.sim.v; r.sim.step(dt, want, flat); r.a += ((r.sim.v - was) / Math.max(dt, 1e-3) - r.a) * Math.min(1, dt * 7); r.x += r.sim.v * dt;
      r.think -= dt; if (r.think < 0 && !inRace) { r.think = 7 + Math.random() * 12; if (Math.abs(dx) > 30) this.move(r, r.lane + (Math.random() < 0.5 ? 1 : -1)); }
      const dy = r.lane - r.y, go = clamp(dy * 3, -1, 1) * 1.7 * dt; r.y += Math.abs(go) > Math.abs(dy) ? dy : go; r.turn += (clamp(dy * 1.6, -1, 1) - r.turn) * Math.min(1, dt * 7); if (Math.abs(r.turn) < 0.02) r.turn = 0;
      if (r.ride) r.angle += r.sim.v / (r.ride.sets[0].r / M) * dt; r.hit = Math.max(0, r.hit - dt); r.flash = Math.max(0, (r.flash || 0) - dt);
      if (r.ride && !inRace) { this.touch(r, dx); this.invite(r, dx); }
      const gone = inRace ? false : dx < -48 || dx > 420; if (gone && r.ride) { const i = this.list.indexOf(r); if (Math.random() < 0.55) this.list.splice(i, 1); else { r.dare = !r.heavy && Math.random() < 0.5; this.drop(r, me.v > 6 ? true : Math.random() < 0.3); } }
    }
    this.sound();
  }

  /** encostou: quem bate atras perde velocidade, e o outro sai da frente */
  touch(r, dx) {
    const me = this.me, over = (me.len + r.len) / 2 - 0.15 - Math.abs(dx), side = Math.abs(me.y - r.y); if (over <= 0 || side > 0.58 || r.hit > 0) return;
    r.hit = 1.1; const closing = (me.v - r.sim.v) * Math.sign(dx || 1);
    if (Math.abs(dx) < (me.len + r.len) / 2 * 0.72) { this.events.push({ kind: 'lado', r, force: 0.4 }); me.nudge(r.y > me.y ? -1 : 1); return; }   // raspou de lado: volta para a faixa
    if (closing <= 0.3) return; const keep = dx > 0 ? clamp(r.sim.v / Math.max(1, me.v) * 0.94, 0.45, 0.97) : 1;
    this.events.push({ kind: 'bateu', r, keep, force: clamp(closing / 14, 0.25, 1) }); if (dx > 0) { r.sim.v += closing * 0.45; if (!this.move(r, r.lane + 1)) this.move(r, r.lane - 1); } else r.sim.v = Math.max(4, me.v - 2);
  }

  /* ---- racha ---- */
  invite(r, dx) {
    const me = this.me; if (this.race || !r.dare || me.v < 11 || Math.abs(dx) > 3.4 || this.quiet > this.t) return; r.dare = false; r.flash = 1.2;
    this.race = { r, state: 'chama', t: 2.1, from: 0, mine: 0, his: 0 }; this.say(`${r.name} quer racha`, `${r.base.car}, ${r.label}. ${RACE} metros`); this.audio.blip(520, 120); setTimeout(() => this.audio.blip(660, 160), 150);
  }
  runRace(dt, q) {
    const me = this.me, r = q.r; q.t -= dt;
    if (q.state === 'chama' && q.t <= 0) { q.state = 'conta'; q.t = 3; q.n = 4; }
    if (q.state === 'conta') { const n = Math.ceil(q.t); if (n !== q.n && n > 0) { q.n = n; this.audio.blip(440, 130); } if (me.v < 6) { this.end(null, 'Racha cancelado', 'Você parou'); return; } if (q.t <= 0) { q.state = 'valendo'; q.from = Math.max(me.x, r.x); q.t = 0; q.a = me.x; q.b = r.x; r.sim.gear = r.sim.fit(true); r.sim.v = me.v; this.audio.blip(880, 420); } }
    if (q.state === 'valendo') { q.mine = (me.x - q.a) / RACE; q.his = (r.x - q.b) / RACE; q.time = (q.time || 0) + dt; if (q.mine >= 1 || q.his >= 1) this.end(q.mine >= q.his, q.mine >= q.his ? 'Você venceu' : `${r.name} venceu`, `Diferença de ${Math.abs((q.mine - q.his) * RACE).toFixed(0)} metros, em ${q.time.toFixed(1).replace('.', ',')} s`); else if (me.v < 4 && q.time > 4) this.end(false, `${r.name} venceu`, 'Você desistiu'); }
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
  silence() { if (this.voice) { this.voice.close(); this.voice = null; } this.race = null; }
  relight(light) { this.light = light; for (const r of this.list) if (r.ride) r.ride.wear(r.look, r.tip, light); }
}
