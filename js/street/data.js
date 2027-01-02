/*
 * data.js - so dados: qual carroceria cada motor usa, como cada uma sai de
 * fabrica e o que da para trocar nela. Para acrescentar um carro: uma linha em
 * BODIES (e o PNG em art/cars), e o motor em CAR_OF.
 */
/* back: false, sem vigia (capota de lona, caminhao); 'grelha', tampa de motor. front: false, sem para-brisa a vista de cima.
   wide: largura em pixels (48 por metro). cut: a asa de fabrica, [x0, x1, linha em x0, linha em x1]
   contada do alto; acima dela tudo sai quando entra outra asa. fixed: ela e da largura do carro, colada na
   tampa (com uma cor: nao e pintada). mid: motor atras. hatch: a asa vai no teto.
   rack: cabe a escada no teto. top: cor do teto de vinil, ou false para o teto sair sempre pintado.
   deck: comprimento da tampa do porta-malas, quando ela e tao alta que o vidro nao acharia onde parar.
   band: faixas pretas do capo, de onde a onde na largura. bed: cacamba, em pixels a partir da traseira; floor e a altura do fundo, wall onde comeca a parede */
const B = (name, wide, more) => ({ name, wide, ...more });
export const BODIES = {
  'nissan-skyline-r34': B('Skyline GT-R R34', 86, { cut: [0, 26, 18, 18] }), 'toyota-supra-mk4': B('Supra', 87, { cut: [0, 28, 21, 18] }), 'dodge-charger-1970': B('Charger R/T', 93),
  'honda-s2000': B('S2000', 84, { back: false }), 'honda-nsx': B('NSX', 87, { cut: [0, 34, 17, 16], mid: true }), 'nissan-350z': B('350Z', 87), 'infiniti-g35-coupe': B('G35 Coupe', 87), 'bmw-m3-e46': B('M3 E46', 85),
  'ford-mustang-2005': B('Mustang GT 2005', 90, { cut: [0, 22, 18, 17] }), 'mitsubishi-evo-8': B('Lancer Evo VIII', 85, { cut: [0, 25, 21, 20] }), 'mazda-rx7-fd': B('RX-7', 84, { cut: [0, 27, 20, 18] }),
  'lamborghini-gallardo': B('Gallardo', 91, { mid: true, back: 'grelha' }), 'porsche-cayman-987': B('Cayman S', 86, { mid: true }), 'aston-martin-db9': B('DB9', 90), 'audi-le-mans-quattro': B('Le Mans quattro', 91, { mid: true }),
  'chevrolet-corvette-c6': B('Corvette Z06', 92), 'chevrolet-chevette': B('Chevette', 75), 'chevrolet-vectra-b': B('Vectra', 82), 'vw-golf-mk3': B('Golf VR6', 81, { cut: [14, 23, 8, 1], hatch: 22 }),
  'alfa-romeo-156-gta': B('156 GTA', 85), 'toyota-chaser-jzx100': B('Chaser', 84, { cut: [0, 18, 18, 18] }), 'bmw-m3-e30': B('M3 E30', 81, { cut: [0, 24, 20, 20] }), 'bmw-m5-e60': B('M5 E60', 89),
  'bmw-m5-f90': B('M5 F90', 91), 'bmw-m3-g80': B('M3 G80', 91), 'porsche-boxster-986': B('Boxster S', 85, { mid: true, back: false }), 'porsche-930': B('911 Turbo', 85, { cut: [0, 27, 26, 20], mid: true, solid: true }),
  'porsche-992-gt3-rs': B('911 GT3 RS', 91, { cut: [0, 30, 21, 17], mid: true }), 'porsche-991-gt2-rs': B('911 GT2 RS', 90, { cut: [0, 30, 24, 17], mid: true }), 'porsche-carrera-gt': B('Carrera GT', 92, { cut: [0, 28, 18, 15], mid: true, back: 'grelha' }),
  'porsche-918': B('918 Spyder', 93, { cut: [0, 18, 20, 17], mid: true, back: 'grelha' }), 'nissan-gtr-r35': B('GT-R R35', 91, { cut: [0, 26, 19, 18] }), 'ford-mustang-2018': B('Mustang GT', 92), 'lamborghini-murcielago': B('Murciélago', 99, { mid: true, back: 'grelha' }),
  'mclaren-f1': B('McLaren F1', 87, { mid: true, back: 'grelha' }), 'ferrari-599': B('599 GTB', 94), 'vw-golf-mk7': B('Golf TDI', 86, { hatch: 26 }), 'dodge-ram-1994': B('Ram 2500', 97, { boxy: true, back: false, bed: { from: 5, to: 128, floor: 58, wall: 0.77, skin: 'liner', bows: 4 } }),
  'mercedes-1113': B('Mercedes 1113', 113, { boxy: true, truck: true, back: false, bed: { from: 4, to: 199, floor: 80, wall: 0.80, skin: 'madeira', bows: 6 } }), 'scania-v8': B('Scania V8', 125, { boxy: true, truck: true, back: false, front: false, head: [0.12, 0.25] }),
  // brasileiros
  'chevrolet-opala-coupe': B('Opala Comodoro', 85, { top: [40, 39, 43] }), 'chevrolet-opala-sedan': B('Opala Diplomata', 85), 'chevrolet-omega-sedan': B('Omega CD', 84), 'chevrolet-omega-suprema': B('Omega Suprema', 84, { hatch: 18, rack: true }),
  'chevrolet-kadett': B('Kadett GSi', 80, { cut: [0, 14, 20, 17], fixed: true, rack: true }), 'chevrolet-astra-99': B('Astra 1999', 82, { deck: 11, rack: true }), 'chevrolet-astra-gsi': B('Astra GSi', 82, { cut: [0, 13, 20, 19], fixed: true, rack: true }), 'chevrolet-chevette-73': B('Chevette tubarão', 75, { rack: true }),
  'chevrolet-corsa-wind': B('Corsa Wind', 77, { hatch: 22, rack: true }), 'chevrolet-corsa-sedan': B('Corsa Sedan', 77, { deck: 26, rack: true }), 'chevrolet-corsa-c': B('Corsa 1.8', 79, { cut: [12, 24, 10, 1], fixed: true, hatch: 22, rack: true }), 'honda-civic-g10': B('Civic G10', 86),
  'vw-gol-gti': B('Gol GTi', 77, { top: false, cut: [0, 13, 20, 16], fixed: [52, 53, 60], rack: true }), 'vw-voyage-quadrado': B('Voyage GLS', 77, { rack: true }), 'vw-voyage-g5': B('Voyage 1.6', 79, { rack: true }), 'vw-santana': B('Santana GLS', 81, { rack: true }),
  'fiat-uno-turbo': B('Uno Turbo', 75, { cut: [14, 22, 9, 1], fixed: true, hatch: 20, rack: true }), 'fiat-uno-novo': B('Uno Way', 79, { hatch: 16, rack: true }), 'fiat-palio': B('Palio 1.8R', 78, { cut: [22, 31, 7, 1], fixed: true, hatch: 28, rack: true }), 'fiat-marea': B('Marea Turbo', 84, { deck: 24, rack: true }),
  'vw-golf-mk4': B('Golf GTI mk4', 83, { cut: [18, 25, 9, 2], fixed: true, hatch: 26, rack: true }), 'ford-maverick-gt': B('Maverick GT', 86, { top: false, band: [0.20, 0.62] }), 'ford-escort-xr3': B('Escort XR3', 79, { cut: [0, 18, 24, 21], fixed: [44, 45, 50], rack: true }), 'ford-f1000': B('F-1000', 97, { boxy: true, back: false, bed: { from: 6, to: 106, floor: 47, wall: 0.77, skin: 'liner', bows: 4 } }),
  'vw-jetta-gli': B('Jetta GLI', 86, { top: false }), 'vw-up-tsi': B('up! TSI', 79, { top: [36, 36, 41], cut: [13, 22, 9, 2], fixed: true, hatch: 22, rack: true }), 'chevrolet-cruze-sedan': B('Cruze LTZ', 87, { deck: 24 }), 'chevrolet-cruze-hatch': B('Cruze Sport6', 87, { cut: [22, 30, 9, 4], fixed: true, hatch: 28 }),
  'fiat-punto-tjet': B('Punto T-Jet', 81, { cut: [20, 30, 8, 1], fixed: true, hatch: 28, rack: true })
};

/* motor -> [carroceria, como sai de fabrica] */
const C = (body, paint, more) => [body, { paint, ...more }];
export const CAR_OF = {
  'vf-skyline-r34': C('nissan-skyline-r34', '#c9ced6', { finish: 'metalica', vinyl: 9 }), 'vf-supra-brian': C('toyota-supra-mk4', '#f0720e', { finish: 'perolada', second: '#ffd23f', vinyl: 8, wing: 7 }),
  'vf-charger-toretto': C('dodge-charger-1970', '#17171b', { hood: 'blower' }), 'vf-s2000-suki': C('honda-s2000', '#ef3f93', { finish: 'candy', vinyl: 10, wing: 9, skirt: 1, lip: 1 }), 'vf-nsx-mia': C('honda-nsx', '#1b1c22', { finish: 'metalica' }),
  'u2-350z-rachel': C('nissan-350z', '#1f8fc4', { finish: 'perolada', second: '#b6ff5c', vinyl: 0, vinylColor: '#e8f4ff', wing: 1, skirt: 1 }), 'u2-g35': C('infiniti-g35-coupe', '#8a3b1e', { finish: 'metalica' }),
  'mw-m3-gtr': C('bmw-m3-e46', '#cfd4dc', { finish: 'metalica', vinyl: 2, vinylColor: '#1d56c9', wing: 9, hood: 'grelhas', lip: 2 }), 'mw-mustang-sc': C('ford-mustang-2005', '#1b46a8', { finish: 'metalica', stripe: 'dupla', stripeColor: '#f2f4f8', hood: 'tomada' }),
  'mw-supra-800': C('toyota-supra-mk4', '#5a2a86', { finish: 'metalica', lip: 2, rim: 31, rimColor: '#b98a4a' }), 'mw-evo-8': C('mitsubishi-evo-8', '#f2f3f5', { stripe: 'rali', stripeColor: '#d8202c', rim: 32, rimColor: '#f4f4f6' }),
  'mw-rx7-bridge': C('mazda-rx7-fd', '#f5c518', { wing: 10, lip: 5, flare: 3, rim: 26, rimColor: '#3a3c44' }), 'mw-gallardo-v10': C('lamborghini-gallardo', '#f4c20d', { finish: 'perolada', second: '#fff2a8' }), 'mw-cayman-baron': C('porsche-cayman-987', '#1a1a1e', { vinyl: 13 }),
  'cb-db9-wolf': C('aston-martin-db9', '#3a4048', { finish: 'metalica', vinyl: 3, vinylColor: '#9fb4c8' }), 'cb-rx7-kenji': C('mazda-rx7-fd', '#b3161f', { vinyl: 4, vinylColor: '#1a1a1e', wing: 3, skirt: 2 }), 'cb-charger-angie': C('dodge-charger-1970', '#d9541e', { stripe: 'abelha', stripeColor: '#16161a' }),
  'cb-lemans-darius': C('audi-le-mans-quattro', '#22252b', { finish: 'metalica', vinyl: 6, vinylColor: '#c41f2c' }), 'cb-corvette-cross': C('chevrolet-corvette-c6', '#15171b', { stripe: 'dupla', stripeColor: '#8d949e' }),
  'generic-i4': C('vw-golf-mk3', '#4f8f8c', { rim: 10 }), 'ap-chevette': C('chevrolet-chevette', '#3c78b8', { hood: 'grelhas', rim: 40, rimColor: '#c9ccd3' }), 'gm-vectra-8v': C('chevrolet-vectra-b', '#1f4d3a', { finish: 'metalica' }), 'gm-vectra-16v': C('chevrolet-vectra-b', '#9aa3ad', { finish: 'metalica' }), 'gm-vectra-v6': C('chevrolet-vectra-b', '#5e1a26', { finish: 'metalica', wing: 0 }),
  'golf-vr6': C('vw-golf-mk3', '#2a2f7a', { finish: 'perolada', second: '#6b55c9' }), 'alfa-busso': C('alfa-romeo-156-gta', '#b01020'), '2jz-gte': C('toyota-supra-mk4', '#17604f', { finish: 'perolada', second: '#3fd0a8' }), '1jz-gte': C('toyota-chaser-jzx100', '#eef0f2', { finish: 'perolada', second: '#bcd3ff' }),
  'bmw-m3-e30': C('bmw-m3-e30', '#c5161d'), 'bmw-m3-e46': C('bmw-m3-e46', '#3aa0c9', { finish: 'metalica' }), 'bmw-m5-e60': C('bmw-m5-e60', '#5d1620', { finish: 'metalica' }), 'bmw-m5-f90': C('bmw-m5-f90', '#1c3f9c', { finish: 'metalica' }), 'bmw-m3-g80': C('bmw-m3-g80', '#1f6b45', { finish: 'metalica' }),
  'porsche-boxster-s': C('porsche-boxster-986', '#27506e', { finish: 'metalica' }), 'porsche-930-turbo': C('porsche-930', '#c8171d'), 'porsche-gt3-rs': C('porsche-992-gt3-rs', '#f0f1f3', { rimColor: '#c8171d' }), 'porsche-992-gt3-rs': C('porsche-992-gt3-rs', '#68b32e'), 'porsche-gt2-rs': C('porsche-991-gt2-rs', '#1f9ed1'),
  'porsche-carrera-gt': C('porsche-carrera-gt', '#b9bec6', { finish: 'metalica' }), 'porsche-918': C('porsche-918', '#a61420', { stripe: 'rali', stripeColor: '#f4f4f6' }), 'gtr-r35': C('nissan-gtr-r35', '#4a4f58', { finish: 'metalica' }),
  'corvette-v8-cam': C('chevrolet-corvette-c6', '#c8171d', { stripe: 'dupla', stripeColor: '#16161a', hood: 'cowl' }), 'mustang-v8-turbo': C('ford-mustang-2018', '#e8590c'), 'murcielago-lp640': C('lamborghini-murcielago', '#7fc41c', { finish: 'perolada', second: '#e6ff8a' }), 'mclaren-f1': C('mclaren-f1', '#f07a12'), 'ferrari-599': C('ferrari-599', '#c20d16'),
  'vw-20-tdi': C('vw-golf-mk7', '#a9afb8', { finish: 'metalica' }), 'cummins-6bt': C('dodge-ram-1994', '#7c1a22', { finish: 'metalica' }), 'mb-om352': C('mercedes-1113', '#2b6cb0'), 'scania-v8': C('scania-v8', '#b3202a', { finish: 'metalica' }),
  // brasileiros
  'gm-opala-41': C('chevrolet-opala-coupe', '#9a6a34', { finish: 'metalica' }), 'gm-opala-diplomata': C('chevrolet-opala-sedan', '#2c3138', { finish: 'metalica' }), 'gm-omega-30': C('chevrolet-omega-suprema', '#5d1620', { finish: 'metalica' }), 'gm-omega-41': C('chevrolet-omega-sedan', '#1f3b63', { finish: 'metalica' }),
  'gm-kadett-gsi': C('chevrolet-kadett', '#f2f3f5'), 'gm-astra-8v': C('chevrolet-astra-99', '#aab1ba', { finish: 'metalica' }), 'gm-astra-gsi': C('chevrolet-astra-gsi', '#1c3f9c', { finish: 'metalica' }), 'gm-chevette-14': C('chevrolet-chevette-73', '#d98a1f'),
  'gm-corsa-10': C('chevrolet-corsa-wind', '#1f7f78', { finish: 'metalica' }), 'gm-corsa-16': C('chevrolet-corsa-sedan', '#7d848e', { finish: 'metalica' }), 'gm-corsa-18': C('chevrolet-corsa-c', '#1b6fb8', { finish: 'metalica' }), 'honda-civic-15t': C('honda-civic-g10', '#f2f4f8', { finish: 'perolada', second: '#cfe0ff' }),
  'vw-gol-gti': C('vw-gol-gti', '#1f3a7a', { finish: 'metalica' }), 'vw-voyage-ap': C('vw-voyage-quadrado', '#6d1a24', { finish: 'metalica' }), 'vw-voyage-16': C('vw-voyage-g5', '#17181c'), 'vw-santana-20': C('vw-santana', '#a99a78', { finish: 'metalica' }),
  'fiat-uno-turbo': C('fiat-uno-turbo', '#f4c20d'), 'fiat-uno-fire': C('fiat-uno-novo', '#f2f4f8', { rack: 1 }), 'fiat-palio-18r': C('fiat-palio', '#c8171d'), 'fiat-marea-turbo': C('fiat-marea', '#3a3f47', { finish: 'metalica' }),
  'vw-golf-18t': C('vw-golf-mk4', '#c9ced6', { finish: 'metalica' }), 'ford-maverick-302': C('ford-maverick-gt', '#e0591b', { stripe: 'lateral', stripeColor: '#16161a' }), 'ford-xr3-cht': C('ford-escort-xr3', '#c8171d'), 'ford-f1000-mwm': C('ford-f1000', '#7a3b1e', { finish: 'metalica' }),
  'vw-jetta-gli': C('vw-jetta-gli', '#22262d', { finish: 'metalica' }), 'vw-up-tsi': C('vw-up-tsi', '#c0141c'), 'gm-cruze-14t': C('chevrolet-cruze-sedan', '#5a6068', { finish: 'metalica' }), 'gm-cruze-sport6': C('chevrolet-cruze-hatch', '#1b5fa8', { finish: 'metalica' }), 'fiat-punto-tjet': C('fiat-punto-tjet', '#f0b90b')
};

export const STOCK = {
  paint: '#c8171d', finish: 'solida', second: '#7a3cff', glass: 'original', neon: null,
  vinyl: null, vinylColor: '#f2f4f8', vinylY: 0, vinylSize: 1, stripe: null, stripeColor: '#f2f4f8',
  rim: null, rimColor: '#c9ccd3', size: 1, tire: 0.74, caliper: '#c8171d',
  wing: 'original', flare: null, lip: null, skirt: null, diff: null, hood: null, tip: null,
  ride: 0, rake: 0, camber: 0, track: 0, bed: null, rack: null
};
/* lona da cacamba; sem nada, ela anda aberta */
export const TARPS = [{ id: null, name: 'Aberta' }, { id: 'preta', name: 'Lona preta', c: [44, 45, 52] }, { id: 'verde', name: 'Lona verde', c: [66, 84, 58] }, { id: 'bege', name: 'Lona bege', c: [168, 148, 112] }, { id: 'laranja', name: 'Lona laranja', c: [196, 98, 38] }];
/* o que vai em cima do teto, na ordem de art/parts/teto */
export const RACKS = ['Só o rack', 'Escada de alumínio', 'Escada extensível', 'Escada amarela', 'Escada de madeira', 'Kit do instalador'];
const KEYS = Object.keys(STOCK);
export const factory = (engine) => ({ ...STOCK, ...(CAR_OF[engine] || CAR_OF['generic-i4'])[1] });
/** so o que existe, com a cara de fabrica daquele motor no que faltar */
export function tidyStreet(engine, look) { const base = factory(engine), out = { ...base }; if (look) for (const k of KEYS) if (look[k] !== undefined) out[k] = look[k]; return out; }
/** guarda so o que mudou */
export function slim(engine, look) { const base = factory(engine), out = {}; for (const k of KEYS) if (look[k] !== base[k]) out[k] = look[k]; return out; }

/* ponteira da Oficina -> desenho em art/parts/escapes */
export const TIPS = { canhao: 0, canhaofechado: 1, pista: 2, abafada: 3, discreta: 4, titanio: 5, quadrupla: 6, tripla: 7, megafone: 8, italiana: 9, flauta: 10, boomtube: 11, sidepipe: 13, zoomies: 15, topo: 16, chamine: 17 };
export const tipOf = (setup) => TIPS[setup.ponteira] ?? (setup.escape === 'lateral' ? 12 : null);

/* ---------------- nomes ---------------- */
export const WINGS = ['Lip discreto', 'Ducktail', 'Ducktail alto', 'De fábrica esportivo', 'Arco', 'Rabo de baleia', 'Bandeja', 'Alumínio de dois andares', 'Alumínio de três andares', 'GT reta', 'GT pescoço de cisne', 'GT com placas', 'Arrancada', 'Chapa de arrancada', 'Rali dupla', 'De teto', 'De teto grande', 'Barbatana', 'Asa de 1970', 'Lâmina', 'Regulável', 'Com lanternas', 'Chapa dobrada', 'Hidráulica'];
/* como cada asa se parte: 'cor' (lamina pintada, suporte de outra cor), 'topo' (tudo da mesma cor: a
   lamina sao as linhas de cima), 'deitada' (ducktail e lip, macicos) e 'barbatana' (fina, no meio) */
export const WING_KIND = ['deitada', 'deitada', 'deitada', 'topo', 'topo', 'topo', 'cor', 'cor', 'cor', 'cor', 'cor', 'cor', 'cor', 'deitada', 'topo', 'topo', 'topo', 'barbatana', 'topo', 'deitada', 'cor', 'cor', 'topo', 'cor'];
/* para-lamas alargados, na ordem de FLARES. t: espessura em pixels numa roda comum; seam: emenda marcada na
   lataria (sem ela, o para-lama se dissolve na chapa); box: cantos retos; bolts: [quantos, tamanho];
   raw: 'plastico' ou 'chapa', sem pintura; slots: [angulo inicial, final, quantos] dos rasgos */
export const ARCHES = [
  { t: 2.4 }, { t: 4 }, { t: 5.6 }, { t: 4.8, seam: 1, bolts: [7, 1] }, { t: 4.8, seam: 1, box: 0.55 }, { t: 4.4, raw: 'plastico', bolts: [6, 1] }, { t: 4.8, seam: 1, bolts: [11, 1] }, { t: 6, seam: 1, twin: 1 },
  { t: 5, slots: [146, 176, 3] }, { t: 5.4, slots: [68, 112, 5] }, { t: 4.2, seam: 1, foot: 1 }, { t: 5.6, raw: 'plastico', blocks: 1 }, { t: 5.2, raw: 'plastico', bolts: [6, 2] }, { t: 6.4, bubble: 1 }, { t: 5.4, seam: 1, box: 0.85 }, { t: 4.8, raw: 'chapa', bolts: [5, 2] }
];
/** pecas que vieram desenhadas com a frente para a esquerda, por folha. Em `aero` as saias comecam no 6: viram
    a alta esculpida, a da falsa entrada, a de aleta e a de grelhas. Nos escapes, o side pipe */
export const BACKWARD = { asas: [0, 1, 2, 5, 6, 9, 10, 11, 12, 14, 17, 20, 23], aero: [7, 8, 9, 13], escapes: [13] };
export const FLARES = ['Friso fino', 'De rua', 'Largo', 'Parafusado', 'Quadrado', 'Plástico preto', 'Rebitado', 'Duplo', 'Com guelras', 'Com grelhas', 'Com saia', 'Off-road', 'Off-road parafusado', 'Bolha anos 70', 'Anguloso', 'Feito em casa'];
export const LIPS = ['Fino', 'Fundo', 'Splitter com hastes', 'Duas peças', 'Ponta alta', 'Canards'];
export const SKIRTS = ['Lâmina', 'Alta esculpida', 'Com falsa entrada', 'De pista com aleta', 'Em degrau', 'Com estribo', 'Tábua de carbono', 'Com grelhas'];
export const DIFFS = ['Aletas curtas', 'De pista', 'Lisa', 'Com gancho', 'Com luz de chuva', 'Cortada'];
export const HOODS = [{ id: 'tomada', name: 'Tomada de ar' }, { id: 'cowl', name: 'Cowl' }, { id: 'ram', name: 'Ram air' }, { id: 'grelhas', name: 'Grelhas' }, { id: 'blower', name: 'Blower' }, { id: 'cornetas', name: 'Cornetas' }];
export const RIMS = ['Cinco raios', 'Cinco raios duplos', 'Seis raios', 'Sete raios', 'Dez raios', 'Multi-raios', 'Mesh fina', 'Mesh funda', 'Cinco raios tala funda', 'Turbofan', 'De aço', 'Muscle', 'Pétalas', 'Raiada', 'Cubo central', 'Três raios', 'Disco', 'Spinner', 'Redemoinho', 'Y côncava', 'Dez côncava', 'Rali', 'Caminhão furada', 'Caminhão',
  'Cinco largos', 'Seis finos', 'Doze retos', 'Dez duplos', 'Tala funda', 'Em degrau', 'Três peças', 'Mesh com aba', 'Oito de rali', 'Sete retos', 'Cinco chatos', 'Sete abertos', 'Seis côncava', 'Estrela', 'Dezesseis finos', 'Quatro raios', 'Oito furos', 'Disco com rasgos', 'Turbofan 20 pás', 'Turbofan 10 pás', 'Duplos com aba', 'Y de seis', 'Time attack', 'Trama'];
export const VINYLS = ['Lâminas tribais', 'Garras', 'Estilhaços', 'Velocidade', 'Espinhos', 'Raio', 'Circuito', 'Ferrão', 'Prata e verde', 'Lâmina azul', 'Roxo estelar', 'Pixels de fogo', 'Onda turquesa', 'Chamas e fumaça', 'Verde escorrido', 'Relâmpago'];
export const TINTED = 8;   // os primeiros vinis sao cinza: a cor quem escolhe e o jogador
export const STRIPES = [{ id: 'dupla', name: 'Dupla' }, { id: 'larga', name: 'Larga' }, { id: 'lateral', name: 'Lateral' }, { id: 'rali', name: 'Rali' }, { id: 'abelha', name: 'Abelha' }];
export const GLASSES = [{ id: 'original', name: 'De fábrica' }, { id: 'claro', name: 'Claro' }, { id: 'fume', name: 'Fumê' }, { id: 'preto', name: 'Preto' }, { id: 'azul', name: 'Azul' }, { id: 'ambar', name: 'Âmbar' }, { id: 'verde', name: 'Verde' }];
export const SWATCHES = ['#f2f4f8', '#c9ced6', '#7d848e', '#3a3f47', '#15161a', '#5d1620', '#c8171d', '#e8590c', '#f0720e', '#f4c20d', '#b6e01c', '#3f9e2f', '#17604f', '#1f9ed1', '#1b46a8', '#1b1f5e', '#5a2a86', '#a03fd0', '#ef3f93', '#f4a7c3', '#8a5a2b', '#c9a86a'];
export const RIM_COLORS = ['#c9ccd3', '#f4f4f6', '#8d929b', '#3a3c44', '#17181c', '#c9a24a', '#b06a35', '#c8171d', '#1b56c9', '#3f9e2f', '#e0559b', '#f4c20d'];
export const NEONS = ['#2fd0ff', '#3a5bff', '#a03fff', '#ff3fae', '#ff2b3b', '#ff8a1f', '#ffe14a', '#4dff6a', '#f4f6ff'];

/* ---------------- montagens prontas ----------------
   Mudam pintura, vinil, rodas e aero de uma vez; suspensao junto. */
export const LIVERIES = [
  { id: 'fabrica', name: 'De fábrica', note: 'Como este carro sai da garagem.' },
  { id: 'dezsegundos', name: 'Dez segundos', note: 'Laranja perolado, prata e verde, asa de alumínio.', look: { paint: '#f0720e', finish: 'perolada', second: '#ffd23f', vinyl: 8, wing: 7, rim: 17, rimColor: '#f4f4f6', ride: -3, skirt: 1, lip: 1 } },
  { id: 'racha', name: 'Racha de Miami', note: 'Prata com lâmina azul e neon.', look: { paint: '#c9ced6', finish: 'metalica', vinyl: 9, wing: 10, rim: 3, rimColor: '#f4f4f6', ride: -4, neon: '#2fd0ff', lip: 4 } },
  { id: 'rosa', name: 'Pink slip', note: 'Rosa candy, roxo estelar e neon rosa.', look: { paint: '#ef3f93', finish: 'candy', vinyl: 10, wing: 9, rim: 17, rimColor: '#f4f4f6', ride: -4, neon: '#ff3fae', skirt: 1, lip: 1 } },
  { id: 'bayview', name: 'Underground', note: 'Camaleão, tribal, spinner e tudo de uma vez.', look: { paint: '#1f9ed1', finish: 'camaleao', second: '#7a2cff', vinyl: 0, vinylColor: '#e8f4ff', wing: 8, rim: 18, rimColor: '#f4f4f6', size: 1.06, tire: 0.84, ride: -5, neon: '#4dff6a', skirt: 2, lip: 4, diff: 0, hood: 'ram', glass: 'fume' } },
  { id: 'canyon', name: 'Canyon', note: 'Preto fosco, garras vermelhas, para-lama parafusado.', look: { paint: '#1a1b1f', finish: 'fosca', vinyl: 1, vinylColor: '#d8202c', wing: 11, flare: 3, rim: 30, rimColor: '#17181c', track: 3, ride: -5, lip: 2, skirt: 6, diff: 1, glass: 'preto' } },
  { id: 'drift', name: 'Drift de rua', note: 'Branco, rebitado, rodas fundas e cambagem.', look: { paint: '#f2f4f8', finish: 'solida', vinyl: 11, wing: 2, flare: 6, rim: 31, rimColor: '#c9a24a', track: 4, camber: 5, ride: -6, lip: 1, skirt: 0 } },
  { id: 'pista', name: 'Time attack', note: 'Asa gigante, canards, difusor e pneu slick.', look: { paint: '#f4c20d', finish: 'solida', stripe: 'rali', stripeColor: '#15161a', wing: 11, flare: 9, rim: 46, rimColor: '#17181c', track: 3, ride: -5, lip: 5, skirt: 3, diff: 1, hood: 'grelhas' } },
  { id: 'muscle', name: 'Quarto de milha', note: 'Faixas largas, blower e traseira alta.', look: { paint: '#15161a', finish: 'solida', stripe: 'dupla', stripeColor: '#c8171d', hood: 'blower', rim: 11, wing: 1, rake: 4, tire: 0.62, size: 1.08 } },
  { id: 'hotrod', name: 'Hot rod', note: 'Candy vermelho, chamas e rodas de pétala.', look: { paint: '#8a0f18', finish: 'candy', vinyl: 13, rim: 12, rimColor: '#c9ccd3', hood: 'cornetas', ride: -3, tire: 0.64, flare: 13 } },
  { id: 'rali', name: 'Rali', note: 'Alto, pneu borrachudo, para-lama preto.', look: { paint: '#1b46a8', finish: 'solida', stripe: 'rali', stripeColor: '#f4c20d', wing: 14, flare: 11, rim: 21, rimColor: '#c9a24a', ride: 9, tire: 0.60, size: 1.08, hood: 'tomada' } },
  { id: 'ostentacao', name: 'Ostentação', note: 'Cromado, rodão e neon azul.', look: { paint: '#dfe6f2', finish: 'cromada', rim: 42, rimColor: '#c9a24a', size: 1.14, tire: 0.88, ride: -2, neon: '#3a5bff', glass: 'preto' } },
  { id: 'sucata', name: 'Largada no quintal', note: 'Primer, para-lama feito em casa, chapa dobrada.', look: { paint: '#7d848e', finish: 'fosca', wing: 22, flare: 15, rim: 10, rimColor: '#8a5a2b', ride: 3, rake: -2, hood: 'cowl' } }
];
