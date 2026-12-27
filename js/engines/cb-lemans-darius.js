import { defineEngine } from './schema.js';
import { gallardoV10 } from './mw-gallardo-v10.js';

/*
 * Audi Le Mans quattro do Darius, NFS Carbon: o conceito de 2003 que virou o
 * R8. V10 5.0 FSI biturbo de 610 cv e 750 Nm. Mesma arquitetura e mesma
 * ordem do V10 da Gallardo, com uma turbina por bancada no caminho.
 *
 * Timbre calibrado por 4 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const lemansDarius = defineEngine({
  id: 'cb-lemans-darius',
  brand: 'Audi',
  group: 'Carbon',
  car: 'Audi Le Mans quattro',
  spec: 'V10 5.0 biturbo',
  role: 'Darius, NFS Carbon',
  label: 'Le Mans quattro do Darius',
  description: 'O V10 5.0 com uma turbina por bancada: 750 Nm desde baixo giro. O urro do V10 aspirado vira um rugido mais escuro, com assobio por cima.',
  openAir: false,
  cylinders: [
    { fireAngle: 0, runner: 0.637, bank: 0, power: 1 },
    { fireAngle: 288, runner: 0.637, bank: 0, power: 1 },
    { fireAngle: 432, runner: 0.637, bank: 0, power: 1 },
    { fireAngle: 576, runner: 0.637, bank: 0, power: 1 },
    { fireAngle: 144, runner: 0.637, bank: 0, power: 1 },
    { fireAngle: 72, runner: 0.647, bank: 1, power: 1 },
    { fireAngle: 360, runner: 0.647, bank: 1, power: 1 },
    { fireAngle: 504, runner: 0.647, bank: 1, power: 1 },
    { fireAngle: 648, runner: 0.647, bank: 1, power: 1 },
    { fireAngle: 216, runner: 0.647, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 800, limiterRpm: 7500, inertia: 0.27,
    torqueCurve: [[0, 80], [700, 200], [1100, 310], [1700, 400], [2400, 455], [3000, 478], [3800, 514], [4800, 510], [5600, 495], [6400, 472], [6800, 459], [7500, 391], [8300, 280]],
    fric1: 0.0062, fric2: 4.3e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1700, fullRpm: 3000, spoolTime: 0.55, blowdownTime: 0.24, torqueGain: 1.55, maxBoost: 1.00, count: 2,
    rotorRpm: 145000, rotorIdle: 0.13, coastTime: 1.3, whooshLevel: 0.50, huffHz: 300, whistleHz: 10600, whistleLevel: 0.46, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.60, bovTime: 0.60, flutterTime: 1.3, flutterHz: 11.5, flutterLevel: 0.65, cooHz: 550, exhaustTransmit: 0.78, exhaustLp: 900
  },
  exhaust: { mainPipeLength: 1.73, muffler: { chamberLength: 0.2, feedback: -0.36, damping: 2242, amount: 0.02 }, damping: 3700, gain: 5.65, runnerDamping: 5304, outletDamping: 4064, radiationHp: 180, open: 0, steepen: 0.93, cylinderReflection: 0.749, outletReflection: -0.537, bankSpread: 0, bark: [[196, 1.7, 0.72], [478, 1.4, -0.72], [864, 1, -0.33], [1459, 1.3, -0.31], [3842, 1.2, 0.31]] },
  ecu: { popIntensity: 0.6 },
  drivetrain: { finalDrive: 3.60, mass: 1530, clutchCapacity: 1150, wheelRadius: 0.350 },
  mix: { master: 1.99, turbo: 0.28, mech: 0.15 },
  combustion: { exhaustOpenDeg: 232, cylSpread: 0.03 },
  intake: { gain: 1.13, hornHz: 614 },
  mechanical: { blockGain: 1.28 },
  synth: { growl: 0.71 },
  cabin: { lowpassHz: 3800, seed: 50061 }
}, gallardoV10);
