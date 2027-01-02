import { defineEngine } from './schema.js';

/*
 * Chevette com motor VW AP 2.0 8v turbo, a receita classica das arrancadas
 * brasileiras: carro de menos de uma tonelada, tracao traseira e um AP
 * forjado soprando por uma turbina so. Ordem 1-3-4-2. Uns 300 cv com 1,4 bar,
 * preparo de rua (estimado: cada um faz o seu). Cano de tres polegadas
 * praticamente reto. Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacoes, quatro delas de Chevettes turbo.
 */
export const chevetteAp = defineEngine({
  id: 'ap-chevette',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Chevette AP turbo',
  spec: 'VW AP 2.0 8v turbo',
  role: 'Preparado, Brasil',
  label: 'Chevette AP turbo',
  description: 'O AP da Volks soprado num Chevette de menos de uma tonelada: uns 300 cv, cano reto e tração traseira. Demora, enche, empurra tudo de uma vez e espirra na troca.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.366, bank: 0, power: 1.03 },
    { fireAngle: 540, runner: 0.316, bank: 0, power: 0.98 },
    { fireAngle: 180, runner: 0.405, bank: 0, power: 1.05 },
    { fireAngle: 360, runner: 0.368, bank: 0, power: 0.93 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 380, catchRpm: 270, limiterRpm: 7000, inertia: 0.17, idleHunt: 0.07, limiterCutTime: 0.05,
    torqueCurve: [[0, 50], [700, 110], [1100, 140], [1700, 165], [2400, 185], [3200, 198], [4300, 204], [5200, 198], [6300, 181], [7000, 150], [7700, 100]],
    fric0: 7, fric1: 0.0046, fric2: 3.0e-7, pump: 0.0055, idleAirBase: 0.050, starterTorque: 100, starterMaxRpm: 340
  },
  turbo: {
    enabled: true, spoolRpm: 2900, fullRpm: 4400, spoolTime: 0.78, blowdownTime: 0.26, torqueGain: 2.10, maxBoost: 1.40,
    rotorRpm: 138000, rotorIdle: 0.12, coastTime: 1.4, whooshLevel: 0.62, huffHz: 330, whistleHz: 10600, whistleLevel: 0.55, turbineLevel: 0.28,
    bovMode: 'valve', bovLevel: 0.88, bovTime: 0.65, flutterTime: 1.3, flutterHz: 12.5, flutterLevel: 0.80, cooHz: 590,
    exhaustTransmit: 0.88, exhaustLp: 2119
  },
  combustion: { exhaustOpenDeg: 285, turbulence: 0.40, variance: 0.06, jitterDeg: 1.0, motoringLevel: 0.30, overrunLevel: 0.52, lopeVariance: 0.30, lopeMisfire: 0.04, cylSpread: 0.03 },
  exhaust: {
    open: 0.37, gasSpeed: 510, mainPipeLength: 2.27, damping: 3752, runnerDamping: 4159, flowNoise: 0.08, cylinderReflection: 0.691,
    muffler: { chamberLength: 0.39, feedback: -0.36, damping: 1520, amount: 0.14 },
    outletReflection: -0.422, outletDamping: 2272, radiationHp: 71, gain: 1.4,
    steepen: 2.19,
    bark: [[155, 1.8, 0.85], [345, 1.1, -0.45], [1344, 0.9, -0.72], [2550, 1.8, -0.04], [2278, 1.4, 0.37]]
  },
  intake: { openDeg: 200, plenumHz: 105, plenumQ: 2.5, hornHz: 493, hornQ: 1.6, airboxLp: 2300, gain: 0.29 },
  mechanical: {
    blockResonances: [[175, 2.4, 1.00], [405, 2.8, 0.58], [850, 3.1, 0.32], [1620, 3.4, 0.16]],
    blockGain: 0.46, rumbleHz: 130, rumbleLevel: 0.18, tickHz: 2250, tickQ: 3.6, tickLevel: 0.15, tickDecayMs: 0.40
  },
  backfire: { level: 2.7, decayMs: 3.0, overrunChance: 0.18 },
  ecu: { backfireMode: 'overrun', popIntensity: 1.0, twoStepRpm: 4500, threeStepRpm: 6000 },
  starter: { whineHz: 1650, whineLevel: 0.50, grindHz: 250, grindLevel: 0.54, maxRpm: 410 },
  drivetrain: {
    gearRatios: [3.75, 2.16, 1.38, 1.00, 0.84], finalDrive: 3.90, wheelRadius: 0.290, mass: 980, dragArea: 0.66,
    rollResist: 0.014, clutchCapacity: 620, efficiency: 0.90, shiftTime: 0.24, brakeForce: 8500
  },
  mix: { master: 1.59, exhaust: 1.0, intake: 0.42, block: 0.5, mech: 0.19, turbo: 0.42, knock: 0, whine: 0 },
  synth: { growl: 0.82 },
  cabin: {
    wet: 0.39, lengthMs: 300, buildMs: 8, t60Ms: 175, lowpassHz: 3700,
    resonances: [[100, 3.2, 1.00], [200, 2.8, 0.72], [385, 2.2, 0.48], [770, 1.8, 0.29], [1450, 1.5, 0.13]],
    taps: [[0.0, 1.00], [2.4, -0.42], [5.5, 0.30], [9.2, -0.20], [14.4, 0.13]], seed: 19732
  }
});
