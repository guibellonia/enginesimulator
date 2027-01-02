import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Golf GTI mk4. VW EA113 1.8 20v turbo: 180 cv a 5500 e 24 kgfm a 1950 (o de 193 cv veio
 * depois).
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Golf GTI 1.8T).
 */
export const golf18t = defineEngine({
  id: 'vw-golf-18t',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Golf GTI mk4',
  spec: 'EA113 1.8 20v turbo',
  role: 'Volkswagen, 2002',
  label: 'Golf GTI sapão 1.8T',
  description: 'O Golf sapão com o 1.8 de 20 válvulas e turbo: 180 cv e a base de metade dos carros preparados do Brasil. Sopra cedo e empurra reto.',
  cylinders: [
    { fireAngle: 0, runner: 0.344, power: 1.01 },
    { fireAngle: 540, runner: 0.28, power: 0.96 },
    { fireAngle: 180, runner: 0.328, power: 0.72 },
    { fireAngle: 360, runner: 0.389, power: 0.87 }
  ],
  engine: {
    idleRpm: 820, limiterRpm: 6800, inertia: 0.17,
    torqueCurve: [[0, 53], [700, 127], [1100, 137], [1700, 148], [1950, 152], [2400, 156], [3200, 159], [4000, 163], [4800, 167], [5500, 168], [6400, 139], [6800, 121], [7600, 51]],
    fric0: 7.7, fric1: 0.0049, fric2: 3.3e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1400, fullRpm: 2100, spoolTime: 0.46, blowdownTime: 0.28, torqueGain: 1.66, maxBoost: 0.9,
    rotorRpm: 170000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.48, huffHz: 345, whistleHz: 11800, whistleLevel: 0.48, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.78, exhaustLp: 1700
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.18, steepen: 0.8, mainPipeLength: 2.22, damping: 3959, runnerDamping: 5342, outletDamping: 1723, cylinderReflection: 0.525, outletReflection: -0.72, radiationHp: 148, muffler: { chamberLength: 0.99, damping: 2291, amount: 0.35 }, bark: [[149, 1.6, 1.95], [368, 1.6, -0.85], [697, 1.4, -0.74], [1589, 1.1, -0.21]], flowNoise: 0.022 },
  intake: { gain: 0.27, air: 0.316 },
  mechanical: { tickLevel: 0.04 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.3, 1.94, 1.31, 1.03, 0.84], finalDrive: 3.94, wheelRadius: 0.313, mass: 1310, dragArea: 0.64,
    clutchCapacity: 410, efficiency: 0.91, shiftTime: 0.3, brakeForce: 11300
  },
  mix: { turbo: 0.5, master: 0.9 },
  synth: { growl: 1.4, airNoise: 0.111, idle: 1.79 },
  cabin: { seed: 42002 }
}, I4);
