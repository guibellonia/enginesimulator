import { defineEngine } from './schema.js';

/*
 * Toyota 2JZ-GTE (Supra MkIV / JZA80) - 3.0 L, seis em linha, DOHC,
 * biturbo sequencial. Numeros de referencia: 320 cv a 5600 rpm,
 * 427 Nm a 4000 rpm com cerca de 0,85 bar, corte por volta de 7200 rpm,
 * marcha lenta em torno de 700 rpm, ordem de ignicao 1-5-3-6-2-4.
 *
 * O que faz esse motor soar como ele soa, e como isso esta modelado aqui:
 *
 *  - Seis cilindros em quatro tempos queimam a cada 120 graus, sempre no
 *    mesmo intervalo. Nao ha o desencontro do V6 nem o "batimento" do
 *    quatro cilindros: os pulsos sao regulares e, como duram mais (220
 *    graus) do que o intervalo entre eles, se sobrepoem. Dai a fluidez.
 *
 *  - O coletor de escape e curto e vai direto na turbina. Primarios de
 *    30 a 40 cm em vez dos 60 a 70 cm de um coletor aspirado: a
 *    ressonancia de tubo sobe de frequencia e perde protagonismo.
 *
 *  - A turbina fica entre o coletor e o escapamento e come boa parte da
 *    energia dos pulsos (exhaustTransmit 0,5 com filtro em 850 Hz). E por
 *    isso que motor turbo soa mais grave e menos "estalado" que aspirado.
 *
 *  - O que sobra por cima e o ar: assobio do compressor subindo de tom
 *    conforme o rotor acelera, sibilo da turbina e o alivio ao tirar o pe.
 */
export const jz2jzGte = defineEngine({
  id: '2jz-gte',
  brand: 'Toyota',
  group: 'De rua',
  car: 'Toyota Supra',
  spec: '2JZ-GTE 3.0 biturbo',
  role: 'Toyota, 1993',
  label: 'Toyota 2JZ-GTE 3.0 biturbo (Supra)',
  description: 'Seis em linha 3.0, biturbo sequencial, ordem 1-5-3-6-2-4. Queima a cada 120 graus: pulsos regulares e sobrepostos, escape abafado pela turbina e assobio em pressão.',

  /* ordem 1-5-3-6-2-4 -> angulos 0, 120, 240, 360, 480, 600
     mapeados, nessa ordem, nos cilindros 1, 5, 3, 6, 2 e 4.
     Os primarios sao levemente diferentes entre as pontas e o meio. */
  cylinders: [
    { fireAngle: 0, runner: 0.40 },   // cilindro 1
    { fireAngle: 480, runner: 0.34 }, // cilindro 2
    { fireAngle: 240, runner: 0.31 }, // cilindro 3
    { fireAngle: 600, runner: 0.31 }, // cilindro 4
    { fireAngle: 120, runner: 0.34 }, // cilindro 5
    { fireAngle: 360, runner: 0.40 }  // cilindro 6
  ],

  engine: {
    idleRpm: 700,
    stallRpm: 300,
    catchRpm: 260,
    limiterRpm: 7200,
    inertia: 0.34,          // virabrequim de ferro fundido, sete mancais

    // curva FORA de boost; o turbo multiplica por torqueGain
    torqueCurve: [
      [0, 80], [600, 175], [1000, 215], [1500, 245], [2000, 262],
      [2600, 275], [3200, 283], [4000, 285], [4800, 278], [5600, 266],
      [6400, 244], [7000, 218], [7800, 165]
    ],

    fric0: 9.0,
    fric1: 0.0050,
    fric2: 3.4e-7,
    pump: 0.0050,

    idleAirBase: 0.038,
    starterTorque: 130,
    starterMaxRpm: 330
  },

  turbo: {
    enabled: true,
    spoolRpm: 2200,         // o turbo menor do par sequencial acorda cedo
    fullRpm: 4000,
    spoolTime: 0.70,
    blowdownTime: 0.28,
    torqueGain: 1.55,       // 285 x 1,55 = 442 Nm de pico indicado
    maxBoost: 0.85,
    bovMode: 'valve',      // troque para 'flutter' para o stututu
    count: 2,               // dois CT20 pequenos, cada um no seu giro
    rotorRpm: 170000,
    coastTime: 1.3,
    whistleHz: 11500,
    huffHz: 320,
    whistleLevel: 0.45,
    whooshLevel: 0.50,
    turbineLevel: 0.22,
    bovLevel: 0.60,
    bovTime: 0.70,
    flutterTime: 1.40,
    flutterHz: 11.5,
    flutterLevel: 0.65,
    cooHz: 560,
    exhaustTransmit: 0.72,
    exhaustLp: 1400
  },

  combustion: {
    exhaustOpenDeg: 220,    // maior que os 120 graus de intervalo: pulsos
                            // se sobrepoem, e o motor soa continuo
    turbulence: 0.55,
    variance: 0.05,         // seis em linha e intrinsecamente equilibrado
    jitterDeg: 0.7,
    motoringLevel: 0.26, overrunLevel: 0.52
  },

  exhaust: {
    gasSpeed: 500,
    mainPipeLength: 2.60,   // downpipe de 3 polegadas + linha ate a ponteira
    damping: 2600,
    runnerDamping: 4000,
    flowNoise: 0.07,
    cylinderReflection: 0.70,
    muffler: { chamberLength: 0.48, feedback: -0.42, damping: 1150, amount: 0.70 },
    outletDamping: 2100,
    radiationHp: 75,        // ponteira maior: mais corpo no grave
    // a turbina come parte da energia do pulso; o escapamento precisa
    // de ganho para continuar sendo, como no carro real, a fonte principal
    gain: 2.25
  },

  intake: {
    openDeg: 220,
    plenumHz: 92,           // plenum grande de seis corpos
    plenumQ: 2.4,
    hornHz: 520,
    hornQ: 1.3,
    airboxLp: 1700,
    gain: 0.45              // turbo puxa muito ar, mas quem manda e o escape
  },

  mechanical: {
    blockResonances: [
      [150, 2.3, 1.00],
      [355, 2.7, 0.55],
      [740, 3.0, 0.30],
      [1450, 3.4, 0.14]
    ],
    blockGain: 0.55,
    rumbleHz: 120,
    rumbleLevel: 0.32,
    tickHz: 2900,
    tickQ: 5.0,
    tickLevel: 0.10,
    tickDecayMs: 0.4
  },

  starter: { whineHz: 1550, whineLevel: 0.50, grindHz: 240, grindLevel: 0.55, maxRpm: 400 },

  drivetrain: {
    // Getrag V160 de seis marchas
    gearRatios: [3.827, 2.360, 1.685, 1.312, 1.000, 0.793],
    finalDrive: 3.133,
    wheelRadius: 0.328,     // 255/40 ZR17
    mass: 1570,
    dragArea: 0.60,
    rollResist: 0.013,
    clutchCapacity: 520,
    efficiency: 0.91,
    shiftTime: 0.30,
    brakeForce: 13000
  },

  mix: { master: 1.1, exhaust: 1.0, intake: 0.4, block: 0.5, mech: 0.25, turbo: 0.45 },

  cabin: {
    // turbo: mais escuro e mais fechado
    wet: 0.43, lengthMs: 340, buildMs: 11, t60Ms: 210, lowpassHz: 2750,
    resonances: [[85, 3.4, 1.00], [168, 2.9, 0.72], [330, 2.3, 0.46], [650, 1.9, 0.26], [1250, 1.5, 0.10]],
    taps: [[0.0, 1.00], [3.1, -0.44], [6.8, 0.31], [11.0, -0.21], [17.0, 0.13]],
    seed: 22002
  }
});
