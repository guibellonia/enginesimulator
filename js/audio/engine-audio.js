/*
 * engine-audio.js
 * Camada fina entre a interface e o AudioWorklet.
 */

import { buildImpulseResponse } from './impulse.js';

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.node = null;
    this.analyser = null;
    this.master = null;
    this.onTelemetry = null;
    this.profile = null;
    this._scope = null;
    this.convolver = null;
    this.dry = null;
    this.wet = null;
    this.convAmount = 0.55;
  }

  get ready() { return !!this.node; }
  get state() { return this.ctx ? this.ctx.state : 'closed'; }

  async init(profile) {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error('Este navegador nao suporta Web Audio.');
    this.ctx = new Ctx({ latencyHint: 'interactive' });

    if (!this.ctx.audioWorklet) {
      throw new Error(
        'AudioWorklet indisponivel. Abra a pagina por http:// (use o servidor incluido), nao por file://.'
      );
    }
    await this.ctx.audioWorklet.addModule('js/audio/engine-processor.js');

    this.profile = profile;
    this.node = new AudioWorkletNode(this.ctx, 'engine-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      processorOptions: { profile }
    });
    // se o processador lancar excecao, o navegador para de chama-lo para
    // sempre: e preciso ver o erro em vez de ficar com silencio mudo
    this.node.onprocessorerror = (e) => {
      console.error('[engine] o AudioWorklet quebrou:', e);
      if (this.onProcessorError) this.onProcessorError(e);
    };
    this.node.port.onmessage = (e) => {
      const d = e.data;
      if (d && d.type === 'telemetry' && this.onTelemetry) this.onTelemetry(d);
    };

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.6;
    this._scope = new Float32Array(this.analyser.fftSize);

    this.master = this.ctx.createGain();
    this.master.gain.value = 1;

    /* Convolucao de saida.
       O guia de onda entrega o pulso e a ressonancia do tubo; a IR entrega
       o que falta: a carcaca, o vao do motor, o chao, a distancia. E o que
       separa "calculado" de "gravado". Roda no ConvolverNode nativo, com
       FFT particionada - custo desprezivel comparado a fazer no worklet. */
    this.convolver = this.ctx.createConvolver();
    this.convolver.normalize = false;
    this.dry = this.ctx.createGain();
    this.wet = this.ctx.createGain();

    this.node.connect(this.dry);
    this.node.connect(this.convolver);
    this.convolver.connect(this.wet);
    this.dry.connect(this.master);
    this.wet.connect(this.master);

    this.loadImpulse(profile.cabin);
    this.setConvolution(profile.cabin && profile.cabin.wet !== undefined
      ? profile.cabin.wet : this.convAmount);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  /** Regera a resposta ao impulso a partir dos parametros do perfil. */
  loadImpulse(cabin) {
    if (!this.convolver) return;
    this.convolver.buffer = buildImpulseResponse(this.ctx, cabin);
  }

  /** 0 = so o guia de onda; 1 = so o sinal convolvido. */
  setConvolution(amount) {
    this.convAmount = Math.max(0, Math.min(1, amount));
    if (!this.dry) return;
    // curva de potencia constante: o volume nao muda ao girar o controle
    const a = this.convAmount * Math.PI * 0.5;
    this.dry.gain.value = Math.cos(a);
    // 0,82 foi medido: e o fator que iguala o nivel do caminho convolvido
    // ao do seco na media dos perfis (tools/conv-cal.mjs)
    this.wet.gain.value = Math.sin(a) * 0.82;
  }

  async resume() {
    if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume();
  }

  post(msg) { if (this.node) this.node.port.postMessage(msg); }
  setControls(c) { this.post(Object.assign({ type: 'controls' }, c)); }
  setMix(values) { this.post({ type: 'mix', values }); }
  setTune(values) { this.post({ type: 'tune', values }); }
  setEcu(values) { this.post({ type: 'ecu', values }); }
  backfire(strength) { this.post({ type: 'backfire', strength }); }
  /** rolos do dinamometro, piloto da arrancada, ou null: rua (ver setRig no processador) */
  setRig(rig) { this.post({ type: 'rig', rig }); }
  /** telemetria mais densa, para o cronometro */
  setPace(fast) { this.post({ type: 'pace', fast }); }

  /** o que sai nas caixas, para o video dos tablets */
  tap(on) {
    if (!this.analyser) return null;
    if (this.tapNode) { try { this.analyser.disconnect(this.tapNode); } catch (_) { /* ja solto */ } this.tapNode = null; }
    if (!on) return null;
    this.tapNode = this.ctx.createMediaStreamDestination(); this.analyser.connect(this.tapNode); return this.tapNode.stream;
  }

  /** troca pecas com o motor ligado, sem mexer em giro nem marcha */
  retune(profile, { mix, tune, ecu }) {
    this.profile = profile;
    this.post({ type: 'retune', profile, mix, tune, ecu });
  }

  /** warm: o motor novo ja entra funcionando na lenta */
  loadProfile(profile, warm = false) {
    this.profile = profile;
    this.post({ type: 'profile', profile, warm });
    this.loadImpulse(profile.cabin);
  }

  /* Amostra de outro motor, sem trocar o que esta em uso: um segundo
     sintetizador completo, com a propria convolucao, faz uma acelerada em
     neutro e uma puxada em segunda. O motor em uso fica mudo enquanto isso. */
  preview(profile, onEnd) {
    this.stopPreview();
    if (!this.ready) { onEnd(); return; }
    const ctx = this.ctx, a = (profile.cabin.wet || 0) * Math.PI * 0.5;
    const node = new AudioWorkletNode(ctx, 'engine-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { profile } });
    const conv = ctx.createConvolver(), dry = ctx.createGain(), wet = ctx.createGain(), out = ctx.createGain();
    conv.normalize = false; conv.buffer = buildImpulseResponse(ctx, profile.cabin);
    dry.gain.value = Math.cos(a); wet.gain.value = Math.sin(a) * 0.82; out.gain.value = 1;
    node.connect(dry).connect(out); node.connect(conv).connect(wet).connect(out); out.connect(this.analyser);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    const send = (m) => node.port.postMessage(m), ctl = (c) => send({ type: 'controls', ...c });
    send({ type: 'profile', profile, warm: true });
    send({ type: 'ecu', values: { ...profile.ecu, bovMode: profile.turbo.bovMode } });
    const timers = [
      [500, () => ctl({ throttle: 0.85 })], [1000, () => ctl({ throttle: 0 })],
      [2100, () => ctl({ gear: 1, throttle: 1 })], [6400, () => ctl({ throttle: 0 })], [7700, () => this.stopPreview()]
    ].map(([ms, f]) => setTimeout(f, ms));
    this.sample = {
      stop: () => {
        timers.forEach(clearTimeout);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        setTimeout(() => { send({ type: 'stop' }); node.disconnect(); out.disconnect(); }, 350);
        onEnd();
      }
    };
  }
  stopPreview() {
    if (!this.sample) return;
    const s = this.sample; this.sample = null; s.stop();
    this.master.gain.setTargetAtTime(1, this.ctx.currentTime, 0.08);
  }

  /* ---- tunel: o eco comprido de concreto ----
     Uma segunda convolucao, so ligada enquanto ha tunel. */
  setTunnel(k) {
    if (!this.ready || (!this.cave && !k)) return; const ctx = this.ctx;
    if (!this.cave) {
      const sr = ctx.sampleRate, n = sr * 2.1 | 0, b = ctx.createBuffer(2, n, sr); let s = 7; const rn = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let z = 0, y = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = 0.16 + 0.34 * Math.exp(-t * 3.2); z += (rn() - z) * a; y += (z - y) * 0.012; d[i] = (z - y) * Math.exp(-t * 2.7) * Math.min(1, t / 0.012); } for (const [ms, g] of [[19, 0.9], [31, 0.7], [47, 0.6], [68, 0.45]]) d[(ms + c * 3) * sr / 1000 | 0] += g * 0.5; }
      let e = 0; for (const v of b.getChannelData(0)) e += v * v; const q = 1 / Math.sqrt(e); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= q; }
      this.cave = ctx.createConvolver(); this.cave.normalize = false; this.cave.buffer = b; this.caveGain = ctx.createGain(); this.caveGain.gain.value = 0; this.caveIn = ctx.createGain(); this.master.connect(this.caveIn); this.caveIn.connect(this.cave); this.cave.connect(this.caveGain); this.caveGain.connect(this.analyser);
    }
    this.caveGain.gain.setTargetAtTime(k * 0.62, ctx.currentTime, k ? 0.10 : 0.35);
  }

  /* ---- voz do rival: um segundo motor inteiro, ouvido de fora ---- */
  rivalVoice() {
    const ctx = this.ctx, self = this; let node = null, conv, out, pan, air, id = null, on = false;
    return {
      play(profile, key) {
        if (!self.ready) return;
        if (!node) { node = new AudioWorkletNode(ctx, 'engine-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { profile } }); conv = ctx.createConvolver(); conv.normalize = false; const dry = ctx.createGain(), wet = ctx.createGain(); dry.gain.value = 0.8; wet.gain.value = 0.5; air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 4000; pan = ctx.createStereoPanner(); out = ctx.createGain(); out.gain.value = 0; node.connect(dry).connect(air); node.connect(conv).connect(wet).connect(air); air.connect(pan).connect(out); out.connect(self.analyser); }
        if (id !== key) { id = key; conv.buffer = buildImpulseResponse(ctx, profile.cabin); node.port.postMessage({ type: 'profile', profile, warm: true }); node.port.postMessage({ type: 'mix', values: profile.mix }); node.port.postMessage({ type: 'ecu', values: { ...profile.ecu, bovMode: profile.turbo.bovMode } }); }
        if (!on) { on = true; node.port.postMessage({ type: 'sleep', on: false }); }
      },
      /** dist em metros, com sinal; near 0..1 */
      set({ speed, gear, throttle, dist }) { if (!node || !on) return; const d = Math.abs(dist), t = ctx.currentTime; node.port.postMessage({ type: 'tow', speed, gear, throttle }); out.gain.setTargetAtTime(1.15 / (1 + Math.pow(d / 9, 1.7)), t, 0.06); pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, dist / 16)), t, 0.06); air.frequency.setTargetAtTime(Math.max(700, 9000 / (1 + d / 12)), t, 0.08); },
      hush() { if (!node || !on) return; on = false; out.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { if (!on) node.port.postMessage({ type: 'sleep', on: true }); }, 700); },
      close() { if (!node) return; node.port.postMessage({ type: 'stop' }); node.disconnect(); out.disconnect(); node = null; on = false; id = null; }
    };
  }
  tow(m) { this.post({ type: 'tow', ...m }); }
  bump(keep) { this.post({ type: 'bump', keep }); }

  /* ---- sons curtos do jogo: bipe da contagem, aviso, pancada ---- */
  blip(hz, ms, vol = 0.12, type = 'square') { if (!this.ready) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + ms / 1000); o.connect(g).connect(c.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); }
  thud(force = 1) { if (!this.ready) return; const c = this.ctx, n = c.sampleRate * 0.35 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-t * 26) + 0.35 * Math.exp(-t * 9) * (Math.sin(t * 900) > 0.2 ? 1 : 0.2)) + Math.sin(t * 380 * Math.exp(-t * 5)) * Math.exp(-t * 14); } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = 0.55 * force; s.connect(f).connect(g).connect(this.analyser); s.start(); }

  /** Amostras de forma de onda para o osciloscopio. */
  waveform() {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this._scope);
    return this._scope;
  }
}
