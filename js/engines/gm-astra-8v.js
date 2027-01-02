import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Astra GLS 2.0. GM Familia II 2.0 8v: 112 cv a 5200 e 17,3 kgfm a 2400.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Astra 2.0 8v).
 */
export const astra8v = defineEngine({
  id: 'gm-astra-8v',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Astra GLS 2.0',
  spec: 'GM Família II 2.0 8v',
  role: 'Chevrolet, 1999',
  label: 'Astra 1999 2.0 8v',
  description: 'O Astra antes do facelift, com o 2.0 de oito válvulas: 112 cv e quase todo o torque já a 2400. Motor de cidade, ronco cheio e calmo.',
  cylinders: [
    { fireAngle: 0, runner: 0.51, power: 0.73 },
    { fireAngle: 540, runner: 0.37, power: 1.16 },
    { fireAngle: 180, runner: 0.311, power: 0.72 },
    { fireAngle: 360, runner: 0.427, power: 1.18 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6200, inertia: 0.18,
    torqueCurve: [[0, 61], [700, 145], [1100, 161], [1700, 180], [2400, 191], [3200, 193], [4000, 193], [4800, 193], [5200, 193], [5600, 181], [6200, 156], [7000, 74]],
    fric0: 6.9, fric1: 0.0044, fric2: 3e-7
  },
  combustion: { exhaustOpenDeg: 237, turbulence: 0.215 },
  exhaust: { open: 0.38, steepen: 0.85, mainPipeLength: 2.93, damping: 2213, runnerDamping: 11892, outletDamping: 4785, cylinderReflection: 0.574, outletReflection: -0.72, radiationHp: 166, muffler: { chamberLength: 1.2, damping: 1623, amount: 0.1 }, bark: [[93, 1.6, -0.6], [271, 1.6, 0.78], [593, 1.4, -0.8], [1651, 1.1, -0.36]], flowNoise: 0.044 },
  intake: { gain: 0.13, air: 0.631 },
  mechanical: { tickLevel: 0.079 },
  drivetrain: {
    gearRatios: [3.55, 1.96, 1.3, 0.89, 0.71], finalDrive: 3.74, wheelRadius: 0.3, mass: 1188, dragArea: 0.6,
    clutchCapacity: 300, efficiency: 0.91, shiftTime: 0.3, brakeForce: 10200
  },
  mix: { master: 1.67 },
  synth: { growl: 0, airNoise: 0.221, idle: 1.49 },
  cabin: { seed: 41999 }
}, I4);
