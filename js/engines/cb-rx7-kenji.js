import { defineEngine } from './schema.js';
import { rx7Bridge } from './mw-rx7-bridge.js';

/*
 * Mazda RX-7 FD do Kenji, NFS Carbon. 13B-REW com o par de turbinas e as
 * janelas laterais de rua, uns 400 cv (preparo estimado). Parte do bridge
 * port: a lenta fica quase lisa, a pressao chega antes e o escape e menor.
 *
 * Cada face do rotor so queima a cada tres voltas do eixo, e as tres nunca
 * sao iguais. Dai a ordem 2/3, a mais forte de todas em giro alto nas
 * gravacoes. Ver `combustion.faces`.
 *
 * Timbre calibrado por 4 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const rx7Kenji = defineEngine({
  id: 'cb-rx7-kenji',
  brand: 'Mazda',
  group: 'Carbon',
  car: 'Mazda RX-7 FD',
  spec: '13B-REW 1.3 biturbo',
  role: 'Kenji, NFS Carbon',
  label: 'RX-7 do Kenji',
  description: 'O rotativo de dois rotores com janelas de rua e biturbo sequencial. Lenta quase lisa e um zumbido encorpado que vira serra elétrica até 8400.',
  noCat: true,
  cylinders: [
    { fireAngle: 0, runner: 0.193, bank: 0, power: 0.92 },
    { fireAngle: 180, runner: 0.18, bank: 0, power: 1.08 }
  ],
  engine: {
    idleRpm: 850, limiterRpm: 8400, idleHunt: 0.05, idleAirBase: 0.054,
    torqueCurve: [[0, 50], [700, 110], [1100, 145], [1700, 175], [2400, 200], [3200, 218], [4000, 230], [5200, 240], [5600, 240], [6400, 234], [7000, 227], [8000, 198], [8400, 183], [9200, 120]]
  },
  turbo: {
    spoolRpm: 2300, fullRpm: 4300, spoolTime: 0.62, torqueGain: 2.0, maxBoost: 1.10, count: 2, rotorRpm: 155000, whistleHz: 11200, whistleLevel: 0.46,
    bovMode: 'valve', bovLevel: 0.72, bovTime: 0.60, exhaustTransmit: 0.88, exhaustLp: 2436
  },
  combustion: { exhaustOpenDeg: 196, turbulence: 0.45, lopeVariance: 0.22, lopeMisfire: 0.03, jitterDeg: 1.1, cylSpread: 0.03, faces: [[1.35, 0.65, 1.14], [0.45, 1.55, 0.97]] },
  exhaust: { open: 0.46, mainPipeLength: 2.03, damping: 1599, muffler: { chamberLength: 0.79, feedback: -0.3, damping: 6000, amount: 0.02 }, outletDamping: 2652, gain: 0.79, bark: [[102, 1.4, 0.68], [1200, 1.5, -0.72], [2468, 0.6, 0.38], [2950, 0.9, 0.25]], runnerDamping: 9500, radiationHp: 38, steepen: 0.6, cylinderReflection: 0.633, outletReflection: -0.518 },
  ecu: { popIntensity: 0.8 },
  drivetrain: { gearRatios: [3.483, 2.015, 1.391, 1.000, 0.719], mass: 1290 },
  intake: { gain: 0.58, hornHz: 497 },
  mechanical: { blockGain: 1.01 },
  synth: { growl: 1.45 },
  mix: { master: 0.56, turbo: 1.08, mech: 0.49 },
  cabin: { seed: 13093 }
}, rx7Bridge);
