import { defineEngine } from './schema.js';
import { V8 } from './layouts.js';

/*
 * Corvette Z06 (C6) do Cross, NFS Carbon. LS7 7.0 de aluminio com bielas de
 * titanio: 512 cv a 6300 e 637 Nm a 4800, corte a 7000, alto para um V8 de
 * varetas. Ordem LS 1-8-7-2-6-5-4-3.
 *
 * Timbre calibrado por 5 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const corvetteCross = defineEngine({
  id: 'cb-corvette-cross',
  brand: 'Chevrolet',
  group: 'Carbon',
  car: 'Corvette Z06',
  spec: 'LS7 7.0 V8',
  role: 'Cross, NFS Carbon',
  label: 'Corvette Z06 do Cross',
  description: 'O LS7 de 7 litros e 512 cv. Ronco de V8 americano, só que leve e solto: sobe até 7000 rasgando em vez de borbulhar.',
  cylinders: [
    { fireAngle: 0, runner: 1.188, bank: 0, power: 0.84 },
    { fireAngle: 270, runner: 0.542, bank: 1, power: 0.88 },
    { fireAngle: 630, runner: 0.376, bank: 0, power: 1.39 },
    { fireAngle: 540, runner: 0.386, bank: 1, power: 0.97 },
    { fireAngle: 450, runner: 1.188, bank: 0, power: 0.95 },
    { fireAngle: 360, runner: 0.542, bank: 1, power: 1 },
    { fireAngle: 180, runner: 0.376, bank: 0, power: 0.96 },
    { fireAngle: 90, runner: 0.386, bank: 1, power: 1.02 }
  ],
  engine: {
    idleRpm: 720, limiterRpm: 7000, inertia: 0.32, idleHunt: 0.05,
    torqueCurve: [[0, 94], [700, 235], [1100, 365], [1700, 490], [2400, 574], [3200, 630], [4000, 672], [4800, 693], [5600, 679], [6300, 644], [7000, 544], [7700, 390]],
    fric0: 13, fric1: 0.0060, fric2: 4.2e-7, pump: 0.0060
  },
  combustion: { jitterDeg: 1.0, variance: 0.05, lopeVariance: 0.22, lopeMisfire: 0.03, exhaustOpenDeg: 285, cylSpread: 0.03 },
  exhaust: { open: 1.92, bankSpread: 0.076, gasSpeed: 515, mainPipeLength: 1.54, damping: 3268, runnerDamping: 4742, muffler: { chamberLength: 0.16, feedback: -0.37, damping: 1609, amount: 0.39 }, outletDamping: 2543, radiationHp: 93, gain: 1.48, steepen: 1.67, cylinderReflection: 0.604, outletReflection: -0.39, bark: [[144, 2.5, 1.4], [363, 0.9, -0.35], [1568, 4.1, -0.13], [1570, 1.3, -0.09], [4363, 2.5, 0.94]] },
  intake: { plenumHz: 95, hornHz: 637, airboxLp: 2300, gain: 0.34 },
  mechanical: { blockResonances: [[128, 2.3, 1.00], [318, 2.7, 0.58], [680, 3.0, 0.32], [1320, 3.3, 0.15]], tickHz: 2350, blockGain: 1.07 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 3800, threeStepRpm: 5600 },
  drivetrain: {   // Tremec T56
    gearRatios: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], finalDrive: 3.42, wheelRadius: 0.345, mass: 1440, dragArea: 0.64,
    rollResist: 0.013, clutchCapacity: 1000, efficiency: 0.92, shiftTime: 0.24, brakeForce: 15500
  },
  synth: { growl: 0.32 },
  mix: { master: 1.73, mech: 0.19 },
  cabin: { wet: 0.42, t60Ms: 235, lowpassHz: 4000, seed: 70006 }
}, V8);
