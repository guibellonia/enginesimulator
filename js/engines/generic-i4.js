import { defineEngine } from './schema.js';

/*
 * Motor generico: quatro cilindros em linha, 2.0 L, aspirado, quatro tempos.
 * Ordem de ignicao 1-3-4-2, ou seja, os angulos 0 / 180 / 360 / 540 graus
 * pertencem, nesta ordem, aos cilindros 1, 3, 4 e 2. Os primarios internos
 * (2 e 3) sao um pouco mais curtos que os externos (1 e 4), como num coletor
 * 4-2-1 real: essa assimetria e o que evita o som "metronomico".
 */
export const genericI4 = defineEngine({
  id: 'generic-i4',
  brand: 'Genérico',
  group: 'De rua',
  car: 'Quatro cilindros genérico',
  spec: '2.0 aspirado',
  label: 'Genérico 2.0, 4 cilindros',
  description: 'Aspirado, quatro tempos, ordem 1-3-4-2, coletor 4-2-1 e abafador de câmara única.',

  cylinders: [
    { fireAngle: 0, runner: 0.68 },   // cilindro 1 (externo)
    { fireAngle: 540, runner: 0.61 }, // cilindro 2 (interno)
    { fireAngle: 180, runner: 0.61 }, // cilindro 3 (interno)
    { fireAngle: 360, runner: 0.68 }  // cilindro 4 (externo)
  ],

  engine: {
    idleRpm: 820,
    limiterRpm: 6600,
    inertia: 0.25
  },

  exhaust: {
    mainPipeLength: 1.70,
    muffler: { chamberLength: 0.35, amount: 0.75 }
  },

  cabin: {
    wet: 0.39, lengthMs: 300, buildMs: 8, t60Ms: 170, lowpassHz: 3300,
    resonances: [[100, 3.2, 1.00], [200, 2.8, 0.70], [380, 2.2, 0.44], [760, 1.8, 0.25], [1420, 1.5, 0.11]],
    taps: [[0.0, 1.00], [2.4, -0.42], [5.6, 0.30], [9.2, -0.20], [14.6, 0.13]],
    seed: 11001
  }
});
