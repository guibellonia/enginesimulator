import { defineEngine } from './schema.js';
import { V6 } from './layouts.js';

/*
 * Vectra B 2.5 V6 24v (X25XE). V6 estreito, de 54 graus, feito para caber de
 * atravessado, ordem 1-2-3-4-5-6. 170 cv a 5800 e 230 Nm a 3200. As duas
 * bancadas se juntam antes do catalisador, com diferenca pequena.
 *
 * Timbre calibrado por 9 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const vectraV6 = defineEngine({
  id: 'gm-vectra-v6',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Vectra B 2.5 V6',
  spec: 'X25XE 2.5 V6 24v',
  role: 'Opel, 1998',
  label: 'Vectra 1998 2.5 V6',
  description: 'O V6 estreito da Opel, de 54 graus, com 170 cv. Discreto embaixo, com um ronco aveludado que abre acima de 4000.',
  cylinders: [
    { fireAngle: 0, runner: 0.471, bank: 0, power: 0.71 },
    { fireAngle: 120, runner: 0.4, bank: 1, power: 1.04 },
    { fireAngle: 240, runner: 0.289, bank: 0, power: 1.27 },
    { fireAngle: 360, runner: 0.594, bank: 1, power: 0.85 },
    { fireAngle: 480, runner: 0.701, bank: 0, power: 0.98 },
    { fireAngle: 600, runner: 0.548, bank: 1, power: 1.15 }
  ],
  engine: {
    idleRpm: 720, limiterRpm: 6800, inertia: 0.20,
    torqueCurve: [[0, 59], [700, 158], [1100, 185], [1700, 212], [2400, 241], [3200, 259], [4000, 262], [4800, 261], [5800, 256], [6400, 236], [6800, 214], [7500, 150]],
    fric0: 8, fric1: 0.0047, fric2: 3.0e-7, pump: 0.0054
  },
  exhaust: { banks: 1, open: 0, mainPipeLength: 2.56, damping: 5669, muffler: { chamberLength: 0.34, feedback: -0.4, damping: 2616, amount: 0.34 }, outletDamping: 1837, radiationHp: 37, gain: 1.02, runnerDamping: 9500, steepen: 1.8, cylinderReflection: 0.49, outletReflection: -0.331, bark: [[233, 3.6, 1.53], [425, 0.7, -0.72], [1214, 0.8, -0.72], [2730, 0.9, 1.87], [4621, 2.8, -0.72]] },
  drivetrain: {
    gearRatios: [3.55, 2.16, 1.48, 1.13, 0.89], finalDrive: 3.74, wheelRadius: 0.310, mass: 1400, dragArea: 0.60,
    rollResist: 0.014, clutchCapacity: 420, efficiency: 0.92, shiftTime: 0.32, brakeForce: 12000
  },
  combustion: { exhaustOpenDeg: 178, cylSpread: 0.03 },
  intake: { gain: 0.15, hornHz: 1400 },
  mechanical: { blockGain: 0.66 },
  synth: { growl: 1.33 },
  mix: { master: 1.05, mech: 0.28 },
  cabin: { wet: 0.42, lowpassHz: 3200, seed: 25054 }
}, V6);
