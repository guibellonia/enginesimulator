import { defineEngine } from './schema.js';

/*
 * Lancer Evo VIII com o 4G63 preparado: quatro em linha 2.0, ordem 1-3-4-2,
 * uns 500 cv. Vem com anti-lag de rali ligado: ao soltar o pe a mistura
 * queima no coletor, o turbo nao perde giro e o escape metralha.
 */
export const evo8 = defineEngine({
  id: 'mw-evo-8',
  brand: 'Mitsubishi',
  group: 'Most Wanted',
  car: 'Lancer Evolution VIII',
  spec: '4G63 2.0 turbo',
  role: 'NFS Most Wanted',
  noCat: true,
  label: 'Evo VIII 4G63 com anti-lag',
  description: 'Quatro em linha 2.0 turbo de uns 500 cv, ordem 1-3-4-2. Áspero e nervoso, com anti-lag de rali: solta o pé e o escapamento metralha com o turbo ainda cheio.',
  cylinders: [
    { fireAngle: 0, runner: 0.44 }, { fireAngle: 540, runner: 0.38 }, { fireAngle: 180, runner: 0.38 }, { fireAngle: 360, runner: 0.44 }
  ],
  engine: {
    idleRpm: 1000, stallRpm: 420, catchRpm: 270, limiterRpm: 8200, inertia: 0.17, idleHunt: 0.07, limiterCutTime: 0.045,
    torqueCurve: [[0, 55], [800, 125], [1500, 165], [2500, 190], [3500, 204], [4500, 210], [5500, 206], [6500, 194], [7500, 174], [8300, 146], [9000, 90]],
    fric0: 8, fric1: 0.0048, fric2: 3.4e-7, pump: 0.0054, idleAirBase: 0.052, starterTorque: 115, starterMaxRpm: 340
  },
  turbo: {
    enabled: true, spoolRpm: 2700, fullRpm: 4300, spoolTime: 0.62, blowdownTime: 0.24, torqueGain: 2.65, maxBoost: 1.90,
    rotorRpm: 150000, rotorIdle: 0.13, coastTime: 1.2, whooshLevel: 0.62, huffHz: 350, whistleHz: 10800, whistleLevel: 0.50, turbineLevel: 0.30,
    bovMode: 'valve', bovLevel: 0.80, bovTime: 0.55, flutterTime: 1.15, flutterHz: 13, flutterLevel: 0.75, cooHz: 610,
    exhaustTransmit: 0.80, exhaustLp: 2000
  },
  combustion: { exhaustOpenDeg: 232, turbulence: 0.42, variance: 0.06, jitterDeg: 1.0, motoringLevel: 0.30, lopeVariance: 0.30, lopeMisfire: 0.04 },
  exhaust: {
    open: 2.2,
    gasSpeed: 520, mainPipeLength: 2.45, damping: 3300, runnerDamping: 4800, flowNoise: 0.09,
    muffler: { chamberLength: 0.42, feedback: -0.38, damping: 1800, amount: 0.34 },
    outletDamping: 2600, radiationHp: 72, gain: 1.45
  },
  intake: { openDeg: 200, plenumHz: 118, plenumQ: 2.6, hornHz: 620, hornQ: 1.7, airboxLp: 2100, gain: 0.45 },
  mechanical: {
    blockResonances: [[175, 2.4, 1.00], [405, 2.8, 0.56], [850, 3.1, 0.30], [1600, 3.4, 0.14]],
    blockGain: 0.60, rumbleHz: 135, rumbleLevel: 0.18, tickHz: 2500, tickLevel: 0.11, tickDecayMs: 0.35
  },
  backfire: { level: 2.7, decayMs: 2.9, overrunChance: 0.16 },
  ecu: { backfireMode: 'antilag', popIntensity: 1.0, twoStepRpm: 4800, threeStepRpm: 6600 },
  starter: { whineHz: 1650, whineLevel: 0.50, grindHz: 250, grindLevel: 0.52, maxRpm: 400 },
  drivetrain: {
    gearRatios: [2.785, 1.950, 1.407, 1.031, 0.761], finalDrive: 4.53, wheelRadius: 0.315, mass: 1390, dragArea: 0.72,
    rollResist: 0.015, clutchCapacity: 820, efficiency: 0.88, shiftTime: 0.22, brakeForce: 14000
  },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.45, block: 0.5, mech: 0.28, turbo: 0.58, knock: 0, whine: 0 },
  cabin: {
    wet: 0.37, lengthMs: 290, buildMs: 8, t60Ms: 170, lowpassHz: 3800,
    resonances: [[100, 3.2, 1.00], [200, 2.8, 0.74], [390, 2.2, 0.50], [800, 1.8, 0.31], [1500, 1.5, 0.15]],
    taps: [[0.0, 1.00], [2.3, -0.42], [5.3, 0.30], [8.9, -0.20], [14.0, 0.13]], seed: 46380
  }
});
