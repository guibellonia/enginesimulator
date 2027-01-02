import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Gol GTi. VW AP-2000i, o primeiro carro brasileiro com injecao eletronica: 120 cv a 5600
 * e 18,35 kgfm a 3200.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Gol AP 2.0).
 */
export const golGti = defineEngine({
  id: 'vw-gol-gti',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Gol GTi',
  spec: 'AP 2000i 2.0',
  role: 'Volkswagen, 1989',
  label: 'Gol GTi quadrado AP 2.0',
  description: 'O primeiro nacional com injeção eletrônica: AP 2.0, 120 cv e menos de uma tonelada. O ronco seco do AP que todo mundo reconhece de longe.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.391, power: 1.04 },
    { fireAngle: 540, runner: 0.521, power: 1.09 },
    { fireAngle: 180, runner: 0.432, power: 0.87 },
    { fireAngle: 360, runner: 0.444, power: 0.89 }
  ],
  engine: {
    idleRpm: 870, limiterRpm: 6500, inertia: 0.16, idleHunt: 0.05,
    torqueCurve: [[0, 61], [700, 146], [1100, 161], [1700, 180], [2400, 196], [3200, 207], [4000, 206], [4800, 202], [5600, 196], [6500, 168], [7300, 88]],
    fric0: 7, fric1: 0.0045, fric2: 3e-7
  },
  combustion: { exhaustOpenDeg: 271, turbulence: 0.079 },
  exhaust: { open: 0.2, steepen: 0.8, mainPipeLength: 2.45, damping: 2351, runnerDamping: 6669, outletDamping: 3165, cylinderReflection: 0.654, outletReflection: -0.688, radiationHp: 57, muffler: { chamberLength: 0.43, damping: 1685, amount: 0.36 }, bark: [[102, 1.6, 1.94], [461, 1.6, -0.85], [655, 1.4, -0.8], [2039, 1.1, -0.8]], flowNoise: 0.016 },
  intake: { gain: 0.23, air: 0.18 },
  mechanical: { tickLevel: 0.045 },
  drivetrain: {
    gearRatios: [3.45, 1.94, 1.29, 0.91, 0.73], finalDrive: 4.11, wheelRadius: 0.288, mass: 997, dragArea: 0.6,
    clutchCapacity: 310, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8600
  },
  mix: { master: 1.19 },
  synth: { growl: 0, airNoise: 0.087, idle: 0.84 },
  cabin: { seed: 41989 }
}, I4);
