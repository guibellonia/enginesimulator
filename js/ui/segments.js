/*
 * segments.js - no lugar da caixa de selecao do navegador, uma fila de botoes.
 * O <select> continua la, escondido, e manda em tudo: quem le ou muda o valor
 * dele no codigo nao precisa saber que os botoes existem.
 */
export function segments(sel) {
  const box = document.createElement('div'); box.className = 'segs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', sel.dataset.name || ''); sel.hidden = true; sel.after(box);
  const own = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const keys = [...sel.options].map((o) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.dataset.short || o.textContent; b.title = o.textContent; b.addEventListener('click', () => { if (own.get.call(sel) === o.value) return; sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }); box.append(b); return [o, b]; });
  const sync = () => { const v = own.get.call(sel); for (const [o, b] of keys) { b.setAttribute('aria-pressed', o.value === v); b.hidden = o.hidden; b.disabled = o.disabled; } };
  Object.defineProperty(sel, 'value', { get: () => own.get.call(sel), set: (v) => { own.set.call(sel, v); sync(); } });
  sel.addEventListener('change', sync); new MutationObserver(sync).observe(sel, { subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled'] }); sync();
}
