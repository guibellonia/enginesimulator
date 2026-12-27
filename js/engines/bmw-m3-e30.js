import { defineEngine } from './schema.js';

/*
 * BMW M3 E30. S14B23: quatro em linha 2.3 de dezesseis valvulas, 200 cv a
 * 6750 e 240 Nm a 4750, corte a 7250. O cabecote e o do seis em linha do M1
 * com dois cilindros a menos, e cada cilindro respira pela propria borboleta:
 * metade do som deste carro sai pela frente. Ordem 1-3-4-2.
 *
 * Potencia, torque e corte de ficha; relacoes do Getrag de primeira para tras.
 */
export const m3E30 = defineEngine({
  id: 'bmw-m3-e30',
  brand: 'BMW',
  group: 'Esportivos',
  car: 'BMW M3 E30',
  spec: 'S14 2.3 16v aspirado',
  role: 'BMW, 1986',
  label: 'BMW M3 E30 (S14)',
  description: 'Quatro cilindros de corrida com placa: uma borboleta por cilindro, 200 cv e corte a 7250. Áspero e metálico, com a admissão latindo a cada pisada.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.705, bank: 0, power: 1.05 },
    { fireAngle: 540, runner: 0.676, bank: 0, power: 0.76 },
    { fireAngle: 180, runner: 0.667, bank: 0, power: 0.9 },
    { fireAngle: 360, runner: 0.604, bank: 0, power: 0.74 }
  ],
  engine: {
    idleRpm: 880, stallRpm: 370, catchRpm: 280, limiterRpm: 7250, inertia: 0.14, limiterCutTime: 0.045, idleHunt: 0.05,
    torqueCurve: [[0, 54], [700, 128], [1100, 154], [1700, 181], [2400, 208], [3200, 233], [4000, 259], [4750, 275], [5500, 274], [6200, 265], [6750, 259], [7250, 237], [8000, 147]],
    fric0: 6.5, fric1: 0.0041, fric2: 2.6e-7, pump: 0.0052, idleAirBase: 0.046, starterTorque: 100, starterMaxRpm: 350
  },
  combustion: { exhaustOpenDeg: 212, cylSpread: 0.03, variance: 0.067, ragged: 1.12, turbulence: 0.32, jitterDeg: 1.11, motoringLevel: 0.3, overrunLevel: 0.58, lopeVariance: 0.18, lopeMisfire: 0.02 },
  exhaust: { gasSpeed: 515, mainPipeLength: 1.94, damping: 4464, runnerDamping: 5153, flowNoise: 0.08, cylinderReflection: 0.48, muffler: { chamberLength: 0.41, feedback: -0.37, damping: 3519, amount: 0.05 }, outletReflection: -0.423, outletDamping: 3500, radiationHp: 133, gain: 1, open: 0.54, steepen: 1.06, bark: [[130, 0.8, 0.7], [330, 0.8, -0.28], [850, 0.8, 0.25], [2200, 0.8, -0.18]] },
  intake: { openDeg: 210, plenumHz: 172, plenumQ: 2.0, hornHz: 780, hornQ: 1.9, airboxLp: 3000, gain: 1.05 },
  mechanical: {
    blockResonances: [[190, 2.4, 1.00], [440, 2.8, 0.58], [910, 3.2, 0.32], [1740, 3.5, 0.15]],
    blockGain: 0.45, rumbleHz: 142, rumbleLevel: 0.16, tickHz: 2350, tickLevel: 0.083, tickDecayMs: 0.30
  },
  backfire: { level: 2.3, decayMs: 2.9, overrunChance: 0.14 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 4500, threeStepRpm: 6200 },
  starter: { whineHz: 1720, whineLevel: 0.50, grindHz: 255, grindLevel: 0.52, maxRpm: 410 },
  drivetrain: {
    gearRatios: [3.72, 2.40, 1.77, 1.26, 1.00], finalDrive: 3.25, wheelRadius: 0.302, mass: 1200, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 400, efficiency: 0.92, shiftTime: 0.24, brakeForce: 11500
  },
  mix: { master: 0.72, exhaust: 1.0, intake: 0.60, block: 0.45, mech: 0.42, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 0.92, leveling: 0.55, idle: 1.6 },
  cabin: {
    wet: 0.37, lengthMs: 270, buildMs: 7, t60Ms: 155, lowpassHz: 4300,
    resonances: [[110, 3.1, 1.00], [220, 2.7, 0.76], [430, 2.2, 0.52], [880, 1.8, 0.34], [1700, 1.5, 0.18]],
    taps: [[0.0, 1.00], [2.1, -0.41], [4.8, 0.30], [8.1, -0.20], [12.7, 0.13]], seed: 30014
  }
});
