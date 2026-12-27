import { defineEngine } from './schema.js';

/*
 * V8 5.0 L crossplane biturbo, estilo Mustang Coyote preparado.
 *
 * Ordem de ignicao Ford Coyote: 1-5-4-8-6-3-7-2, uma queima a cada 90
 * graus. Os cilindros 1 a 4 ficam numa bancada e 5 a 8 na outra, cada
 * uma com o seu turbo e a sua linha de escapamento:
 *
 *   bancada 0 (1,2,3,4): 0, 180, 450, 630  -> 180 270 180  90
 *   bancada 1 (5,6,7,8): 90, 270, 360, 540 -> 180  90 180 270
 *
 * Ou seja: mantem o ronco irregular de V8 crossplane, mas com a turbina
 * de cada lado comendo o estalo dos pulsos. O resultado e um grave mais
 * pesado e fechado que o do V8 aspirado, com o ar por cima.
 */
export const mustangV8Turbo = defineEngine({
  id: 'mustang-v8-turbo',
  brand: 'Ford',
  group: 'Esportivos',
  car: 'Mustang biturbo',
  spec: 'Coyote V8 5.0 biturbo',
  role: 'Preparado',
  label: 'V8 5.0 biturbo (estilo Coyote)',
  description: 'Crossplane biturbo, ordem 1-5-4-8-6-3-7-2, um turbo por bancada. Ronco irregular de V8 com os pulsos abafados pelas turbinas e muito ar por cima.',

  cylinders: [
    { fireAngle: 0, runner: 0.46, bank: 0 },   // cil 1
    { fireAngle: 630, runner: 0.40, bank: 0 }, // cil 2
    { fireAngle: 450, runner: 0.38, bank: 0 }, // cil 3
    { fireAngle: 180, runner: 0.42, bank: 0 }, // cil 4
    { fireAngle: 90, runner: 0.46, bank: 1 },  // cil 5
    { fireAngle: 360, runner: 0.40, bank: 1 }, // cil 6
    { fireAngle: 540, runner: 0.38, bank: 1 }, // cil 7
    { fireAngle: 270, runner: 0.42, bank: 1 }  // cil 8
  ],

  engine: {
    idleRpm: 720,
    stallRpm: 380,
    catchRpm: 275,
    limiterRpm: 7200,       // Coyote gira alto
    inertia: 0.38,

    // curva FORA de boost; os turbos multiplicam por torqueGain
    torqueCurve: [
      [0, 75], [600, 200], [1000, 280], [1500, 360], [2000, 425],
      [2600, 480], [3200, 512], [4000, 530], [4800, 524], [5600, 505],
      [6400, 470], [7200, 405], [7800, 320]
    ],

    fric0: 11.0,
    fric1: 0.0054,
    fric2: 3.6e-7,
    pump: 0.0055,

    idleAirBase: 0.044,
    starterTorque: 250,
    starterMaxRpm: 390
  },

  turbo: {
    enabled: true,
    spoolRpm: 2300,
    fullRpm: 4200,
    spoolTime: 0.80,        // dois turbos grandes: sopra forte, mas demora
    blowdownTime: 0.30,
    torqueGain: 1.70,       // 530 x 1,70 = 900 Nm
    maxBoost: 0.90,
    bovMode: 'valve',
    count: 2,               // um turbo por bancada
    rotorRpm: 135000,       // rodas grandes giram menos: assobio mais grave
    rotorIdle: 0.12,
    coastTime: 1.9,
    whistleHz: 9500,
    huffHz: 270,
    whistleLevel: 0.50,
    whooshLevel: 0.62,
    turbineLevel: 0.24,
    bovLevel: 0.75,
    bovTime: 0.85,
    flutterTime: 1.60,
    flutterHz: 9.5,        // volume grande de coletor: surge ainda mais lento
    flutterLevel: 0.75,
    cooHz: 480,
    exhaustTransmit: 0.68,
    exhaustLp: 1250
  },

  combustion: {
    exhaustOpenDeg: 230,
    turbulence: 0.35,
    variance: 0.045,
    jitterDeg: 0.8,
    motoringLevel: 0.28, overrunLevel: 0.42
  },

  exhaust: {
    banks: 2,
    bankSpread: 0.14,
    gasSpeed: 500,
    mainPipeLength: 2.45,
    damping: 2800,
    runnerDamping: 4200,
    flowNoise: 0.07,
    cylinderReflection: 0.72,
    muffler: { chamberLength: 0.44, feedback: -0.40, damping: 1250, amount: 0.58 },
    outletReflection: -0.52,
    outletDamping: 2200,
    radiationHp: 68,
    gain: 3.91                // a turbina come energia: o escape precisa de ganho
  },

  intake: {
    openDeg: 170,
    plenumHz: 95,
    plenumQ: 4.2,
    hornHz: 540,
    hornQ: 2.8,
    airboxLp: 1900,
    gain: 0.45
  },

  mechanical: {
    blockResonances: [
      [130, 2.3, 1.00],
      [320, 2.7, 0.58],
      [680, 3.0, 0.30],
      [1320, 3.3, 0.14]
    ],
    blockGain: 0.60,
    rumbleHz: 112,
    rumbleLevel: 0.18,
    tickHz: 2300,
    tickQ: 3.8,
    tickLevel: 0.10,
    tickDecayMs: 0.35
  },

  backfire: { level: 2.4, decayMs: 3.8, overrunChance: 0.13 },
  ecu: { backfireMode: 'off', popIntensity: 1.0, flutterRate: 1.0, twoStepRpm: 4000, threeStepRpm: 5800 },

  starter: { whineHz: 1420, whineLevel: 0.50, grindHz: 225, grindLevel: 0.58, maxRpm: 390 },

  drivetrain: {
    // Getrag MT82 de seis marchas
    gearRatios: [3.66, 2.43, 1.69, 1.32, 1.00, 0.65],
    finalDrive: 3.55,
    wheelRadius: 0.343,
    mass: 1720,
    dragArea: 0.66,
    rollResist: 0.014,
    clutchCapacity: 800,
    efficiency: 0.91,
    shiftTime: 0.30,
    brakeForce: 14500
  },

  mix: { master: 1.0, exhaust: 1.0, intake: 0.45, block: 0.5, mech: 0.28, turbo: 0.5 },

  cabin: {
    // V8 turbo: o mesmo vao grande, porem bem mais abafado
    wet: 0.44, lengthMs: 380, buildMs: 12, t60Ms: 230, lowpassHz: 2850,
    resonances: [[70, 3.5, 1.00], [140, 3.0, 0.74], [272, 2.4, 0.48], [540, 1.9, 0.28], [1050, 1.6, 0.13]],
    taps: [[0.0, 1.00], [3.4, -0.45], [7.4, 0.32], [12.0, -0.22], [18.4, 0.14]],
    seed: 55005
  }
});
