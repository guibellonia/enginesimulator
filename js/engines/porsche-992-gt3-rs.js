import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche 911 GT3 RS (992) com escape de titanio da JCR, sem catalisador. Mesmo
 * motor de porsche-gt3-rs.js; o que muda e do coletor para tras.
 *
 * Timbre de um video so, e so com a traseira virada para a camera:
 *   - a ordem 6 fica 2 dB abaixo da 3 (no carro de fabrica, 5), e a 9, a 12 e a
 *     15 descem em escada ate 21 dB. Entre elas quase nao ha nada: 30 a 35 dB.
 *   - na lenta o cano tem uma ressonancia fina em 155 Hz. A ordem que passa por
 *     ali, a 9 a 1035 rpm ou a 12 a 790, sai uns 12 dB acima das vizinhas.
 */
export const gt3Rs992 = defineEngine({
  id: 'porsche-992-gt3-rs',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche 992 GT3 RS',
  spec: '4.0 boxer, escape JCR',
  role: 'Escape de titânio, sem catalisador',
  label: 'Porsche 992 GT3 RS (escape JCR)',
  description: 'O 4.0 aspirado de 9000 rpm com escape de titânio JCR e sem catalisador. Ronca cheio na lenta e, no alto, canta limpo: uma nota só e a oitava dela quase com a mesma força.',
  openAir: true,
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.902, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.942, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.941, bank: 0, power: 0.94 },
    { fireAngle: 360, runner: 0.907, bank: 1, power: 1.02 },
    { fireAngle: 600, runner: 0.89, bank: 1, power: 1.06 },
    { fireAngle: 120, runner: 0.901, bank: 1, power: 1.06 }
  ],
  engine: {
    idleRpm: 800, limiterRpm: 9000, inertia: 0.13, limiterCutTime: 0.036,
    torqueCurve: [[0, 93], [800, 221], [1500, 296], [2400, 364], [3500, 426], [4500, 469], [5500, 509], [6300, 531], [7200, 535], [8000, 531], [8500, 526], [9000, 499], [9900, 309]],
    fric0: 11, fric1: 0.0056, fric2: 3.7e-7, pump: 0.0058, idleAirBase: 0.046, starterTorque: 200
  },
  exhaust: { banks: 2, width: 0.04, bankSpread: 0.01, gasSpeed: 520, mainPipeLength: 1.52, damping: 3028, runnerDamping: 9103, flowNoise: 0.08, cylinderReflection: 0.485, muffler: { chamberLength: 0.47, feedback: -0.37, damping: 3857, amount: 0.12 }, outletReflection: -0.358, outletDamping: 3886, radiationHp: 69, gain: 1.42, open: 0.59, octave: 0.29, steepen: 1.23, bark: [[130, 0.8, 0.42], [330, 0.8, 0.2], [850, 0.8, 1.09], [2200, 0.8, 0.87], [580, 0.9, 0.01], [155, 8.5, 2.40]] },
  combustion: { exhaustOpenDeg: 285, cylSpread: 0.03, variance: 0.022, ragged: 1, turbulence: 0.15, jitterDeg: 0.18 },
  intake: { openDeg: 215, plenumHz: 168, hornHz: 740, airboxLp: 3000, gain: 0.53 },
  mechanical: { tickLevel: 0.088 },
  backfire: { level: 2.5, decayMs: 2.8, overrunChance: 0.16 },
  ecu: { popIntensity: 0.7, twoStepRpm: 5000, threeStepRpm: 7200 },
  drivetrain: {   // PDK de sete marchas
    gearRatios: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finalDrive: 5.00, wheelRadius: 0.367, mass: 1450, dragArea: 0.90,
    rollResist: 0.014, clutchCapacity: 820, efficiency: 0.92, shiftTime: 0.09, brakeForce: 18500
  },
  synth: { growl: 0.78 },
  mix: { master: 0.92, intake: 0.58, mech: 0.34 },
  cabin: { wet: 0.30, lowpassHz: 4600, seed: 99240 }
}, BOXER);
