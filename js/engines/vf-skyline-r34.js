import { defineEngine } from './schema.js';

/*
 * Skyline GT-R R34 do Brian, + Velozes + Furiosos. RB26DETT: seis em linha
 * 2.6, ordem 1-5-3-6-2-4, uma turbina para os cilindros 1-2-3 e outra para
 * os 4-5-6. As fontes discordam do preparo do carro do filme; os 550 cv
 * daqui sao uma estimativa para um GT-R de rua bem mexido.
 *
 * Nas gravacoes de RB26 a nota e a ordem 3, e em volta dela aparecem as
 * ordens 1, 2, 4 e 5: os seis cilindros nao sao iguais, e e esse tempero que
 * separa o RB do 2JZ. O comprimento e a forca de cada um vieram dai.
 *
 * Timbre calibrado por 6 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const skylineR34 = defineEngine({
  id: 'vf-skyline-r34',
  brand: 'Nissan',
  group: 'Velozes e Furiosos',
  car: 'Skyline GT-R R34',
  spec: 'RB26DETT 2.6 biturbo',
  role: 'Brian, + Velozes + Furiosos',
  label: 'Skyline GT-R R34 do Brian',
  description: 'O seis em linha da Nissan com uma turbina para cada três cilindros. Seis vozes parecidas, mas nunca iguais: é o tempero que separa o RB do 2JZ.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.609, bank: 0, power: 1.27 },
    { fireAngle: 480, runner: 0.587, bank: 0, power: 0.96 },
    { fireAngle: 240, runner: 0.591, bank: 0, power: 0.82 },
    { fireAngle: 600, runner: 0.658, bank: 0, power: 1.07 },
    { fireAngle: 120, runner: 0.576, bank: 0, power: 0.78 },
    { fireAngle: 360, runner: 0.681, bank: 0, power: 1.1 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 380, catchRpm: 260, limiterRpm: 8500, inertia: 0.22, idleHunt: 0.05, limiterCutTime: 0.045,
    torqueCurve: [[0, 75], [700, 150], [1100, 190], [1700, 225], [2400, 250], [3200, 268], [4000, 274], [4900, 274], [5600, 275], [6400, 271], [7400, 254], [8500, 211], [9400, 150]],
    fric0: 10, fric1: 0.0053, fric2: 3.7e-7, pump: 0.0050, idleAirBase: 0.048, starterTorque: 145, starterMaxRpm: 340
  },
  turbo: {
    enabled: true, spoolRpm: 3000, fullRpm: 4900, spoolTime: 0.75, blowdownTime: 0.26, torqueGain: 2.35, maxBoost: 1.60, count: 2,
    rotorRpm: 150000, rotorIdle: 0.12, coastTime: 1.4, whooshLevel: 0.60, huffHz: 320, whistleHz: 11000, whistleLevel: 0.52, turbineLevel: 0.26,
    bovMode: 'valve', bovLevel: 0.75, bovTime: 0.65, flutterTime: 1.40, flutterHz: 12, flutterLevel: 0.75, cooHz: 570,
    exhaustTransmit: 0.80, exhaustLp: 2274
  },
  combustion: { exhaustOpenDeg: 211, turbulence: 0.45, variance: 0.05, jitterDeg: 0.8, motoringLevel: 0.28, overrunLevel: 0.52, lopeVariance: 0.18, lopeMisfire: 0.02, cylSpread: 0.03 },
  exhaust: {
    open: 1.36, gasSpeed: 520, mainPipeLength: 3.01, damping: 4138, runnerDamping: 9363, flowNoise: 0.08, cylinderReflection: 0.525,
    muffler: { chamberLength: 0.21, feedback: -0.37, damping: 1727, amount: 0.14 },
    outletDamping: 3025, radiationHp: 152, gain: 1.4,
    steepen: 1.8,
    outletReflection: -0.363,
    bark: [[209, 0.9, 0.41], [252, 0.8, 0.95], [1446, 4.9, -0.46], [1670, 1.4, 0.22], [4974, 2.2, 0.68]]
  },
  intake: { openDeg: 220, plenumHz: 98, plenumQ: 2.4, hornHz: 609, hornQ: 1.4, airboxLp: 2000, gain: 0.35 },
  mechanical: {
    blockResonances: [[158, 2.3, 1.00], [372, 2.7, 0.55], [770, 3.0, 0.30], [1500, 3.4, 0.14]],
    blockGain: 0.78, rumbleHz: 122, rumbleLevel: 0.22, tickHz: 2800, tickLevel: 0.11, tickDecayMs: 0.4
  },
  backfire: { level: 2.6, decayMs: 3.1, overrunChance: 0.15 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.9, twoStepRpm: 5000, threeStepRpm: 7000 },
  starter: { whineHz: 1580, whineLevel: 0.50, grindHz: 245, grindLevel: 0.54, maxRpm: 400 },
  drivetrain: {   // Getrag V161 de seis marchas
    gearRatios: [3.827, 2.360, 1.685, 1.312, 1.000, 0.793], finalDrive: 3.545, wheelRadius: 0.330, mass: 1560, dragArea: 0.70,
    rollResist: 0.014, clutchCapacity: 900, efficiency: 0.88, shiftTime: 0.22, brakeForce: 14500
  },
  mix: { master: 0.80, exhaust: 1.0, intake: 0.42, block: 0.5, mech: 0.34, turbo: 0.72, knock: 0, whine: 0 },
  synth: { growl: 1.15 },
  cabin: {
    wet: 0.40, lengthMs: 330, buildMs: 10, t60Ms: 200, lowpassHz: 3300,
    resonances: [[88, 3.4, 1.00], [174, 2.9, 0.74], [342, 2.3, 0.50], [675, 1.9, 0.30], [1300, 1.5, 0.14]],
    taps: [[0.0, 1.00], [3.0, -0.44], [6.6, 0.31], [10.7, -0.21], [16.5, 0.13]], seed: 26034
  }
});
