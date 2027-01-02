import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Civic Touring 1.5 turbo. Honda L15B7, 1.5 turbo de injecao direta: 173 cv a 5500 e 22,4 kgfm de 1700 a
 * 5500. O Touring brasileiro so veio com CVT; as seis marchas sao as do Si.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Civic 1.5 turbo acelerando).
 */
export const civic15t = defineEngine({
  id: 'honda-civic-15t',
  brand: 'Honda',
  group: 'Brasileiros',
  car: 'Civic Touring 1.5 turbo',
  spec: 'L15B7 1.5 turbo',
  role: 'Honda, 2018',
  label: 'Civic G10 1.5 turbo',
  description: 'O Civic Touring: 1.5 de injeção direta com turbo pequeno, 173 cv. Quieto na lenta, enche cedo e sopra baixinho. O carro é CVT; aqui ele tem seis marchas.',
  cylinders: [
    { fireAngle: 0, runner: 0.435, power: 0.98 },
    { fireAngle: 540, runner: 0.554, power: 1.05 },
    { fireAngle: 180, runner: 0.432, power: 0.9 },
    { fireAngle: 360, runner: 0.491, power: 0.9 }
  ],
  engine: {
    idleRpm: 760, limiterRpm: 6500, inertia: 0.14,
    torqueCurve: [[0, 49], [700, 117], [1100, 127], [1750, 136], [2400, 141], [3200, 144], [4000, 148], [4800, 152], [5500, 156], [6500, 126], [7300, 60]],
    fric0: 7.5, fric1: 0.0048, fric2: 3.2e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1150, fullRpm: 1900, spoolTime: 0.36, blowdownTime: 0.28, torqueGain: 1.72, maxBoost: 1.1,
    rotorRpm: 190000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.44, huffHz: 345, whistleHz: 12600, whistleLevel: 0.42, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.66, exhaustLp: 1300
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.115 },
  exhaust: { open: 0.49, steepen: 0, mainPipeLength: 2.45, damping: 4842, runnerDamping: 3194, outletDamping: 3432, cylinderReflection: 0.545, outletReflection: -0.3, radiationHp: 100, muffler: { chamberLength: 0.75, damping: 774, amount: 0.08 }, bark: [[120, 1.6, 2.5], [362, 1.6, -0.85], [656, 1.4, -0.32], [2777, 1.1, 1.13]], flowNoise: 0.024 },
  intake: { gain: 0.04, air: 0.337 },
  mechanical: { tickLevel: 0.042 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.64, 2.08, 1.36, 1.02, 0.83, 0.69], finalDrive: 4.11, wheelRadius: 0.318, mass: 1326, dragArea: 0.58,
    clutchCapacity: 380, efficiency: 0.91, shiftTime: 0.3, brakeForce: 11400
  },
  mix: { turbo: 0.5, master: 0.56 },
  synth: { growl: 1.45, airNoise: 0.118, idle: 1.92 },
  cabin: { seed: 42018 }
}, I4);
