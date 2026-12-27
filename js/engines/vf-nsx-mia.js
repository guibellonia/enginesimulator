import { defineEngine } from './schema.js';
import { V6 } from './layouts.js';

/*
 * Acura NSX (NA2, 2003) da Mia, na abertura de Velozes 5. C32B: V6 3.2 de
 * 90 graus com moentes defasados, queima a cada 120 graus, 294 cv a 7100 e
 * 304 Nm a 5500. VTEC a 5800. A ordem de ignicao 1-4-2-5-3-6 e a mais
 * citada; ha fonte que discorda.
 *
 * Motor no meio do carro: a admissao fica atras da orelha e canta junto.
 *
 * Timbre calibrado por 2 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const nsxMia = defineEngine({
  id: 'vf-nsx-mia',
  brand: 'Honda',
  group: 'Velozes e Furiosos',
  car: 'Honda NSX',
  spec: 'C32B 3.2 V6 VTEC',
  role: 'Mia, Velozes e Furiosos 5',
  label: 'NSX da Mia',
  description: 'V6 aspirado que gira a 8000 rpm, montado atrás do banco. A admissão canta tão alto quanto o escape, e a 5800 o VTEC abre a garganta.',
  cylinders: [
    { fireAngle: 0, runner: 0.637, bank: 0, power: 1.12 },
    { fireAngle: 240, runner: 0.678, bank: 0, power: 0.9 },
    { fireAngle: 480, runner: 0.662, bank: 0, power: 0.98 },
    { fireAngle: 120, runner: 0.58, bank: 1, power: 1.02 },
    { fireAngle: 360, runner: 0.574, bank: 1, power: 0.96 },
    { fireAngle: 600, runner: 0.655, bank: 1, power: 1.02 }
  ],
  engine: {
    idleRpm: 800, limiterRpm: 8000, inertia: 0.17, limiterCutTime: 0.045,
    cam2: { rpm: 5800, exhaust: 1.20, intake: 1.9, open: 1.1, longer: 1.08 },
    torqueCurve: [[0, 70], [700, 190], [1100, 221], [1700, 245], [2400, 272], [3200, 300], [4000, 323], [4800, 341], [5500, 351], [6400, 354], [7100, 352], [8000, 302], [8800, 220]],
    fric0: 8, fric1: 0.0046, fric2: 3.0e-7, pump: 0.0054
  },
  exhaust: { open: 0.96, bankSpread: 0.065, mainPipeLength: 0.87, damping: 2690, runnerDamping: 5407, muffler: { chamberLength: 0.13, feedback: -0.4, damping: 1136, amount: 0.22 }, outletDamping: 3706, radiationHp: 72, gain: 1.31, steepen: 1.39, cylinderReflection: 0.611, outletReflection: -0.356, bark: [[138, 2.3, 1.5], [252, 0.8, 0.82], [921, 1.4, -0.67], [1739, 2, 0.64], [4639, 2.7, 0.16]] },
  intake: { plenumHz: 145, hornHz: 918, hornQ: 1.9, airboxLp: 2500, gain: 0.52 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.5, twoStepRpm: 4600, threeStepRpm: 6600 },
  drivetrain: {
    gearRatios: [3.066, 1.956, 1.428, 1.125, 0.914, 0.717], finalDrive: 4.062, wheelRadius: 0.320, mass: 1430, dragArea: 0.57,
    rollResist: 0.013, clutchCapacity: 520, efficiency: 0.92, shiftTime: 0.20, brakeForce: 14000
  },
  mix: { master: 0.49, intake: 0.58, mech: 0.60 },
  combustion: { exhaustOpenDeg: 285, cylSpread: 0.03 },
  mechanical: { blockGain: 0.45 },
  synth: { growl: 1.49, leveling: 0.62, idle: 1.4 },
  cabin: { wet: 0.37, t60Ms: 165, lowpassHz: 4200, seed: 32003 }
}, V6);
