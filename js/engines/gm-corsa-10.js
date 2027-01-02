import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Corsa Wind 1.0. GM Familia I 1.0 MPFI: 60 cv a 6000 e 8,3 kgfm a 3000.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Corsa 1.0 ate o corte).
 */
export const corsa10 = defineEngine({
  id: 'gm-corsa-10',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Corsa Wind 1.0',
  spec: 'GM Família I 1.0',
  role: 'Chevrolet, 1996',
  label: 'Corsa Wind 1.0',
  description: 'O primeiro carro de muita gente: 1.0 injetado de 60 cv. Fino, esforçado e sempre pedindo mais uma marcha.',
  cylinders: [
    { fireAngle: 0, runner: 0.392, power: 0.9 },
    { fireAngle: 540, runner: 0.364, power: 1.09 },
    { fireAngle: 180, runner: 0.417, power: 1.11 },
    { fireAngle: 360, runner: 0.401, power: 1.23 }
  ],
  engine: {
    idleRpm: 900, limiterRpm: 6500, inertia: 0.1,
    torqueCurve: [[0, 30], [700, 71], [1100, 79], [1700, 89], [2400, 98], [3000, 103], [4000, 107], [4800, 109], [5600, 112], [6000, 113], [6500, 109], [7300, 67]],
    fric0: 5.9, fric1: 0.0038, fric2: 2.5e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.08, steepen: 1.58, mainPipeLength: 2.1, damping: 3582, runnerDamping: 7678, outletDamping: 3225, cylinderReflection: 0.518, outletReflection: -0.437, radiationHp: 53, muffler: { chamberLength: 1.2, damping: 1193, amount: 0.45 }, bark: [[130, 1.6, 2.5], [210, 1.6, 1.61], [520, 1.4, -0.8], [1829, 1.1, -0.02]], flowNoise: 0.022 },
  intake: { gain: 0.17, air: 0.316 },
  mechanical: { tickLevel: 0.04 },
  drivetrain: {
    gearRatios: [3.55, 1.96, 1.3, 0.89, 0.71], finalDrive: 4.53, wheelRadius: 0.277, mass: 890, dragArea: 0.58,
    clutchCapacity: 140, efficiency: 0.91, shiftTime: 0.3, brakeForce: 7700
  },
  mix: { master: 0.52 },
  synth: { growl: 0.96, airNoise: 0.111, idle: 1.29 },
  cabin: { seed: 41996 }
}, I4);
