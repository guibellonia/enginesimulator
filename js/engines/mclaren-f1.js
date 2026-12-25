import { defineEngine } from './schema.js';
import { V12 } from './layouts.js';

/*
 * McLaren F1. BMW S70/2: V12 6.1 de 60 graus, 627 cv a 7400 e 651 Nm a 5600,
 * doze borboletas, sem volante pesado. Ordem 1-7-5-11-3-9-6-12-2-8-4-10,
 * confirmada no M70, o V12 de rua da mesma casa. A caixa de ar passa por
 * cima da cabeca do motorista: aqui a admissao e tao importante quanto o
 * escape, e o giro sobe e cai num estalo.
 *
 * Timbre calibrado por 11 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const mclarenF1 = defineEngine({
  id: 'mclaren-f1',
  group: 'Esportivos',
  car: 'McLaren F1',
  spec: 'BMW S70/2 6.1 V12',
  role: 'McLaren, 1994',
  label: 'McLaren F1 V12',
  description: 'O V12 da BMW com doze borboletas e a tomada de ar acima da cabeça do motorista. A admissão ruge mais que o escape, e o giro responde na hora.',
  openAir: true,
  cylinders: [
    { fireAngle: 0, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 600, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 120, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 360, runner: 0.738, bank: 0, power: 1 },
    { fireAngle: 60, runner: 0.702, bank: 1, power: 1 },
    { fireAngle: 540, runner: 0.702, bank: 1, power: 1 },
    { fireAngle: 300, runner: 0.702, bank: 1, power: 1 },
    { fireAngle: 660, runner: 0.702, bank: 1, power: 1 },
    { fireAngle: 180, runner: 0.702, bank: 1, power: 1 },
    { fireAngle: 420, runner: 0.702, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 7700, inertia: 0.21,
    torqueCurve: [[0, 82], [700, 205], [1100, 320], [1700, 450], [2400, 556], [3200, 614], [4000, 663], [4800, 698], [5600, 717], [6400, 715], [7400, 684], [7700, 608], [8500, 420]],
    fric0: 13, fric1: 0.0063, fric2: 4.3e-7, pump: 0.0060
  },
  exhaust: { bankSpread: 0.059, mainPipeLength: 1.42, damping: 3436, muffler: { chamberLength: 0.4, feedback: -0.37, damping: 1758, amount: 0.41 }, radiationHp: 87, gain: 3.55, runnerDamping: 7258, outletDamping: 2835, open: 0, steepen: 1.25, cylinderReflection: 0.779, outletReflection: -0.445, bark: [[149, 1.6, 0.19], [529, 2, 0.71], [1008, 1.5, -0.47], [2067, 1.3, -0.23], [3952, 1.2, 0.26]] },
  intake: { openDeg: 215, plenumHz: 165, plenumQ: 2.6, hornHz: 537, hornQ: 2.2, airboxLp: 3200, gain: 1.09 },
  ecu: { popIntensity: 0.4 },
  drivetrain: {
    gearRatios: [3.23, 2.19, 1.71, 1.39, 1.16, 0.93], finalDrive: 2.37, wheelRadius: 0.345, mass: 1220, dragArea: 0.57,
    rollResist: 0.013, clutchCapacity: 1000, efficiency: 0.92, shiftTime: 0.16, brakeForce: 15500
  },
  mix: { master: 1.10, intake: 0.70 },
  combustion: { exhaustOpenDeg: 201, cylSpread: 0.03 },
  mechanical: { blockGain: 0.54 },
  synth: { growl: 0.79 },
  cabin: { seed: 61012 }
}, V12);
