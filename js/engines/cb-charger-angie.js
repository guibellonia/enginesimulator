import { defineEngine } from './schema.js';
import { chargerToretto } from './vf-charger-toretto.js';

/*
 * Dodge Charger R/T 1969 da Angie, NFS Carbon. 440 Magnum de 7,2 L, aspirado,
 * uns 430 cv (preparo leve, estimado). Mesma ordem 1-8-4-3-6-5-7-2 do HEMI,
 * sem compressor e com comando manso: e o ronco redondo do bloco grande.
 *
 * Timbre calibrado por 9 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const chargerAngie = defineEngine({
  id: 'cb-charger-angie',
  brand: 'Dodge',
  group: 'Carbon',
  car: 'Dodge Charger R/T 1969',
  spec: '440 Magnum 7.2 V8',
  role: 'Angie, NFS Carbon',
  label: 'Charger 1969 da Angie',
  description: 'Bloco grande de 7,2 litros, aspirado. Torque desde a lenta, corte baixo e um ronco borbulhante e redondo, sem uivo nenhum por cima.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.756, bank: 0, power: 1.11 },
    { fireAngle: 630, runner: 1.08, bank: 1, power: 0.96 },
    { fireAngle: 270, runner: 0.752, bank: 0, power: 1.17 },
    { fireAngle: 180, runner: 0.599, bank: 1, power: 0.9 },
    { fireAngle: 450, runner: 0.756, bank: 0, power: 0.87 },
    { fireAngle: 360, runner: 1.08, bank: 1, power: 1.02 },
    { fireAngle: 540, runner: 0.752, bank: 0, power: 1.06 },
    { fireAngle: 90, runner: 0.599, bank: 1, power: 0.91 }
  ],
  engine: {
    idleRpm: 780, limiterRpm: 5800, idleHunt: 0.08, inertia: 0.48, idleAirBase: 0.036,
    torqueCurve: [[0, 95], [700, 215], [1100, 320], [1700, 520], [2400, 669], [3200, 718], [4000, 715], [4800, 685], [5200, 655], [5800, 552], [6400, 400]],
    fric0: 16, fric1: 0.0074, fric2: 5.6e-7
  },
  whine: { enabled: false },
  combustion: { exhaustOpenDeg: 199, variance: 0.06, jitterDeg: 1.4, lopeVariance: 0.30, lopeMisfire: 0.04, cylSpread: 0.03 },
  exhaust: { open: 2.06, mainPipeLength: 1.89, muffler: { chamberLength: 0.3, feedback: -0.37, damping: 2271, amount: 0.54 }, gain: 2.2, runnerDamping: 5787, outletDamping: 4016, radiationHp: 47, steepen: 1.56, cylinderReflection: 0.703, outletReflection: -0.444, bankSpread: 0.176, bark: [[174, 1.3, 1.51], [323, 1.7, -0.06], [1096, 2.6, -0.53], [1521, 1.1, 0.23], [4479, 1.5, 0.08]] },
  ecu: { popIntensity: 0.6, twoStepRpm: 3300, threeStepRpm: 4700 },
  drivetrain: { finalDrive: 3.23, clutchCapacity: 1050, mass: 1720 },
  mix: { master: 1.13, whine: 0, mech: 0.29 },
  intake: { gain: 0.73, hornHz: 329 },
  mechanical: { blockGain: 0.97 },
  synth: { growl: 0.93 },
  cabin: { seed: 44069 }
}, chargerToretto);
