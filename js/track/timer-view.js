/*
 * timer-view.js - o tablet do cronometro: botoes, estado da tela e tabela.
 */
import { Device, table, $el } from './device.js';
import { Picker } from './picker.js';
import { Watch, SPLITS, GOALS, CALLS, splitsOf, zero } from './watch.js';
import { topSpeed } from './plan.js';
import { TIMER_SKINS, clockText } from './timer-skins.js';
import { br, scale } from './kit.js';
import { fileName } from './record.js';

export class TimerView extends Device {
  constructor(env) {
    super({ id: 'timer-slate', name: 'Cronômetro', size: [960, 640], film: 1.5, skins: TIMER_SKINS, env }); this.road = 0; this.hit = {};
    this.watch = new Watch({ rig: env.rig, controls: env.controls, start: env.start, done: (r) => { const m = splitsOf(r, this.watch.foot), k = ['v60', 'v100', 'v200', 'd402'].filter((x) => m[x]).map((x) => `${SPLITS.find((s) => s.id === x).name}: ${br(m[x].t, 2)} segundos`); this.say.textContent = `Passada ${r.n}. ${k.join('. ')}.`; this.rest(r); this.sync(); } }); this.set(); this.sync();
  }

  build(bar) {
    const g = $el('div', 'group'), t = $el('div', 'toggle'); bar.append(g); t.setAttribute('role', 'group'); t.setAttribute('aria-label', 'Quem dirige');
    this.modes = [['auto', 'Automático'], ['manual', 'Manual']].map(([k, n]) => { const b = this.button(n, () => this.setMode(k)); b.dataset.mode = k; t.append(b); return b; });
    this.btnGo = this.button('Largar', () => (this.watch.busy ? this.stop() : this.go()), 'go'); this.pickGoal = new Picker({ label: 'Até', items: GOALS, value: 'v200', act: (v) => { this.watch.goal = v; } });
    const f = $el('label', 'slate-check'), i = $el('input'); i.type = 'checkbox'; f.append(i, $el('span', '', 'Desconto de 1 pé')); f.title = 'Como na pista: o relógio só começa depois dos primeiros 30 cm'; i.addEventListener('change', () => { this.watch.foot = i.checked; this.sync(); }); g.append(t, this.btnGo, this.pickGoal.root, f);
  }

  setMode(m) { if (m === this.watch.mode) return; this.cut(); this.watch.setMode(m); this.watch.info = this.info(); this.env.watch(this.open && m === 'manual'); this.sync(); }
  info() { const e = this.env.engine(); return { id: e.id, car: e.car, spec: e.spec, parts: e.parts }; }
  set() { const e = this.env.engine(), w = this.watch; if (w.tied) this.stop('O carro mudou'); this.p = e.profile; this.top = topSpeed(e.profile).kmh; w.info = this.info(); if (w.mode === 'manual') { this.cut(); w.hot = null; w.set('livre'); } }
  async go() { if (!await this.env.claim(this)) return; const e = this.env.engine(); this.set(); this.watch.begin(e.profile, this.info()); this.probe = null; this.roll(); this.sync(); }
  stop(why) { this.watch.abort(why); this.cut(); this.sync(); }
  get busy() { return this.watch.busy; }
  get tied() { return this.watch.tied; }
  toggle(want) { super.toggle(want); if (this.watch) this.env.watch(this.open && this.watch.mode === 'manual'); }

  feed(t) {
    const w = this.watch, was = w.phase; if (w.mode === 'manual' && !this.open) return; w.feed(t);
    // na mao, o filme comeca com o pe: quem mede e o relogio, quem chama a camera e o acelerador
    if (w.mode === 'manual') {
      if ((w.phase === 'armado' || (w.phase === 'valendo' && was !== 'valendo')) && t.foot > 0.1 && (!this.rec || this.reel)) { if (this.rec) this.wrap(); this.roll(); this.still = t.time; }
      if (t.foot > 0.1) this.still = t.time;
      if (this.rec && !this.reel && (w.phase === 'livre' || (w.phase === 'armado' && t.time - this.still > 1))) this.cut();   // desistiu de largar
    }
    if (was !== w.phase) { if (w.phase === 'parado') this.cut(); if (w.phase === 'valendo') this.hit = {}; this.sync(); }
  }

  live() { const w = this.watch; return w.hot && w.hot.pts.length ? w.hot : w.phase === 'valendo' || w.busy ? null : w.run; }
  shown() { const r = this.watch.run; return r && r.done && !this.watch.hot ? r : null; }

  state(now) {
    const w = this.watch, run = this.live(), t = this.env.tele(), sens = this.env.sens(), done = !!(run && run.done), marks = run ? splitsOf(run, w.foot) : {}, others = w.runs.filter((r) => r !== run), info = run || this.env.engine(), prev = others.filter((r) => r.id === info.id).at(-1) || null, G = GOALS.find((g) => g.id === w.goal), top = this.top, P = run ? run.pts : [], vmax = run ? run.max : 0;
    if (run && !done) for (const k of Object.keys(marks)) if (!this.hit[k]) { this.hit[k] = now; this.fresh = k; }
    const rows = SPLITS.filter((s) => (s.v ? s.v <= top * 0.992 || marks[s.id] : true)), goal = done && run.goal && marks[run.goal] ? run.goal : null;
    // no resultado manda o alvo; na mao, a maior marca que saiu
    const lead = goal || (done ? ['v300', 'v200', 'v100', 'v60', 'd402', 'd201'].find((k) => marks[k]) : null), z = run ? zero(run, w.foot) : 0, ahead = run && !done && this.env.age ? this.env.age() : 0, clock = run ? Math.max(0, (P.length ? P.at(-1).t : 0) - z + ahead) : 0;
    const x1 = scale(Math.max(5, (P.length ? P.at(-1).t : 0) * 1.04, prev && prev.pts.at(-1) ? prev.pts.at(-1).t : 0), 6), y1 = scale(Math.max(done ? vmax * 1.04 : Math.min(top, G.v || (w.goal === 'max' ? top : 200)) * 1.05, vmax * 1.04, 40), 5), dt = Math.min(0.05, Math.max(0, now - (this.at || now))); this.at = now; this.road = (this.road + t.speed / 3.6 * dt / 14) % 1;
    const vG = w.mode === 'auto' ? G.v || top : top, st = vG >= 295 && top >= 295 ? [0, 100, 200, 300] : top >= 200 && vG >= 195 ? [0, 60, 100, 200] : top >= 100 ? [0, 30, 60, 100] : [0, 20, 40, 60], msg = w.note && !w.busy ? w.note : w.phase === 'valendo' && run ? (this.fresh && now - this.hit[this.fresh] < 1.6 ? `${SPLITS.find((s) => s.id === this.fresh).name} em ${br(marks[this.fresh].t, 2)} s` : 'Valendo') : w.phase === 'valendo' ? 'Verde!' : done && run.missed && w.mode === 'auto' ? `Parou em ${br(vmax)} km/h: não chega no alvo` : done && w.phase === 'fim' ? `Máxima de ${br(vmax)} km/h` : w.phase === 'parado' ? (w.mode === 'auto' ? CALLS.parado : CALLS.livre) : w.mode === 'manual' && w.phase === 'livre' && !t.running ? 'Ligue o motor' : CALLS[w.phase];
    const best = {}; for (const r of w.runs) if (r.id === info.id) { const m = splitsOf(r, w.foot); for (const k of Object.keys(m)) if (!best[k] || m[k].t < best[k].t) best[k] = m[k]; }
    return { now, phase: w.phase, mode: w.mode, goalName: w.mode === 'auto' ? `até ${G.name}` : 'você dirige', msg, done, run, car: info.car, spec: info.spec, parts: info.parts, n: run ? run.n : w.count + 1, clock: new Date().toLocaleTimeString('pt-BR'), dateShort: (run ? run.date : new Date()).toLocaleDateString('pt-BR'), time: clockText(lead ? marks[lead].t : clock), head: lead ? `${SPLITS.find((s) => s.id === lead).name}${SPLITS.find((s) => s.id === lead).v ? ' km/h' : ''}` : w.phase === 'valendo' ? 'Tempo' : 'Pronto',
      pts: P, old: prev && prev.pts, marks, oldMarks: prev && splitsOf(prev, w.foot), best, rows, x1: x1.max, xs: x1.step, y1: y1.max, ys: y1.step, L: this.p.engine.limiterRpm, stages: [0, 1, 2].map((i) => [st[i], st[i + 1]]), vmax, last: !done ? this.fresh : null, lastAge: this.fresh ? now - this.hit[this.fresh] : 9, lights: w.lights, green: w.phase === 'valendo' && w.mode === 'auto' && (!run || P.at(-1).t < 1.2), shift: t.rpm > this.p.engine.limiterRpm * 0.95,
      live: { running: t.running, rpm: t.rpm, kmh: t.speed, gear: t.gear, foot: t.foot || 0, g: Math.abs(sens.g) < 0.01 ? 0 : sens.g, bar: t.boost }, roll: this.road, flash: '', probe: this.probe !== null && done ? this.probe * x1.max : null };
  }

  sync() {
    super.sync(); const w = this.watch, r = this.shown(), auto = w.mode === 'auto'; this.modes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === w.mode)); this.btnGo.hidden = !auto; this.pickGoal.hidden = !auto; this.btnGo.textContent = w.busy ? 'Cancelar' : 'Largar'; this.btnGo.classList.toggle('stop', w.busy); const m = r && splitsOf(r, w.foot); this.hint.textContent = w.busy ? 'na pista' : m && m.v100 ? `0–100 em ${br(m.v100.t, 2)} s` : ''; this.canvas.setAttribute('aria-label', r ? `Cronômetro, passada ${r.n}. ${this.say.textContent}` : `Tela do cronômetro. ${CALLS[w.phase]}.`);
  }
  file() { const r = this.shown(), m = splitsOf(r, this.watch.foot); return fileName('tempos', r.car, m.v100 ? `0 a 100 em ${br(m.v100.t, 2)}s` : '', `passada ${r.n}`); }

  fill(box) {
    const r = this.shown(), w = this.watch, m = splitsOf(r, w.foot), other = w.runs.filter((x) => x !== r && x.id === r.id).at(-1), o = other && splitsOf(other, w.foot), rows = [['Marca', 'Tempo', 'Velocidade', 'Distância', ...(o ? ['Anterior'] : [])]];
    for (const s of SPLITS) if (m[s.id]) rows.push([s.name + (s.d ? '' : ' km/h') + (s.note ? ` (${s.note})` : ''), `${br(m[s.id].t, 3)} s`, `${br(m[s.id].v, 1)} km/h`, `${br(m[s.id].d, 1)} m`, ...(o ? [o[s.id] ? `${br(o[s.id].t, 3)} s` : '–'] : [])]);
    for (const h of r.shifts) rows.push([`Troca ${h.from + 1}ª para ${h.to + 1}ª`, `${br(h.t, 3)} s`, `${br(h.v, 1)} km/h`, `${br(h.rpm)} rpm`, ...(o ? [''] : [])]);
    table(box, `${r.car}, passada ${r.n}${w.foot ? ', com desconto de 1 pé' : ''}. Máxima de ${br(r.max, 1)} km/h.`, rows);
  }
}
