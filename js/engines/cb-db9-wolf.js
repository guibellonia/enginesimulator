import { defineEngine } from './schema.js';
import { V12 } from './layouts.js';

/*
 * Aston Martin DB9 do Wolf, NFS Carbon. V12 5.9 de 60 graus, 456 cv a 6000
 * e 570 Nm a 5000. Ordem 1-7-5-11-3-9-6-12-2-8-4-10, a mais comum entre os
 * V12: cada bancada segue 1-5-3-6-2-4, um seis em linha de cada lado.
 * Gira baixo para um V12 e tem linha comprida: uiva em vez de gritar.
 *
 * Timbre calibrado por 6 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const db9Wolf = defineEngine({
  id: 'cb-db9-wolf',
  group: 'Carbon',
  car: 'Aston Martin DB9',
  spec: 'V12 5.9 aspirado',
  role: 'Wolf, NFS Carbon',
  label: 'DB9 do Wolf',
  description: 'V12 de 5,9 litros e 456 cv. Duas linhas longas, cada uma com um seis em linha dentro: um uivo grave e elegante que engrossa até 7000.',
  cylinders: [
    { fireAngle: 0, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 600, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 120, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 360, runner: 0.61, bank: 0, power: 1 },
    { fireAngle: 60, runner: 0.496, bank: 1, power: 1 },
    { fireAngle: 540, runner: 0.496, bank: 1, power: 1 },
    { fireAngle: 300, runner: 0.496, bank: 1, power: 1 },
    { fireAngle: 660, runner: 0.496, bank: 1, power: 1 },
    { fireAngle: 180, runner: 0.496, bank: 1, power: 1 },
    { fireAngle: 420, runner: 0.496, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 750, limiterRpm: 7000, inertia: 0.38,
    torqueCurve: [[0, 86], [700, 215], [1100, 325], [1700, 430], [2400, 508], [3200, 561], [4000, 602], [5000, 630], [5600, 622], [6000, 606], [6400, 574], [7000, 497], [7700, 360]],
    fric0: 13, fric1: 0.0064, fric2: 4.4e-7, pump: 0.0060
  },
  exhaust: { bankSpread: 0.123, mainPipeLength: 2.72, damping: 3330, muffler: { chamberLength: 0.27, feedback: -0.37, damping: 2323, amount: 0.29 }, outletDamping: 2324, radiationHp: 96, gain: 2.44, runnerDamping: 8758, open: 0.78, steepen: 1.65, cylinderReflection: 0.81, outletReflection: -0.51, bark: [[131, 1.8, 0.3], [380, 2.2, 0.69], [1041, 1.1, -0.23], [2135, 2.3, 0.05], [2931, 1.5, -0.16]] },
  ecu: { popIntensity: 0.4 },
  drivetrain: {   // ZF de seis marchas
    gearRatios: [4.171, 2.340, 1.521, 1.143, 0.867, 0.691], finalDrive: 3.15, wheelRadius: 0.345, mass: 1800, dragArea: 0.70,
    rollResist: 0.014, clutchCapacity: 950, efficiency: 0.90, shiftTime: 0.20, brakeForce: 16500
  },
  combustion: { exhaustOpenDeg: 226, cylSpread: 0.03 },
  intake: { gain: 0.63, hornHz: 1020 },
  mechanical: { blockGain: 0.63 },
  synth: { growl: 1.28 },
  mix: { master: 0.73, mech: 0.41 },
  cabin: { wet: 0.41, t60Ms: 205, lowpassHz: 3900, seed: 59009 }
}, V12);
