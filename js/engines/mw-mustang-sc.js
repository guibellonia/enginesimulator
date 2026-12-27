import { defineEngine } from './schema.js';

/*
 * Mustang GT 4.6 com compressor mecanico. V8 crossplane da familia modular,
 * ordem 1-3-7-2-6-5-4-8, cilindros 1 a 4 numa bancada e 5 a 8 na outra.
 *
 * O compressor vai na correia: nao ha espera, a pressao nasce junto com o
 * giro, e o uivo tambem. Ordem 12,6 = polia de 2,1 x 6 lobulos por volta.
 */
export const mustangSc = defineEngine({
  id: 'mw-mustang-sc',
  brand: 'Ford',
  group: 'Most Wanted',
  car: 'Ford Mustang GT',
  spec: 'V8 4.6 com compressor',
  role: 'NFS Most Wanted',
  label: 'Mustang GT 4.6 com compressor',
  description: 'V8 crossplane 4.6 com compressor mecânico na correia, uns 550 cv, ordem 1-3-7-2-6-5-4-8. Ronco de muscle com o uivo do blower subindo junto com o giro.',
  cylinders: [
    { fireAngle: 0, runner: 0.70, bank: 0 }, { fireAngle: 270, runner: 0.64, bank: 0 },
    { fireAngle: 90, runner: 0.60, bank: 0 }, { fireAngle: 540, runner: 0.66, bank: 0 },
    { fireAngle: 450, runner: 0.70, bank: 1 }, { fireAngle: 360, runner: 0.64, bank: 1 },
    { fireAngle: 180, runner: 0.60, bank: 1 }, { fireAngle: 630, runner: 0.66, bank: 1 }
  ],
  engine: {
    idleRpm: 820, stallRpm: 370, catchRpm: 270, limiterRpm: 6600, inertia: 0.36, idleHunt: 0.08,
    torqueCurve: [[0, 120], [700, 330], [1200, 470], [2000, 580], [3000, 650], [4000, 680], [5000, 670], [5800, 635], [6600, 560], [7300, 400]],
    fric0: 13, fric1: 0.0066, fric2: 5.0e-7, pump: 0.0060, idleAirBase: 0.046, idleKp: 0.95, starterTorque: 260, starterMaxRpm: 390
  },
  whine: { enabled: true, kind: 'blower', order: 12.6, harmonics: [1, 0.62, 0.42, 0.24, 0.13, 0.07], caseHz: 1050, level: 0.040 },
  combustion: { exhaustOpenDeg: 240, turbulence: 0.36, variance: 0.05, jitterDeg: 1.0, motoringLevel: 0.30, overrunLevel: 0.42, lopeVariance: 0.30, lopeMisfire: 0.04 },
  exhaust: {
    banks: 2, bankSpread: 0.15, gasSpeed: 500, mainPipeLength: 2.35, damping: 3300, runnerDamping: 5000,
    flowNoise: 0.08, cylinderReflection: 0.74,
    muffler: { chamberLength: 0.42, feedback: -0.38, damping: 1700, amount: 0.38 },
    outletReflection: -0.54, outletDamping: 2500, radiationHp: 62, gain: 1.61
  },
  intake: { openDeg: 190, plenumHz: 100, plenumQ: 2.6, hornHz: 520, hornQ: 1.8, airboxLp: 1900, gain: 0.45 },
  mechanical: {
    blockResonances: [[125, 2.3, 1.00], [310, 2.7, 0.58], [660, 3.0, 0.30], [1300, 3.3, 0.14]],
    blockGain: 0.60, rumbleHz: 112, rumbleLevel: 0.18, tickHz: 2300, tickLevel: 0.10, tickDecayMs: 0.35
  },
  backfire: { level: 2.4, decayMs: 3.8, overrunChance: 0.12 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 3800, threeStepRpm: 5400 },
  starter: { whineHz: 1420, whineLevel: 0.50, grindHz: 225, grindLevel: 0.58, maxRpm: 390 },
  drivetrain: {
    gearRatios: [3.38, 2.00, 1.32, 1.00, 0.68], finalDrive: 3.55, wheelRadius: 0.340, mass: 1620, dragArea: 0.72,
    rollResist: 0.014, clutchCapacity: 980, efficiency: 0.91, shiftTime: 0.28, brakeForce: 14500
  },
  mix: { master: 1.05, exhaust: 1.0, intake: 0.45, block: 0.5, mech: 0.28, turbo: 0, knock: 0, whine: 0.80 },
  cabin: {
    wet: 0.41, lengthMs: 370, buildMs: 11, t60Ms: 220, lowpassHz: 3300,
    resonances: [[72, 3.5, 1.00], [145, 3.0, 0.76], [280, 2.4, 0.50], [560, 1.9, 0.30], [1100, 1.6, 0.15]],
    taps: [[0.0, 1.00], [3.3, -0.45], [7.2, 0.32], [11.7, -0.22], [18.0, 0.14]], seed: 46200
  }
});
