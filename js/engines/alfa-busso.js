import { defineEngine } from './schema.js';
import { V6 } from './layouts.js';

/*
 * Alfa Romeo 156 GTA com o ultimo V6 "Busso": 3.2 24v de 60 graus, 250 cv a
 * 6200 e 300 Nm a 4800. A ordem de ignicao 1-4-2-5-3-6 e a mais aceita, sem
 * manual para confirmar. Admissao de tubos longos e cromados, escape com
 * tubos bem casados: a ordem 3 manda, e a ordem 1,5 fica so de tempero.
 *
 * Timbre calibrado por 5 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const alfaBusso = defineEngine({
  id: 'alfa-busso',
  brand: 'Alfa Romeo',
  group: 'De rua',
  car: 'Alfa Romeo 156 GTA',
  spec: 'Busso 3.2 V6 24v',
  role: 'Alfa Romeo, 2002',
  label: 'Alfa 156 GTA V6 Busso',
  description: 'O V6 Busso de 250 cv, o mais cantado de todos. Afinado como um violoncelo no meio do giro e gritando limpo até 7000.',
  cylinders: [
    { fireAngle: 0, runner: 0.566, bank: 0, power: 1.21 },
    { fireAngle: 240, runner: 0.625, bank: 0, power: 1.05 },
    { fireAngle: 480, runner: 0.571, bank: 0, power: 0.99 },
    { fireAngle: 120, runner: 0.622, bank: 1, power: 0.91 },
    { fireAngle: 360, runner: 0.557, bank: 1, power: 0.87 },
    { fireAngle: 600, runner: 0.625, bank: 1, power: 0.97 }
  ],
  engine: {
    idleRpm: 780, limiterRpm: 7100, inertia: 0.19,
    torqueCurve: [[0, 68], [700, 183], [1100, 214], [1700, 241], [2400, 273], [3200, 305], [4000, 330], [4800, 344], [5600, 345], [6200, 340], [7100, 288], [7800, 200]],
    fric0: 9, fric1: 0.0050, fric2: 3.1e-7, pump: 0.0054
  },
  exhaust: { open: 0.63, bankSpread: 0, gasSpeed: 520, mainPipeLength: 1.48, damping: 6850, runnerDamping: 8975, muffler: { chamberLength: 0.15, feedback: -0.4, damping: 1624, amount: 0.2 }, outletDamping: 4108, radiationHp: 89, gain: 2.65, steepen: 1.71, cylinderReflection: 0.546, outletReflection: -0.445, bark: [[160, 1.5, 1.68], [350, 1.3, -0.14], [1222, 1.2, -0.09], [2089, 1.8, 0.56], [3688, 1.9, 0.93]] },
  intake: { plenumHz: 135, plenumQ: 2.8, hornHz: 586, hornQ: 2.1, airboxLp: 2300, gain: 1.1 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.5, twoStepRpm: 4200, threeStepRpm: 5900 },
  drivetrain: {
    gearRatios: [3.50, 2.18, 1.52, 1.16, 0.92, 0.78], finalDrive: 3.73, wheelRadius: 0.315, mass: 1420, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 520, efficiency: 0.92, shiftTime: 0.24, brakeForce: 13500
  },
  mix: { master: 0.84, intake: 0.55, mech: 0.35 },
  combustion: { exhaustOpenDeg: 259, cylSpread: 0.03 },
  mechanical: { blockGain: 0.22 },
  synth: { growl: 1.3 },
  cabin: { wet: 0.38, lowpassHz: 4000, seed: 32156 }
}, V6);
