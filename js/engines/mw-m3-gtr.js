import { defineEngine } from './schema.js';

/*
 * BMW M3 GTR (E46) - P60B40, V8 de 4,0 L de corrida. 444 cv a 7500 rpm e
 * 480 Nm a 5500, ordem 1-8-3-6-4-5-2-7 e virabrequim PLANO.
 *
 * O virabrequim plano muda tudo: cada bancada queima a cada 180 graus
 * certinhos, como dois motores de quatro cilindros gritando juntos. Nada
 * do ronco de V8 americano. Por cima, o cambio sequencial de dentes retos
 * uiva preso ao giro e muda de altura a cada marcha.
 * Relacoes de marcha e numero de dentes sao estimativas.
 */
export const m3Gtr = defineEngine({
  id: 'mw-m3-gtr',
  brand: 'BMW',
  group: 'Most Wanted',
  car: 'BMW M3 GTR',
  spec: 'P60B40 4.0 V8',
  role: 'NFS Most Wanted',
  noCat: true,
  openAir: true,
  label: 'M3 GTR 4.0 V8 de corrida',
  description: 'V8 4.0 de virabrequim plano, 444 cv a 7500 rpm, ordem 1-8-3-6-4-5-2-7. Grita em vez de roncar, com o uivo do câmbio sequencial de dentes retos por cima.',
  cylinders: [
    { fireAngle: 0, runner: 0.60, bank: 0 }, { fireAngle: 540, runner: 0.61, bank: 0 },
    { fireAngle: 180, runner: 0.60, bank: 0 }, { fireAngle: 360, runner: 0.61, bank: 0 },
    { fireAngle: 450, runner: 0.60, bank: 1 }, { fireAngle: 270, runner: 0.61, bank: 1 },
    { fireAngle: 630, runner: 0.60, bank: 1 }, { fireAngle: 90, runner: 0.61, bank: 1 }
  ],
  engine: {
    idleRpm: 1150, stallRpm: 480, catchRpm: 280, limiterRpm: 8200, inertia: 0.17,
    limiterCutTime: 0.035, idleHunt: 0.09,
    torqueCurve: [[0, 80], [800, 190], [1500, 270], [2500, 350], [3500, 405], [4500, 455], [5500, 482], [6500, 470], [7500, 432], [8300, 370], [9000, 260]],
    fric0: 11, fric1: 0.0056, fric2: 4.0e-7, pump: 0.0058, idleAirBase: 0.060, idleKp: 0.6,
    starterTorque: 230, starterMaxRpm: 400
  },
  gearWhine: { enabled: true, kind: 'gear', teeth: [13, 16, 19, 22, 24, 26], harmonics: [1, 0.6, 0.4, 0.2, 0.1], caseHz: 1500, level: 0.06 },
  combustion: { exhaustOpenDeg: 235, turbulence: 0.34, variance: 0.05, jitterDeg: 0.7, motoringLevel: 0.34, lopeVariance: 0.35, lopeMisfire: 0.05 },
  exhaust: {
    banks: 2, bankSpread: 0.05, gasSpeed: 530, mainPipeLength: 1.55, damping: 4600, runnerDamping: 6000,
    flowNoise: 0.08, cylinderReflection: 0.76,
    muffler: { chamberLength: 0.30, feedback: -0.34, damping: 2600, amount: 0.16 },
    outletReflection: -0.55, outletDamping: 3200, radiationHp: 95, gain: 1.19
  },
  intake: { openDeg: 190, plenumHz: 170, plenumQ: 2.2, hornHz: 720, hornQ: 1.6, airboxLp: 1800, gain: 0.45 },
  mechanical: {
    blockResonances: [[180, 2.4, 1.00], [430, 2.8, 0.60], [900, 3.1, 0.34], [1750, 3.4, 0.16]],
    blockGain: 0.55, rumbleHz: 140, rumbleLevel: 0.16, tickHz: 2700, tickLevel: 0.12, tickDecayMs: 0.30
  },
  backfire: { level: 2.6, decayMs: 2.8, overrunChance: 0.16 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.8, twoStepRpm: 5000, threeStepRpm: 6800 },
  starter: { whineHz: 1750, whineLevel: 0.55, grindHz: 260, grindLevel: 0.50, maxRpm: 400 },
  drivetrain: {
    gearRatios: [2.90, 2.12, 1.67, 1.37, 1.16, 1.00], finalDrive: 3.45, wheelRadius: 0.325, mass: 1200,
    dragArea: 0.80, rollResist: 0.015, clutchCapacity: 780, efficiency: 0.93, shiftTime: 0.09, brakeForce: 19000
  },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.55, block: 0.45, mech: 0.30, turbo: 0, knock: 0, whine: 0.75 },
  cabin: {
    wet: 0.36, lengthMs: 260, buildMs: 6, t60Ms: 150, lowpassHz: 4950,
    resonances: [[120, 3.0, 1.00], [240, 2.6, 0.78], [470, 2.1, 0.56], [960, 1.8, 0.38], [1900, 1.5, 0.20]],
    taps: [[0.0, 1.00], [1.9, -0.40], [4.4, 0.29], [7.6, -0.19], [12.0, 0.12]], seed: 40460
  }
});
