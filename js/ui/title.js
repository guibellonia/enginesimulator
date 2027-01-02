/*
 * title.js - a tela de titulo: a rua de verdade passando atras, o carro
 * escolhido andando nela, a marca e o menu. E tambem o primeiro clique, que o
 * navegador exige para soltar o som.
 */
import { Logo, W, H } from './logo.js';
import { Scene, LANE, M } from '../street/scene.js';
import { Ride } from '../street/ride.js';
import { FINE } from '../street/wheel.js';

const $ = (s) => document.querySelector(s), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const CALM = matchMedia('(prefers-reduced-motion: reduce)'), ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 4);
const CRUISE = 26, NEAR = 58;   // m/s do passeio, e a faixa livre embaixo da pista

export class Title {
  /** on: { shop, car() -> { engine, look, tip, name, note }, items: [{ id, name, note, stay, go }], boot } */
  constructor(on) {
    this.on = on; this.box = $('#overlay'); this.cv = $('#title-road'); this.out = this.cv.getContext('2d', { alpha: false }); this.inner = document.createElement('canvas'); this.g = this.inner.getContext('2d', { alpha: false });
    this.logo = new Logo(); $('#title-logo').append(this.logo.cv); this.msg = $('#overlay-msg'); this.note = $('#title-note'); this.x = 900; this.angle = 0; this.t = 0; this.at = 0; this.busy = false;
    this.keys = on.items.map((item, i) => { const b = el('button', 'tt-item'); b.type = 'button'; b.dataset.go = item.id; b.append(el('span', '', item.name)); b.addEventListener('click', () => this.go(i)); b.addEventListener('pointerenter', () => this.pick(i, false)); b.addEventListener('focus', () => this.pick(i, false)); $('#title-menu').append(b); return b; });
    this.wipeEl = el('div', 'wipe'); this.wipeEl.hidden = true; this.wipeEl.append(el('i'), el('i'), el('i')); document.body.append(this.wipeEl);
    window.addEventListener('resize', () => this.open && this.size()); this.pick(0); this.size(); this.prepare();
  }
  get open() { return !this.box.classList.contains('hidden'); }
  show() { document.documentElement.classList.add('on-title'); this.box.classList.remove('hidden', 'error'); this.msg.textContent = ''; this.size(); this.changed(); this.keys[this.at].focus({ preventScroll: true }); }
  hide() { this.box.classList.add('hidden'); document.documentElement.classList.remove('on-title'); }
  /** problema que so se resolve aqui: volta ao titulo com a explicacao */
  fail(text) { this.show(); this.tell(text); this.box.classList.add('error'); }
  tell(text) { this.msg.textContent = text; }

  pick(i, focus = true) { const n = this.keys.length; this.at = (i + n) % n; this.keys.forEach((b, k) => b.classList.toggle('on', k === this.at)); this.note.textContent = this.on.items[this.at].note; if (focus) this.keys[this.at].focus({ preventScroll: true }); }
  async go(i = this.at) {
    if (this.busy) return; const item = this.on.items[i]; this.pick(i); if (item.stay) { item.go(); return; }
    this.busy = true; this.box.classList.add('busy'); this.logo.speed(85); this.tell('');
    try { await this.on.boot(); await item.load?.(); await this.wipe(() => { this.hide(); item.go?.(); }); } catch (e) { console.error(e); if (!this.box.classList.contains('error')) this.fail(e.message || 'Não consegui abrir. Tente de novo.'); }
    this.busy = false; this.box.classList.remove('busy'); this.logo.speed(2);
  }
  /** as tres faixas da marca atravessam a tela; `mid` roda com tudo coberto */
  async wipe(mid) {
    if (CALM.matches) { mid(); return; } const w = this.wipeEl; w.hidden = false; const bars = [...w.children], run = (from, to, easing) => Promise.all(bars.map((b, i) => b.animate([{ transform: `translateX(${from}%) skewX(-14deg)` }, { transform: `translateX(${to}%) skewX(-14deg)` }], { duration: 260, delay: i * 45, easing, fill: 'both' }).finished));
    await run(-130, 0, 'cubic-bezier(.5,0,.8,.6)'); mid(); await new Promise((r) => setTimeout(r, 60)); await run(0, 130, 'cubic-bezier(.2,.4,.5,1)'); w.hidden = true;
  }
  key(k) { if (k === 'arrowup' || k === 'w') this.pick(this.at - 1); else if (k === 'arrowdown' || k === 's') this.pick(this.at + 1); else return false; return true; }

  /* ---------------- a rua atras ---------------- */
  async prepare() { try { await this.on.shop.open(); this.scene = await new Scene(this.on.shop, 'toquio').load(); await this.changed(); } catch (e) { console.error(e); } }
  async changed() {
    if (!this.scene || !this.open) return; const c = this.on.car(); $('#title-car').textContent = c.name; $('#title-spec').textContent = c.note;
    const r = this.ride && this.ride.engine === c.engine ? this.ride : await new Ride(this.on.shop, c.engine).load(); if (this.on.car().engine !== c.engine) return; r.wear(c.look, c.tip, this.scene.light); this.ride = r;
  }
  size() {
    const d = devicePixelRatio || 1, W0 = this.box.clientWidth, H0 = this.box.clientHeight, w = Math.round(W0 * d), h = Math.round(H0 * d); if (!w || !h) return; let k = Math.max(1, Math.round(h / 480)); if (h / k > 560 || h / k < 430) k = h / 480; if (w / k < 340) k = w / 340;
    this.k = k; this.BW = Math.ceil(w / k); this.BH = Math.ceil(h / k); this.cv.width = w; this.cv.height = h; const S = this.S = k >= 1.5 ? FINE : 1; this.inner.width = this.BW * S; this.inner.height = this.BH * S; this.g.setTransform(S, 0, 0, S, 0, 0); this.g.imageSmoothingEnabled = false; this.dark = null;
    /* a marca sempre em pixel inteiro */
    const tall = H0 > W0, room = Math.min(W0 * (tall ? 0.90 : 0.58) / W, H0 * (tall ? 0.20 : 0.36) / H), n = Math.max(1, Math.floor(room * d)) / d; this.logo.cv.style.width = `${W * n}px`;
  }
  /** reticula de jornal: fechada do lado do menu, os pontos vao diminuindo ate sumir no outro fim da tela */
  shadow() {
    const { BW, BH } = this, tall = BH > BW, c = document.createElement('canvas'); c.width = BW; c.height = BH; const g = c.getContext('2d'), im = g.createImageData(BW, BH), d = im.data, CELL = 6 * Math.SQRT2;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const v = Math.pow(1 - (tall ? y / (BH - 1) : x / (BW - 1)), tall ? 1.1 : 1.95), a = (x + y) / CELL, b = (x - y) / CELL; if (Math.hypot(a - Math.round(a), b - Math.round(b)) < Math.sqrt(v) * 0.73) { const i = (y * BW + x) * 4; d[i] = 8; d[i + 1] = 10; d[i + 2] = 24; d[i + 3] = 215; } }
    g.putImageData(im, 0, 0); return (this.dark = c);
  }
  frame(dt) {
    if (!this.open) return; this.t += dt; const L = this.logo; if (L.img) {
      const t = (this.intro = (this.intro || 0) + dt), still = CALM.matches || t > 1.6; L.at = still ? {} : { turbo: { x: (ease(t / 0.55) - 1) * 150 }, unlimited: { x: (1 - ease((t - 0.30) / 0.5)) * 420 }, speed: { x: (1 - ease((t - 0.45) / 0.5)) * 420 }, faixa: { cut: ease((t - 0.85) / 0.6) } };
      if (!this.busy) L.speed(t < 0.9 && !CALM.matches ? 40 : CALM.matches ? 0 : 2); L.frame(dt);
    }
    if (!this.scene) return; const g = this.g, { BW, BH, scene: S } = this, v = CALM.matches ? 0 : CRUISE; this.x += v * M * dt; const seat = Math.round(BW * (BW > BH ? 0.70 : 0.5));
    S.draw(g, BW, BH, this.x, NEAR); g.drawImage(this.dark || this.shadow(), 0, 0); const r = this.ride; if (r) {
      const R = r.sets[0].r / M; this.angle += v / R * dt; r.warm(); const s = { x: seat, y: S.roadY + LANE * 2.56, turn: 0, pitch: 0, bounce: Math.round(Math.sin(this.t * 43) * Math.sin(this.t * 17) * 0.8), angle: this.angle, omega: v / R, push: null, brake: 0, night: true, shade: S.shade, laid: true }; r.ground(g, s); r.draw(g, s);
    }
    S.front(g, BW, BH, this.x, NEAR); this.out.imageSmoothingEnabled = !Number.isInteger(this.k); this.out.imageSmoothingQuality = 'high'; this.out.drawImage(this.inner, 0, 0, Math.ceil(BW * this.k), Math.ceil(BH * this.k));
  }
}
