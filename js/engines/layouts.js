/*
 * layouts.js - o que se repete entre motores da mesma arquitetura.
 *
 *   fire([1, 5, 3, 6, 2, 4], runner)   ordem de ignicao -> lista de cilindros
 *   I4, I6, V6, V8, V12, BOXER         ponto de partida de cada arquitetura
 *
 * defineEngine(perfil, V6) aplica a familia por baixo do perfil. Um motor
 * tambem serve de familia: o G35 parte do 350Z e so diz o que muda.
 */

/**
 * runner: comprimento do primario, funcao do numero do cilindro.
 * bank  : bancada de cada cilindro (0 ou 1). angles: so para queima desigual.
 */
export function fire(order, runner, { bank = () => 0, angles } = {}) {
  const out = [];
  order.forEach((n, k) => { out[n - 1] = { fireAngle: angles ? angles[k] : k * 720 / order.length, runner: runner(n), bank: bank(n) }; });
  return out;
}
/** numeracao mais comum: impares de um lado, pares do outro */
export const oddEven = (n) => (n % 2 ? 0 : 1);
/** numeracao corrida: primeira metade numa bancada, segunda na outra */
export const halves = (total) => (n) => (n <= total / 2 ? 0 : 1);

/* Quatro em linha de carro nacional: coletor de ferro, linha longa e bem
   abafada. Nas gravacoes a ordem 2 manda sozinha, e a 4 vem atras. */
export const I4 = {
  engine: { idleRpm: 850, inertia: 0.17, idleAirBase: 0.044, starterTorque: 100, starterMaxRpm: 340 },
  combustion: { exhaustOpenDeg: 260, turbulence: 0.34, variance: 0.035, jitterDeg: 0.6, motoringLevel: 0.30, overrunLevel: 0.54, cylSpread: 0.03 },
  exhaust: {
    gasSpeed: 480, mainPipeLength: 2.40, damping: 2600, runnerDamping: 5600, flowNoise: 0.07, open: 0.3, steepen: 1.6, cylinderReflection: 0.55,
    muffler: { chamberLength: 0.70, feedback: -0.42, damping: 950, amount: 0.50 },
    outletReflection: -0.50, outletDamping: 2300, radiationHp: 84, gain: 1.3
  },
  intake: { openDeg: 190, plenumHz: 108, plenumQ: 2.7, hornHz: 470, hornQ: 1.9, airboxLp: 1500, gain: 0.16 },
  mechanical: {
    blockResonances: [[175, 2.4, 1.00], [400, 2.8, 0.58], [840, 3.1, 0.32], [1600, 3.4, 0.15]],
    blockGain: 0.55, rumbleHz: 130, rumbleLevel: 0.18, tickHz: 2250, tickQ: 3.6, tickLevel: 0.10, tickDecayMs: 0.38
  },
  starter: { whineHz: 1650, whineLevel: 0.50, grindHz: 250, grindLevel: 0.54, maxRpm: 410 },
  mix: { master: 1.15, exhaust: 1.0, intake: 0.42, block: 0.5, mech: 0.30, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 0.5 },
  cabin: {
    wet: 0.40, lengthMs: 310, buildMs: 8, t60Ms: 180, lowpassHz: 3200,
    resonances: [[96, 3.2, 1.00], [190, 2.8, 0.70], [365, 2.2, 0.45], [735, 1.8, 0.26], [1380, 1.5, 0.11]],
    taps: [[0.0, 1.00], [2.5, -0.42], [5.7, 0.30], [9.5, -0.20], [14.8, 0.13]], seed: 41000
  }
};

/* Seis em linha de carro grande: uma queima a cada 120 graus, tudo na ordem 3. */
export const I6 = {
  engine: { idleRpm: 740, stallRpm: 320, catchRpm: 260, inertia: 0.30, idleAirBase: 0.046, starterTorque: 190, starterMaxRpm: 350 },
  combustion: { exhaustOpenDeg: 245, turbulence: 0.32, variance: 0.035, jitterDeg: 0.6, motoringLevel: 0.30, overrunLevel: 0.50, cylSpread: 0.03 },
  exhaust: {
    gasSpeed: 485, mainPipeLength: 2.75, damping: 2800, runnerDamping: 5400, flowNoise: 0.07, open: 0.3, steepen: 1.4, cylinderReflection: 0.58,
    muffler: { chamberLength: 0.60, feedback: -0.40, damping: 1000, amount: 0.46 },
    outletReflection: -0.52, outletDamping: 2400, radiationHp: 70, gain: 1.35
  },
  intake: { openDeg: 190, plenumHz: 92, plenumQ: 2.8, hornHz: 430, hornQ: 2.0, airboxLp: 1500, gain: 0.18 },
  mechanical: {
    blockResonances: [[135, 2.3, 1.00], [325, 2.7, 0.60], [690, 3.0, 0.32], [1350, 3.3, 0.15]],
    blockGain: 0.55, rumbleHz: 115, rumbleLevel: 0.18, tickHz: 2150, tickQ: 3.6, tickLevel: 0.10, tickDecayMs: 0.40
  },
  starter: { whineHz: 1450, whineLevel: 0.50, grindHz: 225, grindLevel: 0.58, maxRpm: 390 },
  mix: { master: 1.15, exhaust: 1.0, intake: 0.42, block: 0.5, mech: 0.28, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 0.7 },
  cabin: {
    wet: 0.41, lengthMs: 340, buildMs: 10, t60Ms: 205, lowpassHz: 3300,
    resonances: [[82, 3.4, 1.00], [165, 2.9, 0.74], [320, 2.3, 0.48], [640, 1.9, 0.28], [1220, 1.5, 0.13]],
    taps: [[0.0, 1.00], [3.0, -0.44], [6.7, 0.31], [11.0, -0.22], [17.0, 0.14]], seed: 61000
  }
};

/* V6 de 60 graus aspirado. Cada bancada queima a cada 240 graus, o que daria
   uma ordem 1,5 forte de cada lado. Nas gravacoes ela fica 10 a 25 dB abaixo
   da ordem 3: as linhas se juntam antes da ponteira. Isto e so o ponto de
   partida; o timbre de cada V6 da lista veio de gravacao. */
export const V6 = {
  engine: { idleRpm: 740, stallRpm: 330, catchRpm: 270, inertia: 0.21, idleAirBase: 0.042, starterTorque: 150, starterMaxRpm: 360 },
  combustion: { exhaustOpenDeg: 236, turbulence: 0.36, variance: 0.05, jitterDeg: 0.8, motoringLevel: 0.30, overrunLevel: 0.50 },
  exhaust: {
    banks: 2, bankSpread: 0.12, gasSpeed: 510, mainPipeLength: 2.30, damping: 3500, runnerDamping: 5000, flowNoise: 0.08, cylinderReflection: 0.74,
    muffler: { chamberLength: 0.42, feedback: -0.40, damping: 1500, amount: 0.55 },
    outletReflection: -0.53, outletDamping: 2500, radiationHp: 74, gain: 1.5
  },
  intake: { openDeg: 200, plenumHz: 122, plenumQ: 2.5, hornHz: 590, hornQ: 1.7, airboxLp: 1800, gain: 0.45 },
  mechanical: {
    blockResonances: [[165, 2.3, 1.00], [385, 2.7, 0.56], [800, 3.0, 0.30], [1560, 3.4, 0.14]],
    blockGain: 0.55, rumbleHz: 130, rumbleLevel: 0.17, tickHz: 2600, tickLevel: 0.10, tickDecayMs: 0.35
  },
  backfire: { level: 2.2, decayMs: 3.2, overrunChance: 0.09 },
  starter: { whineHz: 1600, whineLevel: 0.50, grindHz: 245, grindLevel: 0.50, maxRpm: 400 },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.45, block: 0.5, mech: 0.27, turbo: 0, knock: 0, whine: 0 },
  cabin: {
    wet: 0.40, lengthMs: 310, buildMs: 9, t60Ms: 185, lowpassHz: 3600,
    resonances: [[95, 3.3, 1.00], [190, 2.8, 0.74], [370, 2.3, 0.50], [740, 1.9, 0.31], [1420, 1.5, 0.15]],
    taps: [[0.0, 1.00], [2.7, -0.43], [6.0, 0.31], [9.9, -0.21], [15.4, 0.13]], seed: 60060
  }
};

/* V8 americano de bloco grande: virabrequim cruzado, duas linhas, tudo grave. */
export const V8 = {
  engine: { idleRpm: 780, stallRpm: 340, catchRpm: 260, inertia: 0.46, idleAirBase: 0.050, idleKp: 0.6, starterTorque: 290, starterMaxRpm: 380 },
  combustion: { exhaustOpenDeg: 246, turbulence: 0.36, variance: 0.06, jitterDeg: 1.3, motoringLevel: 0.30, overrunLevel: 0.42 },
  exhaust: {
    open: 2.4, banks: 2, bankSpread: 0.16, gasSpeed: 495, mainPipeLength: 2.45, damping: 3300, runnerDamping: 5000, flowNoise: 0.08, cylinderReflection: 0.74,
    muffler: { chamberLength: 0.42, feedback: -0.37, damping: 1800, amount: 0.38 },
    outletReflection: -0.55, outletDamping: 2700, radiationHp: 58, gain: 1.6
  },
  intake: { openDeg: 175, plenumHz: 82, plenumQ: 3.2, hornHz: 460, hornQ: 2.2, airboxLp: 2100, gain: 0.50 },
  mechanical: {
    blockResonances: [[112, 2.2, 1.00], [280, 2.6, 0.60], [600, 3.0, 0.32], [1180, 3.2, 0.15]],
    blockGain: 0.62, rumbleHz: 100, rumbleLevel: 0.20, tickHz: 2150, tickQ: 3.6, tickLevel: 0.12, tickDecayMs: 0.40
  },
  backfire: { level: 2.6, decayMs: 4.0, overrunChance: 0.13 },
  starter: { whineHz: 1300, whineLevel: 0.50, grindHz: 205, grindLevel: 0.62, maxRpm: 380 },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.42, block: 0.55, mech: 0.3, turbo: 0, knock: 0, whine: 0 },
  cabin: {
    wet: 0.44, lengthMs: 420, buildMs: 13, t60Ms: 260, lowpassHz: 3700,
    resonances: [[68, 3.6, 1.00], [140, 3.0, 0.76], [272, 2.4, 0.50], [545, 2.0, 0.30], [1060, 1.6, 0.15]],
    taps: [[0.0, 1.00], [3.7, -0.46], [8.1, 0.33], [13.2, -0.23], [20.1, 0.15], [27.6, -0.10]], seed: 80080
  }
};

/* V12 aspirado: uma queima a cada 60 graus. Cada bancada e um seis em linha
   perfeito, e as duas juntas nao deixam intervalo nenhum: vira nota. */
export const V12 = {
  engine: { idleRpm: 850, stallRpm: 380, catchRpm: 260, inertia: 0.34, limiterCutTime: 0.045, idleAirBase: 0.050, starterTorque: 300, starterMaxRpm: 380 },
  combustion: { exhaustOpenDeg: 240, turbulence: 0.32, variance: 0.04, jitterDeg: 0.6, motoringLevel: 0.30, overrunLevel: 0.50 },
  exhaust: {
    banks: 2, bankSpread: 0.06, gasSpeed: 530, mainPipeLength: 2.10, damping: 4200, runnerDamping: 5800, flowNoise: 0.07, cylinderReflection: 0.75,
    muffler: { chamberLength: 0.36, feedback: -0.37, damping: 2100, amount: 0.34 },
    outletReflection: -0.55, outletDamping: 3000, radiationHp: 80, gain: 1.1
  },
  intake: { openDeg: 200, plenumHz: 150, plenumQ: 2.3, hornHz: 680, hornQ: 1.7, airboxLp: 1900, gain: 0.45 },
  mechanical: {
    blockResonances: [[150, 2.4, 1.00], [365, 2.8, 0.58], [780, 3.1, 0.32], [1540, 3.4, 0.15]],
    blockGain: 0.52, rumbleHz: 125, rumbleLevel: 0.15, tickHz: 2800, tickLevel: 0.10, tickDecayMs: 0.30
  },
  backfire: { level: 2.4, decayMs: 2.9, overrunChance: 0.12 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 4500, threeStepRpm: 6400 },
  starter: { whineHz: 1650, whineLevel: 0.56, grindHz: 240, grindLevel: 0.48, maxRpm: 400 },
  mix: { master: 1.1, exhaust: 1.0, intake: 0.50, block: 0.45, mech: 0.27, turbo: 0, knock: 0, whine: 0 },
  cabin: {
    wet: 0.38, lengthMs: 300, buildMs: 8, t60Ms: 180, lowpassHz: 4400,
    resonances: [[100, 3.2, 1.00], [205, 2.8, 0.78], [405, 2.3, 0.56], [820, 1.9, 0.36], [1600, 1.5, 0.19]],
    taps: [[0.0, 1.00], [2.3, -0.42], [5.2, 0.30], [8.7, -0.20], [13.6, 0.13]], seed: 12012
  }
};

/* Seis cilindros contrapostos da Porsche. Ordem 1-6-2-4-3-5, com 1 a 3 de um
   lado e 4 a 6 do outro: as bancadas se alternam a cada 120 graus. A teoria
   faria esperar a ordem 1,5 forte, uma batida por bancada; nas gravacoes a 3
   manda sozinha, a 6 e a 9 vem atras, e as meias-ordens ficam uns 25 dB
   abaixo. So nos biturbo, com uma linha por lado, a 1,5 e a 4,5 aparecem. */
export const BOXER = {
  layout: 'Boxer 6',
  engine: { idleRpm: 800, stallRpm: 350, catchRpm: 270, inertia: 0.17, limiterCutTime: 0.042, idleAirBase: 0.044, starterTorque: 170, starterMaxRpm: 360 },
  combustion: { exhaustOpenDeg: 230, turbulence: 0.36, variance: 0.06, jitterDeg: 0.9, motoringLevel: 0.30, overrunLevel: 0.54 },
  exhaust: {
    banks: 2, width: 0.12, bankSpread: 0.06, gasSpeed: 520, mainPipeLength: 1.75, damping: 5200, runnerDamping: 5600, flowNoise: 0.08, cylinderReflection: 0.68,
    muffler: { chamberLength: 0.34, feedback: -0.37, damping: 1800, amount: 0.24 },
    outletReflection: -0.54, outletDamping: 4200, radiationHp: 88, gain: 1.6, open: 1.0, steepen: 1.3
  },
  intake: { openDeg: 205, plenumHz: 148, plenumQ: 2.3, hornHz: 660, hornQ: 1.8, airboxLp: 2300, gain: 0.55 },
  mechanical: {
    blockResonances: [[178, 2.4, 1.00], [420, 2.8, 0.58], [880, 3.1, 0.33], [1700, 3.4, 0.16]],
    blockGain: 0.48, rumbleHz: 134, rumbleLevel: 0.16, tickHz: 2300, tickLevel: 0.072, tickDecayMs: 0.30
  },
  backfire: { level: 2.4, decayMs: 3.0, overrunChance: 0.13 },
  ecu: { backfireMode: 'overrun', popIntensity: 0.6, twoStepRpm: 4400, threeStepRpm: 6200 },
  starter: { whineHz: 1620, whineLevel: 0.50, grindHz: 246, grindLevel: 0.50, maxRpm: 400 },
  mix: { master: 0.95, exhaust: 1.0, intake: 0.50, block: 0.45, mech: 0.33, turbo: 0, knock: 0, whine: 0 },
  synth: { growl: 1.0 },
  cabin: {
    wet: 0.38, lengthMs: 290, buildMs: 8, t60Ms: 170, lowpassHz: 4200,
    resonances: [[104, 3.2, 1.00], [210, 2.8, 0.76], [415, 2.3, 0.52], [830, 1.9, 0.34], [1600, 1.5, 0.18]],
    taps: [[0.0, 1.00], [2.4, -0.42], [5.4, 0.30], [9.0, -0.20], [14.0, 0.13]], seed: 60911
  }
};
