import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Voyage 1.6. VW EA111 1.6 VHT flex: 104 cv a 5250 e 15,6 kgfm a 2500 no alcool.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Voyage 1.6).
 */
export const voyage16 = defineEngine({
  id: 'vw-voyage-16',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Voyage 1.6',
  spec: 'EA111 1.6 VHT',
  role: 'Volkswagen, 2010',
  label: 'Voyage novo 1.6',
  description: 'O Voyage que voltou em 2008, com o 1.6 flex: 104 cv no álcool. Civilizado, com um ronco de fundo que só aparece quando aperta.',
  cylinders: [
    { fireAngle: 0, runner: 0.431, power: 1.18 },
    { fireAngle: 540, runner: 0.442, power: 1.16 },
    { fireAngle: 180, runner: 0.492, power: 0.91 },
    { fireAngle: 360, runner: 0.482, power: 0.89 }
  ],
  engine: {
    idleRpm: 780, limiterRpm: 6200, inertia: 0.14,
    torqueCurve: [[0, 55], [700, 131], [1100, 145], [1700, 162], [2500, 174], [3200, 177], [4000, 178], [4800, 180], [5250, 180], [5600, 171], [6200, 149], [7000, 74]],
    fric0: 6.7, fric1: 0.0043, fric2: 2.9e-7
  },
  combustion: { exhaustOpenDeg: 293, turbulence: 0.116 },
  exhaust: { open: 0.34, steepen: 1.25, mainPipeLength: 2.2, damping: 5493, runnerDamping: 7096, outletDamping: 3535, cylinderReflection: 0.463, outletReflection: -0.448, radiationHp: 59, muffler: { chamberLength: 1.06, damping: 1956, amount: 0.32 }, bark: [[138, 1.6, 2.5], [459, 1.6, -0.58], [1024, 1.4, 0.75], [2124, 1.1, -0.06]], flowNoise: 0.024 },
  intake: { gain: 0.09, air: 0.34 },
  mechanical: { tickLevel: 0.043 },
  drivetrain: {
    gearRatios: [3.45, 1.95, 1.28, 0.93, 0.74], finalDrive: 4.19, wheelRadius: 0.29, mass: 1000, dragArea: 0.62,
    clutchCapacity: 270, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8600
  },
  mix: { master: 0.67 },
  synth: { growl: 0.35, airNoise: 0.119, idle: 1.9 },
  cabin: { seed: 42010 }
}, I4);
