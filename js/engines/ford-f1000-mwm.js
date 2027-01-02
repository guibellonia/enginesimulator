import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * F-1000 diesel. MWM D229-4, quatro em linha 3.9 diesel aspirado de injecao direta, bomba
 * mecanica. Fontes dao de 83 a 92 cv; aqui 86 cv a 3000 e 25,3 kgfm a 1600.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (duas gravacoes de F-1000 com MWM 229).
 */
export const f1000Mwm = defineEngine({
  id: 'ford-f1000-mwm',
  brand: 'Ford',
  group: 'Brasileiros',
  car: 'F-1000 diesel',
  spec: 'MWM D229-4 3.9',
  role: 'Ford, 1985',
  label: 'F-1000 MWM 3.9 diesel',
  description: 'A picape de fazenda com o MWM 229 de quatro cilindros: 3.9 aspirado, 86 cv e bomba mecânica. Bate feito trator e não para nunca.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.377, power: 0.72 },
    { fireAngle: 540, runner: 0.404, power: 1.06 },
    { fireAngle: 180, runner: 0.452, power: 1.28 },
    { fireAngle: 360, runner: 0.456, power: 1.25 }
  ],
  engine: {
    fuel: 'diesel', stallRpm: 300, catchRpm: 160, governorDroop: 280, enrichTime: 1.6, dfcoBand: 300, idleRpm: 720, limiterRpm: 3000, inertia: 0.75,
    torqueCurve: [[0, 104], [700, 248], [1100, 280], [1600, 303], [2400, 303], [3000, 295], [3450, 179]],
    fric0: 18, fric1: 0.013, fric2: 0.0000014, pump: 0.0050, idleAirBase: 0.062, idleKp: 1.70, idleKi: 1.10, starterTorque: 330, starterMaxRpm: 260
  },
  diesel: {   // a mesma batida crua do OM 352, com menos cilindros e um pouco mais aguda
    gain: 0.37, hoodHz: 2600, pilots: [], riseMs: 0.14, knockIdle: 1.25, knockLoad: 0.66, variance: 0.10, cylSpread: 0.14,
    modes: [[590, 8, 1.15], [770, 10, 1.05], [960, 13, 1.10], [1390, 13, 0.95], [1660, 14, 0.85], [2040, 15, 0.60], [2690, 15, 0.42], [3670, 17, 0.26], [4990, 18, 0.16], [7200, 20, 0.10]],
    hissLevel: 0.16, hissMs: 2.4, hissHz: 3000, rattle: 0.09, rattleHz: 1800, injectorLevel: 0.07, injectorHz: 3900, pumpEvery: 2, pumpLevel: 0.11
  },
  combustion: { exhaustOpenDeg: 294, turbulence: 0.035, variance: 0.06, motoringLevel: 0.42 },
  exhaust: { open: 0.09, steepen: 1.81, mainPipeLength: 2.39, damping: 6740, runnerDamping: 8158, outletDamping: 2243, cylinderReflection: 0.504, outletReflection: -0.3, radiationHp: 45, muffler: { chamberLength: 0.41, damping: 626, amount: 0.08 }, bark: [[122, 1.6, 1.29], [210, 1.6, -0.85], [862, 1.4, 0.34], [2481, 1.1, -0.28]], flowNoise: 0.013 },
  intake: { gain: 0.03, air: 0.173 },
  mechanical: { tickLevel: 0.024 },
  drivetrain: {
    gearRatios: [4.95, 2.6, 1.53, 1], finalDrive: 3.31, wheelRadius: 0.365, mass: 2080, dragArea: 1.35,
    clutchCapacity: 600, efficiency: 0.91, shiftTime: 0.5, brakeForce: 17900
  },
  mix: { master: 1.42, block: 0.6, mech: 0.3, knock: 0.8 },
  synth: { airNoise: 0.035, hfGain: 0.025, growl: 0, idle: 0.83 },
  cabin: { seed: 42290 }
}, I4);
