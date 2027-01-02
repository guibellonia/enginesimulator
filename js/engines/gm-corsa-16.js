import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Corsa Sedan 1.6. GM Familia I 1.6 8v MPFI: 92 cv a 5600 e 13 kgfm a 2800.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Corsa 1.6).
 */
export const corsa16 = defineEngine({
  id: 'gm-corsa-16',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Corsa Sedan 1.6',
  spec: 'GM Família I 1.6',
  role: 'Chevrolet, 1998',
  label: 'Corsa Sedan 1.6',
  description: 'O Corsa de porta-malas com o 1.6 MPFI: 92 cv em menos de uma tonelada. Esperto, com um ronco mais cheio que o do 1.0.',
  cylinders: [
    { fireAngle: 0, runner: 0.62, power: 1.05 },
    { fireAngle: 540, runner: 0.49, power: 1.04 },
    { fireAngle: 180, runner: 0.526, power: 0.72 },
    { fireAngle: 360, runner: 0.469, power: 0.8 }
  ],
  engine: {
    idleRpm: 860, limiterRpm: 6300, inertia: 0.13,
    torqueCurve: [[0, 45], [700, 108], [1100, 120], [1700, 134], [2400, 146], [2800, 150], [3200, 151], [4000, 154], [4800, 156], [5600, 158], [6300, 143], [7100, 79]],
    fric0: 6.4, fric1: 0.0041, fric2: 2.7e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.22, steepen: 1.2, mainPipeLength: 2.94, damping: 900, runnerDamping: 3000, outletDamping: 5843, cylinderReflection: 0.503, outletReflection: -0.63, radiationHp: 66, muffler: { chamberLength: 0.48, damping: 1794, amount: 0.18 }, bark: [[97, 1.6, 2.5], [430, 1.6, -0.85], [553, 1.4, -0.73], [2675, 1.1, -0.8]], flowNoise: 0.022 },
  intake: { gain: 0.11, air: 0.316 },
  mechanical: { tickLevel: 0.04 },
  drivetrain: {
    gearRatios: [3.55, 1.96, 1.3, 0.89, 0.71], finalDrive: 3.94, wheelRadius: 0.283, mass: 985, dragArea: 0.6,
    clutchCapacity: 220, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8500
  },
  mix: { master: 0.68 },
  synth: { growl: 0.46, airNoise: 0.111, idle: 0.87 },
  cabin: { seed: 41998 }
}, I4);
