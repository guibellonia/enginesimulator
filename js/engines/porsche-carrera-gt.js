import { defineEngine } from './schema.js';

/*
 * Porsche Carrera GT. V10 5.7 de 68 graus, nascido para Le Mans e nunca
 * corrido: 612 cv a 8000, 590 Nm a 5750, corte a 8400, com uma embreagem de
 * ceramica pequena e quase nenhum volante. Ordem assumida 1-6-5-10-2-7-3-8-4-9,
 * a comum dos V10. Com 68 graus e bielas aos pares, as queimas alternam 68 e
 * 76 graus: quase certinhas, ao contrario do V10 da BMW, que alterna 90 e 54.
 * Por isso aqui a ordem 5 canta sozinha.
 *
 * Potencia, torque, corte, peso e relacoes de ficha; o diferencial bate com a
 * maxima de 330 km/h.
 * Timbre de uma camera ao lado da ponteira, tres marchas seguidas, e de duas
 * passagens vistas de fora.
 */
export const carreraGt = defineEngine({
  id: 'porsche-carrera-gt',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche Carrera GT',
  spec: '5.7 V10',
  role: 'Porsche 980, 2003',
  label: 'Porsche Carrera GT (V10)',
  description: 'Um V10 de Le Mans com placa. 612 cv, giro que sobe e cai num estalo, e o canto mais limpo e agudo que a Porsche já pôs na rua.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.379, bank: 0 },
    { fireAngle: 288, runner: 0.379, bank: 0 },
    { fireAngle: 432, runner: 0.379, bank: 0 },
    { fireAngle: 576, runner: 0.379, bank: 0 },
    { fireAngle: 144, runner: 0.379, bank: 0 },
    { fireAngle: 68, runner: 0.407, bank: 1 },
    { fireAngle: 356, runner: 0.407, bank: 1 },
    { fireAngle: 500, runner: 0.407, bank: 1 },
    { fireAngle: 644, runner: 0.407, bank: 1 },
    { fireAngle: 212, runner: 0.407, bank: 1 }
  ],
  engine: {
    idleRpm: 900, stallRpm: 400, catchRpm: 275, limiterRpm: 8400, inertia: 0.13, limiterCutTime: 0.036,
    torqueCurve: [[0, 113], [850, 269], [1500, 365], [2400, 463], [3500, 545], [4500, 610], [5750, 658], [6500, 660], [7300, 651], [8000, 635], [8400, 595], [9200, 369]],
    fric0: 13, fric1: 0.0063, fric2: 4.3e-7, pump: 0.0060, idleAirBase: 0.048, starterTorque: 270, starterMaxRpm: 390
  },
  combustion: { exhaustOpenDeg: 195, cylSpread: 0.12, variance: 0.066, ragged: 1.2, turbulence: 0.34, jitterDeg: 1.1, motoringLevel: 0.3, overrunLevel: 0.52 },
  exhaust: { banks: 2, width: 0.03, bankSpread: 0.014, gasSpeed: 530, mainPipeLength: 2.42, damping: 3599, runnerDamping: 4930, flowNoise: 0.08, cylinderReflection: 0.519, muffler: { chamberLength: 0.4, feedback: -0.37, damping: 2864, amount: 0.24 }, outletReflection: -0.616, outletDamping: 7500, radiationHp: 75, gain: 1.75, open: 0, steepen: 0.86, bark: [[130, 0.8, -0.2], [330, 0.8, 0.61], [850, 0.8, 0.31], [2200, 0.8, 0.14]] },
  intake: { openDeg: 212, plenumHz: 162, plenumQ: 2.2, hornHz: 720, hornQ: 1.8, airboxLp: 2700, gain: 0.68 },
  mechanical: {
    blockResonances: [[165, 2.4, 1.00], [395, 2.8, 0.60], [835, 3.1, 0.33], [1640, 3.4, 0.16]],
    blockGain: 0.46, rumbleHz: 132, rumbleLevel: 0.14, tickHz: 2300, tickLevel: 0.066, tickDecayMs: 0.28
  },
  backfire: { level: 2.4, decayMs: 2.8, overrunChance: 0.13 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 4900, threeStepRpm: 6900 },
  starter: { whineHz: 1660, whineLevel: 0.54, grindHz: 248, grindLevel: 0.48, maxRpm: 400 },
  drivetrain: {
    gearRatios: [3.20, 1.87, 1.36, 1.07, 0.90, 0.75], finalDrive: 4.44, wheelRadius: 0.355, mass: 1380, dragArea: 0.76,
    rollResist: 0.013, clutchCapacity: 950, efficiency: 0.92, shiftTime: 0.16, brakeForce: 17500
  },
  mix: { master: 0.95, exhaust: 1.0, intake: 0.52, block: 0.42, mech: 0.30, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 0.91 },
  cabin: {
    wet: 0.37, lengthMs: 290, buildMs: 8, t60Ms: 170, lowpassHz: 4600,
    resonances: [[104, 3.2, 1.00], [212, 2.8, 0.78], [418, 2.3, 0.56], [845, 1.9, 0.37], [1650, 1.5, 0.20]],
    taps: [[0.0, 1.00], [2.3, -0.42], [5.1, 0.30], [8.5, -0.20], [13.2, 0.13]], seed: 61170
  }
});
