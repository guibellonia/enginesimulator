import { defineEngine } from './schema.js';
import { V8 } from './layouts.js';

/*
 * BMW M5 F90. S63B44T4: V8 4.4 biturbo, 600 cv a 5600 e 750 Nm de 1800 a
 * 5600. As turbinas moram no meio do V, e o coletor cruza as bancadas para
 * dar a cada uma um pulso a cada 180 graus. Na teoria isso alisaria o ronco.
 * Na gravacao, nao: as ordens 1, 1,5 e 2 mandam, como em todo V8 de
 * virabrequim cruzado, e a 4 fica 13 dB atras. O perfil segue a gravacao.
 *
 * A ordem 1-5-4-8-6-3-7-2 e a comum aos V8 da BMW; o manual deste motor saiu
 * do ar, entao ela nao foi confirmada. Pressao estimada; o corte e o giro em
 * que o carro da gravacao trocou de marcha.
 */
export const m5F90 = defineEngine({
  id: 'bmw-m5-f90',
  brand: 'BMW',
  group: 'Esportivos',
  car: 'BMW M5 F90',
  spec: 'S63 4.4 V8 biturbo',
  role: 'BMW, 2018',
  label: 'BMW M5 F90 (S63)',
  description: 'V8 biturbo de 600 cv com as turbinas dentro do V. Ronca grosso e desencontrado, tem força desde 1800 e cada troca é um soco.',
  cylinders: [
    { fireAngle: 0, runner: 0.384, bank: 0, power: 1.28 },
    { fireAngle: 630, runner: 0.393, bank: 0, power: 0.73 },
    { fireAngle: 450, runner: 0.481, bank: 0, power: 0.72 },
    { fireAngle: 180, runner: 0.393, bank: 0, power: 1.14 },
    { fireAngle: 90, runner: 0.386, bank: 1, power: 0.97 },
    { fireAngle: 360, runner: 0.287, bank: 1, power: 1.27 },
    { fireAngle: 540, runner: 0.31, bank: 1, power: 1.03 },
    { fireAngle: 270, runner: 0.336, bank: 1, power: 0.82 }
  ],
  engine: {
    idleRpm: 700, stallRpm: 330, limiterRpm: 7150, inertia: 0.30, limiterCutTime: 0.045,
    torqueCurve: [[0, 95], [700, 227], [1100, 400], [1800, 436], [2000, 385], [2600, 387], [3600, 392], [4600, 397], [5600, 402], [6200, 371], [6700, 348], [7150, 325], [7900, 202]],
    fric0: 12, fric1: 0.0060, fric2: 4.0e-7, pump: 0.0056
  },
  turbo: {
    enabled: true, spoolRpm: 1150, fullRpm: 2000, spoolTime: 0.42, blowdownTime: 0.24, torqueGain: 2.02, maxBoost: 1.3, count: 2,
    rotorRpm: 160000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.46, huffHz: 320, whistleHz: 11200, whistleLevel: 0.40, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.50, bovTime: 0.50, flutterTime: 1.2, flutterHz: 13, flutterLevel: 0.65, cooHz: 570, exhaustTransmit: 0.78, exhaustLp: 2268
  },
  exhaust: { banks: 2, width: 0.26, bankSpread: 0.075, gasSpeed: 505, mainPipeLength: 1.84, damping: 6942, runnerDamping: 3588, flowNoise: 0.08, cylinderReflection: 0.742, muffler: { chamberLength: 0.26, feedback: -0.37, damping: 970, amount: 0.16 }, outletReflection: -0.57, outletDamping: 5039, radiationHp: 50, gain: 2.4, open: 0, steepen: 1.09, bark: [[130, 0.8, 0.69], [330, 0.8, -0.4], [850, 0.8, -0.4], [2200, 0.8, -0.31]] },
  combustion: { exhaustOpenDeg: 195, cylSpread: 0.03, variance: 0.068, ragged: 1.15, turbulence: 0.34, jitterDeg: 1.13 },
  intake: { gain: 0.23, hornHz: 560 },
  backfire: { level: 2.7, decayMs: 3.4, overrunChance: 0.16 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 3800, threeStepRpm: 5400 },
  drivetrain: {   // automatico de oito marchas
    gearRatios: [5.00, 3.20, 2.14, 1.72, 1.31, 1.00, 0.82, 0.64], finalDrive: 3.15, wheelRadius: 0.350, mass: 1930, dragArea: 0.74,
    rollResist: 0.014, clutchCapacity: 1300, efficiency: 0.88, shiftTime: 0.14, brakeForce: 18500
  },
  synth: { growl: 1.12 },
  mix: { master: 0.95, exhaust: 1.0, intake: 0.42, block: 0.45, mech: 0.15, turbo: 0.45, knock: 0, whine: 0 },
  cabin: { seed: 90063 }
}, V8);
