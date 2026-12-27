import { defineEngine } from './schema.js';

/*
 * V8 6.2 L crossplane com comando bravo ("chopped cam"), estilo Corvette
 * preparado. Aspirado, escapamento duplo praticamente livre.
 *
 * De onde vem o "prap prap prap":
 *
 *  1) ESCAPAMENTO DUPLO + VIRABREQUIM CROSSPLANE. Este e o ponto central.
 *     A ordem de ignicao e 1-8-7-2-6-5-4-3, uma queima a cada 90 graus.
 *     Mas os cilindros impares ficam numa bancada e os pares na outra, e
 *     cada tubo so escuta a sua metade:
 *
 *       bancada esquerda (1,3,5,7): 0, 180, 450, 630  -> 180 270 180  90
 *       bancada direita  (2,4,6,8): 90, 270, 360, 540 -> 180  90 180 270
 *
 *     Ou seja, cada ponteira recebe pulsos DESIGUAIS. Essa irregularidade
 *     e o ronco de V8. Se as duas bancadas fossem juntadas num coletor so
 *     (um X-pipe perfeito), o espacamento viraria 90 em 90 e o motor
 *     soaria liso, como um V8 flatplane de Ferrari.
 *
 *  2) COMANDO BRAVO. Muito cruzamento de valvulas: na marcha lenta entra
 *     gas queimado de volta no cilindro, a mistura fica pobre e instavel,
 *     e cada ciclo queima diferente do anterior - as vezes quase falha.
 *     E o engasgo ritmico. Aqui isso e lopeVariance + lopeMisfire.
 *
 *  3) LENTA QUE VAGUEIA. Sem vacuo estavel, a lenta oscila sozinha
 *     (idleHunt), e a rotacao sobe e desce junto com o ronco.
 *
 *  4) ESCAPAMENTO QUASE LIVRE: abafador com pouca acao (amount 0,40),
 *     tubo largo e ponteira grande - o estalo do pulso chega inteiro.
 */
export const corvetteV8Cam = defineEngine({
  id: 'corvette-v8-cam',
  brand: 'Chevrolet',
  group: 'Esportivos',
  car: 'Corvette de comando bravo',
  spec: 'V8 6.2 aspirado',
  role: 'Preparado',
  noCat: true,
  label: 'V8 6.2 com comando bravo',
  description: 'Aspirado, ordem 1-8-7-2-6-5-4-3, escapamento duplo com bancadas separadas. O comando bravo faz a lenta engasgar e vaguear: é daí que sai o "prap prap prap".',

  /* angulo de queima / primario / bancada.
     impares na bancada 0, pares na bancada 1. */
  cylinders: [
    { fireAngle: 0, runner: 0.84, bank: 0 },   // cil 1
    { fireAngle: 270, runner: 0.82, bank: 1 }, // cil 2
    { fireAngle: 630, runner: 0.78, bank: 0 }, // cil 3
    { fireAngle: 540, runner: 0.76, bank: 1 }, // cil 4
    { fireAngle: 450, runner: 0.74, bank: 0 }, // cil 5
    { fireAngle: 360, runner: 0.72, bank: 1 }, // cil 6
    { fireAngle: 180, runner: 0.80, bank: 0 }, // cil 7
    { fireAngle: 90, runner: 0.86, bank: 1 }   // cil 8
  ],

  engine: {
    idleRpm: 900,           // comando bravo nao segura lenta baixa
    stallRpm: 400,
    catchRpm: 275,
    limiterRpm: 6500,
    inertia: 0.42,          // virabrequim e volante de V8 grande
    idleHunt: 0.17,         // a lenta vagueia sozinha

    // com muito comando o torque some embaixo e nasce em cima
    torqueCurve: [
      [0, 70], [600, 190], [1000, 260], [1500, 340], [2000, 410],
      [2600, 470], [3200, 515], [4000, 550], [4600, 562], [5200, 556],
      [5900, 528], [6500, 470], [7200, 360]
    ],

    fric0: 12.0,
    fric1: 0.0058,
    fric2: 4.0e-7,
    pump: 0.0060,

    idleAirBase: 0.052,
    idleKp: 0.42,           // proposital: governador mole, lenta instavel
    idleKi: 0.55,
    starterTorque: 260,   // V8 grande com muito atrito exige arranque forte
    starterMaxRpm: 400
  },

  combustion: {
    exhaustOpenDeg: 250,    // comando de longa duracao
    turbulence: 0.35,
    variance: 0.06,
    jitterDeg: 1.6,         // faisca menos precisa
    motoringLevel: 0.30, overrunLevel: 0.42,
    lopeVariance: 0.55,     // <- o "chop"
    lopeMisfire: 0.10       // <- o engasgo
  },

  exhaust: {
    open: 2.6,
    banks: 2,               // <- as duas linhas separadas: o ronco de V8
    bankSpread: 0.16,
    gasSpeed: 500,
    mainPipeLength: 2.30,
    damping: 3400,
    runnerDamping: 5200,
    flowNoise: 0.08,
    cylinderReflection: 0.74,
    muffler: { chamberLength: 0.40, feedback: -0.36, damping: 1900, amount: 0.40 },
    outletReflection: -0.55,
    outletDamping: 2800,
    radiationHp: 62,        // ponteira grande: muito corpo no grave
    gain: 1.67
  },

  intake: {
    openDeg: 165,
    plenumHz: 85,
    plenumQ: 4.0,
    hornHz: 480,
    hornQ: 2.8,
    airboxLp: 2200,
    gain: 0.55
  },

  mechanical: {
    blockResonances: [
      [120, 2.2, 1.00],
      [300, 2.6, 0.60],
      [640, 3.0, 0.32],
      [1250, 3.2, 0.15]
    ],
    blockGain: 0.65,
    rumbleHz: 105,
    rumbleLevel: 0.20,
    tickHz: 2200,
    tickQ: 3.6,
    tickLevel: 0.13,        // comando bravo bate um pouco mais
    tickDecayMs: 0.40
  },

  backfire: { level: 2.6, decayMs: 4.0, overrunChance: 0.16 },
  ecu: { backfireMode: 'off', popIntensity: 1.0, twoStepRpm: 3800, threeStepRpm: 5600 },

  starter: { whineHz: 1350, whineLevel: 0.50, grindHz: 210, grindLevel: 0.60, maxRpm: 380 },

  drivetrain: {
    // Tremec TR6060 de seis marchas
    gearRatios: [2.66, 1.78, 1.30, 1.00, 0.80, 0.63],
    finalDrive: 3.42,
    wheelRadius: 0.345,
    mass: 1520,
    dragArea: 0.58,
    rollResist: 0.013,
    clutchCapacity: 700,
    efficiency: 0.92,
    shiftTime: 0.28,
    brakeForce: 14000
  },

  mix: { master: 1.2, exhaust: 1.0, intake: 0.4, block: 0.55, mech: 0.3, turbo: 0 },

  cabin: {
    // V8 aspirado com escapamento aberto: vao grande, cauda longa
    wet: 0.45, lengthMs: 420, buildMs: 13, t60Ms: 265, lowpassHz: 3800,
    resonances: [[72, 3.6, 1.00], [148, 3.0, 0.76], [288, 2.4, 0.50], [575, 2.0, 0.30], [1120, 1.6, 0.15]],
    taps: [[0.0, 1.00], [3.6, -0.46], [7.9, 0.33], [12.8, -0.23], [19.5, 0.15], [27.0, -0.10]],
    seed: 88008
  }
});
