/*
 * style.js - como os rivais se vestem e o que tem no motor deles.
 *
 * Sorteio com gosto: cada tipo de carro tem as cores, as rodas e as pecas que
 * combinam com ele, e no maximo uma coisa chamativa por carro. Nada de cromado
 * com chama e asa de tres andares no mesmo sedan. O motor e montado com as
 * pecas da Oficina, entao o preparo muda o som e a forca, e a ponteira que se
 * ve e a que se ouve.
 */
import { factory, STOCK, BODIES, CAR_OF } from './data.js';
import { presetsFor, tidy, buildProfile } from '../setup/parts.js';

const any = (l) => l[Math.random() * l.length | 0], maybe = (p) => Math.random() < p, span = (a, b) => a + (b - a) * Math.random();
const KINDS = {
  jdm: ['vf-skyline-r34', 'vf-supra-brian', 'mw-supra-800', '2jz-gte', 'vf-s2000-suki', 'vf-nsx-mia', 'u2-350z-rachel', 'u2-g35', 'mw-evo-8', 'mw-rx7-bridge', 'cb-rx7-kenji', '1jz-gte', 'gtr-r35', 'honda-civic-15t'],
  euro: ['mw-m3-gtr', 'bmw-m3-e30', 'bmw-m3-e46', 'bmw-m5-e60', 'bmw-m5-f90', 'bmw-m3-g80', 'mw-cayman-baron', 'porsche-boxster-s', 'porsche-930-turbo', 'porsche-gt3-rs', 'porsche-992-gt3-rs', 'porsche-gt2-rs', 'alfa-busso', 'vw-20-tdi', 'vw-golf-18t', 'vw-jetta-gli'],
  luxo: ['mw-gallardo-v10', 'cb-lemans-darius', 'cb-db9-wolf', 'porsche-carrera-gt', 'porsche-918', 'murcielago-lp640', 'mclaren-f1', 'ferrari-599'],
  muscle: ['vf-charger-toretto', 'cb-charger-angie', 'mw-mustang-sc', 'mustang-v8-turbo', 'cb-corvette-cross', 'corvette-v8-cam', 'cummins-6bt', 'ford-maverick-302', 'gm-opala-41', 'gm-opala-diplomata', 'ford-f1000-mwm'],
  rua: ['generic-i4', 'ap-chevette', 'gm-vectra-8v', 'gm-vectra-16v', 'gm-vectra-v6', 'golf-vr6', 'gm-omega-30', 'gm-omega-41', 'gm-kadett-gsi', 'gm-astra-8v', 'gm-astra-gsi', 'gm-chevette-14', 'gm-corsa-10', 'gm-corsa-16', 'gm-corsa-18', 'vw-gol-gti', 'vw-voyage-ap', 'vw-voyage-16', 'vw-santana-20', 'fiat-uno-turbo', 'fiat-uno-fire', 'fiat-palio-18r', 'fiat-marea-turbo', 'ford-xr3-cht', 'vw-up-tsi', 'gm-cruze-14t', 'gm-cruze-sport6', 'fiat-punto-tjet'],
  pesado: ['mb-om352', 'scania-v8']
};
const pickup = (id) => { const b = BODIES[CAR_OF[id][0]]; return !!b.bed && !b.truck; };
export const kindOf = (id) => Object.keys(KINDS).find((k) => KINDS[k].includes(id)) || 'rua';

/* [pintura, acabamento, cores de roda que vao bem, cor de detalhe] */
const W = '#f2f4f8', K = '#15161a', GOLD = '#c9a24a', BRONZE = '#b06a35', SIL = '#c9ccd3', GUN = '#3a3c44', BLK = '#17181c', WHT = '#f4f4f6';
const COLORS = {
  jdm: [['#1b46a8', 'metalica', [GOLD, WHT, GUN], W], [W, 'solida', [GOLD, BLK, BRONZE], '#c8171d'], [K, 'metalica', [BRONZE, SIL, WHT], '#c9ced6'], ['#c9ced6', 'metalica', [GUN, BLK], '#1b46a8'], ['#c8171d', 'solida', [BLK, WHT], W], ['#f4c20d', 'solida', [BLK, GUN], K], ['#5a2a86', 'metalica', [SIL, GUN, BRONZE], '#c9ced6'], ['#f0720e', 'metalica', [BLK, SIL], K], ['#3a3f47', 'metalica', [BRONZE, SIL], '#c9ced6'], ['#1f9ed1', 'perolada', [WHT, GUN], W], ['#17604f', 'metalica', [GOLD, BRONZE], '#c9a86a']],
  euro: [['#c9ced6', 'metalica', [GUN, SIL], K], [K, 'metalica', [SIL, GUN], '#7d848e'], ['#5d1620', 'metalica', [SIL, GOLD], '#c9a86a'], ['#1b1f5e', 'metalica', [SIL, GUN], '#c9ced6'], ['#17604f', 'metalica', [GOLD, SIL], '#c9a86a'], ['#3a3f47', 'metalica', [BLK, SIL], '#c8171d'], [W, 'solida', [GUN, BLK], K], ['#c8171d', 'solida', [SIL, BLK], W], ['#7d848e', 'fosca', [BLK], K], ['#1f9ed1', 'solida', [BLK, WHT], W]],
  luxo: [['#c8171d', 'solida', [SIL, GUN], W], ['#f4c20d', 'perolada', [GUN, BLK], K], [K, 'metalica', [SIL, GUN], '#7d848e'], ['#c9ced6', 'metalica', [SIL, GUN], K], [W, 'perolada', [GUN, BLK], K], ['#e8590c', 'perolada', [BLK, GUN], K], ['#3a3f47', 'metalica', [SIL, BRONZE], '#c9ced6'], ['#1b46a8', 'metalica', [SIL, BLK], W], ['#3f9e2f', 'perolada', [BLK], K]],
  muscle: [[K, 'solida', [SIL], '#c8171d'], ['#c8171d', 'solida', [SIL, BLK], W], ['#1b46a8', 'metalica', [SIL], W], ['#e8590c', 'solida', [SIL, GUN], K], ['#f4c20d', 'solida', [SIL, BLK], K], ['#17604f', 'metalica', [SIL], W], [W, 'solida', [SIL, GUN], '#1b46a8'], ['#5d1620', 'candy', [SIL], K], ['#3a3f47', 'metalica', [SIL], K]],
  rua: [['#7d848e', 'metalica', [SIL, WHT], K], ['#c9ced6', 'metalica', [SIL, GUN], K], [K, 'solida', [SIL, WHT], '#7d848e'], ['#1b1f5e', 'metalica', [SIL, WHT], '#c9ced6'], ['#5d1620', 'metalica', [SIL, GOLD], '#c9a86a'], [W, 'solida', [SIL, BLK], K], ['#c8171d', 'solida', [WHT, SIL], W], ['#17604f', 'metalica', [SIL], W], ['#1b46a8', 'solida', [WHT, SIL], W], ['#8a5a2b', 'metalica', [SIL, GOLD], '#c9a86a']],
  pesado: [['#c8171d', 'solida', [], W], ['#1b46a8', 'solida', [], W], [W, 'solida', [], K], ['#f4c20d', 'solida', [], K], ['#17604f', 'solida', [], W], ['#1f9ed1', 'solida', [], W], ['#e8590c', 'solida', [], K]]
};
const RIMS = { jdm: [2, 3, 4, 7, 8, 25, 26, 28, 30, 31, 32, 36, 46], euro: [1, 4, 5, 6, 14, 19, 20, 47], luxo: [1, 4, 14, 19, 20, 46], muscle: [11, 0, 8, 28], rua: [3, 0, 12, 25, 31, 6, 33] };
/* asas por nivel de preparo: rua e pista */
const WINGS = { jdm: [[1, 3, 9], [9, 10, 11]], euro: [[0, 1], [1, 10]], luxo: [[0], [10]], muscle: [[0, 1], [1]], rua: [[0, 1], [3]] };
/* vinil colorido so sobre a pintura em que ele aparece bem */
const LOUD = { 8: [K, '#f0720e', '#3a3f47'], 9: ['#c9ced6', W], 10: [W, '#c9ced6'], 11: [K, W], 12: [W, K], 13: [K], 14: [K, '#3a3f47'], 15: [K, '#c9ced6'] };

export function outfit(id, night) {
  const kind = kindOf(id), base = factory(id); if (kind === 'pesado') return { ...base, paint: any(COLORS.pesado)[0], finish: 'solida', bed: maybe(0.5) ? any(['verde', 'bege', 'laranja', 'preta']) : null };
  if (maybe(0.16)) return base;   // alguns andam como sairam da fabrica
  const [paint, finish, rims, accent] = any(COLORS[kind]), look = { ...STOCK, paint, finish, second: accent, caliper: any(['#c8171d', '#c8171d', '#f4c20d', GUN]), glass: maybe(0.4) ? 'fume' : 'original' }, r = Math.random(), level = pickup(id) ? 0 : r < 0.36 ? 0 : r < 0.80 ? 1 : 2, stockWing = !!BODIES[CAR_OF[id][0]].cut;
  Object.assign(look, { rim: maybe(0.82) ? any(RIMS[kind]) : null, rimColor: any(rims), size: Number(span(0.99, 1.05).toFixed(2)), tire: Number(span(kind === 'muscle' ? 0.62 : 0.72, kind === 'muscle' ? 0.72 : 0.82).toFixed(2)), ride: pickup(id) ? Math.round(span(0, 9)) : -Math.round(span(1, 2 + level * 2)) });
  if (level) {
    if (!stockWing || maybe(0.35)) look.wing = any(WINGS[kind][level - 1]); look.lip = level === 2 ? any([2, 3, 5]) : any([0, 1]); look.skirt = level === 2 ? any([3, 6]) : any([0, 1]); if (level === 2 || maybe(0.4)) look.diff = level === 2 ? 1 : any([0, 2]);
    if (level === 2 && kind !== 'luxo') { look.flare = any(kind === 'muscle' ? [2] : [1, 2, 3, 6]); look.track = Math.round(span(1, 3)); look.camber = Math.round(span(0, 3)); }
    if (kind === 'jdm' && maybe(0.25)) look.hood = 'grelhas';
  }
  if (/uno/.test(id) && maybe(0.55)) look.rack = any([1, 1, 2, 3, 4, 5]);   // Uno com escada
  if (pickup(id) && maybe(0.35)) look.bed = any(['preta', 'preta', 'bege']);
  if (kind === 'muscle') { const h = Math.random(); look.hood = h < 0.10 && !pickup(id) ? 'blower' : h < 0.34 ? 'cowl' : h < 0.5 ? 'tomada' : null; if (maybe(0.5)) { look.stripe = any(['dupla', 'dupla', 'larga', 'lateral']); look.stripeColor = accent; } return look; }
  /* uma coisa chamativa, no maximo */
  const loud = Object.keys(LOUD).filter((v) => LOUD[v].includes(paint)), g = Math.random();
  if (kind === 'jdm') { if (g < 0.16 && loud.length) look.vinyl = Number(any(loud)); else if (g < 0.34) { look.vinyl = any([0, 2, 3, 5, 6]); look.vinylColor = accent; } else if (g < 0.42) { look.stripe = 'rali'; look.stripeColor = accent; } } else if (kind === 'euro' && g < 0.14) { look.stripe = any(['lateral', 'dupla']); look.stripeColor = accent; } else if (kind === 'rua' && g < 0.10) { look.stripe = 'lateral'; look.stripeColor = accent; }
  if (night && kind === 'jdm' && maybe(0.3)) look.neon = any(['#2fd0ff', '#3a5bff', '#a03fff']);
  return look;
}

/* ---------------- motor ---------------- */
const RECIPES = { jdm: ['drift', 'drift', 'rua', 'arrancada'], euro: ['europeu', 'europeu', 'rua', 'discreto'], luxo: ['europeu', 'lemans', 'rua'], muscle: ['muscle', 'muscle', 'arrancada', 'rua'], rua: ['rua', 'rua', 'drift', 'discreto', 'arrancada'], pesado: ['rua', 'discreto'] };
const TIPS = { jdm: ['canhao', 'pista', 'discreta', 'titanio', 'abafada'], euro: ['titanio', 'quadrupla', 'discreta', 'tripla'], luxo: ['titanio', 'tripla', 'quadrupla', 'megafone'], muscle: ['boomtube', 'sidepipe', 'quadrupla'], rua: ['discreta', 'pista', 'canhao', 'flauta'], pesado: ['chamine'] };
const built = (base, setup, label) => { setup = tidy(base, setup); const profile = Object.keys(setup).length ? buildProfile(base, setup) : base; if (setup.remap) profile.ecu = { ...profile.ecu, backfireMode: 'overrun' }; return { setup, profile, label: Object.keys(setup).length ? label : 'motor original' }; };
/* o que da forca, da peca mais comum para a mais extrema. `level` 0..1 diz ate onde ele foi */
const POWER = [['combustivel', 'premium', 0.04], ['admissao', 'filtro', 0.08], ['catalisador', 'esportivo', 0.12], ['remap', 'pops', 0.18], ['comando', 'esportivo', 0.26], ['coletor', 'curto', 0.34], ['abafador', 'direto', 0.42], ['combustivel', 'etanol', 0.48], ['admissao', 'grosso', 0.54], ['turbo', 'grande', 0.62], ['pistoes', 'forjado', 0.68], ['catalisador', 'sem', 0.72], ['comando', 'bravo', 0.78], ['cambio', 'retos', 0.84], ['combustivel', 'corrida', 0.90], ['pistoes', 'giro', 0.95]];
export function tuneTo(base, level) { const setup = {}; for (const [part, id, at] of POWER) if (level >= at) setup[part] = id; if (level > 0.1) setup.ponteira = any(TIPS[kindOf(base.id)]); return built(base, setup, level < 0.3 ? 'preparo leve' : level < 0.6 ? 'preparo de rua' : level < 0.88 ? 'preparo pesado' : 'preparo de pista'); }
/** devolve { setup, profile, label } */
export function tuneUp(base) {
  const kind = kindOf(base.id), r = Math.random(); let setup = {}, label = 'motor original';
  if (r > 0.20 && r < 0.64) { const list = presetsFor(base), id = any(RECIPES[kind]), p = list.find((x) => x.id === id) || list[0]; if (p) { setup = { ...p.setup }; label = `preparo ${p.name.toLowerCase()}`; if (maybe(0.4)) setup.ponteira = any(TIPS[kind]); } }
  else if (r >= 0.64) {
    setup = { ponteira: any(TIPS[kind]), catalisador: any(['esportivo', 'esportivo', 'sem']), abafador: any(kind === 'muscle' ? ['camaras', 'glasspack', 'direto'] : ['esportivo', 'esportivo', 'valvula', 'direto']) }; if (maybe(0.6)) setup.admissao = any(['filtro', 'curta', 'frio', 'carbono']); if (maybe(0.45)) setup.remap = any(['pops', 'borbulha', 'borbulha']); if (maybe(0.35)) setup.comando = 'esportivo'; if (maybe(0.3)) setup.escape = any(['x', 'h', 'duplo']); if (maybe(0.25)) setup.volante = 'leve'; label = 'escape e admissão';
  }
  return built(base, setup, label);
}
