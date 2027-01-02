import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Kadett GSi. GM Familia II 2.0 MPFI, comando simples: 121 cv a 5400 e 17,6 kgfm a 3000.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (duas gravacoes de Kadett GSi).
 */
export const kadettGsi = defineEngine({
  id: 'gm-kadett-gsi',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Kadett GSi',
  spec: 'GM Família II 2.0',
  role: 'Chevrolet, 1992',
  label: 'Kadett GSi 2.0',
  description: 'O esportivo da Chevrolet no começo dos 90: o Família II com injeção, 121 cv em 1100 kg. Encorpado embaixo e rouco quando estica.',
  cylinders: [
    { fireAngle: 0, runner: 0.475, power: 0.78 },
    { fireAngle: 540, runner: 0.476, power: 0.79 },
    { fireAngle: 180, runner: 0.458, power: 0.95 },
    { fireAngle: 360, runner: 0.483, power: 1.15 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6400, inertia: 0.17,
    torqueCurve: [[0, 60], [700, 142], [1100, 157], [1700, 175], [2400, 191], [3000, 198], [4000, 201], [4800, 201], [5400, 202], [6400, 165], [7200, 81]],
    fric0: 7, fric1: 0.0045, fric2: 3e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.08, steepen: 1.17, mainPipeLength: 2.57, damping: 5137, runnerDamping: 4980, outletDamping: 2581, cylinderReflection: 0.697, outletReflection: -0.473, radiationHp: 45, muffler: { chamberLength: 0.76, damping: 1340, amount: 0.43 }, bark: [[154, 1.6, 0.67], [358, 1.6, -0.83], [804, 1.4, -0.64], [1678, 1.1, -0.7]], flowNoise: 0.022 },
  intake: { gain: 0.35, air: 0.316 },
  mechanical: { tickLevel: 0.03 },
  drivetrain: {
    gearRatios: [3.55, 2.16, 1.48, 1.13, 0.89], finalDrive: 3.74, wheelRadius: 0.292, mass: 1100, dragArea: 0.58,
    clutchCapacity: 300, efficiency: 0.91, shiftTime: 0.3, brakeForce: 9500
  },
  mix: { master: 1.48 },
  synth: { growl: 0.87, airNoise: 0.111, idle: 0.83 },
  cabin: { seed: 41992 }
}, I4);
