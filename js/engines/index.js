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
import { m3E30 } from './bmw-m3-e30.js';
import { m3E46 } from './bmw-m3-e46.js';
import { m5E60 } from './bmw-m5-e60.js';
import { m5F90 } from './bmw-m5-f90.js';
import { m3G80 } from './bmw-m3-g80.js';
import { boxsterS } from './porsche-boxster-s.js';
import { caymanBaron } from './mw-cayman-baron.js';
import { turbo930 } from './porsche-930-turbo.js';
import { gt3Rs } from './porsche-gt3-rs.js';
import { gt3Rs992 } from './porsche-992-gt3-rs.js';
import { gt2Rs } from './porsche-gt2-rs.js';
import { carreraGt } from './porsche-carrera-gt.js';
import { spyder918 } from './porsche-918.js';
import { opala41 } from './gm-opala-41.js';
import { opalaDiplomata } from './gm-opala-diplomata.js';
import { omega30 } from './gm-omega-30.js';
import { omega41 } from './gm-omega-41.js';
import { kadettGsi } from './gm-kadett-gsi.js';
import { astra8v } from './gm-astra-8v.js';
import { astraGsi } from './gm-astra-gsi.js';
import { chevette14 } from './gm-chevette-14.js';
import { corsa10 } from './gm-corsa-10.js';
import { corsa16 } from './gm-corsa-16.js';
import { corsa18 } from './gm-corsa-18.js';
import { golGti } from './vw-gol-gti.js';
import { voyageAp } from './vw-voyage-ap.js';
import { voyage16 } from './vw-voyage-16.js';
import { santana20 } from './vw-santana-20.js';
import { golf18t } from './vw-golf-18t.js';
import { unoTurbo } from './fiat-uno-turbo.js';
import { unoFire } from './fiat-uno-fire.js';
import { palio18r } from './fiat-palio-18r.js';
import { mareaTurbo } from './fiat-marea-turbo.js';
import { maverick302 } from './ford-maverick-302.js';
import { xr3Cht } from './ford-xr3-cht.js';
import { f1000Mwm } from './ford-f1000-mwm.js';
import { jettaGli } from './vw-jetta-gli.js';
import { upTsi } from './vw-up-tsi.js';
import { cruze14t } from './gm-cruze-14t.js';
import { cruzeSport6 } from './gm-cruze-sport6.js';
import { puntoTjet } from './fiat-punto-tjet.js';
import { civic15t } from './honda-civic-15t.js';
import { TRACTION } from './traction.js';

/* O catalogo separa por marca, e a marca e a colecao estao em cada perfil.
   Dentro da marca vale a ordem daqui. */
export const ENGINE_PROFILES = [
  // Velozes e Furiosos
  skylineR34, supraBrian, chargerToretto, s2000Suki, nsxMia,
  // Need for Speed
  z350Rachel, g35,
  m3Gtr, mustangSc, supra800, evo8, rx7Bridge, gallardoV10, caymanBaron,
  db9Wolf, rx7Kenji, chargerAngie, lemansDarius, corvetteCross,
  // carros de rua
  genericI4, chevetteAp, vectra8v, vectra16v, vectraV6, golfVr6, alfaBusso, jz2jzGte, jz1jzGte,
  // brasileiros
  opala41, opalaDiplomata, omega30, omega41, kadettGsi, astra8v, astraGsi, chevette14, corsa10, corsa16, corsa18, cruze14t, cruzeSport6,
  golGti, voyageAp, voyage16, santana20, golf18t, jettaGli, upTsi, unoTurbo, unoFire, palio18r, puntoTjet, mareaTurbo, maverick302, xr3Cht, civic15t,
  // esportivos
  m3E30, m3E46, m5E60, m5F90, m3G80, boxsterS, turbo930, gt3Rs, gt3Rs992, gt2Rs, carreraGt, spyder918, gtrR35, corvetteV8Cam, mustangV8Turbo, murcielagoLp640, mclarenF1, ferrari599,
  // diesel
  vw20Tdi, cummins6bt, om352, f1000Mwm, scaniaV8
];

for (const p of ENGINE_PROFILES) Object.assign(p.drivetrain, TRACTION[p.id]);

export function getProfile(id) {
  return ENGINE_PROFILES.find((p) => p.id === id) || genericI4;
}

export { defineEngine, firingFrequency } from './schema.js';
