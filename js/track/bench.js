/*
 * bench.js - o dinamometro de rolo.
 *
 * A medida e feita, nao copiada da ficha: o carro e amarrado, o operador sobe
 * as marchas, pisa fundo na marcha mais perto de 1 para 1, e os rolos seguram
 * o giro num ritmo constante ate o corte. O que se anota e o torque que saiu
 * da fisica naquele instante, com o atraso do turbo e tudo.
 *
 *   potencia no motor = torque x giro
 *   nas rodas         = o mesmo, menos a transmissao e o pneu nos rolos
 *
 * Como em qualquer celula de carga, a leitura treme um pouco, e duas puxadas
 * nunca dao o mesmo numero: aqui a diferenca fica em meio por cento.
 */
import { dynoPlan, topSpeed } from './plan.js';
import { dyno, peaks } from '../setup/parts.js';

const RPM = Math.PI / 30, CV = 735.5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BINS = 170;

export const STEPS = { parado: 'Pronto para medir', prende: 'Prendendo o carro nos rolos', partida: 'Dando partida', sobe: 'Subindo as marchas', segura: 'Pé no fundo, segurando nos rolos', puxada: 'Medindo', solta: 'Descanso: medindo as perdas', fim: 'Resultado' };

export class Bench {
  /** io: rig(obj), controls(obj), start(), done(run) */
  constructor(io, rnd = Math.random) { this.io = io; this.rnd = rnd; this.runs = []; this.phase = 'parado'; this.run = null; this.count = 0; }

  get busy() { return this.phase !== 'parado' && this.phase !== 'fim'; }
  get tied() { return this.busy || this.brake > 0; }

  begin(p, info) {
    const plan = dynoPlan(p), r = this.rnd, spec = dyno(p);
    this.p = p; this.plan = plan; this.t0 = null; this.brake = 0; this.g = 0;
    // sala: muda pouco de uma puxada para a outra
    const day = this.day || (this.day = { t: 22 + r() * 8, p: 1009 + r() * 10, h: 45 + r() * 25 });
    const amb = { t: day.t + this.count * 0.4, p: day.p, h: day.h }; amb.k = 1013 / amb.p * Math.sqrt((273 + amb.t) / 293);
    this.run = { ...info, n: ++this.count, plan, amb, pts: [], bias: 1 + (r() - 0.5) * 0.009, want: peaks(spec), limiter: p.engine.limiterRpm, turbo: !!p.turbo.enabled, diesel: p.engine.fuel === 'diesel', eff: p.drivetrain.efficiency, top: topSpeed(p), kg: p.drivetrain.mass, date: new Date() };
    this.hf = this.lf = 0;
    this.rig({}); this.io.controls({ throttle: 0, brake: 0 }); this.set('prende');
  }
  rig(o) { this.io.rig({ kind: 'dyno', mass: this.plan.mass, loss: this.plan.loss, hold: 0, sweep: 0, ...o }); }
  set(phase) { this.phase = phase; this.t0 = null; }

  abort(why = 'Puxada cancelada') {
    if (!this.tied) return;
    const cut = this.busy; this.brake = 0; this.io.controls({ throttle: 0, gear: -1, brake: 0 }); this.io.rig(null);
    if (cut) { this.run = null; this.set('parado'); this.note = why; }
  }

  /** chamado a cada telemetria; `sens` sao os sensores do painel */
  feed(t, sens) {
    if (!this.tied) return;
    if (this.t0 === null) this.t0 = t.time;
    const q = t.time - this.t0, P = this.plan, io = this.io; this.live = t;
    if (this.phase !== 'prende' && this.phase !== 'partida' && this.busy && !t.running) { this.abort('O motor apagou'); return; }

    switch (this.phase) {
      case 'prende': if (q > 1.1) this.set('partida'); break;
      case 'partida':
        if (!t.running) { if (!this.asked) { this.asked = true; io.start(); } if (q > 9) this.abort('O motor não pegou'); break; }
        if (q > (this.asked ? 1.6 : 0.3)) { this.asked = false; this.g = Math.max(0, P.gear - 4); io.controls({ gear: this.g, throttle: 0.42 }); this.set('sobe'); }
        break;
      case 'sobe': {
        const hooked = t.gear === this.g && !t.shifting && t.clutch > 0.98 && !t.slipping;
        if (this.g < P.gear) { if (hooked && t.rpm > P.from + 0.34 * (P.to - P.from)) io.controls({ gear: ++this.g, throttle: 0.42 }); }
        else if (hooked && t.rpm > P.from * 0.97) { this.rig({ hold: P.from }); io.controls({ throttle: 1 }); this.set('segura'); }
        if (q > 30) this.abort('O carro não subiu as marchas');
        break;
      }
      case 'segura': if (q > 1.1 && Math.abs(t.rpm - P.from) < P.from * 0.05) { this.rig({ sweep: P.sweep }); this.set('puxada'); } break;
      case 'puxada':
        if (t.limiter || t.rpm >= P.to - 3 || q > 26 || (this.run.pts.length > 200 && t.torque < 0.25 * this.run.want.nm)) { io.controls({ throttle: 0, gear: -1 }); this.rig({}); this.set('solta'); break; }
        this.note = ''; this.take(t, sens, q); break;
      case 'solta': if (q > 1.7) { this.finish(); } break;
      case 'fim': if (t.speed < 1 || q > 6) { this.brake = 0; io.controls({ brake: 0 }); io.rig(null); } break;
      default: break;
    }
  }

  take(t, sens, q) {
    const r = this.run, d = (this.rnd() - 0.5) * 2;
    this.hf += (d - this.hf) * 0.45; this.lf += (d * 5 - this.lf) * 0.015;
    const nm = Math.max(0, t.torque) * r.bias * (1 + 0.011 * this.hf + 0.0022 * this.lf), cv = nm * t.rpm * RPM / CV, w = Math.max(0, cv * r.eff - this.plan.loss * t.speed / 3.6 / CV);
    r.pts.push({ t: q, rpm: t.rpm, nm, cv, w, kmh: t.speed, bar: t.boost, afr: sens.afr, egt: sens.egt });
  }

  finish() {
    const r = this.run; r.done = true; r.res = summary(r); this.runs.push(r); if (this.runs.length > 6) this.runs.shift();
    this.brake = 1; this.io.controls({ brake: 0.55 }); this.set('fim'); this.io.done(r);
  }
}

/** curva por faixa de giro, alisada: [{rpm, cv, nm, w, kmh, bar, afr, egt}] */
export function curveOf(run, smooth = 2) {
  if (!run || !run.pts.length) return [];
  const c = run.cache; if (c && c.n === run.pts.length && c.s === smooth) return c.out;
  const { from, to } = run.plan, bw = (to - from) / BINS, keys = ['nm', 'kmh', 'bar', 'afr', 'egt'], sum = [];
  for (const p of run.pts) { const i = clamp(Math.floor((p.rpm - from) / bw), 0, BINS); const s = sum[i] || (sum[i] = { n: 0, rpm: 0, nm: 0, kmh: 0, bar: 0, afr: 0, egt: 0 }); s.n++; s.rpm += p.rpm; for (const k of keys) s[k] += p[k]; }
  const raw = sum.filter(Boolean).map((s) => { const o = { rpm: s.rpm / s.n }; for (const k of keys) o[k] = s[k] / s.n; return o; });
  const wide = Math.max(0.6, smooth * 1.7), R = smooth ? Math.round(wide * 2.4) : 0, g = Array.from({ length: R + 1 }, (_, i) => Math.exp(-0.5 * (i / wide) ** 2));
  const out = raw.map((p, i) => {
    const o = { rpm: p.rpm }; const half = Math.min(R, i, raw.length - 1 - i);   // nas pontas a janela encolhe: nao inventa subida
    for (const k of keys) { let a = 0, b = 0; for (let j = -half; j <= half; j++) { const w = g[Math.abs(j)]; a += raw[i + j][k] * w; b += w; } o[k] = a / b; }
    o.cv = o.nm * o.rpm * RPM / CV; o.w = Math.max(0, o.cv * run.eff - run.plan.loss * o.kmh / 3.6 / CV); o.nmw = o.w * CV / (o.rpm * RPM); return o;
  });
  run.cache = { n: run.pts.length, s: smooth, out }; return out;
}

const top = (c, k) => c.reduce((a, b) => (b[k] > a[k] ? b : a), c[0]);
export function summary(run) {
  const c = curveOf(run); if (!c.length) return null;
  const cv = top(c, 'cv'), nm = top(c, 'nm'), w = top(c, 'w'), bar = top(c, 'bar'), band = c.filter((p) => p.nm >= nm.nm * 0.9);
  return { cv: cv.cv, cvRpm: cv.rpm, nm: nm.nm, nmRpm: nm.rpm, w: w.w, wRpm: w.rpm, loss: cv.cv - cv.w, lossPct: (cv.cv - cv.w) / cv.cv * 100, bar: bar.bar, barRpm: bar.rpm, afr: cv.afr, egt: top(c, 'egt').egt, kmh: run.pts.at(-1).kmh, rpm: run.pts.at(-1).rpm, band: [band[0].rpm, band.at(-1).rpm], kgcv: run.kg / cv.cv, top: run.top.kmh };
}
