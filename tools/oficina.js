/*
 * oficina.js - bancada de vista do motor 3D, para o console do navegador.
 *
 * Com a pagina aberta:
 *
 *   const v = await import('/tools/oficina.js');
 *   await v.show('porsche-gt2-rs', { closed: 1, look: { abafador: { b: 'hks' } }, focus: 'abafador' });
 *   await v.speed(['mclaren-f1', '2jz-gte']);     // tempo de montar e de desenhar
 *   await v.every();                              // monta todos os motores com todas as pecas
 *
 * Nada do que e feito aqui fica guardado.
 */
import { ENGINE_PROFILES } from '../js/engines/index.js';
import { buildProfile, optionsOf, PARTS, tidy, presetsFor } from '../js/setup/parts.js';
import { AREAS } from '../js/setup/looks.js';

const T = () => window.SIM.tablet, find = (id) => ENGINE_PROFILES.find((p) => p.id === id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TM = { rpm: 4000, running: true, throttle: 1, fuelCut: false, gear: 2, clutch: 1, rotor: 0.6, valve: 0, surge: 0, pops: 0, boost: 0.5, speed: 90 };

export async function open() { document.querySelector('#overlay').style.display = 'none'; if (!T().open) document.querySelector('#tab-handle').click(); for (let k = 0; k < 200 && !T().cut.ready; k++) await wait(50); await wait(100); }

export async function show(id, { setup = {}, look = {}, sel = 'abafador', side = 'peca', closed, yaw, pitch, zoom = 1, focus = null, wide = true } = {}) {
  await open(); const t = T(), b = find(id), p = buildProfile(b, setup), c = t.cut; if (wide !== document.querySelector('#tablet').classList.contains('wide')) document.querySelector('#view-wide').click();
  t.sel = sel; t.side = side; t.set(b, setup, p, null, look); c.set(b, setup, p, look); t.dirty = false; c.open = c.openT = closed ? 0 : 1; c.home(); if (yaw !== undefined) c.yawT = yaw; if (pitch !== undefined) c.pitchT = pitch; c.yaw = c.yawT; c.pitch = c.pitchT; c.focus(focus); c.zoom = c.zoomT = zoom; c.snap = c.fresh = true; await wait(1500); return `${id}: ${c.st.calls} desenhos, ${(c.st.tris / 1000) | 0} mil triangulos`;
}

/** tempo de montagem e de quadro em cada nivel de qualidade, com a placa forcada a terminar */
export async function speed(ids = ['cb-corvette-cross', 'mclaren-f1', 'porsche-gt2-rs']) {
  await open(); const c = T().cut, st = c.st, gl = st.gl, px = new Uint8Array(4), end = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), was = st.tier, out = [`${st.w} x ${st.h}`];
  for (const id of ids) {
    const b = find(id), p = buildProfile(b, {}); let build = 1e9; for (let k = 0; k < 3; k++) { const t0 = performance.now(); c.set(b, {}, p, {}); build = Math.min(build, performance.now() - t0); } c.open = c.openT = 1; const row = [];
    for (const tier of [3, 1, 0]) { st.tier = tier; for (let k = 0; k < 4; k++) c.draw(TM, 1 / 60, null); end(); const t = []; let js = 0; const t0 = performance.now(); while (t.length < 40 && performance.now() - t0 < 2000) { const a = performance.now(); c.draw(TM, 1 / 60, null); js += performance.now() - a; end(); t.push(performance.now() - a); } t.sort((x, y) => x - y); row.push(`nivel ${tier}: ${t[t.length >> 1].toFixed(1)} ms (js ${(js / t.length).toFixed(1)})`); }
    out.push(`${id}: montar ${build.toFixed(0)} ms | ${row.join(' | ')} | ${st.calls} desenhos, ${(st.tris / 1000) | 0} mil triangulos`); await wait(0);
  }
  st.tier = was; T().dirty = true; return out;
}

/** todos os motores, cada opcao de cada peca, cada marca de cada area: procura erro e numero quebrado */
export async function every(from = 0, to = ENGINE_PROFILES.length) {
  await open(); const c = T().cut, bad = []; let n = 0;
  for (const b of ENGINE_PROFILES.slice(from, to)) {
    const jobs = [{}, ...PARTS.flatMap((part) => optionsOf(part, b, {}).filter((o) => o.id !== 'original' && !o.off).map((o) => ({ [part.id]: o.id }))), ...presetsFor(b).map((q) => q.setup)], brands = [...new Set(AREAS.flatMap((a) => a.brands || []))];
    for (const [k, s] of jobs.entries()) {
      const setup = tidy(b, s), look = {}, m = brands[(n + k) % brands.length]; for (const a of AREAS) if ((a.brands || []).includes(m)) look[a.id] = { b: m };
      try { c.set(b, setup, buildProfile(b, setup), look); c.draw(TM, 1 / 60, null); if (![...c.bb[0], ...c.bb[1], ...c.V].every(Number.isFinite)) bad.push([b.id, JSON.stringify(setup), 'numero quebrado']); const e = c.st.gl.getError(); if (e) bad.push([b.id, JSON.stringify(setup), 'gl ' + e]); } catch (err) { bad.push([b.id, JSON.stringify(setup), err.message]); } n++;
    }
    await wait(0);
  }
  T().dirty = true; return { montagens: n, problemas: bad.slice(0, 20), total: bad.length };
}
