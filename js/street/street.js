/*
 * street.js - o modo rua: junta o lugar, o carro do jogador, quem mais esta na
 * estrada, a garagem e os instrumentos. Quem move o carro e a fisica de sempre,
 * no AudioWorklet; aqui a velocidade dela vira estrada passando.
 */
import { Shop, Ride } from './ride.js';
import { FINE } from './wheel.js';
import { Scene, PLACES, LANE, VERGE, ROAD, PAVE, M } from './scene.js';
import { Traffic } from './traffic.js';
import { PoliceAudio } from '../audio/police-audio.js';
import { Garage } from './garage.js';
import { tidyStreet, slim, CAR_OF, BODIES, TIPS, tipOf } from './data.js';
import { label, width, write } from './type.js';
import { Logo } from '../ui/logo.js';
import { dragPlan, speedAt } from '../track/plan.js';
import { PARTS, optionsOf, chosen } from '../setup/parts.js';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const START = 4000;   // a estrada ja existe atras do carro na largada
const NEAR = 80, SEAT = 0.40;   // faixa livre embaixo, para os relogios; e onde o jogador fica na tela
const TIP = PARTS.find((p) => p.id === 'ponteira');
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* sem armazenamento */ } }, recall = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };

export class Street {
  /** app: { audio, boot, start, tele, base, setup, profile, key, engines, setGear, gear, install, cluster, rumble, closeOthers } */
  constructor(app) {
    this.app = app; this.open = false; this.shop = new Shop(); this.place = recall('rua-lugar') || 'deserto'; this.auto = recall('rua-auto') !== 'nao'; this.looks = {}; try { this.looks = JSON.parse(recall('rua-carros')) || {}; } catch (_) { /* estragado */ }
    this.builds = []; try { this.builds = JSON.parse(recall('rua-montagens')) || []; } catch (_) { /* estragado */ }
    this.v = 0; this.x = 0; this.angle = 0; this.bits = []; this.says = []; this.shake = 0; this.zoom = 0; this.pops = 0; this.shiftAt = 0;
    const root = this.root = el('section', 'street'); root.id = 'street'; root.hidden = true; root.setAttribute('aria-label', 'Street view');
    this.cv = el('canvas'); this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', 'Seu carro na estrada, visto de lado'); this.out = this.cv.getContext('2d', { alpha: false }); this.inner = document.createElement('canvas'); this.g = this.inner.getContext('2d', { alpha: false });
    const bar = el('div', 'st-bar'); this.places = el('div', 'st-places'); this.places.setAttribute('role', 'group'); this.places.setAttribute('aria-label', 'Lugar'); for (const p of PLACES) { const b = el('button', 'st-btn', p.name); b.type = 'button'; b.dataset.id = p.id; b.addEventListener('click', () => this.travel(p.id)); this.places.append(b); }
    const acts = el('div', 'st-acts'); this.btnAuto = this.button('', () => this.setAuto(!this.auto)); this.btnGarage = this.button('Garagem', () => this.tune()); this.btnGarage.classList.add('go'); acts.append(this.btnAuto, this.btnGarage, this.button('Motor', () => app.catalog()), this.button('Menu', () => this.quit())); bar.append(this.places, acts);
    this.left = el('div', 'st-left'); this.right = el('div', 'st-right'); this.cog = el('div', 'st-gear'); this.cog.setAttribute('aria-hidden', 'true'); this.wait = el('div', 'st-wait'); this.waitLogo = new Logo('turbo', ''); this.waitLogo.spin = this.waitLogo.to = 24; this.waitText = el('p', '', 'Abrindo a estrada'); this.wait.append(this.waitLogo.cv, this.waitText); this.hints = el('p', 'st-hints');
    this.hints.innerHTML = '<span class="keys-only"><kbd>W</kbd> acelera <kbd>S</kbd> freia <kbd>↑</kbd> <kbd>↓</kbd> faixa <kbd>Q</kbd> <kbd>E</kbd> marcha <kbd>G</kbd> garagem <kbd>L</kbd> lugar <kbd>Esc</kbd> sai</span><span class="pad-only"><kbd>RT</kbd> acelera <kbd>LT</kbd> freia <kbd>▲</kbd> <kbd>▼</kbd> faixa <kbd>LB</kbd> <kbd>RB</kbd> marcha <kbd>R3</kbd> garagem <kbd>◄</kbd> <kbd>►</kbd> lugar <kbd>B</kbd> sai</span>';
    root.append(this.cv, bar, this.left, this.right, this.hints, this.wait); document.body.append(root);
    this.me = { x: 0, y: 2, lane: 2, v: 0, len: 4.5, profile: app.profile, nudge: (d) => { this.me.lane = clamp(Math.round(this.me.y) + d, 0, 3); } };
    this.traffic = new Traffic({ shop: this.shop, engines: app.engines, audio: app.audio, me: this.me, say: (t, n, s) => this.say(t, n, s) });
    this.radio = new PoliceAudio(app.audio);
    this.garage = new Garage({ host: root, shop: this.shop, engine: () => app.base().id, body: () => CAR_OF[app.base().id][0], look: () => ({ ...this.look }), set: (l) => this.wear(l), tip: () => chosen(TIP, app.base(), app.setup()).id, setTip: (id) => app.install({ ...app.setup(), ponteira: id }),
      tips: () => optionsOf(TIP, app.base(), app.setup()).filter((o) => !o.off).map((o) => ({ id: o.id, name: o.name, note: o.note, art: TIPS[o.id] ?? null })), thumb: (l, c, m) => this.thumb(l, c, m), saves: () => this.builds, save: () => this.saveBuild(), update: (id) => this.saveBuild(id), rename: (id, n) => this.editBuild(id, { name: n }), remove: (id) => { this.builds = this.builds.filter((m) => m.id !== id); this.keepBuilds(); }, restore: (id) => this.restore(id), opened: (on) => { root.classList.toggle('tuning', on); this.hints.hidden = on; } });
    this.cv.addEventListener('pointerdown', (e) => { if (this.garage.open) return; const r = this.cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * this.BH, lane = Math.floor((y - this.roadY) / LANE); if (lane >= 0 && lane < 4) this.steer(Math.sign(lane - this.me.lane)); });   // toque na faixa de cima ou de baixo
    window.addEventListener('resize', () => this.open && this.size()); this.setAuto(this.auto);
  }
  button(t, f) { const b = el('button', 'st-btn', t); b.type = 'button'; b.addEventListener('click', f); return b; }
  setAuto(v) { this.auto = v; keep('rua-auto', v ? 'sim' : 'nao'); this.btnAuto.textContent = v ? 'Câmbio automático' : 'Câmbio manual'; this.btnAuto.setAttribute('aria-pressed', v); }

  /* ---------------- entra e sai ---------------- */
  async toggle(want = !this.open) {
    if (want === this.open) return; const A = this.app; if (!want) { this.leave(); return; } await A.boot(); A.closeOthers(); this.open = true; this.root.hidden = false; document.documentElement.classList.add('on-street');
    /* os relogios e os pedais sao os mesmos do painel: mudam de lugar e voltam depois */
    const c = document.querySelector('#cluster'), p = document.querySelector('.pedals'); this.homes = [[c, c.parentNode, c.nextSibling], [p, p.parentNode, p.nextSibling]]; this.left.append(c); this.right.append(this.cog, p); A.cluster.resize(); this.size();
    this.wait.hidden = false; this.ready = false; A.audio.setPace(true);
    try { await this.shop.open(); await this.changed(); await this.travel(this.place); this.wait.hidden = true; this.ready = true; if (!A.tele().running) A.start(); this.radio.load(); } catch (e) { console.error(e); this.waitText.textContent = 'Não consegui carregar a arte da estrada. Recarregue a página.'; }
  }
  /** daqui se volta ao menu; a tecla V continua indo direto ao painel */
  quit() { this.toggle(false); this.app.menu(); }
  leave() { this.garage.show(false); this.open = false; this.root.hidden = true; document.documentElement.classList.remove('on-street'); for (const [n, parent, next] of this.homes) parent.insertBefore(n, next); this.app.cluster.resize(); this.traffic.silence(); this.radio.stop(); this.app.audio.setTunnel(0); this.app.audio.setPace(false); this.app.left(); }

  async travel(id) { if (this.traffic.police.chase) { this.say('Despiste a polícia antes', '', 1.8); return; } this.place = PLACES.some((p) => p.id === id) ? id : 'deserto'; keep('rua-lugar', this.place); [...this.places.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === this.place)); this.scenes = this.scenes || {}; const s = this.scenes[this.place] = this.scenes[this.place] || await new Scene(this.shop, this.place).load(); if (s.id !== this.place) return; this.scene = s; if (this.ride) this.dressMe(); this.traffic.relight(s.light, s.id); this.traffic.police.prep().catch(() => {}); this.say(s.name, '', 2.2); }

  /** outro motor, ou pecas novas nele: outro carro, outra ponteira */
  async changed() {
    if (!this.open) return; const A = this.app, id = A.base().id; this.plan = dragPlan(A.profile()); if (this.engine !== A.key()) { this.engine = A.key(); this.look = tidyStreet(id, this.looks[this.engine]); this.own = null; }
    if (!this.ride || this.ride.engine !== id) { const r = await new Ride(this.shop, id).load(); if (A.base().id !== id) return; this.ride = r; if (this.garage.open) this.garage.render(); } this.dressMe();
  }
  tipOf() { return tipOf(this.app.setup()); }
  dressMe() { this.ride.wear(this.look, this.tipOf(), this.scene ? this.scene.light : undefined); this.me.len = this.ride.kit.car.len / M; }
  wear(l) { this.look = l; const k = this.engine, s = slim(this.app.base().id, l); if (Object.keys(s).length) this.looks[k] = s; else delete this.looks[k]; keep('rua-carros', JSON.stringify(this.looks)); this.dressMe(); }
  /* ---------------- minhas montagens ----------------
     O visual de cada carro ja se guarda sozinho. Aqui ficam as que ganharam nome: visual e pecas do motor
     juntos, quantas quiser por carro. Escolher uma de outro carro troca de carro. */
  keepBuilds() { keep('rua-montagens', JSON.stringify(this.builds)); }
  editBuild(id, more) { const m = this.builds.find((b) => b.id === id); if (m) { Object.assign(m, more); this.keepBuilds(); } return m; }
  saveBuild(id) {
    const engine = this.app.base().id, what = { engine, setup: { ...this.app.setup() }, look: slim(engine, this.look) }; if (id) return this.editBuild(id, what);
    const car = BODIES[CAR_OF[engine][0]].name; let n = 1; while (this.builds.some((m) => m.name === `${car} ${n}`)) n++; const m = { id: Date.now().toString(36) + (Math.random() * 1e3 | 0), name: `${car} ${n}`, ...what }; this.builds.unshift(m); this.keepBuilds(); return m;
  }
  restore(id) {
    const m = this.builds.find((b) => b.id === id), A = this.app; if (!m || !A.engines.some((p) => p.id === m.engine)) return;
    if (A.base().id !== m.engine) { this.looks[m.engine] = m.look; keep('rua-carros', JSON.stringify(this.looks)); A.pick(m.engine); A.install({ ...m.setup }); return; }   // o desenho do outro carro chega por changed()
    if (JSON.stringify(A.setup()) !== JSON.stringify(m.setup)) A.install({ ...m.setup }); this.wear(tidyStreet(m.engine, m.look));
  }
  /** miniatura. m: montagem salva, que pode ser de outro carro, e ai o desenho dele ainda vai chegar */
  thumb(look, c, m) {
    const engine = m ? m.engine : this.app.base().id, body = CAR_OF[engine][0]; if (body !== this.ride.id) { this.shop.body(body).then((src) => this.stamp(tidyStreet(engine, look), c, engine, src, tipOf(m.setup))).catch(() => {}); return; }
    this.stamp(m ? tidyStreet(engine, look) : look, c, engine, this.ride.src, m ? tipOf(m.setup) : this.tipOf());
  }
  stamp(look, c, engine, src, tip) { const r = new Ride(this.shop, engine); r.src = src; r.wear(look, tip); const t = document.createElement('canvas'), g = t.getContext('2d'), k = Math.min(1, (c.width - 6) / (r.kit.car.len + 26)); const tw = Math.ceil(c.width / k), th = Math.ceil(c.height / k); t.width = tw * FINE; t.height = th * FINE; g.scale(FINE, FINE); g.imageSmoothingEnabled = false; r.draw(g, { x: tw / 2, y: th - 18, turn: 0, angle: 0.3, omega: 0 }); const o = c.getContext('2d'); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.clearRect(0, 0, c.width, c.height); o.drawImage(t, 0, 0, c.width, c.height); }

  size() {
    const r = this.root.getBoundingClientRect(), d = devicePixelRatio || 1, W = Math.round(r.width * d), H = Math.round(r.height * d); if (!W || !H) return; let k = Math.max(1, Math.round(H / 530)); if (H / k > 610 || H / k < 490) k = H / 530; if (W / k < 400) k = W / 400;
    this.k = k; this.BW = Math.ceil(W / k); this.BH = Math.ceil(H / k); this.cv.width = W; this.cv.height = H; const S = this.S = k >= 1.5 ? FINE : 1; this.inner.width = this.BW * S; this.inner.height = this.BH * S; this.g.setTransform(S, 0, 0, S, 0, 0); this.g.imageSmoothingEnabled = false;   // a cena toda em pixel dobrado; so a roda usa os menores
    this.app.cluster.resize();
  }
  say(title, note = '', s = 3) { this.says = [{ title, note, s, all: s }]; }

  /* ---------------- comandos ---------------- */
  tune() { if (this.traffic.police.chase && !this.garage.open) { this.say('Despiste a polícia antes', '', 1.8); return; } if (this.ready || this.garage.open) this.garage.show(); }
  steer(d) { const to = clamp(this.me.lane + d, 0, 3); if (to !== this.me.lane) { this.me.lane = to; } }
  next(d) { const i = PLACES.findIndex((p) => p.id === this.place), n = PLACES.length; this.travel(PLACES[(i + d + n) % n].id); }
  /** teclas que sao daqui; devolve true quando usou */
  key(k) {
    if (k === 'v') { this.toggle(); return true; } if (!this.open) return false; if (this.garage.open && this.garage.key(k)) return true;
    const act = { arrowup: () => this.steer(-1), arrowdown: () => this.steer(1), g: () => this.tune(), escape: () => this.quit(), l: () => this.next(1), d: () => {}, t: () => {}, c: () => {} }[k]; if (act) { act(); return true; } if (/^([1-9nqe]|arrowleft|arrowright)$/.test(k)) this.setAuto(false); return false;   // mexeu na marcha: o cambio passa a ser manual
  }
  press(name, how = {}) {
    if (!this.open) { if (name === 'up' && !how.stick && !how.again) { this.toggle(true); return true; } return false; } if (this.garage.open) return this.garage.press(name);
    const act = { up: () => { if (!how.again) this.steer(-1); }, down: () => { if (!how.again) this.steer(1); }, rs: () => this.tune(), left: () => this.next(-1), right: () => this.next(1), b: () => this.quit(), ls: () => this.setAuto(!this.auto) }[name]; if (act) { act(); return true; } if (name === 'lb' || name === 'rb' || name === 'y') this.setAuto(false); return false;
  }
  side(d) { if (this.open && this.garage.open) this.garage.side(d); }

  /** cambio automatico: pelo pe, pelo giro e pela marcha de baixo */
  gearbox(t, now) {
    if (!this.auto || !t.running || t.shifting || now < this.shiftAt) return; const p = this.app.profile(), e = p.engine, n = p.drivetrain.gearRatios.length, g = this.app.gear(), foot = t.throttle, span = e.limiterRpm - e.idleRpm, go = (to, ms) => { this.app.setGear(to); this.shiftAt = now + ms; };
    if (g < 0) { if (foot > 0.04) go(0, 300); return; } const up = foot > 0.82 ? Math.min(this.plan.up[g], e.limiterRpm * 0.985) : e.idleRpm + span * (0.30 + 0.52 * foot);
    if (t.burn > 0) return;   // pneu cantando: o giro nao diz a velocidade
    if (g < n - 1 && t.rpm > up && t.clutch > 0.9) { go(foot > 0.82 ? this.plan.next[g] : g + 1, 520); return; }
    if (g > 0) { const low = e.idleRpm + span * 0.14, kick = foot > 0.86 && t.speed < speedAt(p, g - 1, e.limiterRpm) * 0.80; if (t.rpm < low || kick) go(g - 1, kick ? 420 : 300); }
  }

  /* ---------------- um quadro ---------------- */
  frame(now, dt, t) {
    if (!this.open) return; if (!this.wait.hidden) this.waitLogo.frame(dt); if (!this.ready || !this.scene || !this.ride) return; const A = this.app, me = this.me; this.gearbox(t, now); const S = A.cluster.skin; if (S !== this.skin) { this.skin = S; this.left.classList.toggle('plate', !!S.screen && !S.over); A.cluster.resize(); } this.cog.textContent = t.gear < 0 ? 'N' : t.gear + 1;
    const v0 = this.v; this.v += (t.speed / 3.6 - this.v) * (1 - Math.exp(-dt * 16)); if (this.v < 0.03) this.v = 0; const a = dt ? (this.v - v0) / dt : 0; this.acc = (this.acc || 0) + (a - (this.acc || 0)) * Math.min(1, dt * 7); me.v = this.v; me.x += this.v * dt; this.x = me.x * M; const R = this.ride.sets[0].r / M; this.angle += this.v / R * dt; this.push = (this.push || 0) + (t.burn > 0 ? t.wheel : this.v) / R * dt;
    const dy = me.lane - me.y, move = clamp(dy * 3.2, -1, 1) * 2.5 * Math.min(1, this.v / 7) * dt; me.y += Math.abs(move) > Math.abs(dy) ? dy : move; this.turn = (this.turn || 0) + (clamp(dy * 1.7, -1, 1) * Math.min(1, this.v / 7) - (this.turn || 0)) * Math.min(1, dt * 8); if (Math.abs(this.turn) < 0.02) this.turn = 0;
    this.traffic.step(dt, now / 1000); for (const e of this.traffic.events) this.event(e); this.radio.tick(this.traffic.police.sirens(), !!this.traffic.police.chase, dt);
    const inside = this.scene.inTunnel(this.x + START); if (inside !== this.inside) { this.inside = inside; A.audio.setTunnel(inside); }
    this.garage.frame(); this.sparks(dt, t); this.shake *= Math.exp(-dt * 7); this.zoom += ((this.garage.open ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 7)); for (const s of this.says) s.s -= dt; this.says = this.says.filter((s) => s.s > 0);
    if (!this.ride.warm()) { const r = this.traffic.list.find((q) => q.ride && !q.ready); if (r && !r.ride.warm()) r.ready = true; }   // um quadro de giro por vez, sem travar
    this.draw(t, now);
  }
  event(e) {
    const A = this.app, k = e.force; if (e.kind === 'pit') { this.turn = Math.random() < 0.5 ? -1 : 1; for (let i = 0; i < 14; i++) this.bits.push({ kind: 'branca', x: this.x - this.me.len * M * 0.32 + Math.random() * 10, y: -2, lane: this.me.y, vx: this.v * M * 0.4, vy: -14 - Math.random() * 16, r: 3, grow: 24, s: 0.8, all: 0.9 }); }
    if (e.kind === 'preso' || e.kind === 'sirene') A.rumble(0.7, 0.8, 320); if (e.kind === 'preso') A.audio.bump(0.1);
    if (e.kind === 'bateu' || e.kind === 'lado' || e.kind === 'pit') { if (e.keep < 1) A.audio.bump(e.keep); A.audio.thud(0.4 + k * 0.7); A.rumble(0.5 + k * 0.5, 0.7, 130 + k * 200); this.shake = 3 + k * 7; for (let i = 0; i < 16 + k * 20; i++) this.bits.push({ kind: 'faisca', x: this.x + (Math.sign(e.r.x - this.me.x) || 1) * this.me.len * M / 2, y: -10 - Math.random() * 14, lane: this.me.y, vx: (Math.random() - 0.4) * 260, vy: -60 - Math.random() * 130, s: 0.3 + Math.random() * 0.4, all: 0.7 }); }
  }

  /** fogo do escape, fumaca, poeira e faisca */
  sparks(dt, t) {
    /* primeiro anda o que ja existe: o que nasce agora nasce no escape, e nao um quadro adiante dele */
    for (const b of this.bits) { b.s -= dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.kind === 'faisca') b.vy += 520 * dt; if (b.grow) b.r += b.grow * dt; } this.bits = this.bits.filter((b) => b.s > 0);
    const tip = this.tipNow, me = this.me, push = (b) => { if (this.bits.length < 260) this.bits.push(b); }; if (tip) {
      if ((t.pops || 0) > this.pops) for (let i = 0; i < 9; i++) push({ kind: 'fogo', x: this.x + tip.x, y: tip.y, lane: me.y, vx: this.v * M + (tip.up ? 0 : -130 - Math.random() * 150), vy: tip.up ? -120 - Math.random() * 120 : (Math.random() - 0.5) * 34, r: 2.5 + Math.random() * 4.5, s: 0.10 + Math.random() * 0.12, all: 0.2 });
      const diesel = this.app.profile().engine.fuel === 'diesel', puff = diesel ? t.throttle * (t.load > 0.2 || t.throttle > 0.5 ? 26 : 6) : t.running && this.v < 3 ? 2.5 : 0; if (Math.random() < puff * dt) push({ kind: diesel ? 'preta' : 'branca', x: this.x + tip.x, y: tip.y, lane: me.y, vx: this.v * M * 0.55, vy: tip.up ? -46 : -9, r: 2, grow: diesel ? 15 : 8, s: diesel ? 0.9 : 0.7, all: 0.9 });
    } this.pops = t.pops || 0;
    /* pneu cantando: fumaca nas rodas que empurram */
    if (t.burn > 0.05) { const axle = this.app.profile().drivetrain.drive, at = axle === 'dianteira' ? [0.30] : axle === 'integral' ? [-0.32, 0.30] : [-0.32]; for (const q of at) if (Math.random() < (20 + 50 * t.burn) * dt) push({ kind: 'branca', x: this.x + me.len * M * q - 6 + Math.random() * 8, y: -2, lane: me.y, vx: this.v * M * 0.45 - 60 * t.burn, vy: -16 - Math.random() * 14, r: 3, grow: 26, s: 0.9, all: 0.9 }); }
    if (t.slipping && t.throttle > 0.6 && this.v < 14 && t.gear >= 0 && Math.random() < 40 * dt) push({ kind: 'branca', x: this.x - me.len * M * 0.32, y: -2, lane: me.y, vx: this.v * M * 0.4 - 30, vy: -14, r: 3, grow: 22, s: 0.9, all: 0.9 });
  }
  drawBit(g, b) {
    const X = this.sx(b.x), Y = this.ly(b.lane) + b.y, u = b.s / b.all, r = b.r || 1; if (b.kind === 'faisca') { g.fillStyle = u > 0.5 ? '#fff2b0' : '#ff9a2e'; g.fillRect(Math.round(X), Math.round(Math.min(Y, this.ly(b.lane))), 2, 1); return; }
    const C = { fogo: u > 0.62 ? '#fff6c8' : u > 0.34 ? '#ffb52e' : '#ff5a1a', preta: '#1a171c', branca: '#dcdbe0' }[b.kind], fade = b.kind === 'fogo' ? 1.2 : u * (b.kind === 'preta' ? 0.9 : 0.55); g.fillStyle = C; for (let j = -r | 0; j <= r; j++) for (let i = -r | 0; i <= r; i++) { const x = Math.round(X + i), y = Math.round(Y + j); if (i * i + j * j <= r * r && fade * (1.15 - Math.hypot(i, j) / (r + 1) * 0.6) > BAY[(y & 3) * 4 + (x & 3)]) g.fillRect(x, y, 1, 1); }
  }

  sx(wx) { return this.seat + (wx - this.x); }
  ly(y) { return this.roadY + LANE * (y + 0.56); }
  draw(t, now) {
    const g = this.g, { BW, BH, scene: S, me } = this, near = NEAR; this.seat = Math.round(BW * SEAT); const X = this.x - this.seat + START;
    S.draw(g, BW, BH, X, near); this.roadY = S.roadY; const night = S.night || !!this.inside, rough = this.v > 2 ? Math.sin(now * 0.043) * Math.sin(now * 0.0171) * Math.min(1, this.v / 30) : t.running ? Math.sin(now * 0.07) * 0.34 : 0;
    /* de la para ca. Na mesma faixa o jogador vai antes, para o fogo dele nao cair por cima de quem vem colado */
    const deep = (c) => (c.me ? c.y - 0.5 : c.y), cars = [{ me: true, y: me.y }, ...this.traffic.list.filter((r) => r.ride && Math.abs(r.x - me.x) * M < BW + 260)].sort((a, b) => deep(a) - deep(b));
    const mine = { x: this.seat, y: this.ly(me.y), turn: this.turn, pitch: clamp(this.acc * 0.34, -3.2, 3), bounce: Math.round(rough), angle: this.angle, omega: this.v / (this.ride.sets[0].r / M), push: t.burn > 0 ? { angle: this.push, omega: t.wheel / (this.ride.sets[0].r / M), axle: this.app.profile().drivetrain.drive } : null, brake: t.brake, night, shade: S.shade, laid: true };
    const pose = (c) => (c.me ? mine : { x: this.sx(c.x * M), y: this.ly(c.y), turn: c.turn, pitch: clamp(c.a * 0.3, -3, 3), bounce: Math.round(Math.sin(now * 0.039 + c.s) * Math.sin(now * 0.015 + c.s) * Math.min(1, c.sim.v / 30)), angle: c.angle, omega: c.sim.v / (c.ride.sets[0].r / M), brake: c.a < -1.5 ? 1 : 0, night, flash: c.flash > 0 && (c.flash * 8 | 0) % 2 === 0, blink: (c.going || Math.abs(c.lane - c.y) > 0.25) && (now / 190 | 0) % 2 === 0, siren: c.cop && (c.cop.on || c.cop.done === 'escolta') ? 1 + ((now / 85 + c.s) | 0) % 6 : 0, shade: S.shade, laid: true });
    const seen = cars.map((c) => [c, pose(c)]).filter(([, s]) => s.x > -460 && s.x < BW + 260);   // folga atras: o facho entra na tela antes do carro
    for (const [c, s] of seen) (c.me ? this.ride : c.ride).ground(g, s);
    for (const [c, s] of seen) {
      if (c.me) { this.ride.draw(g, s); const q = this.ride.pipeAt; this.tipNow = { x: q.x - s.x, y: q.y - s.y, up: this.ride.kit.pipe.up }; for (const b of this.bits) if (b.kind !== 'faisca') this.drawBit(g, b); continue; }   // fogo e fumaca na profundidade do carro: quem esta mais perto cobre
      const { x, y } = s; if (x < -260) continue; c.ride.draw(g, s);
      const call = this.traffic.call; if (call && call.r === c) { const t = 'RACHA?', w = width(t), Y = y - c.ride.kit.car.high - 26; label(g, t, x - w / 2, Y, '#ffe08a'); g.fillStyle = '#120c1a'; g.fillRect(Math.round(x - 15), Y + 8, 30, 5); g.fillStyle = '#7dff8a'; g.fillRect(Math.round(x - 14), Y + 9, Math.round(28 * call.sync), 3); }   // enche enquanto os dois andam juntos
      if (this.traffic.race && this.traffic.race.r === c) { const w = width(c.name); label(g, c.name, x - w / 2, y - c.ride.kit.car.high - 22, '#ffe08a'); }
    }
    for (const b of this.bits) if (b.kind === 'faisca') this.drawBit(g, b);
    if (this.inside && !S.night) { g.fillStyle = 'rgb(10 8 20 / .30)'; g.fillRect(0, this.roadY - VERGE, BW, ROAD + PAVE + VERGE * 2); }
    S.front(g, BW, BH, X, near); if (!this.garage.open) { this.warnings(g, now); this.radar(g, now); this.board(g); this.heat(g, now); } this.talk(g);
    this.present();
  }

  /** quem vem chegando de fora da tela: um triangulo pequeno piscando na faixa dele.
      Vermelho e mais rapido quando a faixa e a do jogador e falta pouco */
  warnings(g, now) {
    const used = new Set(); for (const a of this.traffic.alerts(this.seat / M, (this.BW - this.seat) / M)) {
      const lane = Math.round(a.r.y), key = lane + (a.ahead ? 'f' : 't'); if (used.has(key)) continue; used.add(key); const hot = a.level === 2, x = a.ahead ? this.BW - 20 : 20, y = Math.round(this.roadY + LANE * (lane + 0.5)) - 7;
      if (a.r.warned === undefined || (hot && now > a.r.warned)) { a.r.warned = now + 420; if (hot) { this.app.audio.blip(980, 60, 0.05); this.app.rumble(0.1, 0.3, 60); } } if ((now / (hot ? 110 : 300) | 0) % 2) continue;
      for (let i = -1; i < 15; i++) { const w = i < 0 ? 0 : i / 13 * 7.5; g.fillStyle = '#120c1a'; g.fillRect(Math.round(x - w - 2), y + i, Math.round(w * 2 + 4), 1); } for (let i = 1; i < 13; i++) { const w = i / 13 * 7; g.fillStyle = hot ? '#ff3b2e' : '#ffc21a'; g.fillRect(Math.round(x - w), y + i, Math.round(w * 2), 1); } g.fillStyle = hot ? '#fff6e8' : '#120c1a'; g.fillRect(x - 1, y + 4, 2, 5); g.fillRect(x - 1, y + 10, 2, 1);
    }
  }
  /** viatura fora da tela: um giroflex pequeno na faixa dela, com a distancia. Apagado na patrulha, piscando na caca */
  radar(g, now) {
    const used = new Set(); for (const a of this.traffic.police.radar(this.seat / M, (this.BW - this.seat) / M)) {
      const lane = clamp(Math.round(a.r.y), 0, 3), key = lane + (a.ahead ? 'f' : 't'); if (used.has(key)) continue; used.add(key); const x = a.ahead ? this.BW - 22 : 22, y = Math.round(this.roadY + LANE * (lane + 0.5)) - 9, p = (now / 130 | 0) % 2, d = `${Math.round(a.dist / 10) * 10} M`;
      g.fillStyle = '#120c1a'; g.fillRect(x - 10, y + 1, 20, 11); g.fillRect(x - 8, y - 1, 16, 2); g.fillStyle = a.hot && p ? '#ff5a4a' : a.hot ? '#8f1a20' : '#a04038'; g.fillRect(x - 7, y + 1, 7, 7); g.fillRect(x - 5, y, 5, 1); g.fillStyle = a.hot && !p ? '#6aa8ff' : a.hot ? '#1a3a9a' : '#4060a8'; g.fillRect(x, y + 1, 7, 7); g.fillRect(x, y, 5, 1); g.fillStyle = '#c9ced6'; g.fillRect(x - 8, y + 9, 16, 2); g.fillStyle = '#fff6e8'; if (a.hot) g.fillRect(p ? x - 5 : x + 2, y + 2, 2, 2);
      if (a.hot && p) { g.fillStyle = '#ff5a4a'; g.fillRect(x - 13, y + 3, 2, 1); } if (a.hot && !p) { g.fillStyle = '#6aa8ff'; g.fillRect(x + 11, y + 3, 2, 1); } label(g, d, clamp(x - width(d) / 2, 2, this.BW - width(d) - 2), y + 15, '#dfe3ee');
    }
  }
  /** perseguicao: quanto falta para despistar e para ser preso */
  heat(g, now) {
    const C = this.traffic.police.chase; if (!C) return; const { BW } = this, y = this.traffic.race && this.traffic.race.state === 'valendo' ? 100 : 48, p = (now / 220 | 0) % 2, t = 'PERSEGUIÇÃO'; label(g, t, BW / 2 - width(t, 2) / 2, y, p ? '#ff6a5a' : '#7ab0ff', 2);
    const W = 92, row = (x, v, c, n) => { g.fillStyle = '#120c1a'; g.fillRect(x - 2, y + 16, W + 4, 8); g.fillStyle = '#3a3c4a'; g.fillRect(x, y + 18, W, 4); g.fillStyle = c; g.fillRect(x, y + 18, Math.round(W * v), 4); label(g, n, x + W / 2 - width(n) / 2, y + 28, c); }; row(Math.round(BW / 2 - W - 6), C.lose, '#7dff8a', 'FUGA'); row(Math.round(BW / 2 + 6), C.bust, '#ff6a4a', 'PRISÃO');
  }
  /** placar do racha */
  board(g) {
    const q = this.traffic.race, { BW } = this; if (!q) { const s = this.traffic.score; if (s.won + s.lost) { const t = `RACHAS ${s.won} A ${s.lost}`; label(g, t, BW / 2 - width(t) / 2, 46, '#dfe3ee'); } return; }
    if (q.state === 'conta') { const n = String(Math.ceil(q.t)), k = 9; label(g, n, BW / 2 - width(n, k) / 2, 92, '#ffe08a', k); return; } if (q.state !== 'valendo') return; if (q.time < 0.9) label(g, 'JÁ!', BW / 2 - width('JÁ!', 9) / 2, 92, '#7dff8a', 9);
    const w = Math.min(420, BW * 0.5), x = BW / 2 - w / 2, y = 52; g.fillStyle = '#120c1a'; g.fillRect(x - 2, y - 2, w + 4, 7); g.fillStyle = '#5a5f72'; g.fillRect(x, y, w, 3); for (const [v, c, n, dy] of [[q.his, '#ff6a4a', q.r.name, 9], [q.mine, '#7dff8a', 'VOCÊ', -11]]) { const X = Math.round(x + w * clamp(v, 0, 1)); g.fillStyle = '#120c1a'; g.fillRect(X - 3, y - 4, 7, 11); g.fillStyle = c; g.fillRect(X - 2, y - 3, 5, 9); label(g, n, X - width(n) / 2, y + dy, c); }
    const d = q.gap, s = `${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(0)} M`; label(g, s, BW / 2 - width(s, 2) / 2, y + 22, d >= 0 ? '#7dff8a' : '#ff6a4a', 2);
  }
  talk(g) { const s = this.says[0]; if (!s || this.garage.open) return; const k = 4, w = width(s.title, k), x = this.BW / 2 - w / 2, y = this.BH * 0.24; if (s.s < 0.25 && (s.s * 24 | 0) % 2) return; label(g, s.title, x, y, '#fff3d6', k); if (s.note) label(g, s.note, this.BW / 2 - width(s.note, 2) / 2, y + 32, '#ffd08a', 2); }

  /** do quadro pequeno para a tela, com a camera da garagem e o tranco */
  present() {
    const o = this.out, { BW, BH } = this, W = this.cv.width, H = this.cv.height, z = this.zoom, near = 1 + z * (W > H ? (this.ride.kit.car.high > 100 ? 0.12 : 0.75) : 0.25), w = BW / near, h = BH / near, cx = BW / 2 + (this.seat + 8 - BW / 2) * z, cy = BH / 2 + (this.ly(this.me.y) - 34 + h * 0.20 - BH / 2) * z, j = this.shake > 0.3 ? this.shake : 0, x = clamp(cx - w / 2, 0, BW - w) + (Math.random() - 0.5) * j, y = clamp(cy - h / 2, 0, BH - h * (z > 0.02 ? 0.62 : 1)) + (Math.random() - 0.5) * j;
    if (Number.isInteger(this.k) && near < 1.01) { o.imageSmoothingEnabled = false; o.drawImage(this.inner, Math.round(x * -this.k), Math.round(y * -this.k), BW * this.k, BH * this.k); return; }
    /* escala quebrada: primeiro dobra em pixels inteiros, depois ajusta com suavizacao. Os pixels ficam do mesmo tamanho, sem borrar */
    const m = this.mid = this.mid || document.createElement('canvas'), S = this.S, K = Math.ceil(this.k * near / S) * S; if (m.width !== Math.ceil(w * K) || m.height !== Math.ceil(h * K)) { m.width = Math.ceil(w * K); m.height = Math.ceil(h * K); } const q = m.getContext('2d', { alpha: false }); q.imageSmoothingEnabled = false; q.drawImage(this.inner, x * S, y * S, w * S, h * S, 0, 0, m.width, m.height); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(m, 0, 0, W, H);
  }
}
