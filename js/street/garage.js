/*
 * garage.js - a garagem da rua. Cada categoria e uma lista de linhas; cada
 * linha e uma fileira de cartoes, de cores ou uma regua. Mouse, teclado e
 * controle mexem na mesma coisa: cima e baixo escolhem a linha, os lados mudam
 * o valor, e o carro la em cima troca na hora.
 */
import { WINGS, FLARES, LIPS, SKIRTS, DIFFS, HOODS, RIMS, VINYLS, TINTED, STRIPES, GLASSES, SWATCHES, RIM_COLORS, NEONS, LIVERIES, BODIES, STOCK, factory, TARPS, RACKS } from './data.js';
import { wingIcon } from './wing.js';
import { hoodIcon } from './hood.js';
import { FINISHES, hex, paintTable } from './paint.js';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAMES = { '#f2f4f8': 'branco', '#c9ced6': 'prata', '#7d848e': 'cinza', '#3a3f47': 'grafite', '#15161a': 'preto', '#5d1620': 'vinho', '#c8171d': 'vermelho', '#e8590c': 'laranja', '#f0720e': 'laranja vivo', '#f4c20d': 'amarelo', '#b6e01c': 'limão', '#3f9e2f': 'verde', '#17604f': 'verde escuro', '#1f9ed1': 'azul claro', '#1b46a8': 'azul', '#1b1f5e': 'azul noite', '#5a2a86': 'roxo', '#a03fd0': 'violeta', '#ef3f93': 'rosa', '#f4a7c3': 'rosa claro', '#8a5a2b': 'marrom', '#c9a86a': 'champanhe', '#c9ccd3': 'prata', '#f4f4f6': 'branca', '#8d929b': 'cinza', '#3a3c44': 'grafite', '#17181c': 'preta', '#c9a24a': 'dourada', '#b06a35': 'bronze', '#1b56c9': 'azul', '#e0559b': 'rosa', '#2fd0ff': 'ciano', '#3a5bff': 'azul', '#a03fff': 'roxo', '#ff3fae': 'rosa', '#ff2b3b': 'vermelho', '#ff8a1f': 'laranja', '#ffe14a': 'amarelo', '#4dff6a': 'verde', '#f4f6ff': 'branco', '#c8202c': 'vermelha' };

export class Garage {
  /** app: { host, shop, look(), set(look), tips(), tip(), setTip(id), body(), engine(), thumb(look, canvas), limits() } */
  constructor(app) {
    this.app = app; this.open = false; this.cat = 0; this.row = 0; this.queue = [];
    const root = this.root = el('section', 'st-garage'); root.setAttribute('aria-label', 'Garagem da rua'); root.inert = true;
    const head = el('div', 'sg-head'); this.tabs = el('div', 'sg-tabs'); this.tabs.setAttribute('role', 'tablist'); const act = el('div', 'sg-acts'); act.append(this.button('Sortear', () => this.random(), 'Y'), this.button('De fábrica', () => this.reset(), 'X'), this.button('Pronto', () => this.show(false), 'B')); head.append(this.tabs, act);
    this.body = el('div', 'sg-body'); root.append(head, this.body); app.host.append(root);
    this.cats.forEach((c, i) => { const b = el('button', '', c.name); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => this.go(i)); this.tabs.append(b); });
  }
  button(t, f, key) { const b = el('button', 'st-btn'); b.type = 'button'; b.append(el('span', '', t), el('kbd', 'pad-only', key)); b.addEventListener('click', f); return b; }

  get cats() {
    if (this._cats) return this._cats; const A = this.app, P = () => A.shop.parts, L = () => A.look(), set = (k, v) => A.set({ ...L(), [k]: v });
    const art = (list, scale = 1) => (i, c) => { const im = P()[list][i], g = c.getContext('2d'); this.stamp(g, c, im, scale); }, none = (name = 'Sem') => ({ id: null, name });
    const list = (key, label, names, draw, first = [none()]) => ({ key, label, kind: 'cards', get: () => L()[key], set: (v) => set(key, v), items: () => [...first, ...names.map((n, i) => ({ id: i, name: n, draw: draw && ((c) => draw(i, c)) }))] });
    const colors = (key, label, sw, more) => ({ key, label, kind: 'colors', get: () => L()[key], set: (v) => set(key, v), items: () => sw.map((c) => ({ id: c, name: NAMES[c] || c, color: c })), ...more });
    const range = (key, label, min, max, step, fmt, more) => ({ key, label, kind: 'range', min, max, step, fmt, get: () => L()[key], set: (v) => set(key, v), ...more });
    const chips = (key, label, list, more) => ({ key, label, kind: 'chips', get: () => L()[key], set: (v) => set(key, v), items: () => list, ...more }), cm = (v) => `${v > 0 ? '+' : ''}${(v / 48 * 100).toFixed(0)} cm`, truck = () => BODIES[A.body()].truck;
    this._cats = [
      { name: 'Montagens', rows: [
        { key: 'do', label: 'Guardar', kind: 'chips', press: true, get: () => null, set: (v) => this.act(v), items: () => [{ id: 'salvar', name: this.chosen() ? 'Salvar como nova' : 'Salvar esta montagem' }, ...(this.chosen() ? [{ id: 'trocar', name: 'Atualizar com a de agora' }, { id: 'nome', name: 'Renomear' }, { id: 'apagar', name: this.sure ? 'Apagar mesmo?' : 'Apagar' }] : [])] },
        { key: 'mine', label: 'Minhas montagens', kind: 'cards', wide: true, press: true, when: () => A.saves().length > 0, get: () => (this.chosen() || {}).id, set: (id) => { this.mine = id; this.livery = null; this.sure = false; this.told = ''; A.restore(id); }, items: () => A.saves().map((m) => ({ id: m.id, name: m.name, slow: true, draw: (c) => A.thumb(m.look, c, m) })) },
        { key: '*', label: 'Montagens prontas', kind: 'cards', wide: true, get: () => this.livery, set: (v) => { const l = LIVERIES.find((x) => x.id === v), f = factory(A.engine()); this.livery = v; const look = l.look ? { ...STOCK, glass: f.glass, rack: L().rack, ...l.look } : f; if (truck()) Object.assign(look, { wing: 'original', hood: null, lip: null, skirt: null, diff: null, flare: null }); A.set(look); }, items: () => LIVERIES.map((l) => ({ id: l.id, name: l.name, note: l.note, draw: (c) => A.thumb(l.look ? { ...STOCK, ...l.look } : factory(A.engine()), c), slow: true })) }] },
      { name: 'Pintura', rows: [chips('finish', 'Acabamento', FINISHES), colors('paint', 'Cor', SWATCHES, { any: true }), colors('second', 'Segunda cor', SWATCHES, { any: true, when: () => (FINISHES.find((f) => f.id === L().finish) || {}).two }), chips('glass', 'Vidros', GLASSES), chips('bed', 'Caçamba', TARPS, { when: () => !!BODIES[A.body()].bed }), colors('neon', 'Neon', NEONS, { off: 'Apagado' })] },
      { name: 'Vinil', rows: [list('vinyl', 'Vinil', VINYLS, art('vinis')), colors('vinylColor', 'Cor do vinil', SWATCHES, { any: true, when: () => L().vinyl !== null && L().vinyl < TINTED }), range('vinylY', 'Altura do vinil', -14, 14, 1, (v) => (v ? `${v > 0 ? '+' : ''}${v}` : 'centro'), { when: () => L().vinyl !== null }), range('vinylSize', 'Tamanho do vinil', 0.6, 1.3, 0.05, (v) => `${Math.round(v * 100)}%`, { when: () => L().vinyl !== null }), chips('stripe', 'Faixas', [none('Sem'), ...STRIPES], { when: () => !truck() }), colors('stripeColor', 'Cor das faixas', SWATCHES, { any: true, when: () => L().stripe !== null && !truck() })] },
      { name: 'Rodas', rows: [list('rim', 'Roda', RIMS, art('rodas', 0.9), [none('Original')]), colors('rimColor', 'Cor da roda', RIM_COLORS, { any: true, when: () => L().rim !== null }), colors('caliper', 'Pinça de freio', RIM_COLORS, { when: () => L().rim !== null }), range('size', 'Tamanho do conjunto', 0.86, 1.18, 0.02, (v) => `${Math.round(v * 100)}%`), range('tire', 'Aro dentro do pneu', 0.58, 0.90, 0.02, (v) => `${Math.round(13 + (v - 0.5) * 25)} pol.`, { when: () => L().rim !== null })] },
      { name: 'Aerofólio', rows: [list('wing', 'Aerofólio', WINGS, (i, c) => this.solid(wingIcon, i, c), [{ id: 'original', name: 'Original' }, { id: 'sem', name: 'Sem' }])] },
      { name: 'Aero', rows: [list('lip', 'Lip dianteiro', LIPS, art('aero', 1)), list('skirt', 'Saia lateral', SKIRTS, (i, c) => this.stamp(c.getContext('2d'), c, P().aero[6 + i], 1)), list('diff', 'Traseira e difusor', DIFFS, (i, c) => this.stamp(c.getContext('2d'), c, P().aero[14 + i], 1)), { ...list('rack', 'Em cima do teto', RACKS, art('teto', 1)), when: () => !!BODIES[A.body()].rack }] },
      { name: 'Widebody', rows: [list('flare', 'Para-lamas alargados', FLARES, art('arcos', 0.8)), range('track', 'Rodas para fora', 0, 6, 1, cm)] },
      { name: 'Capô', rows: [{ key: 'hood', label: 'Capô', kind: 'cards', when: () => !truck(), get: () => L().hood, set: (v) => set('hood', v), items: () => [none('Original'), ...HOODS.map((h) => ({ ...h, draw: (c) => this.solid(hoodIcon, h.id, c) }))] }] },
      { name: 'Escape', rows: [{ key: 'tip', label: 'Ponteira (muda o som também)', kind: 'cards', get: () => A.tip(), set: (v) => A.setTip(v), items: () => A.tips().map((t) => ({ ...t, draw: t.art === null ? null : (c) => this.stamp(c.getContext('2d'), c, P().escapes[t.art], 1) })) }] },
      { name: 'Suspensão', rows: [range('ride', 'Altura', -8, 18, 1, cm), range('rake', 'Traseira mais alta que a frente', -6, 8, 1, cm), range('camber', 'Cambagem', 0, 8, 1, (v) => `${v ? '-' : ''}${(v * 1.5).toFixed(1).replace('.', ',')}°`)] }
    ];
    for (const c of this._cats) for (const r of c.rows) if (r.off) { const i = r.items; r.items = () => [{ id: null, name: r.off }, ...i()]; }
    return this._cats;
  }
  /** a montagem salva que esta no carro agora */
  chosen() { const m = this.app.saves().find((b) => b.id === this.mine); return m && m.engine === this.app.engine() ? m : null; }
  act(v) {
    const A = this.app, m = this.chosen(); if (v !== 'apagar') this.sure = false; this.told = '';
    if (v === 'salvar') { this.mine = A.save().id; this.told = `salva como ${this.chosen().name}`; this.naming = this.clicked; } else if (v === 'trocar') { A.update(m.id); this.told = `${m.name} atualizada`; } else if (v === 'nome') this.naming = true;
    else if (!this.sure) { this.sure = true; clearTimeout(this.calm); this.calm = setTimeout(() => { if (this.sure) { this.sure = false; if (this.open && this.cat === 0) this.render(); } }, 3500); } else { this.sure = false; A.remove(m.id); this.mine = null; this.told = `${m.name} apagada`; }
  }
  /** campo de nome no lugar dos botoes. O teclado fica com ele ate confirmar */
  nameBox(v) {
    const m = this.chosen(); if (!m) return; const i = el('input', 'sg-text'); i.type = 'text'; i.maxLength = 26; i.value = m.name; i.setAttribute('aria-label', 'Nome da montagem'); let done = false;
    const end = (ok) => { if (done) return; done = true; const n = i.value.trim(); if (ok && n && n !== m.name) { this.app.rename(m.id, n); this.told = `salva como ${n}`; } if (this.open) this.render(); };
    for (const t of ['keydown', 'keyup', 'keypress']) i.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') end(true); if (t === 'keydown' && e.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(true)); v.box.append(i); i.focus(); i.select();
  }
  rows() { return this.cats[this.cat].rows.filter((r) => !r.when || r.when()); }

  /** desenha uma peca centrada no cartao, na cor do carro */
  stamp(g, c, im, k) {
    const w = im.w, h = im.h, s = Math.min((c.width - 8) / w, (c.height - 8) / h, 3) * k, t = document.createElement('canvas'); t.width = w; t.height = h; const d = new Uint8ClampedArray(im.d), tab = paintTable({ ...this.app.look(), finish: 'solida' }, [20, 16, 26]);
    if (w < 390 && !(w === 64 && h === 64)) for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i + 1] - Math.max(d[i], d[i + 2]) > 14) { const v = Math.min(255, d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 | 0) * 3; d[i] = tab[v]; d[i + 1] = tab[v + 1]; d[i + 2] = tab[v + 2]; }
    t.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); g.imageSmoothingEnabled = s < 1; g.clearRect(0, 0, c.width, c.height); g.drawImage(t, Math.round((c.width - w * s) / 2), Math.round((c.height - h * s) / 2), w * s, h * s);
  }

  /** aerofolio e capo do cartao saem do mesmo modelo que vai no carro */
  solid(icon, i, c) { const k = icon(i, this.app.look(), { tint: [1, 1, 1], ink: [20, 16, 26] }), t = document.createElement('canvas'), g = c.getContext('2d'), s = Math.min((c.width - 8) / k.W, (c.height - 6) / k.H, 2); t.width = k.W; t.height = k.H; t.getContext('2d').putImageData(new ImageData(k.front, k.W, k.H), 0, 0); g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, c.width, c.height); g.drawImage(t, Math.round((c.width - k.W * s) / 2), Math.round((c.height - k.H * s) / 2), k.W * s, k.H * s); }

  show(want = !this.open) { if (want === this.open) return; this.open = want; this.root.classList.toggle('open', want); this.root.inert = !want; if (want) { this.livery = null; this.row = 0; this.sure = false; this.told = ''; this.render(); } this.app.opened(want); }
  go(i) { const n = this.cats.length; this.cat = ((i % n) + n) % n; this.row = 0; this.render(); }

  render() {
    [...this.tabs.children].forEach((b, i) => { b.setAttribute('aria-selected', i === this.cat); if (i === this.cat) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    this.queue = []; this.body.replaceChildren(); this.view = this.rows().map((r, n) => this.build(r, n)); this.body.append(...this.view.map((v) => v.box)); if (!this.view.length) this.body.append(el('p', 'sg-none', 'Esta peça não existe para caminhão.')); this.body.scrollTop = 0; this.mark(true); if (this.naming) { this.naming = false; const v = this.view.find((q) => q.r.key === 'do'); if (v) this.nameBox(v); }
  }
  build(r, n) {
    const box = el('div', `sg-row ${r.kind}`), name = el('div', 'sg-name'), val = el('output'); name.append(el('span', '', r.label), val); box.append(name); const v = { r, box, val, opts: [] };
    box.addEventListener('pointerdown', () => { this.row = n; this.mark(); });
    if (r.kind === 'range') { const i = v.input = el('input'); i.type = 'range'; Object.assign(i, { min: r.min, max: r.max, step: r.step }); i.value = r.get(); i.setAttribute('aria-label', r.label); i.addEventListener('input', () => { this.row = n; r.set(Number(i.value)); this.livery = null; this.mark(); }); box.append(i); return v; }
    const line = el('div', 'sg-line'); line.setAttribute('role', 'listbox'); line.setAttribute('aria-label', r.label); v.items = r.items();
    for (const it of v.items) {
      const b = el('button', r.kind === 'colors' ? 'sg-color' : r.kind === 'chips' ? 'sg-chip' : 'sg-card' + (r.wide ? ' wide' : '')); b.type = 'button'; b.setAttribute('role', 'option'); if (it.note) b.title = it.note;
      if (r.kind === 'colors') { b.setAttribute('aria-label', it.name); b.title = it.name; if (it.color) b.style.setProperty('--c', it.color); else b.classList.add('off'); }
      else { if (r.kind === 'cards') { const c = el('canvas'); c.width = r.wide ? 264 : 108; c.height = r.wide ? 108 : 60; b.append(c); if (it.draw) this.queue.push([c, it.draw, it.slow]); } b.append(el('span', '', it.name)); }
      b.addEventListener('click', () => { this.row = n; this.clicked = true; this.choose(v, it.id); this.clicked = false; }); v.opts.push(b); line.append(b);
    }
    if (r.any) { const own = el('label', 'sg-color any'); own.title = 'Outra cor'; const i = el('input'); i.type = 'color'; i.value = r.get() || '#ffffff'; i.setAttribute('aria-label', `${r.label}: outra`); i.addEventListener('input', () => { this.row = n; r.set(i.value); this.livery = null; this.mark(); }); own.append(i); line.append(own); v.own = own; }
    box.append(line); return v;
  }
  choose(v, id) { if (v.r.press) { const key = v.r.key; v.r.set(id); this.render(); const k = this.view.findIndex((q) => q.r.key === key), w = this.view[k]; if (w) { this.row = k; w.cur = Math.max(0, w.items.findIndex((x) => x.id === id)); this.mark(true); } return; } v.r.set(id); if (v.r.key !== '*') this.livery = null; const now = this.rows().length; if (now !== this.view.length || v.r.key === 'tip') { const s = this.row; this.render(); this.row = Math.min(s, this.view.length - 1); } this.mark(true); }

  /** mostra o que esta escolhido em cada linha */
  mark(scroll) {
    this.view.forEach((v, n) => {
      const on = v.r.get(); v.box.classList.toggle('at', n === this.row); if (v.input) { v.input.value = on; v.val.textContent = v.r.fmt(on); return; }
      const i = v.items.findIndex((x) => x.id === on); v.opts.forEach((b, k) => b.setAttribute('aria-selected', k === i)); if (v.r.press) { if (v.cur === undefined) v.cur = Math.max(0, i); v.opts.forEach((b, k) => b.classList.toggle('cur', n === this.row && k === v.cur)); v.val.textContent = v.r.key === 'do' ? this.told || '' : ''; if (scroll && v.opts[v.cur]) { const b = v.opts[v.cur], l = b.parentElement; l.scrollLeft = b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2; } return; } v.val.textContent = i < 0 ? (v.r.key === '*' ? '' : 'própria') : v.r.kind === 'cards' && v.items[i].note && v.r.wide ? v.items[i].note : v.items[i].name; if (v.own) v.own.classList.toggle('on', i < 0); if (scroll && i >= 0) { const b = v.opts[i], l = b.parentElement; l.scrollLeft = b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2; }
    });
    if (scroll && this.view[this.row]) this.view[this.row].box.scrollIntoView({ block: 'nearest' });
  }

  /* ---- teclado e controle ---- */
  step(d) { this.row = clamp(this.row + d, 0, this.view.length - 1); this.mark(true); }
  side(d) {
    const v = this.view[this.row]; if (!v) return; if (v.input) { const r = v.r; r.set(Number(clamp(r.get() + d * r.step, r.min, r.max).toFixed(3))); this.livery = null; this.mark(); return; }
    if (v.r.press) { v.cur = clamp((v.cur || 0) + d, 0, v.items.length - 1); this.mark(true); return; }   // aqui andar so aponta; quem confirma e A ou Enter
    const i = v.items.findIndex((x) => x.id === v.r.get()), n = v.items.length; this.choose(v, v.items[i < 0 ? 0 : clamp(i + d, 0, n - 1)].id);
  }
  press(k) { const act = { lb: () => this.go(this.cat - 1), rb: () => this.go(this.cat + 1), up: () => this.step(-1), down: () => this.step(1), a: () => (this.view[this.row] && this.view[this.row].r.press ? this.choose(this.view[this.row], this.view[this.row].items[this.view[this.row].cur || 0].id) : this.row < this.view.length - 1 ? this.step(1) : this.go(this.cat + 1)), b: () => this.show(false), rs: () => this.show(false), x: () => this.reset(), y: () => this.random() }[k]; if (act) act(); return !!act || k === 'left' || k === 'right'; }
  key(k) { const act = { q: () => this.press('lb'), e: () => this.press('rb'), arrowup: () => this.step(-1), arrowdown: () => this.step(1), arrowleft: () => this.side(-1), arrowright: () => this.side(1), enter: () => this.press('a'), escape: () => this.show(false), g: () => this.show(false) }[k]; if (act) act(); return !!act; }

  /** so a categoria aberta volta ao que saiu de fabrica */
  reset() { const f = factory(this.app.engine()), look = { ...this.app.look() }; for (const r of this.cats[this.cat].rows) { if (r.press) continue; if (r.key === '*') Object.assign(look, f); else if (r.key === 'tip') this.app.setTip('original'); else look[r.key] = f[r.key]; } this.livery = null; this.app.set(look); this.render(); }
  random() { const look = this.app.look(); for (const r of this.cats[this.cat].rows) { if (r.press) continue; if (r.kind === 'range') { if (r.key !== 'vinylY' && r.key !== 'vinylSize') look[r.key] = Number((r.min + Math.round(Math.random() * (r.max - r.min) / r.step) * r.step).toFixed(3)); } else { const l = r.items(), it = l[Math.random() * l.length | 0]; if (r.key === '*' || r.key === 'tip') { r.set(it.id); this.mark(true); if (r.key === '*') return; } else look[r.key] = it.id; } } this.app.set({ ...look }); this.render(); }

  /** miniaturas: uma parte por quadro, para nao travar o jogo */
  frame() { if (!this.open) return; for (let n = 0; n < 6 && this.queue.length; n++) { const [c, draw, slow] = this.queue.shift(); draw(c); if (slow) break; } }
}
