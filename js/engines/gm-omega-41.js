import { defineEngine } from './schema.js';
import { I6 } from './layouts.js';

/*
 * Omega CD 4.1. O 250 do Opala retrabalhado com ajuda da Lotus e injecao multiponto: 168 cv a
 * 4500 e 29,1 kgfm a 3500.
 * O escape nao e o de fabrica: coletor original, 6 em 2 em 1, cano de 2,5
 * polegadas e um abafador so. Os tres cilindros da frente e os tres de tras se
 * juntam antes, e e disso que vem a ordem 1,5.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Omega 4.1 com escape 6x2x1, acelerando parado).
 */
export const omega41 = defineEngine({
  id: 'gm-omega-41',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Omega CD 4.1',
  spec: 'GM 4.1 MPFI, escape 6x2x1',
  role: 'Chevrolet, 1995',
  label: 'Omega CD 4.1',
  description: 'O 4.1 do Opala com injeção e mão da Lotus, 168 cv no sedã mais querido da Chevrolet. Com escape 6x2x1 e um abafador só: redondo embaixo, canta a partir de 2500 e rasga lá em cima.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.378, power: 0.91 },
    { fireAngle: 480, runner: 0.433, power: 1.02 },
    { fireAngle: 240, runner: 0.508, power: 1.13 },
    { fireAngle: 600, runner: 0.652, power: 0.72 },
    { fireAngle: 120, runner: 0.801, power: 0.84 },
    { fireAngle: 360, runner: 0.638, power: 0.72 }
  ],
  engine: {
    idleRpm: 700, limiterRpm: 5600, inertia: 0.31, idleHunt: 0.05,
    torqueCurve: [[0, 95], [700, 226], [1100, 247], [1700, 276], [2400, 301], [3200, 320], [3500, 323], [4000, 319], [4500, 310], [4800, 290], [5600, 213], [6400, 82]],
    fric0: 10, fric1: 0.006, fric2: 3.6e-7
  },
  combustion: { exhaustOpenDeg: 225, turbulence: 0.202 },
  exhaust: { open: 0.1, steepen: 1.35, mainPipeLength: 2.76, damping: 2295, runnerDamping: 7066, outletDamping: 4394, cylinderReflection: 0.3, outletReflection: -0.455, radiationHp: 60, gasSpeed: 464, pairs: 0.35, muffler: { chamberLength: 0.78, damping: 1320, amount: 0.27 }, bark: [[127, 1.6, -0.25], [368, 1.6, -0.04], [679, 1.4, 1.92], [1460, 1.1, -0.4]], flowNoise: 0.044 },
  intake: { gain: 0.15, air: 0.631 },
  mechanical: { tickLevel: 0.079 },
  drivetrain: {
    gearRatios: [3.83, 2.2, 1.4, 1, 0.81], finalDrive: 3.15, wheelRadius: 0.316, mass: 1480, dragArea: 0.62,
    clutchCapacity: 500, efficiency: 0.91, shiftTime: 0.34, brakeForce: 12700
  },
  mix: { master: 0.88 },
  synth: { growl: 1.13, airNoise: 0.221, idle: 2 },
  cabin: { seed: 61995 }
}, I6);
