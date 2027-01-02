import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Santana GLS 2000. VW AP-2000 carburado: 112 cv a 5200 e 17,3 kgfm a 3400. Linha mais longa e
 * abafada que a do Gol.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Santana AP).
 */
export const santana20 = defineEngine({
  id: 'vw-santana-20',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Santana GLS 2000',
  spec: 'AP 2000 2.0',
  role: 'Volkswagen, 1989',
  label: 'Santana GLS AP 2.0',
  description: 'O carro de diretor dos anos 80 com o AP 2000 carburado: 112 cv, longitudinal, macio e grave. Vai longe sem reclamar.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.429, power: 0.72 },
    { fireAngle: 540, runner: 0.533, power: 0.72 },
    { fireAngle: 180, runner: 0.353, power: 0.91 },
    { fireAngle: 360, runner: 0.28, power: 1.28 }
  ],
  engine: {
    idleRpm: 840, limiterRpm: 6200, inertia: 0.18, idleHunt: 0.05,
    torqueCurve: [[0, 57], [700, 137], [1100, 150], [1700, 168], [2400, 184], [3400, 198], [4000, 198], [4800, 195], [5200, 193], [5600, 181], [6200, 156], [7000, 74]],
    fric0: 6.9, fric1: 0.0044, fric2: 3e-7
  },
  combustion: { exhaustOpenDeg: 252, turbulence: 0.206 },
  exhaust: { open: 0.59, steepen: 0.63, mainPipeLength: 2.95, damping: 6161, runnerDamping: 5192, outletDamping: 2870, cylinderReflection: 0.3, outletReflection: -0.412, radiationHp: 100, muffler: { chamberLength: 1.13, damping: 1323, amount: 0.26 }, bark: [[85, 1.6, 2.23], [470, 1.6, -0.5], [700, 1.4, 0.75], [1400, 1.1, 0.81]], flowNoise: 0.042 },
  intake: { gain: 0.14, air: 0.606 },
  mechanical: { tickLevel: 0.076 },
  drivetrain: {
    gearRatios: [3.45, 1.94, 1.29, 0.91, 0.73], finalDrive: 4.11, wheelRadius: 0.298, mass: 1130, dragArea: 0.66,
    clutchCapacity: 300, efficiency: 0.91, shiftTime: 0.3, brakeForce: 9700
  },
  mix: { master: 1.35 },
  synth: { growl: 0, airNoise: 0.212, idle: 0.7 },
  cabin: { seed: 41984 }
}, I4);
