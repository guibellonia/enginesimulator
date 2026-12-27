import { defineEngine } from './schema.js';

/*
 * BMW M3 E46. S54B32: seis em linha 3.2 aspirado, 343 cv a 7900 e 365 Nm a
 * 4900, corte a 8000. Seis borboletas, bloco de ferro e curso longo: o pistao
 * anda mais rapido que o de um Formula 1 da epoca, e e dai que vem o rasgado
 * metalico no alto. Ordem 1-5-3-6-2-4.
 *
 * Potencia, torque, peso e relacoes de ficha.
 */
export const m3E46 = defineEngine({
  id: 'bmw-m3-e46',
  brand: 'BMW',
  group: 'Esportivos',
  car: 'BMW M3 E46',
  spec: 'S54 3.2 aspirado',
  role: 'BMW, 2000',
  label: 'BMW M3 E46 (S54)',
  description: 'O último seis em linha aspirado da M: 343 cv, seis borboletas e corte a 8000. Liso embaixo, e de 5000 para cima vira um rasgado metálico que só ele tem.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.506, bank: 0, power: 0.86 },
    { fireAngle: 480, runner: 0.619, bank: 0, power: 1.04 },
    { fireAngle: 240, runner: 0.58, bank: 0, power: 0.98 },
    { fireAngle: 600, runner: 0.618, bank: 0, power: 0.95 },
    { fireAngle: 120, runner: 0.559, bank: 0, power: 1.06 },
    { fireAngle: 360, runner: 0.589, bank: 0, power: 0.82 }
  ],
  engine: {
    idleRpm: 870, stallRpm: 360, catchRpm: 270, limiterRpm: 8000, inertia: 0.19, limiterCutTime: 0.042,
    torqueCurve: [[0, 75], [700, 179], [1100, 228], [1700, 275], [2400, 321], [3200, 358], [4000, 389], [4900, 412], [5800, 413], [6600, 408], [7400, 395], [7900, 382], [8000, 378], [8800, 234]],
    fric0: 9.5, fric1: 0.0052, fric2: 3.3e-7, pump: 0.0056, idleAirBase: 0.044, starterTorque: 150, starterMaxRpm: 350
  },
  combustion: { exhaustOpenDeg: 170, cylSpread: 0.03, variance: 0.07, ragged: 1.2, turbulence: 0.34, jitterDeg: 1.19, motoringLevel: 0.3, overrunLevel: 0.54 },
  exhaust: { gasSpeed: 525, mainPipeLength: 2.99, damping: 7355, runnerDamping: 3661, flowNoise: 0.08, cylinderReflection: 0.655, muffler: { chamberLength: 0.23, feedback: -0.37, damping: 2461, amount: 0.16 }, outletReflection: -0.654, outletDamping: 7328, radiationHp: 83, gain: 1.2, open: 0.1, steepen: 1.37, bark: [[130, 0.8, 0.44], [330, 0.8, -0.39], [850, 0.8, -0.38], [2200, 0.8, -0.4]] },
  intake: { openDeg: 205, plenumHz: 150, plenumQ: 2.2, hornHz: 700, hornQ: 1.8, airboxLp: 2700, gain: 0.72 },
  mechanical: {
    blockResonances: [[172, 2.4, 1.00], [405, 2.8, 0.58], [845, 3.1, 0.34], [1660, 3.4, 0.17]],
    blockGain: 0.48, rumbleHz: 134, rumbleLevel: 0.16, tickHz: 2250, tickLevel: 0.077, tickDecayMs: 0.30
  },
  backfire: { level: 2.3, decayMs: 3.0, overrunChance: 0.12 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 4600, threeStepRpm: 6600 },
  starter: { whineHz: 1620, whineLevel: 0.50, grindHz: 248, grindLevel: 0.52, maxRpm: 400 },
  drivetrain: {
    gearRatios: [4.23, 2.53, 1.67, 1.23, 1.00, 0.83], finalDrive: 3.62, wheelRadius: 0.325, mass: 1495, dragArea: 0.66,
    rollResist: 0.014, clutchCapacity: 620, efficiency: 0.92, shiftTime: 0.20, brakeForce: 14500
  },
  mix: { master: 0.95, exhaust: 1.0, intake: 0.55, block: 0.45, mech: 0.38, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 1.3, idle: 1.4 },
  cabin: {
    wet: 0.38, lengthMs: 290, buildMs: 8, t60Ms: 170, lowpassHz: 4200,
    resonances: [[102, 3.2, 1.00], [205, 2.8, 0.76], [400, 2.3, 0.52], [810, 1.9, 0.34], [1560, 1.5, 0.18]],
    taps: [[0.0, 1.00], [2.4, -0.42], [5.4, 0.30], [9.0, -0.20], [14.0, 0.13]], seed: 47099
  }
});
