import { defineEngine } from './schema.js';

/*
 * Scania DC16 - V8 de 16,4 L a 90 graus, 130 x 154 mm, ordem
 * 1-5-4-2-6-3-7-8. Referencia: 730 cv e 3500 Nm de 1000 a 1400 rpm;
 * trabalha entre 1000 e 1900 rpm.
 *
 * Dois litros por cilindro girando devagar: em 1200 rpm sao so 80
 * ignicoes por segundo, grave a ponto de cada uma quase se ouvir solta.
 * Os cilindros 1 a 4 ficam numa bancada e 5 a 8 na outra, e com essa
 * ordem cada bancada recebe os pulsos assim:
 *
 *   bancada 0 (1,2,3,4): 0, 180, 270, 450   -> 180  90 180 270
 *   bancada 1 (5,6,7,8): 90, 360, 540, 630  -> 270 180  90 180
 *
 * E a mesma irregularidade de um V8 crossplane a gasolina, so que tres
 * vezes mais lenta. Dai o ronco que balanca, com escapamento direto.
 */
export const scaniaV8 = defineEngine({
  id: 'scania-v8',
  brand: 'Scania',
  group: 'Diesel',
  car: 'Scania V8',
  spec: 'V8 16.4',
  role: 'Scania',
  label: 'Scania V8 16.4 (carreta)',
  description: 'V8 a 90 graus de 16,4 litros e 3500 Nm, ordem 1-5-4-2-6-3-7-8, escapamento duplo aberto. Ronco gravíssimo e irregular em baixo giro.',

  cylinders: [
    { fireAngle: 0, runner: 0.62, bank: 0 },   // cil 1
    { fireAngle: 270, runner: 0.54, bank: 0 }, // cil 2
    { fireAngle: 450, runner: 0.48, bank: 0 }, // cil 3
    { fireAngle: 180, runner: 0.42, bank: 0 }, // cil 4
    { fireAngle: 90, runner: 0.62, bank: 1 },  // cil 5
    { fireAngle: 360, runner: 0.54, bank: 1 }, // cil 6
    { fireAngle: 540, runner: 0.48, bank: 1 }, // cil 7
    { fireAngle: 630, runner: 0.42, bank: 1 }  // cil 8
  ],

  engine: {
    fuel: 'diesel',
    idleRpm: 550,
    stallRpm: 240,
    catchRpm: 130,
    limiterRpm: 2100,
    governorDroop: 200,
    inertia: 4.2,
    enrichTime: 1.4,
    dfcoBand: 260,

    torqueCurve: [
      [0, 800], [500, 1300], [800, 1620], [1000, 1760], [1400, 1780],
      [1700, 1560], [1900, 1380], [2200, 1050], [2600, 500]
    ],
    fric0: 90.0,
    fric1: 0.080,
    fric2: 1.6e-5,
    pump: 0.030,

    idleAirBase: 0.080,
    idleKp: 2.40,
    idleKi: 1.40,
    starterTorque: 1500,
    starterMaxRpm: 210
  },

  diesel: {
    gain: 0.52,
    hoodHz: 2300,
    pilots: [[-11, 0.36]],
    riseMs: 0.24,
    knockIdle: 1.05,
    knockLoad: 0.45,
    variance: 0.10,
    cylSpread: 0.08,
    // bloco enorme: tudo desce de frequencia
    modes: [
      [390, 7, 1.18], [560, 8, 1.12], [760, 11, 1.00], [1020, 13, 0.94], [1400, 14, 0.83],
      [1900, 15, 0.54], [2500, 17, 0.34], [3300, 17, 0.21], [4500, 18, 0.12]
    ],
    hissLevel: 0.18,
    hissMs: 2.4,
    hissHz: 2500,
    rattle: 0.10,
    rattleHz: 1500,
    injectorLevel: 0.08,
    injectorHz: 3600,
    pumpEvery: 2,
    pumpLevel: 0.12
  },

  turbo: {
    enabled: true,
    spoolRpm: 750,
    fullRpm: 1250,
    spoolTime: 1.20,
    blowdownTime: 0.50,
    torqueGain: 2.05,       // 1780 x 2,05 = 3650 Nm indicados
    maxBoost: 2.30,
    rotorRpm: 92000,        // roda enorme: canta grave
    rotorIdle: 0.18,
    coastTime: 2.0,
    whistleHz: 7200,
    huffHz: 220,
    whistleLevel: 0.95,
    whooshLevel: 0.60,
    turbineLevel: 0.26,
    bovMode: 'none',
    flutterTime: 1.60,
    flutterHz: 8,
    flutterLevel: 0.85,
    cooHz: 340,
    exhaustTransmit: 0.80,
    exhaustLp: 1100
  },

  combustion: {
    exhaustOpenDeg: 235,
    turbulence: 0.16,
    variance: 0.045,
    jitterDeg: 0.7,
    motoringLevel: 0.42, overrunLevel: 0.50
  },

  exhaust: {
    open: 2.6,
    banks: 2,
    bankSpread: 0.14,
    gasSpeed: 440,
    mainPipeLength: 3.60,
    damping: 2500,
    runnerDamping: 3600,
    flowNoise: 0.09,
    cylinderReflection: 0.74,
    muffler: { chamberLength: 0.80, feedback: -0.36, damping: 1300, amount: 0.34 }, // quase direto
    outletReflection: -0.54,
    outletDamping: 2000,
    radiationHp: 36,
    gain: 5.1
  },

  intake: { openDeg: 200, plenumHz: 62, plenumQ: 2.6, hornHz: 300, hornQ: 1.8, airboxLp: 1100, gain: 0.40 },

  mechanical: {
    blockResonances: [[62, 2.2, 1.00], [150, 2.6, 0.80], [340, 3.0, 0.50], [720, 3.3, 0.24]],
    blockGain: 0.70,
    rumbleHz: 85,
    rumbleLevel: 0.30,
    tickHz: 1700,
    tickQ: 3.8,
    tickLevel: 0.055,
    tickDecayMs: 0.50
  },

  starter: { whineHz: 760, whineLevel: 0.50, grindHz: 140, grindLevel: 0.75, maxRpm: 240 },

  drivetrain: {
    // GRS905: doze marchas, sem as reduzidas
    gearRatios: [11.32, 9.16, 7.19, 5.82, 4.63, 3.75, 3.02, 2.44, 1.92, 1.55, 1.24, 1.00],
    finalDrive: 2.92,
    wheelRadius: 0.505,
    mass: 26000,            // meia carga: cheio, cada marcha levaria uma vida
    dragArea: 6.0,
    rollResist: 0.006,
    clutchCapacity: 5200,
    efficiency: 0.90,
    shiftTime: 0.60,
    brakeForce: 130000
  },

  mix: { master: 1.05, exhaust: 1.1, intake: 0.42, block: 0.62, mech: 0.28, turbo: 0.55, knock: 0.62 },
  synth: { airNoise: 0.18, hfGain: 0.02, leveling: 0.45 },

  cabin: {
    wet: 0.36, lengthMs: 400, buildMs: 12, t60Ms: 240, lowpassHz: 3250,
    resonances: [[52, 3.4, 1.00], [108, 3.0, 0.80], [225, 2.4, 0.55], [480, 1.9, 0.34], [1020, 1.6, 0.17]],
    taps: [[0.0, 1.00], [3.8, -0.45], [8.2, 0.33], [13.2, -0.22], [20.4, 0.14]],
    seed: 16400
  }
});
