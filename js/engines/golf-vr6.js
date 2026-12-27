import { defineEngine } from './schema.js';

/*
 * VW Golf VR6 2.8 12v (AAA). V de 15 graus tao fechado que as duas fileiras
 * dividem um cabecote so, ordem 1-5-3-6-2-4, 174 cv a 5800 e 235 Nm a 4200.
 *
 * Como o cabecote e um so, os dutos de uma fileira sao mais longos que os da
 * outra. Na ordem de ignicao isso da tres pulsos "curtos" seguidos de tres
 * "longos" a cada ciclo: o rugido ondulado que so o VR6 tem.
 * A Oficina desenha um seis em linha, que e como ele e montado por fora.
 *
 * Timbre calibrado por 5 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const golfVr6 = defineEngine({
  id: 'golf-vr6',
  brand: 'Volkswagen',
  group: 'De rua',
  car: 'VW Golf VR6',
  spec: 'AAA 2.8 VR6 12v',
  role: 'Volkswagen, 1995',
  label: 'Golf VR6 2.8',
  layout: 'V6',
  description: 'V6 tão fechado que cabe num cabeçote só. Dutos curtos de um lado e longos do outro: o ronco ondula, entre um seis em linha e um animal.',
  cylinders: [
    { fireAngle: 0, runner: 0.367, bank: 0, power: 0.71 },
    { fireAngle: 480, runner: 0.381, bank: 0, power: 1.25 },
    { fireAngle: 240, runner: 0.347, bank: 0, power: 1.11 },
    { fireAngle: 600, runner: 0.391, bank: 0, power: 0.8 },
    { fireAngle: 120, runner: 0.453, bank: 0, power: 1.04 },
    { fireAngle: 360, runner: 0.426, bank: 0, power: 1.1 }
  ],
  engine: {
    idleRpm: 700, stallRpm: 320, limiterRpm: 6500, inertia: 0.24,
    torqueCurve: [[0, 61], [700, 163], [1100, 190], [1700, 211], [2400, 235], [3200, 257], [4200, 273], [4800, 274], [5800, 263], [6500, 226], [7200, 160]],
    fric0: 9, fric1: 0.0049, fric2: 3.1e-7, pump: 0.0055, starterTorque: 140, starterMaxRpm: 350
  },
  combustion: { exhaustOpenDeg: 184, turbulence: 0.38, variance: 0.05, jitterDeg: 0.9, cylSpread: 0.03 },
  exhaust: {
    open: 0, gasSpeed: 500, mainPipeLength: 0.98, damping: 2927, runnerDamping: 9500, cylinderReflection: 0.627,
    muffler: { chamberLength: 0.46, feedback: -0.4, damping: 1565, amount: 0.18 }, outletDamping: 1855, radiationHp: 35, gain: 0.7,
    steepen: 1.61,
    outletReflection: -0.39,
    bark: [[161, 1.2, 2.5], [283, 0.8, -0.44], [1153, 0.6, -0.36], [1824, 1.1, 0.14], [5609, 1, -0.35]]
  },
  intake: { openDeg: 200, plenumHz: 108, plenumQ: 2.5, hornHz: 928, hornQ: 1.7, airboxLp: 1800, gain: 0.16 },
  mechanical: {
    blockResonances: [[155, 2.3, 1.00], [365, 2.7, 0.56], [760, 3.0, 0.30], [1480, 3.4, 0.14]],
    blockGain: 0.55, rumbleHz: 122, rumbleLevel: 0.18, tickHz: 2400, tickLevel: 0.12, tickDecayMs: 0.38
  },
  starter: { whineHz: 1580, whineLevel: 0.50, grindHz: 240, grindLevel: 0.52, maxRpm: 400 },
  drivetrain: {
    gearRatios: [3.30, 1.94, 1.31, 1.03, 0.84], finalDrive: 3.65, wheelRadius: 0.300, mass: 1210, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 420, efficiency: 0.92, shiftTime: 0.30, brakeForce: 11500
  },
  synth: { growl: 0.7 },
  mix: { master: 0.98, turbo: 1.39, whine: 1.21, mech: 0.52 },
  cabin: {
    wet: 0.41, lengthMs: 320, buildMs: 9, t60Ms: 190, lowpassHz: 3400,
    resonances: [[90, 3.4, 1.00], [180, 2.9, 0.74], [352, 2.3, 0.50], [700, 1.9, 0.30], [1340, 1.5, 0.14]],
    taps: [[0.0, 1.00], [2.8, -0.44], [6.2, 0.31], [10.2, -0.21], [15.8, 0.13]], seed: 28012
  }
});
