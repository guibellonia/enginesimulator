/*
 * senders.js - os sensores do carro.
 *
 * O motor de audio so conhece giro, carga e pressao. Agua, oleo, mistura,
 * tensao e temperatura de escape saem daqui, calculados a partir dele: nenhum
 * relogio do painel mostra numero inventado. O aquecimento e a unica licenca:
 * corre umas WARM vezes mais rapido que o de um carro, para dar tempo de ver.
 */
const WARM = 7, AMBIENT = 24, TANK = 55;   // L
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** relacao ar/combustivel em que cada um queima por inteiro */
export const stoich = (fuel, setup = {}) => (fuel === 'diesel' ? 14.5 : setup.combustivel === 'etanol' ? 9.0 : 14.7);

export class Senders {
  constructor(km = 0) {
    this.v = { water: AMBIENT, oilT: AMBIENT, oilP: 0, volts: 12.5, afr: 14.7, egt: AMBIENT, fuel: 0.72, vac: 0, g: 0, power: 0, use: 0, km };
    this.speed = 0;
  }

  setProfile(p, setup) {
    const e = p.engine;
    this.p = p; this.diesel = e.fuel === 'diesel'; this.stoich = stoich(e.fuel, setup);
    this.turbo = !!(p.turbo && p.turbo.enabled);
    this.peak = Math.max(...e.torqueCurve.map((c) => c[1])) * (this.turbo ? p.turbo.torqueGain : 1);
  }

  step(t, dt) {
    const v = this.v, p = this.p; if (!p || !(dt > 0)) return v;
    const e = p.engine, L = e.limiterRpm, rn = clamp(t.rpm / L, 0, 1.1), run = t.running;
    // carga do motor, pela borboleta (t.load e outra coisa: a forca que a pista faz)
    const load = run && !t.fuelCut ? 0.06 + 0.94 * Math.pow(clamp(t.throttle || 0, 0, 1), 0.8) : 0;
    const go = (k, x, tau) => { v[k] += (x - v[k]) * (1 - Math.exp(-dt / tau)); };

    v.power = run ? Math.max(0, t.torque) * t.rpm * Math.PI / 30 / 735.5 : 0;   // cv

    /* Agua: esquenta com o que se queima, e o termostato abre em 88 e segura.
       So passa dos 100 quem fica muito tempo de pe embaixo. */
    const heat = run ? 0.16 + 1.1 * load * rn : 0, air = clamp(t.speed / 60, 0, 1);
    const open = clamp((v.water - 86) / 8, 0, 1);
    v.water += dt * WARM * (heat * 0.92 - (v.water - AMBIENT) * (0.0006 + open * (0.0062 + 0.0070 * air)));
    // oleo: atrasado em relacao a agua, e e o giro que o esquenta de verdade
    go('oilT', run ? v.water + 4 + 34 * rn * (0.35 + 0.65 * load) : AMBIENT, (run ? 95 : 900) / WARM);

    /* Pressao do oleo: a bomba empurra com o giro, o oleo frio e grosso
       resiste mais, e a valvula de alivio corta em cima. */
    const thick = clamp(1.75 - (v.oilT - 20) / 95, 0.78, 1.75);
    go('oilP', t.rpm > 60 ? Math.min(5.6 + 0.4 * thick, (0.55 + 6.6 * Math.pow(rn, 0.72)) * thick) : 0, t.rpm > 60 ? 0.12 : 0.35);

    // bateria: afunda com o motor de arranque, sobe quando o alternador assume
    go('volts', !t.ignition ? 12.5 : t.starter && !run ? 9.9 + 0.5 * Math.sin(performance.now() / 48) : run ? 13.7 + 0.5 * clamp((t.rpm - 700) / 1200, 0, 1) : 12.2, t.starter ? 0.05 : 0.30);

    /* Mistura: 1 na estrada, rica de pe embaixo (o combustivel esfria a
       camara), e fora da escala quando a central corta o combustivel. */
    const lam = !run ? 1.36
      : this.diesel ? (t.fuelCut ? 4.2 : 4.0 - 2.72 * Math.sqrt(load))
        : t.fuelCut || t.limiter ? 1.36
          : 1 + 0.012 * (1 - 0.8 * load) * Math.sin(performance.now() / 210) - (0.10 + 0.045 * rn + (this.turbo ? 0.075 * clamp((t.spool || 0) * 1.1, 0, 1) : 0)) * clamp((load - 0.55) / 0.35, 0, 1) - 0.06 * clamp((60 - v.water) / 40, 0, 1);
    go('afr', lam * this.stoich, 0.16);

    // escape: sobe com a carga e o giro, e o par de sondas demora a acompanhar
    const hot = this.diesel ? 190 + 520 * load * (0.5 + 0.5 * rn) : 390 + 210 * rn + 330 * load * (0.4 + 0.6 * rn);
    go('egt', run ? (t.fuelCut ? 330 + 120 * rn : hot) : v.water, run ? 1.6 : 14);

    // vacuo no coletor: borboleta fechada puxa forte, aberta fica perto de zero
    const shut = 1 - Math.pow(clamp(t.throttle || 0, 0, 1), 0.45);
    const vac = this.diesel || t.rpm < 60 ? 0 : run ? (t.fuelCut ? 0.84 : 0.70) * shut * clamp(t.rpm / 700, 0.3, 1) : 0.10;
    go('vac', t.boost > 0.02 ? 0 : -vac, 0.09);

    // consumo: L/h pela potencia (280 g por kWh) mais o que a lenta gasta
    const lph = !run || t.fuelCut ? 0 : 0.7 + v.power * 0.7355 * (this.diesel ? 0.215 : 0.29) / 0.75 + 5 * rn * (1 - load);
    v.fuel = Math.max(0.03, v.fuel - lph * dt / 3600 / TANK);
    go('use', t.speed > 5 && lph > 0.1 ? Math.min(30, t.speed / lph) : t.speed > 5 ? 30 : 0, 0.7);   // km/L

    // a telemetria chega 23 vezes por segundo: sem alisar, a forca G treme
    const a = (t.speed - this.speed) / 3.6 / dt / 9.81; this.speed = t.speed;
    go('g', clamp(a, -1.5, 1.5), 0.28);
    v.km += t.speed * dt / 3600;
    return v;
  }
}

/** valores de vitrine, para as miniaturas */
export const DEMO = { water: 90, oilT: 98, oilP: 4.1, volts: 14.1, afr: 12.1, egt: 760, fuel: 0.64, vac: 0, g: 0.42, power: 0, use: 8.2, km: 86412.4 };
