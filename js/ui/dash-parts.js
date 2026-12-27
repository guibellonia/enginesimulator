/*
 * dash-parts.js - as pecas do interior: relogios, fundos, ponteiros, aros,
 * luz e acabamentos. Um interior de fabrica vem de skins.js; o que o usuario
 * troca fica numa montagem (`cfg`), que so guarda o que mudou:
 *
 *   { main: ['speed', 'rpm'], left: ['oilP'], right: [], face: 'branco', ... }
 *
 *   dress(skin, cfg) -> o mesmo interior com as pecas no lugar
 *
 * Para criar uma peca nova, e so aqui: a tela le estas listas.
 */
import { rad, num } from './instruments.js';

const e10 = (v) => String(Math.round(v / 10) * 10);

/* =================================================================
 * RELOGIOS. `make(e, o)` monta o mostrador com as escalas do motor (ver
 * scales() em cluster.js) e devolve null quando ele nao faz sentido ali.
 * ================================================================= */
export const GAUGES = [
  { id: 'rpm', name: 'Conta-giros', group: 'Essenciais', note: 'A faixa vermelha começa no corte do motor em uso.',
    make: (e, o) => ({ min: 0, max: e.rpmMax, major: e.rpmStep, minor: e.rpmStep / (o.small ? 2 : e.slow ? 5 : 4), label: (v) => String(Math.round(v / (e.slow ? 100 : 1000))),
      title: o.small ? (e.slow ? 'rpm ×100' : 'rpm ×1000') : e.slow ? 'r/min ×100' : 'r/min ×1000', redFrom: e.redline, drop: 0 }) },
  { id: 'speed', name: 'Velocímetro', group: 'Essenciais', note: 'Com hodômetro de tambores, que anda de verdade.',
    make: (e, o) => ({ min: 0, max: e.speedMax, major: o.small ? 40 : 20, minor: o.small ? 20 : e.speedMax > 200 ? 10 : 5, skip: e.speedMax > 160 ? 2 : 1, label: String, title: 'km/h', odo: !o.small, drop: 1 }) },
  { id: 'boost', name: 'Pressão do turbo', group: 'Turbo', note: 'De vácuo a pressão cheia, em bar.', needs: 'turbo',
    make: (e) => e.turbo && ({ min: e.vacuum ? -1 : 0, max: e.boostMax, major: 0.5, minor: 0.1, label: (v) => (Math.abs(v) < 1e-6 ? '0' : num(v, 1)), title: 'bar', icon: 'turbo', center: e.vacuum, drop: 2 }) },
  { id: 'rotor', name: 'Giro do turbo', group: 'Turbo', note: 'Mil rotações por minuto no eixo da turbina.', needs: 'turbo',
    make: (e) => e.turbo && ({ min: 0, max: e.rotorMax, major: 50, minor: 10, label: String, title: 'turbo ×1000', drop: 4 }) },
  { id: 'vac', name: 'Vacuômetro', group: 'Turbo', note: 'O econômetro dos anos 80: quanto mais vácuo, menos gasto.', needs: 'gasolina',
    make: (e) => e.vacuum && ({ min: -1, max: 0, major: 0.25, minor: 0.05, label: (v) => (Math.abs(v) < 1e-6 ? '0' : num(v, 2)), numK: 0.86, title: 'vácuo, bar', drop: 6 }) },
  { id: 'torque', name: 'Torque', group: 'Desempenho', note: 'O que o motor entrega agora, em Nm.',
    make: (e, o) => ({ min: 0, max: e.torqueMax, major: e.torqueStep, minor: e.torqueStep / (o.small ? 2 : 4), label: String, title: 'Nm', numK: e.torqueMax > 999 ? 0.8 : 1, drop: 3 }) },
  { id: 'power', name: 'Potência', group: 'Desempenho', note: 'Em cavalos, no volante do motor.',
    make: (e, o) => ({ min: 0, max: e.powerMax, major: e.powerStep, minor: e.powerStep / (o.small ? 2 : 4), label: String, title: 'cv', numK: e.powerMax > 999 ? 0.8 : 1, drop: 5 }) },
  { id: 'g', name: 'Força G', group: 'Desempenho', note: 'Arranque para a direita, freada para a esquerda.',
    make: () => ({ min: -1, max: 1, major: 0.5, minor: 0.1, label: (v) => num(Math.abs(v), 1), title: 'g', center: true, drop: 7 }) },
  { id: 'oilP', name: 'Pressão do óleo', group: 'Saúde do motor', note: 'Alta com o óleo frio, sobe com o giro.',
    make: (e, o) => ({ min: 0, max: 8, major: o.small ? 2 : 1, minor: o.small ? 1 : 0.5, label: String, title: 'óleo, bar', icon: 'oil', lowTo: 1, drop: 5 }) },
  { id: 'oilT', name: 'Temperatura do óleo', group: 'Saúde do motor', note: 'Demora mais que a água. Espere os 80 °C para acelerar.',
    make: () => ({ min: 40, max: 160, major: 40, minor: 10, label: e10, title: 'óleo, °C', icon: 'oil', redFrom: 135, drop: 6 }) },
  { id: 'water', name: 'Temperatura da água', group: 'Saúde do motor', note: 'O termostato abre perto de 88 °C e segura.',
    make: () => ({ min: 40, max: 130, major: 30, minor: 10, label: e10, title: 'água, °C', icon: 'water', redFrom: 112, drop: 5 }) },
  { id: 'egt', name: 'Temperatura do escape', group: 'Saúde do motor', note: 'Pirômetro no coletor: sobe quando se pisa.',
    make: (e, o) => ({ min: 0, max: 1000, major: o.small ? 250 : 200, minor: 50, label: String, numK: o.small ? 0.84 : 1, title: 'escape, °C', icon: 'egt', redFrom: 900, drop: 7 }) },
  { id: 'afr', name: 'Mistura (sonda)', group: 'Saúde do motor', note: 'Ar para cada parte de combustível. Rica embaixo, pobre em cima.',
    make: (e, o) => (e.diesel
      ? { min: 10, max: 60, major: 10, minor: 5, label: String, title: 'ar/comb.', drop: 6 }
      : { min: Math.round(e.stoich * 0.68), max: Math.round(e.stoich * 1.36), major: 2, minor: o.small ? 1 : 0.5, label: String, title: 'ar/comb.', zone: [e.stoich * 0.95, e.stoich * 1.05], drop: 6 }) },
  { id: 'volts', name: 'Voltímetro', group: 'Saúde do motor', note: 'Afunda na partida e firma quando o alternador assume.',
    make: () => ({ min: 8, max: 16, major: 2, minor: 1, label: String, title: 'volts', icon: 'battery', lowTo: 11, redFrom: 15, drop: 7 }) },
  { id: 'fuel', name: 'Combustível', group: 'Viagem', note: 'Gasta de verdade, conforme a potência.',
    make: () => ({ min: 0, max: 1, major: 0.5, minor: 0.125, label: (v) => (v < 0.01 ? 'R' : v > 0.99 ? '1/1' : '1/2'), title: '', icon: 'fuel', lowTo: 0.125, drop: 7 }) },
  { id: 'use', name: 'Consumo', group: 'Viagem', note: 'Quilômetros por litro neste instante.',
    make: () => ({ min: 0, max: 30, major: 10, minor: 2.5, label: String, title: 'km/L', drop: 8 }) },
  { id: 'clock', name: 'Relógio de horas', group: 'Viagem', note: 'Analógico, na hora certa.',
    make: () => ({ min: 0, max: 12, major: 3, minor: 1, label: (v) => (v === 0 ? '' : String(v)), title: '', a0: rad(-90), a1: rad(270), clock: true, drop: 8 }) }
];
export const gaugeById = (id) => GAUGES.find((g) => g.id === id);

/** monta um relogio. o: { k, small, ... } manda sobre o que vem da lista */
export function dial(id, e, o = {}) {
  const g = gaugeById(id), d = g && g.make(e, o);
  return d ? { role: id, ...d, ...o } : null;
}

/* =================================================================
 * PECAS DE APARENCIA. A primeira opcao de cada lista e a de fabrica.
 * ================================================================= */
const ORIGINAL = { id: 'original', name: 'De fábrica', note: 'Como este interior saiu.' };

export const FACES = [
  ORIGINAL,
  { id: 'preto', name: 'Preto fosco', note: 'Discreto e legível.', set: { face: ['#1b1c1e', '#0c0d0e'], ink: '#f3f2ee', inkOff: null, red: '#d5311e', redInk: '#ff5a40' } },
  { id: 'branco', name: 'Branco', note: 'O kit de fundo branco dos anos 2000.', set: { face: ['#f7f7f4', '#dcdddb'], ink: '#17191b', inkOff: null, red: '#d92e1a', redInk: '#c0210f', shade: 'rgba(0,10,30,.42)' } },
  { id: 'creme', name: 'Marfim', note: 'Envelhecido, de carro antigo.', set: { face: ['#f0e6cb', '#d9caa3'], ink: '#2b2417', inkOff: null, red: '#a83223', redInk: '#96291b', shade: 'rgba(60,35,0,.45)' } },
  { id: 'escovado', name: 'Alumínio girado', note: 'O brilho abre em leque, como no metal.', set: { face: ['#cfd3d5', '#a9aeb1'], ink: '#121416', inkOff: null, red: '#cc2817', redInk: '#b01d0d', finish: 'escovado', shade: 'rgba(0,0,0,.50)' } },
  { id: 'carbono', name: 'Fibra de carbono', note: 'Trama 2×2 aparente.', set: { face: ['#2c2f33', '#15171a'], ink: '#f4f5f5', inkOff: null, red: '#e0341f', redInk: '#ff5a40', finish: 'carbono' } },
  { id: 'azul', name: 'Azul noite', note: 'Fundo azul fundo, número claro.', set: { face: ['#17305c', '#0a1730'], ink: '#eef4ff', inkOff: null, red: '#e8452d', redInk: '#ff7a5e' } },
  { id: 'vermelho', name: 'Vermelho', note: 'Coisa de italiano.', set: { face: ['#c4261b', '#8c130c'], ink: '#fff8f0', inkOff: null, red: '#ffd23a', redInk: '#ffd95a' } },
  { id: 'amarelo', name: 'Amarelo', note: 'Conta-giros de supercarro.', set: { face: ['#ffd514', '#eab000'], ink: '#131312', inkOff: null, red: '#d61f14', redInk: '#b3130a', shade: 'rgba(70,40,0,.42)' } }
];

export const NEEDLES = [
  ORIGINAL,
  { id: 'laranja', name: 'Lança laranja', note: 'A dos alemães dos anos 70 e 80.', set: { color: '#f2592a', shape: 'lanca', width: 0.044, len: 0.84, tail: 0.02, hubR: 0.14, hub: ['#3a3b3d', '#0c0c0d'] } },
  { id: 'vermelha', name: 'Lança vermelha', note: 'Com contrapeso atrás do eixo.', set: { color: '#e5281a', shape: 'lanca', width: 0.048, len: 0.86, tail: 0.18, hubR: 0.12, hub: ['#45484b', '#0e0f10'] } },
  { id: 'branca', name: 'Haste reta', note: 'Fina. Branca no fundo escuro, preta no claro.', set: { color: '#f6f4ec', shape: 'haste', width: 0.034, len: 0.82, tail: 0.03, hubR: 0.13, hub: ['#3c4043', '#0d0e0f'] } },
  { id: 'agulha', name: 'Agulha de cronógrafo', note: 'Finíssima, com cauda longa.', set: { color: '#d8321c', shape: 'agulha', width: 0.036, len: 0.90, tail: 0.30, hubR: 0.075, hub: ['#d9dddf', '#6b7275'] } },
  { id: 'espada', name: 'Espada', note: 'Larga, com a ponta pintada.', set: { color: '#f2f2ee', shape: 'espada', width: 0.052, len: 0.85, tail: 0.12, hubR: 0.13, hub: ['#3a3c3f', '#0d0e0f'], tip: '#e5281a' } },
  { id: 'seta', name: 'Seta', note: 'Ponta em flecha, dos anos 50.', set: { color: '#efe6cc', shape: 'seta', width: 0.040, len: 0.80, tail: 0.16, hubR: 0.11, hub: ['#e7eaeb', '#6d7477'] } },
  { id: 'verde', name: 'Fluorescente verde', note: 'Acende com a ignição.', set: { color: '#9dff3a', shape: 'lanca', width: 0.044, len: 0.85, tail: 0.06, hubR: 0.13, hub: ['#303336', '#0b0c0d'], glow: 'rgba(157,255,58,.9)' } },
  { id: 'azul', name: 'Neon azul', note: 'Acende com a ignição.', set: { color: '#58c8ff', shape: 'lanca', width: 0.044, len: 0.85, tail: 0.06, hubR: 0.13, hub: ['#303336', '#0b0c0d'], glow: 'rgba(60,170,255,.95)' } }
];

export const BEZELS = [
  ORIGINAL,
  { id: 'chrome', name: 'Cromado bojudo', note: 'Anos 50 e 60.' },
  { id: 'slim', name: 'Preto com filete', note: 'Fino, com um risco polido por dentro.' },
  { id: 'black', name: 'Copo preto', note: 'Fundo, contra o reflexo do sol.' },
  { id: 'alu', name: 'Alumínio torneado', note: 'Com as marcas da ferramenta.' },
  { id: 'screws', name: 'Alumínio parafusado', note: 'Seis parafusos à vista, de corrida.' },
  { id: 'burnt', name: 'Titânio queimado', note: 'Azul, roxo e dourado do calor.' },
  { id: 'brass', name: 'Latão', note: 'Dourado, de carro de luxo antigo.' },
  { id: 'lip', name: 'Embutido', note: 'Sem aro: só o degrau na chapa.' }
];

export const LIGHTS = [
  ORIGINAL,
  ...[['ambar', 'Âmbar', '#ff9d42', '255,140,50', 'O dos japoneses dos anos 90.'], ['verde', 'Verde', '#8df2a0', '110,240,140', 'O dos carros dos anos 80.'],
    ['vermelha', 'Vermelha', '#ff5a44', '255,60,40', 'Não ofusca à noite.'], ['azul', 'Azul', '#8fd0ff', '70,160,255', 'Tunado de 2005.'],
    ['branca', 'Branca', '#ffffff', '210,230,255', 'Limpa, de carro novo.'], ['roxa', 'Roxa', '#d8a4ff', '170,80,255', 'Neon de encontro de carro.']
  ].map(([id, name, ink, glow, note]) => ({ id, name, note, ink, glow }))
];

export const DIGITS = [
  ORIGINAL,
  { id: 'tecnica', name: 'Técnica', note: 'Estreita, de instrumento alemão.', font: (px) => `500 ${px.toFixed(1)}px "Bahnschrift","DIN Alternate","Arial Narrow",sans-serif` },
  { id: 'inclinada', name: 'Inclinada', note: 'Itálica, dos japoneses.', font: (px) => `italic 600 ${px.toFixed(1)}px "Bahnschrift","DIN Alternate","Arial Narrow",sans-serif` },
  { id: 'redonda', name: 'Redonda', note: 'Geométrica, dos anos 60.', font: (px) => `500 ${(px * 0.92).toFixed(1)}px "Century Gothic","Futura","Avenir Next",sans-serif` },
  { id: 'pesada', name: 'Pesada', note: 'Lida de longe, na pista.', font: (px) => `800 ${px.toFixed(1)}px "Franklin Gothic Heavy","Impact","Arial Black",sans-serif` },
  { id: 'classica', name: 'Serifada', note: 'De carro de luxo antigo.', font: (px) => `600 ${px.toFixed(1)}px "Bodoni MT","Didot","Georgia",serif` }
];

export const CLUSTERS = [
  ORIGINAL,
  { id: 'ponteiro', name: 'Relógios de ponteiro', note: 'Escolha cada um deles em Relógios.' },
  { id: 'digital', name: 'Fluorescente de 1989', note: 'Números verdes que brilham no escuro.' },
  { id: 'corrida', name: 'Cristal líquido de corrida', note: 'Com luzes de troca em cima.' },
  { id: 'super', name: 'Conta-giros central', note: 'Um relógio só, com telas dos lados.' },
  { id: 'tela', name: 'Tela inteira', note: 'Uma lâmina de vidro, de carro novo.' }
];

export const MOUNTS = [
  { id: 'coluna', name: 'Capa de coluna', note: 'Os relógios empilhados numa peça só, junto ao para-brisa.' },
  { id: 'copo', name: 'Copos separados', note: 'Cada relógio no seu suporte.' },
  { id: 'embutido', name: 'Embutidos no painel', note: 'Sem suporte aparente.' }
];

export const SHIFTS = [
  { id: 'nenhuma', name: 'Sem luz de troca', note: 'Vá pelo ouvido.' },
  { id: 'lampada', name: 'Lâmpada âmbar', note: 'Um canhão de luz ao lado do conta-giros.' },
  { id: 'leds', name: 'Barra de LEDs', note: 'Verde, amarelo e vermelho; pisca no corte.' }
];

/* acabamentos: textura de materials.js mais as cores que combinam com ela */
const M = (id, name, note, tex, color, ink, muted, opt) => ({ id, name, note, mat: [tex, color, ...(opt ? [opt] : [])], color, ink, muted });
export const MATERIALS = [
  ORIGINAL,
  M('couro', 'Couro preto', 'Grão largo, fosco.', 'leather', '#1b1b1c', '#ecebe7', '#aaa9a4', { n: 34 }),
  M('caramelo', 'Couro caramelo', 'Dos italianos dos anos 60.', 'leather', '#9a5f35', '#160c05', '#2b190c', { n: 34, depth: 0.16 }),
  M('vinho', 'Couro vinho', 'Bordô escuro.', 'leather', '#4d161b', '#f6e9e4', '#d9bdb8', { n: 34 }),
  M('camurca', 'Camurça', 'A Alcantara dos carros de pista.', 'suede', '#202023', '#efeeec', '#adacae'),
  M('carbono', 'Fibra de carbono', 'Sarja 2×2 envernizada.', 'carbon', '#2a2d32', '#f1f1f1', '#b6b9bf'),
  M('aluminio', 'Alumínio escovado', 'Chapa nua.', 'brushed', '#adb2b5', '#111416', '#2b3135'),
  M('madeira', 'Raiz de nogueira', 'Verniz e nós de madeira.', 'wood', '#6e4323', '#fff4e4', '#efd9bf'),
  M('plastico', 'Plástico texturizado', 'O honesto.', 'plastic', '#303235', '#eeeeec', '#b4b5b7'),
  M('marfim', 'Chapa marfim', 'Pintada, de carro antigo.', 'paint', '#d8cfb4', '#1d1a12', '#453f30')
];

export const KNOBS = [
  ORIGINAL,
  { id: 'preta', name: 'Resina preta', note: 'Bola lisa.', knob: '#17181a', ink: '#eceae6' }, { id: 'branca', name: 'Bola branca', note: 'Número gravado em preto.', knob: '#f0eee7', ink: '#1a1a19' },
  { id: 'aluminio', name: 'Alumínio polido', note: 'Fria no inverno.', knob: '#c9cdcf', ink: '#1b1d1e' }, { id: 'titanio', name: 'Titânio queimado', note: 'Azulado do calor.', knob: '#5a64a8', ink: '#f6f3ff' },
  { id: 'madeira', name: 'Madeira', note: 'Torneada e envernizada.', knob: '#7b4a26', ink: '#fff1dc' }, { id: 'vermelha', name: 'Vermelha', note: 'De competição.', knob: '#b9231a', ink: '#fff3ef' }
];

/* =================================================================
 * KITS: montagens prontas, no espirito das receitas da Oficina.
 * ================================================================= */
export const KITS = [
  { id: 'jdm', name: 'Kit coluna JDM', note: 'Pressão, óleo e água numa capa de coluna, com luz âmbar.', cfg: { left: ['boost', 'oilP'], right: ['oilT', 'water'], mount: 'coluna', shift: 'lampada', light: 'ambar' } },
  { id: 'arrancada', name: 'Arrancada', note: 'Conta-giros no meio e tudo o que avisa antes de quebrar.', cfg: { cluster: 'ponteiro', main: ['oilP', 'rpm', 'boost'], left: ['afr', 'egt'], right: ['volts', 'g'], face: 'preto', needle: 'vermelha', bezel: 'screws', digits: 'pesada', mount: 'copo', shift: 'lampada' } },
  { id: 'show', name: 'Encontro de 2005', note: 'Fundo branco, neon azul e relógio por todo lado.', cfg: { cluster: 'ponteiro', main: ['speed', 'rpm'], left: ['boost', 'oilP', 'volts', 'egt'], right: ['water', 'oilT', 'afr', 'rotor'], face: 'branco', needle: 'vermelha', bezel: 'alu', light: 'azul', mount: 'copo', shift: 'leds', dash: 'carbono' } },
  { id: 'gt', name: 'Gran turismo', note: 'Marfim, latão, nogueira e relógio de horas.', cfg: { cluster: 'ponteiro', main: ['water', 'speed', 'rpm', 'oilP'], left: ['clock'], right: ['fuel'], face: 'creme', needle: 'seta', bezel: 'brass', digits: 'classica', dash: 'madeira', con: 'caramelo', knob: 'madeira', mount: 'embutido' } },
  { id: 'cronometro', name: 'Contra o relógio', note: 'Alumínio parafusado, camurça e barra de LEDs.', cfg: { cluster: 'ponteiro', main: ['speed', 'rpm', 'power'], left: ['oilT', 'oilP'], right: ['g', 'water'], face: 'carbono', needle: 'agulha', bezel: 'screws', dash: 'camurca', con: 'camurca', mount: 'embutido', shift: 'leds' } },
  { id: 'italiano', name: 'Berlineta', note: 'Conta-giros vermelho e couro caramelo.', cfg: { cluster: 'ponteiro', main: ['oilP', 'speed', 'rpm', 'water'], left: [], right: ['oilT', 'fuel'], face: 'vermelho', needle: 'branca', bezel: 'chrome', digits: 'redonda', con: 'caramelo', mount: 'embutido' } }
];

/** quantos relogios cabem em cada lugar */
export const ROOM = { main: 5, left: 4, right: 4 };
const LISTS = { cluster: CLUSTERS, face: FACES, needle: NEEDLES, bezel: BEZELS, light: LIGHTS, digits: DIGITS, mount: MOUNTS, shift: SHIFTS, dash: MATERIALS, con: MATERIALS, top: MATERIALS, knob: KNOBS };

/** limpa uma montagem vinda do armazenamento: so passa o que existe */
export function tidyCfg(cfg) {
  const out = {};
  for (const k of Object.keys(ROOM)) {
    if (!Array.isArray(cfg && cfg[k])) continue;
    const list = [...new Set(cfg[k].filter(gaugeById))].slice(0, ROOM[k]);
    if (list.length) out[k] = list;
  }
  for (const [k, list] of Object.entries(LISTS)) if (cfg && cfg[k] && cfg[k] !== list[0].id && list.some((x) => x.id === cfg[k])) out[k] = cfg[k];
  return out;
}
export const sameCfg = (a, b) => { const s = (c) => { const t = tidyCfg(c); return JSON.stringify(Object.keys(t).sort().map((k) => [k, t[k]])); }; return s(a) === s(b); };
const pick = (list, id) => (id ? list.find((x) => x.id === id && x.id !== 'original') : null) || null;
const bright = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.30 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 140; };

function blend(a, b, k) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

/**
 * Veste o interior. `skins` entra para emprestar o quadro de outro carro.
 * O resultado tem a forma de uma skin, entao o resto do programa nao sabe a
 * diferenca entre um interior de fabrica e um montado.
 */
export function dress(skin, cfg, skins) {
  const c = tidyCfg(cfg || {}), s = { ...skin, vars: { ...skin.vars }, mats: { ...skin.mats }, cfg: c, left: c.left || [], right: c.right || [], mount: c.mount || 'coluna', shiftLight: c.shift || 'nenhuma' };
  const from = (id) => skins.find((x) => x.id === id);

  // o quadro principal pode vir de outro carro
  const lend = { digital: 'digital89', corrida: 'pista05', super: 'supercarro16', tela: 'sedan25' }[c.cluster];
  if (lend) { const o = from(lend); Object.assign(s, { screen: o.screen, dials: o.dials, over: o.over, style: o.style, needle: o.needle, glass: o.glass, pod: null, backlit: false, power: true, gap: 0, feel: o.feel, sweep: o.sweep }); if (o.screen) s.vars.hood = o.vars.hood; }
  const wantDials = c.cluster === 'ponteiro' || (c.main && !lend);
  if (wantDials && (s.screen || s.over)) { const o = from('jdm93'); Object.assign(s, { screen: null, over: null, dials: o.dials, style: o.style, needle: o.needle, pod: null, glass: 0.07, gap: 0.04, backlit: true, power: false, feel: o.feel }); }
  if (c.main && !s.screen && !s.over) {
    const n = c.main.length, big = n === 1 ? 0.475 : n === 2 ? 0.47 : 0.455;
    const slim = n >= 4 ? 0.34 : 0.38;
    s.dials = (e) => c.main.map((id) => dial(id, e, { k: id === 'rpm' || id === 'speed' ? big : slim }));
    s.gap = Math.max(0.035, Math.min(0.08, skin.gap || 0.05));
  }

  // relogios pequenos usam a mesma chapa; quadros de tela emprestam uma preta
  const st = s.style = { ...(s.style || { bezel: 'black', face: ['#1a1b1d', '#0b0c0d'], ink: '#eef0f0', red: '#d8321c', redInk: '#ff5a40', zone: '#3f9350', font: (px) => `500 ${px.toFixed(1)}px "Bahnschrift","DIN Alternate","Arial Narrow",sans-serif`, numSize: 0.17, tickR: 0.95, bigW: 0.024 }) };
  if (!s.needle) s.needle = { color: '#ff5a2a', width: 0.042, len: 0.84, tail: 0.05, hubR: 0.13, hub: ['#38393b', '#0c0c0d'] };
  const f = pick(FACES, c.face), n = pick(NEEDLES, c.needle), b = pick(BEZELS, c.bezel), l = pick(LIGHTS, c.light), dg = pick(DIGITS, c.digits);
  if (f) {
    const { finish = null, shade = null, ...rest } = f.set;
    Object.assign(st, { finish, shade, step: 0, glow: null, faceOn: null, sub: null }, rest); s.pod = null; s.backlit = false;
  }
  if (b) { st.bezel = b.id; if (s.pod) s.pod = { ...s.pod, bezel: b.id }; }
  if (dg) st.font = dg.font;
  if (n) s.needle = s.over ? { ...n.set, hubR: 0.40, hub: ['#1f1f21', '#0c0c0d'], tail: 0 } : n.set;   // no conta-giros central a marcha mora no miolo
  // ponteiro claro em fundo claro some: ele toma a cor dos numeros
  const base = Array.isArray(st.face) ? st.face[0] : st.face;
  if ((f || n) && base && bright(base) && bright(s.needle.color) && !s.needle.glow) s.needle = { ...s.needle, color: st.ink };
  if (l) {
    /* Fundo claro acende por tras; fundo escuro acende a serigrafia. */
    const paper = Array.isArray(st.face) ? st.face : [st.face, st.face];
    st.inkOff = st.inkOff || st.ink;
    if (bright(paper[0])) { st.faceOn = [blend(l.ink, '#ffffff', 0.72), blend(l.ink, '#ffffff', 0.12)]; } else { st.ink = l.ink; st.glow = `rgba(${l.glow},.60)`; st.redInk = c.light === 'vermelha' ? '#fff0ec' : st.redInk || '#ff6a50'; }
    if (!s.over) { s.backlit = true; s.power = false; } s.pod = null;
  }

  // acabamentos
  const wear = (key, m, ink, muted) => { if (!m) return; s.vars[key] = m.color; s.vars[ink] = m.ink; s.vars[muted] = m.muted; s.mats[key] = m.mat; };
  wear('dash', pick(MATERIALS, c.dash), 'dashInk', 'dashMuted'); wear('con', pick(MATERIALS, c.con), 'conInk', 'conMuted'); wear('top', pick(MATERIALS, c.top), 'topInk', 'topMuted');
  const con = pick(MATERIALS, c.con);
  if (con) {   // letra escura pede fundo mais claro que o console, e vice-versa
    s.light = !bright(con.ink); const to = s.light ? '#ffffff' : '#000000';
    s.vars.well = blend(con.color, to, s.light ? 0.20 : 0.42); s.vars.line = blend(con.color, s.light ? '#000000' : '#ffffff', 0.26); s.paper = s.light;
  }
  const k = pick(KNOBS, c.knob); if (k) { s.vars.knob = k.knob; s.vars.knobInk = k.ink; }
  return s;
}
