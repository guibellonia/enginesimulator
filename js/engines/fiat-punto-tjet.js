import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * Punto T-Jet. Fiat T-Jet 1.4 16v turbo importado da Italia: 152 cv a 5500 e 21,1 kgfm de 2500
 * a 4500.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (dois Punto T-Jet).
 */
export const puntoTjet = defineEngine({
  id: 'fiat-punto-tjet',
  brand: 'Fiat',
  group: 'Brasileiros',
  car: 'Punto T-Jet',
  spec: 'Fiat T-Jet 1.4 16v turbo',
  role: 'Fiat, 2010',
  label: 'Punto T-Jet 1.4 turbo',
  description: 'O hatch com cara de Maserati e motor de Abarth: 1.4 16v turbo de 152 cv. Espera um instante, assobia e empurra de uma vez.',
  cylinders: [
    { fireAngle: 0, runner: 0.499, power: 0.98 },
    { fireAngle: 540, runner: 0.491, power: 0.89 },
    { fireAngle: 180, runner: 0.379, power: 0.8 },
    { fireAngle: 360, runner: 0.347, power: 0.72 }
  ],
  engine: {
    idleRpm: 820, limiterRpm: 6600, inertia: 0.13,
    torqueCurve: [[0, 45], [700, 107], [1100, 115], [1700, 127], [2500, 134], [3200, 137], [4000, 140], [4800, 143], [5500, 140], [6600, 110], [7400, 52]],
    fric0: 7.4, fric1: 0.0047, fric2: 3.2e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1700, fullRpm: 2500, spoolTime: 0.5, blowdownTime: 0.28, torqueGain: 1.72, maxBoost: 1,
    rotorRpm: 175000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.5, huffHz: 345, whistleHz: 11700, whistleLevel: 0.52, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.84, exhaustLp: 2000
  },
  combustion: { exhaustOpenDeg: 170, turbulence: 0.215 },
  exhaust: { open: 0.34, steepen: 0.85, mainPipeLength: 2.8, damping: 2703, runnerDamping: 10887, outletDamping: 2543, cylinderReflection: 0.418, outletReflection: -0.48, radiationHp: 84, muffler: { chamberLength: 1.2, damping: 1895, amount: 0.1 }, bark: [[88, 1.6, 1.45], [255, 1.6, -0.45], [595, 1.4, -0.8], [2343, 1.1, -0.12]], flowNoise: 0.044 },
  intake: { gain: 0.03, air: 0.631 },
  mechanical: { tickLevel: 0.079 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.91, 2.24, 1.52, 1.16, 0.91], finalDrive: 3.35, wheelRadius: 0.306, mass: 1230, dragArea: 0.62,
    clutchCapacity: 360, efficiency: 0.91, shiftTime: 0.3, brakeForce: 10600
  },
  mix: { turbo: 0.5, master: 1.18 },
  synth: { growl: 0.78, airNoise: 0.221, idle: 0.87 },
  cabin: { seed: 42110 }
}, I4);
