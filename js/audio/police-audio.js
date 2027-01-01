/*
 * police-audio.js - sirene e radio da perseguicao.
 *
 * As gravacoes ficam em sons/ e sao todas CC0 (creditos em sons/LEIA.md). A
 * sirene e um trecho em laco: o volume, o abafamento e a afinacao seguem a
 * distancia e a velocidade de cada viatura. O radio e fala de verdade picada e
 * embaralhada: soa como central, mas nao da para entender palavra nenhuma.
 */
const AT = new URL('../../sons/', import.meta.url).href, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class PoliceAudio {
  constructor(audio) { this.audio = audio; this.cars = []; this.talk = 0; this.on = false; }
  async load() {
    if (this.loading) return this.loading; const c = this.audio.ctx, get = async (f) => c.decodeAudioData(await (await fetch(AT + f)).arrayBuffer());
    return (this.loading = (async () => { const [siren, radio, chirp, cuts] = await Promise.all([get('sirene.wav'), get('radio.wav'), get('bipe.wav'), fetch(AT + 'radio.json').then((r) => r.json())]); Object.assign(this, { siren, radio, chirp, cuts }); })().catch((e) => { console.warn('[policia] som nao carregou:', e.message); this.loading = null; }));
  }
  /** chamado a cada quadro. cars: ate duas viaturas { id, dist, close }, a mais perto primeiro; chase: perseguicao valendo */
  tick(cars, chase, dt) {
    if (!this.audio.ready) return; if ((cars.length || chase) && !this.siren) { this.load(); return; } if (!this.siren) return; const c = this.audio.ctx, t = c.currentTime, out = this.audio.master;
    for (let i = 0; i < 2; i++) {
      let v = this.cars[i]; const q = cars[i]; if (!q) { if (v) { v.g.gain.setTargetAtTime(0, t, 0.25); if ((v.idle += dt) > 1.5) { v.s.stop(); v.g.disconnect(); this.cars[i] = null; } } continue; }
      if (!v) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.siren; s.loop = true; f.type = 'lowpass'; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * this.siren.duration); v = this.cars[i] = { s, f, g, idle: 0 }; }
      v.idle = 0; const near = 1 / (1 + Math.pow(q.dist / 20, 1.25)); v.g.gain.setTargetAtTime((i ? 0.17 : 0.32) * near + 0.010, t, 0.09); v.f.frequency.setTargetAtTime(900 + 6500 * near, t, 0.12); v.s.playbackRate.setTargetAtTime((i ? 0.91 : 1) * clamp(343 / (343 - clamp(q.close, -60, 60)), 0.84, 1.2), t, 0.1);
    }
    if (chase && !this.on) { this.on = true; this.talk = 0.9; this.say(this.chirp, 0.16); } if (!chase && this.on) { this.on = false; this.hush(); }
    if (this.on && (this.talk -= dt) <= 0) { let k = Math.random() * this.cuts.length | 0; if (k === this.last) k = (k + 1) % this.cuts.length; this.last = k; const [a, d] = this.cuts[k]; this.say(this.radio, 0.34, a, d); this.talk = d + 1.2 + Math.random() * 4.5; }
  }
  say(buf, vol, at = 0, dur = buf.duration) { const c = this.audio.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g).connect(this.audio.analyser); s.start(0, at, dur); this.voice = { s, g }; }   // o radio esta dentro do carro: nao passa pelo eco do tunel
  hush() { if (this.voice) { this.voice.g.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.05); this.voice = null; } }
  stop() { for (const v of this.cars) if (v) { v.g.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.06); v.s.stop(this.audio.ctx.currentTime + 0.4); } this.cars = []; this.on = false; if (this.siren) this.hush(); }
}
