import { defineEngine } from './schema.js';
import { supra800 } from './mw-supra-800.js';

/*
 * Supra laranja do Brian, Velozes e Furiosos (2001). 2JZ-GTE com uma turbina
 * Turbonetics T-66 no lugar do par original; as medicoes publicadas do carro
 * ficam entre 544 e 569 cv sem nitro. Parte do 2JZ de 800 cv: turbina menor,
 * que acorda antes, valvula de alivio na linha e escape menos aberto.
 *
 * Timbre calibrado por 3 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const supraBrian = defineEngine({
  id: 'vf-supra-brian',
  brand: 'Toyota',
  group: 'Velozes e Furiosos',
  car: 'Toyota Supra laranja',
  spec: '2JZ-GTE 3.0, turbina T-66',
  role: 'Brian, Velozes e Furiosos',
  label: 'Supra laranja do Brian',
  description: 'O carro de dez segundos: 2JZ com uma T-66 e uns 545 cv sem contar o nitro. Enche mais cedo que o de 800 cv e solta a válvula de alívio nas trocas.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.424, bank: 0, power: 1.19 },
    { fireAngle: 480, runner: 0.47, bank: 0, power: 0.96 },
    { fireAngle: 240, runner: 0.528, bank: 0, power: 1.05 },
    { fireAngle: 600, runner: 0.546, bank: 0, power: 0.99 },
    { fireAngle: 120, runner: 0.453, bank: 0, power: 0.94 },
    { fireAngle: 360, runner: 0.463, bank: 0, power: 0.88 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 7600, idleHunt: 0.04,
    torqueCurve: [[0, 80], [700, 180], [1100, 220], [1700, 255], [2400, 280], [3200, 298], [4000, 304], [5000, 306], [5600, 304], [6400, 290], [6800, 280], [7600, 235], [8400, 160]]
  },
  turbo: {
    spoolRpm: 3000, fullRpm: 4800, spoolTime: 0.90, torqueGain: 2.25, maxBoost: 1.45, rotorRpm: 128000,
    whistleHz: 9800, whistleLevel: 0.55, whooshLevel: 0.62, bovMode: 'valve', bovLevel: 0.80, bovTime: 0.75, exhaustTransmit: 0.76, exhaustLp: 972
  },
  combustion: { lopeVariance: 0.12, lopeMisfire: 0.01, exhaustOpenDeg: 238, cylSpread: 0.03 },
  exhaust: { open: 0.01, muffler: { chamberLength: 0.2, feedback: -0.36, damping: 2856, amount: 0.21 }, gain: 1.41, mainPipeLength: 2.58, damping: 2953, runnerDamping: 4859, outletDamping: 4593, radiationHp: 94, steepen: 1.7, cylinderReflection: 0.523, outletReflection: -0.269, bark: [[121, 1.5, 0.67], [276, 1.2, 0.61], [666, 1.6, -0.47], [1307, 3.1, 0.41], [3597, 1.5, 0.13]] },
  ecu: { backfireMode: 'overrun', popIntensity: 0.7, twoStepRpm: 4600, threeStepRpm: 6400 },
  intake: { gain: 0.53, hornHz: 379 },
  mechanical: { blockGain: 1.2 },
  synth: { growl: 1.47 },
  mix: { master: 1.09, turbo: 0.6, mech: 0.24 },
  cabin: { seed: 10001 }
}, supra800);
