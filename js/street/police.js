/*
 * police.js - a patrulha e a perseguicao.
 *
 * Viaturas rodam no meio do transito. Se uma ve o racha passar, acende tudo e
 * chama reforco: do comeco ao fim sao pelo menos tres. Cada uma tem um papel,
 * que troca conforme a posicao: uma passa na frente e freia, uma anda do lado e
 * fecha a faixa, uma empurra por tras. Quem correu com o jogador tambem e
 * cacado, e pode ser preso antes dele.
 *   preso:     parado, ou quase, com viatura em volta
 *   despistou: todas a mais de LOST metros por uns segundos
 */
import { tuneTo } from './style.js';
import { STOCK } from './data.js';
import { Sim, pace, skillFor } from './traffic.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + (b - a) * Math.random();
export const CARS = ['mustang-v8-turbo', 'corvette-v8-cam', 'u2-g35', 'mw-mustang-sc'], LOST = 95;
/* a farda de cada lugar: as faixas `viatura`, `panda` e `patrulha` estao em kits.js */
const FORCE = { deserto: { paint: '#17181d', stripe: 'viatura:POLICE', stripeColor: '#f2f4f8' }, toquio: { paint: '#f2f4f8', stripe: 'panda:POLICE', stripeColor: '#17181d' }, rio: { paint: '#f2f4f8', stripe: 'patrulha:POLÍCIA', stripeColor: '#1d4fa8' } };
const uniform = (place) => ({ ...STOCK, rim: null, finish: 'solida', caliper: '#3a3c44', ...(FORCE[place] || FORCE.deserto) });

export class Police {
  constructor(T) { this.T = T; this.chase = null; this.place = 'deserto'; this.next = rnd(16, 34); this.rides = {}; this.fits = new Map(); this.coming = 0; this.last = ''; this.tally = { fugas: 0, prisoes: 0 }; try { this.tally = JSON.parse(localStorage.getItem('rua-policia')) || this.tally; } catch (_) { /* sem armazenamento */ } }
  /** quanto uma batida de viatura custa: num carro fraco, que demora a retomar, menos */
  get bite() { return this.chase ? 0.45 + 0.55 * this.chase.grip : 1; }
  get units() { return this.T.list.filter((r) => r.cop); }
  get hunters() { return this.T.list.filter((r) => r.cop && r.cop.on && !r.cop.done); }
  keep() { try { localStorage.setItem('rua-policia', JSON.stringify(this.tally)); } catch (_) { /* sem armazenamento */ } }

  /** outro lugar, outra farda. Os desenhos ficam prontos antes, para nao travar no meio da fuga */
  at(place) { this.place = place; this.reset(); }
  reset() { this.rides = {}; this.chase = null; this.T.list = this.T.list.filter((r) => !r.cop); }
  async prep() { for (const id of CARS) { this.fit(this.T.engines.find((p) => p.id === id)); const ride = await this.ride(id); while (ride.warm && ride.warm()) await new Promise((ok) => setTimeout(ok, 40)); } }
  ride(id) { const T = this.T; return (this.rides[id] = this.rides[id] || T.build(T.engines.find((p) => p.id === id), uniform(this.place), null)); }

  /** um motor que acompanhe o carro que o jogador tem agora */
  fit(base) {
    const mine = this.T.me.profile(); let f = this.fits.get(base.id); if (f && f.of === mine) return f; const goal = pace(mine) - 0.45; let p = base, off = 1e9; for (const level of [0, 0.35, 0.65, 1]) { const t = tuneTo(base, level).profile, d = Math.abs(pace(t) - goal); if (d < off) { off = d; p = t; } }
    f = { of: mine, p, skill: skillFor(p, goal, 0.85, 1.8) }; this.fits.set(base.id, f); return f;
  }
  async send(dx, v, on) {
    const T = this.T, me = T.me, free = CARS.filter((c) => c !== this.last && !this.units.some((u) => u.base.id === c)), id = (free.length ? free : CARS)[Math.random() * (free.length || CARS.length) | 0], base = T.engines.find((p) => p.id === id), { p, skill } = this.fit(base); this.last = id; this.coming++;
    const r = { id: Math.random(), base, p, label: 'viatura', name: 'Polícia', heavy: false, tier: null, skill, sim: new Sim(p, skill), k: 0.5, s: Math.random() * 99, dare: false, lane: Math.random() * 4 | 0, turn: 0, a: 0, angle: 0, think: rnd(4, 10), hit: 0, len: 4.7, kind: true, rest: 0, cop: { on, role: 'apoio', swipe: rnd(2, 5), ram: rnd(2, 5), lag: 0, press: 0, prey: null } };
    try { const ride = await this.ride(id); r.len = ride.kit.car.len / 48; r.ride = ride; } catch (e) { console.warn('[policia] viatura nao carregou:', e.message); this.rides[id] = null; return; } finally { this.coming--; }
    r.x = me.x + dx; for (let n = 0; n < 12 && T.list.some((o) => Math.abs(o.x - r.x) < 10 && Math.round(o.y) === r.lane); n++) { r.lane = Math.random() * 4 | 0; r.x += dx > 0 ? 7 : -7; } r.y = r.py = r.lane; r.sim.v = v; r.sim.gear = r.sim.fit(false); if (on && !this.chase) return; T.list.push(r);
  }

  /* ---------------- a cada quadro ---------------- */
  step(dt) {
    const T = this.T, me = T.me, C = this.chase, units = this.units;
    if (!C) {
      if (me.v > 8) this.next -= dt; if (this.next <= 0 && !units.length && !this.coming) { this.next = rnd(40, 85); this.send(rnd(150, 300), rnd(16, 20), false); }
      const q = T.race; if (!q || q.state !== 'valendo') return; if (!q.scout) { q.scout = true; if (Math.random() < 0.5 && !units.length) this.send(rnd(240, 620), 18, false); }
      for (const u of units) if (!u.cop.done && ((me.v > 25 && Math.abs(me.x - u.x) < 38) || (q.r.sim.v > 25 && Math.abs(q.r.x - u.x) < 38))) { this.begin(u, q.r); return; } return;
    }
    C.t += dt; C.wait -= dt; const mine = this.hunters.filter((u) => !u.cop.prey);
    for (const u of units) if (!u.cop.on && !u.cop.done && Math.abs(u.x - me.x) < 55) { u.cop.on = true; T.say('Mais uma viatura', '', 1.6); }   // passou por outra: ela entra
    /* tres no minimo. Quem ficou para tras de vez da lugar a reforco, que quase sempre vem pela frente */
    for (const u of mine) { const d = u.x - me.x; if (d < -230 && C.reserve > 0) { C.reserve--; T.list.splice(T.list.indexOf(u), 1); } else if (d > 24 && me.v < 9 && u.sim.v < 12) T.list.splice(T.list.indexOf(u), 1); }   // passou direto e o jogador parou: quem vem atras assume
    if (this.hunters.filter((u) => !u.cop.prey).length + this.coming < C.min) this.reinforce(me.v > 14 && Math.random() < 0.62);
    const near = Math.min(...mine.map((u) => Math.abs(u.x - me.x)), 999); if (near > 70 && C.reserve > 0 && C.wait <= 0 && !this.coming) { C.reserve--; this.reinforce(true); }
    /* papeis: o mais adiantado fecha, o seguinte vai do lado, o ultimo empurra */
    if ((C.cast -= dt) <= 0) { C.cast = 1.3; const line = mine.filter((u) => Math.abs(u.x - me.x) < 60).sort((a, b) => b.x - a.x); mine.forEach((u) => { u.cop.role = 'apoio'; }); line.forEach((u, i) => { u.cop.role = i === 0 && line.length > 1 && T.t > (u.cop.rest || 0) ? 'frente' : i === line.length - 1 ? 'cola' : i === 1 ? 'lado' : 'apoio'; }); }
    /* a conta de cada lado */
    const close = mine.filter((u) => Math.abs(u.x - me.x) < 11).length, ahead = mine.some((u) => u.x > me.x && u.x - me.x < 11 && Math.abs(u.y - me.y) < 0.7);
    C.bust = clamp(C.bust + (me.v < 4.5 && close ? dt / 2.4 : me.v < 5 + 8 * C.grip && close > 1 && ahead ? dt / 5 : -dt / 3), 0, 1); C.lose = clamp(C.lose + (near > LOST ? dt / 8 : -dt / 3), 0, 1); C.near = near;
    this.hunt(dt, C); if (C.bust >= 1) this.finish(false); else if (C.lose >= 1) this.finish(true);
  }
  reinforce(front) { const v = this.T.me.v; this.chase.wait = 5; if (front) this.send(rnd(110, 190), Math.max(12, v * (v > 75 ? rnd(0.70, 0.88) : rnd(0.55, 0.75))), true); else this.send(-rnd(50, 75), v + 7, true); }
  begin(u, runner) {
    const T = this.T, me = T.me; this.chase = { t: 0, bust: 0, lose: 0, reserve: 3 + (Math.random() * 3 | 0), wait: 6, cast: 0, near: 0, legs: 0, grip: 0, runner: runner && Math.abs(runner.x - me.x) < 200 ? { r: runner, t: 0, need: Math.random() < 0.4 ? 1e9 : rnd(6, 15) } : null }; for (const c of this.units) c.cop.on = true; T.call = null;
    const C0 = this.chase; const mine = pace(me.profile()); C0.grip = clamp((31 - mine) / 13, 0.60, 1.3); C0.legs = rnd(22, 38) + 18 * C0.grip; C0.min = mine < 15 ? 4 : 3;   // carro forte aguenta mais aperto, e por mais tempo
    T.say('Polícia!', 'Despiste as viaturas', 3); T.events.push({ kind: 'sirene', r: u }); this.reinforce(false); this.reinforce(true); if (this.chase.runner) this.send(-rnd(40, 60), me.v + 6, true).then(() => { const C = this.chase, h = this.hunters; if (C && C.runner && h.length > 3) h.sort((a, b) => Math.abs(a.x - C.runner.r.x) - Math.abs(b.x - C.runner.r.x))[0].cop.prey = C.runner.r; });
  }
  /** o outro corredor: alguem cola nele, e se colar por tempo bastante ele encosta */
  hunt(dt, C) {
    const k = C.runner, T = this.T; if (!k) return; const r = k.r, u = this.hunters.find((h) => h.cop.prey === r); if (!T.list.includes(r) || Math.abs(r.x - T.me.x) > 340) { C.runner = null; if (u) u.cop.prey = null; return; } if (!u) return;
    k.t = Math.max(0, k.t + (Math.abs(u.x - r.x) < 10 ? dt : -dt * 0.3)); if (k.t < k.need) return; C.runner = null; r.busted = true; r.dare = false; u.cop.done = 'escolta'; u.cop.stop = r; const racing = T.race && T.race.r === r; if (racing) T.end(true, 'Você venceu', `${r.name} foi preso`); else T.say(`${r.name} foi preso`, '', 2.6); this.reinforce(Math.random() < 0.5);
  }
  finish(free) {
    const T = this.T, C = this.chase, s = C.t; this.chase = null; this.next = rnd(45, 80); T.quiet = T.t + 12; this.tally[free ? 'fugas' : 'prisoes']++; this.keep(); for (const u of this.units) { u.cop.on = false; u.cop.done = u.cop.done || (free ? 'perdeu' : 'prendeu'); u.cop.prey = null; } if (T.race) T.end(free ? null : false, free ? 'Racha encerrado' : 'Você foi preso', ''); const n = this.tally[free ? 'fugas' : 'prisoes'];
    T.say(free ? 'Despistou!' : 'Preso!', free ? `${s.toFixed(0)} s de perseguição. Fuga número ${n}` : `Prisão número ${n}`, 4.5); T.events.push({ kind: free ? 'fugiu' : 'preso' });
  }

  /* ---------------- ao volante ---------------- */
  control(r, dt, seen) {
    const T = this.T, me = T.me, c = r.cop, C = this.chase, z = c.prey ? { x: c.prey.x, v: c.prey.sim.v, y: c.prey.y, lane: c.prey.lane, len: c.prey.len } : me, dx = z.x - r.x, far = Math.abs(dx) > 26, body = (r.len + z.len) / 2, tired = clamp((C.t - C.legs) / 48, 0, 1), role = c.prey ? 'cola' : c.role; r.rest = Math.max(0, r.rest - dt); c.swipe -= dt; c.ram -= dt;
    /* a velocidade do outro chega com atraso: quem freia de repente ve a viatura passar direto */
    c.zv = c.zv === undefined ? z.v : c.zv + (z.v - c.zv) * Math.min(1, dt / 0.75); const zv = far ? z.v : c.zv, inFront = role === 'apoio' && dx < 0 && dx > -14 && Math.abs(r.y - z.y) < 0.9;
    const off = { frente: body + 5, lado: 0.3 + 4.5 * Math.sin(C.t * 1.05 + r.s), cola: -body - 1.5 - 3 * (1 - C.grip), apoio: -16 }[role], e = z.x + off - r.x, placed = role === 'frente' && Math.abs(e) < 6 && Math.abs(r.y - z.y) < 0.7; c.press = placed ? c.press + dt : Math.max(0, c.press - dt * 2); if (c.press > 2.2 + 3.5 * C.grip) { c.press = 0; c.rest = T.t + 9 - 5 * C.grip; c.role = 'apoio'; }   // segura a frente por um tempo, e abre
    let want = zv + clamp(e * 0.6, -13, (15 + (e > 60 ? 12 : 0)) * (1 - tired) - 5.5 * tired); if (placed) want = zv - Math.min(6 + 0.09 * zv, 2 + c.press * (1.5 + 0.02 * zv)) * C.grip * (1 - 0.6 * tired); if (inFront) want = zv + 4; if (role === 'cola' && c.ram < 0 && !far) { want = zv + 5; if (c.ram < -1.6) c.ram = rnd(3.2, 6.5) * (1.9 - C.grip); }
    /* faixa: de longe costura, de perto cumpre o papel. Ninguem reage na hora: e nesse atraso que se escapa */
    c.lag -= dt; if (c.saw !== z.lane && c.lag <= 0) { c.saw = z.lane; c.lag = rnd(0.35, 0.75); } const at = c.saw ?? z.lane;
    if (far) T.weave(r, seen, Math.sign(at - r.lane) * 0.8); else if (!r.going && r.rest <= 0 && Math.abs(r.lane - r.y) < 0.3) {
      let goal = at; if (role === 'frente' && dx > -body - 0.6) goal = r.lane === at ? (at > 0 && T.slip(r, at - 1, seen) ? at - 1 : at + 1) : r.lane; if (role === 'lado') { c.side = c.side || (Math.random() < 0.5 ? -1 : 1); if (at + c.side < 0 || at + c.side > 3) c.side = -c.side; goal = c.swipe < 0 && Math.abs(dx) < 3.4 ? at : at + c.side; if (c.swipe < -0.9) c.swipe = rnd(3.5, 7) * (1.9 - C.grip); } if (role === 'apoio') { const d = r.id > 0.5 ? 1 : -1; goal = at + d < 0 || at + d > 3 ? at - d : at + d; }
      const to = r.lane + Math.sign(goal - r.lane), hit = role === 'lado' && goal === at && c.swipe < 0; if (to !== r.lane && T.slip(r, to, hit || role === 'cola' ? seen.filter((o) => !o.me || (role === 'cola' && Math.abs(dx) < body)) : seen)) { r.from = r.lane; r.lane = to; r.rest = hit ? 0.5 : 0.3; }
    }
    if (r.going) { r.going.t -= dt; if (!T.slip(r, r.going.to, seen)) r.going = null; else if (r.going.t <= 0) { r.from = r.lane; r.lane = r.going.to; r.going = null; r.rest = 0.3; } }
    const lead = T.lead(r, seen); if (lead) lead.rush = lead.me ? (role === 'cola' && c.ram < 0 ? -3 : 0.5) : 1.2; r.sim.hunt(dt, Math.max(0, want), lead);
    if (e > 9 && r.sim.v < want && !(lead && lead.gap < 12 + r.sim.v * 0.4)) r.sim.v += Math.min(want - r.sim.v, (4 + 7 * C.grip) * (1 - tired) * dt);   // ficou: motor de viatura. Vai acabando com o cansaco, e e ai que se escapa
  }

  /** viaturas fora da tela: de que lado, em que faixa e a que distancia */
  radar(seeL, seeR) { const me = this.T.me, out = []; for (const u of this.units) { if (u.cop.done) continue; const dx = u.x - me.x; if ((dx < seeR && dx > -seeL) || dx > 260 || dx < -240) continue; out.push({ r: u, ahead: dx > 0, dist: Math.abs(dx), hot: u.cop.on }); } return out.sort((a, b) => a.dist - b.dist); }
  /** as duas sirenes mais perto, para o som */
  sirens() { const me = this.T.me; return this.units.filter((u) => u.cop.on || u.cop.done === 'escolta').map((u) => ({ id: u.id, dist: Math.abs(u.x - me.x), close: (me.v - u.sim.v) * Math.sign(u.x - me.x) })).sort((a, b) => a.dist - b.dist).slice(0, 2); }
}
