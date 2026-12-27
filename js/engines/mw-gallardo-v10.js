import { defineEngine } from './schema.js';

/*
 * Gallardo com o V10 5.0 aspirado e escape aberto. Ordem 1-6-5-10-2-7-3-8-4-9,
 * uma queima a cada 72 graus. Cada bancada recebe cinco pulsos por ciclo, a
 * cada 144 graus: dois cinco-cilindros cantando meia-volta defasados. Nem o
 * ronco do V8 nem a seda do V12: um urro que vira grito acima de 6000.
 */
export const gallardoV10 = defineEngine({
  id: 'mw-gallardo-v10',
  brand: 'Lamborghini',
  group: 'Most Wanted',
  car: 'Lamborghini Gallardo',
  spec: 'V10 5.0 aspirado',
  role: 'NFS Most Wanted',
  noCat: true,
  openAir: true,
  label: 'Gallardo V10 5.0 escape aberto',
  description: 'V10 5.0 aspirado de uns 540 cv, ordem 1-6-5-10-2-7-3-8-4-9, uma queima a cada 72 graus. Dois cinco-cilindros em coro: urro em baixo, grito acima de 6000.',
  cylinders: [
    { fireAngle: 0, runner: 0.62, bank: 0 }, { fireAngle: 288, runner: 0.59, bank: 0 }, { fireAngle: 432, runner: 0.57, bank: 0 },
    { fireAngle: 576, runner: 0.59, bank: 0 }, { fireAngle: 144, runner: 0.62, bank: 0 },
    { fireAngle: 72, runner: 0.62, bank: 1 }, { fireAngle: 360, runner: 0.59, bank: 1 }, { fireAngle: 504, runner: 0.57, bank: 1 },
    { fireAngle: 648, runner: 0.59, bank: 1 }, { fireAngle: 216, runner: 0.62, bank: 1 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 420, catchRpm: 280, limiterRpm: 8300, inertia: 0.24, limiterCutTime: 0.04,
    torqueCurve: [[0, 100], [800, 260], [1500, 350], [2500, 430], [3500, 485], [4500, 520], [5500, 522], [6500, 508], [7500, 478], [8300, 430], [9000, 320]],
    fric0: 14, fric1: 0.0064, fric2: 4.4e-7, pump: 0.0062, idleAirBase: 0.050, starterTorque: 270, starterMaxRpm: 400
  },
  combustion: { exhaustOpenDeg: 238, turbulence: 0.34, variance: 0.045, jitterDeg: 0.7, motoringLevel: 0.32 },
  exhaust: {
    banks: 2, bankSpread: 0.07, gasSpeed: 530, mainPipeLength: 1.75, damping: 4300, runnerDamping: 5800, flowNoise: 0.08, cylinderReflection: 0.76,
    muffler: { chamberLength: 0.34, feedback: -0.36, damping: 2300, amount: 0.24 },
    outletReflection: -0.55, outletDamping: 3000, radiationHp: 85, gain: 1.12
  },
  intake: { openDeg: 190, plenumHz: 160, plenumQ: 2.3, hornHz: 700, hornQ: 1.7, airboxLp: 1700, gain: 0.42 },
  mechanical: {
    blockResonances: [[165, 2.4, 1.00], [400, 2.8, 0.60], [840, 3.1, 0.33], [1650, 3.4, 0.15]],
    blockGain: 0.55, rumbleHz: 135, rumbleLevel: 0.16, tickHz: 2700, tickLevel: 0.10, tickDecayMs: 0.30
  },
  backfire: { level: 2.4, decayMs: 2.9, overrunChance: 0.13 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 5000, threeStepRpm: 6800 },
  starter: { whineHz: 1700, whineLevel: 0.55, grindHz: 250, grindLevel: 0.48, maxRpm: 400 },
  drivetrain: {
    gearRatios: [2.94, 2.06, 1.52, 1.18, 1.03, 0.91], finalDrive: 4.10, wheelRadius: 0.335, mass: 1500, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 840, efficiency: 0.90, shiftTime: 0.14, brakeForce: 17000
  },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.55, block: 0.45, mech: 0.27, turbo: 0, knock: 0, whine: 0 },
  cabin: {
    wet: 0.37, lengthMs: 280, buildMs: 7, t60Ms: 165, lowpassHz: 4550,
    resonances: [[110, 3.1, 1.00], [225, 2.7, 0.78], [440, 2.2, 0.56], [900, 1.8, 0.36], [1750, 1.5, 0.19]],
    taps: [[0.0, 1.00], [2.1, -0.41], [4.8, 0.30], [8.1, -0.20], [12.8, 0.13]], seed: 50010
  }
});
