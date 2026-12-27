/*
 * watch.js - o cronometro de arrancada.
 *
 * O relogio dispara quando o carro sai do lugar, como num aparelho de GPS ou
 * na fotocelula da pista. Cada marca (100 km/h, 402 m...) e achada entre duas
 * leituras da fisica, que chegam a cada centesimo de segundo: a conta fecha no
 * milesimo.
 *
 * No automatico quem dirige e o piloto (ver pilot() no engine-processor.js).
 * No manual, so se olha: parou, armou; andou, esta valendo.
 *
 * "Desconto de 1 pe": na pista o cronometro so comeca depois que a roda sai do
 * feixe de luz, uns 30 cm a frente. E o costume americano, e tira de 2 a 3
 * decimos do numero.
 */
import { dragPlan, topSpeed } from './plan.js';

const FOOT = 0.3048;

/** o que se mede: de uma velocidade a outra, ou ate uma distancia */
export const SPLITS = [
  { id: 'v60', name: '0–60', v: 60 }, { id: 'v100', name: '0–100', v: 100, main: 1 }, { id: 'v150', name: '0–150', v: 150 }, { id: 'v200', name: '0–200', v: 200, main: 1 }, { id: 'v250', name: '0–250', v: 250 }, { id: 'v300', name: '0–300', v: 300, main: 1 },
  { id: 'r80', name: '80–120', from: 80, v: 120 }, { id: 'r100', name: '100–200', from: 100, v: 200 },
  { id: 'd18', name: '18 m', d: 18.288, note: '60 pés' }, { id: 'd201', name: '201 m', d: 201.168 }, { id: 'd402', name: '402 m', d: 402.336, main: 1 }, { id: 'd1000', name: '1000 m', d: 1000 }
];
/** ate onde vai a passada automatica */
export const GOALS = [{ id: 'v100', name: '100 km/h', v: 100 }, { id: 'v200', name: '200 km/h', v: 200 }, { id: 'v300', name: '300 km/h', v: 300 }, { id: 'd201', name: '201 m', d: 201.168 }, { id: 'd402', name: '402 m', d: 402.336 }, { id: 'd1000', name: '1000 m', d: 1000 }, { id: 'max', name: 'Velocidade máxima' }];

export const CALLS = { parado: 'Escolha até onde medir e largue', livre: 'Pare o carro para armar', armado: 'Armado: engate e acelere', partida: 'Dando partida', freia: 'Parando o carro', linha: 'Na linha', luzes: 'Atenção', valendo: 'Valendo', fim: 'Resultado' };

/** instante, entre duas leituras, em que `key` passa de `val` */
function cross(pts, key, val, from = 0) {
  for (let i = Math.max(1, from); i < pts.length; i++) if (pts[i][key] >= val && pts[i - 1][key] < val) { const a = pts[i - 1], b = pts[i], f = (val - a[key]) / (b[key] - a[key]), at = (k) => a[k] + (b[k] - a[k]) * f; return { t: at('t'), v: at('v'), d: at('d'), i }; }
  return null;
}
/** hora em que o relogio dispara */
export function zero(run, foot) { const c = foot && cross(run.pts, 'd', FOOT); return c ? c.t : 0; }

/** todas as marcas da passada: { id: {t, v} } */
export function splitsOf(run, foot = false) {
  const out = {}; if (!run || run.pts.length < 2) return out;
  const c = run.marks; if (c && c.n === run.pts.length && c.foot === foot) return c.out;
  const t0 = zero(run, foot), off = foot ? FOOT : 0;
  for (const s of SPLITS) {
    const b = s.d ? cross(run.pts, 'd', s.d + off) : cross(run.pts, 'v', s.v); if (!b) continue;
    const a = s.from ? cross(run.pts, 'v', s.from) : null; if (s.from && !a) continue;
    out[s.id] = { t: b.t - (a ? a.t : t0), v: b.v, d: b.d, at: b.t };
  }
  run.marks = { n: run.pts.length, foot, out }; return out;
}

export class Watch {
  /** io: rig(obj|null), controls(obj), start(), done(run) */
  constructor(io) { this.io = io; this.mode = 'auto'; this.goal = 'v200'; this.lift = 0; this.runs = []; this.phase = 'parado'; this.run = null; this.count = 0; this.foot = false; this.lights = 0; }

  get busy() { return this.mode === 'auto' && !['parado', 'fim'].includes(this.phase); }
  get tied() { return this.busy || !!this.slow; }
  set(phase) { this.phase = phase; this.t0 = null; }

  setMode(m) { if (this.tied) this.abort(); this.mode = m; this.lights = 0; this.set(m === 'auto' ? (this.run ? 'fim' : 'parado') : 'livre'); }

  begin(p, info) {
    this.p = p; this.info = info; this.lift = 0; this.plan = dragPlan(p); this.top = topSpeed(p).kmh; this.asked = false; this.slow = false; this.lights = 0; this.note = ''; this.keep = this.run && this.run.done ? this.run : null; this.run = null;
    this.io.controls({ throttle: 0, gear: -1 }); this.io.rig({ kind: 'drag', end: 1 }); this.set('freia');
  }
  fresh(t) { return { ...this.info, n: this.count + 1, mode: this.mode, goal: this.mode === 'auto' ? this.goal : null, foot: this.foot, date: new Date(), pts: [], shifts: [], t0: t.time, d0: t.dist, gear: t.gear, max: 0 }; }

  abort(why = 'Passada cancelada') {
    if (!this.tied) return;
    const cut = this.busy; this.slow = false; this.lights = 0; this.io.rig(null); this.io.controls({ throttle: 0, brake: 0, gear: -1 });
    if (cut) { this.run = this.keep || null; this.set(this.run ? 'fim' : 'parado'); this.note = why; }
  }

  feed(t) {
    if (this.mode === 'auto' && !this.tied) { this.was = t; return; }
    if (this.t0 === null) this.t0 = t.time;
    const q = t.time - this.t0, io = this.io; this.live = t;
    if (this.mode === 'auto') {
      if (this.busy && ['linha', 'luzes', 'valendo'].includes(this.phase) && !t.running) { this.abort('O motor apagou'); return; }
      switch (this.phase) {
        case 'freia':
          if (!t.running) { if (!this.asked) { this.asked = true; io.start(); } if (q > 10) this.abort('O motor não pegou'); break; }
          if (t.speed < 0.2 && q > (this.asked ? 1.8 : 0.4)) { io.rig({ kind: 'drag', go: false, ...this.plan }); io.controls({ gear: 0 }); this.set('linha'); }
          break;
        case 'linha': if (q > 1.7) this.set('luzes'); this.lights = 0; break;
        case 'luzes':
          this.lights = Math.min(4, 1 + Math.floor(q / 0.5));
          if (this.lights === 4) { io.rig({ kind: 'drag', go: true, ...this.plan }); this.hot = this.fresh(t); this.set('valendo'); }
          break;
        case 'valendo': this.take(t); if (this.over(t, q)) this.finish(); break;
        case 'fim': if (t.speed < 0.6 || q > 40) { this.slow = false; io.rig(null); io.controls({ gear: -1 }); } break;
        default: break;
      }
    } else {
      switch (this.phase) {
        case 'livre': case 'fim': if (t.speed < 0.3 && t.running) { this.set('armado'); } else if (this.phase === 'livre' && !t.running) this.t0 = t.time; break;
        case 'armado':
          if (!t.running) { this.set('livre'); break; }
          if (t.speed > 0.05) { if (t.foot > 0.1) { this.hot = this.fresh(this.was || t); this.note = ''; this.set('valendo'); this.take(t); } else if (t.speed > 1.5) this.set('livre'); }
          break;
        case 'valendo':
          this.take(t); this.lift = t.foot < 0.05 && !t.shifting ? this.lift + (t.time - this.was.time) : 0;
          if ((t.brake > 0.12 && this.hot.max > 15) || this.lift > 0.7 || !t.running || t.dist - this.hot.d0 > 6000) { const r = this.hot; if (r.max > 25) this.finish(); else { this.run = this.runs.at(-1) || null; this.hot = null; this.set('livre'); } }
          break;
        default: this.set('livre');
      }
    }
    this.was = t;
  }

  take(t) {
    const r = this.hot, P = r.pts;
    if (!P.length) {
      if (t.speed < 0.05) return;   // luz verde, carro parado: o relogio ainda nao vale
      const w = this.was && this.was.speed < 0.05 ? this.was : t; r.t0 = w.time; r.d0 = w.dist; r.gear = Math.max(0, t.gear); P.push({ t: 0, v: 0, d: 0, rpm: w.rpm, gear: r.gear, g: 0, bar: w.boost }); this.run = r;
    }
    const a = P.at(-1), x = { t: t.time - r.t0, v: t.speed, d: t.dist - r.d0, rpm: t.rpm, gear: t.gear, bar: t.boost }; if (x.t <= a.t) return;
    const raw = (x.v - a.v) / 3.6 / (x.t - a.t) / 9.81; x.g = a.g + (raw - a.g) * Math.min(1, (x.t - a.t) * 14);
    if (t.gear !== r.gear && t.gear >= 0) { r.shifts.push({ t: x.t, v: x.v, rpm: a.rpm, from: r.gear, to: t.gear }); r.gear = t.gear; }
    r.max = Math.max(r.max, x.v); P.push(x);
  }

  over(t, q) {
    const g = GOALS.find((x) => x.id === this.goal), r = this.hot, P = r.pts; if (P.length < 5) return q > 6;
    const x = P.at(-1); if (g.v && x.v >= g.v) return true; if (g.d && x.d >= g.d + (this.foot ? FOOT : 0)) return true;
    // nao sobe mais: chegou na maxima antes do alvo
    if (t.shifting || x.t < 8) return x.t > 150; const old = P[Math.max(0, P.length - 280)]; return x.t > 150 || (x.v - old.v < 0.35 && x.gear === old.gear);
  }

  finish() {
    const r = this.hot, m = splitsOf(r, this.foot), g = GOALS.find((x) => x.id === r.goal); this.hot = null; this.run = r;
    r.done = true; r.missed = !!g && ((g.v && !m[g.id]) || false); r.top = this.top; this.count++; this.runs.push(r); if (this.runs.length > 6) this.runs.shift();
    if (this.mode === 'auto') { this.slow = true; this.lights = 0; this.io.rig({ kind: 'drag', end: 0.6 }); }
    this.lift = 0; this.set('fim'); this.io.done(r);
  }
}
