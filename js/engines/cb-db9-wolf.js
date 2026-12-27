import { defineEngine } from './schema.js';
import { V12 } from './layouts.js';

/*
 * Aston Martin DB9 do Wolf, NFS Carbon. V12 5.9 de 60 graus, 456 cv a 6000
 * e 570 Nm a 5000. Ordem 1-7-5-11-3-9-6-12-2-8-4-10, a mais comum entre os
 * V12: cada bancada segue 1-5-3-6-2-4, um seis em linha de cada lado.
 * Gira baixo para um V12 e tem linha comprida: uiva em vez de gritar.
 *
 * Timbre calibrado por 6 gravacoes (ordens do virabrequim e brilho, giro a giro).
 *
 * Refeito em 26/12/2026: a versao anterior ouvia uma bancada em cada ouvido, e
 * um seis em linha sozinho soa uma oitava abaixo, como corneta. Agora a 6a
 * ordem manda, a 3a fica uns 10 dB atras, e cada ciclo sai um pouco diferente.
 */
export const db9Wolf = defineEngine({
  id: 'cb-db9-wolf',
  brand: 'Aston Martin',
  group: 'Carbon',
  car: 'Aston Martin DB9',
  spec: 'V12 5.9 aspirado',
  role: 'Wolf, NFS Carbon',
  label: 'DB9 do Wolf',
  description: 'V12 de 5,9 litros e 456 cv. Duas linhas longas, cada uma com um seis em linha dentro: um uivo grave e elegante que engrossa até 7000.',
  cylinders: [
    { fireAngle: 0, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 600, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 120, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 360, runner: 0.858, bank: 0, power: 1 },
    { fireAngle: 60, runner: 0.834, bank: 1, power: 1 },
    { fireAngle: 540, runner: 0.834, bank: 1, power: 1 },
    { fireAngle: 300, runner: 0.834, bank: 1, power: 1 },
    { fireAngle: 660, runner: 0.834, bank: 1, power: 1 },
    { fireAngle: 180, runner: 0.834, bank: 1, power: 1 },
    { fireAngle: 420, runner: 0.834, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 750, limiterRpm: 7000, inertia: 0.38,
    torqueCurve: [[0, 86], [700, 215], [1100, 325], [1700, 430], [2400, 508], [3200, 561], [4000, 602], [5000, 630], [5600, 622], [6000, 606], [6400, 574], [7000, 497], [7700, 360]],
    fric0: 13, fric1: 0.0064, fric2: 4.4e-7, pump: 0.0060
  },
  exhaust: { width: 0.03, bankSpread: 0.015, mainPipeLength: 2.93, damping: 2600, runnerDamping: 5817, muffler: { chamberLength: 0.2, feedback: -0.37, damping: 3752, amount: 0.05 }, outletDamping: 6254, radiationHp: 65, gain: 2.44, open: 0, steepen: 1.02, cylinderReflection: 0.661, outletReflection: -0.368, bark: [[320, 0.8, -0.13], [900, 0.8, -0.4], [2300, 0.8, -0.29]] },
  ecu: { popIntensity: 0.4 },
  drivetrain: {   // ZF de seis marchas
    gearRatios: [4.171, 2.340, 1.521, 1.143, 0.867, 0.691], finalDrive: 3.15, wheelRadius: 0.345, mass: 1800, dragArea: 0.70,
    rollResist: 0.014, clutchCapacity: 950, efficiency: 0.90, shiftTime: 0.20, brakeForce: 16500
  },
  combustion: { exhaustOpenDeg: 171, cylSpread: 0.1, variance: 0.14, ragged: 1.39, turbulence: 0.4, jitterDeg: 0.3 },
  intake: { gain: 0.93, hornHz: 1020 },
  mechanical: { blockGain: 0.63 },
  synth: { growl: 0.66 },
  mix: { master: 0.95, mech: 0.41 },
  cabin: { wet: 0.41, t60Ms: 205, lowpassHz: 3900, seed: 59009 }
}, V12);
