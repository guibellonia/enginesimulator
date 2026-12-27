import { defineEngine } from './schema.js';

/*
 * VW 2.0 TDI (EA288) - quatro em linha, common rail, turbo de geometria
 * variavel. Referencia: 150 cv, 340 Nm de 1750 a 3000 rpm, ordem 1-3-4-2.
 *
 * O diesel moderno. A injecao piloto acende uma pitada de combustivel
 * antes da principal, e o degrau de pressao sai amaciado: em vez de
 * bater, ele ronrona. Os modos do bloco vieram de uma gravacao de um
 * VW T5 2.0 TDI em marcha lenta, e nao de chute.
 */
export const vw20Tdi = defineEngine({
  id: 'vw-20-tdi',
  brand: 'Volkswagen',
  group: 'Diesel',
  car: 'VW Golf TDI',
  spec: 'EA288 2.0 common rail',
  role: 'Volkswagen, 2013',
  label: 'VW 2.0 TDI (common rail)',
  description: 'Quatro em linha turbodiesel de 150 cv, common rail com injeção piloto. Batida seca e contida na lenta, redondo em carga.',

  cylinders: [
    { fireAngle: 0, runner: 0.30 },   // cil 1
    { fireAngle: 540, runner: 0.25 }, // cil 2
    { fireAngle: 180, runner: 0.25 }, // cil 3
    { fireAngle: 360, runner: 0.30 }  // cil 4
  ],

  engine: {
    fuel: 'diesel',
    idleRpm: 830,
    stallRpm: 380,
    catchRpm: 210,
    limiterRpm: 4700,
    governorDroop: 220,
    inertia: 0.30,          // volante bimassa pesado
    enrichTime: 1.1,

    // curva SEM pressao; o turbo multiplica por torqueGain
    torqueCurve: [
      [0, 60], [800, 130], [1200, 158], [1750, 176], [2500, 182],
      [3000, 180], [3500, 168], [4000, 152], [4500, 128], [5000, 80]
    ],
    fric0: 11.0,
    fric1: 0.0060,
    fric2: 4.0e-7,
    pump: 0.0016,           // sem borboleta quase nao ha freio motor

    idleAirBase: 0.075,
    idleKp: 2.20,
    idleKi: 1.40,
    starterTorque: 170,
    starterMaxRpm: 330
  },

  diesel: {
    gain: 0.52,
    hoodHz: 2400,
    pilots: [[-19, 0.26], [-10, 0.32]],
    riseMs: 0.24,
    knockIdle: 1.0,
    knockLoad: 0.40,
    variance: 0.10,
    cylSpread: 0.08,
    modes: [
      [562, 8, 1.18], [832, 11, 0.89], [1218, 13, 0.71], [1757, 15, 0.89],
      [2578, 17, 0.63], [2941, 17, 0.32], [3726, 18, 0.35], [4957, 20, 0.17], [6785, 20, 0.11]
    ],
    hissLevel: 0.18,
    hissMs: 2.4,
    hissHz: 3000,
    rattle: 0.10,
    rattleHz: 2500,
    injectorLevel: 0.08,
    injectorHz: 4300
  },

  turbo: {
    enabled: true,
    spoolRpm: 1100,
    fullRpm: 1900,          // geometria variavel: sopra quase da lenta
    spoolTime: 0.50,
    blowdownTime: 0.30,
    torqueGain: 1.95,       // 180 x 1,95 = 350 Nm
    maxBoost: 1.50,
    rotorRpm: 175000,
    rotorIdle: 0.22,        // as palhetas fechadas mantem o rotor vivo na lenta
    coastTime: 0.9,
    whistleHz: 12000,
    huffHz: 360,
    whistleLevel: 0.60,
    whooshLevel: 0.34,
    turbineLevel: 0.14,
    bovMode: 'none',
    flutterTime: 0.80,
    flutterHz: 14,
    flutterLevel: 0.45,
    cooHz: 600,
    exhaustTransmit: 0.60,
    exhaustLp: 800
  },

  combustion: {
    exhaustOpenDeg: 225,
    turbulence: 0.16,
    variance: 0.030,        // mistura pobre e injecao medida: ciclos iguais
    jitterDeg: 0.4,
    motoringLevel: 0.42
  },

  exhaust: {
    gasSpeed: 430,          // gas de diesel sai mais frio
    mainPipeLength: 2.70,
    damping: 1900,
    runnerDamping: 3200,
    flowNoise: 0.05,
    muffler: { chamberLength: 0.50, feedback: -0.42, damping: 800, amount: 0.86 }, // filtro de particulas
    outletDamping: 1700,
    radiationHp: 62,
    gain: 2.9
  },

  intake: { openDeg: 200, plenumHz: 120, plenumQ: 2.6, hornHz: 560, hornQ: 1.6, airboxLp: 1300, gain: 0.32 },

  mechanical: {
    blockResonances: [[125, 2.4, 1.00], [290, 2.8, 0.70], [560, 3.2, 0.40], [1220, 3.6, 0.16]],
    blockGain: 0.60,
    rumbleHz: 130,
    rumbleLevel: 0.20,
    tickHz: 2600,
    tickQ: 4.0,
    tickLevel: 0.04,
    tickDecayMs: 0.30
  },

  starter: { whineHz: 1350, whineLevel: 0.45, grindHz: 230, grindLevel: 0.55, maxRpm: 380 },

  drivetrain: {
    gearRatios: [3.77, 1.96, 1.26, 0.87, 0.86, 0.72],
    finalDrive: 3.68,
    wheelRadius: 0.317,
    mass: 1450,
    dragArea: 0.64,
    rollResist: 0.012,
    clutchCapacity: 480,
    efficiency: 0.92,
    shiftTime: 0.35,
    brakeForce: 12000
  },

  mix: { master: 1.1, exhaust: 0.85, intake: 0.40, block: 0.55, mech: 0.28, turbo: 0.45, knock: 0.80 },
  synth: { airNoise: 0.18, hfGain: 0.02, leveling: 0.45 },

  cabin: {
    wet: 0.33, lengthMs: 280, buildMs: 7, t60Ms: 160, lowpassHz: 4200,
    resonances: [[105, 3.2, 1.00], [215, 2.8, 0.74], [430, 2.2, 0.50], [860, 1.8, 0.32], [1650, 1.5, 0.18]],
    taps: [[0.0, 1.00], [2.1, -0.40], [4.9, 0.29], [8.3, -0.19], [13.1, 0.12]],
    seed: 20150
  }
});
