import { defineEngine } from './schema.js';
import { I6 } from './layouts.js';

/*
 * Opala Comodoro 4.1. GM 250, seis em linha 4.1 (4093 cm3) de sete mancais, comando no bloco e
 * carburador. 118 cv a 4000 e 28 kgfm a 2000. Ordem 1-5-3-6-2-4.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (quatro gravacoes de Opala 4.1).
 */
export const opala41 = defineEngine({
  id: 'gm-opala-41',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Opala Comodoro 4.1',
  spec: 'GM 250 4.1',
  role: 'Chevrolet, 1982',
  label: 'Opala Comodoro 4.1',
  description: 'O seis em linha mais querido do Brasil: 4.1 de bloco de ferro, carburado, 28 kgfm já a 2000 giros. Ronco grosso e redondo, sem pressa nenhuma.',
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
    idleRpm: 680, limiterRpm: 4900, inertia: 0.34, idleHunt: 0.05,
    torqueCurve: [[0, 101], [700, 241], [1100, 268], [1700, 294], [2000, 300], [2400, 295], [3200, 276], [4000, 250], [4900, 182], [5700, 69]],
    fric0: 10, fric1: 0.006, fric2: 3.6e-7
  },
  combustion: { exhaustOpenDeg: 320, turbulence: 0.101 },
  exhaust: { open: 0.27, steepen: 0, mainPipeLength: 2.72, damping: 900, runnerDamping: 8836, outletDamping: 1294, cylinderReflection: 0.649, outletReflection: -0.3, radiationHp: 45, muffler: { chamberLength: 0.69, damping: 1321, amount: 0.14 }, bark: [[186, 1.6, -0.6], [412, 1.6, -0.85], [683, 1.4, -0.67], [1431, 1.1, -0.74]], flowNoise: 0.022 },
  intake: { gain: 0.21, air: 0.316 },
  mechanical: { tickLevel: 0.018 },
  drivetrain: {
    gearRatios: [3.07, 2.02, 1.39, 1], finalDrive: 3.08, wheelRadius: 0.315, mass: 1210, dragArea: 0.86,
    clutchCapacity: 480, efficiency: 0.91, shiftTime: 0.34, brakeForce: 10400
  },
  mix: { master: 1.31 },
  synth: { growl: 1.5, airNoise: 0.111, idle: 1.13 },
  cabin: { seed: 61982 }
}, I6);
