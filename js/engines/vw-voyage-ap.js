import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Voyage GLS 1.8. VW AP-1800 carburado, uns 95 cv (varia com o combustivel e o ano). Mesmo bloco
 * do GTi com curso menor e linha de escape de serie.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (outro AP, de carburador).
 */
export const voyageAp = defineEngine({
  id: 'vw-voyage-ap',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Voyage GLS 1.8',
  spec: 'AP 1800',
  role: 'Volkswagen, 1990',
  label: 'Voyage quadrado AP 1.8',
  description: 'O sedã do Gol com o AP 1.8 carburado, uns 95 cv. Mais manso que o GTi, com a mesma voz seca por trás.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.349, power: 0.72 },
    { fireAngle: 540, runner: 0.451, power: 0.72 },
    { fireAngle: 180, runner: 0.28, power: 0.72 },
    { fireAngle: 360, runner: 0.28, power: 1.28 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 6300, inertia: 0.15, idleHunt: 0.05,
    torqueCurve: [[0, 50], [700, 120], [1100, 132], [1700, 148], [2400, 162], [3200, 172], [4000, 171], [4800, 168], [5600, 163], [6300, 148], [7100, 82]],
    fric0: 6.6, fric1: 0.0043, fric2: 2.8e-7
  },
  combustion: { exhaustOpenDeg: 292, turbulence: 0.137 },
  exhaust: { open: 0.13, steepen: 1.26, mainPipeLength: 2.29, damping: 1649, runnerDamping: 9010, outletDamping: 3709, cylinderReflection: 0.7, outletReflection: -0.506, radiationHp: 65, muffler: { chamberLength: 1.08, damping: 1491, amount: 0.67 }, bark: [[150, 1.6, 1.37], [309, 1.6, 0.53], [577, 1.4, -0.69], [1914, 1.1, -0.18]], flowNoise: 0.028 },
  intake: { gain: 0.24, air: 0.404 },
  mechanical: { tickLevel: 0.051 },
  drivetrain: {
    gearRatios: [3.45, 1.94, 1.29, 0.91, 0.73], finalDrive: 4.11, wheelRadius: 0.283, mass: 930, dragArea: 0.62,
    clutchCapacity: 260, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8000
  },
  mix: { master: 0.96 },
  synth: { growl: 1.1, airNoise: 0.141 },
  cabin: { seed: 41989 }
}, I4);
