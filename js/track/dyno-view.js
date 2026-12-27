/*
 * dyno-view.js - o tablet do dinamometro: botoes, estado da tela e tabela.
 */
import { Device, table, $el } from './device.js';
import { Picker } from './picker.js';
import { Bench, STEPS, curveOf } from './bench.js';
import { dynoPlan, reader, speedAt } from './plan.js';
import { DYNO_SKINS } from './dyno-skins.js';
import { br, scale, clamp } from './kit.js';
import { dyno, peaks } from '../setup/parts.js';
import { stoich } from '../ui/senders.js';
import { fileName } from './record.js';

export class DynoView extends Device {
  constructor(env) {
    super({ id: 'dyno-slate', name: 'Dinamômetro', size: [1280, 800], film: 1, skins: DYNO_SKINS, env });
    this.smooth = 2; this.versus = 'last'; this.roller = 0;
    this.bench = new Bench({ rig: env.rig, controls: env.controls, start: env.start, done: (r) => { this.say.textContent = `Puxada ${r.n}: ${br(r.res.cv)} cavalos a ${br(r.res.cvRpm)} rpm, ${br(r.res.nm)} newton-metro a ${br(r.res.nmRpm)} rpm, ${br(r.res.w)} cavalos nas rodas.`; this.rest(r); this.lists(); this.sync(); } }); this.set(); this.sync();
  }

  build(bar) {
    const g = $el('div', 'group'); bar.append(g);
    this.btnGo = this.button('Iniciar puxada', () => (this.bench.busy ? this.stop() : this.go()), 'go'); this.pickOld = new Picker({ label: 'Comparar com', items: [{ id: 'last', name: 'Puxada anterior' }], value: 'last', act: (v) => { this.versus = v; this.sync(); } });
    const sm = new Picker({ label: 'Alisamento', items: ['leitura crua', 'leve', 'normal', 'suave', 'forte', 'máximo'].map((n, i) => ({ id: String(i), name: `${i}, ${n}`, short: String(i) })), value: '2', act: (v) => { this.smooth = Number(v); this.sync(); } }); g.append(this.btnGo, this.pickOld.root, sm.root);
  }

  /** motor ou pecas mudaram */
  set() {
    const e = this.env.engine(), p = e.profile; if (this.bench.busy) this.stop('O carro mudou'); this.p = p; this.plan = dynoPlan(p); this.spec = dyno(p); this.want = peaks(this.spec); const nm = reader(this.spec), L = p.engine.limiterRpm, from = this.plan.from; this.torque = (u) => nm(from + u * (L - from)) / this.want.nm;
  }

  async go() { if (!await this.env.claim(this)) return; const e = this.env.engine(); this.set(); this.bench.begin(e.profile, { id: e.id, car: e.car, spec: e.spec, parts: e.parts }); this.probe = null; this.roll(); this.sync(); }
  stop(why) { this.bench.abort(why); this.cut(); this.sync(); }
  get busy() { return this.bench.busy; }
  get tied() { return this.bench.tied; }
  feed(t, sens) { const was = this.bench.phase; this.bench.feed(t, sens); if (was !== this.bench.phase) { if (this.bench.phase === 'parado') this.cut(); this.sync(); } }

  shown() { const r = this.bench.run; return r && r.done ? r : null; }
  prior() { const all = this.bench.runs.filter((r) => r !== this.bench.run); if (this.versus === 'none') return null; return this.versus === 'last' ? all.at(-1) || null : all.find((r) => String(r.n) === this.versus) || null; }
  tag(r) { const e = this.env.engine(); return `puxada ${r.n}, ${r.car === e.car ? r.parts : r.car}, ${br(r.res.cv)} cv`; }
  lists() { const items = [{ id: 'last', name: 'Puxada anterior' }, { id: 'none', name: 'Nenhuma' }, ...this.bench.runs.map((r) => ({ id: String(r.n), name: `Puxada ${r.n}, ${br(r.res.cv)} cv`, note: `${r.car}, ${r.parts}` }))]; if (!items.some((x) => x.id === this.versus)) this.versus = 'last'; this.pickOld.set(items, this.versus); }

  state(now) {
    const B = this.bench, run = B.run, t = this.env.tele(), sens = this.env.sens(), done = !!(run && run.done), old = this.prior(), busy = B.busy, p = this.p, L = run ? run.limiter : p.engine.limiterRpm, plan = run ? run.plan : this.plan, cur = curveOf(run, this.smooth), last = cur.at(-1);
    const big = L > 3500, from = plan.from, xs = big ? 1000 : 500, x0 = Math.floor(from / xs) * xs, x1 = Math.ceil((L + 40) / xs * 2) * xs / 2, res = done ? run.res : null, want = run ? run.want : this.want, sc = scale(Math.max(want.cv, want.nm, ...(old ? [old.res.cv, old.res.nm] : [])) * 1.08, 8);
    const st = stoich(p.engine.fuel, this.env.engine().setup), afr = run ? run.diesel ? [14, 35, 7] : st < 12 ? [6, 10, 2] : [10, 16, 2] : p.engine.fuel === 'diesel' ? [14, 35, 7] : st < 12 ? [6, 10, 2] : [10, 16, 2], turbo = run ? run.turbo : p.turbo.enabled, bs = scale(Math.max(0.5, p.turbo.maxBoost || 0.5, ...cur.map((q) => q.bar), ...(old ? curveOf(old, this.smooth).map((q) => q.bar) : [])) * 1.02, 2);
    const w = Math.max(0, t.torque) * t.rpm * Math.PI / 30 / 735.5, on = busy && B.phase !== 'solta' && t.gear >= 0, dt = Math.min(0.05, Math.max(0, now - (this.at || now))); this.at = now; this.roller = (this.roller + (B.tied ? t.speed : 0) / 3.6 * dt / 1.6) % 1;
    const live = { running: t.running, rpm: t.rpm, kmh: B.tied || busy ? t.speed : 0, cv: B.phase === 'puxada' && last ? last.cv : on ? w : 0, nm: B.phase === 'puxada' && last ? last.nm : on ? Math.max(0, t.torque) : 0, w: B.phase === 'puxada' && last ? last.w : 0, bar: Math.max(0, t.boost), afr: sens.afr, egt: sens.egt, oil: sens.oilT, gear: t.gear, foot: t.foot === undefined ? t.throttle : t.foot };
    const k = done ? 1 : B.phase === 'puxada' ? clamp((t.rpm - from) / (L - from), 0, 1) : 0, same = B.runs.filter((r) => r.id === (run ? run.id : this.env.engine().id) && r !== run), info = run || this.env.engine();
    return { now, phase: B.phase, done, msg: B.note && !busy && !done ? B.note : STEPS[B.phase], car: info.car, spec: info.spec, parts: info.parts, n: run ? run.n : B.count + 1, clock: new Date().toLocaleTimeString('pt-BR'), date: run ? run.date.toLocaleDateString('pt-BR') + ' ' + run.date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
      L, from, x0, x1, xs, y1: sc.max, ys: sc.step, afr, bar: [bs.max, bs.step], turbo, vmax: speedAt(p, plan.gear, L) * 1.06, cur, old: old ? curveOf(old, this.smooth) : null, oldName: old ? this.tag(old) : '', oldShort: old ? `puxada ${old.n}, ${br(old.res.cv)} cv` : '', res, prev: old ? old.res : null, best: [...same, ...(done ? [run] : [])].reduce((a, r) => (!a || r.res.cv > a.cv ? r.res : a), null), live, k, amb: run ? run.amb : B.day ? { ...B.day, k: 1013 / B.day.p * Math.sqrt((273 + B.day.t) / 293) } : { t: 24, p: 1013, h: 55, k: 1.007 },
      smooth: this.smooth, shape: this.torque, roll: this.roller, warn: B.phase === 'puxada' && k > 0.82 && k < 0.94, probe: this.probe !== null && cur.length && !busy ? this.near(cur, x0, x1) : null };
  }
  near(c, x0, x1) { const r = x0 + this.probe * (x1 - x0); return c.reduce((a, b) => (Math.abs(b.rpm - r) < Math.abs(a.rpm - r) ? b : a)); }

  sync() { super.sync(); const b = this.bench, r = this.shown(); this.btnGo.textContent = b.busy ? 'Cancelar' : b.runs.length ? 'Nova puxada' : 'Iniciar puxada'; this.btnGo.classList.toggle('stop', b.busy); this.hint.textContent = b.busy ? 'medindo' : r ? `${br(r.res.cv)} cv` : ''; this.canvas.setAttribute('aria-label', r ? `Curva de potência e torque da puxada ${r.n}. Pico de ${br(r.res.cv)} cv a ${br(r.res.cvRpm)} rpm e ${br(r.res.nm)} Nm a ${br(r.res.nmRpm)} rpm.` : `Tela do dinamômetro. ${STEPS[b.phase]}.`); }
  file() { const r = this.shown(); return fileName('dinamometro', r.car, `${Math.round(r.res.cv)}cv`, `puxada ${r.n}`); }

  fill(box) {
    const r = this.shown(), c = curveOf(r, this.smooth), old = this.prior(), o = old && curveOf(old, this.smooth), st = r.limiter > 3500 ? 500 : 100, rows = [['Giro', 'Potência', 'Torque', 'Nas rodas', 'Rolos', 'Ar/comb.', ...(r.turbo ? ['Pressão'] : []), ...(o ? ['Contra a outra'] : [])]], at = (a, x) => a.reduce((p, q) => (Math.abs(q.rpm - x) < Math.abs(p.rpm - x) ? q : p));
    for (let x = Math.ceil(c[0].rpm / st) * st; x <= c.at(-1).rpm + st * 0.2; x += st) { const p = at(c, x), q = o && at(o, x); rows.push([`${br(x)} rpm`, `${br(p.cv, 1)} cv`, `${br(p.nm, 1)} Nm`, `${br(p.w, 1)} cv`, `${br(p.kmh)} km/h`, br(p.afr, 1), ...(r.turbo ? [`${br(p.bar, 2)} bar`] : []), ...(o ? [Math.abs(q.rpm - x) < st * 0.4 ? `${p.cv - q.cv < 0 ? '−' : '+'}${br(Math.abs(p.cv - q.cv), 1)} cv` : '–'] : [])]); }
    table(box, `${r.car}, puxada ${r.n}. Pico de ${br(r.res.cv, 1)} cv a ${br(r.res.cvRpm)} rpm e ${br(r.res.nm, 1)} Nm (${br(r.res.nm / 9.80665, 1)} kgfm) a ${br(r.res.nmRpm)} rpm. Mais de 90% do torque de ${br(r.res.band[0])} a ${br(r.res.band[1])} rpm. Máxima calculada na pista: ${br(r.res.top)} km/h.`, rows);
  }
}
