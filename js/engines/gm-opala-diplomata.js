import { defineEngine } from './schema.js';
import { I6 } from './layouts.js';

/*
 * Opala Diplomata SE. O 250-S do fim da linha, com tuchos mecanicos e cinco marchas. Fontes dao de
 * 118 a 121 cv e de 28 a 29 kgfm. Mesmo bloco do Comodoro, linha mais abafada.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (quatro gravacoes de Opala 4.1).
 */
export const opalaDiplomata = defineEngine({
  id: 'gm-opala-diplomata',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Opala Diplomata SE',
  spec: 'GM 250-S 4.1',
  role: 'Chevrolet, 1990',
  label: 'Opala Diplomata 4.1/S',
  description: 'O mesmo 4.1 do Comodoro no Opala de luxo, com cinco marchas e escape mais comprido. O ronco é igual, só que mais educado.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.458, power: 0.72 },
    { fireAngle: 480, runner: 0.549, power: 1.28 },
    { fireAngle: 240, runner: 0.518, power: 1.28 },
    { fireAngle: 600, runner: 0.35, power: 0.72 },
    { fireAngle: 120, runner: 0.445, power: 0.72 },
    { fireAngle: 360, runner: 0.453, power: 0.77 }
  ],
  engine: {
    idleRpm: 700, limiterRpm: 5000, inertia: 0.34, idleHunt: 0.05,
    torqueCurve: [[0, 105], [700, 249], [1100, 277], [1700, 304], [2000, 309], [2400, 305], [3200, 285], [3800, 265], [5000, 146], [5800, 72]],
    fric0: 10, fric1: 0.006, fric2: 3.6e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.101 },
  exhaust: { open: 0.27, steepen: 0, mainPipeLength: 3.3, damping: 900, runnerDamping: 8836, outletDamping: 1294, cylinderReflection: 0.649, outletReflection: -0.3, radiationHp: 45, muffler: { chamberLength: 0.69, damping: 1321, amount: 0.14 }, bark: [[186, 1.6, -0.6], [412, 1.6, -0.85], [683, 1.4, -0.67], [1431, 1.1, -0.74]], flowNoise: 0.022 },
  intake: { gain: 0.21, air: 0.316 },
  mechanical: { tickLevel: 0.018 },
  drivetrain: {
    gearRatios: [3.4, 2.16, 1.38, 1, 0.84], finalDrive: 3.08, wheelRadius: 0.318, mass: 1332, dragArea: 0.84,
    clutchCapacity: 500, efficiency: 0.91, shiftTime: 0.34, brakeForce: 11500
  },
  mix: { master: 1.5 },
  synth: { growl: 1.5, airNoise: 0.111, idle: 0.79 },
  cabin: { seed: 61982 }
}, I6);
