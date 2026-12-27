import { defineEngine } from './schema.js';

/*
 * Cummins 6BT 5.9 L 12 valvulas - seis em linha, bomba injetora mecanica,
 * turbo Holset. Referencia: ~160 a 215 cv, 540 a 600 Nm a 1600 rpm, cerca
 * de 20 psi, governado perto de 2700 rpm, ordem 1-5-3-6-2-4.
 *
 * Quase um litro por cilindro e nenhuma injecao piloto: o combustivel
 * entra todo de uma vez, demora a acender e queima num tranco. E a batida
 * seca e metalica de picape americana antiga, com o assobio do Holset
 * por cima - a roda e grande, entao ele canta mais grave que o de carro.
 */
export const cummins6bt = defineEngine({
  id: 'cummins-6bt',
  brand: 'Dodge',
  group: 'Diesel',
  car: 'Dodge Ram',
  spec: 'Cummins 6BT 5.9',
  role: 'Cummins, 1994',
  label: 'Cummins 5.9 6BT (picape)',
  description: 'Seis em linha 5.9 com bomba injetora mecânica e turbo Holset, ordem 1-5-3-6-2-4. Batida metálica na lenta, assobio forte de turbo grande em carga.',

  cylinders: [
    { fireAngle: 0, runner: 0.42 },   // cil 1
    { fireAngle: 480, runner: 0.36 }, // cil 2
    { fireAngle: 240, runner: 0.31 }, // cil 3
    { fireAngle: 600, runner: 0.31 }, // cil 4
    { fireAngle: 120, runner: 0.36 }, // cil 5
    { fireAngle: 360, runner: 0.42 }  // cil 6
  ],

  engine: {
    fuel: 'diesel',
    idleRpm: 780,
    stallRpm: 330,
    catchRpm: 170,
    limiterRpm: 2700,
    governorDroop: 260,     // governador de contrapesos: corta devagar
    inertia: 1.10,
    enrichTime: 1.4,
    dfcoBand: 320,

    torqueCurve: [
      [0, 180], [800, 300], [1200, 345], [1600, 362], [2000, 350],
      [2500, 318], [2900, 260], [3400, 150]
    ],
    fric0: 24.0,
    fric1: 0.0160,
    fric2: 1.6e-6,
    pump: 0.0050,

    idleAirBase: 0.070,
    idleKp: 1.80,
    idleKi: 1.20,
    starterTorque: 420,
    starterMaxRpm: 270
  },

  diesel: {
    gain: 0.46,
    hoodHz: 2700,
    pilots: [],             // tudo de uma vez: atraso longo, tranco seco
    riseMs: 0.15,
    knockIdle: 1.25,
    knockLoad: 0.62,
    variance: 0.10,
    cylSpread: 0.08,
    modes: [
      [470, 8, 1.18], [703, 10, 1.06], [960, 13, 1.12], [1300, 13, 0.83], [1582, 15, 1.07],
      [2050, 15, 0.60], [2660, 17, 0.42], [3199, 17, 0.29], [4640, 18, 0.18], [6609, 20, 0.12]
    ],
    hissLevel: 0.18,
    hissMs: 2.4,
    hissHz: 2800,
    rattle: 0.10,
    rattleHz: 1900,
    injectorLevel: 0.08,
    injectorHz: 3900,
    pumpEvery: 2,           // trem de engrenagens da bomba
    pumpLevel: 0.12
  },

  turbo: {
    enabled: true,
    spoolRpm: 1000,
    fullRpm: 1900,
    spoolTime: 0.95,
    blowdownTime: 0.40,
    torqueGain: 1.75,       // 360 x 1,75 = 630 Nm indicados
    maxBoost: 1.35,
    rotorRpm: 118000,
    rotorIdle: 0.16,
    coastTime: 1.5,
    whistleHz: 8600,
    huffHz: 280,
    whistleLevel: 1.10,     // a marca registrada: assobio que domina
    whooshLevel: 0.46,
    turbineLevel: 0.24,
    bovMode: 'none',
    flutterTime: 1.20,
    flutterHz: 10,
    flutterLevel: 0.75,
    cooHz: 430,
    exhaustTransmit: 0.72,
    exhaustLp: 1000
  },

  combustion: {
    exhaustOpenDeg: 230,
    turbulence: 0.16,
    variance: 0.045,
    jitterDeg: 0.7,
    motoringLevel: 0.42, overrunLevel: 0.50
  },

  exhaust: {
    gasSpeed: 440,
    mainPipeLength: 3.40,
    damping: 2300,
    runnerDamping: 3400,
    flowNoise: 0.07,
    muffler: { chamberLength: 0.62, feedback: -0.40, damping: 1000, amount: 0.62 },
    outletDamping: 1900,
    radiationHp: 48,
    gain: 3.92
  },

  intake: { openDeg: 210, plenumHz: 85, plenumQ: 2.4, hornHz: 430, hornQ: 1.6, airboxLp: 1300, gain: 0.38 },

  mechanical: {
    blockResonances: [[95, 2.3, 1.00], [230, 2.7, 0.75], [470, 3.0, 0.45], [960, 3.4, 0.22]],
    blockGain: 0.65,
    rumbleHz: 105,
    rumbleLevel: 0.26,
    tickHz: 2100,
    tickQ: 4.0,
    tickLevel: 0.055,
    tickDecayMs: 0.40
  },

  starter: { whineHz: 980, whineLevel: 0.50, grindHz: 180, grindLevel: 0.65, maxRpm: 300 },

  drivetrain: {
    // NV4500 de cinco marchas
    gearRatios: [5.61, 3.04, 1.67, 1.00, 0.73],
    finalDrive: 3.54,
    wheelRadius: 0.385,
    mass: 2900,
    dragArea: 1.25,
    rollResist: 0.014,
    clutchCapacity: 900,
    efficiency: 0.90,
    shiftTime: 0.45,
    brakeForce: 21000
  },

  mix: { master: 1.05, exhaust: 0.95, intake: 0.42, block: 0.60, mech: 0.30, turbo: 0.55, knock: 0.80 },
  synth: { airNoise: 0.18, hfGain: 0.02, leveling: 0.45 },

  cabin: {
    wet: 0.33, lengthMs: 330, buildMs: 9, t60Ms: 190, lowpassHz: 3800,
    resonances: [[78, 3.4, 1.00], [160, 3.0, 0.76], [325, 2.4, 0.50], [700, 1.9, 0.33], [1450, 1.6, 0.17]],
    taps: [[0.0, 1.00], [2.9, -0.43], [6.4, 0.31], [10.6, -0.21], [16.4, 0.13]],
    seed: 59012
  }
});
