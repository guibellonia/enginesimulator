import { defineEngine } from './schema.js';

/*
 * Mercedes-Benz OM 352 - seis em linha 5.7 L ASPIRADO, injecao direta com
 * bomba mecanica. O motor do caminhao 1113. Referencia: 97 x 128 mm,
 * taxa 16:1, 130 cv a 2800 rpm, marcha lenta por volta de 700 rpm.
 * O torque (~36 kgfm) e a ordem 1-5-3-6-2-4 sao os usuais de um seis em
 * linha desse porte: nao achei a ficha de fabrica para confirmar.
 *
 * Sem turbo nao ha nada entre os pulsos e o ouvinte: nem turbina para
 * alisar o escape, nem assobio para cobrir a batida. E o diesel cru -
 * martelada, chocalho de engrenagem e escapamento direto. Sem pressao no
 * coletor o ar entra mais frio e o combustivel demora mais para acender,
 * entao ele bate forte ate em carga.
 */
export const om352 = defineEngine({
  id: 'mb-om352',
  brand: 'Mercedes-Benz',
  group: 'Diesel',
  car: 'Mercedes 1113',
  spec: 'OM 352 5.7 aspirado',
  role: 'Mercedes-Benz, 1970',
  noCat: true,
  label: 'Mercedes OM 352 (caminhão 1113)',
  description: 'Seis em linha 5.7 aspirado, bomba injetora mecânica, 130 cv. O diesel antigo: batida crua, chocalho de engrenagens e escapamento direto.',

  cylinders: [
    { fireAngle: 0, runner: 0.52 },   // cil 1
    { fireAngle: 480, runner: 0.45 }, // cil 2
    { fireAngle: 240, runner: 0.40 }, // cil 3
    { fireAngle: 600, runner: 0.40 }, // cil 4
    { fireAngle: 120, runner: 0.45 }, // cil 5
    { fireAngle: 360, runner: 0.52 }  // cil 6
  ],

  engine: {
    fuel: 'diesel',
    idleRpm: 700,
    stallRpm: 300,
    catchRpm: 160,
    limiterRpm: 2800,
    governorDroop: 280,
    inertia: 1.20,
    enrichTime: 1.8,
    dfcoBand: 300,

    torqueCurve: [
      [0, 230], [700, 370], [1100, 410], [1600, 428], [2000, 418],
      [2500, 390], [2800, 365], [3300, 200]
    ],
    fric0: 26.0,
    fric1: 0.0170,
    fric2: 1.8e-6,
    pump: 0.0050,

    idleAirBase: 0.062,
    idleKp: 1.70,
    idleKi: 1.10,
    idleHunt: 0.05,         // governador mecanico: a lenta passeia um pouco
    starterTorque: 460,
    starterMaxRpm: 250
  },

  diesel: {
    gain: 0.46,
    hoodHz: 2900,
    pilots: [],
    riseMs: 0.13,           // o degrau mais seco dos quatro
    knockIdle: 1.30,
    knockLoad: 0.90,        // aspirado: bate ate puxando
    variance: 0.10,
    cylSpread: 0.14,        // bico cansado, cada cilindro num tom
    modes: [
      [539, 8, 1.18], [703, 10, 1.06], [878, 13, 1.18], [1277, 13, 1.00], [1523, 14, 0.93],
      [1875, 15, 0.65], [2472, 15, 0.45], [3375, 17, 0.27], [3796, 17, 0.28], [4593, 18, 0.19], [6843, 20, 0.12]
    ],
    hissLevel: 0.18,
    hissMs: 2.4,
    hissHz: 3000,
    rattle: 0.10,
    rattleHz: 1700,
    injectorLevel: 0.08,
    injectorHz: 3800,
    pumpEvery: 2,
    pumpLevel: 0.12
  },

  combustion: {
    exhaustOpenDeg: 228,
    turbulence: 0.16,
    variance: 0.065,
    jitterDeg: 1.0,
    motoringLevel: 0.42
  },

  exhaust: {
    gasSpeed: 450,
    mainPipeLength: 2.60,
    damping: 2700,
    runnerDamping: 3900,
    flowNoise: 0.08,
    muffler: { chamberLength: 0.60, feedback: -0.42, damping: 1200, amount: 0.60 },
    outletDamping: 2100,
    radiationHp: 58,
    gain: 2.29
  },

  intake: { openDeg: 200, plenumHz: 90, plenumQ: 2.8, hornHz: 380, hornQ: 2.0, airboxLp: 1300, gain: 0.45 },

  mechanical: {
    blockResonances: [[105, 2.3, 1.00], [250, 2.7, 0.78], [510, 3.0, 0.48], [1050, 3.4, 0.24]],
    blockGain: 0.65,
    rumbleHz: 110,
    rumbleLevel: 0.30,
    tickHz: 1950,
    tickQ: 3.8,
    tickLevel: 0.07,
    tickDecayMs: 0.42
  },

  starter: { whineHz: 900, whineLevel: 0.50, grindHz: 170, grindLevel: 0.70, maxRpm: 280 },

  drivetrain: {
    gearRatios: [8.02, 4.77, 2.75, 1.66, 1.00],
    finalDrive: 4.88,
    wheelRadius: 0.505,
    mass: 7000,
    dragArea: 4.2,
    rollResist: 0.009,
    clutchCapacity: 720,
    efficiency: 0.90,
    shiftTime: 0.60,
    brakeForce: 42000
  },

  mix: { master: 1.05, exhaust: 1.0, intake: 0.45, block: 0.60, mech: 0.34, turbo: 0.0, knock: 0.80 },
  synth: { airNoise: 0.18, hfGain: 0.025, leveling: 0.45 },

  cabin: {
    wet: 0.31, lengthMs: 320, buildMs: 8, t60Ms: 180, lowpassHz: 4200,
    resonances: [[88, 3.3, 1.00], [180, 2.9, 0.76], [365, 2.3, 0.50], [780, 1.9, 0.34], [1550, 1.6, 0.18]],
    taps: [[0.0, 1.00], [2.7, -0.42], [6.0, 0.30], [9.9, -0.20], [15.4, 0.13]],
    seed: 11130
  }
});
