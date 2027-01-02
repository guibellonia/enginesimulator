import { defineEngine } from './schema.js';
import { V8 } from './layouts.js';

/*
 * Maverick GT 302. Ford 302 Windsor (4,9 L) com carburador. Na epoca se anunciavam 197 a 199 hp
 * brutos; em potencia liquida sao uns 140 cv (estimado pelo 302 americano de
 * 1974). Ordem 1-5-4-2-6-3-7-8, com 1 a 4 de um lado e 5 a 8 do outro.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Maverick GT 302 acelerando num tunel, e outro no dinamometro).
 */
export const maverick302 = defineEngine({
  id: 'ford-maverick-302',
  brand: 'Ford',
  group: 'Brasileiros',
  car: 'Maverick GT 302',
  spec: 'Ford 302 V8',
  role: 'Ford, 1974',
  label: 'Maverick GT 302 V8',
  description: 'O V8 nacional por excelência: 302 canadense de 4,9 litros num cupê com faixa preta. Lenta borbulhando e aquele ronco desencontrado que treme o peito.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.826, bank: 0, power: 0.8 },
    { fireAngle: 270, runner: 0.881, bank: 0, power: 1 },
    { fireAngle: 450, runner: 0.669, bank: 0, power: 1.22 },
    { fireAngle: 180, runner: 0.737, bank: 0, power: 0.91 },
    { fireAngle: 90, runner: 0.775, bank: 1, power: 0.9 },
    { fireAngle: 360, runner: 0.801, bank: 1, power: 0.8 },
    { fireAngle: 540, runner: 0.729, bank: 1, power: 1.28 },
    { fireAngle: 630, runner: 0.65, bank: 1, power: 1.21 }
  ],
  engine: {
    idleRpm: 720, limiterRpm: 5200, inertia: 0.5, idleHunt: 0.05,
    torqueCurve: [[0, 112], [700, 266], [1100, 295], [1700, 328], [2400, 346], [3200, 328], [4200, 288], [4800, 246], [5200, 206], [6000, 83]],
    fric0: 13, fric1: 0.007, fric2: 4.5e-7
  },
  combustion: { exhaustOpenDeg: 283, variance: 0.045, jitterDeg: 1, turbulence: 0.113 },
  exhaust: { open: 0.59, steepen: 1.1, mainPipeLength: 3.05, damping: 2370, runnerDamping: 6758, outletDamping: 3031, cylinderReflection: 0.7, outletReflection: -0.343, radiationHp: 45, bankSpread: 0.224, muffler: { chamberLength: 0.52, damping: 2400, amount: 0.27 }, bark: [[93, 1.6, -0.6], [452, 1.6, -0.57], [737, 1.4, -0.11], [1806, 1.1, 1.6]], flowNoise: 0.02 },
  intake: { gain: 0.34, air: 0.283 },
  mechanical: { tickLevel: 0.085 },
  drivetrain: {
    gearRatios: [2.78, 1.93, 1.36, 1], finalDrive: 3.07, wheelRadius: 0.325, mass: 1400, dragArea: 0.82,
    clutchCapacity: 550, efficiency: 0.91, shiftTime: 0.34, brakeForce: 12000
  },
  mix: { master: 1.22 },
  synth: { growl: 1.5, airNoise: 0.102, idle: 0.81 },
  cabin: { seed: 81974 }
}, V8);
