/*
 * engine-processor.js
 * ------------------------------------------------------------------
 * Sintese de som de motor de combustao interna por MODELAGEM FISICA.
 *
 * Nao ha nenhum oscilador (saw/square/sine) gerando o timbre. O som nasce
 * de pulsos de pressao (blowdown do escapamento) injetados em uma rede de
 * guias de onda digitais (delay lines bidirecionais) que representam:
 *
 *   cilindro -> primario do coletor -> juncao de scattering -> tubo
 *            -> abafador (camara de expansao + difusores) -> ponteira
 *
 * Mais as fontes complementares:
 *   - admissao  : ruido de fluxo modulado pelos eventos de valvula
 *   - bloco     : ressonancias mecanicas excitadas pela combustao
 *   - mecanico  : tuchos/comando (cliques curtos) e ronco de rotativos
 *   - turbo     : rotor, sopro, valvula de alivio e surge (TurboVoice)
 *   - diesel    : a batida da combustao no bloco (DieselVoice)
 *
 * A fisica (rpm, torque, inercia, embreagem, cambio, arrasto) roda dentro
 * do proprio worklet para que o angulo de virabrequim seja integrado com
 * precisao de amostra.
 *
 * Referencias:
 *  - Baldan, Delle Monache, Rocchesso (2015) "Physically informed car
 *    engine sound synthesis for virtual and augmented environments"
 *  - ange-yaghi/engine-sim (simulacao termodinamica + waveguides)
 * ------------------------------------------------------------------
 */

'use strict';

const SR = sampleRate;
const INV_SR = 1 / SR;

/* =================================================================
 * Utilitarios de DSP
 * ================================================================= */

function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }

/*
 * Guarda de seguranca das delay lines.
 * Uma rede de guias de onda e realimentada: se por qualquer motivo o ganho
 * de laco passar de 1, o valor explode e vira NaN - e NaN e contagioso,
 * fica preso no estado dos filtros e o audio emudece para sempre. Toda
 * amostra que entra numa delay line passa por aqui: NaN vira 0 (NaN falha
 * as duas comparacoes) e picos absurdos sao ceifados.
 */
const SAFE_LIMIT = 8;
function safe(v) {
  if (v > -SAFE_LIMIT && v < SAFE_LIMIT) return v;
  if (v >= SAFE_LIMIT) return SAFE_LIMIT;
  if (v <= -SAFE_LIMIT) return -SAFE_LIMIT;
  return 0;   // NaN
}

/** xorshift32 - ruido determinista e barato */
class Rng {
  constructor(seed) { this.s = (seed >>> 0) || 0x9e3779b9; }
  next() {
    let x = this.s;
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    this.s = x;
    return x / 4294967296;
  }
  bi() { return this.next() * 2 - 1; }
}

/**
 * Ruido rosa (Paul Kellet). Usado no lugar de ruido branco porque o fluxo
 * de gases real tem espectro decrescente - ruido branco puro soa "digital".
 */
class PinkNoise {
  constructor(rng) {
    this.rng = rng;
    this.b0 = 0; this.b1 = 0; this.b2 = 0;
    this.b3 = 0; this.b4 = 0; this.b5 = 0; this.b6 = 0;
  }
  process() {
    const w = this.rng.bi();
    this.b0 = 0.99886 * this.b0 + w * 0.0555179;
    this.b1 = 0.99332 * this.b1 + w * 0.0750759;
    this.b2 = 0.96900 * this.b2 + w * 0.1538520;
    this.b3 = 0.86650 * this.b3 + w * 0.3104856;
    this.b4 = 0.55000 * this.b4 + w * 0.5329522;
    this.b5 = -0.7616 * this.b5 - w * 0.0168980;
    const out = this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + w * 0.5362;
    this.b6 = w * 0.115926;
    return out * 0.16;
  }
}

/** Passa-baixa de 1 polo */
class LP1 {
  constructor(hz) { this.z = 0; this.setHz(hz || 1000); }
  setHz(hz) {
    const f = clamp(hz, 1, SR * 0.49);
    this.b = Math.exp(-2 * Math.PI * f * INV_SR);
    this.a = 1 - this.b;
  }
  reset() { this.z = 0; }
  process(x) { this.z = this.z * this.b + x * this.a; return this.z; }
}

/** Passa-alta de 1 polo (x - lowpass) */
class HP1 {
  constructor(hz) { this.lp = new LP1(hz); }
  setHz(hz) { this.lp.setHz(hz); }
  reset() { this.lp.reset(); }
  process(x) { return x - this.lp.process(x); }
}

/** Bloqueador de DC */
class DCBlock {
  constructor() { this.x1 = 0; this.y1 = 0; }
  reset() { this.x1 = 0; this.y1 = 0; }
  process(x) {
    const y = x - this.x1 + 0.9985 * this.y1;
    this.x1 = x; this.y1 = y;
    return y;
  }
}

/** Biquad RBJ - passa-banda e peaking */
class Biquad {
  constructor() {
    this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
    this.z1 = 0; this.z2 = 0;
  }
  reset() { this.z1 = 0; this.z2 = 0; }
  bandpass(hz, q) {
    const w0 = 2 * Math.PI * clamp(hz, 10, SR * 0.48) * INV_SR;
    const alpha = Math.sin(w0) / (2 * Math.max(0.3, q));
    const cw = Math.cos(w0);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * cw) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  process(x) {
    // forma direta II transposta
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Delay line circular com leitura fracionaria (interpolacao linear) */
class DelayLine {
  constructor(maxLen) {
    this.n = Math.max(8, maxLen | 0);
    this.buf = new Float32Array(this.n);
    this.w = 0;
  }
  clear() { this.buf.fill(0); this.w = 0; }
  write(v) {
    this.buf[this.w] = safe(v);
    this.w = this.w + 1 === this.n ? 0 : this.w + 1;
  }
  read(d) {
    let rp = this.w - d;
    while (rp < 0) rp += this.n;
    /* -1e-14 + n da n EXATO por arredondamento: leria uma posicao alem do
       fim, viraria NaN e a protecao zeraria o som inteiro a cada bloco. */
    if (rp >= this.n) rp -= this.n;
    const i = rp | 0;
    const f = rp - i;
    const a = this.buf[i];
    const b = this.buf[i + 1 === this.n ? 0 : i + 1];
    return a + (b - a) * f;
  }
}

/** All-pass de Schroeder - difusao do abafador */
class AllPass {
  constructor(len, g) {
    this.d = new DelayLine(len + 4);
    this.len = len;
    this.g = g;
  }
  reset() { this.d.clear(); }
  process(x) {
    const dl = this.d.read(this.len);
    const y = -this.g * x + dl;
    this.d.write(x + this.g * y);
    return y;
  }
}

/* =================================================================
 * Tabelas de forma de onda (LUT) dos pulsos
 * -----------------------------------------------------------------
 * O pulso de escapamento e gerado no DOMINIO DO ANGULO do virabrequim,
 * nao no dominio do tempo. Consequencia fisica importante: a duracao do
 * pulso encolhe sozinha conforme o rpm sobe, e o timbre "aperta" de forma
 * natural - exatamente o que acontece num motor real.
 * ================================================================= */

const LUT_N = 2048;

function buildBlowdown(attackFrac, decay, plateau) {
  const t = new Float32Array(LUT_N + 1);
  for (let i = 0; i <= LUT_N; i++) {
    const x = i / LUT_N;
    let v;
    if (x <= attackFrac) {
      // subida suave (meio cosseno) - evita degrau e portanto aliasing
      v = 0.5 - 0.5 * Math.cos(Math.PI * (x / attackFrac));
    } else {
      // pressao no cilindro: queda abrupta (blowdown) seguida do patamar
      // baixo da lavagem, enquanto o pistao expulsa o resto dos gases
      const u = (x - attackFrac) / (1 - attackFrac);
      v = (1 - u) * (Math.exp(-decay * u) * (1 - plateau) + plateau);
    }
    t[i] = v;
  }
  return t;
}

function buildHump() {
  const t = new Float32Array(LUT_N + 1);
  for (let i = 0; i <= LUT_N; i++) {
    const x = i / LUT_N;
    t[i] = Math.sin(Math.PI * x) * Math.sin(Math.PI * x);
  }
  return t;
}

// pulso de combustao: frente abrupta, cauda longa
const SHAPE_FIRE = buildBlowdown(0.05, 8.0, 0.10);
// pulso de bombeamento (sem queima: partida, corte de combustivel / freio motor)
const SHAPE_MOTOR = buildBlowdown(0.22, 3.0, 0.22);
// admissao: sopro largo
const SHAPE_INTAKE = buildHump();

function lut(table, x) {
  if (x <= 0 || x >= 1) return 0;
  const p = x * LUT_N;
  const i = p | 0;
  const f = p - i;
  const a = table[i];
  return a + (table[i + 1] - a) * f;
}

/* =================================================================
 * FISICA DO MOTOR E DA TRANSMISSAO
 * ================================================================= */

const CRANK = 0.66;   // os perfis falam do arranque em vazio; empurrando compressao ele gira a uns 200 rpm

const SNEEZE = 0.15;   // s de espirro antes do stututu

class EnginePhysics {
  constructor(profile) {
    this.rng = new Rng(0x51ed270b);
    this.setProfile(profile);
    this.reset();
  }

  setProfile(profile) {
    this.p = profile;
    this.eng = profile.engine;
    this.dtr = profile.drivetrain;
    this.diesel = profile.engine.fuel === 'diesel';
    this.eng.peakNm = Math.max(...this.eng.torqueCurve.map((c) => c[1]))
      * (profile.turbo && profile.turbo.enabled ? profile.turbo.torqueGain : 1);
    this.antiLag = false; this.clutchFeel = 1;
    this.launchRpm = profile.engine.idleRpm + 0.30 * (profile.engine.limiterRpm - profile.engine.idleRpm);
    this.ecu = Object.assign({
      backfireMode: 'off', popIntensity: 1, twoStepRpm: 4200, threeStepRpm: 6000
    }, profile.ecu || {});
  }

  setEcu(e) { Object.assign(this.ecu, e); }

  /* ---- onde o carro esta ----
     null    na rua, com quem estiver no volante
     'dyno'  amarrado nos rolos: quem segura e a massa deles e o freio, que
             deixa o giro subir no ritmo pedido (`sweep`, rpm/s) ou o prende
             num ponto (`hold`, rpm). Sem vento e sem patinar.
     'drag'  na pista, com piloto automatico: larga no giro pedido e troca
             em `up[marcha]`, para a marcha `next[marcha]` */
  setRig(r) {
    const was = this.rig && this.rig.kind, now = r && r.kind;
    if (was !== now && (was === 'dyno' || now === 'dyno')) { this.speed = 0; this.gear = this.pendingGear = -1; this.shiftTimer = 0; this.sync = false; }   // subir e descer dos rolos e parado
    if (was === 'drag' && !now) this.throttleIn = this.brakeIn = 0;
    this.rig = r || null; this.brakeT = 0;
  }

  /** piloto automatico da arrancada */
  pilot(a) {
    const last = this.dtr.gearRatios.length - 1;
    if (a.end) { this.throttleIn = 0; this.brakeIn = a.end; return; }
    if (!a.go) {
      // na linha: embreagem no fundo e o pe segurando o giro de largada
      const two = this.ecu.backfireMode === '2step' && !this.diesel;
      this.throttleIn = !this.running ? 0 : two ? 1 : clamp(0.05 + (a.launch - this.rpm) / (0.22 * a.launch), 0, 1);
      this.brakeIn = 1; return;
    }
    this.brakeIn = 0;
    this.throttleIn = 1;         // na troca, quem alivia e shiftPedal()
    if (this.shiftTimer <= 0 && !this.sync && this.gear >= 0 && this.gear < last && this.clutch > 0.9 && this.rpm >= a.up[this.gear]) {
      this.shiftTo(a.next[this.gear]);
    }
  }

  /** pede uma marcha. Andando, a troca e casada: ver shiftPedal() */
  shiftTo(g) {
    if (g === this.pendingGear) return;
    const T = this.dtr.shiftTime, moving = this.running && this.speed > 2 && g >= 0;
    // trocar de ideia no meio nao recomeca a troca do zero
    this.shiftTimer = this.shiftTimer > 0 ? Math.max(this.shiftTimer, T * 0.6) : T;
    this.pendingGear = g;
    this.dump = this.dumping(g);
    this.sync = moving && !this.dump; this.syncT = 0;
  }

  /* Embreagem solta de uma vez: motor la em cima, pe embaixo e a marcha
     entrando com o carro parado ou devagar. Quem cede e o pneu. Vale tambem
     para a marcha seguinte, se ele ainda estiver cantando. Caminhao nao. */
  dumping(g) {
    const d = this.dtr; if (g < 0 || !this.running || this.rig || this.tow !== null || d.mass > 4500 || this.throttleIn < 0.5) return false;
    if (this.burning) return g > this.gear && g < 3;
    const side = this.speed / d.wheelRadius * d.gearRatios[g] * d.finalDrive;
    return this.gear < 0 && g < 2 && this.rpm > this.launchRpm * 1.25 && this.omega > side * 1.5;
  }

  /* O pe direito durante a troca. Quem dirige nao fica com o acelerador no
     fundo de embreagem aberta: subindo, alivia (ou a central corta so a
     faisca, no cambio rapido, e o turbo nao perde pressao); reduzindo, da
     uma acelerada para o motor chegar ao giro da marcha nova. Assim ela
     acopla quase sem patinar. */
  shiftPedal() {
    if (!this.sync || this.shiftTimer <= 0) return this.throttleIn;
    const d = this.dtr, e = this.eng;
    const aim = Math.min(this.speed / d.wheelRadius * d.gearRatios[this.pendingGear] * d.finalDrive * 30 / Math.PI, e.limiterRpm * 0.96);
    if (aim < e.idleRpm * 1.1) return 0;
    if (this.rpm > aim) {
      if (d.shiftTime > 0.15 || this.diesel || this.throttleIn < 0.3) return 0;
      this.limiterCut = Math.max(this.limiterCut, 0.02); return this.throttleIn;
    }
    // desconta o que o motor ainda sobe enquanto a borboleta fecha
    const ahead = this.rpm + Math.max(0, this.lastTorque) / e.inertia * 9.55 * 0.03;
    return clamp((aim - ahead) / (0.06 * e.limiterRpm), 0, 0.9);
  }

  /* Limite de giro em vigor. O 2-step e o limitador de largada: parado,
     com o pe no fundo, a ECU segura a rotacao cortando faisca, e o
     combustivel que sobra explode no escapamento. O 3-step faz o mesmo
     com o carro andando. */
  activeLimit() {
    const e = this.eng;
    if (this.diesel) return e.limiterRpm;   // sem faisca nao ha 2-step
    if (this.rig && (this.rig.kind === 'dyno' || this.rig.go)) return e.limiterRpm;   // medindo, vale o corte de verdade
    const parado = this.gear < 0 || this.speed < 2.5;
    const pisando = this.throttleIn > 0.5;
    if (this.ecu.backfireMode === '2step' && parado && pisando) {
      return Math.min(e.limiterRpm, this.ecu.twoStepRpm);
    }
    if (this.ecu.backfireMode === '3step' && !parado && pisando) {
      return Math.min(e.limiterRpm, this.ecu.threeStepRpm);
    }
    return e.limiterRpm;
  }

  reset() {
    this.rpm = 0;
    this.omega = 0;              // rad/s do virabrequim
    this.running = false;
    this.stalled = false;
    this.ignition = false;
    this.starter = false;
    this.crankTime = 0;          // tempo acumulado de partida
    this.catchDelay = 0.45;
    this.enrich = 0;             // enriquecimento de partida (flare)
    this.throttleIn = 0;
    this.throttle = 0;           // borboleta suavizada
    this.brakeIn = 0;
    this.brake = 0;
    this.rotor = 0;              // rotacao do eixo do turbo, 0..1
    this.spool = 0;              // pressao no coletor, 0..1 (normalizada)
    this.boost = 0;              // bar
    this.bov = 0;                // evento de alivio em curso, 1 -> 0
    this.bovT = 0;               // tempo desde que o pe saiu (s)
    this.bovArmed = true;
    this.liftP = 0;              // pressao que havia no instante do alivio
    this.valveOpen = 0;          // abertura da valvula de alivio, 0..1
    this.vent = 0;               // quanto o alivio ainda sopra, 1 -> 0
    this.jetP = 0;               // pressao que alimenta o jato da valvula
    this.surging = false;
    this.surgeAmp = 0;           // escala do surge (cai com o rotor)
    this.phi = 0;                // vazao no compressor (Greitzer)
    this.psi = 0;                // pressao no coletor (Greitzer)
    this.surgeNz = 0;
    this.inT = 9;                // s desde que o ar voltou a entrar
    this.gulp = 0;               // o "tu" de cada golpe, 0..1
    this.vigor = 1;
    this.govern = 1;             // governador do diesel
    this.idleValve = this.eng.idleAirBase;
    this.idleI = 0;
    this.huntN = 0;
    this.airCharge = 0;
    this.fuelOn = false;
    this.limiterCut = 0;
    this.dfco = false;           // corte de combustivel em desaceleracao
    this.gear = -1;              // -1 = neutro
    this.pendingGear = -1;
    this.shiftTimer = 0;
    this.sync = false;           // troca andando, ate a embreagem acoplar
    this.syncT = 0;              // s desde que a marcha nova entrou
    this.pedal = 0;              // o acelerador que chega ao motor
    this.clutch = 0;             // 0 = livre, 1 = acoplada
    this.speed = 0;              // m/s
    this.tow = null;             // velocidade imposta de fora (m/s), ou nada
    this.dist = 0;               // m rodados desde que o motor entrou
    this.time = 0;               // s de simulacao
    this.brakeT = 0;             // freio dos rolos, visto do virabrequim (Nm)
    this.spin = 0;               // quanto da forca o pneu recusou, 0..1
    this.slip = 0;
    this.dump = false;           // a marcha vai entrar com a embreagem solta de uma vez
    this.burning = false;        // roda patinando: gira com o motor, e nao com o carro
    this.burnT = 0;              // s cantando
    this.hold = 0.95;            // ate onde o pe deixa o giro ir, com o pneu cantando (fracao do corte)
    this.rub = 0;                // o asfalto nao e igual: o atrito vagueia
    this.load = 0;
    this.lastTorque = 0;
  }

  /** Torque indicado maximo (Nm) por interpolacao da curva */
  torqueAt(rpm) {
    const c = this.eng.torqueCurve;
    if (rpm <= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++) {
      if (rpm <= c[i][0]) {
        const t = (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
        return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
      }
    }
    return c[c.length - 1][1];
  }

  /* ---------------------------------------------------------------
   * Turbocompressor.
   *
   * Rotor e pressao sao estados SEPARADOS, e e isso que faz o turbo soar
   * como turbo. O eixo gira a mais de 100 mil rpm e tem inercia: quando o
   * pe sai, a pressao some em decimos de segundo mas o rotor continua
   * embalado por um ou dois segundos - o assobio escorrega devagar para
   * baixo, e na marcha seguinte ele ja parte de cima.
   *
   * Devolve o multiplicador de torque.
   * --------------------------------------------------------------- */
  stepTurbo(dt, load) {
    const tb = this.p.turbo;
    if (!(tb && tb.enabled)) {
      this.rotor = 0; this.spool = 0; this.boost = 0; this.bov = 0;
      this.valveOpen = 0; this.vent = 0; this.jetP = 0; this.surging = false; this.surgeAmp = 0;
      return 1;
    }

    /* ---- eixo: tocado pelo escape (rotacao x carga) ---- */
    const r0 = tb.rotorIdle;
    const flow = clamp((this.rpm - tb.spoolRpm) / (tb.fullRpm - tb.spoolRpm), 0, 1);
    let drive = this.running ? flow * load : 0;
    /* Anti-lag: com o pe fora, a central atrasa a faisca e manda mistura
       para queimar no coletor. O escape vira macarico, o rotor nao cai, e
       o preco e a metralhadora de estouros. */
    this.antiLag = this.ecu.backfireMode === 'antilag' && this.running && !this.diesel
      && this.pedal < 0.08 && this.rpm > this.eng.idleRpm + 1500;
    if (this.antiLag) drive = Math.max(drive, 0.55);
    // na linha de largada o motor trabalha contra o freio, e o turbo ja enche
    if (this.rig && this.rig.kind === 'drag' && !this.rig.go && this.running) drive = Math.max(drive, flow * 0.8);
    const spin = clamp(this.rpm / this.eng.idleRpm, 0, 1);
    const target = r0 * spin + (1 - r0) * Math.sqrt(drive);
    // no surge o compressor freia o proprio rotor: cada golpe rouba giro
    if (this.surging && target < this.rotor && !this.diesel) {
      /* Medido no R34: solto no surge, o assobio cai com o quadrado do proprio
         giro. Despenca no comeco e depois demora a chegar embaixo. */
      this.rotor = Math.max(target, this.rotor - this.rotor * this.rotor * dt / (tb.flutterTime * 0.34));
    } else {
      const tau = target > this.rotor ? tb.spoolTime * 0.7 : (this.surging ? tb.flutterTime * 1.3 : tb.coastTime);
      this.rotor += (target - this.rotor) * Math.min(1, dt / Math.max(0.02, tau));
    }

    // pressao que o rotor consegue sustentar: cresce com o quadrado do giro
    const rn = clamp((this.rotor - r0) / (1 - r0), 0, 1);
    const avail = rn * rn;

    /* ---- tirar o pe com pressao no coletor ---- */
    let mode = this.ecu.bovMode || tb.bovMode || 'none';
    if (this.diesel && mode === 'valve') mode = 'none';   // sem borboleta, sem valvula
    this.reliefMode = mode;
    const lift = this.pedal < 0.08;
    if (this.pedal > 0.25) this.bovArmed = true;     // um alivio por fechada
    if (this.bovArmed && lift && this.spool > 0.22) {
      this.bovArmed = false;
      this.bov = 1;
      this.bovT = 0;
      this.liftP = this.spool;
      this.jetP = this.spool;
      this.beat = 1;
      this.phi = 0.45; this.psi = 0.66;   // ponto de operacao antes de fechar
    }
    if (this.bov > 0) {
      this.bovT += dt;
      const dur = mode === 'flutter' ? tb.flutterTime * (this.diesel ? 1 : 1.2) + (this.diesel ? 0 : SNEEZE) : tb.bovTime;
      this.bov = Math.max(0, 1 - this.bovT / dur);
      /* No stututu a valvula tambem abre: da o espirro, nao da conta de tanto
         ar, fecha, e o que sobrou volta pelo compressor. (Diesel nao tem.) */
      if (mode === 'valve' || (mode === 'flutter' && !this.diesel && this.bovT < SNEEZE)) this.vent = 1;
      if (this.pedal > 0.15 || mode === 'none') this.bov = 0;  // voltou a pisar
    }
    /* O alivio nao acaba na hora marcada: passada a parte forte, o que resta
       vai escoando ate sumir. So quem pisa de novo interrompe. */
    if (this.vent > 0 && (mode === 'flutter' ? this.bovT >= SNEEZE : this.bov <= 0)) {
      this.vent *= Math.exp(-dt / (mode === 'flutter' ? 0.055 : tb.bovTime * 0.42));
      if (this.vent < 0.0012 || this.pedal > 0.15 || mode === 'none') this.vent = 0;
    }

    /* ---- valvula de alivio: jato de ar comprimido ----
       Medido em gravacao com microfone na valvula (Subaru GC8): abre em
       uns 50 ms, o agudo despenca enquanto o medio segura, porque o rotor
       embalado continua alimentando o jato, e no fim a mola fecha de vez. */
    const venting = this.vent > 0;
    this.valveOpen += ((venting ? 1 : 0) - this.valveOpen) * Math.min(1, dt / (venting ? 0.022 : 0.045));
    if (this.valveOpen < 1e-4) this.valveOpen = 0;
    const feed = 0.34 * avail;
    this.jetP += (feed - this.jetP) * Math.min(1, dt / (tb.bovTime * 0.26));

    /* ---- surge do compressor: modelo de Greitzer (1976) ----
       phi = vazao pelo compressor, psi = pressao no coletor.
         dphi/dt = B wh (curva(phi) - psi)
         dpsi/dt = wh/B (phi - vazao que o motor aceita)
       Com a borboleta fechada o ponto de operacao cai no trecho instavel
       da curva e o sistema entra sozinho em ciclo-limite: enche, o ar
       volta pelo rotor, esvazia, enche de novo. Ninguem programa as
       batidas - elas emergem, cada uma um pouco diferente da outra, e a
       cadencia cai sozinha conforme a vazao fecha. */
    this.surging = this.bov > 0 && mode === 'flutter';
    if (this.surging) {
      /* Os golpes apressam: com menos pressao no duto, cada um esvazia e enche
         mais rapido. No R34 o intervalo foi de 130 para 68 ms em 1,3 s. */
      const quick = this.diesel ? 1 : 1.24 - 0.62 * Math.exp(-Math.max(0, this.bovT - 0.08) / 0.62);
      const wh = 2 * Math.PI * tb.flutterHz * quick * (this.ecu.flutterRate || 1) * this.beat / 0.62;
      const B = 1.8;
      const leak = this.diesel ? 0.14 : 0.04;   // o diesel continua engolindo ar
      const gamma = leak + 0.10 * Math.exp(-this.bovT / 0.15);
      this.surgeNz += (this.rng.bi() - this.surgeNz) * Math.min(1, dt * 60);
      const h = dt / 4, was = this.phi;
      for (let k = 0; k < 4; k++) {
        const x = this.phi / 0.25 - 1;
        const curve = (0.3 + 0.18 * (1 + 1.5 * x - 0.5 * x * x * x)) * (1 + 0.35 * this.surgeNz);
        this.phi = clamp(this.phi + B * wh * (curve - this.psi) * h, -0.5, 1);
        this.psi = clamp(this.psi + (wh / B) * (this.phi - gamma * Math.sqrt(Math.max(0, this.psi))) * h, 0, 1.2);
      }
      // nenhum ciclo repete o anterior: em volta da tendencia, o intervalo varia uns 6%
      if (this.phi < 0 && was >= 0) this.beat = 1 + 0.10 * this.rng.bi();
      // o "tu": do instante em que o ar volta a entrar, por uns 35 ms
      this.inT = this.phi > -0.05 && was <= -0.05 ? 0 : this.inT + dt;
      const k = clamp(1.05 / quick, 0.66, 1.75), up = clamp(this.inT / (0.009 * k), 0, 1), off = clamp((this.inT - 0.024 * k) / (0.020 * k), 0, 1);
      this.gulp = up * up * (3 - 2 * up) * (1 - off * off * (3 - 2 * off));
      // entra no fim do espirro ja com tudo ("STUTU"), e depois vai fraquejando
      const t = Math.max(0, this.bovT - 0.25), rise = this.diesel ? Math.min(1, 0.55 + this.bovT * 2.4) : clamp(this.bovT / 0.05, 0.25, 1) * (1 + 0.45 * Math.exp(-this.bovT / 0.14));
      const fall = this.diesel ? Math.exp(-t / (tb.flutterTime * 0.35)) : 0.34 + 0.66 * Math.exp(-t / (tb.flutterTime * 0.36));
      this.vigor = fall;   // 1 no comeco, um terco no fim: muda a cor do golpe, nao so a forca
      this.surgeAmp = this.liftP * rise * fall * Math.min(1, this.bov * 5);
    } else {
      this.surgeAmp *= Math.exp(-dt / 0.02); this.gulp = 0; this.inT = 9;
      this.phi *= Math.exp(-dt / 0.03);
    }

    /* ---- pressao no coletor ---- */
    let pT = avail;
    let pTau = 0.10;
    if (this.surging) { pT = this.liftP * avail * this.psi / 0.66; pTau = 0.02; }
    else if (lift && !this.diesel) { pT = 0; pTau = tb.blowdownTime * 0.5; }
    this.spool += (pT - this.spool) * Math.min(1, dt / pTau);
    this.boost = this.spool * tb.maxBoost;
    return 1 + (tb.torqueGain - 1) * this.spool;
  }

  /** ja nasce ligado na lenta, sem partida (troca de motor com o som andando) */
  warmStart() {
    this.ignition = true; this.running = true; this.stalled = false;
    this.rpm = this.eng.idleRpm; this.omega = this.rpm * Math.PI / 30;
    this.idleI = 0.10;
  }

  /** rebocado pelo jogo: chega na hora, ja na marcha certa */
  setTow(m) {
    if (m.speed === null) { this.tow = null; return; }
    const v = m.speed, jump = this.tow === null || Math.abs(v - this.speed) > 8; this.tow = v;
    if (jump) { this.speed = v; this.gear = this.pendingGear = m.gear; this.shiftTimer = 0; this.clutch = 1; this.sync = false; this.running = this.ignition = true; this.stalled = false; }
    else if (m.gear !== this.pendingGear) this.shiftTo(m.gear);
    this.throttleIn = clamp(m.throttle, 0, 1);
  }
  /** batida: o carro perde parte da velocidade de uma vez */
  bump(k) { this.speed *= k; if (this.gear >= 0 && this.clutch > 0.9) this.omega *= k; }

  setControls(c) {
    if (c.throttle !== undefined) this.throttleIn = clamp(c.throttle, 0, 1);
    if (c.brake !== undefined) this.brakeIn = clamp(c.brake, 0, 1);
    if (c.ignition !== undefined) {
      const on = !!c.ignition;
      if (!on) { this.running = false; this.enrich = 0; }
      if (on && !this.ignition) this.stalled = false;
      this.ignition = on;
    }
    if (c.starter !== undefined) {
      if (c.starter && !this.starter) {
        this.crankTime = 0;
        // cada partida demora um pouco diferente: motor nao e metronomo
        this.catchDelay = 0.32 + this.rng.next() * 0.55;
      }
      this.starter = !!c.starter;
    }
    if (c.gear !== undefined) {
      this.shiftTo(c.gear | 0);
    }
  }

  /** carro, quem dirige e o que gira junto com as rodas (kg) */
  mass(d) { return (d.mass + 80) * 1.035; }

  /** quanto o pneu esta cantando, 0..1, e a velocidade da roda que empurra (m/s) */
  get burn() { return this.burning ? clamp((this.wheelSpeed - this.speed) / 7, 0, 1) : 0; }
  get wheelSpeed() { return this.burning && this.gear >= 0 ? this.omega / (this.dtr.gearRatios[this.gear] * this.dtr.finalDrive) * this.dtr.wheelRadius : this.speed; }

  /** forca que segura o carro (N): vento, pneus e freio */
  resist(v, rig) {
    const d = this.dtr, brake = v > 0.02 ? this.brake * d.brakeForce : 0;
    // nos rolos nao ha vento, mas o pneu dobra duas vezes em cima deles
    if (rig && rig.kind === 'dyno') return (v > 0.05 ? rig.loss : 0) + brake * 0.4;
    return 0.5 * 1.2 * d.dragArea * v * Math.abs(v) + (Math.abs(v) > 0.05 ? d.rollResist * (d.mass + 80) * 9.81 : 0) + brake;
  }

  step(dt) {
    const e = this.eng;
    const d = this.dtr;
    const rig = this.rig, rolls = rig && rig.kind === 'dyno', drag0 = rig && rig.kind === 'drag';
    this.time += dt;
    if (drag0) this.pilot(rig);

    /* ---- borboleta: a massa de ar do coletor nao muda instantaneamente ---- */
    this.pedal = this.shiftPedal();
    this.throttle += (this.pedal - this.throttle) * Math.min(1, dt * (this.sync ? 40 : 16));
    this.brake += (this.brakeIn - this.brake) * Math.min(1, dt * 22);

    /* ---- troca de marcha: embreagem desacopla e reacopla ---- */
    if (this.shiftTimer > 0) {
      this.shiftTimer -= dt;
      if (this.shiftTimer <= d.shiftTime * 0.5 && this.pendingGear !== this.gear) {
        this.gear = this.pendingGear;
      }
      if (this.shiftTimer < 0) this.shiftTimer = 0;
    }

    /* ---- governador de marcha lenta (PI na valvula de ar adicional) ---- */
    if (this.running && this.pedal < 0.06) {
      const err = (e.idleRpm - this.rpm) / 1000;
      this.idleI = clamp(this.idleI + err * dt * e.idleKi, -0.25, 0.35);
      // o governador do diesel pode dar debito cheio: por isso ele arranca
      // na lenta, so soltando a embreagem
      this.idleValve = clamp(e.idleAirBase + err * e.idleKp + this.idleI, 0.012, this.diesel ? 0.95 : 0.42);
    } else {
      this.idleI *= Math.exp(-dt * 1.5);
      this.idleValve += (e.idleAirBase - this.idleValve) * Math.min(1, dt * 4);
    }
    /* Motor com comando bravo nao segura lenta parada: ela vagueia. */
    if (e.idleHunt > 0) {
      this.huntN += (this.rng.bi() * 1.7 - this.huntN) * Math.min(1, dt * 3);
      this.idleValve *= 1 + e.idleHunt * this.huntN;
    }

    /* ---- carga de ar efetiva ---- */
    // flutuacao aleatoria minima: nenhuma lenta real e perfeitamente lisa
    const wobble = 1 + 0.02 * this.rng.bi();
    let air = Math.max(this.throttle, this.running ? this.idleValve * wobble : 0.02);
    air = clamp(air, 0, 1);
    // resposta nao linear da borboleta (a maior parte do fluxo abre nos
    // primeiros 40 por cento do curso, como numa borboleta real)
    let airEff = Math.pow(air, 0.62);
    if (this.diesel) {
      /* Diesel nao tem borboleta: o pedal comanda o debito de combustivel,
         e o motor aspira o cilindro cheio sempre. No fim do curso quem age
         e o governador, que tira combustivel aos poucos - o giro encosta e
         fica, em vez de picotar como no corte de faisca. */
      airEff = this.running ? Math.pow(air, 0.85) : 0;
      const over = (this.rpm - e.limiterRpm) / e.governorDroop;
      this.govern += (clamp(1 - over, 0, 1) - this.govern) * Math.min(1, dt * 25);
      airEff *= this.govern;
    }
    this.airCharge = airEff;

    /* ---- turbocompressor ---- */
    const boostMul = this.stepTurbo(dt, airEff);
    this.boostMul = boostMul;

    /* ---- corte de combustivel em desaceleracao = freio motor ---- */
    if (this.running) {
      if (this.pedal < 0.035 && this.rpm > e.idleRpm + e.dfcoBand) this.dfco = true;
      else if (this.pedal > 0.05 || this.rpm < e.idleRpm + 180) {
        // o combustivel volta ja com ar extra: sem isso o giro mergulha e quase morre
        if (this.dfco) this.idleI = 0.16;
        this.dfco = false;
      }
    } else this.dfco = false;

    /* ---- limitador de giro: corte intermitente = batendo no corte ---- */
    if (this.limiterCut > 0) this.limiterCut -= dt;
    if (!this.diesel && this.running && this.rpm > this.activeLimit()) this.limiterCut = e.limiterCutTime;

    this.fuelOn = this.running && !this.dfco && this.limiterCut <= 0;

    /* ---- torques ---- */
    let indicated = 0;
    if (this.fuelOn) {
      indicated = this.torqueAt(this.rpm) * airEff * boostMul * (1 + this.enrich * 0.5);
    }
    if (this.enrich > 0) this.enrich = Math.max(0, this.enrich - dt / e.enrichTime);

    const friction = e.fric0 + e.fric1 * this.rpm + e.fric2 * this.rpm * this.rpm;
    // perda por bombeamento: enorme com borboleta fechada. Este e o termo
    // que produz a retencao (freio motor).
    const pumping = e.pump * this.rpm * (this.diesel ? 1.6 : 2.0 * (1 - 0.86 * airEff) - 0.14)
      * (this.dfco ? 1.5 : 1);

    let starterT = 0;
    if (this.starter && this.ignition) {
      starterT = e.starterTorque * clamp(1 - this.rpm / (e.starterMaxRpm * CRANK), 0, 1);
      this.crankTime += dt;
      if (!this.running && this.crankTime > this.catchDelay && this.rpm > e.catchRpm * CRANK * 0.8) {
        this.running = true;
        this.stalled = false;
        this.enrich = 1;
        this.idleI = 0.12;
      }
    } else {
      this.crankTime = 0;
    }

    /* Arrancando, cada pistao que sobe segura o virabrequim e, passando do
       ponto morto, devolve. E o que faz a partida balancar. */
    this.squeeze = 0;
    if (starterT > 0 && !this.running) {
      const a = (this.crankA = ((this.crankA || 0) + this.omega * dt) % (4 * Math.PI)), wave = Math.sin(a * this.p.cylinders.length * (this.p.engine.cycleDeg === 360 ? 1 : 0.5));
      this.squeeze = wave; starterT *= 1 - this.p.starter.squeeze * wave;
    }
    let Te = indicated - friction - pumping + starterT;

    /* ---- acoplamento com a transmissao ---- */
    const inGear = this.gear >= 0 && this.shiftTimer <= 0;
    if (inGear) {
      const ratio = d.gearRatios[this.gear] * d.finalDrive;
      const omegaClutchSide = (this.speed / d.wheelRadius) * ratio;

      /* Embreagem automatica: faz o que o pe esquerdo faria. Com o carro
         rapido o bastante para a marcha, fica acoplada. Abaixo disso ela
         patina, e abre de vez se o giro ameaca cair da lenta: o motor nao
         morre ao engatar, ao arrancar em segunda nem ao frear ate parar. */
      const sideRpm = omegaClutchSide * 60 / (2 * Math.PI);
      /* Largada com o pe embaixo: ela morde aos poucos e nao deixa o giro
         despencar. Soltar de uma vez afogaria o motor, e o turbo junto. */
      const launch = drag0 ? rig.launch : this.launchRpm, room = launch - e.idleRpm;
      /* Trocando de marcha andando nao ha largada: o giro ja esta perto, e
         ela fecha de uma vez. O motor que sobrou de giro da o tranco. */
      const snap = this.sync && sideRpm > e.idleRpm * 1.1;
      if (this.sync && (!snap || (this.syncT += dt) > 0.5)) this.sync = false;
      const engTarget = drag0 && !rig.go ? 0
        : snap ? 1
        : !rolls && this.slip !== 0 && (this.gear === 0 || this.speed < 4) && this.throttleIn > 0.35 && sideRpm < launch * 0.92 && room > 300 ? clamp((this.rpm - e.idleRpm - 0.5 * room) / (0.42 * room), 0, 1)
          : (sideRpm > e.idleRpm * 0.88 || this.rpm > e.idleRpm + 900) ? 1
            : clamp((this.rpm - e.idleRpm * 0.93) / 900, 0, 1);
      this.clutch += (engTarget - this.clutch) * Math.min(1, dt * (engTarget < this.clutch ? 30 : snap ? 40 : 9));

      // vento, rolamento e freio -> torque resistente no virabrequim
      const v = this.speed, mass = rolls ? rig.mass : this.mass(d);
      const Tload = this.resist(v, rig) * d.wheelRadius / (ratio * d.efficiency);

      /* Inercia do carro refletida ao virabrequim. A transmissao cobra a parte
         dela quando o motor empurra; na retencao quem empurra e o carro. */
      const Jv = Math.max(0.02, (mass * d.wheelRadius * d.wheelRadius) / (ratio * ratio) / (Te > Tload ? d.efficiency : 1));

      /* ---- o que o pneu aceita ----
         Acima disso a roda patinaria. Quem segura e o controle de tracao, ou
         o pe de quem dirige: a forca fica no limite do pneu e o giro sobe no
         passo do carro. */
      const Tgrip = rolls ? 1e9 : d.grip * mass * 9.81 * d.wheelRadius / (ratio * d.efficiency);

      this.slip = this.omega - omegaClutchSide;
      const capacity = this.clutch * d.clutchCapacity;
      const Tclutch = Math.min(Tgrip, capacity * Math.tanh(this.slip * 1.6));
      const want = Te;

      if (this.dump) { this.dump = false; if (this.throttleIn > 0.4 && this.slip > 0) { if (!this.burning) { this.hold = 0.95; this.burnT = 0; } this.burning = true; } }
      if (this.burning) {
        /* ---- pneu cantando ----
           A embreagem ja fechou: motor e roda giram juntos la em cima, e o
           carro so recebe o atrito do pneu arrastando, menor que o do pneu
           agarrado. O motor briga com esse atrito; sobrando torque, o pe
           segura o giro pouco antes do corte. Acaba quando o carro alcanca
           a roda, ou quando o motor perde a briga e a embreagem volta a
           patinar. */
        this.clutch += (1 - this.clutch) * Math.min(1, dt * 60);
        this.rub += (this.rng.bi() * 0.9 - this.rub) * Math.min(1, dt * 9);
        const part = clamp(this.slip / Math.max(1, this.omega) / 0.3, 0, 1);
        const Ttyre = Tgrip * (1 - 0.26 * part) * (1 + 0.5 * this.rub);
        const J = e.inertia + (d.drive === 'integral' ? 5.2 : 2.6) / (ratio * ratio);
        // quem tem motor sobrando segura perto do corte; quem tem pouco cede. E todo pe vai dosando, ate agarrar
        this.burnT += dt; this.hold += (clamp(0.22 + 0.50 * want / Math.max(1, Ttyre), 0.78, 0.95) - 0.08 * Math.max(0, this.burnT - 0.9) - this.hold) * Math.min(1, dt * 1.6);
        const top = Math.min(e.limiterRpm * this.hold * (1 + 0.55 * this.rub), this.activeLimit()) * Math.PI / 30;
        if (this.omega > top * 0.94) Te = Math.min(Te, Ttyre + J * (top - this.omega) * 12);
        this.omega = Math.max(0, this.omega + (Te - Ttyre) / J * dt);
        const omegaV = Math.max(0, omegaClutchSide + (Ttyre - Tload) / Jv * dt);
        this.speed = (omegaV / ratio) * d.wheelRadius;
        this.slip = this.omega - omegaV;
        if (this.slip <= omegaV * 0.01) { this.omega = omegaV; this.slip = 0; this.clutch = 1; this.burning = false; }
        else if (this.omega < launch * Math.PI / 30) this.burning = false;
      } else if (this.clutch > 0.985 && Math.abs(this.slip) < 1.2) {
        // acoplada: inercia unica
        const Jtot = e.inertia + Jv;
        Te = Math.min(Te, (Tgrip * Jtot - e.inertia * Tload) / Jv);
        let Tb = 0;
        if (rolls && (rig.hold || rig.sweep)) {
          const rate = rig.hold ? (rig.hold - this.rpm) * 4 : rig.sweep;   // rpm/s
          this.brakeT += (Math.max(0, Te - Tload - rate * Math.PI / 30 * Jtot) - this.brakeT) * Math.min(1, dt * 30);
          Tb = this.brakeT;
        } else this.brakeT = 0;
        this.omega += (Te - Tload - Tb) / Jtot * dt;
        if (this.omega < 0) this.omega = 0;
        this.speed = (this.omega / ratio) * d.wheelRadius;
        this.slip = 0; this.sync = false;
      } else {
        /* Largada: ate o carro alcancar o giro, a embreagem patina e o motor
           nao pode disparar. O pe (ou o controle de largada) segura. */
        const top = launch * Math.PI / 30;
        if (omegaClutchSide < top && this.omega > top && this.clutch > 0.3) Te = Math.min(Te, Tclutch + e.inertia * (top - this.omega) * 9);
        // pe de volta antes de acoplar: o giro so pode descer ate o da marcha
        if (snap && this.slip > 0) Te = Math.min(Te, 0.3 * Tclutch);
        this.omega += (Te - Tclutch) / e.inertia * dt;
        let omegaV = omegaClutchSide + (Tclutch - Tload) / Jv * dt;
        if (omegaV < 0) omegaV = 0;
        this.speed = (omegaV / ratio) * d.wheelRadius;
        if (this.omega < 0) this.omega = 0;
        // os dois lados se cruzaram: acoplou
        if (snap && this.clutch > 0.4 && this.slip * (this.omega - omegaV) <= 0) { this.omega = omegaV; this.clutch = 1; this.slip = 0; this.sync = false; }
      }
      this.spin += ((want > 1 ? clamp(1 - Te / want, 0, 1) : 0) - this.spin) * Math.min(1, dt * 20);
      this.load = clamp(Math.abs(Tload) / 180, 0, 1);
    } else {
      // neutro ou embreagem aberta: o motor gira livre
      this.clutch += (0 - this.clutch) * Math.min(1, dt * 12);
      this.omega += Te / e.inertia * dt;
      if (this.omega < 0) this.omega = 0;
      this.slip = 0; this.spin = 0; this.brakeT = 0; this.burning = false;
      this.load = 0;
      const v = this.speed;
      this.speed = v > 0.02 ? Math.max(0, v - this.resist(v, rig) / (rolls ? rig.mass : this.mass(d)) * dt) : 0;
    }
    /* carro rival do street view: quem decide a velocidade e o jogo, e o motor
       gira no que a marcha manda */
    if (this.tow !== null) {
      this.speed += (this.tow - this.speed) * Math.min(1, dt * 14);
      if (inGear && this.clutch > 0.9) this.omega = Math.max(e.idleRpm * 0.9 * Math.PI / 30, this.speed / d.wheelRadius * d.gearRatios[this.gear] * d.finalDrive);
    }
    this.lastTorque = Te;
    this.dist += this.speed * dt;

    this.rpm = this.omega * 60 / (2 * Math.PI);
    this.clutchFeel += ((this.gear < 0 ? 1 : this.clutch) - this.clutchFeel) * Math.min(1, dt * 40);

    /* ---- motor morre ---- */
    // enquanto o motor de partida gira, ou durante o enriquecimento inicial,
    // o motor ainda nao "afogou": nao pode morrer nesse intervalo
    if (this.running && this.rpm < e.stallRpm && !this.starter && this.enrich < 0.7) {
      this.running = false;
      this.stalled = true;
      this.enrich = 0;
    }
    if (this.rpm < 0.5 && !this.starter) { this.rpm = 0; this.omega = 0; }
  }
}

const MAX_DELAY = 4096;

/* Corte de giro (ver render): rapidez do corte, forca da primeira queima
   que volta, estalo por corte e agudo extra na ponteira. */
const CUT_K = 1 - Math.exp(-1 / (0.0022 * SR));
const RELIGHT_K = Math.exp(-1 / (0.030 * SR));
const RUMBLE_REF = -32, POP_GAIN = 0.31, START_GAIN = 0.056;
const CUT_KICK = 0.70, CUT_TAP = 0.42, CUT_OPEN = 2.8;

/* -----------------------------------------------------------------
 * Uma linha de escapamento: juncao do coletor -> tubo -> abafador ->
 * ponteira. Um motor pode ter uma (coletor unico) ou duas (V8 com
 * escapamento duplo). Sao justamente as duas linhas separadas que
 * produzem o ronco irregular de V8 crossplane: cada bancada recebe
 * pulsos com espacamento 90-180-180-270 graus, e nao a cada 90.
 * ----------------------------------------------------------------- */
class ExhaustBank {
  constructor() {
    this.fw = new DelayLine(MAX_DELAY);
    this.bw = new DelayLine(MAX_DELAY);
    // trecho depois do cruzamento, quando a montagem tem um (ver CRUZAMENTO)
    this.fw2 = new DelayLine(MAX_DELAY);
    this.bw2 = new DelayLine(MAX_DELAY);
    this.arm = new DelayLine(256);      // o tubo que liga as duas linhas no H
    this.len1 = 50; this.len2 = 50;
    this.octHp = new HP1(180); this.loud = 0;   // oitava da onda forte (ver render)
    this.flapLp = new LP1(700);         // o que passa com a valvula fechada
    this.mufCh = new DelayLine(MAX_DELAY);
    this.ap1 = new AllPass(47, 0.45);
    this.ap2 = new AllPass(31, 0.35);
    this.damp = new LP1(3000);
    this.mufLp = new LP1(1300);
    this.outLp = new LP1(2200);
    this.radHp = new HP1(90);
    this.turbineLp = new LP1(900);
    this.airHp = new HP1(700); this.airHp2 = new HP1(500);
    this.front = new DelayLine(128);   // onda empinada (ver render)
    this.peak = 0;
    this.cyls = [];
    this.bark = [];
    this.len = 100;
    this.mufLen = 40;
    this.share = 1;
    this.side = -1;
    this.rad = 0;
  }
  reset() {
    this.fw.clear(); this.bw.clear(); this.mufCh.clear();
    this.fw2.clear(); this.bw2.clear(); this.arm.clear(); this.flapLp.reset(); this.octHp.reset(); this.loud = 0;
    if (this.pairs) for (const g of this.pairs) { g.fw.clear(); g.bw.clear(); }
    this.ap1.reset(); this.ap2.reset();
    this.damp.reset(); this.mufLp.reset(); this.outLp.reset();
    this.radHp.reset(); this.turbineLp.reset();
    this.front.clear(); this.peak = 0; this.airHp.reset(); this.airHp2.reset();
    for (const k of this.bark) k.bq.reset();
    this.rad = 0;
  }
}

/* =================================================================
 * TURBO
 * -----------------------------------------------------------------
 * Cada parte copia a forma medida em gravacao real, banda por banda no
 * tempo. O que as medidas ensinaram, e que a intuicao erra:
 *
 *  ENCHENDO - quem manda e o ASSOBIO do compressor, e ele e MUITO agudo:
 *    num Evo X varre de 7-8 kHz ate 13 kHz enquanto a pressao sobe. O ar
 *    fica por baixo; na frente, soava como vento soprado.
 *
 *  VALVULA - sopro curto na abertura, ressonancias fixas do corpo da valvula
 *    (2,8 / 4,7 / 6,2 kHz no Evo X) e o assobio despencando por cima.
 *    A tabela JET (media de cinco alivios de um Subaru GC8) da a cor do ar.
 *
 *  Assobio NAO e seno. Na gravacao a nota esta mergulhada em sopro estreito:
 *    cai so 10 dB a 50 Hz do centro e 17 dB a 400 Hz. Nota limpa, com
 *    harmonico, soa como chip de videogame (ver Whistle).
 *
 *  "STUTUTU" - cada golpe e quase uma NOTA grave: o refluxo faz o duto
 *    ressoar perto de 560 Hz, 20 a 30 dB acima do resto, e a nota cai
 *    golpe a golpe (560, 517, 474, 431, 388) conforme a pressao acaba. O
 *    ar agudo por cima mal e picotado. O ritmo vem de stepTurbo(). (2JZ)
 * ================================================================= */
const TAU = 2 * Math.PI;

const JET_HZ = [500, 900, 1500, 2500, 4200, 7000, 11000];
const JET = [   // dB por banda, de 0 a 100% do evento em passos de 1/8
  [-25, -25, -20, -16, -20, -19, -17],
  [-40, -31, -19, -11, -7, -4, -2],
  [-55, -32, -19, -12, -8, -4, -4],
  [-55, -41, -21, -14, -11, -9, -8],
  [-60, -55, -24, -16, -14, -13, -11],
  [-60, -55, -26, -18, -15, -16, -14],
  [-60, -60, -31, -20, -19, -20, -20],
  [-60, -60, -38, -22, -24, -24, -26],
  [-70, -70, -55, -46, -45, -40, -36]
].map((row) => row.map((db) => Math.pow(10, db / 20)));

/* Equilibrio entre AR e ASSOBIO. Mais assobio: suba SING_GAIN (enchendo) e
   SEAT_GAIN (valvula). Mais sopro: suba os de ar. */
const SING_GAIN = 0.110, AIR_GAIN = 0.024, HUFF_GAIN = 0.20;
const SEAT_GAIN = 0.190, BODY_GAIN = 0.16, JET_HOLD = 0.10, JET_PUFF = 0.30;
const PUFF_K = Math.exp(-1 / (0.045 * SR));
const TU_GAIN = 0.85, TU_DRIVE = 4.5, TU_BIAS = 0.75, U_GAIN = 0.10, ESS_GAIN = 0.60;   // as vozes do stututu: "u", "i" e "s"
const PSH_GAIN = 0.60;   // o "pshhh" do modo flutter: o espirro da valvula e o fio de assobio atras dos golpes
const BODY_HZ = [2800, 4700, 6200], BODY = [0.2, 0.6, 1];

/** Ruido lento de variancia 1: move a nota sem nunca repetir o caminho. */
class SlowNoise {
  constructor(rng, hz) {
    this.rng = rng; this.lp = new LP1(hz);
    this.k = Math.sqrt(3 * (2 - this.lp.a) / this.lp.a);
  }
  reset() { this.lp.reset(); }
  next() { return this.lp.process(this.rng.bi()) * this.k; }
}

/**
 * Assobio de ar: um fio de nota dentro de sopro estreito, em duas larguras.
 * O sopro largo e diferente em cada ouvido, como num som que sai de uma peca
 * grande, e nao de um ponto.
 */
class Whistle {
  constructor(rng) {
    this.wob = new SlowNoise(rng, 5); this.jit = new SlowNoise(rng, 45);
    this.near = [new SlowNoise(rng, 70), new SlowNoise(rng, 70)];
    this.wide = [0, 1, 2, 3].map(() => new SlowNoise(rng, 330));
    this.ph = 0; this.L = 0; this.R = 0;
  }
  reset() {
    this.ph = 0; this.L = 0; this.R = 0;
    for (const n of [this.wob, this.jit, ...this.near, ...this.wide]) n.reset();
  }
  /** air: quanto sopro largo em volta da nota */
  process(hz, air) {
    this.ph += hz * (1 + 0.0014 * this.wob.next() + 0.0005 * this.jit.next()) * INV_SR;
    this.ph -= Math.floor(this.ph);
    const c = Math.cos(TAU * this.ph), q = Math.sin(TAU * this.ph), w = this.wide;
    const core = c * (0.62 + 0.30 * this.near[0].next()) + q * 0.30 * this.near[1].next();
    this.L = core + air * (c * w[0].next() + q * w[1].next());
    this.R = core + air * (c * w[2].next() + q * w[3].next());
  }
}

class TurboVoice {
  constructor(seed) {
    this.rng = new Rng(seed);
    this.on = false;
    this.L = 0; this.R = 0; this.exh = 0;
    const two = (f) => [f(), f()];
    this.huff = new Biquad();
    this.airHp = two(() => new HP1(480));
    this.airLp = two(() => new LP1(9000));
    this.jetBq = JET_HZ.map((hz, k) => two(() => {
      const b = new Biquad(); b.bandpass(hz, k < 2 ? 1.6 : 1.5); return b;
    }));
    this.jetG = new Float32Array(JET_HZ.length);
    this.jetT = new Float32Array(JET_HZ.length);
    this.far = two(() => new LP1(8500));
    this.tu = two(() => new Biquad()); this.tuVoice = new Whistle(this.rng); this.tuEnv = new LP1(160); this.thread = new Whistle(this.rng); this.kSlow = 1 - Math.exp(-1 / (0.030 * SR)); this.ess = [0, 1, 2].map(() => new PinkNoise(this.rng)); this.essMid = two(() => new Biquad()); this.essHp = two(() => new HP1(6200)); this.essLp = two(() => new LP1(11000));
    this.revT = new LP1(45); this.revS = new LP1(19); this.revS2 = new LP1(48);
    this.slowA = new LP1(9); this.exhHp = new HP1(1300); this.exhLp = new LP1(7000);
    this.wheel = two(() => new Whistle(this.rng));
    this.seat = new Whistle(this.rng);
    this.body = BODY_HZ.map(() => two(() => new Biquad()));
    this.k = 1 - Math.exp(-1 / (0.006 * SR));
    this.zero();
  }

  zero() {
    this.g = { air: 0, huff: 0, hiss: 0, flut: 0, valve: 0, sing: 0, seat: 0, pipe: 0 };
    this.t = { air: 0, huff: 0, hiss: 0, flut: 0, valve: 0, sing: 0, seat: 0, pipe: 0 };
    this.fv = 0; this.fvT = 0; this.puff = 0; this.pSlow = 0; this.fade = 1;
    this.f1 = 0; this.f1T = 0; this.back = 0; this.phiOut = 0; this.tuHz = 285; this.essUp = 1; this.fade2 = 1; this.kTu = TU_GAIN; this.kEss = ESS_GAIN; this.jetT.fill(0); this.jetG.fill(0);
  }

  reset() {
    for (const v of Object.values(this)) {
      for (const f of Array.isArray(v) ? v.flat() : [v]) if (f && f !== this && typeof f.reset === 'function') f.reset();
    }
    this.zero();
  }

  configure(tb, harshness) {
    this.on = !!(tb && tb.enabled);
    if (!this.on) return;
    this.tb = tb;
    this.huff.bandpass(tb.huffHz, 0.9);
    // o sopro e peito, nao apito: acima de 3 kHz so passa um fio de ar
    for (const f of this.airLp) f.setHz(clamp(5600 * harshness, 1800, 12000));
    for (const f of this.far) f.setHz(clamp(14000 * harshness, 4000, 20000));
    this.twin = tb.count > 1;
    // turbo maior, valvula maior: tudo desce junto com o assobio das pas
    this.bovHz = tb.bovHz || tb.whistleHz * 1.08;
    const size = clamp(tb.whistleHz / 11000, 0.7, 1.15);
    this.body.forEach((ch, b) => ch.forEach((f, c) => f.bandpass(BODY_HZ[b] * size * (c ? 1.02 : 1), 9)));
  }

  /** alvos de controle, uma vez por bloco de fisica */
  block(phys) {
    const tb = this.tb, t = this.t, r = phys.rotor, P = phys.spool, r2 = r * r;
    /* O giro do motor ainda empurra a nota um pouco para cima com a pressao
       ja estabilizada, porque o compressor precisa mover mais ar. */
    const span = Math.max(500, phys.eng.limiterRpm - tb.fullRpm);
    this.f1T = r * tb.whistleHz * (1 + 0.04 * P * clamp((phys.rpm - tb.fullRpm) / span, 0, 1));
    // acima de ~14 kHz a linha das pas some no ar
    const roll = clamp((16000 - this.f1T) / 3500, 0, 1);
    t.air = tb.whooshLevel * (0.06 * r2 + 0.94 * Math.pow(P, 1.2)) * AIR_GAIN;
    t.huff = tb.whooshLevel * (0.10 * r2 + 0.90 * Math.pow(P, 1.1)) * HUFF_GAIN;

    /* Enquanto a pressao SOBE o assobio vem para a frente; cheio, recua e
       deixa o escape mandar. */
    this.pSlow += (P - this.pSlow) * (1 - Math.exp(-PHYS_SUB / (0.35 * SR)));
    const up = clamp((P - this.pSlow) * 4, 0, 1);
    t.sing = tb.whistleLevel * r * (0.02 + 0.98 * Math.pow(P, 0.8)) * (0.45 + 0.55 * up) * SING_GAIN * roll;
    t.hiss = tb.turbineLevel * r2 * (0.3 + 0.7 * phys.airCharge);

    // valvula: percorre a tabela medida; menos pressao = comeca mais adiante
    t.valve = phys.valveOpen;
    if (t.valve > 0) {
      // pisou de novo: vent zera de uma vez e quem fecha suave e a valvula
      this.fade = phys.vent > 0 ? phys.vent : this.fade;
      // a tabela para antes do fim dela (la a valvula do GC8 ja fechou): o resto e a cauda
      const u = clamp((1 - phys.liftP) * 0.35 + (1 - phys.bov), 0, 0.84) * (JET.length - 1);
      const i = Math.min(JET.length - 2, u | 0), f = u - i;
      for (let k = 0; k < JET_HZ.length; k++) this.jetT[k] = JET[i][k] * (1 - f) + JET[i + 1][k] * f;
      /* O assobio despenca com a velocidade do jato, que vai com a raiz da
         pressao, e a mola fechando puxa a nota mais para baixo ainda. */
      const u2 = Math.sqrt(clamp(phys.jetP, 0, 1));
      this.fvT = this.bovHz * (0.52 + 0.48 * u2) * (0.86 + 0.14 * phys.bov);
      t.seat = t.valve * tb.bovLevel * Math.pow(u2, 1.3) * (0.35 + 0.65 * phys.bov);
      const psh = this.fade * (phys.reliefMode === 'flutter' ? PSH_GAIN : 1);
      t.valve *= psh; t.seat *= psh;
      if (this.puff === 0) { this.puff = 1; this.fv = this.fvT; }
    } else { t.seat = 0; this.puff = 0; }

    // stututu: tres vozes, uma na frente (ver tick)
    t.pipe = 0; t.flut = phys.surgeAmp * tb.flutterLevel; const live = phys.surgeAmp > 1e-4;
    if (t.flut > 1e-4) {
      /* A nota do "u" no R34, golpe a golpe: 600, 480, 400, 340, 290... 240 Hz.
         Entra aguda, vai engrossando, e dentro de cada golpe ainda escorrega. */
      const v = phys.vigor, slide = Math.exp(-Math.max(0, phys.bovT - 0.08) / (0.20 * tb.flutterTime)), hz = this.tuHz = tb.cooHz * (0.42 + 0.72 * slide) * (1 + 0.25 * (phys.beat - 1)) * (1.09 - 0.17 * clamp(phys.inT / 0.060, 0, 1));
      this.tu[0].bandpass(hz * 1.02, 5); this.tu[1].bandpass(hz * 2.5, 1.6);
      const size = clamp(tb.cooHz / 570, 0.55, 1.15); for (const f of this.essMid) f.bandpass(size * (1500 + 2100 * v), 0.95); for (const f of this.essHp) f.setHz(size * (1300 + 4300 * v)); for (const f of this.essLp) f.setHz(size * (2600 + 7000 * v));
      /* O assobio nao acompanha os golpes: e um fio continuo, como o da valvula,
         que desce e some. Desce para onde o ouvido e mais sensivel, por isso
         recua mais depressa que o "u". Ele toma o lugar do assobio normal, que
         balancaria com a pressao. */
      t.pipe = phys.liftP * tb.flutterLevel * Math.pow(v, 1.6) * Math.min(1, phys.bov * 4) * U_GAIN * PSH_GAIN * (phys.diesel ? 0.55 : 1); t.sing = 0;
      this.essUp = Math.pow(v, 0.72); this.fade2 = Math.pow(v, 0.55);   // o rasgo comprime: sem isto o fim nao fraqueja
    }
    const rough = phys.diesel ? 0.55 : 1; this.kTu = TU_GAIN; this.kEss = ESS_GAIN * rough;
    this.phiIn = live ? clamp(-phys.phi / 0.28, 0, 1.2) : 0; this.phiOut = live ? phys.gulp : 0;
  }

  tick(exGate, inGate) {
    const k = this.k, t = this.t, g = this.g, rng = this.rng, tb = this.tb;
    g.air += (t.air - g.air) * k; g.huff += (t.huff - g.huff) * k;
    g.hiss += (t.hiss - g.hiss) * k;
    g.flut += (t.flut - g.flut) * k; g.valve += (t.valve - g.valve) * k;
    g.sing += (t.sing - g.sing) * k; g.seat += (t.seat - g.seat) * k;
    this.f1 += (this.f1T - this.f1) * k;
    this.fv += (this.fvT - this.fv) * k;

    const nm = rng.bi(), nl = rng.bi(), nr = rng.bi();
    const nL = nm * 0.6 + nl * 0.8, nR = nm * 0.6 + nr * 0.8;
    const sway = 1 + 0.25 * clamp(this.slowA.process(nr) * 48, -1.5, 1.5);
    let l = 0, r = 0;

    /* refluxo no compressor: `e` e a virada rapida, `late` chega depois */
    const e = this.revT.process(this.phiIn || 0), late = this.revS2.process(this.revS.process(this.phiIn || 0));

    /* ---- ar entrando ---- */
    const pulse = (0.70 + 0.55 * inGate) * sway * (1 - 0.35 * Math.min(1, e));
    if (g.huff > 1e-6) {
      const h = this.huff.process(nm) * g.huff * pulse;
      l += h + this.airLp[0].process(this.airHp[0].process(nL)) * g.air * pulse;
      r += h + this.airLp[1].process(this.airHp[1].process(nR)) * g.air * pulse;
    }

    /* ---- assobio do compressor, balancando com os pulsos que o tocam ---- */
    if (g.sing > 1e-6) {
      const a = g.sing * (1 - 0.6 * Math.min(1, e)) * (0.75 + 0.5 * exGate) * sway;
      const w = this.wheel[0]; w.process(this.f1, 0.46);
      l += w.L * a; r += w.R * a;
      if (this.twin) {   // dois eixos, cada um no seu giro
        const z = this.wheel[1]; z.process(this.f1 * 1.017, 0.46);
        l += z.R * a * 0.5; r += z.L * a * 0.8;
      }
    }

    /* ---- stututu ----
       Medido num R34 (RB26). Parece alguem falando porque e feito como fala:
         "u"  a voz. O ar volta a entrar e o duto canta, com harmonicos; a nota
              cai de 600 para 240 Hz ao longo dos golpes. E o que manda;
         "i"  o rotor assobia ao fundo, continuo, e desce uma oitava (5,5 para
              2,7 kHz);
         "s"  o ar escapando pelas pas. Na frente, vira hi-hat: fica atras. */
    if (g.flut > 1e-5) {
      /* Nota limpa com harmonico soa a videogame: aqui o tom (Whistle) ja vem com
         sopro dentro, e os dois juntos sao empurrados ate rasgar. A forca do
         golpe decide quanto: rasga no comeco e amacia no fim. */
      const tuA = this.tuEnv.process(this.phiOut) * g.flut * this.kTu, V = this.tuVoice; V.process(this.tuHz, 0.26);
      const x = (V.L + V.R) * 0.5 * tuA + this.tu[0].process(nm * tuA) * 1.5, tu = (Math.tanh(x * TU_DRIVE + TU_BIAS * Math.min(1, tuA * 2)) - Math.tanh(TU_BIAS * Math.min(1, tuA * 2))) / TU_DRIVE * 2.6 * this.fade2 + this.tu[1].process(nl * tuA) * 0.30;

      const m = this.ess[0].process() * 0.72, a = m + this.ess[1].process() * 0.70, b = m + this.ess[2].process() * 0.70, E = g.flut * this.kEss * this.essUp, eM = Math.pow(e, 1.2) * E * 1.25, eH = Math.pow(late, 1.3) * E;
      l += tu + this.essMid[0].process(a) * eM + this.essLp[0].process(this.essHp[0].process(a)) * eH;
      r += tu + this.essMid[1].process(b) * eM + this.essLp[1].process(this.essHp[1].process(b)) * eH;
    } else this.tuEnv.reset();
    g.pipe += (t.pipe - g.pipe) * this.kSlow;
    if (g.pipe > 1e-5) { const w = this.thread; w.process(this.f1, 0.60); l += w.L * g.pipe; r += w.R * g.pipe; }

    /* ---- valvula de alivio ---- */
    if (g.valve > 1e-4) {
      let jl = 0, jr = 0;
      for (let b = 0; b < this.jetG.length; b++) {
        const w = this.jetG[b] += (this.jetT[b] - this.jetG[b]) * k;
        jl += this.jetBq[b][0].process(nL) * w; jr += this.jetBq[b][1].process(nR) * w;
      }
      // o ar so aparece na abertura; depois quem carrega o alivio e a nota
      if (this.puff > 1e-3) this.puff *= PUFF_K;
      const v = g.valve * tb.bovLevel * (JET_HOLD + JET_PUFF * this.puff) * sway;
      this.seat.process(this.fv, 0.60);
      let bl = 0, br = 0;   // corpo da valvula tocando
      for (let b = 0; b < BODY.length; b++) {
        bl += this.body[b][0].process(nL) * BODY[b]; br += this.body[b][1].process(nR) * BODY[b];
      }
      l += this.far[0].process(jl) * v + (this.seat.L * SEAT_GAIN + bl * BODY_GAIN) * g.seat;
      r += this.far[1].process(jr) * v + (this.seat.R * SEAT_GAIN + br * BODY_GAIN) * g.seat;
    } else this.jetG.fill(0);

    // sibilo da turbina: sai pela ponteira, junto com os pulsos
    this.exh = this.exhLp.process(this.exhHp.process(nL)) * g.hiss * (0.10 + 0.90 * exGate) * 0.06;
    this.L = l; this.R = r;
  }
}

/* =================================================================
 * ESTOURO NO ESCAPE
 * -----------------------------------------------------------------
 * Medido em 14 gravacoes de carros estalando (350Z, GT-R, RX-7, Evo, STi,
 * F-Type...). O que elas mostram, e que um sopro de ruido nao tem:
 *
 *  FORMA - varios picos secos nos primeiros 5 a 10 ms (a onda de choque e os
 *    rebotes dela na ponteira) e, atras, um baque grave SEM NOTA. Feito com
 *    senoide morrendo, o grave virava bumbo de sintetizador ("tuuum"): aqui
 *    ele e ruido abafado, e nada ressoa abaixo de 450 Hz.
 *  COR - quase plana de 63 Hz a 1 kHz, caindo dai para cima. Tem corpo.
 *  FORCA - varia mais de 12 dB: muitos estalinhos, alguns estouros.
 *  RITMO - em rajada: um estouro chama outro, e depois ha silencio.
 *
 * A chama estala na PONTEIRA, entao o som sai dali direto. So uma parte
 * entra no cano, para ele responder junto.
 * ================================================================= */
const POP_MODES = [   // o quebrado do estalo: [Hz, queda em ms, peso]
  [840, 4.0, 0.42], [1520, 3.4, 0.42]
];
/* O corpo: ruido em oito faixas largas, cada uma com a queda medida.
   [Hz, queda do estalo em ms, peso, queda da cauda em ms, peso da cauda] */
const POP_BANDS = [
  [63, 13.1, 0.00576, 40, 0.0965],
  [127, 4.03, 0.372, 40, 0.00378],
  [252, 13.7, 0.149, 26, 0.00246],
  [502, 3.45, 0.132, 22, 0.00095],
  [996, 7.24, 0.0288, 20, 0.00075],
  [1979, 12, 0.0256, 18, 0.000504],
  [3959, 5.82, 0.0194, 16, 0.00035],
  [7848, 10.3, 0.0014, 14, 0.00035]
];
const POP_N = POP_MODES.length, POP_B = POP_BANDS.length;
class PopVoice {
  constructor(seed) {
    this.rng = new Rng(seed); this.v = [];
    const arr = (n) => new Float64Array(n);
    for (let i = 0; i < 6; i++) {
      this.v.push({ on: 0, t: 0, k: 0, pan: 0.5, n: 0, sh: 0, hold: 0, spikes: arr(16),
        re: arr(POP_N), im: arr(POP_N), c: arr(POP_N), s: arr(POP_N),
        a1: arr(POP_B), a2: arr(POP_B), a3: arr(POP_B), z1: arr(POP_B), z2: arr(POP_B),
        e: arr(POP_B), d: arr(POP_B), e2: arr(POP_B), d2: arr(POP_B) });
    }
    this.i = 0; this.L = 0; this.R = 0; this.core = 0; this.lpL = new LP1(9000); this.lpR = new LP1(9000); this.hpL = new HP1(38); this.hpR = new HP1(38);
    this.pipe = 1; this.two = false; this.mute = 0; this.snap = 1;
  }
  reset() {
    for (const v of this.v) { v.on = 0; v.re.fill(0); v.im.fill(0); v.z1.fill(0); v.z2.fill(0); v.e.fill(0); v.e2.fill(0); v.sh = 0; }
    this.L = this.R = this.core = 0; this.lpL.reset(); this.lpR.reset(); this.hpL.reset(); this.hpR.reset();
  }
  configure(p, muffler, harshness) {
    const x = p.exhaust;
    this.pipe = clamp(Math.pow(2.6 / x.mainPipeLength, 0.35), 0.78, 1.3);   // cano comprido, corpo mais surdo
    this.two = (x.banks | 0) > 1; this.mute = clamp(muffler, 0, 1); this.snap = p.backfire.decayMs / 3.3;
    const hz = clamp((8500 - 5800 * this.mute) * harshness, 1800, 15000); this.lpL.setHz(hz); this.lpR.setHz(hz);
  }
  /** a: forca (1 = um estouro cheio). dull: 0 = seco, 1 = surdo, so o corpo, sem o estalo */
  fire(a, dull = 0) {
    const r = this.rng, v = this.v[this.i]; this.i = (this.i + 1) % this.v.length;
    const big = clamp(a, 0, 1.6), size = this.pipe * (0.82 + 0.36 * r.next()) * (1.18 - 0.18 * big), ms = 0.001 * SR;
    v.on = 1; v.t = 0; v.k = a * (1 - 0.55 * this.mute); v.pan = this.two ? (r.next() < 0.5 ? 0.24 : 0.76) : 0.42 + 0.16 * r.next();
    for (let m = 0; m < POP_N; m++) {
      const [hz, q, g] = POP_MODES[m], w = TAU * hz * size * (0.86 + 0.28 * r.next()) * INV_SR, d = Math.exp(-1 / (q * (0.75 + 0.5 * r.next()) * ms));
      v.c[m] = Math.cos(w) * d; v.s[m] = Math.sin(w) * d;
      v.im[m] += g * (1 - 0.6 * dull) * (0.7 + 0.6 * r.next()) * (r.next() < 0.5 ? -1 : 1);
    }
    /* Faixa larga (Q 0,8) nao toca nota. O filtro ja nasce carregado, com
       sinal sorteado: o grave bate JUNTO com o estalo, e nao depois dele. */
    for (let b = 0; b < POP_B; b++) {
      const [hz, q, g, q2, g2] = POP_BANDS[b], w = Math.tan(Math.PI * Math.min(0.42, hz * size * (0.85 + 0.3 * r.next()) * INV_SR)), k = 1.25;
      const low = b < 4 ? 0.40 + 0.60 * big : 1, amp = low * (0.72 + 0.56 * r.next()) * Math.sqrt(9000 / hz) * (b > 3 ? 1 - 0.72 * dull : 1 + 0.35 * dull);   // estalo pequeno e quase so agudo
      v.a1[b] = 1 / (1 + w * (w + k)); v.a2[b] = w * v.a1[b]; v.a3[b] = w * v.a2[b];
      const z = (r.next() < 0.5 ? -1 : 1) * amp * g * Math.sqrt(w) * 0.5; v.z1[b] += z; v.z2[b] += z * r.bi();
      v.e[b] = amp * g; v.d[b] = Math.exp(-1 / (q * (0.75 + 0.5 * r.next()) * ms));
      v.e2[b] = amp * g2; v.d2[b] = Math.exp(-1 / (q2 * (0.75 + 0.5 * r.next()) * ms));
    }
    v.hold = (0.2 + 3 * r.next() * big) * ms;          // quanto a parte forte se segura
    // a frente de choque e seus rebotes: cada vez mais fracos e espacados
    v.n = 3 + ((r.next() * 4) | 0); let t = 0, g = 1;
    for (let q = 0; q < v.n; q++) { v.spikes[q * 2] = t; v.spikes[q * 2 + 1] = g * (1 - 0.85 * dull) * (q % 2 ? -1 : 1); t += (0.55 + 1.7 * r.next()) * ms * this.snap; g *= 0.55 + 0.30 * r.next(); }
  }
  tick() {
    let l = 0, r = 0, core = 0;
    for (const v of this.v) {
      if (!v.on) continue;
      let y = 0, body = 0;
      for (let m = 0; m < POP_N; m++) { const a = v.re[m] * v.c[m] - v.im[m] * v.s[m], b = v.re[m] * v.s[m] + v.im[m] * v.c[m]; v.re[m] = a; v.im[m] = b; y += a; }
      for (let q = 0; q < v.n; q++) if (v.t >= v.spikes[q * 2] && v.t < v.spikes[q * 2] + 1) v.sh += v.spikes[q * 2 + 1];
      v.sh *= 0.905;                         // cada pico dura uns 0,2 ms
      const n = this.rng.bi(), held = v.t < v.hold;
      for (let b = 0; b < POP_B; b++) {
        const x = n * (v.e[b] + v.e2[b]) - v.z2[b], bp = v.a1[b] * v.z1[b] + v.a2[b] * x, lp = v.z2[b] + v.a2[b] * v.z1[b] + v.a3[b] * x;
        v.z1[b] = 2 * bp - v.z1[b]; v.z2[b] = 2 * lp - v.z2[b]; body += bp;
        if (!held) v.e[b] *= v.d[b];
        v.e2[b] *= v.d2[b];
      }
      y = Math.tanh((y * 0.60 + v.sh * 0.50 + body) * 1.5) * v.k;
      l += y * (1 - v.pan); r += y * v.pan; core += y;
      if (++v.t > 0.22 * SR) { v.on = 0; v.re.fill(0); v.im.fill(0); v.z1.fill(0); v.z2.fill(0); v.e.fill(0); v.e2.fill(0); v.sh = 0; }
    }
    this.L = this.hpL.process(this.lpL.process(l)) * 1.5; this.R = this.hpR.process(this.lpR.process(r)) * 1.5; this.core = core;
  }
}

/* =================================================================
 * PARTIDA
 * -----------------------------------------------------------------
 * Medido em gravacoes de arranque girando sem o motor pegar (GT-R R35 e um
 * quatro cilindros), que e quando se ouve so ele.
 *
 *  NOTA - nao existe nota parada. Cada pistao que sobe freia o motor de
 *    arranque e a altura despenca de 15 a 30%; passado o ponto morto ela
 *    volta: "ruum, ruum, ruum". Presa num tom so, soava como videogame.
 *  TIMBRE - o que se ouve nao e o dente, e a CARCACA que ele martela: umas
 *    400 pancadas por segundo, nenhuma igual a outra, num balde de aluminio
 *    com varias ressonancias. Onda dente de serra por filtro e sintetizador.
 *  CORPO - a cada compressao vencida o ar escapa: um "tuf" de 80 a 130 Hz.
 *  PONTAS - o solenoide entra com um clac, que e a mesma carcaca levando uma
 *    pancada so, e na saida o pinhao recolhe e a armadura roda solta, caindo.
 * ================================================================= */
const CRANK_BODY = [   // [Hz, Q, peso]: carcaca do arranque, caixa seca e bloco
  [430, 2.6, 0.44], [660, 3.2, 0.62], [930, 3.4, 0.95], [1330, 3.8, 0.92], [1980, 3.6, 0.80], [2750, 3.2, 0.50], [4300, 2.8, 0.26], [7200, 2.0, 0.13]
];
class CrankVoice {
  constructor(seed) {
    this.rng = new Rng(seed); this.body = CRANK_BODY.map(() => new Biquad()); this.puff = new Biquad(); this.puff2 = new Biquad(); this.whir = new Biquad();
    this.hp = new HP1(45); this.wob = new LP1(9); this.soft = new LP1(26); this.reset();
  }
  reset() {
    this.ph = 0; this.tooth = 0; this.f = 0; this.g = 0; this.hit = 0; this.scr = 0; this.clack = 0; this.was = false; this.free = 0; this.out = 0; this.load = 0; this.dig = 0.24; this.air = 0; this.airE = 0; this.next = 1;
    for (const x of [...this.body, this.puff, this.puff2, this.whir, this.hp, this.wob, this.soft]) x.reset();
  }
  configure(st, diesel, cyl = 4) {
    this.st = st; const k = Math.pow(st.whineHz / 1650, 0.8);
    CRANK_BODY.forEach(([hz, q], i) => this.body[i].bandpass(hz * k * (1 + 0.05 * Math.sin(i * 2.4 + st.teeth)), q));
    this.puff.bandpass(diesel ? 78 : 98, 1.0); this.puff2.bandpass(diesel ? 165 : 215, 0.9); this.teeth = st.teeth; this.heavy = diesel ? 1 : 0;
    this.deep = Math.pow(4 / Math.max(3, cyl), 0.42);   // muitos cilindros: uma compressao encosta na outra e o balanco some
  }
  /** uma vez por bloco. load: 0..1, o quanto a compressao segura agora */
  block(on, rpm, load) {
    if (on && !this.was) { this.clack = 1; this.g = 0; this.f = 0; }
    if (!on && this.was) { this.free = 1; this.clack = 0.4; this.fFree = this.f; }
    if (on && this.load < 0.5 && load >= 0.5) this.dig = (0.17 + 0.17 * this.rng.next()) * this.deep;         // nenhuma compressao e igual a outra
    if (on && this.load >= 0.5 && load < 0.5) this.air = (0.55 + 0.75 * this.rng.next()) * (0.55 + 0.45 * this.deep);   // passou: o ar escapa
    this.was = on; this.load = load; this.on = on; this.fT = on ? Math.max(40, rpm) / 60 * this.teeth : 0;
    if (!on && this.free > 1e-3) this.whir.bandpass(240 + 1500 * this.free * this.free, 2.0);
  }
  tick() {
    if (!this.on && this.free < 1e-3 && this.clack < 1e-3 && this.airE < 1e-4) { this.out = 0; return; }
    const r = this.rng, n = r.bi(); let x = 0, y = 0;
    const held = this.soft.process(this.on ? this.load : 0);
    if (this.on) {
      this.g += (1 - this.g) * 0.0011;                                   // embala em uns 20 ms, e a nota sobe junto
      this.f += (this.fT * (1 + 0.10 - this.dig * 1.45 * held) - this.f) * 0.0016;
    } else { this.g *= 0.9988; this.free *= 0.99988; }

    if (this.g > 1e-4 && this.f > 5) {
      this.ph += this.f * (1 + 0.5 * this.wob.process(n)) * this.next * INV_SR;
      if (this.ph >= 1) {   // um dente entrou
        this.ph -= 1; this.tooth++; this.next = 1 + 0.07 * r.bi();
        const turn = 1 + 0.34 * Math.sin(TAU * this.tooth / 9.7);       // pinhao de nove ou dez dentes, nunca centrado
        this.hit += (0.50 + 0.80 * r.next()) * turn * (r.next() < 0.13 ? -0.7 : 1); this.scr = 1;
      }
      this.hit *= 0.945; this.scr *= 0.9935;
      const push = (0.24 + 1.45 * held * held) * this.g;
      x = (this.hit * (0.88 + 0.35 * n) * this.st.whineLevel * 1.75 + n * (0.05 + 0.17 * this.scr) * this.st.grindLevel) * push;
    }
    if (this.clack > 1e-3) { x += n * this.clack * 5.2; this.airE = Math.max(this.airE, this.clack * 0.8); this.clack *= 0.982; }
    for (let i = 0; i < CRANK_BODY.length; i++) y += this.body[i].process(x) * CRANK_BODY[i][2];
    if (this.free > 1e-3) y += this.whir.process(n) * this.free * 0.16;
    if (this.air > 0 || this.airE > 1e-4) {
      this.airE += (this.air - this.airE) * (this.air > this.airE ? 0.004 : 0.0009); this.air *= 0.9986; if (this.air < 1e-3) this.air = 0;
      y += (this.puff.process(n) * 3.0 + this.puff2.process(n) * 0.5) * this.airE;
    }
    this.out = this.hp.process(y) * 1.9;
  }
}

/* =================================================================
 * UIVO: compressor mecanico e cambio de dentes retos
 * -----------------------------------------------------------------
 * Os dois sao engrenamento, preso ao giro do motor: cada lobulo (ou dente)
 * que passa e um empurrao. A ordem diz quantos por volta do virabrequim.
 * A licao do turbo vale aqui: tom limpo soa como apito. Entao a forma e
 * rica em harmonicos, a folga dos dentes a faz tremer, a excentricidade do
 * eixo a faz pulsar, e a carcaca reforca umas alturas e apaga outras.
 * ================================================================= */
class WhineVoice {
  constructor(seed) {
    this.rng = new Rng(seed);
    this.on = false; this.out = 0;
    this.wI = new LP1(45); this.wF = new LP1(12);
    this.b1 = new Biquad(); this.b2 = new Biquad(); this.air = new Biquad();
    this.lp = new LP1(6500);
    this.zero();
  }
  zero() { this.ph = 0; this.rev = 0; this.f = 0; this.fT = 0; this.g = 0; this.gT = 0; this.nT = 0; this.n = 0; }
  reset() { this.zero(); for (const f of [this.wI, this.wF, this.b1, this.b2, this.air, this.lp]) f.reset(); }
  configure(w) {
    this.on = !!(w && w.enabled);
    if (!this.on) return;
    this.w = w;
    this.b1.bandpass(w.caseHz, 1.3); this.b2.bandpass(w.caseHz * 2.3, 1.6);
    this.air.bandpass(2400, 0.7);
  }
  block(phys) {
    const w = this.w, rps = phys.rpm / 60, n = clamp(phys.rpm / phys.eng.limiterRpm, 0, 1.1);
    this.rpsNow = rps;
    if (w.kind === 'blower') {
      this.fT = rps * w.order;
      this.gT = w.level * Math.pow(n, 1.1) * (0.10 + 0.90 * phys.airCharge) * (phys.running ? 1 : 0);
      this.nT = this.gT * 0.10;
    } else {
      // em marcha o par engrenado carrega torque; em neutro so gira solto
      const inGear = phys.gear >= 0 && phys.shiftTimer <= 0;
      this.fT = rps * (inGear ? w.teeth[Math.min(phys.gear, w.teeth.length - 1)] : w.teeth[0]);
      const push = clamp(Math.abs(phys.lastTorque) / phys.eng.peakNm, 0, 1);
      this.gT = w.level * Math.pow(n, 1.2) * (inGear ? 0.25 + 0.75 * push : 0.07) * phys.clutchFeel;
      this.nT = 0;
    }
  }
  tick(exGate) {
    const r = this.rng, a = r.bi();
    this.f += (this.fT - this.f) * 0.004;
    this.g += (this.gT - this.g) * 0.0012;
    this.n += (this.nT - this.n) * 0.0012;
    if (this.g < 1e-5) { this.out = 0; return; }
    const f = this.f * (1 + 0.004 * clamp(this.wF.process(a) * 42, -1.5, 1.5) + 0.0025 * (exGate - 0.5));
    this.ph += f * INV_SR; if (this.ph >= 1) this.ph -= 1;
    this.rev += (this.rpsNow || 0) * INV_SR; if (this.rev >= 1) this.rev -= 1;
    let y = 0;
    const h = this.w.harmonics, p = TAU * this.ph;
    for (let k = 0; k < h.length; k++) {
      const top = f * (k + 1);
      if (top > 13000) break;
      y += Math.sin(p * (k + 1) + k * 1.7) * h[k];
    }
    y *= (0.52 + this.wI.process(r.bi()) * 19) * (1 + 0.28 * Math.sin(TAU * this.rev)) * (0.85 + 0.3 * exGate);
    y = y * 0.30 + this.b1.process(y) * 0.9 + this.b2.process(y) * 0.6;
    this.out = this.lp.process(y) * this.g + this.air.process(a) * this.n;
  }
}

/* =================================================================
 * COMBUSTAO DIESEL
 * -----------------------------------------------------------------
 * O que faz um diesel soar como diesel nao esta no escapamento, esta no
 * BLOCO. Sem vela, o combustivel injetado demora a acender; quando
 * acende, o que ja entrou queima de uma vez, e a pressao sobe num
 * degrau de um ou dois decimos de milissegundo. Esse degrau e uma
 * martelada: poe o bloco, o cabecote e o carter para tocar de 500 Hz a
 * 8 kHz.
 *
 * O que foi medido em gravacoes (VW 2.0 TDI, Toyota D-4D, vans e
 * caminhao) e serve de alvo aqui:
 *   - a banda de 1,5 a 4 kHz pulsa na frequencia de ignicao, com
 *     profundidade de 0,4 a 0,6 na lenta, e quase nada em giro alto;
 *   - cada batida cai ~6 dB em 1 ms e ~8 dB em 4 ms, sobre um fundo de
 *     chocalho 12 a 15 dB abaixo;
 *   - as batidas variam de 12 a 20% entre si, e cada cilindro tem o seu
 *     timbre: o caminho ate o ouvinte e outro.
 *
 * Injecao piloto: uma pitada de combustivel antes da principal encurta o
 * atraso e amacia o degrau - o common rail ronrona, a bomba mecanica bate.
 * ================================================================= */
const KNOCK_SLOTS = 12;

class DieselVoice {
  constructor(seed) {
    this.rng = new Rng(seed);
    this.on = false;
    this.L = 0; this.R = 0;
    this.st = new Float32Array(KNOCK_SLOTS);   // tempo no pulso, em amostras
    this.sa = new Float32Array(KNOCK_SLOTS);   // forca
    this.sc = new Int32Array(KNOCK_SLOTS);     // cilindro
    this.live = 0;
    this.nzHp = [new HP1(1300), new HP1(1300)];
    this.nzLp = [new LP1(5200), new LP1(5200)];
    this.ratBq = [new Biquad(), new Biquad()];
    this.inj1 = new Biquad(); this.inj2 = new Biquad();
    this.hood = [new LP1(4000), new LP1(4000)];   // capo e lataria no caminho
    this.modes = []; this.ev = [];
    this.zero();
  }

  zero() {
    this.st.fill(-1); this.live = 0;
    this.envF = 0; this.envS = 0; this.tickE = 0; this.idx = 0;
    this.strength = 0; this.floor = 0; this.floorT = 0; this.pumpAmt = 0; this.duck = 1; this.dk = 1;
  }

  reset() {
    this.zero();
    for (const m of this.modes) m.bq.reset();
    for (const f of [...this.nzHp, ...this.nzLp, ...this.ratBq, ...this.hood, this.inj1, this.inj2]) f.reset();
  }

  setProfile(p) {
    this.on = p.engine.fuel === 'diesel';
    this.modes = []; this.ev = [];
    if (!this.on) return;
    const d = this.d = p.diesel;
    const N = p.cylinders.length, cyc = p.engine.cycleDeg;
    const rng = new Rng(0x1234567 + N * 7919);

    // cada injecao de cada cilindro vira um evento no ciclo
    for (let i = 0; i < N; i++) {
      // a queima acontece perto do ponto morto; o escape so abre depois
      const tdc = p.cylinders[i].fireAngle - d.advanceDeg;
      const own = 1 + d.cylSpread * (rng.bi());
      const put = (off, gain, main) => {
        const ang = (((tdc + off) % cyc) + cyc) % cyc;
        this.ev.push({ ang, gain: gain * own, cyl: i, main });
      };
      for (const [off, gain] of d.pilots) put(off, gain, false);
      put(0, 1, true);
    }
    this.ev.sort((a, b) => a.ang - b.ang);

    /* Modos do bloco. Cada cilindro excita cada modo conforme a posicao
       dele ao longo do virabrequim, como dedos em pontos diferentes de uma
       corda - por isso as batidas nao saem carimbadas. */
    this.modes = d.modes.map(([hz, q, gain], m) => {
      const bq = new Biquad(); bq.bandpass(hz, q);
      const w = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        w[i] = 0.62 + 0.38 * Math.cos(Math.PI * (m % 4 + 1) * (i + 0.5) / N) + 0.12 * rng.bi();
      }
      const pan = 0.5 + 0.22 * (m % 2 ? 1 : -1);
      return { bq, w, gL: gain * Math.sqrt(1 - pan) * 1.41, gR: gain * Math.sqrt(pan) * 1.41, exc: 0 };
    });
    this.len = Math.max(3, d.riseMs * 0.001 * SR);
    this.decF = Math.exp(-1 / (d.hissMs * 0.001 * SR));
    this.decS = Math.exp(-1 / (d.hissMs * 4.5 * 0.001 * SR));
    this.decT = Math.exp(-1 / (0.00012 * SR));
    for (let c = 0; c < 2; c++) {
      this.nzLp[c].setHz(d.hissHz);
      this.hood[c].setHz(d.hoodHz);
      this.ratBq[c].bandpass(d.rattleHz * (c ? 1.07 : 1), 0.7);
    }
    this.inj1.bandpass(d.injectorHz, 7); this.inj2.bandpass(d.injectorHz * 1.62, 8);
    this.zero();
  }

  block(phys) {
    const d = this.d;
    const load = clamp(phys.airCharge, 0, 1);
    const n = phys.rpm / Math.max(1, phys.eng.idleRpm);
    /* Pouca carga = cilindro frio = atraso de ignicao longo = mais
       combustivel queimando de uma vez. Por isso o diesel bate mais na
       lenta e fica redondo puxando. */
    const premix = d.knockLoad + (d.knockIdle - d.knockLoad) * Math.pow(1 - load, 2);
    this.strength = phys.fuelOn
      ? premix * Math.pow(Math.max(0.3, n), 0.55) * (1 + 0.5 * phys.enrich) : 0;
    this.floorT = phys.rpm > 1 ? d.rattle * Math.pow(phys.rpm / 1000, 0.45) * (phys.fuelOn ? 1 : 0.55) : 0;
    // puxando, a batida recua e deixa o ronco do escape na frente
    const push = Math.max(load, phys.throttle * 0.9);
    this.duck = 1 - 0.90 * push * clamp((n - 1) / 1.2, 0, 1);
    this.pumpAmt = phys.rpm > 1 ? Math.pow(Math.max(0.3, n), 0.5) : 0;
  }

  fire(e) {
    const d = this.d, rng = this.rng;
    if (this.strength > 0) {
      const a = e.gain * this.strength * Math.max(0.2, 1 + d.variance * 1.7 * rng.bi());
      for (let k = 0; k < KNOCK_SLOTS; k++) {
        if (this.st[k] < 0) {
          this.st[k] = 0; this.sa[k] = a; this.sc[k] = e.cyl; this.live++;
          break;
        }
      }
      this.envF += a; this.envS += a;
      this.tickE += d.injectorLevel * (0.7 + 0.6 * rng.next());
    }
    // bomba mecanica: tranco no trem de engrenagens, um a cada N queimas
    if (e.main && d.pumpEvery > 0 && e.cyl % d.pumpEvery === 0) {
      this.tickE += d.pumpLevel * this.pumpAmt * (0.75 + 0.5 * rng.next());
    }
  }

  /** troca de peca com o motor girando: nao disparar o ciclo inteiro de uma vez */
  sync(deg) {
    this.idx = 0;
    while (this.idx < this.ev.length && this.ev[this.idx].ang <= deg) this.idx++;
  }

  tick(deg, wrapped, gate) {
    const ev = this.ev, n = ev.length;
    if (wrapped) { while (this.idx < n) this.fire(ev[this.idx++]); this.idx = 0; }
    while (this.idx < n && ev[this.idx].ang <= deg) this.fire(ev[this.idx++]);

    const modes = this.modes;
    if (this.live > 0) {
      for (let k = 0; k < KNOCK_SLOTS; k++) {
        if (this.st[k] < 0) continue;
        const v = this.sa[k] * lut(SHAPE_INTAKE, (this.st[k] + 0.5) / this.len);
        const c = this.sc[k];
        for (let m = 0; m < modes.length; m++) modes[m].exc += v * modes[m].w[c];
        if (++this.st[k] >= this.len) { this.st[k] = -1; this.live--; }
      }
    }
    let l = 0, r = 0;
    for (let m = 0; m < modes.length; m++) {
      const M = modes[m];
      const y = M.bq.process(M.exc);
      M.exc = 0;
      l += y * M.gL; r += y * M.gR;
    }

    // a batida tambem espalha energia por centenas de modos densos demais
    // para resolver um a um: isso e um sopro curto de ruido, preso a ela
    const d = this.d;
    this.floor += (this.floorT - this.floor) * 0.002;
    const nl = this.rng.bi(), nr = this.rng.bi();
    const h = (0.55 * this.envF + 0.62 * this.envS) * d.hissLevel;
    const fl = this.floor * (0.70 + 0.30 * gate);
    l += this.nzLp[0].process(this.nzHp[0].process(nl)) * h + this.ratBq[0].process(nl) * (fl + 0.35 * h);
    r += this.nzLp[1].process(this.nzHp[1].process(nr)) * h + this.ratBq[1].process(nr) * (fl + 0.35 * h);
    this.envF *= this.decF; this.envS *= this.decS;

    const t = this.inj1.process(this.tickE) + this.inj2.process(this.tickE) * 0.7;
    this.tickE *= this.decT;
    this.dk += ((this.duck ?? 1) - this.dk) * 0.0008;
    this.L = this.hood[0].process(l + t) * this.dk;
    this.R = this.hood[1].process(r + t * 0.85) * this.dk;
  }
}

/* =================================================================
 * SINTESE ACUSTICA (rede de guias de onda)
 * -----------------------------------------------------------------
 *  cilindro --[primario fw/bw]--> juncao do coletor --[tubo fw/bw]-->
 *  amortecimento --> camara de expansao + difusores --> ponteira
 *
 * Todas as delay lines sao bidirecionais e a juncao usa scattering de
 * N+1 portas de mesma impedancia, entao as reflexoes voltam para os
 * cilindros como num escapamento de verdade. E isso que da a sonoridade
 * "de tubo" em vez de "de sintetizador".
 * ================================================================= */
class EngineSynth {
  constructor(profile) {
    this.rng = new Rng(0x2f6e2b17);
    this.nzExhaust = new PinkNoise(this.rng);
    this.nzIntake = new PinkNoise(this.rng);
    this.nzBlock = new PinkNoise(this.rng);
    this.crank = new CrankVoice(0x1b873593);
    this.pop = new PopVoice(0x2545f491);

    this.turbLp = new LP1(2600);
    this.airLpL = new LP1(7500);
    this.airLpR = new LP1(7500);
    this.dcL = new DCBlock();
    this.dcR = new DCBlock();

    this.bpPlenum = new Biquad();
    this.bpHorn = new Biquad();
    this.intakeLp = new LP1(1500);
    this.intakeHp = new HP1(60);

    this.tickNz = new Rng(0x5bd1e995);
    this.bpTick = new Biquad();
    this.bpTick2 = new Biquad();
    this.rumbleLp = new LP1(150);

    this.turbo = new TurboVoice(0x3c6ef372);
    this.knock = new DieselVoice(0x1b873593);
    this.whine = new WhineVoice(0x2545f491);     // compressor
    this.gearWhine = new WhineVoice(0x6c8e9cf5);  // cambio
    this.sideHp = new HP1(700);

    // estouro no escapamento
    this.bfEnv = 0;          // estalinho do corte de giro (dentro do cano)
    this.vapor = 0; this.chain = 0; this.popWait = 0; this.liftT = 9; this.wasFuel = false;
    this.mapLeft = 0; this.swell = 0; this.stock = 0;   // remap: estouros que faltam na rajada, ondulacao e gasolina guardada
    this.bed = 0; this.bedHp = new HP1(200); this.bedLp = new LP1(1200);   // o ronco por baixo dos estouros
    this.pops = 0;           // conta estouros, para a chama na ponteira

    this.apR = new AllPass(71, 0.5);

    /* Estagios inspirados no Synthesizer do engine-sim:
       - airLp    : ruido de ar de banda limitada que MULTIPLICA o sinal
       - derivada : uma pitada de f' para o brilho do transiente
       - leveler  : ganho automatico lento, para o motor ter presenca tanto
                    na lenta quanto em carga */
    this.nzAir = new Rng(0x7f4a2c11);
    this.airNzLp = new LP1(2000);
    this.growlHp = new HP1(90); this.growlLp = new LP1(760);
    this.prevMono = 0;
    this.levelEnv = 0;
    this.levelGain = 1;
    this.dScale = SR / (2 * Math.PI * 1000);   // derivada unitaria em 1 kHz

    this.tune = { pipeScale: 1, muffler: 1, harshness: 1,
      airNoise: 0.35, hfGain: 0.02, leveling: 0.45, growl: 1 };
    this.mix = { master: 0.55, exhaust: 1, intake: 0.6, block: 0.5, mech: 0.4, turbo: 0.8, knock: 0.6, whine: 0.6 };
    // o alivio do turbo (modo e cadencia) e resolvido na fisica
    this.ecu = { backfireMode: 'off', popIntensity: 1 };

    this.crankDeg = 0;
    this.combLevel = 0;
    this.motorLevel = 0;
    this.intakeFlow = 0;
    this.rescues = 0;
    this.flowLevel = 0;

    this.setProfile(profile);
    // ajustes iniciais do perfil (a interface sobrescreve depois)
    if (profile && profile.mix) Object.assign(this.mix, profile.mix);
    if (profile && profile.synth) { Object.assign(this.tune, profile.synth); this.configure(); }
  }

  setProfile(profile) {
    this.p = profile;
    const N = profile.cylinders.length;
    this.N = N;

    this.runnerFw = [];
    this.runnerBw = [];
    this.runnerLp = [];
    this.runnerLen = new Float32Array(N);
    this.fireAngle = new Float32Array(N);
    this.prevPh = new Float64Array(N);
    this.jitter = new Float32Array(N);
    this.fireGain = new Float32Array(N);
    this.motorGain = new Float32Array(N);
    this.stretch = new Float32Array(N).fill(1);
    const lot = new Rng(0x9e37 + N * 101);
    /* forca propria de cada cilindro: a medida em gravacao, quando ha
       (`power`), mais um sorteio fixo */
    this.own = Float32Array.from({ length: N }, (_, i) => (profile.cylinders[i].power || 1) * (1 + profile.combustion.cylSpread * lot.bi()));
    /* ROTATIVO. Cada face do rotor so queima a cada tres voltas do eixo, e as
       tres nunca sao iguais. O motor real se repete a cada 1080 graus, e nao
       a cada 360: e dai que vem a ordem 2/3, a mais forte em giro alto. */
    this.faces = profile.combustion.faces || null;
    this.face = new Uint8Array(N);
    /* BRAP. Com a janela aberta cedo demais, o gas queimado volta e suja a
       mistura ate ela nao pegar mais. O rotor entao gira sem queimar, se
       lava, e volta a pegar de estalo. Nao e sorteio: medido em dois RX-7, o
       ciclo se repete igual, com a mesma conta de queimas. Ver `brap`. */
    this.brap = profile.combustion.brap || null;
    this.slot = 0; this.brapOn = 0; this.brapV = 0;
    this.lit = new Float32Array(N).fill(1);
    this.tickEnv = new Float32Array(N);
    this.pulse = new Float32Array(N);
    this.fwCache = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      this.runnerFw.push(new DelayLine(MAX_DELAY));
      this.runnerBw.push(new DelayLine(MAX_DELAY));
      this.runnerLp.push(new LP1(4500));
      this.fireAngle[i] = profile.cylinders[i].fireAngle;
      this.fireGain[i] = 1;
      this.motorGain[i] = 1;
    }

    // distribui os cilindros nas linhas de escapamento
    // zoomies: um cano por cilindro, sem coletor no caminho
    const zoom = !!profile.exhaust.zoomies, vee = profile.cylinders.some((c) => c.bank === 1);
    const nBanks = zoom ? N : Math.max(1, Math.min(2, profile.exhaust.banks | 0 || 1));
    this.banks = [];
    for (let b = 0; b < nBanks; b++) this.banks.push(new ExhaustBank());
    for (let i = 0; i < N; i++) {
      const own = ((profile.cylinders[i].line ?? profile.cylinders[i].bank) | 0) || 0, b = zoom ? i : Math.min(nBanks - 1, own);
      this.banks[b].cyls.push(i);
      this.banks[b].side = nBanks > 1 && (vee || !zoom) ? own : -1;   // de que lado do carro sai; -1 = no meio
    }
    // uma bancada sem cilindros nao faz sentido: cai para coletor unico
    if (this.banks.some((B) => B.cyls.length === 0)) {
      this.banks = [this.banks[0]];
      this.banks[0].cyls = [];
      for (let i = 0; i < N; i++) this.banks[0].cyls.push(i);
    }
    /* 4-2-1. Os tubos do cabecote se juntam em dois grupos, alternando as
       queimas, e cada grupo tem um cano so dele ate a juncao final. */
    for (const B of this.banks) {
      const order = [...B.cyls].sort((x, y) => this.fireAngle[x] - this.fireAngle[y]);
      B.pairs = profile.exhaust.pairs > 0 && B.cyls.length >= 4 ? [0, 1].map((k) => ({ cyls: order.filter((_, i) => i % 2 === k), fw: new DelayLine(MAX_DELAY), bw: new DelayLine(MAX_DELAY), at: 0 })) : null;
    }
    // so ha cruzamento entre duas linhas
    this.cross = this.banks.length === 2 && !zoom && profile.exhaust.cross ? profile.exhaust.cross : null;
    this.valve = profile.exhaust.valve || null; this.flap = 0;
    for (const B of this.banks) {
      B.share = B.cyls.length / N;
      B.bark = profile.exhaust.bark.map(([hz, q, gain]) => {
        const bq = new Biquad(); bq.bandpass(hz, q);
        return { bq, gain };
      });
    }

    this.blockRes = profile.mechanical.blockResonances.map((r) => {
      const bq = new Biquad();
      bq.bandpass(r[0], r[1]);
      return { bq, gain: r[2] };
    });

    this.knock.setProfile(profile);
    this.configure();
    this.clear();
  }

  /* Zera TODO o estado, inclusive o dos filtros. Zerar so as delay lines
     nao adianta: um NaN preso no estado de um filtro recursivo volta a
     contaminar a saida na amostra seguinte, e o audio nunca mais volta. */
  clear() {
    for (let i = 0; i < this.N; i++) {
      this.runnerFw[i].clear();
      this.runnerBw[i].clear();
      this.runnerLp[i].reset();
      this.prevPh[i] = 0;
      this.tickEnv[i] = 0;
      this.pulse[i] = 0;
      this.fwCache[i] = 0;
    }
    for (const B of this.banks) B.reset();
    this.apR.reset();
    this.turbLp.reset();
    this.airLpL.reset(); this.airLpR.reset();
    this.dcL.reset(); this.dcR.reset();
    this.bpPlenum.reset(); this.bpHorn.reset();
    this.intakeLp.reset(); this.intakeHp.reset();
    this.bpTick.reset(); this.bpTick2.reset(); this.rumbleLp.reset();
    this.pop.reset(); this.crank.reset(); this.bed = 0; this.bedHp.reset(); this.bedLp.reset();
    this.turbo.reset(); this.knock.reset(); this.whine.reset(); this.gearWhine.reset(); this.sideHp.reset();
    this.airNzLp.reset(); this.growlHp.reset(); this.growlLp.reset();
    this.prevMono = 0; this.levelEnv = 0; this.levelGain = 1;
    this.bfEnv = 0;
    this.wasCut = false; this.cutTap = 0; this.relight = 0; this.limHot = 0; this.vt = 0; this.lift = 1;
    for (const r of this.blockRes) r.bq.reset();
  }

  /** Recalcula comprimentos de delay e filtros a partir do perfil + tuning */
  configure() {
    const p = this.p;
    const ex = p.exhaust;
    const c = ex.gasSpeed;
    const scale = this.tune.pipeScale;
    const toSamples = (meters) => clamp((meters / c) * SR, 2, MAX_DELAY - 4);

    for (let i = 0; i < this.N; i++) {
      this.runnerLen[i] = toSamples(p.cylinders[i].runner * scale);
    }

    // A camara e um comb recursivo: seu ganho de pico e 1/(1-|fb|). Sem
    // normalizar, ela vira um elemento ATIVO dentro da malha e, em certos
    // comprimentos de tubo, o ganho de laco passa de 1 e a rede explode.
    // Escalar a saida por (1-|fb|) mantem o timbre e limita o pico a 1.
    this.mufAmount = clamp(ex.muffler.amount * this.tune.muffler, 0, 1);
    this.mufFb = clamp(ex.muffler.feedback, -0.92, 0.92);
    this.mufOutGain = 1 - Math.abs(this.mufFb);

    for (let b = 0; b < this.banks.length; b++) {
      const B = this.banks[b];
      // as duas linhas nunca sao iguais num carro real
      const spread = 1 + (b / Math.max(1, this.banks.length - 1) * 2 - 1) * (ex.bankSpread || 0) * 0.5;
      B.len = toSamples(ex.mainPipeLength * scale * (this.banks.length > 1 ? spread : 1));
      B.mufLen = toSamples(ex.muffler.chamberLength * scale * (this.banks.length > 1 ? spread : 1));
      this.pairLen = toSamples((ex.pairs || 0.4) * scale);
      if (this.cross) { B.len1 = Math.max(2, B.len * this.cross.at); B.len2 = Math.max(2, B.len - B.len1); }
      B.damp.setHz(ex.damping);
      B.mufLp.setHz(ex.muffler.damping);
      B.outLp.setHz(ex.outletDamping);
      B.radHp.setHz(ex.radiationHp);
      for (const i of B.cyls) this.runnerLp[i].setHz(ex.runnerDamping);
    }

    const airHz = clamp(11500 * this.tune.harshness, 2500, 20000);
    this.airLpL.setHz(airHz);
    this.airLpR.setHz(airHz);
    this.airNzLp.setHz(p.cabin && p.cabin.airNoiseHz ? p.cabin.airNoiseHz : 2000);
    // ataque rapido para nao estourar, alivio lento para nao "bombear"
    this.levelAtk = 1 - Math.exp(-1 / (0.004 * SR));
    this.levelRel = 1 - Math.exp(-1 / (0.45 * SR));

    const it = p.intake;
    this.bpPlenum.bandpass(it.plenumHz, it.plenumQ);
    this.bpHorn.bandpass(it.hornHz, it.hornQ);
    this.intakeLp.setHz(it.airboxLp);
    this.invIntakeDeg = 1 / it.openDeg;
    this.intakeOffset = it.offsetDeg;

    /* Trem de valvulas. Antes o "tuque" era um estouro de RUIDO de quase
       15 ms; na marcha lenta os eventos vem a cada 18 ms, entao eles se
       encostavam e viravam um chiado continuo de 3 kHz - o chocalho. Uma
       valvula real e um IMPACTO: um exciter curtissimo tocando duas
       ressonancias metalicas que morrem em poucos milissegundos. */
    const me = p.mechanical;
    this.bpTick.bandpass(me.tickHz, 1.1);
    this.bpTick2.bandpass(me.tickHz * 2.15, 1.0);
    this.rumbleLp.setHz(me.rumbleHz);
    this.tickDecay = Math.exp(-1 / (Math.max(0.05, me.tickDecayMs) * 0.001 * SR));

    const st = p.starter;
    this.crank.configure(st, p.engine.fuel === 'diesel', p.cylinders.length * 720 / p.engine.cycleDeg);
    this.pop.configure(p, this.mufAmount, this.tune.harshness);

    const tb = p.turbo;
    this.turboOn = !!(tb && tb.enabled);
    if (this.turboOn) {
      for (const B of this.banks) B.turbineLp.setHz(tb.exhaustLp * 1.5);
    }
    this.turbo.configure(tb, this.tune.harshness);
    this.whine.configure(p.whine);
    this.gearWhine.configure(p.gearWhine);

    const bf = p.backfire;
    this.bfDecay = Math.exp(-1 / (Math.max(0.2, bf.decayMs) * 0.001 * SR));

    this.invExhaustDeg = 1 / p.combustion.exhaustOpenDeg;
    this.halfCycle = p.engine.cycleDeg * 0.5;
  }

  setTune(t) {
    Object.assign(this.tune, t);
    this.configure();
  }

  setMix(m) { Object.assign(this.mix, m); }

  setEcu(e) { Object.assign(this.ecu, e); }

  /** um estouro: na ponteira, com um tranco no cano */
  bang(a, dull = 0) {
    this.pop.fire(a, dull);
    if (a > 0.45) this.pops++;            // so os que soltam chama
  }

  /** Estouro no escapamento disparado de fora (botao / tecla). */
  /* Nas gravacoes o estouro fica uns 7 a 9 dB acima do ronco do carro. Motor
     que ronca alto sem pe pede estouro mais forte; o quieto, mais contido. */
  overRumble() {
    const db = 10 * Math.log10(this.bed + 1e-12) + 20 * Math.log10(Math.max(0.05, this.p.mix.master));
    return Math.pow(10, clamp((db - RUMBLE_REF) * 0.7, -4, 7) / 20);
  }
  triggerBackfire(strength) {
    if (this.knock.on) return;   // diesel nao deixa vapor de gasolina no escape
    // o botao e um estouro de verdade, as vezes com um ou dois restos atras
    const s = strength === undefined ? 1 : strength;
    this.bang(1.15 * s);
    this.chain = 0.9; this.vapor = Math.max(this.vapor, 0.30 * s);
  }

  /* REMAP DA CENTRAL. O mapa continua injetando e atrasa a faisca quando o pe
     sai, entao o estouro deixa de ser acaso e passa a ter desenho. Os dois
     foram medidos em video de carro remapeado:

       pops      - rajadas de dois a cinco estalos secos a 50 ms um do outro,
                   e outra rajada logo atras (Golf GTI e Jetta TSI)
       borbulha  - uns doze por segundo, miudos e surdos, que incham e murcham
                   por cima do ronco (BMW 340i)

     A forca fica perto do estouro de fabrica, de proposito: o que muda e a
     quantidade e o ritmo, e nao o volume. */
  remap(kind, pi, dts) {
    const r = this.rng;
    if (this.liftT <= dts) { this.stock = clamp(0.30 + 0.85 * this.vapor, 0, 1); this.mapLeft = 0; this.popWait = kind === 'pops' ? 0.07 + 0.05 * r.next() : 0.05; }
    const life = clamp(1 - this.liftT / (kind === 'pops' ? 0.8 + 2.0 * this.stock : 1.0 + 2.2 * this.stock), 0, 1);
    this.swell += (r.bi() * 1.6 - this.swell) * (1 - Math.exp(-dts / 0.10));
    if (life <= 0 || this.popWait > 0) return;
    const over = Math.min(1.7, this.overRumble());
    if (kind === 'pops') {
      if (this.mapLeft <= 0) { this.mapLeft = 2 + ((r.next() * r.next() * 5 + 0.6 * life) | 0); this.first = 1; }
      const z = r.next(), a = (0.62 + 0.80 * z * z + (this.first ? 0.28 : 0)) * (0.60 + 0.40 * life);
      this.bang(Math.min(1.7, a * over) * pi, 0.12); this.first = 0; this.mapLeft--;
      this.popWait = this.mapLeft > 0 ? 0.042 + 0.030 * r.next() : 0.12 + (0.16 + 0.42 * (1 - life)) * r.next();
    } else {
      const a = (0.52 + 0.46 * r.next()) * clamp(0.75 + 1.1 * this.swell, 0.25, 1.5) * (0.35 + 0.65 * life);
      this.bang(Math.min(1.15, a * over) * pi, 0.60 + 0.25 * r.next()); this.popWait = 0.040 + 0.062 * r.next();
    }
  }

  render(phys, outL, outR, offset, count) {
    const p = this.p;
    const N = this.N;
    const comb = p.combustion;
    const ex = p.exhaust;
    const me = p.mechanical;
    const bf = p.backfire;
    const cycleDeg = p.engine.cycleDeg;
    const rot = phys.rpm > 1;
    const nBanks = this.banks.length;
    const bankNorm = 1 / Math.sqrt(nBanks);

    const degPerSample = phys.rpm * 6 * INV_SR;

    /* alvos de controle (interpolados amostra a amostra para nao "zipar") */
    /* Segundo comando: em uns 30 ms as valvulas passam a abrir mais e por
       mais tempo. O pulso cresce e alarga, a admissao escancara. */
    const c2 = p.engine.cam2;
    const onCam = c2 && c2.rpm > 0 && phys.airCharge > 0.55 && phys.rpm > c2.rpm - (this.vt > 0.5 ? 250 : 0);
    this.vt += ((onCam ? 1 : 0) - this.vt) * (1 - Math.exp(-count / (0.030 * SR)));
    const cam = (k) => 1 + (k - 1) * this.vt;
    const combTarget = phys.fuelOn ? (0.30 + 0.70 * phys.airCharge) * (c2 ? cam(c2.exhaust) : 1) : 0;
    const invExhaustDeg = this.invExhaustDeg / (c2 ? cam(c2.longer) : 1);
    // com queima, o bombeamento nao e uma fonte separada: ele ja esta
    // dentro do pulso de combustao. So aparece sozinho na partida e no
    // corte de combustivel (freio motor).
    // O diesel nao tem borboleta: comprime o cilindro cheio sempre, entao
    // o bombeamento dele nao depende do pedal.
    const fill = this.knock.on ? 0.9 : phys.airCharge;
    /* FREIO MOTOR. Sem combustivel e em marcha, as rodas tocam o motor e
       ele vira uma bomba de ar trabalhando contra a borboleta fechada. O
       cilindro chega ao escape em vacuo e o gas do tubo despenca para
       dentro dele: o pulso continua forte, so que invertido e sem agudo.
       Medido num Subaru GC8, o escape cai so 4 a 7 dB ao tirar o pe. */
    const overrun = phys.dfco && rot;
    const motorTarget = !rot ? 0
      : overrun ? -comb.overrunLevel / comb.motoringLevel
        : (0.35 + 0.65 * fill) * (phys.fuelOn ? 0.25 : 1);
    const rpmNorm = clamp(phys.rpm / 4500, 0, 1.5);
    const intakeTarget = rot ? phys.airCharge * clamp(phys.rpm / 2200, 0, 1.4) * (c2 ? cam(c2.intake) : 1) : 0;
    const flowTarget = rot ? (0.25 + 0.75 * phys.airCharge) * rpmNorm : 0;
    const starterTarget = (phys.starter && phys.ignition && phys.rpm < p.starter.maxRpm) ? 1 : 0;
    const diesel = this.knock.on;
    if (this.turboOn) this.turbo.block(phys);
    if (diesel) this.knock.block(phys);
    if (this.whine.on) this.whine.block(phys);
    if (this.gearWhine.on) this.gearWhine.block(phys);
    // pressao de pico do pulso cresce com a velocidade do gas
    const pressureScale = 0.5 + 0.5 * clamp(phys.rpm / 4000, 0, 1.6);

    /* instabilidade de comando bravo: na lenta, com pouca carga, a mistura
       queima mal e cada ciclo sai diferente do anterior. E disso que vem o
       "chop" - o motor engasgando ritmicamente na marcha lenta. */
    const lope = comb.lopeVariance > 0
      ? clamp(1 - (phys.rpm - p.engine.idleRpm) / 1600, 0, 1) * (1 - clamp(phys.airCharge, 0, 1)) * (phys.fuelOn ? 1 : 0)
      : 0;
    const brap = this.brap, beat = brap && phys.fuelOn && rot
      ? clamp(1 - (phys.rpm - p.engine.idleRpm * 1.12) / brap.fade, 0, 1) * clamp(1 - (phys.pedal - 0.10) / 0.16, 0, 1) : 0;
    this.brapOn += (beat - this.brapOn) * (1 - Math.exp(-count * INV_SR / 0.06));
    const beatNow = this.brapOn, hold = brap ? brap.hold : 0;
    const variance = comb.variance + comb.lopeVariance * lope;
    const misfire = comb.lopeMisfire * lope;
    // rotativo: janela em vez de valvula, cada queima sai igual a outra
    // e em carga, com o giro alto, todo motor fica regular: a bagunca e da lenta
    const cutting = phys.limiterCut > 0 && rot;
    const work = clamp(phys.airCharge, 0, 1) * clamp((phys.rpm / p.engine.limiterRpm - 0.12) * 2.4, 0, 1) * (phys.fuelOn || cutting ? 1 : 0);
    const ragged = comb.ragged * (1 - 0.80 * work);
    const steep = ex.steepen * (6 + 40 * work);
    /* Esta e a maior fonte de "vento" do simulador. No freio motor nao ha
       jato: o cilindro em vacuo so puxa gas do cano. Com a mesma turbulencia
       da carga, o ruido ficava ate 15 dB acima do proprio motor.
       Motor irregular nao sopra mais: `ragged` acima de 1 torce a queima, mas
       nao pode multiplicar o ruido. Era o chiado dos BMW e dos Porsche. */
    const turbDepth = (overrun ? 0.40 : 1.10) * Math.min(1, comb.ragged) * (1 - 0.80 * work) * comb.turbulence;

    /* estouros no escapamento */
    const mode = this.ecu.backfireMode;
    /* RITMO DOS ESTOUROS. O que estoura e gasolina que nao queimou, e ela e um
       estoque: enche puxando, gasta estourando e evapora. Soltou o pe, vem uma
       rajada que vai rareando ate o silencio. Um estouro acende o proximo
       (`chain`), e por isso eles vem em grupo, e nao pingando. */
    const dts = count * INV_SR, pi = this.ecu.popIntensity;
    const armed = !diesel && (phys.antiLag || mode === 'overrun' || mode === '2step' || mode === '3step');
    if (phys.fuelOn && !phys.antiLag) this.vapor += (clamp(phys.airCharge * phys.rpm / p.engine.limiterRpm * 1.5 - 0.25, 0, 1) - this.vapor) * (1 - Math.exp(-dts / 0.45));
    else if (phys.dfco) this.vapor *= Math.exp(-dts / 2.4);
    if (phys.antiLag) this.vapor = Math.max(this.vapor, 0.85);
    this.liftT = phys.dfco || phys.antiLag ? this.liftT + dts : 0;
    this.chain *= Math.exp(-dts / 0.11); this.popWait -= dts;
    const popMode = armed && cutting;
    let popRate = 0;   // estouros por segundo
    const map = !diesel && bf.remap && mode !== 'antilag' && mode !== 'off' && phys.dfco && phys.rpm > 1500;
    if (map) this.remap(bf.remap, pi, dts);
    else if (phys.antiLag) popRate = 4.2 + 8 * this.chain;
    else if (armed && phys.dfco && phys.rpm > 1700) popRate = (this.liftT < 0.09 ? 0 : 1) * this.vapor * (6.5 + 15 * this.chain) * (0.4 + 0.6 * bf.overrunChance / 0.13);
    else if (this.chain > 0.02 && this.vapor > 0.02 && !phys.fuelOn) popRate = 7 * this.chain;   // restos do botao
    if (popRate > 0 && this.popWait <= 0 && this.rng.next() < popRate * Math.min(1.6, 0.35 + 0.65 * pi) * dts) {
      // muitos pequenos, poucos grandes
      const z = this.rng.next(), a = (0.60 + 1.15 * z * z + (this.liftT < 0.35 ? 0.15 : 0)) * (0.45 + 0.55 * Math.min(1, this.vapor * 1.4)) * pi;
      this.bang(Math.min(2.2, a * this.overRumble())); this.chain = Math.min(1, this.chain + 0.55); this.vapor *= 1 - 0.05 * z; this.popWait = 0.024 + 0.045 * z;
    }

    const gEx = this.mix.exhaust * ex.gain;
    const gIn = this.mix.intake * p.intake.gain;
    // relativo ao volume geral: o estouro soa igual em qualquer motor
    const bedK = 1 - Math.exp(-INV_SR / 0.25);
    const gPop = this.mix.exhaust * bf.level * POP_GAIN / Math.max(0.2, p.mix.master);
    const gBk = this.mix.block * me.blockGain;
    const gMe = this.mix.mech;
    const gSt = START_GAIN / Math.max(0.2, p.mix.master);
    this.crank.block(starterTarget > 0, phys.rpm, clamp(0.5 + 0.5 * (phys.squeeze || 0), 0, 1));
    const gTb = this.mix.turbo;
    const gKn = diesel ? this.mix.knock * p.diesel.gain : 0;
    const master = this.mix.master;
    /* Reforco da lenta. Motor calibrado em plena carga pode sumir parado: o
       escape dele so ressoa em cima. Some assim que o pe ou o giro sobem. */
    const calm = (1 - clamp(phys.airCharge * 2.2 - 0.25, 0, 1)) * (1 - clamp((phys.rpm - p.engine.idleRpm * 1.3) / 1200, 0, 1));
    this.lift += (1 + (((p.synth && p.synth.idle) || 1) - 1) * calm - this.lift) * (1 - Math.exp(-count / (0.05 * SR)));
    const airNoise = clamp(this.tune.airNoise, 0, 1) * (1 - 0.6 * clamp(phys.airCharge * phys.rpm / p.engine.limiterRpm * 1.6, 0, 1));
    const growl = clamp(this.tune.growl, 0, 2);
    const hfGain = clamp(this.tune.hfGain, 0, 0.5);
    const leveling = clamp(this.tune.leveling, 0, 1);
    const smooth = 1 - Math.exp(-1 / (0.018 * SR));

    /* BATENDO NO CORTE. O que se ouve e corte de FAISCA: a queima some de
       uma ignicao para a outra e volta inteira. Alisada em 18 ms como o
       resto, ela nunca chegava a voltar, e o corte soava dentro de um
       travesseiro. Aqui o corte e seco, a primeira queima volta mais forte
       (a mistura que sobrou no coletor queima junto) e um pouco dessa
       mistura estala no cano a cada corte. */
    if (cutting && !this.wasCut) {
      this.cutTap = popMode ? 0 : 1;
      /* 2-step e 3-step: um estouro por corte, nao um por ignicao. Quase todo
         corte estala, um em cada quatro estoura de verdade, e alguns falham. */
      if (popMode && this.rng.next() < 0.78) { const z = this.rng.next(); this.bang((z > 0.74 ? 0.85 + 0.5 * this.rng.next() : 0.26 + 0.40 * z) * pi); this.chain = Math.min(1, this.chain + 0.5); this.popWait = 0.02; }
    } else if (popMode && this.popWait <= 0 && this.rng.next() < 4 * this.chain * dts) { this.bang((0.14 + 0.30 * this.rng.next()) * pi); this.popWait = 0.03; }
    if (!cutting && this.wasCut && phys.fuelOn) this.relight = 1;
    this.wasCut = cutting;
    if (cutting) this.limHot = 1;
    else this.limHot = this.limHot > 1e-3 ? this.limHot * Math.exp(-count / (0.12 * SR)) : 0;
    const combK = this.limHot > 0.05 ? CUT_K : smooth;
    // com backfire ligado os estouros ja dao o ataque: metade basta
    const punch = mode === 'off' ? 1 : 0.4;
    const near = 0.5 + 0.5 * ex.width, far = 1 - near;
    /* ESCAPE COM VALVULA. Fechada, o gas da a volta pelo abafador e so o grave
       sai; aberta, vai reto. Abre pelo giro, ou antes dele com o pe no fundo. */
    const inAir = p.intake.air ?? 1;   // sopro da admissao
    const bite = p.intake.bite || 0;
    const oct = (ex.octave || 0) * (0.25 + 0.75 * clamp(phys.airCharge * 1.3, 0, 1));
    const vlv = this.valve, cross = this.cross, armLen = cross && cross.kind === 'h' ? clamp((cross.arm || 0.30) / ex.gasSpeed * SR, 2, 250) : 0;
    if (vlv) this.flap += ((phys.rpm > vlv.rpm - (this.flap > 0.5 ? 300 : 0) || (phys.airCharge > 0.72 && phys.rpm > vlv.rpm * 0.55) ? 1 : 0) - this.flap) * (1 - Math.exp(-count / (0.09 * SR)));
    const open = ex.open + CUT_OPEN * punch * this.limHot + (c2 ? c2.open * this.vt : 0);

    for (let s = 0; s < count; s++) {
      this.combLevel += (combTarget * (1 + CUT_KICK * punch * this.relight) - this.combLevel) * combK;
      this.relight *= RELIGHT_K;
      this.motorLevel += (motorTarget - this.motorLevel) * smooth;
      this.intakeFlow += (intakeTarget - this.intakeFlow) * smooth;
      this.flowLevel += (flowTarget - this.flowLevel) * smooth;

      /* ---------- 1. virabrequim ---------- */
      // quem queima empurra, quem nao queima arrasta: o giro respira com a batida
      this.crankDeg += beatNow > 0.01 ? degPerSample * (1 + 0.016 * beatNow * this.brapV) : degPerSample;
      let wrapped = false;
      if (this.crankDeg >= cycleDeg) {
        wrapped = true;
        this.crankDeg -= cycleDeg;
        if (this.crankDeg >= cycleDeg) this.crankDeg %= cycleDeg;
      }

      const nz = this.nzExhaust.process();
      const turb = this.turbLp.process(nz);

      /* ---------- 2. pulsos de cada cilindro ---------- */
      let blockExcite = 0;
      let intakeGate = 0;
      let tickSum = 0;
      let exGate = 0;      // envelope periodico dos pulsos de escape

      for (let i = 0; i < N; i++) {
        /* Fase SEM jitter: e estritamente crescente, entao a virada de ciclo
           e detectada exatamente uma vez. Detectar sobre a fase ja jitterada
           fazia o angulo andar para TRAS quando o jitter crescia, disparando
           o mesmo cilindro varias vezes seguidas e picotando a frente do
           pulso - justamente a parte que da o carater de motor. */
        let base = this.crankDeg - this.fireAngle[i];
        if (base < 0) base += cycleDeg; else if (base >= cycleDeg) base -= cycleDeg;

        const prev = this.prevPh[i];
        /* Virada de ciclo e um salto de quase uma volta inteira para tras.
           Testar so "menor que o anterior" disparava as valvulas a cada
           amostra com o motor parado, por erro de arredondamento: um
           chiado alto ate a proxima partida. */
        if (prev - base > this.halfCycle) {
          // inicio de um novo ciclo deste cilindro
          let g = 1 + (variance + 0.06 * ragged) * this.rng.bi();
          if (misfire > 0 && this.rng.next() < misfire) g *= 0.15;  // ciclo falhado
          // pegando: as primeiras queimas saem tortas, umas falham, outras vem fortes
          if (phys.enrich > 0.80 && phys.running) g *= this.rng.next() < 0.30 ? 0.12 : 0.75 + 0.75 * this.rng.next();
          if (this.faces) {
            this.face[i] = (this.face[i] + 1) % 3;
            g *= this.faces[i % this.faces.length][this.face[i]];
          }
          this.fireGain[i] = g * this.own[i];
          this.motorGain[i] = 1 + 0.30 * this.rng.bi();
          this.stretch[i] = 1 + 0.10 * ragged * this.rng.bi();   // queima mais curta ou mais longa
          this.lit[i] = 1;
          if (beatNow > 0.01) {
            const beatOf = brap.fires;
            if (++this.slot >= beatOf.length) this.slot = this.rng.next() < brap.slip ? 1 : 0;   // de vez em quando perde a conta
            const f = beatOf[this.slot], own = this.own[i] * (1 + 0.07 * this.rng.bi());
            this.fireGain[i] += (f * own - this.fireGain[i]) * beatNow;
            this.lit[i] += (Math.min(1, f) - 1) * beatNow;
            // sem queima fica o bombeamento: grave e redondo
            if (f < 0.3) this.motorGain[i] += (hold - 1) * beatNow;
            // a primeira pega de estalo, mais curta e mais seca que as outras
            this.stretch[i] *= 1 + (brap.bite + (this.slot === 0 ? brap.snap : 0)) * (f < 0.3 ? 0 : beatNow);
            this.brapV += ((f > 0.3 ? 1 : -1) - this.brapV) * 0.35;
          }
          // so atraso (0..jitterDeg): o pulso sempre comeca do zero
          this.jitter[i] = this.rng.next() * comb.jitterDeg;
          this.tickEnv[i] = 0.5 + 0.9 * this.rng.next();
          if (this.cutTap > 0) {   // um estalo seco por corte, sem chama
            this.bfEnv = Math.max(this.bfEnv, CUT_TAP * (0.6 + 0.4 * this.rng.next()));
            this.cutTap = 0;
          }
        } else if (prev < this.halfCycle && base >= this.halfCycle) {
          this.tickEnv[i] = 0.3 + 0.6 * this.rng.next();  // segundo evento de valvula
        }
        this.prevPh[i] = base;

        // pulso de escapamento (blowdown)
        const ph = base - this.jitter[i];
        const xe = ph * invExhaustDeg * this.stretch[i];
        let pulse = 0;
        if (xe > 0 && xe < 1) {
          const shape = lut(SHAPE_FIRE, xe);
          const fire = shape * this.fireGain[i] * this.combLevel;
          const motor = lut(SHAPE_MOTOR, xe) * this.motorGain[i]
            * comb.motoringLevel * this.motorLevel;
          const amp = (fire + motor) * pressureScale;
          // turbulencia leve: o pulso tem de continuar sendo um PULSO.
          // Modulacao forte demais transforma o motor em chiado (ver turbDepth).
          pulse = amp * (1 + turbDepth * turb);
          blockExcite += fire + Math.abs(motor) * 0.7;
          exGate += shape * this.lit[i];
        }
        this.pulse[i] = pulse;

        // sopro de admissao (deslocado meia volta em relacao ao escape)
        let pi = base - this.intakeOffset;
        if (pi < 0) pi += cycleDeg;
        const xi = pi * this.invIntakeDeg;
        if (xi < 1) intakeGate += lut(SHAPE_INTAKE, xi);

        // impacto do trem de valvulas (exciter curto, nao sopro de ruido)
        if (this.tickEnv[i] > 1e-3) {
          tickSum += this.tickEnv[i];
          this.tickEnv[i] *= this.tickDecay;
        } else this.tickEnv[i] = 0;
      }

      const gate = exGate > 1 ? 1 : exGate;

      /* ---------- 3. estouro no escapamento ---------- */
      this.pop.tick();
      let bfInject = 0;
      if (this.bfEnv > 1e-4) {
        bfInject = this.bfEnv * bf.level * (0.55 + 0.45 * nz);
        this.bfEnv *= this.bfDecay;
      } else this.bfEnv = 0;

      /* ---------- 4. linhas de escapamento ---------- */
      const flowNz = nz * this.flowLevel * ex.flowNoise * 0.55 * (0.04 + 0.96 * gate);
      let radL = 0, radR = 0;
      if (this.turboOn) this.turbo.tick(gate, intakeGate > 1 ? 1 : intakeGate);
      if (diesel) this.knock.tick(this.crankDeg, wrapped, gate);
      if (this.whine.on) this.whine.tick(gate);
      if (this.gearWhine.on) this.gearWhine.tick(gate);

      /* CRUZAMENTO entre as duas linhas. Cada emenda de tubos divide a onda pela
         area dos canos, e a diferenca entre as montagens sai sozinha dai:
           X  os quatro canos num ponto so. O que as linhas tem em comum passa
              direto; o que uma tem e a outra nao volta inteiro. Os dois lados
              passam a soar iguais: some o balanco, o tom fica liso e agudo.
           H  um tubo de lado ligando as duas. No grave ele e curto e funciona
              como o X; no agudo a onda nem percebe que ele existe. Por isso o
              H engrossa e guarda a batida.
           Y  as duas viram um cano maior, com uma saida so. */
      if (cross) {
        const P = this.banks[0], Q = this.banks[1], a0 = P.fw.read(P.len1), a1 = Q.fw.read(Q.len1), b0 = P.bw2.read(P.len2);
        if (cross.kind === 'y') {
          const pj = (2 / (2 + 1.5)) * (a0 + a1 + 1.5 * b0);
          P.fw2.write(pj - b0); P.bw.write(pj - a0); Q.bw.write(pj - a1);
        } else {
          const b1 = Q.bw2.read(Q.len2);
          if (cross.kind === 'x') {
            const k = 0.92, pj = (a0 + a1 + b0 + b1) * 0.5;   // o resto passa reto: nenhum X e perfeito
            P.fw2.write(k * (pj - b0) + (1 - k) * a0); P.bw.write(k * (pj - a0) + (1 - k) * b0);
            Q.fw2.write(k * (pj - b1) + (1 - k) * a1); Q.bw.write(k * (pj - a1) + (1 - k) * b1);
          } else {
            const g = 0.85, t0 = Q.arm.read(armLen), t1 = P.arm.read(armLen), n = 2 / (2 + g), p0 = n * (a0 + b0 + g * t0), p1 = n * (a1 + b1 + g * t1);
            P.fw2.write(p0 - b0); P.bw.write(p0 - a0); P.arm.write(p0 - t0);
            Q.fw2.write(p1 - b1); Q.bw.write(p1 - a1); Q.arm.write(p1 - t1);
          }
        }
      }

      for (let b = 0; b < nBanks; b++) {
        const B = this.banks[b];
        const cyls = B.cyls;
        const nb = cyls.length;

        let sumFw = 0;
        for (let k = 0; k < nb; k++) {
          const i = cyls[k];
          const v = this.runnerFw[i].read(this.runnerLen[i]);
          this.fwCache[i] = v;
          sumFw += v;
        }
        const bPipe = B.bw.read(cross ? B.len1 : B.len);
        let pj;
        if (B.pairs) {   // 4-2-1: duas juncoes pequenas e, depois delas, a grande
          let sum = 0;
          for (const g of B.pairs) { g.at = g.fw.read(this.pairLen); sum += g.at; }
          pj = 2 * (sum + bPipe) / 3;
          for (const g of B.pairs) {
            const back = g.bw.read(this.pairLen); let s1 = back;
            for (const i of g.cyls) s1 += this.fwCache[i];
            const p1 = 2 * s1 / (g.cyls.length + 1);
            for (const i of g.cyls) this.runnerBw[i].write(p1 - this.fwCache[i]);
            g.fw.write(p1 - back); g.bw.write(pj - g.at);
          }
        } else {
          pj = 2 * (sumFw + bPipe) / (nb + 1);
          for (let k = 0; k < nb; k++) {
            const i = cyls[k];
            this.runnerBw[i].write(pj - this.fwCache[i]);
          }
        }

        // o ruido de fluxo e o estouro entram ANTES da turbina: sao gas como
        // qualquer outro. Somados depois, escapavam da atenuacao.
        let toPipe = pj - bPipe + (flowNz + bfInject) * B.share;
        if (this.turboOn) {
          // a turbina fica entre o coletor e o escapamento: absorve energia e
          // alisa os pulsos. E por isso que motor turbo soa mais abafado.
          toPipe = B.turbineLp.process(toPipe) * p.turbo.exhaustTransmit;
        }
        B.fw.write(toPipe);

        if (cross && b && cross.kind === 'y') continue;   // no Y a segunda linha acaba na emenda
        let atOut = B.damp.process(cross ? B.fw2.read(B.len2) : B.fw.read(B.len));
        const ch = B.mufCh.read(B.mufLen);
        const chIn = atOut + this.mufFb * B.mufLp.process(ch);
        B.mufCh.write(chIn);
        const m = B.ap2.process(B.ap1.process(chIn * this.mufOutGain));
        const outlet = atOut * (1 - this.mufAmount) + m * this.mufAmount;

        // extremidade aberta: reflete invertido e irradia
        (cross ? B.bw2 : B.bw).write(ex.outletReflection * B.outLp.process(outlet));
        /* ONDA EMPINADA. Em carga a pressao no cano e tao alta que a crista
           anda mais depressa que o vale, e a frente do pulso vira quase um
           degrau: e o "rasgado" do escape, o mesmo que faz um trompete
           tocado forte brilhar. O agudo nasce preso a cada explosao, e nao
           como chiado por cima. Aqui: atraso que depende da propria onda. */
        const mag = outlet < 0 ? -outlet : outlet;
        B.peak += (mag - B.peak) * (mag > B.peak ? 0.02 : 0.00012);
        B.front.write(outlet);
        const lean = clamp(outlet / (B.peak + 0.004), -1.2, 1.2) * steep;
        let rad = B.radHp.process(B.front.read(62 - lean)) * ex.outletGain * bankNorm;
        /* Abertura. Fica DEPOIS da rede: clarear os filtros de dentro dela
           tira o amortecimento, e os tubos passam a tocar sozinhos. */
        rad += B.airHp2.process(B.airHp.process(rad) * open) * 0.9;
        // latido do cano: ressonancias curtas excitadas pelo pulso
        if (B.bark.length) {
          const dry = rad;
          for (const k of B.bark) rad += k.bq.process(dry) * k.gain;
        }
        /* OITAVA. Onda forte em cano fino nao e simetrica: a crista corre e o
           vale atrasa, e isso cria o dobro de cada nota. E o grito dos aspirados
           de corrida, em que a ordem 6 sai quase tao alta quanto a 3. Dividir
           pelo volume do momento mantem a proporcao em qualquer carga. */
        if (oct > 0) { const a = rad < 0 ? -rad : rad; B.loud += (a - B.loud) * (a > B.loud ? 0.02 : 0.0003); rad += oct * B.octHp.process(rad * rad / (B.loud + 0.002)); }
        if (vlv) { const shut = B.flapLp.process(rad) * vlv.shut; rad = shut + (rad - shut) * this.flap; }
        // o sopro da turbina nao sobe junto quando o escape sobe: vira chiado
        if (this.turboOn) rad += this.turbo.exh * bankNorm * 0.9 / Math.max(1, ex.gain);

        /* As duas ponteiras ficam em lados opostos do carro, mas nenhum ouvido
           escuta uma so. Num V12 cada bancada sozinha e um seis em linha: com
           os lados separados demais, a 3a ordem passava por cima da 6a e o
           motor virava uma corneta, uma oitava abaixo do que devia. */
        if (nBanks > 1 && !(cross && cross.kind === 'y')) {
          if (B.side === 0) { radL += rad * near; radR += rad * far; }
          else if (B.side === 1) { radL += rad * far; radR += rad * near; }
          else { radL += rad * 0.5; radR += rad * 0.5; }
        } else { radL += rad; radR += rad; }
      }

      /* ---------- 5. reflexao na valvula + injecao ---------- */
      for (let i = 0; i < N; i++) {
        const bAtCyl = this.runnerLp[i].process(this.runnerBw[i].read(this.runnerLen[i]));
        this.runnerFw[i].write(this.pulse[i] * ex.injectGain
          + ex.cylinderReflection * bAtCyl);
      }

      /* ---------- 6. admissao ---------- */
      const inz = this.nzIntake.process();
      /* O termo constante que existia aqui (+0.35) era ruido estacionario:
         som de vento, nao de motor. A admissao real so faz barulho quando a
         valvula abre, entao o ruido e quase todo aberto pelo evento. */
      let ig = intakeGate > 1 ? 1 : intakeGate;
      ig *= ig;
      /* A admissao e PULSO: cada valvula que abre da um puxao na coluna de
         ar. So de ruido, ela virava um vento grave em 80 a 200 Hz mais alto
         que o proprio escape, e embacava o motor inteiro. */
      const intakeSrc = (ig * 0.62 + (ig * 0.30 + 0.015) * inz * inAir) * this.intakeFlow;
      /* Ressonancias estreitas em vez de ruido largo. A literatura de
         auralizacao e explicita: a parte aguda do som de motor NAO deve ser
         tratada como ruido estocastico, e sim como portadoras de banda
         estreita moduladas pelos eventos. */
      const horn = this.bpHorn.process(intakeSrc);
      let intake = this.bpPlenum.process(intakeSrc) * 1.5 + horn * 0.8 + intakeSrc * 0.10;
      /* ROSNADO. Boca aberta e puxao forte: a coluna de ar nao acompanha, a
         onda achata e nascem multiplos dela. Preso a cada valvula, e nao sopro. */
      if (bite > 0) intake += Math.tanh(horn * 11) * 0.17 * bite * Math.min(1, this.intakeFlow * 1.4);
      intake = this.intakeHp.process(this.intakeLp.process(intake));

      /* ---------- 7. bloco e ruido mecanico ---------- */
      let blk = 0;
      for (let r = 0; r < this.blockRes.length; r++) {
        blk += this.blockRes[r].bq.process(blockExcite) * this.blockRes[r].gain;
      }
      /* Cada impacto e um estalo de ruido, e nao um pulso igual ao outro.
         Pulsos identicos em cadencia fixa, passando por uma ressonancia de
         2,5 kHz, sao a receita da vogal "i": o trem de valvulas virava um
         "eeeee" de porta rangendo, com periodicidade 0,94. Nas gravacoes
         reais essa banda fica entre 0,2 e 0,3. */
      const tx = tickSum * this.tickNz.bi();
      const tick = (this.bpTick.process(tx) + this.bpTick2.process(tx) * 0.45)
        * me.tickLevel * (1 - 0.55 * Math.min(1, rpmNorm));
      const rumble = this.rumbleLp.process(this.nzBlock.process())
        * me.rumbleLevel * 0.35 * rpmNorm * (0.35 + 0.65 * gate);

      /* ---------- 8. motor de partida ---------- */
      this.crank.tick();
      const starter = this.crank.out * gSt;

      /* ---------- 10. ruido de ar MULTIPLICATIVO ---------- */
      /* Este e o truque do engine-sim que faltava aqui: em vez de SOMAR
         ruido (que vira chiado estacionario), o sinal do escapamento e
         MULTIPLICADO por um envelope de ruido de banda limitada, positivo.
         Como o ruido so existe onde ha sinal, ele nunca aparece sozinho -
         vira textura do proprio motor, e nao vento por cima dele. */
      const rPos = 0.5 + 0.5 * this.airNzLp.process(this.nzAir.bi() * 2.6);
      const rMix = 1 - airNoise + airNoise * clamp(rPos, 0, 2);
      let exL = radL * gEx * rMix;
      let exR = radR * gEx * rMix;
      /* RONCO. A faixa de 90 a 480 Hz do escape passa por uma saturacao
         macia: os pulsos empurram uns aos outros, como no cano de verdade
         quando a onda fica forte, e nascem harmonicos graves. E o peito. */
      if (growl > 0) {
        const low = this.growlLp.process(this.growlHp.process((exL + exR) * 0.5));
        const g = Math.tanh(low * 5.5) * 0.20 * growl;
        exL += g; exR += g;
      }

      /* ---------- 11. mistura e saida ---------- */
      const airMono = intake * gIn + (tick + rumble) * gMe + starter;
      const blkOut = blk * gBk;
      /* Largura estereo em meio/lado. Antes o canal direito era o esquerdo
         passado por um all-pass de 71 amostras: somados no ar (ou num
         alto-falante mono) viravam um filtro pente com dentes a cada
         676 Hz, e tudo que era ruido ganhava timbre metalico de
         videogame. Com +lado e -lado, a soma mono cancela o truque. */
      const side = this.sideHp.process(this.apR.process(airMono)) * 0.30;
      { const b = this.bedLp.process(this.bedHp.process(exL + exR + blkOut * 2)) * 0.5; this.bed += (b * b - this.bed) * bedK; }
      let l = exL + blkOut + airMono + side + this.pop.L * gPop;
      let r = exR + blkOut + airMono - side + this.pop.R * gPop;
      if (diesel) { l += this.knock.L * gKn; r += this.knock.R * gKn; }
      if (this.whine.on) { const w = this.whine.out * this.mix.whine; l += w; r += w * 0.9; }
      if (this.gearWhine.on) { const w = this.gearWhine.out * this.mix.whine; l += w * 0.9; r += w; }
      l *= master * this.lift; r *= master * this.lift;

      // uma pitada de derivada devolve o ataque que os filtros comeram
      if (hfGain > 0) {
        const mono = (l + r) * 0.5;
        const d = (mono - this.prevMono) * this.dScale;
        this.prevMono = mono;
        l += d * hfGain;
        r += d * hfGain;
      }

      l = this.airLpL.process(l);
      r = this.airLpR.process(r);
      // o turbo entra depois do passa-baixa geral: o jato da valvula vai
      // alem de 12 kHz e e esse ar que o separa de um chiado abafado
      if (this.turboOn) {
        l += this.turbo.L * gTb * master;
        r += this.turbo.R * gTb * master;
      }

      /* ---------- 12. nivelamento ---------- */
      /* Ganho automatico lento. Sem ele, a lenta fica 25 dB abaixo da carga
         plena e some; com ele no maximo, a dinamica some. O controle deixa
         o usuario escolher onde ficar. */
      if (leveling > 0) {
        const amp = Math.abs(l) > Math.abs(r) ? Math.abs(l) : Math.abs(r);
        this.levelEnv += (amp - this.levelEnv)
          * (amp > this.levelEnv ? this.levelAtk : this.levelRel);
        const want = this.levelEnv < 0.004 ? 1 : clamp(0.30 / this.levelEnv, 0.15, 6);
        this.levelGain += (want - this.levelGain) * this.levelRel;
        const g = 1 + (this.levelGain - 1) * leveling;
        l *= g; r *= g;
      }

      // saturacao suave (nunca hard clip: hard clip soa digital)
      l = l / (1 + Math.abs(l) * 0.65);
      r = r / (1 + Math.abs(r) * 0.65);

      outL[offset + s] = this.dcL.process(l);
      outR[offset + s] = this.dcR.process(r);
    }

    // Rede instavel? Zera TUDO e segue tocando na proxima amostra.
    for (let s = offset; s < offset + count; s++) {
      if (!Number.isFinite(outL[s]) || !Number.isFinite(outR[s])) {
        this.clear();
        this.rescues++;       // tem de ficar em zero: os testes conferem
        outL.fill(0, offset, offset + count);
        outR.fill(0, offset, offset + count);
        break;
      }
    }
  }
}


/* =================================================================
 * AudioWorkletProcessor
 * ================================================================= */

const PHYS_SUB = 32;          // passo da fisica, em amostras (~0,67 ms)
const TELEMETRY_BLOCKS = 16;  // ~23 Hz de telemetria para a interface

class EngineProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const profile = (options.processorOptions && options.processorOptions.profile);
    this.phys = new EnginePhysics(profile);
    this.synth = new EngineSynth(profile);
    this.blocks = 0;
    this.quick = false;      // telemetria a cada centesimo: ha um cronometro ligado
    this.pending = null;
    this.fade = 1;
    this.alive = true;
    this.port.onmessage = (e) => this.onMessage(e.data);
    this.port.postMessage({ type: 'ready', sampleRate: SR });
  }

  onMessage(msg) {
    switch (msg.type) {
      case 'controls':
        this.phys.setControls(msg);
        break;
      case 'profile':
        this.phys.setProfile(msg.profile);
        this.synth.setProfile(msg.profile);
        this.phys.reset();
        if (msg.warm) this.phys.warmStart();
        break;
      case 'retune':
        this.pending = msg;      // aplicado em process(), com o som abaixado
        break;
      case 'tune':
        this.synth.setTune(msg.values);
        break;
      case 'mix':
        this.synth.setMix(msg.values);
        break;
      case 'ecu':
        this.phys.setEcu(msg.values);
        this.synth.setEcu(msg.values);
        break;
      case 'rig':
        this.phys.setRig(msg.rig);
        break;
      case 'tow':
        this.phys.setTow(msg);
        break;
      case 'bump':
        this.phys.bump(msg.keep);
        break;
      case 'sleep':              // rival longe demais para se ouvir: nao gasta nada
        this.asleep = msg.on;
        break;
      case 'pace':
        this.quick = msg.fast;
        break;
      case 'backfire':
        this.synth.triggerBackfire(msg.strength);
        break;
      case 'reset':
        this.phys.reset();
        this.synth.clear();
        break;
      case 'stop':
        this.alive = false;
        break;
      default:
        break;
    }
  }

  /* Troca de peca com o motor ligado. A rede de tubos muda de tamanho, entao
     as ondas que estavam nela nao servem mais: o som desce em 40 ms, a peca
     entra, e ele volta. Giro, marcha e velocidade nao mudam. */
  applyPending() {
    const m = this.pending, y = this.synth;
    this.pending = null;
    const env = y.levelEnv, gain = y.levelGain, deg = y.crankDeg;
    this.phys.setProfile(m.profile);
    y.setProfile(m.profile);
    y.levelEnv = env; y.levelGain = gain; y.crankDeg = deg % m.profile.engine.cycleDeg;
    if (y.knock.on) y.knock.sync(y.crankDeg);
    y.setMix(m.mix); y.setTune(m.tune);
    this.phys.setEcu(m.ecu); y.setEcu(m.ecu);
  }

  process(inputs, outputs) {
    if (!this.alive) return false;
    if (this.asleep) return true;
    if (this.pending && this.fade <= 0) this.applyPending();

    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const L = out[0];
    const R = out.length > 1 ? out[1] : out[0];
    const n = L.length;

    const dt = PHYS_SUB * INV_SR;
    for (let off = 0; off < n; off += PHYS_SUB) {
      const count = Math.min(PHYS_SUB, n - off);
      this.phys.step(count * INV_SR);
      this.synth.render(this.phys, L, R, off, count);
    }

    if (this.pending || this.fade < 1) {
      const step = (this.pending ? -1 : 1) / (0.04 * SR);
      for (let s = 0; s < n; s++) {
        this.fade = clamp(this.fade + step, 0, 1);
        L[s] *= this.fade; if (R !== L) R[s] *= this.fade;
      }
    }

    this.blocks++;
    if (this.blocks % (this.quick || this.phys.rig ? 4 : TELEMETRY_BLOCKS) === 0) {
      const p = this.phys;
      this.port.postMessage({
        type: 'telemetry',
        rpm: p.rpm,
        speed: p.speed * 3.6,
        gear: p.gear,
        running: p.running,
        stalled: p.stalled,
        ignition: p.ignition,
        starter: p.starter,
        fuelCut: p.dfco,
        limiter: p.limiterCut > 0 || (p.diesel && p.running && p.govern < 0.6),
        limitRpm: p.activeLimit(),
        clutch: p.clutch,
        slipping: Math.abs(p.slip) > 1.2 && p.gear >= 0 && !p.burning,
        burn: p.burn, wheel: p.wheelSpeed,
        shifting: p.shiftTimer > 0,
        throttle: p.throttle,
        brake: p.brake,
        load: p.load,
        torque: p.lastTorque,
        time: p.time,
        dist: p.dist,
        spin: p.spin,
        foot: p.throttleIn,
        boost: p.boost,
        spool: p.spool,
        rotor: p.rotor,
        valve: p.valveOpen,
        pops: this.synth.pops,
        surge: p.surging ? clamp(-p.phi * 3, 0, 1) * p.surgeAmp : 0,
        turbo: !!(p.p.turbo && p.p.turbo.enabled)
      });
    }
    return true;
  }
}

registerProcessor('engine-processor', EngineProcessor);
