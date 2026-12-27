import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche 911 GT3 RS, geracao 992. Boxer seis 4.0 aspirado com uma borboleta
 * por cilindro, balancim fixo e carter seco: 525 cv a 8500, 465 Nm a 6300 e
 * corte a 9000. Ordem 1-6-2-4-3-5. Duas ponteiras juntas no meio da traseira,
 * entao os dois ouvidos escutam quase a mesma coisa.
 *
 * Potencia, torque e primeira marcha de ficha. As outras relacoes sao as do
 * 991 GT3, e o diferencial saiu da conta: 296 km/h em setima a 9000.
 * Timbre de sete puxadas: cinco de um 992 em Monza e duas de um 991 em tunel.
 */
export const gt3Rs = defineEngine({
  id: 'porsche-gt3-rs',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche 911 GT3 RS',
  spec: '4.0 boxer aspirado',
  role: 'Porsche 992, 2022',
  label: 'Porsche 911 GT3 RS (992)',
  description: 'Seis cilindros, 4.0, sem turbo, 525 cv e corte a 9000. Começa num latido grosso e, de 6000 para cima, vira um grito de corrida afinado numa nota só.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.67, bank: 0, power: 0.97 },
    { fireAngle: 240, runner: 0.675, bank: 0, power: 0.93 },
    { fireAngle: 480, runner: 0.674, bank: 0, power: 0.9 },
    { fireAngle: 360, runner: 0.625, bank: 1, power: 0.93 },
    { fireAngle: 600, runner: 0.625, bank: 1, power: 0.99 },
    { fireAngle: 120, runner: 0.605, bank: 1, power: 1.02 }
  ],
  engine: {
    idleRpm: 860, limiterRpm: 9000, inertia: 0.13, limiterCutTime: 0.036,
    torqueCurve: [[0, 93], [800, 221], [1500, 296], [2400, 364], [3500, 426], [4500, 469], [5500, 509], [6300, 531], [7200, 535], [8000, 531], [8500, 526], [9000, 499], [9900, 309]],
    fric0: 11, fric1: 0.0056, fric2: 3.7e-7, pump: 0.0058, idleAirBase: 0.046, starterTorque: 200
  },
  exhaust: { banks: 2, width: 0.03, bankSpread: 0.022, gasSpeed: 520, mainPipeLength: 2.47, damping: 2823, runnerDamping: 5775, flowNoise: 0.08, cylinderReflection: 0.608, muffler: { chamberLength: 0.48, feedback: -0.37, damping: 2553, amount: 0.06 }, outletReflection: -0.425, outletDamping: 4568, radiationHp: 99, gain: 1.6, open: 0.49, steepen: 1.12, bark: [[130, 0.8, 0.69], [330, 0.8, 0.34], [850, 0.8, 0.11], [2200, 0.8, -0.34]] },
  combustion: { exhaustOpenDeg: 207, cylSpread: 0.03, variance: 0.091, ragged: 3.2, turbulence: 0.52, jitterDeg: 1.49 },
  intake: { openDeg: 215, plenumHz: 168, hornHz: 740, airboxLp: 3000, gain: 0.63 },
  mechanical: { tickLevel: 0.16 },
  backfire: { level: 2.5, decayMs: 2.8, overrunChance: 0.16 },
  ecu: { popIntensity: 0.7, twoStepRpm: 5000, threeStepRpm: 7200 },
  drivetrain: {   // PDK de sete marchas
    gearRatios: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], finalDrive: 5.00, wheelRadius: 0.367, mass: 1450, dragArea: 0.90,
    rollResist: 0.014, clutchCapacity: 820, efficiency: 0.92, shiftTime: 0.09, brakeForce: 18500
  },
  synth: { growl: 0.72 },
  mix: { master: 0.92, intake: 0.58, mech: 0.34 },
  cabin: { wet: 0.30, lowpassHz: 4600, seed: 99240 }
}, BOXER);
