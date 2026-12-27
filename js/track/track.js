/*
 * track.js - junta o dinamometro e o cronometro ao resto do app: um aparelho
 * aberto de cada vez, um so no comando do carro.
 */
import { DynoView } from './dyno-view.js';
import { TimerView } from './timer-view.js';

export class Track {
  /** app: { audio, boot, tablet, tele(), sens(), engine(), start() } */
  constructor(app) {
    this.app = app; this.at = 0; const A = app.audio;
    const env = {
      rig: (r) => A.setRig(r), controls: (c) => A.setControls(c), start: app.start, engine: app.engine, tele: app.tele, sens: app.sens,
      sound: (on) => A.tap(on), watch: (on) => A.setPace(on), age: () => Math.min(0.05, (performance.now() - this.at) / 1000),
      opened: (dev, open) => { if (open) { for (const d of this.all) if (d !== dev) d.toggle(false); app.tablet.toggle(false); } else if (dev.busy) dev.stop(); },
      claim: async (dev) => { for (const d of this.all || []) if (d !== dev && d.tied) d.stop(); await app.boot(); return dev.open; }
    };
    this.dyno = new DynoView(env); this.timer = new TimerView(env); this.all = [this.dyno, this.timer];
  }
  /** um dos dois esta dirigindo */
  get tied() { return this.dyno.tied || this.timer.tied; }
  get open() { return this.all.find((d) => d.open) || null; }

  feed(t) { this.at = performance.now(); const s = this.app.sens(); if (this.dyno.tied) this.dyno.feed(t, s); if (this.timer.tied || this.timer.watch.mode === 'manual') this.timer.feed(t); }
  frame(now, dt) { for (const d of this.all) d.frame(now, dt); }
  changed() { for (const d of this.all) { d.set(); d.sync(); } }
  close() { for (const d of this.all) d.toggle(false); }

  /** atalhos. Devolve true quando a tecla era para ca */
  key(k) {
    if (k === 'd') { this.dyno.toggle(); return true; } if (k === 't') { this.timer.toggle(); return true; }
    const d = this.open; if (!d) return false;
    if (k === 'g') { if (d.busy) d.stop(); else if (!d.btnGo.hidden) d.go(); return true; }
    if (k === 'escape') { if (d.busy) d.stop(); else d.toggle(false); return true; }
    if ((k === 's' || k === 'arrowdown') && d.busy) { d.stop('Cancelado no freio'); return true; }
    return false;
  }
}
