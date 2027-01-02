import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Chevette 1.4. GM 1.4 de comando no cabecote com correia, carburador simples. Uns 60 cv
 * liquidos (estimado: na epoca se anunciava potencia bruta).
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Chevette em giro alto).
 */
export const chevette14 = defineEngine({
  id: 'gm-chevette-14',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Chevette 1.4',
  spec: 'GM 1.4 OHC',
  role: 'Chevrolet, 1976',
  label: 'Chevette tubarão 1.4',
  description: 'O primeiro Chevette, com o nariz de tubarão: 1.4 carburado de uns 60 cv e tração traseira. Pequeno, valente e com ronco de lata.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.469, power: 0.89 },
    { fireAngle: 540, runner: 0.42, power: 0.91 },
    { fireAngle: 180, runner: 0.505, power: 0.72 },
    { fireAngle: 360, runner: 0.452, power: 1.28 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6200, inertia: 0.13, idleHunt: 0.05,
    torqueCurve: [[0, 32], [700, 76], [1100, 84], [1700, 95], [2400, 105], [3400, 115], [4000, 116], [4800, 117], [5400, 116], [6200, 105], [7000, 59]],
    fric0: 6, fric1: 0.0038, fric2: 2.6e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.1, steepen: 1.52, mainPipeLength: 2.12, damping: 2372, runnerDamping: 7310, outletDamping: 4630, cylinderReflection: 0.626, outletReflection: -0.376, radiationHp: 45, muffler: { chamberLength: 0.67, damping: 2400, amount: 0.4 }, bark: [[107, 1.6, 2.5], [419, 1.6, -0.85], [871, 1.4, 0.19], [1915, 1.1, -0.57]], flowNoise: 0.022 },
  intake: { gain: 0.2, air: 0.316 },
  mechanical: { tickLevel: 0.04 },
  drivetrain: {
    gearRatios: [3.75, 2.16, 1.38, 1], finalDrive: 4.1, wheelRadius: 0.285, mass: 880, dragArea: 0.66,
    clutchCapacity: 160, efficiency: 0.91, shiftTime: 0.3, brakeForce: 7600
  },
  mix: { master: 0.53 },
  synth: { growl: 1.43, airNoise: 0.111, idle: 1.11 },
  cabin: { seed: 41976 }
}, I4);
