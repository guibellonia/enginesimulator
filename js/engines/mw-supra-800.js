import { defineEngine } from './schema.js';

/*
 * Supra com o 2JZ preparado para uns 800 cv: sai o par sequencial, entra
 * uma turbina unica e grande. A conta da potencia e o atraso: abaixo de
 * 3800 rpm nao acontece nada, e entao acontece tudo. Sem valvula de alivio
 * na linha, o refluxo estala no "stututu" a cada troca.
 */
export const supra800 = defineEngine({
  id: 'mw-supra-800',
  brand: 'Toyota',
  group: 'Most Wanted',
  car: 'Toyota Supra de 800 cv',
  spec: '2JZ 3.0, turbina única',
  role: 'NFS Most Wanted',
  noCat: true,
  label: 'Supra 2JZ turbo único 800 cv',
  description: 'O 2JZ sem o par sequencial: uma turbina grande, 2,1 bar e uns 800 cv. Demora, enche de uma vez e solta o stututu a cada troca.',
  cylinders: [
    { fireAngle: 0, runner: 0.52 }, { fireAngle: 480, runner: 0.48 }, { fireAngle: 240, runner: 0.46 },
    { fireAngle: 600, runner: 0.46 }, { fireAngle: 120, runner: 0.48 }, { fireAngle: 360, runner: 0.52 }
  ],
  engine: {
    idleRpm: 950, stallRpm: 380, catchRpm: 260, limiterRpm: 8200, inertia: 0.26, idleHunt: 0.08, limiterCutTime: 0.045,
    torqueCurve: [[0, 70], [800, 180], [1500, 235], [2500, 270], [3500, 292], [4500, 302], [5500, 300], [6500, 288], [7500, 262], [8300, 225], [9000, 150]],
    fric0: 10, fric1: 0.0053, fric2: 3.6e-7, pump: 0.0050, idleAirBase: 0.050, starterTorque: 150, starterMaxRpm: 340
  },
  turbo: {
    enabled: true, spoolRpm: 3300, fullRpm: 5400, spoolTime: 1.05, blowdownTime: 0.30, torqueGain: 2.85, maxBoost: 2.10,
    rotorRpm: 118000, rotorIdle: 0.10, coastTime: 1.9, whooshLevel: 0.72, huffHz: 280, whistleHz: 9000, whistleLevel: 0.60, turbineLevel: 0.30,
    bovMode: 'flutter', bovLevel: 0.85, bovTime: 0.85, flutterTime: 1.60, flutterHz: 10.5, flutterLevel: 0.85, cooHz: 520,
    exhaustTransmit: 0.80, exhaustLp: 1900
  },
  combustion: { exhaustOpenDeg: 235, turbulence: 0.50, variance: 0.05, jitterDeg: 0.9, motoringLevel: 0.28, lopeVariance: 0.38, lopeMisfire: 0.05 },
  exhaust: {
    open: 2.4,
    gasSpeed: 520, mainPipeLength: 2.70, damping: 3300, runnerDamping: 4600, flowNoise: 0.09, cylinderReflection: 0.72,
    muffler: { chamberLength: 0.46, feedback: -0.36, damping: 1900, amount: 0.30 },
    outletDamping: 2600, radiationHp: 66, gain: 1.5
  },
  intake: { openDeg: 220, plenumHz: 92, plenumQ: 2.4, hornHz: 520, hornQ: 1.4, airboxLp: 2100, gain: 0.45 },
  mechanical: {
    blockResonances: [[150, 2.3, 1.00], [355, 2.7, 0.55], [740, 3.0, 0.30], [1450, 3.4, 0.14]],
    blockGain: 0.55, rumbleHz: 120, rumbleLevel: 0.24, tickHz: 2700, tickLevel: 0.11, tickDecayMs: 0.4
  },
  backfire: { level: 2.7, decayMs: 3.2, overrunChance: 0.16 },
  ecu: { backfireMode: '2step', popIntensity: 1.0, twoStepRpm: 5200, threeStepRpm: 6800 },
  starter: { whineHz: 1550, whineLevel: 0.50, grindHz: 240, grindLevel: 0.55, maxRpm: 400 },
  drivetrain: {
    gearRatios: [3.827, 2.360, 1.685, 1.312, 1.000, 0.793], finalDrive: 3.133, wheelRadius: 0.330, mass: 1480, dragArea: 0.62,
    rollResist: 0.014, clutchCapacity: 1200, efficiency: 0.91, shiftTime: 0.22, brakeForce: 14500
  },
  mix: { master: 1.05, exhaust: 1.0, intake: 0.42, block: 0.5, mech: 0.25, turbo: 0.62, knock: 0, whine: 0 },
  cabin: {
    wet: 0.39, lengthMs: 330, buildMs: 10, t60Ms: 200, lowpassHz: 3400,
    resonances: [[85, 3.4, 1.00], [168, 2.9, 0.74], [330, 2.3, 0.50], [650, 1.9, 0.30], [1250, 1.5, 0.14]],
    taps: [[0.0, 1.00], [3.1, -0.44], [6.8, 0.31], [11.0, -0.21], [17.0, 0.13]], seed: 80022
  }
});
