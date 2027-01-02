import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Cruze LTZ sedã. GM Ecotec 1.4 turbo flex de injecao direta: 153 cv a 5200 e 24,5 kgfm a 2000 no
 * alcool. Automatico de seis marchas.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (dois Cruze 1.4 turbo).
 */
export const cruze14t = defineEngine({
  id: 'gm-cruze-14t',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Cruze LTZ sedã',
  spec: 'GM Ecotec 1.4 turbo',
  role: 'Chevrolet, 2017',
  label: 'Cruze LTZ 1.4 turbo',
  description: 'O 1.4 turbo de injeção direta da GM: 153 cv e torque de V6 velho desde 2000 giros. Discreto de fábrica, e surpreende quem está do lado.',
  cylinders: [
    { fireAngle: 0, runner: 0.581, power: 1.28 },
    { fireAngle: 540, runner: 0.482, power: 0.88 },
    { fireAngle: 180, runner: 0.28, power: 0.97 },
    { fireAngle: 360, runner: 0.62, power: 0.72 }
  ],
  engine: {
    idleRpm: 760, limiterRpm: 6400, inertia: 0.14,
    torqueCurve: [[0, 51], [700, 121], [1100, 131], [1700, 140], [2000, 145], [2400, 147], [3200, 150], [4000, 154], [4800, 148], [5200, 141], [5600, 131], [6400, 103], [7200, 43]],
    fric0: 7.8, fric1: 0.005, fric2: 3.3e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1250, fullRpm: 2000, spoolTime: 0.4, blowdownTime: 0.28, torqueGain: 1.8, maxBoost: 1.25,
    rotorRpm: 185000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.44, huffHz: 345, whistleHz: 12400, whistleLevel: 0.44, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.72, exhaustLp: 1500
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.107 },
  exhaust: { open: 0.16, steepen: 1.01, mainPipeLength: 1.69, damping: 4052, runnerDamping: 8308, outletDamping: 1657, cylinderReflection: 0.7, outletReflection: -0.449, radiationHp: 50, muffler: { chamberLength: 0.72, damping: 1541, amount: 0.19 }, bark: [[85, 1.6, 1.92], [372, 1.6, -0.53], [682, 1.4, -0.14], [2649, 1.1, -0.13]], flowNoise: 0.022 },
  intake: { gain: 0.23, air: 0.316 },
  mechanical: { tickLevel: 0.04 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [4.45, 2.91, 1.89, 1.45, 1, 0.74], finalDrive: 3.14, wheelRadius: 0.322, mass: 1321, dragArea: 0.6,
    clutchCapacity: 420, efficiency: 0.91, shiftTime: 0.3, brakeForce: 11400
  },
  mix: { turbo: 0.5, master: 0.59 },
  synth: { growl: 1.5, airNoise: 0.111, idle: 1.66 },
  cabin: { seed: 42017 }
}, I4);
