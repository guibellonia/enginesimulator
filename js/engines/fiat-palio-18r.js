import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Palio 1.8R. O 1.8 8v da GM emprestado para a Fiat: 115 cv a 5500 e 18,5 kgfm a 2800 no
 * alcool.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Palio 1.8R).
 */
export const palio18r = defineEngine({
  id: 'fiat-palio-18r',
  brand: 'Fiat',
  group: 'Brasileiros',
  car: 'Palio 1.8R',
  spec: 'GM Família I 1.8',
  role: 'Fiat, 2006',
  label: 'Palio 1.8R',
  description: 'O Palio esportivo com motor da GM: 1.8 flex de 115 cv e câmbio curto. Torcudo, grosso e sempre na faixa.',
  cylinders: [
    { fireAngle: 0, runner: 0.572, power: 1.28 },
    { fireAngle: 540, runner: 0.409, power: 0.73 },
    { fireAngle: 180, runner: 0.507, power: 0.72 },
    { fireAngle: 360, runner: 0.402, power: 0.76 }
  ],
  engine: {
    idleRpm: 840, limiterRpm: 6300, inertia: 0.15,
    torqueCurve: [[0, 63], [700, 150], [1100, 166], [1700, 186], [2400, 201], [2800, 206], [3200, 206], [4000, 203], [4800, 198], [5500, 192], [6300, 168], [7100, 88]],
    fric0: 7.1, fric1: 0.0045, fric2: 3e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.099 },
  exhaust: { open: 0.06, steepen: 1.12, mainPipeLength: 1.69, damping: 6697, runnerDamping: 4415, outletDamping: 2170, cylinderReflection: 0.582, outletReflection: -0.718, radiationHp: 45, muffler: { chamberLength: 1.14, damping: 2058, amount: 0.72 }, bark: [[108, 1.6, 2.5], [305, 1.6, -0.85], [520, 1.4, -0.77], [1833, 1.1, -0.09]], flowNoise: 0.021 },
  intake: { gain: 0.03, air: 0.205 },
  mechanical: { tickLevel: 0.051 },
  drivetrain: {
    gearRatios: [3.91, 2.24, 1.52, 1.16, 0.91], finalDrive: 3.56, wheelRadius: 0.29, mass: 1060, dragArea: 0.62,
    clutchCapacity: 320, efficiency: 0.91, shiftTime: 0.3, brakeForce: 9100
  },
  mix: { master: 0.97 },
  synth: { growl: 0.38, airNoise: 0.103, idle: 1.15 },
  cabin: { seed: 42006 }
}, I4);
