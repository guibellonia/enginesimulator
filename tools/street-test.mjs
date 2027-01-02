/*
 * street-test.mjs - confere o street view fora do navegador:
 *   - cada peca em cada carroceria: encaixa, aparece e nao quebra o volume;
 *   - todo motor tem carro, e toda carroceria tem desenho;
 *   - os rivais: preparo valido, e um quilometro de racha em tempo plausivel.
 *
 *   node tools/street-test.mjs            tudo, com as partes em paralelo
 *   node tools/street-test.mjs transito   uma parte so: pecas, rivais, transito ou racha
 */
import fs from 'fs'; import zlib from 'zlib'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url';
const ONLY = process.argv[2], [SLICE, SLICES] = (process.argv[3] || '0/1').split('/').map(Number), on = (part) => ONLY === part;
if (!ONLY) {
  const jobs = [['pecas', '0/3'], ['pecas', '1/3'], ['pecas', '2/3'], ['rivais'], ['transito'], ['racha']];
  const codes = await Promise.all(jobs.map((a) => new Promise((ok) => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...a]); let t = ''; c.stdout.on('data', (d) => { t += d; }); c.stderr.on('data', (d) => { t += d; }); c.on('close', (code) => { console.log(`[${a.join(' ')}] ${t.trim()}`); ok(code); }); })));
  const fail = codes.filter((c) => c !== 0).length; console.log(fail ? `${fail} partes com problema` : 'tudo certo'); process.exit(fail ? 1 : 0);
}
if (!['pecas', 'rivais', 'transito', 'racha'].includes(ONLY)) { console.log(`parte desconhecida: ${ONLY}`); process.exit(1); }
import { ENGINE_PROFILES } from '../js/engines/index.js';
import { compose, stockRim, face } from '../js/street/kits.js';
import { PART, buildStack, renderStack } from '../js/street/stack.js';
import { dress } from '../js/street/paint.js';
import { renderSolid } from '../js/street/solid.js';
import { BODIES, CAR_OF, STOCK, LIVERIES, WINGS, FLARES, LIPS, SKIRTS, DIFFS, HOODS, RIMS, VINYLS, STRIPES, TIPS, RACKS } from '../js/street/data.js';
import { outfit, tuneUp, kindOf } from '../js/street/style.js';

/** PNG de 8 bits com alfa, que e o que os conversores gravam */
function png(file) {
  const b = fs.readFileSync(new URL(`../art/${file}`, import.meta.url)); let i = 8, w, h, kind, pal, tr; const idat = [];
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); kind = d[9]; } else if (t === 'IDAT') idat.push(d); else if (t === 'PLTE') pal = d; else if (t === 'tRNS') tr = d; i += n + 12; }
  const k = { 6: 4, 2: 3, 3: 1, 0: 1, 4: 2 }[kind], raw = zlib.inflateSync(Buffer.concat(idat)), px = new Uint8Array(w * h * k), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const f = raw[y * (w * k + 1)]; for (let x = 0; x < w * k; x++) { const v = raw[y * (w * k + 1) + 1 + x], a = x >= k ? px[y * w * k + x - k] : 0, c = y ? px[(y - 1) * w * k + x] : 0, e = x >= k && y ? px[(y - 1) * w * k + x - k] : 0, p = a + c - e, pa = Math.abs(p - a), pb = Math.abs(p - c), pc = Math.abs(p - e); px[y * w * k + x] = v + [0, a, c, (a + c) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? c : e][f]; } }
  for (let n = 0; n < w * h; n++) { if (kind === 3) { const q = px[n]; out.set([pal[q * 3], pal[q * 3 + 1], pal[q * 3 + 2], tr && q < tr.length ? tr[q] : 255], n * 4); } else for (let c = 0; c < 4; c++) out[n * 4 + c] = c < k ? px[n * k + c] : 255; } return { w, h, d: out };
}
const json = (f) => JSON.parse(fs.readFileSync(new URL(`../art/${f}.json`, import.meta.url))), cars = json('cars'), aros = json('aros'), boxes = json('parts'), bad = [], parts = {};
for (const [k, list] of Object.entries(boxes)) { const a = png(`parts/${k}.png`); parts[k] = list.map(([x, y, w, h]) => { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) d.set(a.d.subarray(((y + j) * a.w + x) * 4, ((y + j) * a.w + x + w) * 4), j * w * 4); return { w, h, d }; }); }
for (const [k, n, names] of [['arcos', 16, FLARES], ['aero', 20, [...LIPS, ...SKIRTS, ...DIFFS]], ['rodas', 48, RIMS], ['vinis', 16, VINYLS], ['teto', 6, RACKS], ['escapes', 20, null]]) if (parts[k].length !== n || (names && names.length !== n)) bad.push(`${k}: ${parts[k].length} desenhos e ${names && names.length} nomes, esperava ${n}`);
face(parts);
for (const p of ENGINE_PROFILES) if (!CAR_OF[p.id] || !BODIES[CAR_OF[p.id][0]]) bad.push(`motor sem carro: ${p.id}`);

let fits = 0; const light = { id: 't', tint: [1, 1, 1], ink: [20, 14, 26] };
if (on('pecas')) for (const id of Object.keys(BODIES).filter((_, i) => i % SLICES === SLICE)) {
  if (!cars[id]) { bad.push(`sem desenho: ${id}`); continue; } const im = png(`cars/${id}.png`), rs = cars[id].wheels, src = { ...im, wheels: rs.map(([x, r]) => [x, Math.min(r, Math.min(...rs.map((q) => q[1])) * 1.07)]) }; if (rs.length !== 2) bad.push(`${id}: ${rs.length} rodas`); stockRim(src);
  { const q = aros[id]; if (!q || q[3] < 20 || q[3] * 2 > q[2]) bad.push(`${id}: roda de fabrica sem recorte fino`); }
  const bare = compose(src, id, STOCK, parts, null), truck = BODIES[id].truck; if (bare.clear > (BODIES[id].boxy ? 24 : 14) || bare.clear < 1) bad.push(`${id}: altura do chao estranha (${bare.clear})`);
  const diff = (k) => { let n = 0; for (let i = 0; i < k.art.d.length; i += 4) if (k.art.d[i] !== bare.art.d[i] || k.art.d[i + 3] !== bare.art.d[i + 3]) n++; return n; };
  const t = [...FLARES.map((_, i) => [{ flare: i }, 40]), ...LIPS.map((_, i) => [{ lip: i }, 20]), ...SKIRTS.map((_, i) => [{ skirt: i }, 60]), ...DIFFS.map((_, i) => [{ diff: i }, 20]), ...(BODIES[id].rack ? RACKS.map((_, i) => [{ rack: i }, 250]) : []), ...VINYLS.map((_, i) => [{ vinyl: i }, truck ? 80 : 300]), ...(truck ? [] : ['lateral', 'rali', 'abelha'].map((s) => [{ stripe: s }, 30]))];   // o 1113 quase nao tem lataria: a carroceria e de madeira
  for (const [look, min] of t) { try { const n = diff(compose(src, id, { ...STOCK, ...look }, parts, null)); fits++; if (n < min) bad.push(`${id}: ${JSON.stringify(look)} quase nao aparece (${n} pixels)`); } catch (e) { bad.push(`${id}: ${JSON.stringify(look)} quebrou: ${e.message}`); } }
  for (const tip of [...Object.values(TIPS), 12]) { try { const k = compose(src, id, STOCK, parts, tip); fits++; if (diff(k) < 8) bad.push(`${id}: ponteira ${tip} nao aparece`); if (!Number.isFinite(k.pipe.x + k.pipe.z)) bad.push(`${id}: ponteira ${tip} sem saida`); } catch (e) { bad.push(`${id}: ponteira ${tip} quebrou: ${e.message}`); } }
  /* escape lateral: a saia e o para-lama nao podem esconder. Saida por cima: em cima do motor */
  /* aerofolios: cada modelo aparece, fica em cima da traseira (ou do teto) e nao sai do carro */
  for (const wing of [...WINGS.keys(), 'original']) { const k = compose(src, id, { ...STOCK, wing }, parts, null); fits++; if (!k.wing) { if (wing !== 'original') bad.push(`${id}: asa ${wing} sem modelo`); continue; }
    const s = buildStack(k.art, k.car); for (const yaw of [0, 0.096, -0.096]) { const f = renderStack(s, yaw), w = renderSolid(k.wing, { cx: s.L / 2, ox: f.ox, oy: f.oy }, yaw, STOCK, light); let n = 0; for (let i = 3; i < w.front.length; i += 4) if (w.front[i]) n++; const a = w.x, e = w.x + w.w; if (n < 90 || n > 9000) bad.push(`${id}: asa ${wing} com ${n} pixels`); if (a < -14 || e > f.w * (BODIES[id].truck ? 1.02 : 0.62)) bad.push(`${id}: asa ${wing} fora do lugar (${a | 0} a ${e | 0} de ${f.w})`); } }
  /* capos: no meio do capo, sem passar do para-brisa nem do para-choque */
  if (!truck) for (const h of HOODS.filter((q) => q.id)) { const k = compose(src, id, { ...STOCK, hood: h.id }, parts, null), s = buildStack(k.art, k.car); fits++; for (const yaw of [0, 0.096, -0.096]) { const f = renderStack(s, yaw), w = renderSolid(k.hood, { cx: s.L / 2, ox: f.ox, oy: f.oy }, yaw, STOCK, light); let n = 0; for (let i = 3; i < w.front.length; i += 4) if (w.front[i]) n++; const mid = (w.x + w.w / 2) / f.w; if (n < 120 || n > 9000) bad.push(`${id}: capo ${h.id} com ${n} pixels`); if (BODIES[id].mid ? mid > 0.42 : mid < 0.58 || mid > 0.90) bad.push(`${id}: capo ${h.id} fora do lugar (${mid.toFixed(2)})`); } }
  /* virado, farol e lanterna param no canto: luz longe do lado de ca e a ultima coluna do desenho esticada pela largura */
  { const k = compose(src, id, STOCK, parts, null), s = buildStack(k.art, k.car), { L, H, hw, art: { d } } = s; fits++;
    for (const yaw of [-0.096, 0.096]) { const f = renderStack(s, yaw), ok = new Uint8Array(f.w * f.h); let n = 0;
      for (let z = 0; z < H; z++) for (let x = 0; x < L; x++) { if (d[((H - 1 - z) * L + x) * 4 + 3] !== 251) continue; for (let y = hw * 0.72; y <= hw + 1; y += 2) { const q = f.put(x + 0.5, y, z), X = Math.floor(q.x), Y = Math.floor(q.y); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (X + i >= 0 && X + i < f.w && Y + j >= 0 && Y + j < f.h) ok[(Y + j) * f.w + X + i] = 1; } }
      for (let i = 0; i < f.w * f.h; i++) if (f.d[i * 4 + 3] === 251 && !ok[i]) n++; if (n > 16) bad.push(`${id}: luz esticada na ${yaw < 0 ? 'frente' : 'traseira'} (${n} pixels)`); }
    /* o para-brisa comeca onde o teto cai, e nao no meio dele */
    const g = []; for (let x = k.car.ox + k.car.len * 0.45 | 0; x < L; x++) if (s.open[x]) g.push(x); if (g.length && s.roof[g[0]] - s.roof[g[0] + 10] < 2) bad.push(`${id}: para-brisa em cima do teto reto`); }
  /* sedan: o vigia tem de parar antes da tampa do porta-malas */
  { const m = buildStack(bare.art, bare.car), ox = bare.car.ox, n = m.open.slice(ox, ox + 10).reduce((a, v) => a + v, 0); if (n > 2 && !BODIES[id].mid && !BODIES[id].hatch) bad.push(`${id}: vidro de tras vai ate a ponta (${n} colunas)`); }
  for (const [name, tip] of Object.entries({ ...TIPS, lateral: 12 })) if (tip >= 11 && tip <= 15) for (const [skirt, flare] of [[null, null], [1, 2], [3, 3], [6, 5]]) { const k = compose(src, id, { ...STOCK, skirt, flare }, parts, tip), n = k.art.p.reduce((a, v) => a + (v === PART.side), 0); fits++; if (n < 60) bad.push(`${id}: ${name} escondido com saia ${skirt} e para-lama ${flare} (${n} pixels)`); }
  if (!truck) for (const hood of [null, 'x']) { const k = compose(src, id, { ...STOCK, hood: hood && HOODS.find((h) => h.id && h.id !== 'original')?.id }, parts, TIPS.topo), at = (k.pipe.x - k.car.ox) / k.car.len; fits++; if (BODIES[id].mid ? at > 0.45 : at < 0.60) bad.push(`${id}: saida por cima longe do motor (${at.toFixed(2)})`); }
  if (BODIES[id].rack) for (const wing of ['original', 'sem', 9]) { const k = compose(src, id, { ...STOCK, rack: 1, wing }, parts, null), at = []; for (let i = 0; i < k.art.p.length; i++) if (k.art.p[i] === PART.rack) at.push(i % k.art.w - k.car.ox); const a = Math.min(...at), e = Math.max(...at); fits++; if (a < -8 || e > k.car.len * 0.72) bad.push(`${id}: escada fora do teto (${a} a ${e} de ${k.car.len})`); }
  for (const l of LIVERIES) { const k = compose(src, id, { ...STOCK, ...l.look }, parts, 0), f = renderStack(buildStack(k.art, k.car), 0.06), out = dress(f, { ...STOCK, ...l.look }, light); let n = 0; for (let i = 3; i < out.front.length; i += 4) if (out.front[i]) n++; fits++; if (n < src.w * src.h * 0.45) bad.push(`${id}: ${l.name} saiu quase vazio`); }
}

/* rivais */
globalThis.localStorage = { getItem: () => null, setItem() {} }; const { Sim, RACE } = await import('../js/street/traffic.js').catch((e) => { bad.push(`traffic.js nao abre fora do navegador: ${e.message}`); return {}; }); const times = [];
if (Sim && on('rivais')) for (const p of ENGINE_PROFILES) for (let n = 0; n < 4; n++) {
  const look = outfit(p.id, n > 1), { setup, profile } = tuneUp(p); if (!look.paint || (look.vinyl !== null && look.stripe)) bad.push(`${p.id}: rival com vinil e faixa juntos`); const s = new Sim(profile); s.v = 60 / 3.6; s.gear = s.fit(true); let x = 0, t = 0; while (x < RACE && t < 120) { s.step(1 / 60, 0, true); x += s.v / 60; t += 1 / 60; } times.push([t, p.id, s.v * 3.6]); const lim = kindOf(p.id) === 'pesado' ? 90 : 40; if (!(t > 11 && t < lim)) bad.push(`${p.id} ${JSON.stringify(setup)}: ${RACE} m em ${t.toFixed(1)} s`);
}
/* viatura em perseguicao encosta de proposito, e nao conta. transito: um jogador que nao faz besteira (mantem distancia, as vezes troca de faixa ou freia) nao pode ser atingido */
if (Sim && on('transito')) {
  const { Traffic } = await import('../js/street/traffic.js'), tally = { atras: 0, lado: 0, frente: 0 }, MIN = 12; let near = 0, passed = 0, steps = 0;
  for (const [name, speed] of [['passeio', 24], ['rapido', 50], ['parando', 30]]) {
    const me = { x: 0, y: 2, lane: 2, v: speed, len: 4.5, profile: () => ENGINE_PROFILES[(Math.random() * ENGINE_PROFILES.length) | 0], nudge() {} }, audio = { ready: false, blip() {} }, T = new Traffic({ shop: null, engines: ENGINE_PROFILES, audio, me, say() {}, build: async () => ({ kit: { car: { len: 216 } }, sets: [{ r: 17 }], wear() {} }) });
    const dt = 1 / 30; let want = speed, moved = -9; const ahead = new Map(); for (let t = 0; t < MIN * 60; t += dt) {
      if (T.list.length < 5) await Promise.resolve(); if (name === 'parando') want = (t % 24) < 7 ? 0 : 34;
      let gap = 999, lv = 99; for (const r of T.list) if (r.x > me.x && Math.abs(r.y - me.y) < 0.8) { const g = r.x - me.x - 4.6; if (g < gap) { gap = g; lv = r.sim.v; } }
      const clear = (to) => to >= 0 && to < 4 && T.list.every((r) => Math.abs(r.y - to) > 0.9 && r.lane !== to || Math.abs(r.x - me.x) > 11 + Math.abs(r.sim.v - me.v) * 1.6); if (t - moved > 4 && gap < 14 + (me.v - lv) * 3) { for (const to of [me.lane - 1, me.lane + 1]) if (clear(to)) { me.lane = to; moved = t; break; } }
      const a = Math.min((want - me.v) * 0.8, 2.6 * (1 - Math.pow((3 + me.v * 0.8 + Math.max(0, me.v * (me.v - lv) / 7)) / Math.max(0.6, gap), 2))); me.v = Math.max(0, me.v + Math.max(-9, Math.min(5, a)) * dt); me.x += me.v * dt; const dy = me.lane - me.y; me.y += Math.max(-2.5 * dt, Math.min(2.5 * dt, dy)); T.step(dt, t);
      for (const e of T.events) if (!e.r?.cop && (e.kind === 'lado' || e.kind === 'bateu')) tally[e.kind === 'lado' ? 'lado' : e.r.x < me.x ? 'atras' : 'frente']++;
      steps++; for (const r of T.list) { if (Math.abs(r.x - me.x) < 20) near++; const f = r.x > me.x, was = ahead.get(r.id); if (was !== undefined && was !== f && Math.abs(r.x - me.x) < 20) passed++; ahead.set(r.id, f); }
    }
  }
  console.log(`transito: ${MIN * 3} minutos, batidas por tras ${tally.atras}, de lado ${tally.lado}, na frente ${tally.frente}; ${passed} ultrapassagens, ${(near / steps).toFixed(2)} carros a menos de 20 m`); if (passed < 60) bad.push('o teste de transito nao encontrou transito'); if (tally.atras + tally.lado + tally.frente > 2) bad.push('os rivais ainda batem no jogador');
}
/* racha: so com os dois emparelhados, e com uma chegada so */
if (Sim && on('racha')) {
  const { Traffic } = await import('../js/street/traffic.js'), P = ENGINE_PROFILES.find((p) => p.id === '2jz-gte'), W = ENGINE_PROFILES.find((p) => p.id === 'gm-vectra-8v'), dt = 1 / 60;
  const stage = (v, dx) => { const me = { x: 0, y: 2, lane: 2, v, len: 4.5, profile: () => P, nudge() {} }, log = [], T = new Traffic({ shop: null, engines: ENGINE_PROFILES, audio: { ready: false, blip() {} }, me, say: (t, n) => log.push(`${t}: ${n}`), build: async () => null }); T.waiting = true; T.police.step = () => {}; const r = { id: 1, base: W, p: W, label: 'motor original', name: 'Teste', sim: new Sim(W), k: 0.8, s: 1, dare: true, lane: 1, y: 1, x: dx, turn: 0, a: 0, angle: 0, think: 999, hit: 0, len: 4.5, ride: { sets: [{ r: 17 }] } }; r.sim.v = 30; r.sim.gear = r.sim.fit(false); T.list = [r]; T.silence(); return { me, T, r, log, t: 0, run(s, f) { for (let n = 0; n < s * 60 && !(f && f()); n++) { this.t += dt; me.x += me.v * dt; T.step(dt, this.t); } } }; };
  let a = stage(42, 25); a.run(6); if (a.T.race) bad.push('racha: comecou so de passar perto'); if (a.T.call) bad.push('racha: o convite nao acabou depois de passar');
  a = stage(30, 9); a.run(6, () => a.T.race); if (a.T.race) bad.push('racha: comecou com o outro 9 m a frente');
  a = stage(30, 1); a.run(4, () => a.T.race); if (!a.T.race) bad.push('racha: nao comecou com os dois emparelhados'); else {
    a.run(4, () => a.T.race && a.T.race.state === 'valendo'); const q = a.T.race; if (!q || q.state !== 'valendo') bad.push('racha: nao largou'); else { const from = Math.max(a.me.x, a.r.x), g0 = q.gap; a.me.v = 42; a.run(3); if (Math.abs((q.mine - q.his) * 1000 - (a.me.x - a.r.x)) > 0.5) bad.push('racha: o placar nao bate com a distancia real'); if (q.gap < g0 + 5) bad.push('racha: a diferenca nao cresceu'); a.run(60, () => !a.T.race); const end = a.log.at(-1); if (!/^Você venceu/.test(end)) bad.push(`racha: quem estava na frente perdeu (${end})`); if (a.me.x - from < 300) bad.push('racha: acabou cedo demais'); console.log(`racha: ${a.log.join(' / ')}`); }
  }
  a = stage(30, 1); a.run(4, () => a.T.race); a.me.v = 48; a.run(3, () => !a.T.race || a.T.race.state === 'valendo'); if (a.T.race) bad.push('racha: largou com o jogador ja disparado');
}
times.sort((a, b) => a[0] - b[0]); if (times.length) console.log(`rivais: o mais rapido ${times[0][1]} em ${times[0][0].toFixed(1)} s a ${times[0][2].toFixed(0)} km/h, o mais lento ${times.at(-1)[1]} em ${times.at(-1)[0].toFixed(1)} s`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); console.log(`${bad.length} problemas`); process.exit(1); } console.log(`certo${on('pecas') ? `: ${fits} montagens` : on('rivais') ? `: ${times.length} rivais` : ''}`);
