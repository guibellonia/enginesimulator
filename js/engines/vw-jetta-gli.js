import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Jetta GLI. VW EA888 2.0 TSI: 230 cv de 4700 a 6200 e 35,7 kgfm a partir de 1500. DSG de
 * seis marchas.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (dois Jetta GLI mk7).
 */
export const jettaGli = defineEngine({
  id: 'vw-jetta-gli',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'Jetta GLI',
  spec: 'EA888 2.0 TSI',
  role: 'Volkswagen, 2019',
  label: 'Jetta GLI 2.0 TSI',
  description: 'O motor do Golf GTI num sedã: 2.0 turbo de 230 cv, torque desde 1500 giros e câmbio de dupla embreagem. Grave e cheio, com um estalo em cada troca.',
  cylinders: [
    { fireAngle: 0, runner: 0.418, power: 1.01 },
    { fireAngle: 540, runner: 0.459, power: 0.83 },
    { fireAngle: 180, runner: 0.477, power: 1.17 },
    { fireAngle: 360, runner: 0.518, power: 0.96 }
  ],
  engine: {
    idleRpm: 780, limiterRpm: 6800, inertia: 0.18,
    torqueCurve: [[0, 69], [700, 163], [1100, 178], [1700, 190], [2400, 193], [3200, 197], [4000, 201], [4800, 195], [5600, 178], [6000, 170], [6400, 161], [6800, 148], [7600, 79]],
    fric0: 9.1, fric1: 0.0058, fric2: 3.9e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1150, fullRpm: 1750, spoolTime: 0.4, blowdownTime: 0.28, torqueGain: 1.95, maxBoost: 1.3,
    rotorRpm: 165000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.5, huffHz: 345, whistleHz: 11800, whistleLevel: 0.44, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.78, exhaustLp: 1700
  },
  combustion: { exhaustOpenDeg: 307, turbulence: 0.122 },
  exhaust: { open: 0.14, steepen: 1.35, mainPipeLength: 2.4, damping: 4406, runnerDamping: 3301, outletDamping: 3310, cylinderReflection: 0.7, outletReflection: -0.541, radiationHp: 45, muffler: { chamberLength: 0.8, damping: 2054, amount: 0.46 }, bark: [[148, 1.6, 1.26], [381, 1.6, -0.85], [678, 1.4, -0.16], [2069, 1.1, -0.35]], flowNoise: 0.025 },
  intake: { gain: 0.32, air: 0.358 },
  mechanical: { tickLevel: 0.045 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.77, 2.09, 1.47, 1.1, 1.11, 0.93], finalDrive: 4.06, wheelRadius: 0.318, mass: 1430, dragArea: 0.6,
    clutchCapacity: 610, efficiency: 0.91, shiftTime: 0.3, brakeForce: 12300
  },
  mix: { turbo: 0.5, master: 1.05 },
  synth: { growl: 1.28, airNoise: 0.125, idle: 1.33 },
  cabin: { seed: 42019 }
}, I4);
