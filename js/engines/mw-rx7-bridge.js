import { defineEngine } from './schema.js';

/*
 * RX-7 com o 13B de dois rotores, janelas em "bridge port" e turbo.
 *
 * Um rotativo queima uma vez por volta do eixo em cada rotor: dois rotores,
 * uma queima a cada 180 graus, e o ciclo se fecha em 360. A janela de
 * escape abre de estalo, sem valvula para amaciar, por isso o som e
 * serrilhado e cheio de harmonicos. O bridge port abre a admissao cedo
 * demais para a lenta: o escape volta, a mistura falha, e nasce o "brap
 * brap". Nao ha valvulas nem comando, logo nao ha tique-taque.
 *
 * Cada face do rotor so queima a cada tres voltas do eixo, e as tres nunca
 * sao iguais. Dai a ordem 2/3, a mais forte de todas em giro alto nas
 * gravacoes. Ver `combustion.faces`.
 *
 * O "brap" NAO e falha sorteada. Medido num FD com bridge port e turbo T51R, a
 * lenta (1830 rpm) repete sempre a mesma conta de 14 queimas: uma forte, uma
 * que falha, quatro fortes, outra falha, uma forte, e seis mudas. Sao 4,3
 * batidas por segundo, e entre elas o medio cai uns 20 dB. Ver `brap`.
 *
 * Timbre calibrado pelo mesmo carro, na lenta e de 3000 a 5000 rpm; dali para
 * cima, por um RX-8 preparado.
 */
export const rx7Bridge = defineEngine({
  id: 'mw-rx7-bridge',
  brand: 'Mazda',
  group: 'Most Wanted',
  car: 'Mazda RX-7 bridge port',
  spec: '13B 1.3 turbo',
  role: 'NFS Most Wanted',
  noCat: true,
  label: 'RX-7 13B bridge port turbo',
  description: 'Rotativo de dois rotores com turbo, uma queima a cada 180 graus e corte a 9000 rpm. Na lenta, o "brap brap" do bridge port; em cima, o grito serrilhado do Wankel.',
  cylinders: [
    { fireAngle: 0, runner: 0.303, bank: 0, power: 0.89 },
    { fireAngle: 180, runner: 0.318, bank: 0, power: 1.11 }
  ],
  engine: {
    cycleDeg: 360, idleRpm: 1800, stallRpm: 480, catchRpm: 280, limiterRpm: 9000, inertia: 0.14, idleHunt: 0.05, limiterCutTime: 0.05,
    idleKp: 0.45, idleKi: 0.6,
    torqueCurve: [[0, 50], [800, 95], [1500, 130], [2500, 165], [3500, 195], [4500, 216], [5500, 226], [6500, 226], [7500, 214], [8500, 192], [9300, 150], [10000, 90]],
    fric0: 7, fric1: 0.0040, fric2: 2.6e-7, pump: 0.0058, idleAirBase: 0.062, starterTorque: 120, starterMaxRpm: 380
  },
  turbo: {
    enabled: true, spoolRpm: 3000, fullRpm: 4900, spoolTime: 0.80, blowdownTime: 0.26, torqueGain: 2.15, maxBoost: 1.30,
    rotorRpm: 135000, rotorIdle: 0.14, coastTime: 1.5, whooshLevel: 0.62, huffHz: 310, whistleHz: 10000, whistleLevel: 0.50, turbineLevel: 0.30,
    bovMode: 'flutter', bovLevel: 0.75, bovTime: 0.70, flutterTime: 1.30, flutterHz: 12, flutterLevel: 0.78, cooHz: 560,
    exhaustTransmit: 0.95, exhaustLp: 1786
  },
  combustion: { exhaustOpenDeg: 121, turbulence: 0.60, variance: 0.04, ragged: 0.8, cylSpread: 0.03, jitterDeg: 1.5, motoringLevel: 0.26, overrunLevel: 0.65, lopeVariance: 0, lopeMisfire: 0,
    brap: { name: 'Bridge port', fires: [1.60, 0.12, 1.30, 1.50, 1.28, 1.28, 0.15, 1.55, 0, 0, 0, 0, 0, 0], hold: 2.0, bite: 0.0, snap: 0.30, slip: 0.07, fade: 1500 },
    faces: [[0.94, 1.17, 0.83], [0.7, 1.61, 0.92]] },
  exhaust: {
    open: 0.3, steepen: 0.0956,
    gasSpeed: 560, mainPipeLength: 2.28, damping: 1500, runnerDamping: 9500, flowNoise: 0.12, cylinderReflection: 0.3,
    muffler: { chamberLength: 0.53, feedback: -0.3, damping: 6000, amount: 0.02 },
    outletReflection: -0.415, outletDamping: 1500, radiationHp: 35, gain: 0.72,
    // o oco do bridge port: um vale em 320 Hz e o corpo em 500. Acima de
    // 7000 rpm vale a medida de um RX-8 preparado, senao vira uma nota so
    bark: [[102, 1.3, 1.15], [320, 1.8, -0.36], [501, 1.8, 5.4], [1150, 1.0, 0.1]]
  },
  intake: { openDeg: 200, offsetDeg: 150, plenumHz: 125, plenumQ: 2.6, hornHz: 517, hornQ: 1.8, airboxLp: 2200, gain: 0.11 },
  mechanical: {
    blockResonances: [[190, 2.4, 1.00], [450, 2.8, 0.50], [920, 3.1, 0.26], [1700, 3.4, 0.10]],
    blockGain: 0.63, rumbleHz: 140, rumbleLevel: 0.16, tickHz: 2600, tickLevel: 0.0, tickDecayMs: 0.3
  },
  backfire: { level: 2.8, decayMs: 3.0, overrunChance: 0.24 },
  ecu: { backfireMode: 'overrun', popIntensity: 1.0, twoStepRpm: 5500, threeStepRpm: 7200 },
  starter: { whineHz: 1700, whineLevel: 0.50, grindHz: 255, grindLevel: 0.50, maxRpm: 420 },
  drivetrain: {
    gearRatios: [3.483, 2.015, 1.391, 1.000, 0.806], finalDrive: 4.10, wheelRadius: 0.315, mass: 1240, dragArea: 0.56,
    rollResist: 0.014, clutchCapacity: 720, efficiency: 0.91, shiftTime: 0.22, brakeForce: 13000
  },
  synth: { airNoise: 0.50, hfGain: 0.03, leveling: 0.45, growl: 1.18 },
  mix: { master: 0.74, exhaust: 1.0, intake: 0.16, block: 0.30, mech: 0.34, turbo: 0.74, knock: 0, whine: 0 },
  cabin: {
    wet: 0.46, lengthMs: 280, buildMs: 7, t60Ms: 165, lowpassHz: 3200,
    resonances: [[105, 3.2, 1.00], [212, 2.8, 0.76], [420, 2.2, 0.54], [860, 1.8, 0.36], [1650, 1.5, 0.19]],
    taps: [[0.0, 1.00], [2.2, -0.41], [5.0, 0.30], [8.5, -0.20], [13.4, 0.13]], seed: 13063   // a 13007 abria um buraco em 290 Hz, a nota principal no corte
  }
});
