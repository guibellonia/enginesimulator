import { defineEngine } from './schema.js';
import { V12 } from './layouts.js';

/*
 * Lamborghini Murcielago LP640. V12 6.5 de 60 graus, 640 cv a 8000 e 660 Nm
 * a 6000. Ordem 1-7-4-10-2-8-6-12-3-9-5-11, a da familia Bizzarrini que
 * equipou a marca ate este carro. Uma saida central enorme e quase sem
 * silenciador: e o V12 mais bruto da lista.
 *
 * Timbre calibrado por 3 gravacoes (ordens do virabrequim e brilho, giro a giro).
 *
 * Refeito em 26/12/2026: a versao anterior ouvia uma bancada em cada ouvido, e
 * um seis em linha sozinho soa uma oitava abaixo, como corneta. Agora a 6a
 * ordem manda, a 3a fica uns 10 dB atras, e cada ciclo sai um pouco diferente.
 */
export const murcielagoLp640 = defineEngine({
  id: 'murcielago-lp640',
  brand: 'Lamborghini',
  group: 'Esportivos',
  car: 'Lamborghini Murciélago',
  spec: 'V12 6.5 LP640',
  role: 'Lamborghini, 2006',
  label: 'Murciélago LP640 V12',
  description: 'O V12 de 6,5 litros e 640 cv, saída central e quase nada de abafador. Rosna grosso até 4000 e daí para cima vira um berro só.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 120, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 600, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 360, runner: 0.759, bank: 0, power: 1 },
    { fireAngle: 60, runner: 0.752, bank: 1, power: 1 },
    { fireAngle: 300, runner: 0.752, bank: 1, power: 1 },
    { fireAngle: 540, runner: 0.752, bank: 1, power: 1 },
    { fireAngle: 180, runner: 0.752, bank: 1, power: 1 },
    { fireAngle: 660, runner: 0.752, bank: 1, power: 1 },
    { fireAngle: 420, runner: 0.752, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 900, limiterRpm: 8500, inertia: 0.34, idleHunt: 0.06,
    torqueCurve: [[0, 86], [700, 215], [1100, 325], [1700, 440], [2400, 540], [3200, 602], [4000, 656], [4800, 699], [6000, 735], [6400, 735], [7200, 710], [8000, 665], [8500, 587], [9400, 400]],
    fric0: 14, fric1: 0.0066, fric2: 4.6e-7, pump: 0.0062, starterTorque: 340
  },
  combustion: { lopeVariance: 0.22, lopeMisfire: 0.03, exhaustOpenDeg: 231, cylSpread: 0.16, variance: 0.07, ragged: 3.05, turbulence: 0.6, jitterDeg: 0.3 },
  exhaust: { width: 0.03, bankSpread: 0.03, mainPipeLength: 1.24, damping: 2600, runnerDamping: 5871, muffler: { chamberLength: 0.42, feedback: -0.37, damping: 1226, amount: 0.05 }, outletDamping: 6821, radiationHp: 102, gain: 3.15, open: 0, steepen: 0.98, cylinderReflection: 0.507, outletReflection: -0.419, bark: [[320, 0.8, 0.25], [900, 0.8, 0.12], [2300, 0.8, -0.27]] },
  intake: { gain: 1.06, airboxLp: 2300, hornHz: 967 },
  ecu: { popIntensity: 0.8, twoStepRpm: 5000, threeStepRpm: 7000 },
  drivetrain: {
    gearRatios: [3.09, 2.11, 1.57, 1.24, 1.07, 0.94], finalDrive: 3.65, wheelRadius: 0.350, mass: 1780, dragArea: 0.70,
    rollResist: 0.014, clutchCapacity: 1050, efficiency: 0.88, shiftTime: 0.18, brakeForce: 17000
  },
  mechanical: { blockGain: 0.5 },
  synth: { growl: 1.3 },
  mix: { master: 0.92, mech: 0.32 },
  cabin: { seed: 64000 }
}, V12);
