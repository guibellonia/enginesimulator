import { defineEngine } from './schema.js';

/*
 * BMW M5 E60. S85B50: V10 5.0 de 90 graus, 507 cv a 7750 e 520 Nm a 6100,
 * corte a 8250. Ordem 1-6-5-10-2-7-3-8-4-9.
 *
 * Cada par de bielas divide o mesmo moente num V de 90 graus, entao as
 * queimas NAO caem de 72 em 72 como no Gallardo: alternam 90 e 54. Cada
 * bancada e um cinco cilindros certinho, mas as duas nunca se encaixam, e a
 * ordem 2,5 fica viva debaixo da 5. E a rouquidao que so este V10 tem.
 *
 * Potencia, torque, corte e intervalo de queima de ficha.
 */
export const m5E60 = defineEngine({
  id: 'bmw-m5-e60',
  brand: 'BMW',
  group: 'Esportivos',
  car: 'BMW M5 E60',
  spec: 'S85 5.0 V10',
  role: 'BMW, 2005',
  label: 'BMW M5 E60 (V10 S85)',
  description: 'Um V10 de 507 cv num sedã de família. As queimas alternam 90 e 54 graus, então ele canta rouco e desencontrado, e lá em cima grita até 8250.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.489, bank: 0 },
    { fireAngle: 288, runner: 0.489, bank: 0 },
    { fireAngle: 432, runner: 0.489, bank: 0 },
    { fireAngle: 576, runner: 0.489, bank: 0 },
    { fireAngle: 144, runner: 0.489, bank: 0 },
    { fireAngle: 90, runner: 0.498, bank: 1 },
    { fireAngle: 378, runner: 0.498, bank: 1 },
    { fireAngle: 522, runner: 0.498, bank: 1 },
    { fireAngle: 666, runner: 0.498, bank: 1 },
    { fireAngle: 234, runner: 0.498, bank: 1 }
  ],
  engine: {
    idleRpm: 850, stallRpm: 400, catchRpm: 275, limiterRpm: 8250, inertia: 0.22, limiterCutTime: 0.04,
    torqueCurve: [[0, 105], [800, 249], [1500, 347], [2400, 431], [3500, 498], [4500, 549], [5400, 578], [6100, 593], [6900, 583], [7750, 554], [8250, 513], [9100, 318]],
    fric0: 13, fric1: 0.0063, fric2: 4.3e-7, pump: 0.0060, idleAirBase: 0.048, starterTorque: 270, starterMaxRpm: 390
  },
  combustion: { exhaustOpenDeg: 284, cylSpread: 0.11, variance: 0.102, ragged: 2.02, turbulence: 0.45, jitterDeg: 0.56, motoringLevel: 0.3, overrunLevel: 0.5 },
  exhaust: { banks: 2, width: 0.25, bankSpread: 0.108, gasSpeed: 530, mainPipeLength: 2.57, damping: 5054, runnerDamping: 4938, flowNoise: 0.08, cylinderReflection: 0.504, muffler: { chamberLength: 0.3, feedback: -0.37, damping: 1249, amount: 0.26 }, outletReflection: -0.638, outletDamping: 3401, radiationHp: 101, gain: 1.6, open: 0.86, steepen: 1.13, bark: [[130, 0.8, 0.17], [330, 0.8, -0.11], [850, 0.8, -0.31], [2200, 0.8, 0.04]] },
  intake: { openDeg: 200, plenumHz: 156, plenumQ: 2.2, hornHz: 690, hornQ: 1.7, airboxLp: 2300, gain: 0.52 },
  mechanical: {
    blockResonances: [[160, 2.4, 1.00], [388, 2.8, 0.60], [820, 3.1, 0.33], [1610, 3.4, 0.15]],
    blockGain: 0.50, rumbleHz: 130, rumbleLevel: 0.15, tickHz: 2700, tickLevel: 0.11, tickDecayMs: 0.30
  },
  backfire: { level: 2.4, decayMs: 3.0, overrunChance: 0.12 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 4800, threeStepRpm: 6800 },
  starter: { whineHz: 1640, whineLevel: 0.54, grindHz: 245, grindLevel: 0.50, maxRpm: 400 },
  drivetrain: {   // SMG de sete marchas
    gearRatios: [3.99, 2.65, 1.81, 1.39, 1.16, 1.00, 0.83], finalDrive: 3.62, wheelRadius: 0.340, mass: 1830, dragArea: 0.70,
    rollResist: 0.014, clutchCapacity: 860, efficiency: 0.90, shiftTime: 0.12, brakeForce: 17500
  },
  mix: { master: 1.0, exhaust: 1.0, intake: 0.52, block: 0.45, mech: 0.30, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 1.01 },
  cabin: {
    wet: 0.38, lengthMs: 300, buildMs: 8, t60Ms: 180, lowpassHz: 4300,
    resonances: [[102, 3.2, 1.00], [208, 2.8, 0.78], [410, 2.3, 0.56], [830, 1.9, 0.36], [1620, 1.5, 0.19]],
    taps: [[0.0, 1.00], [2.3, -0.42], [5.2, 0.30], [8.7, -0.20], [13.5, 0.13]], seed: 60085
  }
});
