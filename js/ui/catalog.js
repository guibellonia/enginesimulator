/*
 * catalog.js - a escolha do motor.
 *
 * Tudo o que aparece sai do perfil: arquitetura, potencia, corte e o ritmo
 * de ignicao, que e a assinatura visual de cada motor. Sao duas voltas do
 * virabrequim: um risco por queima, para cima numa bancada e para baixo na
 * outra. O V8 americano aparece torto e o V12 aparece como um pente.
 */
import { buildProfile, dyno, peaks } from '../setup/parts.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const nf = (v) => Math.round(v).toLocaleString('pt-BR');
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const MINE = 'Meus motores', ALL = 'Todas', LOOSE = 'Genérico';
const LAYOUTS = ['3 cilindros', '4 cilindros', '5 cilindros', '6 em linha', 'Boxer 6', 'V6', 'V8', 'V10', 'V12', 'Rotativo'];
const AIR = ['Aspirado', 'Turbo', 'Compressor'];

const vee = (p) => p.cylinders.some((c) => c.bank === 1);
export function layoutOf(p) {
  if (p.layout) return p.layout;
  const n = p.cylinders.length;
  if (p.engine.cycleDeg === 360) return 'Rotativo';
  return vee(p) ? `V${n}` : n === 6 ? '6 em linha' : `${n} cilindros`;
}
export const airOf = (p) => (p.turbo.enabled ? 'Turbo' : p.whine.enabled && p.whine.kind === 'blower' ? 'Compressor' : 'Aspirado');

/** queimas em duas voltas do virabrequim: [angulo, cilindro, bancada] */
function firing(p) {
  const one = p.cylinders.map((c, i) => [c.fireAngle, i + 1, c.bank || 0]);
  const all = p.engine.cycleDeg === 360 ? [...one, ...one.map(([a, n, b]) => [a + 360, n, b])] : one;
  return all.sort((a, b) => a[0] - b[0]);
}
function rhythm(p, W, H, numbers) {
  const mid = vee(p) ? H / 2 : H - (numbers ? 14 : 3), up = mid - (numbers ? 15 : 3), pad = numbers ? 8 : 2, X = (a) => (pad + a / 720 * (W - 2 * pad)).toFixed(1);
  let g = `<path class="base" d="M0 ${mid}H${W}"/>`;
  for (const [a, n, b] of firing(p)) {
    const y = b ? mid + up : mid - up;
    g += `<path d="M${X(a)} ${mid}V${y}"/>`;
    if (numbers) g += `<text x="${X(a)}" y="${b ? y + 12 : y - 4}" text-anchor="middle">${n}</text>`;
  }
  return `<svg class="rhythm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}</svg>`;
}
function curve(p) {
  const d = dyno(p), W = 268, H = 72, xm = d[d.length - 1][0], ym = Math.max(...d.map((q) => q[1]));
  const line = d.map((q, i) => `${i ? 'L' : 'M'}${(q[0] / xm * W).toFixed(1)} ${(H - 2 - q[1] / ym * (H - 8)).toFixed(1)}`).join('');
  return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="base" d="M0 ${H - 1}H${W}"/><path d="${line}"/></svg>`;
}

const ICON = {
  play: '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6 3.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L7.2 3.1A.8.8 0 0 0 6 3.8Z"/></svg>',
  stop: '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M5 5h10v10H5z"/></svg>'
};

export class Catalog {
  constructor({ engines, onPick, onHear, onArt }) {
    this.engines = engines; this.on = { onPick, onHear, onArt };
    /* so desenha os carros que chegam a aparecer, um por quadro, para a lista abrir na hora */
    this.todo = []; this.seen = new IntersectionObserver((list) => { for (const e of list) { if (!e.isIntersecting) continue; this.seen.unobserve(e.target); this.todo.push(e.target); } this.paint(); }, { root: $('#cat-list'), rootMargin: '120px' });
    this.box = $('#catalog'); this.list = $('#cat-list'); this.search = $('#cat-search'); this.detail = $('#cat-detail');
    this.reset(); this.mine = []; this.current = null; this.hearing = null;
    this.search.addEventListener('input', () => {
      this.render();
      // o que foi digitado manda mais que um filtro esquecido
      if (!this.shown.length && (this.brand !== ALL || this.group || this.layout || this.air)) { this.reset(); this.render(); }
    });
    this.box.addEventListener('beforetoggle', (e) => {
      if (e.newState === 'open') { this.search.value = ''; this.reset(); this.render(); } else this.hear(null);
    });
    this.box.addEventListener('toggle', (e) => {
      if (e.newState !== 'open') return;
      const row = this.row(this.current); if (row) row.scrollIntoView({ block: 'center' });
    });
    this.box.addEventListener('keydown', (e) => this.key(e));
  }

  /** marca na lateral; colecao, arquitetura e alimentacao sao filtros por cima */
  reset() { this.brand = ALL; this.group = this.layout = this.air = null; }

  get open() { return this.box.matches(':popover-open'); }
  show() { if (!this.open) this.box.showPopover(); }
  hide() { if (this.open) this.box.hidePopover(); }

  /** current: id do motor em uso ('my:...' quando for um salvo) */
  set(current, mine) { this.current = current; this.mine = mine; this.cache = null; if (this.open) this.render(); }

  items() {
    if (this.cache) return this.cache;
    const make = (id, brand, p, name, spec) => {
      const k = peaks(dyno(p));
      return { id, brand, group: p.group, p, name, spec, layout: layoutOf(p), air: airOf(p), k, find: plain([name, spec, p.role, p.label, p.description, brand, p.brand, p.group, layoutOf(p), airOf(p), p.engine.fuel].join(' ')) };
    };
    const own = this.mine.map((m) => {
      const base = this.engines.find((p) => p.id === m.base) || this.engines[0];
      return make('my:' + m.id, MINE, buildProfile(base, m.setup), m.name, `${base.car}, ${base.spec}`);
    });
    // marcas em ordem alfabetica, e o que nao tem marca no fim
    const last = (i) => (i.brand === LOOSE ? 1 : 0), made = this.engines.map((p) => make(p.id, p.brand || LOOSE, p, p.car, p.spec));
    this.cache = [...own, ...made.sort((a, b) => last(a) - last(b) || a.brand.localeCompare(b.brand, 'pt-BR'))];
    return this.cache;
  }

  render() {
    const words = plain(this.search.value).split(/\s+/).filter(Boolean), all = this.items();
    const fits = (i, skip) => (skip === 'brand' || this.brand === ALL || i.brand === this.brand) && (skip === 'group' || !this.group || i.group === this.group) && (skip === 'layout' || !this.layout || i.layout === this.layout)
      && (skip === 'air' || !this.air || i.air === this.air) && words.every((w) => i.find.includes(w));
    const chips = (box, names, key, first) => {
      box.innerHTML = '';
      for (const n of names) {
        const count = all.filter((i) => fits(i, key) && (n === first || i[key] === n)).length, on = (this[key] ?? first) === n;
        const b = el('button', '', n); b.type = 'button'; b.setAttribute('aria-pressed', on); b.disabled = !count && !on;
        if (key === 'brand') b.append(el('i', '', String(count)));
        b.addEventListener('click', () => { this[key] = key === 'brand' ? n : on ? null : n; this.render(); });
        box.appendChild(b);
      }
    };
    chips($('#cat-groups'), [ALL, ...new Set(all.map((i) => i.brand))], 'brand', ALL);
    chips($('#cat-sets'), [...new Set(this.engines.map((p) => p.group))], 'group');
    chips($('#cat-layouts'), LAYOUTS, 'layout');
    chips($('#cat-air'), AIR, 'air');

    const show = all.filter((i) => fits(i)); this.shown = show;
    this.seen.disconnect(); this.todo = []; this.list.innerHTML = ''; let last = null;
    for (const i of show) {
      if (i.brand !== last) { this.list.appendChild(el('h3', '', i.brand)); last = i.brand; }
      const row = el('div', 'cat-row'); row.dataset.id = i.id; row.classList.toggle('on', i.id === this.current);
      const pick = el('button', 'cat-pick'); pick.type = 'button'; pick.append(this.art(i, 124, 46)); this.seen.observe(pick.firstChild);
      if (i.id === this.current) pick.setAttribute('aria-current', 'true');
      const name = el('span', 'cat-name'); name.append(el('b', '', i.name), el('span', '', i.spec)); pick.append(name, el('span', 'cat-set', i.group), el('span', 'cat-cv', `${nf(i.k.cv)} cv`));
      pick.addEventListener('click', () => { this.hide(); this.on.onPick(i.id); });
      const hear = el('button', 'cat-hear'); hear.type = 'button'; hear.addEventListener('click', () => this.hear(i.id));
      row.append(pick, hear); row.addEventListener('pointerenter', () => this.look(i.id)); row.addEventListener('focusin', () => this.look(i.id));
      this.list.appendChild(row);
    }
    if (!show.length) {
      const none = el('p', 'cat-none', this.search.value ? `Nada com "${this.search.value}". Tente o código do motor, como 2JZ ou VQ35.` : 'Nenhum motor com esses filtros.');
      const b = el('button', '', 'Limpar filtros'); b.type = 'button'; b.addEventListener('click', () => { this.search.value = ''; this.reset(); this.render(); this.search.focus(); });
      none.append(b); this.list.appendChild(none);
    }
    this.marks();
    this.look(show.some((i) => i.id === this.current) ? this.current : show.length ? show[0].id : null);
  }

  /** tela do carro; `own` e a pintura de uma montagem salva */
  art(i, w, h) { const c = el('canvas', 'cat-car'); c.width = w * 2; c.height = h * 2; c.setAttribute('aria-hidden', 'true'); c.item = i; return c; }
  draw(c) { const i = c.item, my = i.id.startsWith('my:'), base = my ? this.engines.find((p) => p.id === this.mine.find((m) => 'my:' + m.id === i.id).base) || this.engines[0] : i.p; return this.on.onArt(base, my ? i.id : null, c).catch(() => {}); }
  async paint() {
    if (this.painting) return; this.painting = true;
    while (this.todo.length && this.open) { const c = this.todo.shift(); if (c.isConnected) await this.draw(c); await new Promise((r) => requestAnimationFrame(r)); }
    this.painting = false;
  }

  row(id) { return [...this.list.querySelectorAll('.cat-row')].find((r) => r.dataset.id === id); }

  /** ficha ao lado: acompanha o mouse, o foco e o controle */
  look(id) {
    this.active = id; const i = this.items().find((x) => x.id === id), d = this.detail;
    this.list.querySelectorAll('.cat-row').forEach((r) => r.classList.toggle('look', r.dataset.id === id));
    d.innerHTML = ''; if (!i) return;
    const p = i.p, fig = el('dl');
    for (const [k, v] of [['Potência', `${nf(i.k.cv)} cv a ${nf(i.k.cvRpm)}`], ['Torque', `${nf(i.k.nm)} Nm a ${nf(i.k.nmRpm)}`], ['Corte', `${nf(p.engine.limiterRpm)} rpm`], ['Tipo', `${i.layout}, ${p.engine.fuel === 'diesel' ? 'diesel ' : ''}${i.air.toLowerCase()}`]]) fig.append(el('dt', '', k), el('dd', '', v));
    const beat = el('figure'); beat.innerHTML = rhythm(p, 268, vee(p) ? 92 : 62, true) + '<figcaption>Ordem de ignição em duas voltas</figcaption>';
    const pow = el('figure'); pow.innerHTML = curve(p) + '<figcaption>Potência até o corte</figcaption>';
    const car = this.art(i, 124, 46); this.draw(car); d.append(car, el('h2', '', i.name)); if (p.role) d.append(el('p', 'cat-role', p.role)); d.append(el('p', '', p.description), beat, fig, pow);
  }

  marks() {
    this.list.querySelectorAll('.cat-row').forEach((r) => {
      const on = r.dataset.id === this.hearing, b = r.querySelector('.cat-hear'), i = this.items().find((x) => x.id === r.dataset.id);
      r.classList.toggle('hearing', on); b.innerHTML = on ? ICON.stop : ICON.play; b.setAttribute('aria-label', `${on ? 'Parar' : 'Ouvir'} ${i.name}`); b.title = on ? 'Parar' : 'Ouvir';
    });
  }
  /** toca ou para a amostra de um motor sem troca-lo */
  hear(id) {
    const stop = !id || id === this.hearing; if (stop && !this.hearing) return;
    this.hearing = stop ? null : id; this.marks();
    this.on.onHear(stop ? null : this.items().find((x) => x.id === id).p, () => { if (this.hearing === id) { this.hearing = null; this.marks(); } });
  }

  /** anda na lista; passa pelas pontas */
  step(n) {
    if (!this.shown.length) return;
    const at = this.shown.findIndex((i) => i.id === this.active), to = this.shown[(at + n + this.shown.length) % this.shown.length], row = this.row(to.id);
    row.querySelector('.cat-pick').focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); this.look(to.id);
  }
  cycleGroup(n) {
    const names = [...$('#cat-groups').children].filter((b) => !b.disabled).map((b) => b.firstChild.textContent);
    this.brand = names[(names.indexOf(this.brand) + n + names.length) % names.length]; this.render();
  }
  pickActive() { if (this.active) { const id = this.active; this.hide(); this.on.onPick(id); } }

  key(e) {
    const typing = e.target === this.search;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.step(typing ? 0 : 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.step(-1); }
    else if (e.key === 'Enter' && typing) { e.preventDefault(); this.pickActive(); }
    else if (!typing && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) this.search.focus();   // digitou na lista: vai para a busca
  }
}
