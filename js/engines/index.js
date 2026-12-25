/*
 * Registro de motores.
 * Para adicionar um motor: crie o arquivo do perfil com defineEngine(),
 * importe aqui e coloque no array. A interface se atualiza sozinha.
 */
import { genericI4 } from './generic-i4.js';
import { jz2jzGte } from './2jz-gte.js';
import { corvetteV8Cam } from './corvette-v8-cam.js';
import { mustangV8Turbo } from './mustang-v8-turbo.js';
import { jz1jzGte } from './1jz-gte.js';
import { vw20Tdi } from './vw-20-tdi.js';
import { cummins6bt } from './cummins-6bt.js';
import { om352 } from './mb-om352.js';
import { scaniaV8 } from './scania-v8.js';
import { m3Gtr } from './mw-m3-gtr.js';
import { mustangSc } from './mw-mustang-sc.js';
import { supra800 } from './mw-supra-800.js';
import { evo8 } from './mw-evo-8.js';
import { rx7Bridge } from './mw-rx7-bridge.js';
import { gallardoV10 } from './mw-gallardo-v10.js';
import { skylineR34 } from './vf-skyline-r34.js';
import { supraBrian } from './vf-supra-brian.js';
import { chargerToretto } from './vf-charger-toretto.js';
import { s2000Suki } from './vf-s2000-suki.js';
import { nsxMia } from './vf-nsx-mia.js';
import { z350Rachel } from './u2-350z-rachel.js';
import { g35 } from './u2-g35.js';
import { db9Wolf } from './cb-db9-wolf.js';
import { rx7Kenji } from './cb-rx7-kenji.js';
import { chargerAngie } from './cb-charger-angie.js';
import { lemansDarius } from './cb-lemans-darius.js';
import { corvetteCross } from './cb-corvette-cross.js';
import { vectra8v } from './gm-vectra-8v.js';
import { vectra16v } from './gm-vectra-16v.js';
import { vectraV6 } from './gm-vectra-v6.js';
import { golfVr6 } from './golf-vr6.js';
import { chevetteAp } from './ap-chevette.js';
import { alfaBusso } from './alfa-busso.js';
import { gtrR35 } from './gtr-r35.js';
import { murcielagoLp640 } from './murcielago-lp640.js';
import { mclarenF1 } from './mclaren-f1.js';
import { ferrari599 } from './ferrari-599.js';

/* A ordem aqui e a ordem do catalogo; a colecao de cada um esta no perfil. */
export const ENGINE_PROFILES = [
  // Velozes e Furiosos
  skylineR34, supraBrian, chargerToretto, s2000Suki, nsxMia,
  // Need for Speed
  z350Rachel, g35,
  m3Gtr, mustangSc, supra800, evo8, rx7Bridge, gallardoV10,
  db9Wolf, rx7Kenji, chargerAngie, lemansDarius, corvetteCross,
  // carros de rua
  genericI4, chevetteAp, vectra8v, vectra16v, vectraV6, golfVr6, alfaBusso, jz2jzGte, jz1jzGte,
  // esportivos
  gtrR35, corvetteV8Cam, mustangV8Turbo, murcielagoLp640, mclarenF1, ferrari599,
  // diesel
  vw20Tdi, cummins6bt, om352, scaniaV8
];

export function getProfile(id) {
  return ENGINE_PROFILES.find((p) => p.id === id) || genericI4;
}

export { defineEngine, firingFrequency } from './schema.js';
