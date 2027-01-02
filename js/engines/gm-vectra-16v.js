import { defineEngine } from './schema.js';
import { vectra8v } from './gm-vectra-8v.js';

/*
 * Vectra B CD 2.0 16v: o mesmo bloco Familia II com cabecote de dois
 * comandos, 141 cv a 5800 e 188 Nm a 4000. Respira melhor em cima, tem
 * coletor mais longo e a admissao aparece. Rotacoes de pico aproximadas.
 *
 * Timbre calibrado por 5 gravacoes (ordens do virabrequim e brilho, giro a giro).
 */
export const vectra16v = defineEngine({
  id: 'gm-vectra-16v',
  brand: 'Chevrolet',
  group: 'Brasileiros',
  car: 'Vectra B 2.0 16v',
  spec: 'GM Família II 2.0 16v',
  role: 'Chevrolet, 1998',
  label: 'Vectra 1998 2.0 16v',
  description: 'O bloco do 8v com cabeçote de 16 válvulas: 141 cv. Mais liso na lenta, mais fôlego acima de 4000 e a admissão roncando junto.',
  cylinders: [
    { fireAngle: 0, runner: 1.6, bank: 0, power: 0.77 },
    { fireAngle: 540, runner: 0.14, bank: 0, power: 1.07 },
    { fireAngle: 180, runner: 0.795, bank: 0, power: 1.4 },
    { fireAngle: 360, runner: 0.496, bank: 0, power: 0.76 }
  ],
  engine: {
    idleRpm: 820, limiterRpm: 6500, inertia: 0.18,
    torqueCurve: [[0, 48], [700, 127], [1100, 149], [1700, 168], [2400, 190], [3200, 210], [4000, 221], [4800, 224], [5800, 219], [6500, 188], [7200, 130]],
    fric1: 0.0046
  },
  combustion: { exhaustOpenDeg: 285, variance: 0.045, jitterDeg: 0.8, cylSpread: 0.03, turbulence: 0.34 },
  exhaust: { mainPipeLength: 3.12, damping: 3000, muffler: { chamberLength: 0.79, feedback: -0.42, damping: 700, amount: 0.9 }, outletDamping: 2717, radiationHp: 180, open: 0.82, gain: 0.89, runnerDamping: 5299, steepen: 0.14, cylinderReflection: 0.668, outletReflection: -0.502, bark: [[102, 3.7, -0.14], [274, 2.6, -0.72], [570, 0.6, -0.72], [2761, 0.6, -0.42], [2160, 0.7, -0.56]] },
  intake: { openDeg: 190, plenumHz: 118, hornHz: 1400, airboxLp: 1750, gain: 1.27 },
  mechanical: { tickHz: 2650, tickLevel: 0.12, tickDecayMs: 0.34, blockGain: 0.2 },
  synth: { growl: 0, leveling: 0.72, idle: 1.6 },
  mix: { master: 1.37, turbo: 0.99, whine: 0.87, mech: 0.37 },
  cabin: { lowpassHz: 3300, seed: 19981 }
}, vectra8v);
