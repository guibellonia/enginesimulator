import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Astra GSi 2.0 16v. GM Familia II 2.0 16v: 136 cv e 19,2 kgfm a 4000.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (dois Astras 2.0 16v).
 */
export const astraGsi = defineEngine({
  id: 'gm-astra-gsi',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Astra GSi 2.0 16v',
  spec: 'GM Família II 2.0 16v',
  role: 'Chevrolet, 2003',
  label: 'Astra GSi 2.0 16v',
  description: 'O Astra depois do facelift na versão brava: 16 válvulas, 136 cv e fôlego de verdade acima de 4000.',
  cylinders: [
    { fireAngle: 0, runner: 0.489, power: 0.85 },
    { fireAngle: 540, runner: 0.391, power: 0.77 },
    { fireAngle: 180, runner: 0.346, power: 0.72 },
    { fireAngle: 360, runner: 0.464, power: 1.12 }
  ],
  engine: {
    idleRpm: 840, limiterRpm: 6500, inertia: 0.17,
    torqueCurve: [[0, 62], [700, 147], [1100, 161], [1700, 179], [2400, 197], [3200, 212], [4000, 222], [4800, 221], [5600, 217], [6500, 184], [7300, 95]],
    fric0: 7.1, fric1: 0.0046, fric2: 3.1e-7
  },
  combustion: { exhaustOpenDeg: 301, turbulence: 0.162 },
  exhaust: { open: 0.09, steepen: 1.56, mainPipeLength: 2.33, damping: 3162, runnerDamping: 8472, outletDamping: 3897, cylinderReflection: 0.609, outletReflection: -0.528, radiationHp: 45, muffler: { chamberLength: 0.62, damping: 1678, amount: 0.32 }, bark: [[85, 1.6, 0.7], [210, 1.6, 1.11], [999, 1.4, 0.9], [2555, 1.1, -0.04]], flowNoise: 0.033 },
  intake: { gain: 0.03, air: 0.476 },
  mechanical: { tickLevel: 0.059 },
  drivetrain: {
    gearRatios: [3.55, 2.16, 1.48, 1.13, 0.89], finalDrive: 3.74, wheelRadius: 0.303, mass: 1183, dragArea: 0.6,
    clutchCapacity: 330, efficiency: 0.91, shiftTime: 0.3, brakeForce: 10200
  },
  mix: { master: 0.9 },
  synth: { growl: 0.39, airNoise: 0.167, idle: 1.63 },
  cabin: { seed: 42003 }
}, I4);
