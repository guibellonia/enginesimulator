import { defineEngine } from './schema.js';

/*
 * Honda S2000 da Suki, + Velozes + Furiosos. F20C 2.0 com compressor
 * centrifugo; o museu Petersen estima 340 cv para o carro do filme (as
 * fontes discordam da marca do compressor). De fabrica sao 240.
 *
 * O que faz este motor e a virada do VTEC: a 5900 rpm entra o segundo
 * comando, e em um decimo de segundo ele troca de voz e vai a 9000.
 *
 * Timbre calibrado por 6 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const s2000Suki = defineEngine({
  id: 'vf-s2000-suki',
  brand: 'Honda',
  group: 'Velozes e Furiosos',
  car: 'Honda S2000 rosa',
  spec: 'F20C 2.0 VTEC com compressor',
  role: 'Suki, + Velozes + Furiosos',
  label: 'S2000 da Suki',
  description: 'Quatro cilindros que gira a 9000 rpm. Comportado até 5900, quando entra o segundo comando do VTEC e ele passa a gritar.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.589, bank: 0, power: 0.91 },
    { fireAngle: 540, runner: 0.591, bank: 0, power: 0.96 },
    { fireAngle: 180, runner: 0.629, bank: 0, power: 1.3 },
    { fireAngle: 360, runner: 0.449, bank: 0, power: 0.83 }
  ],
  engine: {
    idleRpm: 880, stallRpm: 380, catchRpm: 280, limiterRpm: 9000, inertia: 0.13, limiterCutTime: 0.04,
    cam2: { rpm: 5900, exhaust: 1.28, intake: 2.1, open: 1.5, longer: 1.12 },
    torqueCurve: [[0, 50], [700, 130], [1100, 155], [1700, 185], [2400, 215], [3200, 240], [4000, 262], [4800, 280], [5600, 298], [6200, 330], [7200, 352], [7500, 354], [8300, 353], [9000, 312], [9900, 220]],
    fric0: 6, fric1: 0.0038, fric2: 2.4e-7, pump: 0.0050, idleAirBase: 0.046, starterTorque: 95, starterMaxRpm: 360
  },
  whine: { enabled: true, kind: 'blower', order: 9.2, harmonics: [1, 0.30, 0.12], caseHz: 1700, level: 0.018 },
  combustion: { exhaustOpenDeg: 285, turbulence: 0.34, variance: 0.04, jitterDeg: 0.7, motoringLevel: 0.30, overrunLevel: 0.55, cylSpread: 0.03 },
  exhaust: {
    open: 0, gasSpeed: 530, mainPipeLength: 1.54, damping: 5182, runnerDamping: 4996, flowNoise: 0.08, cylinderReflection: 0.702,
    muffler: { chamberLength: 0.57, feedback: -0.37, damping: 1344, amount: 0.35 },
    outletDamping: 2117, radiationHp: 104, gain: 0.42,
    steepen: 0.61,
    outletReflection: -0.517,
    bark: [[136, 2.5, 0.33], [375, 1.6, 0.24], [950, 1.6, 0.05], [1900, 1.6, 0.05], [3135, 1.1, -0.3]]
  },
  intake: { openDeg: 195, plenumHz: 150, plenumQ: 2.4, hornHz: 1342, hornQ: 1.8, airboxLp: 2200, gain: 1.13 },
  mechanical: {
    blockResonances: [[195, 2.4, 1.00], [450, 2.8, 0.56], [930, 3.2, 0.30], [1780, 3.5, 0.14]],
    blockGain: 0.43, rumbleHz: 145, rumbleLevel: 0.16, tickHz: 2900, tickLevel: 0.12, tickDecayMs: 0.30
  },
  backfire: { level: 2.4, decayMs: 2.8, overrunChance: 0.14 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 5000, threeStepRpm: 7400 },
  starter: { whineHz: 1850, whineLevel: 0.50, grindHz: 270, grindLevel: 0.46, maxRpm: 420 },
  drivetrain: {
    gearRatios: [3.133, 2.045, 1.481, 1.161, 0.970, 0.810], finalDrive: 4.10, wheelRadius: 0.313, mass: 1300, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 560, efficiency: 0.92, shiftTime: 0.18, brakeForce: 13000
  },
  mix: { master: 0.40, exhaust: 1.0, intake: 0.50, block: 0.48, mech: 0.77, turbo: 0.00, knock: 0, whine: 1.65 },
  synth: { growl: 0.98, leveling: 0.72, idle: 2.6 },
  cabin: {
    wet: 0.37, lengthMs: 280, buildMs: 7, t60Ms: 160, lowpassHz: 4300,
    resonances: [[112, 3.1, 1.00], [225, 2.7, 0.76], [440, 2.2, 0.52], [890, 1.8, 0.34], [1720, 1.5, 0.18]],
    taps: [[0.0, 1.00], [2.1, -0.41], [4.9, 0.30], [8.2, -0.20], [12.9, 0.13]], seed: 20003
  }
});
