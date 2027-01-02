import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Escort XR3 1.6. Ford CHT 1.6 a alcool, comando no bloco: 82,9 cv a 5600 e 12,8 kgfm a 4000.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (duas gravacoes de XR3 com motor CHT).
 */
export const xr3Cht = defineEngine({
  id: 'ford-xr3-cht',
  brand: 'Ford',
  group: 'Brasileiros',
  car: 'Escort XR3 1.6',
  spec: 'CHT 1.6',
  role: 'Ford, 1985',
  label: 'Escort XR3 1.6',
  description: 'O sonho da garotada de 85: CHT 1.6 de 83 cv, teto solar e faróis de milha. Mais estilo que força, com um ronco ardido de motor pequeno esticado.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.423, power: 0.72 },
    { fireAngle: 540, runner: 0.495, power: 0.72 },
    { fireAngle: 180, runner: 0.494, power: 1.25 },
    { fireAngle: 360, runner: 0.509, power: 1.28 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6200, inertia: 0.14, idleHunt: 0.05,
    torqueCurve: [[0, 42], [700, 101], [1100, 110], [1700, 123], [2400, 136], [3200, 148], [4000, 156], [4800, 153], [5600, 146], [6200, 136], [7000, 77]],
    fric0: 6.4, fric1: 0.0041, fric2: 2.7e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.114 },
  exhaust: { open: 0.04, steepen: 2.83, mainPipeLength: 1.5, damping: 1674, runnerDamping: 9073, outletDamping: 1417, cylinderReflection: 0.7, outletReflection: -0.331, radiationHp: 45, muffler: { chamberLength: 1.17, damping: 2200, amount: 0.41 }, bark: [[121, 1.6, 2.37], [353, 1.6, -0.85], [644, 1.4, -0.67], [1492, 1.1, 1.52]], flowNoise: 0.022 },
  intake: { gain: 0.29, air: 0.252 },
  mechanical: { tickLevel: 0.079 },
  drivetrain: {
    gearRatios: [3.15, 1.91, 1.28, 0.95, 0.76], finalDrive: 4.29, wheelRadius: 0.288, mass: 950, dragArea: 0.6,
    clutchCapacity: 220, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8200
  },
  mix: { master: 0.57 },
  synth: { growl: 1.26, airNoise: 0.114, idle: 1.51 },
  cabin: { seed: 41985 }
}, I4);
