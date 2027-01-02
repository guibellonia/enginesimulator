import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Marea Turbo. Fiat Fivetech, cinco em linha 2.0 20v turbo: 182 cv a 6000 e 27 kgfm a 2750.
 * Ordem 1-2-4-5-3, uma queima a cada 144 graus: a nota mora na ordem 2,5.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (Marea Turbo puxando em giro alto).
 */
export const mareaTurbo = defineEngine({
  id: 'fiat-marea-turbo',
  brand: 'Fiat',
  group: 'Brasileiros',
  car: 'Marea Turbo',
  spec: 'Fivetech 2.0 20v turbo',
  role: 'Fiat, 1999',
  label: 'Marea Turbo 2.0 20v',
  description: 'O cinco cilindros que virou lenda: 2.0 20v turbo, 182 cv e aquele canto meio Audi, meio Ferrari. Trate bem que ele não explode.',
  cylinders: [
    { fireAngle: 0, runner: 0.566, power: 1.28 },
    { fireAngle: 144, runner: 0.593, power: 1.08 },
    { fireAngle: 576, runner: 0.432, power: 0.93 },
    { fireAngle: 288, runner: 0.347, power: 0.72 },
    { fireAngle: 432, runner: 0.423, power: 1.26 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 7000, inertia: 0.18,
    torqueCurve: [[0, 59], [700, 142], [1100, 151], [1700, 164], [2400, 174], [2750, 179], [3200, 180], [4000, 178], [4800, 174], [5600, 169], [6000, 166], [6400, 157], [7000, 139], [7800, 72]],
    fric0: 8.5, fric1: 0.0052, fric2: 3.3e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1900, fullRpm: 2900, spoolTime: 0.55, blowdownTime: 0.28, torqueGain: 1.62, maxBoost: 0.9,
    rotorRpm: 155000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.5, huffHz: 345, whistleHz: 11000, whistleLevel: 0.5, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.86, exhaustLp: 2100
  },
  combustion: { exhaustOpenDeg: 225, turbulence: 0.215 },
  exhaust: { open: 0.5, steepen: 1.05, mainPipeLength: 1.6, damping: 1738, runnerDamping: 9893, outletDamping: 3501, cylinderReflection: 0.633, outletReflection: -0.461, radiationHp: 88, muffler: { chamberLength: 1.2, damping: 1539, amount: 0.44 }, bark: [[103, 1.6, -0.6], [457, 1.6, -0.63], [815, 1.4, -0.8], [1508, 1.1, -0.72]], flowNoise: 0.044 },
  intake: { gain: 0.05, air: 0.631 },
  mechanical: { tickLevel: 0.079 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.55, 2.24, 1.54, 1.16, 0.91], finalDrive: 3.11, wheelRadius: 0.3, mass: 1310, dragArea: 0.6,
    clutchCapacity: 460, efficiency: 0.91, shiftTime: 0.3, brakeForce: 11300
  },
  mix: { turbo: 0.5, master: 1.13 },
  synth: { growl: 1.5, airNoise: 0.221, idle: 1.08 },
  cabin: { seed: 51999 }
}, I4);
