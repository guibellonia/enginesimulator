import { defineEngine } from './schema.js';
import { I4 } from './layouts.js';

/*
 * up! TSI Pepper. VW EA211 1.0 TSI, tres em linha turbo de injecao direta: 105 cv a 5000 e 16,8
 * kgfm a 1500 no alcool. Ordem 1-2-3, uma queima a cada 240 graus: a nota mora
 * na ordem 1,5.
 * Relacoes de marcha aproximadas.
 *
 * Timbre calibrado por gravacao (up! GTI e up! TSI de 0 a 100).
 */
export const upTsi = defineEngine({
  id: 'vw-up-tsi',
  brand: 'Volkswagen',
  group: 'Brasileiros',
  car: 'up! TSI Pepper',
  spec: 'EA211 1.0 TSI',
  role: 'Volkswagen, 2018',
  label: 'up! TSI 1.0 turbo',
  description: 'Três cilindros, mil cilindradas e turbo: 105 cv em uma tonelada. Ronco manco e grosso que não combina com o tamanho, e empurra como carro grande.',
  cylinders: [
    { fireAngle: 0, runner: 0.368, power: 1.02 },
    { fireAngle: 240, runner: 0.548, power: 0.8 },
    { fireAngle: 480, runner: 0.503, power: 0.78 }
  ],
  engine: {
    idleRpm: 820, limiterRpm: 6400, inertia: 0.1,
    torqueCurve: [[0, 35], [700, 83], [1100, 91], [1500, 94], [2400, 98], [3200, 101], [4000, 101], [5000, 98], [5600, 86], [6400, 64], [7200, 29]],
    fric0: 5.5, fric1: 0.0036, fric2: 2.4e-7
  },
  turbo: {
    enabled: true, spoolRpm: 1050, fullRpm: 1650, spoolTime: 0.36, blowdownTime: 0.28, torqueGain: 1.85, maxBoost: 1.2,
    rotorRpm: 205000, rotorIdle: 0.14, coastTime: 1.2, whooshLevel: 0.42, huffHz: 345, whistleHz: 13200, whistleLevel: 0.46, turbineLevel: 0.24,
    bovMode: 'valve', bovLevel: 0.62, bovTime: 0.55, flutterTime: 1.1, flutterHz: 13, flutterLevel: 0.70, cooHz: 600,
    exhaustTransmit: 0.76, exhaustLp: 1600
  },
  combustion: { exhaustOpenDeg: 316, turbulence: 0.128 },
  exhaust: { open: 0.44, steepen: 1.18, mainPipeLength: 2.32, damping: 2178, runnerDamping: 8140, outletDamping: 1301, cylinderReflection: 0.611, outletReflection: -0.3, radiationHp: 45, muffler: { chamberLength: 0.49, damping: 777, amount: 0.43 }, bark: [[146, 1.6, 2.5], [268, 1.6, -0.85], [907, 1.4, -0.18], [1545, 1.1, 0.42]], flowNoise: 0.026 },
  intake: { gain: 0.28, air: 0.377 },
  mechanical: { tickLevel: 0.047 },
  backfire: { level: 2.4, decayMs: 3, overrunChance: 0.12 },
  drivetrain: {
    gearRatios: [3.77, 1.95, 1.28, 0.93, 0.74], finalDrive: 3.63, wheelRadius: 0.288, mass: 1000, dragArea: 0.6,
    clutchCapacity: 290, efficiency: 0.91, shiftTime: 0.3, brakeForce: 8600
  },
  mix: { turbo: 0.5, master: 0.87 },
  synth: { growl: 0.41, airNoise: 0.132, idle: 2 },
  cabin: { seed: 32018 }
}, I4);
