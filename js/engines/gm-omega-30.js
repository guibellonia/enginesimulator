import { defineEngine } from './schema.js';
import { I6 } from './layouts.js';

/*
 * Omega Suprema 3.0. Opel 30NE, seis em linha 3.0 importado da Alemanha: 165 cv a 5800 e
 * 23,4 kgfm a 4200. Coletor de admissao duplo, gosta de giro.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (duas gravacoes de Omega 3.0).
 */
export const omega30 = defineEngine({
  id: 'gm-omega-30',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Omega Suprema 3.0',
  spec: 'Opel 30NE 3.0',
  role: 'Chevrolet, 1993',
  label: 'Omega Suprema 3.0',
  description: 'O seis em linha alemão da Opel na perua: 165 cv, liso na lenta e cantando acima de 4000. Leva a família, a bagagem e muito esportivo para trás.',
  cylinders: [
    { fireAngle: 0, runner: 0.593, power: 1.15 },
    { fireAngle: 480, runner: 0.772, power: 0.9 },
    { fireAngle: 240, runner: 0.623, power: 1.25 },
    { fireAngle: 600, runner: 0.444, power: 0.79 },
    { fireAngle: 120, runner: 0.488, power: 0.87 },
    { fireAngle: 360, runner: 0.36, power: 1.12 }
  ],
  engine: {
    idleRpm: 750, limiterRpm: 6300, inertia: 0.24,
    torqueCurve: [[0, 76], [700, 180], [1100, 196], [1700, 218], [2400, 240], [3200, 259], [4200, 274], [4800, 272], [5800, 261], [6300, 244], [7100, 138]],
    fric0: 10, fric1: 0.006, fric2: 3.6e-7
  },
  combustion: { exhaustOpenDeg: 209, turbulence: 0.08 },
  exhaust: { open: 0.04, steepen: 1.66, mainPipeLength: 2.94, damping: 1654, runnerDamping: 4052, outletDamping: 1745, cylinderReflection: 0.355, outletReflection: -0.58, radiationHp: 45, muffler: { chamberLength: 0.82, damping: 1219, amount: 0.29 }, bark: [[90, 1.6, 1.87], [360, 1.6, -0.85], [826, 1.4, -0.51], [1525, 1.1, -0.63]], flowNoise: 0.018 },
  intake: { gain: 0.17, air: 0.2 },
  mechanical: { tickLevel: 0.05 },
  drivetrain: {
    gearRatios: [3.83, 2.2, 1.4, 1, 0.81], finalDrive: 3.7, wheelRadius: 0.316, mass: 1530, dragArea: 0.68,
    clutchCapacity: 400, efficiency: 0.91, shiftTime: 0.34, brakeForce: 13200
  },
  mix: { master: 0.73 },
  synth: { growl: 1.38, airNoise: 0.088, idle: 0.77 },
  cabin: { seed: 61993 }
}, I6);
