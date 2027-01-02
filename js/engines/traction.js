/*
 * traction.js - com quais rodas cada carro empurra e quanto o pneu aguenta.
 *
 * `grip` e a maior aceleracao que as rodas de tracao seguram, em g. Junta peso
 * em cima delas, a transferencia na arrancada e o pneu que o carro usa. Foi
 * ajustado pelo 0 a 100 publicado de cada um; do 100 em diante quem manda e a
 * potencia, e ai nao ha nada para ajustar.
 */
const T = (drive, grip) => ({ drive, grip });

export const TRACTION = {
  // Velozes e Furiosos
  'vf-skyline-r34': T('integral', 0.92), 'vf-supra-brian': T('traseira', 0.70), 'vf-charger-toretto': T('traseira', 0.62), 'vf-s2000-suki': T('traseira', 0.68), 'vf-nsx-mia': T('traseira', 0.74),
  // Need for Speed
  'u2-350z-rachel': T('traseira', 0.62), 'u2-g35': T('traseira', 0.60), 'mw-m3-gtr': T('traseira', 0.86), 'mw-mustang-sc': T('traseira', 0.62), 'mw-supra-800': T('traseira', 0.74), 'mw-evo-8': T('integral', 0.92), 'mw-rx7-bridge': T('traseira', 0.70), 'mw-gallardo-v10': T('integral', 0.92), 'mw-cayman-baron': T('traseira', 0.74),
  'cb-db9-wolf': T('traseira', 0.66), 'cb-rx7-kenji': T('traseira', 0.68), 'cb-charger-angie': T('traseira', 0.58), 'cb-lemans-darius': T('integral', 0.98), 'cb-corvette-cross': T('traseira', 0.80),
  // carros de rua
  'generic-i4': T('dianteira', 0.46), 'ap-chevette': T('traseira', 0.60), 'gm-vectra-8v': T('dianteira', 0.46), 'gm-vectra-16v': T('dianteira', 0.46), 'gm-vectra-v6': T('dianteira', 0.46), 'golf-vr6': T('dianteira', 0.46), 'alfa-busso': T('dianteira', 0.48), '2jz-gte': T('traseira', 0.62), '1jz-gte': T('traseira', 0.58),
  // brasileiros
  'gm-opala-41': T('traseira', 0.50), 'gm-opala-diplomata': T('traseira', 0.50), 'gm-omega-30': T('traseira', 0.56), 'gm-omega-41': T('traseira', 0.56), 'gm-chevette-14': T('traseira', 0.44), 'ford-maverick-302': T('traseira', 0.46), 'ford-f1000-mwm': T('traseira', 0.48),
  'gm-kadett-gsi': T('dianteira', 0.46), 'gm-astra-8v': T('dianteira', 0.46), 'gm-astra-gsi': T('dianteira', 0.47), 'gm-corsa-10': T('dianteira', 0.44), 'gm-corsa-16': T('dianteira', 0.45), 'gm-corsa-18': T('dianteira', 0.45), 'vw-gol-gti': T('dianteira', 0.46), 'vw-voyage-ap': T('dianteira', 0.45), 'vw-voyage-16': T('dianteira', 0.45), 'vw-santana-20': T('dianteira', 0.45), 'vw-golf-18t': T('dianteira', 0.50), 'fiat-uno-turbo': T('dianteira', 0.46), 'fiat-uno-fire': T('dianteira', 0.44), 'fiat-palio-18r': T('dianteira', 0.46), 'fiat-marea-turbo': T('dianteira', 0.50), 'ford-xr3-cht': T('dianteira', 0.45), 'honda-civic-15t': T('dianteira', 0.48), 'vw-jetta-gli': T('dianteira', 0.54), 'vw-up-tsi': T('dianteira', 0.50), 'gm-cruze-14t': T('dianteira', 0.47), 'gm-cruze-sport6': T('dianteira', 0.47), 'fiat-punto-tjet': T('dianteira', 0.48),
  // esportivos
  'bmw-m3-e30': T('traseira', 0.56), 'bmw-m3-e46': T('traseira', 0.66), 'bmw-m5-e60': T('traseira', 0.68), 'bmw-m5-f90': T('integral', 0.98), 'bmw-m3-g80': T('traseira', 0.78), 'porsche-boxster-s': T('traseira', 0.72), 'porsche-930-turbo': T('traseira', 0.72), 'porsche-gt3-rs': T('traseira', 0.94), 'porsche-992-gt3-rs': T('traseira', 0.94), 'porsche-gt2-rs': T('traseira', 1.02), 'porsche-carrera-gt': T('traseira', 0.82), 'porsche-918': T('integral', 1.10), 'gtr-r35': T('integral', 0.98),
  'corvette-v8-cam': T('traseira', 0.66), 'mustang-v8-turbo': T('traseira', 0.66), 'murcielago-lp640': T('integral', 0.92), 'mclaren-f1': T('traseira', 0.92), 'ferrari-599': T('traseira', 0.80),
  // diesel
  'vw-20-tdi': T('dianteira', 0.46), 'cummins-6bt': T('traseira', 0.50), 'mb-om352': T('traseira', 0.45), 'scania-v8': T('traseira', 0.40)
};
