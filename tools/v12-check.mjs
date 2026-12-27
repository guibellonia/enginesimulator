/*
 * v12-check.mjs - um V12 tem de soar como V12 em CADA ouvido.
 *
 * Num V12 cada bancada sozinha e um seis em linha. Se um ouvido escuta so uma,
 * a 3a ordem do virabrequim passa da 6a e o motor vira corneta, uma oitava
 * abaixo. A media dos dois canais esconde isso: aqui se mede um por um, numa
 * puxada inteira, e nao em giros escolhidos.
 *
 *   node tools/v12-check.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';
import { ENGINE_PROFILES } from '../js/engines/index.js';

const SR = 48000, N = 8192;
globalThis.sampleRate = SR; let Proc = null;
globalThis.registerProcessor = (n, c) => { Proc = c; };
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
vm.runInThisContext(fs.readFileSync(new URL('../js/audio/engine-processor.js', import.meta.url), 'utf8'));

/** energia em volta de uma frequencia, com janela de Hann */
function power(x, a, hz) {
  let best = 0;
  for (const f of [hz - SR / N / 2, hz, hz + SR / N / 2]) {
    let c = 0, s = 0; const w = 2 * Math.PI * f / SR;
    for (let i = 0; i < N; i++) { const v = x[a + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); c += v * Math.cos(w * i); s += v * Math.sin(w * i); }
    best = Math.max(best, c * c + s * s);
  }
  return best;
}

let bad = 0;
for (const p of ENGINE_PROFILES.filter((q) => q.cylinders.length === 12)) {
  const proc = new Proc({ processorOptions: { profile: p } }), send = (m) => proc.port.onmessage({ data: m }), L = p.engine.limiterRpm, steps = 14, each = Math.round(0.26 * SR / 128);
  send({ type: 'profile', profile: p, warm: true }); send({ type: 'mix', values: p.mix }); send({ type: 'tune', values: p.synth }); send({ type: 'controls', gear: 2, throttle: 1 });
  const ear = [new Float32Array(steps * each * 128), new Float32Array(steps * each * 128)], rpms = [];
  for (let k = 0; k < steps; k++) {
    rpms.push(Math.round(L * (0.40 + 0.57 * k / (steps - 1))));
    for (let i = 0; i < each; i++) { proc.phys.rpm = rpms[k]; proc.phys.omega = rpms[k] * Math.PI / 30; const o = (k * each + i) * 128; proc.process([], [[ear[0].subarray(o, o + 128), ear[1].subarray(o, o + 128)]]); }
  }
  const row = rpms.map((r, k) => { const a = (k + 1) * each * 128 - N, f = r / 60; return Math.max(...ear.map((x) => 10 * Math.log10(power(x, a, 3 * f) / power(x, a, 6 * f)))); });
  const over = row.filter((v) => v > 1).length; if (over > 1 || proc.synth.rescues) bad++;
  console.log(p.id.padEnd(18), over > 1 ? 'CORNETA' : 'ok     ', rpms.map((r, k) => `${r}:${row[k].toFixed(0)}`).join(' '));
}
console.log(bad ? `${bad} V12 com a 3a ordem na frente` : 'tudo certo (3a ordem sobre a 6a, em dB, no pior ouvido)');
process.exit(bad ? 1 : 0);
