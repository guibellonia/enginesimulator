import { defineEngine } from './schema.js';

/*
 * Toyota 1JZ-GTE - 2.5 L, seis em linha, turbo simples (VVT-i / CT15B).
 * Cerca de 280 cv e 379 Nm, corte por volta de 7000 rpm.
 *
 * Mesma arquitetura do 2JZ (queima a cada 120 graus, ordem 1-5-3-6-2-4),
 * mas meio litro menor por cilindro: primarios mais curtos, turbo menor
 * que acorda antes e sobe de tom mais depressa, e um escapamento com o
 * corpo um pouco mais agudo. E o irmao nervoso do 2JZ.
 */
export const jz1jzGte = defineEngine({
  id: '1jz-gte',
  brand: 'Toyota',
  group: 'De rua',
  car: 'Toyota Chaser',
  spec: '1JZ-GTE 2.5 turbo',
  role: 'Toyota, 1996',
  label: 'Toyota 1JZ-GTE 2.5 turbo',
  description: 'Seis em linha 2.5, turbo simples, ordem 1-5-3-6-2-4. A suavidade do 2JZ, porém mais agudo e com um turbo que responde antes.',

  cylinders: [
    { fireAngle: 0, runner: 0.34 },   // cil 1
    { fireAngle: 480, runner: 0.29 }, // cil 2
    { fireAngle: 240, runner: 0.27 }, // cil 3
    { fireAngle: 600, runner: 0.27 }, // cil 4
    { fireAngle: 120, runner: 0.29 }, // cil 5
    { fireAngle: 360, runner: 0.34 }  // cil 6
  ],

  engine: {
    idleRpm: 750,
    stallRpm: 300,
    catchRpm: 260,
    limiterRpm: 7000,
    inertia: 0.27,

    torqueCurve: [
      [0, 70], [600, 150], [1000, 182], [1500, 205], [2000, 220],
      [2600, 232], [3200, 238], [4000, 236], [4800, 228], [5600, 214],
      [6400, 192], [7000, 172], [7800, 125]
    ],

    fric0: 8.0,
    fric1: 0.0047,
    fric2: 3.1e-7,
    pump: 0.0048,

    idleAirBase: 0.038,
    starterTorque: 115,
    starterMaxRpm: 330
  },

  turbo: {
    enabled: true,
    spoolRpm: 1800,         // turbo menor: acorda cedo
    fullRpm: 3300,
    spoolTime: 0.52,
    blowdownTime: 0.24,
    torqueGain: 1.60,       // 238 x 1,60 = 380 Nm
    maxBoost: 0.75,
    bovMode: 'valve',
    rotorRpm: 178000,       // rotor menor gira mais: assobio mais agudo
    coastTime: 1.1,
    whistleHz: 12500,
    huffHz: 350,
    whistleLevel: 0.55,
    whooshLevel: 0.48,
    turbineLevel: 0.24,
    bovLevel: 0.62,
    bovTime: 0.60,
    flutterTime: 1.20,
    flutterHz: 13,          // volume menor de coletor: surge um pouco mais rapido
    flutterLevel: 0.65,
    cooHz: 620,
    exhaustTransmit: 0.70,
    exhaustLp: 1500
  },

  combustion: {
    exhaustOpenDeg: 215,
    turbulence: 0.35,
    variance: 0.05,
    jitterDeg: 0.7,
    motoringLevel: 0.28, overrunLevel: 0.55
  },

  exhaust: {
    gasSpeed: 500,
    mainPipeLength: 2.35,
    damping: 2900,
    runnerDamping: 4300,
    flowNoise: 0.07,
    cylinderReflection: 0.70,
    muffler: { chamberLength: 0.42, feedback: -0.42, damping: 1250, amount: 0.68 },
    outletDamping: 2200,
    radiationHp: 88,
    gain: 2.27
  },

  intake: {
    openDeg: 210,
    plenumHz: 105,
    plenumQ: 4.4,
    hornHz: 600,
    hornQ: 3.0,
    airboxLp: 1800,
    gain: 0.45
  },

  mechanical: {
    blockResonances: [
      [168, 2.4, 1.00],
      [390, 2.8, 0.55],
      [800, 3.0, 0.30],
      [1550, 3.4, 0.14]
    ],
    blockGain: 0.55,
    rumbleHz: 130,
    rumbleLevel: 0.17,
    tickHz: 2700,
    tickQ: 4.2,
    tickLevel: 0.10,
    tickDecayMs: 0.33
  },

  backfire: { level: 2.1, decayMs: 3.2, overrunChance: 0.12 },
  ecu: { backfireMode: 'off', popIntensity: 1.0, flutterRate: 1.0, twoStepRpm: 4200, threeStepRpm: 6000 },

  starter: { whineHz: 1650, whineLevel: 0.50, grindHz: 250, grindLevel: 0.52, maxRpm: 400 },

  drivetrain: {
    gearRatios: [3.25, 1.96, 1.31, 1.00, 0.75],
    finalDrive: 3.90,
    wheelRadius: 0.315,
    mass: 1450,
    dragArea: 0.62,
    rollResist: 0.013,
    clutchCapacity: 420,
    efficiency: 0.91,
    shiftTime: 0.30,
    brakeForce: 12000
  },

  mix: { master: 1.1, exhaust: 1.0, intake: 0.45, block: 0.5, mech: 0.28, turbo: 0.5 },

  cabin: {
    wet: 0.41, lengthMs: 300, buildMs: 9, t60Ms: 175, lowpassHz: 3600,
    resonances: [[105, 3.2, 1.00], [210, 2.8, 0.70], [400, 2.2, 0.45], [820, 1.8, 0.27], [1550, 1.5, 0.12]],
    taps: [[0.0, 1.00], [2.2, -0.41], [5.1, 0.30], [8.6, -0.20], [13.4, 0.13]],
    seed: 11002
  }
});
