import { defineEngine } from './schema.js';
import { V6 } from './layouts.js';

/*
 * Nissan 350Z da Rachel, NFS Underground 2, com o som do carro de verdade:
 * um 350Z Nismo de escape customizado gravado dentro de um tunel. VQ35DE,
 * V6 3.5 de 60 graus, ordem 1-2-3-4-5-6, 291 cv a 6200 rpm e 371 Nm a 4800.
 *
 * O que a gravacao mostra: mandam a ordem de ignicao e os multiplos dela (3,
 * 6, 9, 12...), fortes ate a 24a. A ordem 1,5, que a teoria faria esperar de
 * bancadas desiguais, fica mais de 10 dB abaixo. O rasgado do VQ e isso: uma
 * nota so, com harmonicos que nao acabam.
 *
 * Timbre calibrado por 4 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const z350Rachel = defineEngine({
  id: 'u2-350z-rachel',
  brand: 'Nissan',
  group: 'Underground 2',
  car: 'Nissan 350Z',
  spec: 'VQ35DE 3.5 V6',
  role: 'Rachel, NFS Underground 2',
  label: '350Z da Rachel',
  description: 'O V6 VQ35DE de escape aberto, afinado pela gravação de um 350Z Nismo num túnel. Uma nota só, com harmônicos rasgando até o corte.',
  cylinders: [
    { fireAngle: 0, runner: 0.415, bank: 0, power: 0.78 },
    { fireAngle: 120, runner: 0.412, bank: 1, power: 1.2 },
    { fireAngle: 240, runner: 0.415, bank: 0, power: 1.01 },
    { fireAngle: 360, runner: 0.39, bank: 1, power: 0.93 },
    { fireAngle: 480, runner: 0.382, bank: 0, power: 0.84 },
    { fireAngle: 600, runner: 0.433, bank: 1, power: 1.23 }
  ],
  engine: {
    idleRpm: 680, limiterRpm: 6700, inertia: 0.22,
    torqueCurve: [[0, 64], [700, 160], [1100, 225], [1700, 290], [2400, 341], [3200, 375], [4000, 401], [4800, 415], [5600, 406], [6200, 387], [6700, 336], [7400, 240]],
    fric0: 9, fric1: 0.0050, fric2: 3.2e-7, pump: 0.0054
  },
  exhaust: {
    open: 1.59, banks: 1, mainPipeLength: 1.53, damping: 4132, muffler: { chamberLength: 0.45, feedback: -0.4, damping: 765, amount: 0.27 },
    outletDamping: 2918, radiationHp: 35, gain: 1.01, bark: [[164, 1.5, 2.36], [674, 3.2, 0.24], [2141, 1.2, 0.82], [2283, 5.1, 0.22]],
    runnerDamping: 3451,
    steepen: 1.27,
    cylinderReflection: 0.473,
    outletReflection: -0.515
  },
  intake: { plenumHz: 112, hornHz: 786, gain: 0.26 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.5, twoStepRpm: 4000, threeStepRpm: 5600 },
  drivetrain: {   // manual CD de seis marchas
    gearRatios: [3.794, 2.324, 1.624, 1.271, 1.000, 0.794], finalDrive: 3.538, wheelRadius: 0.327, mass: 1530, dragArea: 0.60,
    rollResist: 0.014, clutchCapacity: 620, efficiency: 0.91, shiftTime: 0.24, brakeForce: 14000
  },
  combustion: { exhaustOpenDeg: 259, cylSpread: 0.03 },
  mechanical: { blockGain: 0.5 },
  synth: { growl: 0.98 },
  mix: { master: 0.86, mech: 0.35 },
  cabin: { seed: 35003 }
}, V6);
