/*
 * hnr.mjs - Razao harmonico/ruido (HNR) por fonte sonora.
 *
 * Trava a rotacao, renderiza dezenas de ciclos e faz media sincrona:
 * o que sobrevive a media e a parte PERIODICA (o motor); o residuo e
 * ruido estocastico. HNR alta = som de motor. HNR baixa = vento.
 *
 *   node tools/hnr.mjs [perfil.js]
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
globalThis.sampleRate = SR;
let Registered = null;
globalThis.registerProcessor = (n, c) => { Registered = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: () => {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/audio/engine-processor.js'), 'utf8'));

const file = process.argv[2] || 'js/engines/generic-i4.js';
const mod = await import(pathToFileURL(path.join(ROOT, file)).href);
const profile = Object.values(mod).find((v) => v && v.cylinders);
const db = (x) => 10 * Math.log10(x + 1e-20);

/* Balanco espectral: energia abaixo de 600 Hz contra acima. Em motor real
   as ordens de ignicao (grave) dominam. Positivo = grave predominante. */
function balance(sig, from) {
  let lo = 0, hi = 0, z = 0;
  const a = 1 - Math.exp(-2 * Math.PI * 600 / SR);
  for (let i = from; i < sig.length; i++) {
    z += (sig[i] - z) * a;
    lo += z * z;
    const h = sig[i] - z;
    hi += h * h;
  }
  return db(lo / (hi + 1e-20));
}

/* Renderiza com rotacao TRAVADA para o sinal ficar exatamente periodico. */
function render(rpm, throttlePos, cycles, mix, tweak) {
  const proc = new Registered({ processorOptions: { profile } });
  const send = (m) => proc.port.onmessage({ data: m });
  send({ type: 'controls', ignition: true, starter: true });
  // liga o motor
  for (let i = 0; i < 300; i++) { proc.process([], [[new Float32Array(128), new Float32Array(128)]]); }
  send({ type: 'controls', starter: false, throttle: throttlePos });
  if (mix) send({ type: 'mix', values: mix });
  if (tweak) tweak(proc);

  // a rotacao e escolhida para o ciclo cair em numero INTEIRO de amostras,
  // senao a media sincrona desliza e descorrelaciona os harmonicos altos
  const cycleLen = Math.round(120 * SR / rpm);
  rpm = 120 * SR / cycleLen;
  const omega = rpm * 2 * Math.PI / 60;

  /* Congela a fisica: process() chama phys.step() a cada 32 amostras e
     recalcularia a rotacao pelo balanco de torque, o que faria o sinal
     deixar de ser periodico e estragar a media sincrona. */
  const air = Math.pow(Math.max(throttlePos, 0.045), 0.62);
  proc.phys.step = () => {};
  proc.phys.rpm = rpm;
  proc.phys.omega = omega;
  proc.phys.running = true;
  proc.phys.fuelOn = true;
  proc.phys.starter = false;
  proc.phys.throttle = throttlePos;
  proc.phys.airCharge = air;
  proc.phys.dfco = false;
  if (proc.phys.p.turbo && proc.phys.p.turbo.enabled) {
    const tb = proc.phys.p.turbo;
    const flow = Math.max(0, Math.min(1, (rpm - tb.spoolRpm) / (tb.fullRpm - tb.spoolRpm)));
    proc.phys.spool = flow * air;
    proc.phys.rotor = tb.rotorIdle + (1 - tb.rotorIdle) * Math.sqrt(proc.phys.spool);
    proc.phys.boost = proc.phys.spool * tb.maxBoost;
    proc.phys.bov = 0;
  }

  const total = cycleLen * (cycles + 6);
  const out = new Float32Array(total);
  let w = 0;
  while (w < total) {
    const l = new Float32Array(128), r = new Float32Array(128);
    proc.process([], [[l, r]]);
    for (let s = 0; s < 128 && w < total; s++) out[w++] = l[s];
  }
  return { out, cycleLen, skip: cycleLen * 6 };
}

/* media sincrona -> parte periodica e residuo */
function hnr(sig, cycleLen, skip) {
  const n = Math.floor((sig.length - skip) / cycleLen);
  const avg = new Float64Array(cycleLen);
  for (let c = 0; c < n; c++) {
    for (let i = 0; i < cycleLen; i++) avg[i] += sig[skip + c * cycleLen + i];
  }
  for (let i = 0; i < cycleLen; i++) avg[i] /= n;
  let ep = 0, er = 0;
  for (let i = 0; i < cycleLen; i++) ep += avg[i] * avg[i];
  ep /= cycleLen;
  for (let c = 0; c < n; c++) {
    for (let i = 0; i < cycleLen; i++) {
      const d = sig[skip + c * cycleLen + i] - avg[i];
      er += d * d;
    }
  }
  er /= (n * cycleLen);
  return { hnr: db(ep / er), periodica: db(ep), ruido: db(er) };
}

const M0 = { master: 1, exhaust: 0, intake: 0, block: 0, mech: 0, turbo: 0, knock: 0 };
const buses = [
  ['tudo     ', { master: 1 }],
  ['escape   ', { ...M0, exhaust: profile.mix.exhaust }],
  ['admissao ', { ...M0, intake: profile.mix.intake }],
  ['bloco    ', { ...M0, block: profile.mix.block }],
  ['mecanico ', { ...M0, mech: profile.mix.mech }],
  ['turbo    ', { ...M0, turbo: profile.mix.turbo ?? 0 }],
  ['batida   ', { ...M0, knock: profile.mix.knock ?? 0 }]
];

console.log(`\n${profile.label}`);
for (const [rpm, thr, nome] of [[820, 0, 'marcha lenta'], [3000, 0.75, 'carga media'], [5500, 1, 'plena carga']]) {
  console.log(`\n--- ${nome}: ${rpm} rpm, acelerador ${Math.round(thr * 100)}% ---`);
  console.log('fonte        nivel dB   periodica   ruido    HNR dB');
  for (const [nm, mix] of buses) {
    const { out, cycleLen, skip } = render(rpm, thr, 30, mix);
    let e = 0; for (let i = skip; i < out.length; i++) e += out[i] * out[i];
    e /= (out.length - skip);
    if (db(e) < -95) { console.log(`${nm}      (silencioso)`); continue; }
    const h = hnr(out, cycleLen, skip);
    console.log(
      `${nm}  ${db(e).toFixed(1).padStart(8)}  ${h.periodica.toFixed(1).padStart(9)}  ` +
      `${h.ruido.toFixed(1).padStart(8)}  ${h.hnr.toFixed(1).padStart(7)}  ` +
      `${balance(out, skip).toFixed(1).padStart(9)}`
    );
  }
}
console.log('');
