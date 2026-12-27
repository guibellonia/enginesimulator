import { defineEngine } from './schema.js';
import { V6 } from './layouts.js';

/*
 * Nissan GT-R R35. VR38DETT: V6 3.8 de 60 graus, uma turbina por bancada
 * presa no proprio coletor, 485 cv a 6400 e 588 Nm de 3200 a 5200. Ordem
 * assumida 1-2-3-4-5-6, como no VQ. O cambio de dupla embreagem troca em um
 * decimo de segundo. O escape liga as duas bancadas no meio do caminho: a
 * nota sai mais lisa que a do 350Z.
 *
 * Timbre calibrado por 7 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const gtrR35 = defineEngine({
  id: 'gtr-r35',
  brand: 'Nissan',
  group: 'Esportivos',
  car: 'Nissan GT-R R35',
  spec: 'VR38DETT 3.8 V6 biturbo',
  role: 'Nissan, 2008',
  label: 'Nissan GT-R R35',
  description: 'V6 biturbo de 485 cv com turbinas coladas no motor: enche cedo e empurra plano. Som encorpado e turbinado, com trocas secas de dupla embreagem.',
  cylinders: [
    { fireAngle: 0, runner: 0.369, bank: 0, power: 1.02 },
    { fireAngle: 120, runner: 0.376, bank: 1, power: 1.02 },
    { fireAngle: 240, runner: 0.355, bank: 0, power: 1.04 },
    { fireAngle: 360, runner: 0.396, bank: 1, power: 1.05 },
    { fireAngle: 480, runner: 0.438, bank: 0, power: 0.88 },
    { fireAngle: 600, runner: 0.465, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 750, limiterRpm: 7000, inertia: 0.24, limiterCutTime: 0.045,
    torqueCurve: [[0, 68], [700, 170], [1100, 245], [1700, 300], [2400, 330], [3200, 345], [4000, 362], [4800, 368], [5600, 361], [6400, 349], [7000, 298], [7700, 215]],
    fric0: 11, fric1: 0.0056, fric2: 3.8e-7, pump: 0.0054
  },
  turbo: {
    enabled: true, spoolRpm: 1900, fullRpm: 3200, spoolTime: 0.50, blowdownTime: 0.24, torqueGain: 1.72, maxBoost: 0.80, count: 2,
    rotorRpm: 165000, rotorIdle: 0.13, coastTime: 1.2, whooshLevel: 0.55, huffHz: 330, whistleHz: 11600, whistleLevel: 0.50, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.2, flutterHz: 13, flutterLevel: 0.65, cooHz: 590, exhaustTransmit: 0.76, exhaustLp: 1550
  },
  exhaust: { open: 0.24, bankSpread: 0, mainPipeLength: 2.65, damping: 2875, muffler: { chamberLength: 0.59, feedback: -0.4, damping: 1897, amount: 0.34 }, radiationHp: 62, gain: 3.4, runnerDamping: 2926, outletDamping: 2189, steepen: 1.25, cylinderReflection: 0.756, outletReflection: -0.525, bark: [[184, 1.7, 0.92], [463, 2, -0.21], [958, 1.4, -0.22], [1354, 1.4, 0.13], [3531, 1.2, -0.41]] },
  ecu: { backfireMode: 'overrun', popIntensity: 0.5, twoStepRpm: 4000, threeStepRpm: 5800 },
  drivetrain: {
    gearRatios: [4.056, 2.301, 1.595, 1.248, 1.001, 0.796], finalDrive: 3.70, wheelRadius: 0.355, mass: 1770, dragArea: 0.57,
    rollResist: 0.014, clutchCapacity: 1000, efficiency: 0.87, shiftTime: 0.10, brakeForce: 17500
  },
  mix: { master: 0.93, turbo: 0.59, mech: 0.32 },
  combustion: { exhaustOpenDeg: 254, cylSpread: 0.03 },
  intake: { gain: 0.38, hornHz: 641 },
  mechanical: { blockGain: 0.51 },
  synth: { growl: 0.99 },
  cabin: { wet: 0.41, lowpassHz: 3300, seed: 38035 }
}, V6);
