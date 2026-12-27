import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche 911 GT2 RS, geracao 991. Boxer seis 3.8 com uma turbina de geometria
 * variavel por bancada, 700 cv a 7000 e 750 Nm de 2500 a 4500, corte a 7200.
 * Ordem 1-6-2-4-3-5. Cada lado tem turbina e linha proprias, com uma batida a
 * cada 240 graus: e por isso que aqui a 1,5 e a 4,5 aparecem, e no GT3 nao.
 *
 * Potencia, torque e peso de ficha. Corte, pressao e relacoes estimados; o
 * diferencial saiu da maxima de 340 km/h.
 * Timbre de tres carros: escape reto, Goodwood e uma arrancada na rua.
 */
export const gt2Rs = defineEngine({
  id: 'porsche-gt2-rs',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche 911 GT2 RS',
  spec: '3.8 boxer biturbo',
  role: 'Porsche 991, 2017',
  label: 'Porsche 911 GT2 RS (991)',
  description: 'O irmão bravo do GT3: 700 cv, duas turbinas e tração só atrás. Rosna grave e desencontrado, com o assobio das turbinas por cima de tudo.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.567, bank: 0, power: 1.12 },
    { fireAngle: 240, runner: 0.501, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.57, bank: 0, power: 1.2 },
    { fireAngle: 360, runner: 0.418, bank: 1, power: 0.72 },
    { fireAngle: 600, runner: 0.465, bank: 1, power: 0.97 },
    { fireAngle: 120, runner: 0.523, bank: 1, power: 0.73 }
  ],
  engine: {
    idleRpm: 800, limiterRpm: 7200, inertia: 0.17,
    torqueCurve: [[0, 91], [700, 216], [1200, 319], [1800, 376], [2500, 365], [2600, 347], [3500, 350], [4500, 354], [5500, 353], [6300, 349], [7000, 345], [7200, 329], [7900, 204]],
    fric0: 11, fric1: 0.0056, fric2: 3.7e-7, pump: 0.0055
  },
  turbo: {
    enabled: true, spoolRpm: 1500, fullRpm: 2600, spoolTime: 0.50, blowdownTime: 0.24, torqueGain: 2.25, maxBoost: 1.55, count: 2,
    rotorRpm: 150000, rotorIdle: 0.13, coastTime: 1.4, whooshLevel: 0.55, huffHz: 325, whistleHz: 13000, whistleLevel: 0.58, turbineLevel: 0.28,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.3, flutterHz: 12.5, flutterLevel: 0.70, cooHz: 590, exhaustTransmit: 0.78, exhaustLp: 2931
  },
  exhaust: { banks: 2, width: 0.21, bankSpread: 0.01, gasSpeed: 520, mainPipeLength: 1.54, damping: 5885, runnerDamping: 5539, flowNoise: 0.08, cylinderReflection: 0.539, muffler: { chamberLength: 0.18, feedback: -0.37, damping: 1830, amount: 0.17 }, outletReflection: -0.527, outletDamping: 1912, radiationHp: 125, gain: 1.6, open: 0.01, steepen: 1.4, bark: [[130, 0.8, 0.7], [330, 0.8, -0.35], [850, 0.8, -0.39], [2200, 0.8, -0.4]] },
  combustion: { exhaustOpenDeg: 285, cylSpread: 0.03, variance: 0.089, ragged: 2.84, turbulence: 0.16, jitterDeg: 2.15 },
  intake: { gain: 0.39, hornHz: 610, airboxLp: 1900 },
  backfire: { level: 2.8, decayMs: 3.2, overrunChance: 0.18 },
  ecu: { popIntensity: 0.8, twoStepRpm: 4200, threeStepRpm: 5800 },
  drivetrain: {   // PDK de sete marchas
    gearRatios: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finalDrive: 3.48, wheelRadius: 0.364, mass: 1470, dragArea: 0.76,
    rollResist: 0.014, clutchCapacity: 1300, efficiency: 0.91, shiftTime: 0.10, brakeForce: 19000
  },
  synth: { idle: 1.4, growl: 1.17 },
  mix: { master: 1.05, intake: 0.42, turbo: 0.60, mech: 0.28 },
  cabin: { lowpassHz: 3900, seed: 51022 }
}, BOXER);
