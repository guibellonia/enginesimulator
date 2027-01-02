import { defineEngine } from './schema.js';

/*
 * Chevrolet Vectra B 1998 2.0 8v, GM Familia II: bloco de ferro, um comando
 * so. 110 cv a 5200 e 173,5 Nm (17,7 kgfm) a 2600. Coletor de ferro curto,
 * linha longa e muito abafada. Torque embaixo e nada em cima.
 * Nas gravacoes de Vectra B e Calibra, quase tudo esta na ordem 2.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por 5 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const vectra8v = defineEngine({
  id: 'gm-vectra-8v',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Vectra B 2.0 8v',
  spec: 'GM Família II 2.0',
  role: 'Chevrolet, 1998',
  label: 'Vectra 1998 2.0 8v',
  description: 'O Família II de comando simples que todo mundo conhece: 110 cv, força desde baixo, ronco grave e rouco e aquele tuc-tuc dos tuchos na lenta.',
  cylinders: [
    { fireAngle: 0, runner: 0.354, bank: 0, power: 0.84 },
    { fireAngle: 540, runner: 0.418, bank: 0, power: 1.06 },
    { fireAngle: 180, runner: 0.353, bank: 0, power: 1.25 },
    { fireAngle: 360, runner: 0.427, bank: 0, power: 0.85 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6200, inertia: 0.20,
    torqueCurve: [[0, 50], [700, 133], [1100, 156], [1700, 180], [2600, 197], [3200, 199], [4000, 198], [4800, 194], [5200, 191], [5600, 180], [6200, 158], [6800, 115]],
    fric0: 7, fric1: 0.0044, fric2: 3.0e-7, pump: 0.0055
  },
  combustion: { exhaustOpenDeg: 285, turbulence: 0.38, variance: 0.06, jitterDeg: 1.1, motoringLevel: 0.30, overrunLevel: 0.56, cylSpread: 0.03 },
  exhaust: {
    gasSpeed: 475, mainPipeLength: 2.27, damping: 1500, runnerDamping: 7162, flowNoise: 0.08, open: 0.08,
    muffler: { chamberLength: 1.2, feedback: -0.42, damping: 700, amount: 0.52 }, outletDamping: 1985, radiationHp: 85, gain: 1.19,
    steepen: 2.6,
    cylinderReflection: 0.45,
    outletReflection: -0.574,
    bark: [[129, 2, 0.41], [410, 2.2, -0.56], [705, 1.2, 0.18], [2656, 1.2, 1.48]]
  },
  intake: { openDeg: 175, plenumHz: 95, plenumQ: 3.0, hornHz: 396, hornQ: 2.2, airboxLp: 1400, gain: 0.08 },
  mechanical: {
    blockResonances: [[170, 2.4, 1.00], [395, 2.8, 0.58], [830, 3.1, 0.32], [1580, 3.4, 0.16]],
    blockGain: 1.2, rumbleHz: 128, rumbleLevel: 0.20, tickHz: 2150, tickQ: 3.6, tickLevel: 0.17, tickDecayMs: 0.42
  },
  starter: { whineHz: 1650, whineLevel: 0.50, grindHz: 250, grindLevel: 0.54, maxRpm: 410 },
  drivetrain: {
    gearRatios: [3.55, 1.95, 1.28, 0.89, 0.71], finalDrive: 3.74, wheelRadius: 0.305, mass: 1290, dragArea: 0.60,
    rollResist: 0.014, clutchCapacity: 330, efficiency: 0.92, shiftTime: 0.34, brakeForce: 11000
  },
  synth: { growl: 0 },
  mix: { master: 1.12, turbo: 1.21, whine: 1.06, mech: 0.46 },
  cabin: {
    wet: 0.42, lengthMs: 320, buildMs: 9, t60Ms: 185, lowpassHz: 3000,
    resonances: [[92, 3.3, 1.00], [184, 2.8, 0.70], [355, 2.2, 0.44], [710, 1.8, 0.25], [1340, 1.5, 0.11]],
    taps: [[0.0, 1.00], [2.6, -0.43], [5.9, 0.30], [9.8, -0.21], [15.2, 0.13]], seed: 19980
  }
});
