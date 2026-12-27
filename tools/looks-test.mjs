/*
 * looks-test.mjs - confere a tabela de aparencia da oficina: toda marca e todo
 * acabamento citados existem, todo motor tem a sua cara de fabrica, e tirar o
 * que voltou ao original nao perde nem inventa escolha.
 *
 *   node tools/looks-test.mjs
 */
import { AREAS, BRANDS, FINISH, FACTORY, SLOT, SLOTS, table, tidyLook, wearing, signOf } from '../js/setup/looks.js';
import { ENGINE_PROFILES } from '../js/engines/index.js';

const bad = [], ok = (c, m) => { if (!c) bad.push(m); }, hex = (c) => /^#[0-9a-f]{6}$/i.test(c);
const ids = new Set(ENGINE_PROFILES.map((p) => p.id)), used = new Set();
for (const id of ids) ok(FACTORY[id], `${id}: sem cara de fabrica`);
for (const [id, f] of Object.entries(FACTORY)) { ok(ids.has(id), `FACTORY tem ${id}, que nao e um motor`); for (const a of AREAS) if (f[a.id]) { ok(FINISH[f[a.id][0]], `${id}.${a.id}: acabamento ${f[a.id][0]}`); if (f[a.id][1]) ok(hex(f[a.id][1]), `${id}.${a.id}: cor ${f[a.id][1]}`); } }
for (const a of AREAS) {
  for (const s of [...a.main, ...(a.also || [])]) ok(s in SLOT, `${a.id}: material ${s}`);
  for (const f of a.fin) ok(FINISH[f] && FINISH[f].p, `${a.id}: acabamento ${f}`);
  for (const b of a.brands || []) { used.add(b); ok(BRANDS[b], `${a.id}: marca ${b}`); }
  for (const [b, f] of Object.entries(a.fit || {})) { ok((a.brands || []).includes(b), `${a.id}: fit de ${b}, que nao esta na lista`); ok(FINISH[f[0]], `${a.id}.fit.${b}: ${f[0]}`); if (f[1]) { ok(hex(f[1]), `${a.id}.fit.${b}: cor`); ok(FINISH[f[0]].any, `${a.id}.fit.${b}: ${f[0]} nao aceita cor`); } }
  if (a.filter) for (const b of a.brands) ok(hex(a.filter[b] || ''), `${a.id}: filtro sem cor para ${b}`);
}
for (const [k, b] of Object.entries(BRANDS)) { ok(used.has(k), `marca ${k} nao aparece em nenhuma peca`); ok(b.name && hex(b.c) && (!b.bg || hex(b.bg)), `marca ${k}: dados`); }
let n = 0; for (const id of ids) for (const a of AREAS) for (const b of [null, ...(a.brands || [])]) for (const m of [null, a.fin[0]]) {
  const look = tidyLook({ [a.id]: { b, m, c: '#123456' } }), t = table(id, look), w = wearing(a, id, look), s = signOf(a, id, look); n++;
  ok(t.length === SLOTS.length * 12 && t.every(Number.isFinite), `${id}.${a.id}: tabela`); ok(!b || w.b === b, `${id}.${a.id}: perdeu a marca ${b}`); ok(!b || (s && s.text), `${id}.${a.id}: ${b} sem letreiro`); ok(JSON.stringify(tidyLook(look)) === JSON.stringify(look), `${id}.${a.id}: tidyLook muda na segunda vez`);
}
ok(Object.keys(tidyLook({ abafador: { b: 'inventada', m: 'nada', c: 'azul' }, xis: { b: 'hks' } })).length === 0, 'tidyLook aceitou lixo'); ok(SLOTS.length <= 96, 'materiais demais para a textura');
for (const m of bad.slice(0, 20)) console.log('  ' + m); console.log(bad.length ? `${bad.length} problemas` : `tudo certo: ${AREAS.length} pecas, ${Object.keys(BRANDS).length} marcas, ${n} combinacoes`); process.exit(bad.length ? 1 : 0);
