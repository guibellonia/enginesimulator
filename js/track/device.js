/*
 * device.js - o aparelho: moldura, tela, botoes, skins, tabela, foto e video.
 * O que aparece na tela e problema de quem herda (dyno-view.js, timer-view.js).
 */
import { Recorder, photo, save, canRecord } from './record.js';
import { Picker } from './picker.js';

export const $el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const TAIL = 3.4;   // s de resultado parado no fim do video

export class Device {
  /** size: tela em pixels de desenho. film: ampliacao do video */
  constructor({ id, name, size, film, skins, env }) {
    Object.assign(this, { id, name, size, film, skins, env }); this.open = false; this.probe = null; this.films = new WeakMap();
    let skin = null; try { skin = localStorage.getItem(`skin-${id}`); } catch (_) { /* sem armazenamento */ } this.skin = skins.find((s) => s.id === skin) || skins[0];

    this.tab = $el('button', 'dock-tab'); this.tab.type = 'button'; this.tab.setAttribute('aria-expanded', 'false'); this.tab.setAttribute('aria-controls', id); this.tab.append($el('b', '', name), this.hint = $el('span')); document.querySelector('#dock').append(this.tab); this.tab.addEventListener('click', () => this.toggle());

    const root = this.root = $el('section', 'slate'); root.id = id; root.inert = true; root.setAttribute('aria-label', name); root.dataset.skin = this.skin.id;
    const shell = $el('div', 'shell'), glass = $el('div', 'glass'); this.canvas = $el('canvas'); this.canvas.setAttribute('role', 'img'); this.ctx = this.canvas.getContext('2d', { alpha: false }); this.sheet = $el('div', 'sheet'); this.sheet.hidden = true; this.sheet.tabIndex = 0; glass.append(this.canvas, this.sheet); glass.style.aspectRatio = `${size[0]} / ${size[1]}`; root.style.setProperty('--ar', size[0] / size[1]);
    this.bar = $el('div', 'slate-bar'); this.say = $el('p', 'sr'); this.say.setAttribute('role', 'status'); shell.append($el('i', 'cam'), glass, this.bar); root.append(shell, this.say); document.body.append(root);

    this.build(this.bar);
    const tail = $el('div', 'group'); this.bar.append(tail);
    this.pickSkin = new Picker({ label: 'Visual', items: skins, value: this.skin.id, act: (v) => this.wear(v), thumb: (v, cv) => this.mini(v, cv) }); tail.append(this.pickSkin.root);
    this.btnTable = this.button('Tabela', () => { this.sheet.hidden = !this.sheet.hidden; this.btnTable.setAttribute('aria-pressed', !this.sheet.hidden); if (!this.sheet.hidden) this.fill(this.sheet); }); this.btnTable.setAttribute('aria-pressed', 'false');
    this.btnPhoto = this.button('Salvar imagem', () => this.shoot()); this.btnFilm = this.button('Salvar vídeo', () => { const f = this.films.get(this.shown()); if (f) save(f.blob, `${this.file()}.${f.ext}`); }); this.btnFilm.hidden = !canRecord();
    this.btnWide = this.button('Ampliar', () => { const w = root.classList.toggle('wide'); this.btnWide.textContent = w ? 'Reduzir' : 'Ampliar'; }); const shut = this.button('Fechar', () => this.toggle(false)); tail.append(this.btnTable, this.btnPhoto, this.btnFilm, this.btnWide, shut);

    const move = (e) => { const r = this.canvas.getBoundingClientRect(), b = this.skin.plot, x = (e.clientX - r.left) / r.width * size[0]; this.probe = x < b.x - 8 || x > b.x + b.w + 8 ? null : Math.max(0, Math.min(1, (x - b.x) / b.w)); };
    this.canvas.addEventListener('pointermove', move); this.canvas.addEventListener('pointerleave', () => { this.probe = null; });
  }

  button(label, act, cls = '') { const b = $el('button', cls, label); b.type = 'button'; b.addEventListener('click', act); return b; }

  wear(v) { this.skin = this.skins.find((s) => s.id === v); this.root.dataset.skin = v; this.probe = null; try { localStorage.setItem(`skin-${this.id}`, v); } catch (_) { /* sem armazenamento */ } }
  /** miniatura de um visual com o que esta na tela agora */
  mini(v, cv) { const k = 168 / this.size[0], s = this.state(performance.now() / 1000), r = Math.max(1, devicePixelRatio); s.probe = null; cv.width = Math.round(168 * r); cv.height = Math.round(this.size[1] * k * r); const c = cv.getContext('2d', { alpha: false }); c.setTransform(k * r, 0, 0, k * r, 0, 0); this.skins.find((x) => x.id === v).draw(c, s); }

  toggle(want = !this.open) {
    if (want === this.open) return; this.open = want; this.root.classList.toggle('open', want); this.root.inert = !want; this.tab.setAttribute('aria-expanded', want); this.env.opened(this, want);
    if (!want) { this.probe = null; if (this.root.contains(document.activeElement)) this.tab.focus(); }
  }

  /* ---- filme: comeca com a medida e fecha pouco depois do resultado ---- */
  roll() { this.cut(); this.reel = null; if (!canRecord()) return; try { this.rec = new Recorder(this.size, this.film, this.env.sound(true)); this.tail = 0; } catch (err) { console.warn('[tablet] sem video:', err.message); this.rec = null; this.env.sound(false); } }
  cut() { if (!this.rec) return; this.rec.cancel(); this.rec = null; this.env.sound(false); }
  /** o resultado saiu: mais uns segundos dele na tela e o filme fecha */
  rest(run) { this.reel = run; this.tail = 0; }
  async wrap() { const r = this.rec, run = this.reel; this.rec = null; this.env.sound(false); const blob = await r.stop(); if (blob && blob.size) this.films.set(run, { blob, ext: r.ext }); this.sync(); }

  async shoot() { const s = this.state(performance.now() / 1000); s.probe = null; const blob = await photo(this.size, (c) => this.skin.draw(c, s)); save(blob, `${this.file()}.png`); }

  frame(now, dt) {
    if (!this.open && !this.rec) return;
    const s = this.state(now / 1000), draw = this.skin.draw;
    if (this.rec) {
      const probe = s.probe; s.probe = null; this.rec.draw((c) => draw(c, s)); s.probe = probe;
      if (this.reel) { this.tail += dt; if (this.tail > TAIL) this.wrap(); }
    }
    if (!this.open) return;
    const cv = this.canvas, w = Math.round(cv.clientWidth * devicePixelRatio), h = Math.round(cv.clientHeight * devicePixelRatio); if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    // gravando, a tela mostra o proprio quadro do video: um desenho so
    if (this.rec && s.probe === null) { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(this.rec.canvas, 0, 0, w, h); return; }
    this.ctx.setTransform(w / this.size[0], 0, 0, h / this.size[1], 0, 0); draw(this.ctx, s);
  }

  sync() { const run = this.shown(); this.btnPhoto.disabled = this.btnTable.disabled = !run; const f = run && this.films.get(run); this.btnFilm.disabled = !f; this.btnFilm.textContent = this.rec && run ? 'Fechando vídeo' : 'Salvar vídeo'; if (!run && !this.sheet.hidden) { this.sheet.hidden = true; this.btnTable.setAttribute('aria-pressed', 'false'); } if (!this.sheet.hidden) this.fill(this.sheet); }
}

/** tabela simples a partir de linhas; a primeira e o cabecalho */
export function table(box, caption, rows) {
  box.innerHTML = ''; const t = $el('table'), h = $el('thead'), b = $el('tbody'); t.append($el('caption', '', caption), h, b);
  rows.forEach((r, i) => { const tr = $el('tr'); r.forEach((v, j) => { const c = $el(i && j ? 'td' : 'th', '', v); if (!i) c.scope = 'col'; else if (!j) c.scope = 'row'; tr.append(c); }); (i ? b : h).append(tr); }); box.append(t);
}
