/*
 * picker.js - lista de escolha dos tablets, no lugar do <select> do navegador.
 * Um botao mostra o que esta escolhido; a lista abre por cima, com o teclado
 * funcionando como numa lista de verdade: setas, Home, End, Enter, Esc e a
 * primeira letra.
 *
 *   new Picker({ label, items: [{ id, name, note }], value, act, thumb })
 *
 * `thumb(id, canvas)` e opcional: com ele cada linha ganha uma miniatura,
 * desenhada na hora de abrir.
 */
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
let count = 0, opened = null;
document.addEventListener('pointerdown', (e) => { if (opened && !opened.root.contains(e.target)) opened.show(false); }, true);
window.addEventListener('blur', () => opened && opened.show(false));

export class Picker {
  constructor({ label, items, value, act, thumb }) {
    Object.assign(this, { act, thumb }); const id = `pick-${++count}`; this.id = id;
    this.root = el('div', 'pick-one' + (thumb ? ' with-thumbs' : '')); const name = el('span', 'pick-label', label); name.id = `${id}-l`;
    this.btn = el('button'); this.btn.type = 'button'; this.btn.id = `${id}-b`; this.btn.setAttribute('aria-haspopup', 'listbox'); this.btn.setAttribute('aria-expanded', 'false'); this.btn.setAttribute('aria-labelledby', `${id}-l ${id}-b`); this.now = el('span'); this.btn.append(this.now); this.btn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 12 8" width="11" height="8" aria-hidden="true"><path d="M1 6.5 6 1.5l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    this.list = el('ul', 'pick-list'); this.list.id = id; this.list.setAttribute('role', 'listbox'); this.list.setAttribute('aria-labelledby', name.id); this.list.tabIndex = -1; this.list.hidden = true; this.root.append(name, this.btn, this.list); this.set(items, value);
    this.btn.addEventListener('click', () => this.show(!this.open)); this.btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); this.show(true); } });
    this.list.addEventListener('keydown', (e) => this.key(e)); this.list.addEventListener('click', (e) => { const o = e.target.closest('[role=option]'); if (o) this.pick(o.dataset.id); }); this.list.addEventListener('pointermove', (e) => { const o = e.target.closest('[role=option]'); if (o) this.point([...this.list.children].indexOf(o), false); });
  }

  set(items, value) {
    this.items = items; this.value = value; this.list.innerHTML = '';
    items.forEach((it, i) => { const o = el('li'); o.id = `${this.id}-${i}`; o.dataset.id = it.id; o.setAttribute('role', 'option'); if (this.thumb) o.append(el('canvas')); const t = el('span', 'pick-text'); t.append(el('b', '', it.name)); if (it.note) t.append(el('span', '', it.note)); o.append(t); this.list.append(o); }); this.mark();
  }
  mark() { const it = this.items.find((x) => x.id === this.value) || this.items[0]; this.value = it.id; this.now.textContent = it.short || it.name; [...this.list.children].forEach((o) => o.setAttribute('aria-selected', o.dataset.id === this.value)); }

  show(want) {
    if (want === !!this.open) return; if (want && opened && opened !== this) opened.show(false); this.open = want; opened = want ? this : null; this.list.hidden = !want; this.btn.setAttribute('aria-expanded', want);
    if (!want) { if (this.list.contains(document.activeElement)) this.btn.focus({ preventScroll: true }); return; }
    // abre para cima e nao passa da borda da janela
    this.list.style.left = '0'; this.list.style.maxHeight = `${Math.max(140, this.btn.getBoundingClientRect().top - 12)}px`; const r = this.list.getBoundingClientRect(), over = r.right - (document.documentElement.clientWidth - 8); if (over > 0) this.list.style.left = `${-over}px`;
    this.point(this.items.findIndex((x) => x.id === this.value)); this.list.focus({ preventScroll: true });
    if (this.thumb) for (const o of this.list.children) this.thumb(o.dataset.id, o.querySelector('canvas'));
  }
  point(i, scroll = true) { this.at = i; [...this.list.children].forEach((o, k) => o.classList.toggle('at', k === i)); const o = this.list.children[i]; if (o) { this.list.setAttribute('aria-activedescendant', o.id); if (scroll) o.scrollIntoView({ block: 'nearest' }); } }
  pick(id) { const same = id === this.value; this.value = id; this.mark(); this.show(false); if (!same) this.act(id); }

  key(e) {
    const n = this.items.length, go = { ArrowDown: (this.at + 1) % n, ArrowUp: (this.at + n - 1) % n, Home: 0, End: n - 1 }[e.key]; e.stopPropagation();   // aqui W e S nao sao pedais
    if (go !== undefined) { e.preventDefault(); this.point(go); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pick(this.items[this.at].id); return; }
    if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); this.show(false); return; }
    if (e.key.length === 1) { const k = e.key.toLowerCase(), hit = Array.from({ length: n }, (_, j) => (this.at + 1 + j) % n).find((j) => this.items[j].name.toLowerCase().startsWith(k)); if (hit !== undefined) this.point(hit); }
  }
  get hidden() { return this.root.hidden; }
  set hidden(v) { this.root.hidden = v; }
}
