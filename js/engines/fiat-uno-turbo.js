import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Uno Turbo i.e.. Fiat 1.4 turbo importado da Italia: 118 cv, 17,5 kgfm e 0,8 bar. 0 a 100 em
 * 9,2 s e 195 km/h segundo a imprensa da epoca.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Uno Turbo i.e.).
 */
export const unoTurbo = defineEngine({
  id: 'fiat-uno-turbo',
  brand: 'Fiat',
  group: 'Brasileiros',
  car: 'Uno Turbo i.e.',
  spec: 'Fiat 1.4 turbo',
  role: 'Fiat, 1994',
  label: 'Uno Turbo 1.4',
  description: 'O primeiro nacional turbo de fábrica: 1.4 com 0,8 bar, 118 cv em 975 kg. Nada até 2500, e aí assobia e puxa tudo de uma vez.',
  cylinders: [
    { fireAngle: 0, runner: 0.303, power: 1.21 },
    { fireAngle: 540, runner: 0.354, power: 1.09 },
    { fireAngle: 180, runner: 0.306, power: 0.98 },
    { fireAngle: 360, runner: 0.62, power: 1.07 }
  ],
  engine: {
    idleRpm: 880, limiterRpm: 6600, inertia: 0.12,
    torqueCurve: [[0, 40], [700, 95], [1100, 101], [1700, 110], [2400, 120], [3200, 125], [3500, 127], [4000, 127], [4800, 125], [5750, 121], [6600, 106], [7400, 57]],
    fric0: 6.9, fric1: 0.0045, fric2: 3e-7
  },
  turbo: {
    enabled: true, spoolRpm: 2400, fullRpm: 3500, spoolTime: 0.62, blowdownTime: 0.28, torqueGain: 1.58, maxBoost: 0.8,
    rotorRpm: 165000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.5, huffHz: 345, whistleHz: 11400, whistleLevel: 0.54, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.84, exhaustLp: 2000
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.057 },
  exhaust: { open: 0.17, steepen: 0.98, mainPipeLength: 2.3, damping: 3420, runnerDamping: 4673, outletDamping: 4517, cylinderReflection: 0.526, outletReflection: -0.3, radiationHp: 45, muffler: { chamberLength: 0.49, damping: 1406, amount: 0.11 }, bark: [[85, 1.6, 2.5], [304, 1.6, -0.85], [918, 1.4, -0.8], [2537, 1.1, 0.7]], flowNoise: 0.011 },
  intake: { gain: 0.35, air: 0.158 },
  mechanical: { tickLevel: 0.04 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.91, 2.24, 1.44, 1.03, 0.86], finalDrive: 3.35, wheelRadius: 0.277, mass: 975, dragArea: 0.58,
    clutchCapacity: 300, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8400
  },
  mix: { turbo: 0.5, master: 0.7 },
  synth: { growl: 0, airNoise: 0.057, idle: 0.87 },
  cabin: { seed: 41994 }
}, I4);
