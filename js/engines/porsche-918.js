import { defineEngine } from './schema.js';

/*
 * Porsche 918 Spyder. V8 4.6 de 90 graus e virabrequim plano, vindo do RS
 * Spyder de Le Mans: 608 cv a 8700, 540 Nm a 6700, corte a 9150. O escape sai
 * por cima do motor, atras da cabeca de quem dirige, um cano para cada
 * bancada. Os dois motores eletricos nao entram na conta: aqui e so o V8.
 *
 * Potencia, torque, virabrequim, corte e relacoes de ficha. A ordem de
 * ignicao e a comum dos V8 planos (1-5-3-7-4-8-2-6), porque a deste motor nao
 * achei; o diferencial e estimado.
 * Timbre de sete passagens em pista. Num V8 plano so a ordem 4 deveria
 * aparecer; na gravacao a 2, a 2,5 e a 3 vem coladas nela, e e esse encontro
 * que da a aspereza de carro de corrida.
 */
export const spyder918 = defineEngine({
  id: 'porsche-918',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche 918 Spyder',
  spec: '4.6 V8 plano',
  role: 'Porsche, 2013',
  label: 'Porsche 918 Spyder (V8)',
  description: 'O V8 de Le Mans do 918, sem a parte elétrica: 608 cv, corte a 9150 e escape saindo por cima do motor. Áspero e rasgado, de carro de corrida.',
  noCat: true,
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.522, bank: 0, power: 0.95 },
    { fireAngle: 540, runner: 0.517, bank: 0, power: 0.88 },
    { fireAngle: 180, runner: 0.482, bank: 0, power: 0.91 },
    { fireAngle: 360, runner: 0.366, bank: 0, power: 0.91 },
    { fireAngle: 90, runner: 0.445, bank: 1, power: 1.13 },
    { fireAngle: 630, runner: 0.466, bank: 1, power: 1.25 },
    { fireAngle: 270, runner: 0.521, bank: 1, power: 0.82 },
    { fireAngle: 450, runner: 0.447, bank: 1, power: 1.28 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 420, catchRpm: 275, limiterRpm: 9150, inertia: 0.12, limiterCutTime: 0.034,
    torqueCurve: [[0, 98], [900, 233], [1500, 323], [2400, 411], [3500, 491], [4500, 543], [5600, 589], [6700, 616], [7500, 617], [8200, 604], [8700, 592], [9150, 548], [10100, 340]],
    fric0: 12, fric1: 0.0060, fric2: 4.0e-7, pump: 0.0058, idleAirBase: 0.048, starterTorque: 240, starterMaxRpm: 390
  },
  combustion: { exhaustOpenDeg: 212, cylSpread: 0.03, variance: 0.103, ragged: 2.33, turbulence: 0.33, jitterDeg: 2.42, motoringLevel: 0.3, overrunLevel: 0.52 },
  exhaust: { banks: 2, width: 0.09, bankSpread: 0.044, gasSpeed: 530, mainPipeLength: 2.6, damping: 5459, runnerDamping: 3248, flowNoise: 0.08, cylinderReflection: 0.577, muffler: { chamberLength: 0.33, feedback: -0.37, damping: 2673, amount: 0.05 }, outletReflection: -0.439, outletDamping: 4989, radiationHp: 65, gain: 1.6, open: 0, steepen: 1.08, bark: [[130, 0.8, 0.2], [330, 0.8, 0.23], [850, 0.8, 0.16], [2200, 0.8, -0.4]] },
  intake: { openDeg: 212, plenumHz: 166, plenumQ: 2.2, hornHz: 740, hornQ: 1.8, airboxLp: 2800, gain: 0.81 },
  mechanical: {
    blockResonances: [[170, 2.4, 1.00], [405, 2.8, 0.60], [860, 3.1, 0.33], [1680, 3.4, 0.16]],
    blockGain: 0.46, rumbleHz: 136, rumbleLevel: 0.14, tickHz: 2850, tickLevel: 0.13, tickDecayMs: 0.28
  },
  backfire: { level: 2.7, decayMs: 2.8, overrunChance: 0.18 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.8, twoStepRpm: 5200, threeStepRpm: 7400 },
  starter: { whineHz: 1680, whineLevel: 0.52, grindHz: 252, grindLevel: 0.48, maxRpm: 400 },
  drivetrain: {   // PDK de sete marchas
    gearRatios: [3.91, 2.29, 1.58, 1.19, 0.97, 0.83, 0.67], finalDrive: 4.30, wheelRadius: 0.364, mass: 1674, dragArea: 0.74,
    rollResist: 0.014, clutchCapacity: 1000, efficiency: 0.91, shiftTime: 0.09, brakeForce: 19000
  },
  mix: { master: 0.92, exhaust: 1.0, intake: 0.52, block: 0.42, mech: 0.30, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 0.93 },
  cabin: {
    wet: 0.37, lengthMs: 290, buildMs: 8, t60Ms: 170, lowpassHz: 4600,
    resonances: [[106, 3.2, 1.00], [214, 2.8, 0.78], [422, 2.3, 0.56], [850, 1.9, 0.36], [1660, 1.5, 0.20]],
    taps: [[0.0, 1.00], [2.3, -0.42], [5.2, 0.30], [8.6, -0.20], [13.4, 0.13]], seed: 71688
  }
});
