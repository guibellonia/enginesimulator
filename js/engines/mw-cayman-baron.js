import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche Cayman S 987, o carro do Baron (Karl Smit), numero 10 da Blacklist
 * do Most Wanted. M97.21: boxer seis 3.4, 295 cv a 6250 e 340 Nm de 4400 a
 * 6000. E o motor do Boxster S com mais curso e admissao de dois estagios.
 * Ordem 1-6-2-4-3-5.
 *
 * Potencia, torque e diferencial de ficha; corte estimado.
 * Timbre de um Cayman S 987 amarelo, arrancando em duas marchas, visto de tras.
 */
export const caymanBaron = defineEngine({
  id: 'mw-cayman-baron',
  brand: 'Porsche',
  group: 'Most Wanted',
  car: 'Porsche Cayman S',
  spec: 'M97 3.4 boxer',
  role: 'Baron, nº 10 da Blacklist',
  label: 'Porsche Cayman S do Baron',
  description: 'O carro do Baron, o décimo da Blacklist. Boxer 3.4 de 295 cv no meio do carro, mais encorpado e mais áspero que o Boxster, com a ponteira latindo a cada troca.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.825, bank: 0, power: 0.87 },
    { fireAngle: 240, runner: 0.893, bank: 0, power: 0.95 },
    { fireAngle: 480, runner: 0.864, bank: 0, power: 0.8 },
    { fireAngle: 360, runner: 0.747, bank: 1, power: 1.25 },
    { fireAngle: 600, runner: 0.792, bank: 1, power: 1.26 },
    { fireAngle: 120, runner: 0.747, bank: 1, power: 0.84 }
  ],
  engine: {
    idleRpm: 760, limiterRpm: 7300, inertia: 0.17,
    torqueCurve: [[0, 81], [700, 194], [1100, 231], [1700, 276], [2400, 316], [3200, 347], [4000, 373], [4400, 382], [5200, 389], [6000, 394], [6250, 391], [6800, 363], [7300, 321], [8000, 199]],
    fric0: 9.5, fric1: 0.0052, fric2: 3.3e-7, pump: 0.0055
  },
  exhaust: { banks: 2, width: 0.08, bankSpread: 0.059, gasSpeed: 520, mainPipeLength: 1.56, damping: 6727, runnerDamping: 7663, flowNoise: 0.08, cylinderReflection: 0.585, muffler: { chamberLength: 0.36, feedback: -0.37, damping: 903, amount: 0.19 }, outletReflection: -0.365, outletDamping: 2585, radiationHp: 57, gain: 1.6, open: 3.86, steepen: 0.65, bark: [[130, 0.8, 0.14], [330, 0.8, 0.55], [850, 0.8, -0.4], [2200, 0.8, 0.37]] },
  combustion: { exhaustOpenDeg: 269, cylSpread: 0.03, variance: 0.063, ragged: 1.19, turbulence: 0.20, jitterDeg: 1.2 },
  intake: { gain: 0.24, hornHz: 620 },
  ecu: { popIntensity: 0.8 },
  drivetrain: {
    gearRatios: [3.31, 1.95, 1.41, 1.13, 0.97, 0.82], finalDrive: 3.875, wheelRadius: 0.327, mass: 1340, dragArea: 0.58,
    rollResist: 0.014, clutchCapacity: 600, efficiency: 0.92, shiftTime: 0.20, brakeForce: 14500
  },
  cabin: { seed: 21725 }
}, BOXER);
