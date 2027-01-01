/*
 * schema.js
 * ------------------------------------------------------------------
 * Esquema de um "perfil de motor". Todo motor novo e apenas um objeto de
 * dados: nao ha codigo de sintese por motor. O worklet e um simulador
 * generico parametrizado por este objeto.
 *
 * Para criar um motor novo:
 *
 *   import { defineEngine } from './schema.js';
 *   export const meuV8 = defineEngine({
 *     id: 'v8-crossplane',
 *     label: 'V8 crossplane 5.0 L',
 *     cylinders: [ { fireAngle: 0, runner: 0.72 }, ... ],   // 8 entradas
 *     engine: { idleRpm: 700, limiterRpm: 6200, ... },
 *     exhaust: { mainPipeLength: 2.4, ... }
 *   });
 *
 * Tudo o que nao for informado herda de DEFAULT_PROFILE.
 * ------------------------------------------------------------------
 */

export const DEFAULT_PROFILE = {
  id: 'default',
  label: 'Motor generico',
  brand: '',                // marca do carro: e por ela que o catalogo se organiza
  group: 'De rua',          // colecao: um filtro do catalogo (ver js/ui/catalog.js)
  description: '',
  // o que aparece no catalogo; potencia, corte e layout saem dos dados abaixo
  car: '',                  // o carro
  spec: '',                 // o motor, em poucas palavras
  role: '',                 // de quem e ou de onde veio
  layout: '',               // so para corrigir o que a contagem de bancadas nao ve (VR6)
  noCat: false,             // ja sai da caixa sem catalisador
  openAir: false,           // ja sai da caixa com a admissao aberta

  /* ---------------------------------------------------------------
   * Geometria de queima.
   * fireAngle: angulo (graus de virabrequim, 0..cycleDeg) em que a valvula
   *            de escape daquele cilindro abre. A ordem de ignicao esta
   *            embutida aqui.
   * runner   : comprimento do primario do coletor, em metros. Diferencas
   *            entre cilindros sao o que faz um motor soar "irregular".
   * power    : forca propria do cilindro (1 = igual aos outros). Desenha as
   *            meias-ordens; nos motores calibrados veio de gravacao.
   * bank     : 0 ou 1, a linha de escapamento do cilindro. Num V8
   *            crossplane com escapamento duplo, cada bancada recebe
   *            pulsos a 90-180-180-270 graus em vez de 90 em 90 - e
   *            dessa irregularidade que nasce o ronco de V8.
   * --------------------------------------------------------------- */
  cylinders: [
    { fireAngle: 0, runner: 0.65 },
    { fireAngle: 180, runner: 0.65 },
    { fireAngle: 360, runner: 0.65 },
    { fireAngle: 540, runner: 0.65 }
  ],

  engine: {
    fuel: 'gasolina',       // 'gasolina' ou 'diesel' (ver o bloco diesel)
    governorDroop: 180,     // rpm que o governador do diesel leva para cortar
    cycleDeg: 720,          // 720 = quatro tempos, 360 = dois tempos
    inertia: 0.25,          // kg.m2 (virabrequim + volante)
    idleRpm: 820,
    stallRpm: 340,
    catchRpm: 280,          // rpm minimo para "pegar" na partida
    limiterRpm: 6600,
    limiterCutTime: 0.06,   // duracao do corte do limitador (s)
    enrichTime: 1.6,        // duracao do enriquecimento de partida (s)
    dfcoBand: 450,          // rpm acima da lenta para cortar combustivel

    // curva de torque indicado [rpm, Nm] a plena carga
    torqueCurve: [
      [0, 60], [600, 130], [1000, 168], [1500, 196], [2000, 212],
      [2600, 225], [3200, 232], [4000, 230], [4800, 221], [5500, 206],
      [6200, 186], [6800, 158], [7500, 110]
    ],

    // atrito mecanico: fric0 + fric1*rpm + fric2*rpm^2  (Nm)
    fric0: 7.0,
    fric1: 0.0045,
    fric2: 3.0e-7,
    // perda por bombeamento (produz o freio motor)
    pump: 0.0055,

    // marcha lenta (controlador PI da valvula de ar adicional)
    idleAirBase: 0.040,
    idleKp: 0.55,
    idleKi: 0.90,
    idleHunt: 0.0,          // vaivem da lenta (comando bravo faz a lenta oscilar)

    // Segundo comando (VTEC e parentes): acima de `rpm`, com o pe embaixo, o
    // motor troca de voz. rpm 0 = nao tem. O ganho de forca vai na curva.
    cam2: { rpm: 0, exhaust: 1.2, intake: 1.8, open: 1.0, longer: 1.08 },

    starterTorque: 95,      // Nm
    starterMaxRpm: 340
  },

  /* ---------------------------------------------------------------
   * Sobrealimentacao. enabled:false deixa o motor aspirado e nao custa
   * nada em CPU (o bloco inteiro e pulado).
   * --------------------------------------------------------------- */
  turbo: {
    enabled: false,
    spoolRpm: 2600,         // rpm em que a turbina comeca a soprar
    fullRpm: 4200,          // rpm de boost pleno
    spoolTime: 0.85,        // s, inercia do rotor subindo
    blowdownTime: 0.35,     // s, caindo (bem mais rapido)
    torqueGain: 1.55,       // multiplicador de torque em boost pleno
    maxBoost: 0.85,         // bar (so para o mostrador)
    // eixo: rotacao e pressao sao estados separados
    rotorRpm: 170000,       // rotacao do eixo em pressao plena
    rotorIdle: 0.14,        // fracao dessa rotacao na marcha lenta
    coastTime: 1.5,         // s, o rotor embalado perdendo giro
    count: 1,               // 2 = biturbo: dois eixos que batem entre si
    // som (ver TurboVoice em engine-processor.js)
    whooshLevel: 0.50,      // o ar entrando, por baixo do assobio
    huffHz: 330,            // corpo grave do sopro
    whistleHz: 11000,       // nota do assobio em rotacao plena (Evo X real: 12 a 14 kHz)
    whistleLevel: 0.45,
    turbineLevel: 0.30,     // sibilo que sai pela ponteira
    // 'valve'   = valvula de alivio, o jato unico ("pshhh")
    // 'flutter' = surge do compressor, o chacoalho ("stututu")
    // 'none'    = nada ao tirar o pe
    bovMode: 'valve',
    bovLevel: 0.75,
    bovHz: 0,               // nota da valvula ao abrir; 0 = 108% de whistleHz
    bovTime: 0.75,          // s ate a mola fechar a valvula
    flutterTime: 1.30,      // s de surge
    // Cadencia do surge em pressao plena, em Hz. Surge profundo e LENTO
    // (5 a 20 Hz): quem manda e o volume da pressurizacao. A partir daqui
    // a cadencia cai sozinha - ver stepTurbo().
    flutterHz: 11.5,
    flutterLevel: 0.70,
    cooHz: 560,             // nota do "u": entra em 1,1x isto e engrossa ate 0,4x
    // a turbina fica entre o coletor e o tubo: ela come os pulsos
    exhaustTransmit: 0.55,  // fracao da onda que passa para o escapamento
    exhaustLp: 900          // Hz, alisamento dos pulsos pela turbina
  },

  /* ---------------------------------------------------------------
   * Uivo de engrenamento: compressor mecanico ou cambio de dentes retos.
   * --------------------------------------------------------------- */
  whine: {
    enabled: false,
    kind: 'blower',         // 'blower' (compressor) ou 'gear' (cambio)
    order: 12.6,            // blower: lobulos por volta do motor (polia x lobulos)
    teeth: [14, 18, 21, 24, 26, 28],   // gear: dentes do pinhao de cada marcha
    harmonics: [1, 0.55, 0.35, 0.18, 0.10],
    caseHz: 1100,           // onde a carcaca ressoa
    level: 0.16
  },
  gearWhine: {
    enabled: false, kind: 'gear', teeth: [13, 16, 19, 22, 24, 26],
    harmonics: [1, 0.6, 0.4, 0.2, 0.1], caseHz: 1500, level: 0.12
  },

  /* ---------------------------------------------------------------
   * Diesel. So e lido quando engine.fuel === 'diesel'. Descreve a batida
   * da combustao no bloco, que e o que da a voz do motor.
   * --------------------------------------------------------------- */
  diesel: {
    gain: 1.0,
    hoodHz: 4000,           // Hz, quanto capo e lataria abafam a batida
    advanceDeg: 132,        // a queima acontece este tanto antes do escape abrir
    // injecoes piloto: [graus em relacao a principal, forca da batida]
    // vazio = bomba mecanica, tudo entra de uma vez
    pilots: [[-16, 0.30], [-8, 0.34]],
    riseMs: 0.22,           // duracao do degrau de pressao: menor = mais aspero
    knockIdle: 1.0,         // forca da batida com pouca carga
    knockLoad: 0.45,        // forca da batida puxando
    variance: 0.16,         // variacao de uma batida para a outra
    cylSpread: 0.14,        // diferenca fixa entre os cilindros
    // modos do bloco, cabecote e carter: [Hz, Q, ganho]
    modes: [
      [560, 6, 1.00], [830, 8, 0.80], [1220, 9, 0.70], [1757, 11, 0.80],
      [2578, 12, 0.75], [3726, 13, 0.55], [4957, 14, 0.35], [6785, 14, 0.25]
    ],
    hissLevel: 0.35,        // parte difusa de cada batida
    hissMs: 1.6,
    hissHz: 5200,
    rattle: 0.10,           // chocalho de fundo (engrenagens, folgas)
    rattleHz: 2200,
    injectorLevel: 0.6,     // estalo dos injetores
    injectorHz: 4200,
    pumpEvery: 0,           // bomba mecanica: um tranco a cada N cilindros
    pumpLevel: 0.0
  },

  /* ---------------------------------------------------------------
   * Pulso de combustao / blowdown do escapamento
   * --------------------------------------------------------------- */
  combustion: {
    exhaustOpenDeg: 220,    // duracao do pulso, em graus de virabrequim
    turbulence: 0.35,       // modulacao por ruido do jato de gases
    variance: 0.035,        // variacao de forca ciclo a ciclo
    cylSpread: 0.10,        // diferenca fixa de forca entre cilindros: da a meia-ordem
    ragged: 1.0,            // irregularidade de ciclo a ciclo (rotativo: ~0.1)
    jitterDeg: 0.6,         // atraso aleatorio da queima
    motoringLevel: 0.30,    // pulso de bombeamento (partida)
    overrunLevel: 0.62,     // forca do pulso no freio motor, com o pe fora
    // Comando bravo ("chop"): com muito cruzamento de valvulas, na lenta a
    // mistura queima mal e cada ciclo sai diferente. E disso que vem o
    // "prap prap prap" - o motor engasgando ritmicamente parado.
    faces: null,            // rotativo: forca de cada face, [[a, b, c], [a, b, c]] por rotor
    /* rotativo com janela brava: a conta de queimas que se repete na lenta.
       fires: forca de cada queima do ciclo (0 = falhou); hold: bombeamento
       que sobra nas que falham; snap: quanto a primeira e mais seca; slip:
       chance de errar a conta; fade: rpm acima da lenta ate o motor limpar */
    brap: null,
    lopeVariance: 0.0,      // variacao extra de forca na lenta
    lopeMisfire: 0.0        // probabilidade de ciclo quase falhado na lenta
  },

  /* ---------------------------------------------------------------
   * Estouro no escapamento (backfire). Combustivel nao queimado pega
   * fogo na ponteira: um estalo com corpo, sem nota (ver PopVoice).
   * --------------------------------------------------------------- */
  backfire: {
    level: 2.2,             // forca do estouro
    decayMs: 3.5,           // duracao (curtissima: e um estalo)
    overrunChance: 0.10,    // chance por ignicao durante o corte em desaceleracao
    remap: ''               // mapa da central: '' = de fabrica, 'pops' ou 'borbulha' (ver remap() no worklet)
  },

  /* Ajustes de "chip" que a interface controla em tempo real. */
  ecu: {
    backfireMode: 'off',    // off | overrun | antilag | 2step | 3step
    popIntensity: 1.0,
    flutterRate: 1.0,       // cadencia do stututu (multiplicador)
    twoStepRpm: 4200,       // limitador de largada
    threeStepRpm: 6000      // segundo limitador, com o carro andando
  },

  /* ---------------------------------------------------------------
   * Escapamento: rede de guias de onda
   * --------------------------------------------------------------- */
  exhaust: {
    banks: 1,               // 1 = coletor unico; 2 = escapamento duplo (V8)
    bankSpread: 0.12,       // diferenca de comprimento entre as duas linhas
    zoomies: false,         // um cano aberto por cilindro, sem coletor (dragster)
    pairs: 0,               // coletor 4-2-1: metros de cano entre a primeira juncao e a segunda; 0 = 4 em 1
    cross: null,            // cruzamento entre as duas linhas: { kind: 'x' | 'h' | 'y', at: fracao do cano }
    valve: null,            // escape com valvula: { rpm: abre em, shut: quanto passa fechado }
    width: 0.56,            // quanto cada ouvido separa as duas ponteiras: 0 = juntas, 1 = uma de cada lado
    gasSpeed: 480,          // m/s (velocidade do som no gas quente)
    injectGain: 1.0,
    cylinderReflection: 0.72,
    mainPipeLength: 1.70,   // m, do coletor ate o abafador
    damping: 3000,          // Hz, perdas de parede no tubo
    runnerDamping: 4500,    // Hz, perdas no primario (volta ao cilindro)
    flowNoise: 0.09,        // ruido de fluxo, aberto pelos pulsos
    muffler: {
      chamberLength: 0.35,  // m, camara de expansao
      feedback: -0.45,
      damping: 1300,        // Hz
      amount: 0.75          // 0 = escapamento aberto, 1 = totalmente abafado
    },
    outletReflection: -0.50, // extremidade aberta reflete invertido
    outletDamping: 2400,     // Hz
    radiationHp: 90,         // Hz, radiacao da ponteira
    outletGain: 1.0,
    open: 1.6,               // agudo do escape devolvido na ponteira (0 = abafado)
    steepen: 1.0,            // quanto a onda se empina em carga: o "rasgado"
    octave: 0,              // dobro de cada nota criado pela onda forte: 0 = nenhum, 1.5 = quase igual a ela
    bark: [],                // latido do cano: [[Hz, Q, ganho], ...]
    gain: 1.0
  },

  /* ---------------------------------------------------------------
   * Admissao: ruido de fluxo aberto pelos eventos de valvula
   * --------------------------------------------------------------- */
  intake: {
    openDeg: 150,
    offsetDeg: 180,         // defasagem em relacao ao escape
    plenumHz: 110,          // ressonancia de Helmholtz do plenum
    plenumQ: 4.5,
    hornHz: 640,            // boca do filtro de ar
    hornQ: 3.0,
    airboxLp: 1400,         // Hz, abafamento da caixa de ar
    air: 1,                 // quanto de sopro vai junto com a puxada de cada valvula
    bite: 0,                // rosnado da boca aberta, em multiplos da ressonancia dela
    gain: 0.45
  },

  /* ---------------------------------------------------------------
   * Bloco e ruido mecanico
   * --------------------------------------------------------------- */
  mechanical: {
    // ressonancias do bloco excitadas pela combustao: [Hz, Q, ganho]
    blockResonances: [
      [185, 2.4, 1.00],
      [420, 2.8, 0.55],
      [880, 3.2, 0.28],
      [1650, 3.5, 0.12]
    ],
    blockGain: 0.6,
    rumbleHz: 140,
    rumbleLevel: 0.18,
    // Trem de valvulas: IMPACTO curto, nao sopro. Com decaimento longo
    // os eventos se encostam e viram chocalho continuo.
    tickHz: 2400,           // tuchos / comando de valvulas
    tickQ: 4.0,
    tickLevel: 0.10,
    tickDecayMs: 0.35
  },

  starter: {
    whineHz: 1750,
    whineLevel: 0.50,
    grindHz: 260,
    grindLevel: 0.50,
    teeth: 112,             // dentes da cremalheira: a nota da engrenagem
    squeeze: 0.95,          // quanto cada compressao freia o arranque: o "ruum, ruum"
    maxRpm: 420
  },

  drivetrain: {
    gearRatios: [3.55, 2.05, 1.39, 1.03, 0.83, 0.69],
    finalDrive: 3.94,
    wheelRadius: 0.313,     // m
    mass: 1380,             // kg
    dragArea: 0.66,         // Cd * A (m2)
    rollResist: 0.014,
    drive: 'traseira',      // rodas que empurram: 'dianteira', 'traseira' ou 'integral'
    grip: 0.62,             // g que elas seguram; o de cada carro esta em traction.js
    clutchCapacity: 380,    // Nm
    efficiency: 0.92,
    shiftTime: 0.35,        // s com a embreagem aberta
    brakeForce: 11000       // N com o pedal de freio no fundo (~0,8 g)
  },

  /* ---------------------------------------------------------------
   * Convolucao de saida. A rede de guias de onda cobre o tubo; a IR
   * cobre o resto do mundo: a carcaca do abafador, o vao do motor, o
   * chao, a distancia ate o ouvinte. Ver js/audio/impulse.js.
   * --------------------------------------------------------------- */
  cabin: {
    wet: 0.39,             // 0 = so o guia de onda, 1 = so o convolvido
    lengthMs: 320,
    buildMs: 9,           // tempo ate o pico da IR
    t60Ms: 190,           // queda de 60 dB
    lowpassHz: 3250,
    highpassHz: 55,
    airNoiseHz: 2000,     // banda do ruido de ar multiplicativo
    resonances: [
      [95, 3.2, 1.00], [185, 2.8, 0.70], [355, 2.2, 0.45],
      [720, 1.8, 0.26], [1350, 1.5, 0.12]
    ],
    taps: [[0.0, 1.00], [2.6, -0.42], [5.9, 0.30], [9.7, -0.21], [15.3, 0.14]],
    spread: 0.28,
    seed: 20260903
  },

  /* Estagios finais, na linha do Synthesizer do engine-sim. */
  synth: {
    growl: 1.0,           // ronco: peso da faixa de 90 a 480 Hz do escape
    airNoise: 0.35,       // profundidade do ruido de ar MULTIPLICATIVO
    hfGain: 0.02,         // mistura de derivada (o hf_gain deles)
    leveling: 0.45,       // ganho automatico: 0 = dinamica real, 1 = nivelado
    idle: 1               // reforco so da marcha lenta (2 = o dobro)
  },

  /* mixagem inicial (o usuario ajusta na interface) */
  mix: { master: 1.7, exhaust: 1.0, intake: 0.5, block: 0.5, mech: 0.3, turbo: 0.8, knock: 0.7, whine: 0.7 }
};

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(base, patch) {
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  for (const k of Object.keys(patch || {})) {
    const b = out[k];
    const v = patch[k];
    out[k] = (isPlainObject(b) && isPlainObject(v)) ? deepMerge(b, v) : v;
  }
  return out;
}

/**
 * Cria um perfil completo a partir de um objeto parcial. `family` entra por
 * baixo dele: uma arquitetura de layouts.js ou outro motor.
 */
export function defineEngine(partial, family = {}) {
  const p = deepMerge(deepMerge(DEFAULT_PROFILE, family), partial);
  validateProfile(p);
  return p;
}

/** Checagens baratas que evitam perfis silenciosamente quebrados. */
export function validateProfile(p) {
  if (!Array.isArray(p.cylinders) || p.cylinders.length === 0) {
    throw new Error(`perfil "${p.id}": lista de cilindros vazia`);
  }
  for (const c of p.cylinders) {
    if (!(c.fireAngle >= 0 && c.fireAngle < p.engine.cycleDeg)) {
      throw new Error(`perfil "${p.id}": fireAngle fora de 0..${p.engine.cycleDeg}`);
    }
    if (!(c.runner > 0.05 && c.runner < 4)) {
      throw new Error(`perfil "${p.id}": runner deve estar entre 0,05 m e 4 m`);
    }
  }
  if (p.engine.fuel !== 'gasolina' && p.engine.fuel !== 'diesel') {
    throw new Error(`perfil "${p.id}": fuel deve ser 'gasolina' ou 'diesel'`);
  }
  if (p.engine.idleRpm <= p.engine.stallRpm) {
    throw new Error(`perfil "${p.id}": idleRpm precisa ser maior que stallRpm`);
  }
  return p;
}

/** Frequencia de ignicao (Hz) - util para a interface. */
export function firingFrequency(profile, rpm) {
  const perRev = profile.cylinders.length * (360 / profile.engine.cycleDeg);
  return (rpm / 60) * perRev;
}
