import { defineEngine } from './schema.js';
import { BOXER } from './layouts.js';

/*
 * Porsche Boxster S 986. M96.21: boxer seis 3.2 refrigerado a agua, no meio do
 * carro, 252 cv a 6250 e 305 Nm a 4500. Ordem 1-6-2-4-3-5. O motor fica a um
 * palmo das costas de quem dirige, e o escape sai por uma boca so, no centro.
 *
 * Potencia e torque de ficha. Corte e relacoes de marcha nao foram
 * confirmados: sao os valores correntes entre donos do carro.
 * Timbre de quatro puxadas de um 986 com escape esportivo, visto de fora.
 */
export const boxsterS = defineEngine({
  id: 'porsche-boxster-s',
  brand: 'Porsche',
  group: 'Esportivos',
  car: 'Porsche Boxster S',
  spec: 'M96 3.2 boxer',
  role: 'Porsche 986, 1999',
  label: 'Porsche Boxster S 986',
  description: 'O boxer no meio do carro, a um palmo das costas de quem dirige: 252 cv, uma nota só, redonda e limpa, que sobe cantando até 7200.',
  cylinders: [
    { fireAngle: 0, runner: 0.864, bank: 0, power: 0.76 },
    { fireAngle: 240, runner: 0.854, bank: 0, power: 1 },
    { fireAngle: 480, runner: 0.894, bank: 0, power: 0.95 },
    { fireAngle: 360, runner: 0.774, bank: 1, power: 1.2 },
    { fireAngle: 600, runner: 0.719, bank: 1, power: 1.17 },
    { fireAngle: 120, runner: 0.753, bank: 1, power: 0.91 }
  ],
  engine: {
    idleRpm: 740, limiterRpm: 7200, inertia: 0.17,
    torqueCurve: [[0, 75], [700, 178], [1100, 211], [1700, 245], [2400, 277], [3200, 306], [4000, 335], [4500, 346], [5200, 351], [5800, 347], [6250, 341], [6800, 315], [7200, 282], [7900, 175]],
    fric0: 9, fric1: 0.0050, fric2: 3.2e-7, pump: 0.0055
  },
  exhaust: { banks: 2, width: 0.05, bankSpread: 0.046, gasSpeed: 520, mainPipeLength: 2, damping: 6796, runnerDamping: 4077, flowNoise: 0.08, cylinderReflection: 0.511, muffler: { chamberLength: 0.47, feedback: -0.37, damping: 1213, amount: 0.15 }, outletReflection: -0.365, outletDamping: 2075, radiationHp: 74, gain: 1.6, open: 3.09, steepen: 0.61, bark: [[130, 0.8, 0.11], [330, 0.8, 0.37], [850, 0.8, -0.17], [2200, 0.8, -0.1]] },
  combustion: { exhaustOpenDeg: 282, cylSpread: 0.03, variance: 0.07, ragged: 2.97, turbulence: 0.5, jitterDeg: 1.83 },
  intake: { gain: 0.22, airboxLp: 1900 },
  drivetrain: {
    gearRatios: [3.82, 2.20, 1.52, 1.22, 1.02, 0.84], finalDrive: 3.44, wheelRadius: 0.318, mass: 1295, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 520, efficiency: 0.92, shiftTime: 0.24, brakeForce: 13500
  },
  cabin: { seed: 8288 }
}, BOXER);
