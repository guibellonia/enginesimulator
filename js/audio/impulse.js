/*
 * impulse.js
 * ------------------------------------------------------------------
 * Gera respostas ao impulso para a convolucao de saida.
 *
 * Por que isso existe: a rede de guias de onda produz o pulso e a
 * ressonancia do tubo, mas nao produz o RESTO - a carcaca do abafador
 * vibrando, a lataria, o vao do motor, o chao refletindo, a distancia
 * ate o ouvinte. E esse "resto" que faz um som parecer gravado em vez de
 * calculado. O engine-sim resolve isso convolvendo o sinal simulado com
 * respostas ao impulso curtas e escuras; aqui a IR e sintetizada, com as
 * mesmas caracteristicas que medi nas deles:
 *
 *   - 200 a 400 ms de duracao
 *   - pico chegando entre 6 e 40 ms (ha uma subida, nao um estalo seco)
 *   - queda de 60 dB em cerca de 180 a 250 ms
 *   - energia concentrada entre 100 Hz e 1 kHz, caindo forte acima de 2 kHz
 *
 * A IR e montada como: algumas reflexoes discretas (as paredes proximas)
 * + uma cauda difusa de ruido com envelope de subida e queda, tudo
 * passado por ressonancias e por um passa-baixa.
 * ------------------------------------------------------------------
 */

/** gerador determinista, para a mesma IR sair igual toda vez */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** passa-banda RBJ aplicado em bloco, fora do tempo real */
function bandpass(src, dst, hz, q, gain, sr) {
  const w0 = 2 * Math.PI * Math.min(hz, sr * 0.45) / sr;
  const alpha = Math.sin(w0) / (2 * q);
  const cw = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = alpha / a0, b2 = -alpha / a0;
  const a1 = (-2 * cw) / a0, a2 = (1 - alpha) / a0;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < src.length; i++) {
    const x = src[i];
    const y = b0 * x + z1;
    z1 = -a1 * y + z2;
    z2 = b2 * x - a2 * y;
    dst[i] += y * gain;
  }
}

function lowpass(buf, hz, sr, poles) {
  const a = 1 - Math.exp(-2 * Math.PI * Math.min(hz, sr * 0.45) / sr);
  for (let p = 0; p < poles; p++) {
    let z = 0;
    for (let i = 0; i < buf.length; i++) { z += (buf[i] - z) * a; buf[i] = z; }
  }
}

function highpass(buf, hz, sr) {
  const a = 1 - Math.exp(-2 * Math.PI * hz / sr);
  let z = 0;
  for (let i = 0; i < buf.length; i++) { z += (buf[i] - z) * a; buf[i] -= z; }
}

export const DEFAULT_CABIN = {
  lengthMs: 320,
  buildMs: 9,          // tempo ate o pico (a subida, nao um estalo)
  t60Ms: 190,          // queda de 60 dB
  lowpassHz: 1700,
  highpassHz: 55,
  resonances: [        // [Hz, Q, ganho] - o "corpo" da carcaca e do vao
    [95, 3.2, 1.00],
    [185, 2.8, 0.70],
    [355, 2.2, 0.45],
    [720, 1.8, 0.26],
    [1350, 1.5, 0.12]
  ],
  taps: [              // reflexoes discretas [ms, ganho]
    [0.0, 1.00],
    [2.6, -0.42],
    [5.9, 0.30],
    [9.7, -0.21],
    [15.3, 0.14]
  ],
  spread: 0.28,        // descorrelacao entre os canais
  seed: 20260903
};

/**
 * Monta a resposta ao impulso como AudioBuffer estereo.
 * A IR sai normalizada por energia, para que o controle de convolucao
 * signifique a mesma coisa em qualquer perfil.
 */
export function renderImpulse(sr, cfg) {
  const c = Object.assign({}, DEFAULT_CABIN, cfg || {});
  const len = Math.max(64, Math.round((c.lengthMs / 1000) * sr));
  const out = [new Float32Array(len), new Float32Array(len)];

  const buildTau = Math.max(0.0005, c.buildMs / 1000);
  const decayK = Math.log(1000) / Math.max(0.01, c.t60Ms / 1000);   // -60 dB

  for (let ch = 0; ch < 2; ch++) {
    const rng = mulberry32(c.seed + ch * 7919);
    const raw = new Float32Array(len);

    // reflexoes discretas: as superficies proximas
    const jitter = ch === 0 ? 1 : 1 + c.spread * 0.35;
    for (const [ms, gain] of c.taps) {
      const i = Math.round((ms * jitter / 1000) * sr);
      if (i < len) raw[i] += gain;
    }

    // cauda difusa
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const build = 1 - Math.exp(-t / buildTau);
      const decay = Math.exp(-decayK * t);
      raw[i] += (rng() * 2 - 1) * build * decay * 1.4;
    }

    // ressonancias em paralelo -> o corpo
    const body = new Float32Array(len);
    for (const [hz, q, gain] of c.resonances) {
      bandpass(raw, body, hz * (ch === 0 ? 1 : 1 + c.spread * 0.03), q, gain, sr);
    }
    // um pouco do sinal seco mantem o transiente
    for (let i = 0; i < len; i++) body[i] += raw[i] * 0.35;

    lowpass(body, c.lowpassHz, sr, 2);
    highpass(body, c.highpassHz, sr);

    // reforca a queda no fim para nao cortar a cauda no meio
    for (let i = 0; i < len; i++) {
      const x = i / len;
      if (x > 0.75) body[i] *= 1 - (x - 0.75) / 0.25;
    }

    out[ch].set(body);
  }

  /* Normalizacao pela RESPOSTA EM FREQUENCIA, nao pela energia.
     Normalizar por energia (soma dos quadrados) daria ganho unitario para
     ruido branco, mas o sinal do motor vive embaixo, justamente onde a IR
     tem as ressonancias - o resultado eram uns 16 dB de ganho e a saida
     estourava. Aqui o ganho medio e medido na faixa util, de 50 a 3 kHz,
     e e ele que vira 1. Assim "convolucao 50%" soa igual em todo perfil. */
  let acc = 0, nBands = 0;
  for (let k = 0; k < 28; k++) {
    const hz = 50 * Math.pow(3000 / 50, k / 27);
    const w = 2 * Math.PI * hz / sr;
    const cw = Math.cos(w), sw = Math.sin(w);
    for (let ch = 0; ch < 2; ch++) {
      let re = 0, im = 0;
      const d = out[ch];
      // Goertzel simples: a IR e curta, isso custa quase nada
      let cr = 1, ci = 0;
      for (let i = 0; i < len; i++) {
        re += d[i] * cr; im -= d[i] * ci;
        const ncr = cr * cw - ci * sw;
        ci = cr * sw + ci * cw; cr = ncr;
      }
      acc += re * re + im * im;
      nBands++;
    }
  }
  const g = 1 / Math.sqrt(Math.max(1e-12, acc / nBands));
  for (let ch = 0; ch < 2; ch++) {
    for (let i = 0; i < len; i++) out[ch][i] *= g;
  }
  return out;
}

/** Mesma IR, embrulhada num AudioBuffer para o ConvolverNode. */
export function buildImpulseResponse(ctx, cfg) {
  const ir = renderImpulse(ctx.sampleRate, cfg);
  const buffer = ctx.createBuffer(2, ir[0].length, ctx.sampleRate);
  buffer.getChannelData(0).set(ir[0]);
  buffer.getChannelData(1).set(ir[1]);
  return buffer;
}
