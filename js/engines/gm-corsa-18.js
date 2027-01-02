import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Corsa 1.8. GM Familia I 1.8 8v: 102 cv a 5200 e 16,8 kgfm a 2800.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Corsa 1.8).
 */
export const corsa18 = defineEngine({
  id: 'gm-corsa-18',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Corsa 1.8',
  spec: 'GM Família I 1.8',
  role: 'Chevrolet, 2004',
  label: 'Corsa 1.8',
  description: 'O Corsa depois do facelift com o 1.8: 102 cv e torque de carro maior. Ronco grosso para o tamanho dele.',
  cylinders: [
    { fireAngle: 0, runner: 0.471, power: 1.26 },
    { fireAngle: 540, runner: 0.28, power: 0.72 },
    { fireAngle: 180, runner: 0.463, power: 1.27 },
    { fireAngle: 360, runner: 0.574, power: 0.72 }
  ],
  engine: {
    idleRpm: 840, limiterRpm: 6200, inertia: 0.15,
    torqueCurve: [[0, 58], [700, 137], [1100, 152], [1700, 170], [2400, 184], [2800, 188], [3200, 189], [4000, 186], [4800, 182], [5200, 179], [5600, 169], [6200, 146], [7000, 71]],
    fric0: 6.9, fric1: 0.0044, fric2: 2.9e-7
  },
  combustion: { exhaustOpenDeg: 274, turbulence: 0.215 },
  exhaust: { open: 0.04, steepen: 1.4, mainPipeLength: 2.48, damping: 6391, runnerDamping: 3522, outletDamping: 1794, cylinderReflection: 0.7, outletReflection: -0.491, radiationHp: 105, muffler: { chamberLength: 1.11, damping: 2365, amount: 0.37 }, bark: [[125, 1.6, 2.5], [335, 1.6, -0.85], [1084, 1.4, 1.09], [2237, 1.1, 1.19]], flowNoise: 0.044 },
  intake: { gain: 0.03, air: 0.631 },
  mechanical: { tickLevel: 0.079 },
  drivetrain: {
    gearRatios: [3.55, 1.96, 1.3, 0.89, 0.71], finalDrive: 3.74, wheelRadius: 0.29, mass: 1040, dragArea: 0.62,
    clutchCapacity: 290, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8900
  },
  mix: { master: 0.65 },
  synth: { growl: 1.2, airNoise: 0.221, idle: 1.45 },
  cabin: { seed: 42004 }
}, I4);
