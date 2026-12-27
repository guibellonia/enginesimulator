import { defineEngine } from './schema.js';
import { z350Rachel } from './u2-350z-rachel.js';

/*
 * Infiniti G35 Coupe: o mesmo VQ35DE do 350Z num carro maior e mais calado,
 * 284 cv. Linha mais longa e abafador maior: o raspado continua ali, so que
 * atras de um ronco mais redondo.
 *
 * Timbre calibrado por 4 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const g35 = defineEngine({
  id: 'u2-g35',
  brand: 'Infiniti',
  group: 'Underground 2',
  car: 'Infiniti G35 Coupe',
  spec: 'VQ35DE 3.5 V6',
  role: 'NFS Underground 2',
  label: 'Infiniti G35 Coupe',
  description: 'O motor do 350Z num cupê mais pesado e mais silencioso. Mesma nota limpa de V6, mais cheia e com menos rasgado em cima.',
  cylinders: [
    { fireAngle: 0, runner: 0.481, bank: 0, power: 0.78 },
    { fireAngle: 120, runner: 0.494, bank: 1, power: 1.02 },
    { fireAngle: 240, runner: 0.35, bank: 0, power: 0.94 },
    { fireAngle: 360, runner: 0.403, bank: 1, power: 0.9 },
    { fireAngle: 480, runner: 0.447, bank: 0, power: 1.07 },
    { fireAngle: 600, runner: 0.436, bank: 1, power: 1.28 }
  ],
  engine: {
    idleRpm: 650, limiterRpm: 6600, inertia: 0.24,
    torqueCurve: [[0, 64], [700, 160], [1100, 225], [1700, 290], [2400, 341], [3200, 373], [4000, 397], [4800, 410], [5600, 400], [6200, 379], [6600, 333], [7300, 235]]
  },
  exhaust: {
    open: 0, mainPipeLength: 2.19, damping: 5142, muffler: { chamberLength: 1.06, feedback: -0.4, damping: 774, amount: 0.4 },
    outletDamping: 1944, radiationHp: 35, gain: 1.08, bark: [[121, 0.8, 0.74], [316, 2.1, 0.66], [876, 2, 1.17], [1985, 5.7, 1.19], [5460, 0.8, 0.72]],
    runnerDamping: 9500,
    steepen: 1.6,
    cylinderReflection: 0.488,
    outletReflection: -0.306
  },
  intake: { gain: 0.27, airboxLp: 1500, hornHz: 1010 },
  ecu: { backfireMode: 'off' },
  drivetrain: { mass: 1610, dragArea: 0.63, shiftTime: 0.28 },
  combustion: { exhaustOpenDeg: 197, cylSpread: 0.03 },
  mechanical: { blockGain: 1.2 },
  synth: { growl: 1.47 },
  mix: { master: 0.66, mech: 0.45 },
  cabin: { wet: 0.43, lowpassHz: 3000, t60Ms: 205, seed: 35035 }
}, z350Rachel);
