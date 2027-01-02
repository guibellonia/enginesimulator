import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Uno Way 1.0. Fiat Fire Evo 1.0 flex: 75 cv a 6250 e 9,9 kgfm a 3850 no alcool.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (duas gravacoes de Fire 1.0).
 */
export const unoFire = defineEngine({
  id: 'fiat-uno-fire',
  brand: 'Fiat',
  group: 'Brasileiros',
  car: 'Uno Way 1.0',
  spec: 'Fire Evo 1.0',
  role: 'Fiat, 2011',
  label: 'Uno novo 1.0',
  description: 'O Uno de firma e de família: Fire 1.0 flex de 75 cv. Com a escada no teto, é o carro mais rápido do mundo.',
  cylinders: [
    { fireAngle: 0, runner: 0.62, power: 0.72 },
    { fireAngle: 540, runner: 0.478, power: 0.73 },
    { fireAngle: 180, runner: 0.429, power: 1.13 },
    { fireAngle: 360, runner: 0.374, power: 1.18 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6600, inertia: 0.09,
    torqueCurve: [[0, 34], [700, 80], [1100, 88], [1700, 99], [2400, 110], [3200, 120], [3850, 125], [4800, 128], [5600, 129], [6250, 130], [6600, 127], [7400, 78]],
    fric0: 6.1, fric1: 0.0039, fric2: 2.6e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.112 },
  exhaust: { open: 0.6, steepen: 1.01, mainPipeLength: 2.65, damping: 4163, runnerDamping: 11503, outletDamping: 1200, cylinderReflection: 0.584, outletReflection: -0.325, radiationHp: 71, muffler: { chamberLength: 0.83, damping: 1644, amount: 0.08 }, bark: [[90, 1.6, -0.6], [210, 1.6, 1.58], [1025, 1.4, -0.44], [2423, 1.1, 1.48]], flowNoise: 0.023 },
  intake: { gain: 0.03, air: 0.328 },
  mechanical: { tickLevel: 0.041 },
  drivetrain: {
    gearRatios: [4.27, 2.24, 1.44, 1.03, 0.79], finalDrive: 4.36, wheelRadius: 0.285, mass: 920, dragArea: 0.66,
    clutchCapacity: 170, efficiency: 0.91, shiftTime: 0.3, brakeForce: 7900
  },
  mix: { master: 0.84 },
  synth: { growl: 0.2, airNoise: 0.115, idle: 2 },
  cabin: { seed: 42011 }
}, I4);
