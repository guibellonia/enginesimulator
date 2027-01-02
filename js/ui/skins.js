/*
 * skins.js - os interiores.
 *
 * Um interior e dado, como um perfil de motor: cores, materiais, tipo de
 * cambio e de partida, e a receita do quadro de instrumentos. Quadros de
 * ponteiro so listam os mostradores; os de tela trazem o proprio desenho.
 *
 *   vars      -> variaveis CSS (ver styles.css)
 *   mats      -> texturas (ver materials.js)
 *   dials(e)  -> mostradores, na ordem em que aparecem
 *   over      -> desenho extra por cima dos ponteiros
 *   screen    -> desenho inteiro, para os quadros digitais
 *   feel      -> como o ponteiro se mexe: antigo, padrao ou passo
 *   arc       -> 'curto' = relogio pequeno com escala so em cima, como os VDO
 *   group/note-> o que aparece no menu
 */
import { TAU, rad, clamp, num, segments, roundRect } from './instruments.js';
import { dial } from './dash-parts.js';

const DIN = '"Bahnschrift","DIN Alternate","DIN Condensed","Franklin Gothic Medium","Arial Narrow",sans-serif';
const GEO = '"Century Gothic","Futura","Avenir Next","Bahnschrift",sans-serif';
const FRK = '"Franklin Gothic Medium","Bahnschrift","Arial Narrow",sans-serif';
const HUM = '"Segoe UI Variable Display","Segoe UI","Helvetica Neue",sans-serif';
const f = (weight, stack) => (px) => `${weight} ${px.toFixed(1)}px ${stack}`;

/* ---- mostradores mais usados, com as escalas do motor (ver dash-parts.js) ---- */
const tach = (e, o = {}) => dial('rpm', e, o);
const speedo = (e, o = {}) => dial('speed', e, o);
const boost = (e, o = {}) => dial('boost', e, o);
const torque = (e, o = {}) => dial('torque', e, o);
const rotor = (e, o = {}) => dial('rotor', e, o);

export const SKINS = [
  {
    id: 'fusca68', name: 'Fusca', year: 1968, group: 'Clássicos', feel: 'antigo', arc: 'curto', shift: 'gate', start: 'key',
    note: 'Chapa pintada, friso cromado e relógio de fundo preto com número marfim.',
    vars: {
      top: '#6d898c', topInk: '#0f1b1c', topMuted: '#1c2e30', dash: '#8ba6a7', dashInk: '#122021', dashMuted: '#243a3c',
      con: '#26282a', conInk: '#ece6d6', conMuted: '#b3aea0', accent: '#e6dcc0', accentInk: '#1d1b14',
      ctl: '#e9e0c8', ctlInk: '#26231a', ctlEdge: '#a89f86', well: '#17191a', line: '#4a4d4f', trim: '#cdd3d4',
      trimH: '9px', hood: 'transparent', hoodR: '0px', pedal: '#141516', knob: '#efe7d2', knobInk: '#2a271d', font: GEO
    },
    mats: { top: ['paint', '#6d898c'], dash: ['paint', '#8ba6a7'], con: ['ribbed', '#26282a'], trim: ['brushed', '#cdd3d4'] },
    gap: 0.10,
    dials: (e) => [boost(e, { k: 0.30 }), speedo(e, { k: 0.47 }), tach(e, { k: 0.47 }), torque(e, { k: 0.30 })],
    style: {
      bezel: 'chrome', face: ['#24282b', '#0f1112'], ink: '#f1ebda', red: '#b23a2c', zone: '#5f8f63',
      font: f(500, GEO), numSize: 0.150, tickR: 0.95, bigW: 0.020, step: 0.60, taper: true, pin: '#cfd3d4'
    },
    needle: { color: '#f4efe0', shape: 'haste', width: 0.035, len: 0.80, tail: 0.02, hubR: 0.13, hub: ['#3c4043', '#0d0e0f'] },
    glass: 0.16
  },

  {
    id: 'esportivo73', name: 'Esportivo alemão', year: 1973, group: 'Clássicos', feel: 'antigo', arc: 'curto', shift: 'gate', start: 'key',
    note: 'Cinco relógios sobrepostos debaixo de um capuz só, com o giro no meio.',
    vars: {
      top: '#151516', topInk: '#ecebe7', topMuted: '#a5a49f', dash: '#1b1b1c', dashInk: '#ecebe7', dashMuted: '#a5a49f',
      con: '#19191a', conInk: '#ecebe7', conMuted: '#a5a49f', accent: '#ee5524', accentInk: '#1a0802',
      ctl: '#2a2a2b', ctlInk: '#f0efeb', ctlEdge: '#4a4a4b', well: '#0f0f10', line: '#3b3b3c', trim: '#1a1a1a',
      trimH: '26px', hood: '#101011', hoodR: '180px 180px 26px 26px', pedal: '#111', knob: '#141414', knobInk: '#e9e8e4', font: DIN
    },
    mats: { top: ['leather', '#151516'], dash: ['basket', '#1d1d1e'], con: ['leather', '#19191a'], trim: ['pepita', '#171717'], hood: ['leather', '#111112', { n: 34 }] },
    gap: -0.055,
    dials: (e) => [torque(e, { k: 0.325 }), boost(e, { k: 0.375 }) || null, tach(e, { k: 0.465, z: 2 }), speedo(e, { k: 0.375, z: 1 }), rotor(e, { k: 0.325 })],
    style: {
      bezel: 'slim', face: ['#161616', '#0b0b0b'], ink: '#f4f3ef', red: '#d8321c', zone: '#3e8a4c',
      font: f(400, DIN), numSize: 0.165, tickR: 0.95, bigW: 0.028, finish: 'discos'
    },
    needle: { color: '#f2592a', width: 0.042, len: 0.83, tail: 0.02, hubR: 0.14, hub: ['#38393a', '#0c0c0c'] },
    glass: 0.09
  },

  {
    id: 'caminhao75', name: 'Caminhão', year: 1975, group: 'Clássicos', feel: 'antigo', arc: 'curto', shift: 'gate', start: 'key',
    note: 'Tinta martelada, parafuso à vista e faixa verde de giro econômico.',
    vars: {
      top: '#38443f', topInk: '#eef0ea', topMuted: '#b9c2ba', dash: '#5d6f67', dashInk: '#f3f5ef', dashMuted: '#dfe5dc',
      con: '#1f2221', conInk: '#edefe8', conMuted: '#a8aea6', accent: '#f1b426', accentInk: '#1e1602',
      ctl: '#191b1a', ctlInk: '#f1f2ec', ctlEdge: '#474c49', well: '#121413', line: '#3e4441', trim: '#161817',
      trimH: '7px', hood: 'transparent', hoodR: '0px', pedal: '#101110', knob: '#131413', knobInk: '#f1b426', font: FRK
    },
    mats: { top: ['hammered', '#38443f'], dash: ['hammered', '#5d6f67'], con: ['ribbed', '#1f2221'] },
    gap: 0.09,
    dials: (e) => [boost(e, { k: 0.31 }), tach(e, { k: 0.47, zone: e.slow ? e.sweet : undefined }), speedo(e, { k: 0.47 }), torque(e, { k: 0.31 })],
    style: {
      bezel: 'black', face: ['#1a1c1b', '#101211'], ink: '#f3f4ee', red: '#c9331f', zone: '#4e9a4f',
      font: f(500, FRK), numSize: 0.175, tickR: 0.94, bigW: 0.034, step: 0.56, screws: true
    },
    needle: { color: '#f4b52a', width: 0.060, len: 0.82, tail: 0.20, hubR: 0.10 },
    glass: 0.11
  },

  {
    id: 'digital89', name: 'Painel digital', year: 1989, group: 'Clássicos', feel: 'passo', shift: 'gate', start: 'key', power: true,
    note: 'Visor fluorescente: colunas de giro que crescem e número verde no escuro.',
    vars: {
      top: '#2a2b2d', topInk: '#e9e9e7', topMuted: '#a9aaab', dash: '#37393c', dashInk: '#ededeb', dashMuted: '#b5b6b7',
      con: '#2b2d30', conInk: '#e9e9e7', conMuted: '#abadaf', accent: '#ff7038', accentInk: '#200a00',
      ctl: '#3d4044', ctlInk: '#f0f0ee', ctlEdge: '#5c6065', well: '#17181a', line: '#4c4f53', trim: '#c9302a',
      trimH: '4px', hood: '#050707', hoodR: '10px', pedal: '#121314', knob: '#1a1b1d', knobInk: '#ff7038', font: DIN
    },
    mats: { top: ['plastic', '#2a2b2d'], dash: ['plastic', '#37393c'], con: ['plastic', '#2b2d30'] },
    screen: digital
  },

  {
    id: 'jdm93', name: 'Cupê japonês', year: 1993, group: 'Tunados', feel: 'padrao', shift: 'gate', start: 'key', backlit: true, sweep: false,
    note: 'Painel virado para o motorista, luz âmbar e um copinho branco de pressão.',
    vars: {
      top: '#1b1b1d', topInk: '#ebe9e6', topMuted: '#a6a3a0', dash: '#252527', dashInk: '#ebe9e6', dashMuted: '#a9a6a3',
      con: '#1a1a1c', conInk: '#ebe9e6', conMuted: '#a6a3a0', accent: '#ff9a3a', accentInk: '#241000',
      ctl: '#2c2c2f', ctlInk: '#efedea', ctlEdge: '#48484c', well: '#101011', line: '#3c3c40', trim: '#111112',
      trimH: '6px', hood: '#0b0b0c', hoodR: '30px 130px 30px 30px', pedal: '#b9bcbe', knob: '#c9cccd', knobInk: '#1b1c1d', font: DIN
    },
    mats: { top: ['plastic', '#1b1b1d'], dash: ['plastic', '#252527'], con: ['leather', '#1a1a1c'], ctl: ['plastic', '#2c2c2f'] },
    gap: 0.035,
    dials: (e) => [speedo(e, { k: 0.40 }), tach(e, { k: 0.475 }), torque(e, { k: 0.32 }), boost(e, { k: 0.32, pod: true })],
    style: {
      bezel: 'lip', face: ['#121213', '#0a0a0b'], ink: '#ff9d42', inkOff: '#8b8782', red: '#e2391f', redInk: '#ff5a36', zone: '#4d8f4f',
      font: (px) => `italic 500 ${px.toFixed(1)}px ${DIN}`, numSize: 0.175, tickR: 0.95, bigW: 0.024, glow: 'rgba(255,140,50,.55)', taper: true
    },
    pod: { face: ['#f4f3ef', '#dcdad4'], ink: '#1b1a19', inkOff: '#1b1a19', red: '#d3301b', redInk: '#c22713', bezel: 'black', glow: null, shade: 'rgba(0,0,0,.22)' },
    needle: { color: '#ff4a26', width: 0.036, len: 0.86, tail: 0.0, hubR: 0.15, hub: ['#2d2d2f', '#0b0b0c'] },
    glass: 0.05
  },

  {
    id: 'supercarro16', name: 'Supercarro', year: 2016, group: 'Modernos', feel: 'passo', shift: 'paddle', start: 'button', power: true, sweep: true,
    note: 'Conta-giros amarelo no centro, uma tela de cada lado e LEDs de troca.',
    vars: {
      top: '#17171a', topInk: '#f0efed', topMuted: '#a8a7a9', dash: '#26282a', dashInk: '#f0efed', dashMuted: '#b3b3b5',
      con: '#1b1b1e', conInk: '#f0efed', conMuted: '#a8a7a9', accent: '#e7352b', accentInk: '#fff6f5',
      ctl: '#29292d', ctlInk: '#f2f1ef', ctlEdge: '#47474d', well: '#0f0f11', line: '#3a3a40', trim: '#1b1b1e',
      trimH: '12px', hood: '#0a0a0b', hoodR: '150px 150px 34px 34px', pedal: '#c4c7c9', knob: '#1b1b1e', knobInk: '#f0efed', font: DIN
    },
    mats: { top: ['suede', '#1a1a1d'], dash: ['carbon', '#2b2d30'], con: ['suede', '#1d1d20'], hood: ['suede', '#0e0e10'] },
    gap: 0,
    dials: (e) => [tach(e, { k: 0.47, a0: rad(140), a1: rad(372), title: '' })],
    style: {
      bezel: 'slim', face: ['#ffd514', '#f0b800'], ink: '#131312', red: '#d61f14', redInk: '#b3130a',
      font: f(600, DIN), numSize: 0.165, tickR: 0.96, bigW: 0.024, shade: 'rgba(70,40,0,.42)', finish: 'discos'
    },
    needle: { color: '#d61f14', width: 0.045, len: 0.88, tail: 0.0, hubR: 0.40, hub: ['#1f1f21', '#0c0c0d'] },
    glass: 0.0,
    over: supercar
  },

  {
    id: 'sedan25', name: 'Sedã de tela', year: 2025, group: 'Modernos', feel: 'passo', shift: 'paddle', start: 'button', power: true, sweep: true, light: true,
    note: 'Uma lâmina de vidro sobre couro claro. A fita de luz esquenta perto do corte.',
    vars: {
      top: '#c6cbca', topInk: '#161b1d', topMuted: '#3b4447', dash: '#dadddb', dashInk: '#171c1e', dashMuted: '#454e51',
      con: '#ced2d0', conInk: '#171c1e', conMuted: '#454e51', accent: '#0f6078', accentInk: '#f3fafc',
      ctl: '#eceeec', ctlInk: '#182023', ctlEdge: '#a5adad', well: '#b9bfbd', line: '#a3abaa', trim: '#1b2022',
      trimH: '5px', hood: '#07090b', hoodR: '20px', pedal: '#8f9698', knob: '#eceeec', knobInk: '#182023', font: HUM
    },
    mats: { top: ['leather', '#c6cbca', { n: 44, depth: 0.09 }], dash: ['leather', '#dadddb', { n: 44, depth: 0.09 }], con: ['leather', '#ced2d0', { n: 44, depth: 0.09 }] },
    screen: tablet
  },

  /* ---- tunados, na linha dos carros do Most Wanted de 2005 ---- */
  {
    id: 'pista05', name: 'Tunado de pista', year: 2005, group: 'Tunados', feel: 'passo', shift: 'paddle', start: 'button', power: true, light: true,
    note: 'Chapa nua, painel de corrida em cristal líquido e luzes de troca.',
    vars: {
      top: '#c3c9cd', topInk: '#12161a', topMuted: '#333c44', dash: '#1b1c1e', dashInk: '#eef0f1', dashMuted: '#b0b5b9',
      con: '#aab1b6', conInk: '#111518', conMuted: '#2f383f', accent: '#1b4fae', accentInk: '#f3f7ff',
      ctl: '#212427', ctlInk: '#f0f2f3', ctlEdge: '#4c5358', well: '#8c949a', line: '#6b747b', trim: '#1b4fae',
      trimH: '14px', hood: '#0d0e0f', hoodR: '14px', pedal: '#c9cdd0', knob: '#212427', knobInk: '#f0f2f3', font: DIN
    },
    mats: { top: ['paint', '#c3c9cd'], dash: ['suede', '#1d1e20'], con: ['brushed', '#aab1b6'] },
    screen: racing
  },

  {
    id: 'tuner05', name: 'Tunado importado', year: 2005, group: 'Tunados', feel: 'padrao', shift: 'gate', start: 'key', backlit: true, sweep: true,
    note: 'Fibra em tudo, relógio de fundo branco e neon azul embaixo.',
    vars: {
      top: '#141518', topInk: '#f0f0f0', topMuted: '#a9abb0', dash: '#24262a', dashInk: '#f0f0f0', dashMuted: '#b3b6bc',
      con: '#1b1c1f', conInk: '#f1f1f1', conMuted: '#a9acb2', accent: '#ff6b17', accentInk: '#210b00',
      ctl: '#2b2d31', ctlInk: '#f3f3f3', ctlEdge: '#4d5057', well: '#0e0f11', line: '#3a3d43', trim: '#2f8fe0',
      trimH: '3px', hood: '#0b0c0e', hoodR: '18px 18px 60px 60px', pedal: '#c9cccf', knob: '#d6d9db', knobInk: '#17181a', font: DIN
    },
    mats: { top: ['carbon', '#1c1e21'], dash: ['carbon', '#2a2d32'], con: ['suede', '#1d1e21'] },
    gap: 0.028,
    dials: (e) => [boost(e, { k: 0.285, pod: true }), torque(e, { k: 0.285, pod: true, drop: e.turbo ? 3 : 2 }), tach(e, { k: 0.47 }), speedo(e, { k: 0.40 }), rotor(e, { k: 0.285, pod: true })],
    style: {   // fundo branco que acende por tras, como os kits da epoca
      bezel: 'slim', face: ['#ecedec', '#d3d5d5'], faceOn: ['#f2fbff', '#79c6f4'], ink: '#15171a', inkOff: '#2b2e33',
      red: '#e0321d', redInk: '#c01f0c', zone: '#3f8f4a', shade: 'rgba(0,20,50,.30)',
      font: f(600, DIN), numSize: 0.165, tickR: 0.95, bigW: 0.026
    },
    pod: { bezel: 'black' },
    needle: { color: '#e5311a', width: 0.044, len: 0.85, tail: 0.16, hubR: 0.12, hub: ['#3a3c40', '#0d0e0f'] },
    glass: 0.07
  },

  {
    id: 'muscle05', name: 'Muscle tunado', year: 2005, group: 'Tunados', feel: 'antigo', arc: 'curto', shift: 'gate', start: 'key', backlit: true, sweep: true,
    note: 'Alumínio escovado, aro cromado e faixas de corrida.',
    vars: {
      top: '#17150f', topInk: '#f2efe8', topMuted: '#b5b0a4', dash: '#a9aeb0', dashInk: '#121416', dashMuted: '#2e3437',
      con: '#1a1917', conInk: '#f2efe8', conMuted: '#b1aca1', accent: '#d8301f', accentInk: '#fff4f2',
      ctl: '#2a2927', ctlInk: '#f4f1ea', ctlEdge: '#514e49', well: '#100f0e', line: '#3f3c38', trim: '#b9bec0',
      trimH: '8px', hood: 'transparent', hoodR: '0px', pedal: '#c4c8ca', knob: '#eceae4', knobInk: '#1c1b19', font: FRK
    },
    mats: { top: ['leather', '#1a1815', { n: 34 }], dash: ['brushed', '#a9aeb0'], con: ['leather', '#1a1917', { n: 34 }], trim: ['brushed', '#c3c8ca'] },
    gap: 0.075,
    dials: (e) => [boost(e, { k: 0.31 }), tach(e, { k: 0.475 }), speedo(e, { k: 0.475 }), torque(e, { k: 0.31 })],
    style: {
      bezel: 'chrome', face: ['#1d1f20', '#0d0e0e'], ink: '#d9f3d6', inkOff: '#d8d6d0', red: '#c9281a', redInk: '#ff6a55', zone: '#4d8f4f',
      font: f(500, FRK), numSize: 0.180, tickR: 0.94, bigW: 0.030, glow: 'rgba(130,240,150,.45)', step: 0.58, taper: true
    },
    needle: { color: '#ff3b22', width: 0.050, len: 0.84, tail: 0.14, hubR: 0.13, hub: ['#d5d9da', '#5a6063'] },
    glass: 0.12
  }
];

/* interior que combina com cada motor quando a escolha e automatica */
export const MATCH = {
  'generic-i4': 'fusca68', '2jz-gte': 'jdm93', '1jz-gte': 'jdm93', 'corvette-v8-cam': 'digital89',
  'mustang-v8-turbo': 'supercarro16', 'vw-20-tdi': 'sedan25', 'cummins-6bt': 'caminhao75',
  'mb-om352': 'caminhao75', 'scania-v8': 'caminhao75',
  'mw-m3-gtr': 'pista05', 'mw-mustang-sc': 'muscle05', 'mw-supra-800': 'tuner05', 'mw-evo-8': 'tuner05',
  'mw-rx7-bridge': 'tuner05', 'mw-gallardo-v10': 'supercarro16',
  'vf-skyline-r34': 'jdm93', 'vf-supra-brian': 'jdm93', 'vf-charger-toretto': 'muscle05', 'vf-s2000-suki': 'digital89', 'vf-nsx-mia': 'jdm93',
  'u2-350z-rachel': 'tuner05', 'u2-g35': 'tuner05',
  'cb-db9-wolf': 'supercarro16', 'cb-rx7-kenji': 'tuner05', 'cb-charger-angie': 'muscle05', 'cb-lemans-darius': 'supercarro16', 'cb-corvette-cross': 'pista05',
  'gm-vectra-8v': 'jdm93', 'gm-vectra-16v': 'jdm93', 'gm-vectra-v6': 'jdm93', 'golf-vr6': 'jdm93', 'ap-chevette': 'esportivo73', 'alfa-busso': 'esportivo73',
  'gm-opala-41': 'esportivo73', 'gm-opala-diplomata': 'esportivo73', 'gm-omega-30': 'jdm93', 'gm-omega-41': 'jdm93', 'gm-kadett-gsi': 'digital89', 'gm-astra-8v': 'jdm93', 'gm-astra-gsi': 'jdm93', 'gm-chevette-14': 'fusca68', 'gm-corsa-10': 'jdm93', 'gm-corsa-16': 'jdm93', 'gm-corsa-18': 'jdm93',
  'vw-gol-gti': 'esportivo73', 'vw-voyage-ap': 'esportivo73', 'vw-voyage-16': 'sedan25', 'vw-santana-20': 'esportivo73', 'vw-golf-18t': 'jdm93', 'fiat-uno-turbo': 'jdm93', 'fiat-uno-fire': 'jdm93', 'fiat-palio-18r': 'tuner05', 'fiat-marea-turbo': 'jdm93', 'ford-maverick-302': 'muscle05', 'ford-xr3-cht': 'esportivo73', 'ford-f1000-mwm': 'caminhao75', 'honda-civic-15t': 'sedan25', 'vw-jetta-gli': 'sedan25', 'vw-up-tsi': 'sedan25', 'gm-cruze-14t': 'sedan25', 'gm-cruze-sport6': 'sedan25', 'fiat-punto-tjet': 'tuner05',
  'bmw-m3-e30': 'esportivo73', 'bmw-m3-e46': 'jdm93', 'bmw-m5-e60': 'supercarro16', 'bmw-m5-f90': 'sedan25', 'bmw-m3-g80': 'sedan25',
  'porsche-boxster-s': 'esportivo73', 'mw-cayman-baron': 'tuner05', 'porsche-930-turbo': 'esportivo73', 'porsche-gt3-rs': 'pista05', 'porsche-992-gt3-rs': 'pista05', 'porsche-gt2-rs': 'supercarro16', 'porsche-carrera-gt': 'esportivo73', 'porsche-918': 'supercarro16',
  'gtr-r35': 'supercarro16', 'murcielago-lp640': 'supercarro16', 'mclaren-f1': 'pista05', 'ferrari-599': 'supercarro16'
};
export const skinById = (id) => SKINS.find((s) => s.id === id);

/* =================================================================
 * 1989: fluorescente a vacuo. Os segmentos existem fisicamente no vidro,
 * entao os apagados continuam visiveis, bem fracos.
 * ================================================================= */
function digital(g, W, H, e, v, lit) {
  const ON = `rgba(98,232,198,${lit})`, AMB = `rgba(255,178,62,${lit})`, RED = `rgba(255,74,48,${lit})`;
  const OFF = 'rgba(130,190,180,.075)';
  const pad = H * 0.11, tall = W < 620;
  const x0 = pad * 1.2, sx = W - pad * 1.5;
  // a marcha encosta na velocidade, e o conta-giros fica com o que sobrar
  const gx = tall ? pad + H * 0.13 : Math.min(W * 0.70, sx - H * 0.92), tw = tall ? W - pad * 2 : Math.min(W * 0.56, gx - H * 0.13 - pad - x0), base = H * (tall ? 0.42 : 0.60);
  const label = (s, x, y, px, a = 'left', c = ON) => { g.font = `500 ${px}px ${DIN}`; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x, y); };
  g.shadowBlur = 0;

  // conta-giros: colunas que crescem como a curva de potencia
  const n = 44, sw = tw / n;
  for (let i = 0; i < n; i++) {
    const r = (i + 0.5) / n * e.rpmMax, p = i / (n - 1);
    const h = H * (tall ? 0.10 + 0.20 * p : 0.13 + 0.34 * Math.pow(p, 0.8));
    const on = v.rpm >= r, c = r >= e.redline ? RED : r >= e.redline * 0.86 ? AMB : ON;
    g.shadowColor = on ? c : 'transparent'; g.shadowBlur = on ? H * 0.018 * lit : 0;
    g.fillStyle = on ? c : OFF;
    g.fillRect(x0 + i * sw, base - h, sw * 0.70, h);
  }
  g.shadowBlur = 0;
  const px = Math.max(11, H * 0.052);
  for (let r = 0; r <= e.rpmMax + 1; r += e.rpmStep) {
    label(String(Math.round(r / (e.slow ? 100 : 1000))), x0 + r / e.rpmMax * tw, base + px * 1.35, px, 'center', r >= e.redline ? RED : ON);
  }
  label(e.slow ? 'RPM ×100' : 'RPM ×1000', x0, base - H * (tall ? 0.16 : 0.24), px);

  // velocidade
  g.shadowColor = ON; g.shadowBlur = H * 0.02 * lit;
  const sh = H * (tall ? 0.24 : 0.40), sy = tall ? H * 0.60 : H * 0.17;
  segments(g, String(Math.round(v.speed)).padStart(3, ' '), sx, sy, sh, ON, OFF);
  g.shadowBlur = 0;
  label('km/h', sx, sy + sh + px * 1.35, px, 'right');

  // marcha
  segments(g, v.gear < 0 ? 'N' : String((v.gear + 1) % 100), gx, tall ? sy : H * 0.33, H * (tall ? 0.24 : 0.24), AMB, OFF);

  // barras horizontais: pressao e torque
  const bars = [['TORQUE Nm', clamp(v.torque / e.torqueMax, 0, 1), String(Math.round(Math.max(0, v.torque)))]];
  if (e.turbo) bars.unshift(['TURBO bar', clamp(v.boost / e.boostMax, 0, 1), num(Math.max(0, v.boost), 2)]);
  if (!tall && W > H * 2.6) bars.push(['ÁGUA °C', clamp((v.water - 40) / 80, 0, 1), String(Math.round(v.water)), 0.86], ['GASOLINA', clamp(v.fuel, 0, 1), `${Math.round(v.fuel * 100)}%`, 2]);
  if (e.diesel && bars.length > 2) bars[bars.length - 1][0] = 'DIESEL';
  if (tall) { mesh(g, W, H); return; }
  const bw = (W - x0 * 2 - pad * (bars.length - 1)) / bars.length;
  bars.forEach(([name, p, txt, hot = 0.85], k) => {
    const x = x0 + k * (bw + pad), y = H * 0.86, m = Math.round(bw / (H * 0.036));
    label(name, x, y - px * 0.55, px); label(txt, x + bw, y - px * 0.55, px, 'right');
    for (let i = 0; i < m; i++) { g.fillStyle = p * m > i + 0.3 ? (i / m > hot ? AMB : ON) : OFF; g.fillRect(x + i * bw / m, y, bw / m * 0.72, H * 0.045); }
  });
  mesh(g, W, H);
}
/* Na frente do visor ha uma malha finissima de metal (a grade que acelera os
   eletrons) e um vidro fume. De perto se ve a trama; de longe ela so amacia. */
function mesh(g, W, H) {
  g.fillStyle = 'rgba(0,0,0,.20)'; for (let x = 0; x < W; x += 3) g.fillRect(x, 0, 1, H);
  g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  const f = g.createLinearGradient(0, 0, W * 0.25, H); f.addColorStop(0, 'rgba(190,215,225,.10)'); f.addColorStop(0.42, 'rgba(190,215,225,.02)'); f.addColorStop(0.43, 'rgba(0,0,0,0)');
  g.fillStyle = f; g.fillRect(0, 0, W, H);
}

/* =================================================================
 * Tunado de pista: painel de corrida em cristal liquido. O fundo acende e
 * os segmentos sao ESCUROS, ao contrario do fluorescente de 1989.
 * ================================================================= */
function racing(g, W, H, e, v, lit, hist) {
  const tall = W < 620, px = Math.max(12, H * 0.052), m = H * 0.06;
  // luzes de troca: verde, vermelho, e azul piscando quando e hora
  const N = tall ? 9 : 15, from = e.redline * 0.62, ly = H * 0.085, step = Math.min(H * 0.13, (W - m * 4) / N);
  for (let i = 0; i < N; i++) {
    const c = i < N * 0.4 ? '#2fc055' : i < N * 0.8 ? '#ff3a2a' : '#3f7bff';
    const on = lit > 0.5 && v.rpm >= from + (e.redline * 0.985 - from) * i / (N - 1) && !(v.limiter && v.blink);
    g.beginPath(); g.arc(W / 2 + (i - (N - 1) / 2) * step, ly, H * 0.024, 0, TAU);
    g.fillStyle = on ? c : '#26282b'; g.shadowColor = on ? c : 'transparent'; g.shadowBlur = on ? H * 0.05 : 0; g.fill(); g.shadowBlur = 0;
  }
  const x = m, y = H * 0.17, w = W - m * 2, h = H - y - m;
  roundRect(g, x, y, w, h, 8);
  g.fillStyle = '#6f786d'; g.fill();
  g.globalAlpha = lit; g.fillStyle = '#c9d4bd'; g.fill(); g.globalAlpha = 1;
  // luz que entra pelas laterais do vidro: o meio fica um tico mais escuro
  const lamp = g.createLinearGradient(x, 0, x + w, 0); lamp.addColorStop(0, 'rgba(255,255,235,.30)'); lamp.addColorStop(0.5, 'rgba(0,0,0,.05)'); lamp.addColorStop(1, 'rgba(255,255,235,.30)');
  g.globalAlpha = lit; g.fillStyle = lamp; g.fill(); g.globalAlpha = 1;
  const ink = `rgba(17,22,16,${0.18 + 0.78 * lit})`, off = 'rgba(17,22,16,.055)', dim = `rgba(17,22,16,${0.13 * lit})`, par = Math.max(1.5, H * 0.008);
  /* o segmento fica no vidro e a sombra dele cai no refletor, atras: e o
     duplo contorno de todo relogio de cristal liquido */
  const digits = (s, xx, yy, hh) => { segments(g, s, xx + par, yy + par, hh, dim); segments(g, s, xx, yy, hh, ink, off); };
  const write = (s, xx, yy, p, a, wt = 600) => { g.font = `${wt} ${p}px ${DIN}`; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillStyle = ink; g.fillText(s, xx, yy); };

  // giro: barra em degraus na largura toda
  const bx = x + m, bw = w - m * 2, by = y + m * 0.8, bh = h * 0.20, n = tall ? 32 : 64;
  for (let i = 0; i < n; i++) { const on = v.rpm >= (i + 0.5) / n * e.rpmMax; if (on) { g.fillStyle = dim; g.fillRect(bx + i * bw / n + par, by + par, bw / n * 0.74, bh); } g.fillStyle = on ? ink : off; g.fillRect(bx + i * bw / n, by, bw / n * 0.74, bh); }
  for (let r = 0; r <= e.rpmMax + 1; r += e.rpmStep * (tall ? 2 : 1)) {
    const a = r === 0 ? 'left' : r >= e.rpmMax ? 'right' : 'center';
    write(String(Math.round(r / (e.slow ? 100 : 1000))), bx + r / e.rpmMax * bw, by + bh + px * 1.1, px, a);
  }
  const rx = bx + e.redline / e.rpmMax * bw; g.fillStyle = ink; g.fillRect(rx, by - 4, 2, bh + 8);

  // marcha no meio, velocidade e grandezas dos lados
  const top = by + bh + px * 1.9, gh = y + h - m - top;
  digits(v.gear < 0 ? 'N' : String((v.gear + 1) % 100), W / 2 + gh * (v.gear > 8 ? 0.6 : 0.29), top, gh);
  const sh = gh * (tall ? 0.42 : 0.60);
  digits(String(Math.round(v.speed)).padStart(3, ' '), bx + sh * 2.1, top + gh - sh - px * 1.3, sh);
  write('km/h', bx + sh * 2.1, top + gh, px, 'right');
  if (W > H * 2.9) [['Água, °C', String(Math.round(v.water))], ['Óleo, bar', num(v.oilP, 1)]].forEach(([k, s], i) => { const xx = bx + sh * 2.1 + H * 0.36, yy = top + gh * (i + 0.72) / 2; write(s, xx, yy, Math.min(gh * 0.26, H * 0.12), 'right'); write(k, xx, yy + px * 1.15, px, 'right', 500); });
  const rows = [['Torque, Nm', String(Math.round(Math.max(0, v.torque)))], ['Giro', Math.round(v.rpm).toLocaleString('pt-BR')]];
  if (e.turbo) rows.unshift(['Turbo, bar', num(v.boost, 2)]);
  rows.forEach(([k, s], i) => {
    const yy = top + gh * (i + 0.75) / rows.length, big = Math.min(gh / rows.length * 0.72, H * 0.13);
    write(s, bx + bw, yy, big, 'right'); if (!tall) write(k, bx + bw - H * 0.46, yy, px, 'right', 500);
  });
}

/* =================================================================
 * 2016: conta-giros no centro, telas nos lados e LEDs de troca.
 * ================================================================= */
function supercar(g, W, H, e, v, lit, d, hist) {
  const t = d[0], R = t.in, ink = (a) => `rgba(240,239,237,${a * lit})`;
  // cubo: marcha e velocidade
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = ink(1); g.font = `600 ${R * 0.42}px ${DIN}`;
  g.fillText(v.gear < 0 ? 'N' : String(v.gear + 1), t.cx, t.cy - R * 0.05);
  g.fillStyle = '#131312'; g.font = `600 ${R * 0.10}px ${DIN}`;
  g.fillText(e.slow ? 'r/min ×100' : 'r/min ×1000', t.cx + R * 0.02, t.cy + R * 0.60);

  // LEDs de troca, acesos nos ultimos 25% antes do corte
  const from = e.redline * 0.72, N = 11;
  for (let i = 0; i < N; i++) {
    const a = rad(-90 + (i - (N - 1) / 2) * 7.2), r = t.r * 1.0 + H * 0.030;
    const at = from + (e.redline - from) * (i + 0.4) / N, on = lit > 0.5 && (v.rpm >= at) && !(v.limiter && v.blink);
    const c = i < 5 ? '#33c456' : i < 8 ? '#ffb01f' : '#ff3322';
    g.beginPath(); g.arc(t.cx + Math.cos(a) * r, t.cy + Math.sin(a) * r, H * 0.0135, 0, TAU);
    g.fillStyle = on ? c : '#242427'; g.shadowColor = on ? c : 'transparent'; g.shadowBlur = on ? H * 0.03 : 0; g.fill(); g.shadowBlur = 0;
  }

  const room = W / 2 - t.r - H * 0.10;
  if (room < H * 0.55) return;
  const w = Math.min(room, H * 1.25), h = H * 0.60, y = H * 0.22;
  const box = (x) => { roundRect(g, x, y, w, h, 12); g.fillStyle = '#101012'; g.fill(); };
  const xl = t.cx - t.r - H * 0.07 - w, xr = t.cx + t.r + H * 0.07;
  box(xl); box(xr);
  const small = Math.max(12, H * 0.052), p = H * 0.055;
  const write = (s, x, yy, px, a, c, wt = 500) => { g.font = `${wt} ${px}px ${DIN}`; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x, yy); };

  // esquerda: os ultimos segundos de pressao (ou torque, no aspirado)
  const key = e.turbo ? 'boost' : 'torque', max = e.turbo ? e.boostMax : e.torqueMax;
  write(e.turbo ? 'Pressão do turbo' : 'Torque', xl + p, y + p + small * 0.8, small, 'left', ink(0.75));
  write(e.turbo ? `${num(v.boost, 2)} bar` : `${Math.round(Math.max(0, v.torque))} Nm`, xl + w - p, y + p + small * 0.8, small, 'right', ink(1));
  const gx = xl + p, gw = w - p * 2, gy = y + h - p, gh = h - p * 2 - small * 1.6;
  g.strokeStyle = `rgba(255,255,255,${0.10 * lit})`; g.lineWidth = 1;
  for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(gx, Math.round(gy - gh * k / 2) + 0.5); g.lineTo(gx + gw, Math.round(gy - gh * k / 2) + 0.5); g.stroke(); }
  g.beginPath();
  hist.forEach((s, i) => { const xx = gx + gw * i / (hist.length - 1), yy = gy - gh * clamp(s[key] / max, 0, 1); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); });
  g.strokeStyle = `rgba(255,205,20,${lit})`; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();

  // direita: velocidade
  write(String(Math.round(v.speed)), xr + w - p, y + h * 0.66, h * 0.52, 'right', ink(1), 600);
  write('km/h', xr + w - p, y + h - p, small, 'right', ink(0.75));
  write(e.turbo ? `turbo ${Math.round(v.rotor)} mil rpm` : `${Math.round(Math.max(0, v.torque))} Nm`, xr + p, y + p + small * 0.8, small, 'left', ink(0.75));
  [['Água', `${Math.round(v.water)} °C`], ['Óleo', `${num(v.oilP, 1)} bar`]].forEach(([k, s], i) => { const yy = y + h - p - (1 - i) * small * 1.45; write(k, xr + p, yy, small, 'left', ink(0.62)); if (w > H * 0.9) write(s, xr + p + small * 5.6, yy, small, 'right', ink(0.95)); });
}

/* =================================================================
 * 2025: uma lamina de vidro. O giro e uma fita larga que atravessa a tela.
 * ================================================================= */
function tablet(g, W, H, e, v, lit) {
  const ink = (a) => `rgba(232,240,242,${a * lit})`, hot = `rgba(255,92,70,${lit})`, cool = `rgba(120,205,226,${lit})`;
  const tall = W < 620, m = H * 0.13, small = Math.max(12, H * 0.052);
  const write = (s, x, y, px, a, c, wt = 400) => { g.font = `${wt} ${px}px ${HUM}`; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x, y); };

  // fita do conta-giros: arco raso, como o horizonte
  const x0 = m, x1 = W - m, sag = H * (tall ? 0.05 : 0.12), yb = H * 0.34;
  const at = (p) => [x0 + (x1 - x0) * p, yb - sag * (1 - Math.pow(2 * p - 1, 2))];
  const strip = (a, b, w, c) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = at(a + (b - a) * i / 60); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'butt'; g.stroke(); };
  const red = e.redline / e.rpmMax, p = clamp(v.rpm / e.rpmMax, 0, 1);
  strip(0, red - 0.004, H * 0.030, ink(0.13)); strip(red, 1, H * 0.030, `rgba(255,92,70,${0.38 * lit})`);
  if (p > 0.002) strip(0, p, H * 0.030, p >= red - 0.01 ? hot : cool);
  if (p > 0.002) { const [x, y] = at(p); g.fillStyle = ink(1); g.fillRect(x - 1.5, y - H * 0.045, 3, H * 0.09); }
  for (let r = 0; r <= e.rpmMax + 1; r += e.rpmStep * (tall ? 2 : 1)) {
    const [x, y] = at(r / e.rpmMax);
    write(String(Math.round(r / (e.slow ? 100 : 1000))), x, y - H * 0.055, small, 'center', r >= e.redline ? hot : ink(0.72));
  }

  write(String(Math.round(v.speed)), W / 2, H * 0.755, H * 0.40, 'center', ink(1), 300);
  write('km/h', W / 2, H * 0.86, small, 'center', ink(0.72));
  if (!tall) write(`água ${Math.round(v.water)} °C     óleo ${num(v.oilP, 1)} bar     tanque ${Math.round(v.fuel * 100)}%`, W / 2, H * 0.965, small * 0.92, 'center', ink(0.58));
  const side = (x, a, rows) => rows.forEach(([k, val], i) => {
    const y = H * (0.56 + i * 0.20);
    write(val, x, y, H * 0.095, a, ink(1), 400); write(k, x, y + small * 1.25, small, a, ink(0.72));
  });
  side(m, 'left', [['Marcha', v.gear < 0 ? 'N' : String(v.gear + 1)], ['Torque, Nm', String(Math.round(Math.max(0, v.torque)))]]);
  side(W - m, 'right', e.turbo
    ? [['Turbo, bar', num(v.boost, 2)], ['Rotor, mil rpm', String(Math.round(v.rotor))]]
    : [['Giro, rpm', Math.round(v.rpm).toLocaleString('pt-BR')]]);
}
