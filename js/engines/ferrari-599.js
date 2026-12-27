import { defineEngine } from './schema.js';
import { V12 } from './layouts.js';

/*
 * Ferrari 599 GTB. F140: V12 6.0, 620 cv a 7600 e 608 Nm a 5600, corte a
 * 8400. O V e de 65 graus com moentes simples, entao as queimas nao caem de
 * 60 em 60: alternam 65 e 55. A irregularidade e pequena, mas tira o som de
 * sirene e deixa um serrilhado fino por baixo do grito.
 *
 * Timbre calibrado por 3 gravacoes (ordens do virabrequim e brilho, giro a giro).
 *
 * Refeito em 26/12/2026: a versao anterior ouvia uma bancada em cada ouvido, e
 * um seis em linha sozinho soa uma oitava abaixo, como corneta. Agora a 6a
 * ordem manda, a 3a fica uns 10 dB atras, e cada ciclo sai um pouco diferente.
 */
const ORDER = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];
export const ferrari599 = defineEngine({
  id: 'ferrari-599',
  brand: 'Ferrari',
  group: 'Esportivos',
  car: 'Ferrari 599 GTB',
  spec: 'F140 6.0 V12',
  role: 'Ferrari, 2006',
  label: 'Ferrari 599 GTB V12',
  description: 'V12 de 65 graus: as queimas alternam 65 e 55 graus em vez de 60 certinhos. Canta agudo e limpo até 8400, com um serrilhado fino por baixo.',
  cylinders: [
    { fireAngle: 0, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 240, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 600, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 120, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 360, runner: 0.466, bank: 0, power: 1 },
    { fireAngle: 65, runner: 0.407, bank: 1, power: 1 },
    { fireAngle: 545, runner: 0.407, bank: 1, power: 1 },
    { fireAngle: 305, runner: 0.407, bank: 1, power: 1 },
    { fireAngle: 665, runner: 0.407, bank: 1, power: 1 },
    { fireAngle: 185, runner: 0.407, bank: 1, power: 1 },
    { fireAngle: 425, runner: 0.407, bank: 1, power: 1 }
  ],
  engine: {
    idleRpm: 900, limiterRpm: 8400, inertia: 0.27,
    torqueCurve: [[0, 82], [700, 205], [1100, 310], [1700, 430], [2400, 521], [3200, 576], [4000, 623], [4800, 657], [5600, 675], [6400, 679], [7600, 666], [8400, 571], [9200, 400]],
    fric0: 13, fric1: 0.0064, fric2: 4.4e-7, pump: 0.0060
  },
  exhaust: { width: 0.05, bankSpread: 0.02, mainPipeLength: 2.52, damping: 7220, runnerDamping: 7912, muffler: { chamberLength: 0.44, feedback: -0.37, damping: 3308, amount: 0.32 }, outletDamping: 3078, radiationHp: 95, gain: 2.91, open: 0, steepen: 1.03, cylinderReflection: 0.659, outletReflection: -0.461, bark: [[320, 0.8, 0.04], [900, 0.8, 0.22], [2300, 0.8, -0.4]] },
  intake: { plenumHz: 165, hornHz: 1097, airboxLp: 2100, gain: 0.32 },
  ecu: { popIntensity: 0.6, twoStepRpm: 5000, threeStepRpm: 7000 },
  drivetrain: {
    gearRatios: [3.15, 2.18, 1.57, 1.19, 0.94, 0.76], finalDrive: 4.18, wheelRadius: 0.350, mass: 1720, dragArea: 0.68,
    rollResist: 0.014, clutchCapacity: 980, efficiency: 0.91, shiftTime: 0.10, brakeForce: 17000
  },
  combustion: { exhaustOpenDeg: 165, cylSpread: 0.17, variance: 0.131, ragged: 3.2, turbulence: 0.6, jitterDeg: 2.6 },
  mechanical: { blockGain: 1 },
  synth: { growl: 1.3 },
  mix: { master: 0.87, mech: 0.34 },
  cabin: { t60Ms: 165, lowpassHz: 4900, seed: 59912 }
}, V12);
