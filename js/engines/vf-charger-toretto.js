import { defineEngine } from './schema.js';
import { V8 } from './layouts.js';

/*
 * Dodge Charger R/T 1970 do Toretto. No filme ele diz "900 cavalos" e um
 * compressor Roots sai do capo. O carro real enganava: segundo o consultor
 * tecnico do filme, o compressor era uma replica desligada do motor. Este
 * e o do filme: HEMI 426 de 7,0 L com o 8-71 funcionando.
 *
 * Ordem 1-8-4-3-6-5-7-2. O uivo do 8-71 e grave: dois rotores de tres
 * lobulos quase na rotacao do motor, 6,6 empurroes por volta.
 *
 * Timbre calibrado por 6 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const chargerToretto = defineEngine({
  id: 'vf-charger-toretto',
  brand: 'Dodge',
  group: 'Velozes e Furiosos',
  car: 'Dodge Charger R/T 1970',
  spec: 'HEMI 426 7.0 com blower',
  role: 'Toretto, Velozes e Furiosos',
  label: 'Charger 1970 do Toretto',
  description: 'O HEMI 7.0 com o compressor saindo do capô e os 900 cavalos que o Toretto promete no filme. Lenta engasgada, ronco de tremer janela e o uivo do blower por cima.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 1.005, bank: 0, power: 0.88 },
    { fireAngle: 630, runner: 0.704, bank: 1, power: 0.91 },
    { fireAngle: 270, runner: 0.876, bank: 0, power: 1.2 },
    { fireAngle: 180, runner: 0.544, bank: 1, power: 0.89 },
    { fireAngle: 450, runner: 1.005, bank: 0, power: 1.02 },
    { fireAngle: 360, runner: 0.704, bank: 1, power: 0.92 },
    { fireAngle: 540, runner: 0.876, bank: 0, power: 1.22 },
    { fireAngle: 90, runner: 0.544, bank: 1, power: 0.96 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 400, limiterRpm: 6700, inertia: 0.52, idleHunt: 0.12, idleKp: 0.42, idleKi: 0.45, idleAirBase: 0.034,
    torqueCurve: [[0, 100], [700, 235], [1100, 345], [1700, 640], [2400, 954], [3200, 1063], [4000, 1133], [4400, 1147], [5200, 1140], [5600, 1129], [6400, 1085], [6700, 951], [7400, 600]],
    fric0: 17, fric1: 0.0078, fric2: 6.0e-7, pump: 0.0064, starterTorque: 360
  },
  whine: { enabled: true, kind: 'blower', order: 6.6, harmonics: [0.8, 1, 0.62, 0.50, 0.30, 0.20, 0.12, 0.07], caseHz: 820, level: 0.046 },
  combustion: { exhaustOpenDeg: 285, turbulence: 0.40, variance: 0.07, jitterDeg: 1.7, lopeVariance: 0.60, lopeMisfire: 0.11, cylSpread: 0.03 },
  exhaust: { open: 2.5, mainPipeLength: 2.18, muffler: { chamberLength: 0.14, feedback: -0.37, damping: 2143, amount: 0.5 }, radiationHp: 47, gain: 2, runnerDamping: 5775, outletDamping: 2813, steepen: 1.31, cylinderReflection: 0.701, outletReflection: -0.558, bankSpread: 0.191, bark: [[143, 1.8, 0.46], [281, 1.7, 0.53], [964, 2.3, -0.25], [1787, 1.6, 0.18], [3710, 1.1, 0.54]] },
  backfire: { level: 2.9, decayMs: 4.2, overrunChance: 0.18 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.9, twoStepRpm: 3600, threeStepRpm: 5200 },
  drivetrain: {   // A833 de quatro marchas, diferencial Dana 60
    gearRatios: [2.65, 1.91, 1.39, 1.00], finalDrive: 3.54, wheelRadius: 0.350, mass: 1780, dragArea: 0.95,
    rollResist: 0.015, clutchCapacity: 1700, efficiency: 0.90, shiftTime: 0.32, brakeForce: 12500
  },
  mix: { master: 1.45, whine: 0.64, mech: 0.23 },
  intake: { gain: 0.53, hornHz: 440 },
  mechanical: { blockGain: 0.61 },
  synth: { growl: 0.5 },
  cabin: { seed: 42670 }
}, V8);
