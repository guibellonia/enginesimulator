import { defineEngine } from './schema.js';

/*
 * BMW M3 G80 Competition. S58B30: seis em linha 3.0 com duas turbinas de um
 * caracol so, uma para cada tres cilindros, 510 cv a 6250 e 650 Nm de 2750 a
 * 5500, corte a 7200. Ordem 1-5-3-6-2-4. Como no RB26, cada turbina recebe um
 * pulso a cada 240 graus, e a ordem 1,5 aparece por baixo da 3.
 *
 * Potencia, torque, peso e corte de ficha; pressao estimada.
 */
export const m3G80 = defineEngine({
  id: 'bmw-m3-g80',
  brand: 'BMW',
  group: 'Esportivos',
  car: 'BMW M3 G80',
  spec: 'S58 3.0 biturbo',
  role: 'BMW, 2021',
  label: 'BMW M3 G80 (S58)',
  description: 'O seis em linha biturbo de 510 cv da M3 atual. Seco e rouco, com um zumbido metálico por cima, e enche tão rápido que parece aspirado.',
  cylinders: [
    { fireAngle: 0, runner: 0.572, bank: 0, power: 1.26 },
    { fireAngle: 480, runner: 0.505, bank: 0, power: 1.22 },
    { fireAngle: 240, runner: 0.522, bank: 0, power: 1.01 },
    { fireAngle: 600, runner: 0.679, bank: 0, power: 0.96 },
    { fireAngle: 120, runner: 0.725, bank: 0, power: 0.95 },
    { fireAngle: 360, runner: 0.502, bank: 0, power: 0.74 }
  ],
  engine: {
    idleRpm: 780, stallRpm: 330, catchRpm: 265, limiterRpm: 7200, inertia: 0.20, limiterCutTime: 0.042,
    torqueCurve: [[0, 67], [700, 159], [1100, 216], [1800, 306], [2750, 303], [3600, 306], [4600, 310], [5500, 314], [6250, 283], [6800, 261], [7200, 241], [7900, 149]],
    fric0: 9.5, fric1: 0.0052, fric2: 3.4e-7, pump: 0.0053, idleAirBase: 0.042, starterTorque: 150, starterMaxRpm: 345
  },
  turbo: {
    enabled: true, spoolRpm: 1500, fullRpm: 2700, spoolTime: 0.45, blowdownTime: 0.24, torqueGain: 2.24, maxBoost: 1.5, count: 2,
    rotorRpm: 175000, rotorIdle: 0.13, coastTime: 1.2, whooshLevel: 0.50, huffHz: 335, whistleHz: 11900, whistleLevel: 0.44, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.55, bovTime: 0.50, flutterTime: 1.2, flutterHz: 13, flutterLevel: 0.65, cooHz: 600, exhaustTransmit: 0.78, exhaustLp: 2444
  },
  combustion: { exhaustOpenDeg: 186, cylSpread: 0.03, variance: 0.068, ragged: 1.17, turbulence: 0.22, jitterDeg: 1.12, motoringLevel: 0.3, overrunLevel: 0.54 },
  exhaust: { gasSpeed: 510, mainPipeLength: 2.87, damping: 6249, runnerDamping: 3207, flowNoise: 0.08, cylinderReflection: 0.528, muffler: { chamberLength: 0.38, feedback: -0.37, damping: 932, amount: 0.09 }, outletReflection: -0.393, outletDamping: 6311, radiationHp: 101, gain: 2.22, open: 0.95, steepen: 1.01, bark: [[130, 0.8, 0.37], [330, 0.8, -0.04], [850, 0.8, -0.39], [2200, 0.8, -0.39]] },
  intake: { openDeg: 190, plenumHz: 128, plenumQ: 2.5, hornHz: 610, hornQ: 1.8, airboxLp: 1800, gain: 0.41 },
  mechanical: {
    blockResonances: [[168, 2.4, 1.00], [395, 2.8, 0.58], [830, 3.1, 0.32], [1620, 3.4, 0.15]],
    blockGain: 0.46, rumbleHz: 132, rumbleLevel: 0.16, tickHz: 2150, tickLevel: 0.061, tickDecayMs: 0.32
  },
  backfire: { level: 2.5, decayMs: 3.1, overrunChance: 0.16 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 4200, threeStepRpm: 5800 },
  starter: { whineHz: 1620, whineLevel: 0.50, grindHz: 248, grindLevel: 0.50, maxRpm: 400 },
  drivetrain: {   // automatico de oito marchas
    gearRatios: [5.00, 3.20, 2.14, 1.72, 1.31, 1.00, 0.82, 0.64], finalDrive: 3.15, wheelRadius: 0.342, mass: 1730, dragArea: 0.73,
    rollResist: 0.014, clutchCapacity: 1150, efficiency: 0.89, shiftTime: 0.13, brakeForce: 17500
  },
  mix: { master: 0.80, exhaust: 1.0, intake: 0.42, block: 0.45, mech: 0.28, turbo: 0.50, knock: 0, whine: 0 },
  synth: { growl: 0.85 },
  cabin: {
    wet: 0.39, lengthMs: 300, buildMs: 8, t60Ms: 180, lowpassHz: 3800,
    resonances: [[98, 3.2, 1.00], [196, 2.8, 0.74], [384, 2.3, 0.50], [770, 1.9, 0.32], [1480, 1.5, 0.16]],
    taps: [[0.0, 1.00], [2.5, -0.42], [5.7, 0.30], [9.5, -0.21], [14.8, 0.13]], seed: 80058
  }
});
