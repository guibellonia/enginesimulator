import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche 911 Turbo 3.3, o 930. Boxer seis refrigerado a ar, um comando por
 * bancada, duas valvulas por cilindro e uma turbina KKK so para os seis: 300
 * cv a 5500 e 412 Nm a 4000, com quatro marchas. Embaixo nao acontece nada;
 * passando de 3000 a turbina acorda de uma vez, e foi isso que lhe deu o nome
 * de fazedor de viuvas. Ordem 1-6-2-4-3-5.
 *
 * Potencia e torque de ficha. Pressao (0,8 bar), corte e relacoes de marcha
 * sao os valores correntes, sem ficha que eu tenha conseguido abrir.
 * Timbre de dois 930 vistos de fora. E o unico boxer daqui com meias-ordens
 * vivas: seis canos de tamanhos diferentes desaguando numa turbina so.
 */
export const turbo930 = defineEngine({
  id: 'porsche-930-turbo',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche 911 Turbo (930)',
  spec: '3.3 boxer turbo a ar',
  role: 'Porsche, 1978',
  label: 'Porsche 911 Turbo 930',
  description: 'O fazedor de viúvas. Seis cilindros refrigerados a ar e uma turbina enorme: até 3000 parece manso, aí os 300 cv chegam todos juntos. Rouco, seco e metálico.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.474, bank: 0, power: 0.99 },
    { fireAngle: 240, runner: 0.424, bank: 0, power: 1.01 },
    { fireAngle: 480, runner: 0.569, bank: 0, power: 0.72 },
    { fireAngle: 360, runner: 0.491, bank: 1, power: 1.03 },
    { fireAngle: 600, runner: 0.477, bank: 1, power: 0.9 },
    { fireAngle: 120, runner: 0.393, bank: 1, power: 0.72 }
  ],
  engine: {
    idleRpm: 900, limiterRpm: 6800, inertia: 0.21, idleHunt: 0.06,
    torqueCurve: [[0, 69], [700, 164], [1100, 197], [1700, 233], [2500, 272], [3000, 292], [3500, 293], [3900, 278], [4000, 279], [4500, 279], [5000, 276], [5500, 270], [6000, 247], [6400, 226], [6800, 199], [7500, 123]],
    fric0: 10, fric1: 0.0053, fric2: 3.4e-7, pump: 0.0056
  },
  turbo: {
    enabled: true, spoolRpm: 2500, fullRpm: 3900, spoolTime: 1.25, blowdownTime: 0.34, torqueGain: 1.62, maxBoost: 0.80, count: 1,
    rotorRpm: 105000, rotorIdle: 0.10, coastTime: 2.0, whooshLevel: 0.55, huffHz: 290, whistleHz: 9200, whistleLevel: 0.50, turbineLevel: 0.26,
    bovMode: 'valve', bovLevel: 0.50, bovTime: 0.65, flutterTime: 1.4, flutterHz: 10.5, flutterLevel: 0.75, cooHz: 520, exhaustTransmit: 0.80, exhaustLp: 1558
  },
  exhaust: { gasSpeed: 520, mainPipeLength: 2.6, damping: 4016, runnerDamping: 7707, flowNoise: 0.08, cylinderReflection: 0.8, muffler: { chamberLength: 0.44, feedback: -0.37, damping: 2525, amount: 0.04 }, outletReflection: -0.36, outletDamping: 7186, radiationHp: 79, gain: 1.6, open: 2.29, steepen: 1.57, bark: [[130, 0.8, 0.62], [330, 0.8, 0.66], [850, 0.8, -0.37], [2200, 0.8, 0.18]] },
  combustion: { exhaustOpenDeg: 178, cylSpread: 0.03, variance: 0.067, ragged: 3.2, turbulence: 0.57, jitterDeg: 0.6 },
  intake: { gain: 0.41, plenumHz: 126, hornHz: 560, airboxLp: 1700 },
  mechanical: { blockGain: 0.52, tickHz: 2500, tickLevel: 0.17, tickDecayMs: 0.36 },
  backfire: { level: 2.8, decayMs: 3.4, overrunChance: 0.17 },
  ecu: { popIntensity: 0.7, twoStepRpm: 4200, threeStepRpm: 5600 },
  starter: { whineHz: 1420, whineLevel: 0.52, grindHz: 222, grindLevel: 0.56, maxRpm: 380 },
  drivetrain: {   // quatro marchas: nenhuma caixa de cinco da casa aguentava o torque
    gearRatios: [2.25, 1.304, 0.893, 0.625], finalDrive: 4.222, wheelRadius: 0.317, mass: 1300, dragArea: 0.72,
    rollResist: 0.014, clutchCapacity: 720, efficiency: 0.91, shiftTime: 0.30, brakeForce: 13500
  },
  synth: { growl: 1.25 },
  mix: { master: 0.95, intake: 0.42, turbo: 0.55, mech: 0.36 },
  cabin: { lowpassHz: 3900, seed: 32132 }
}, BOXER);
