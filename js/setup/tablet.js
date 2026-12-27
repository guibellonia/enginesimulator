/*
 * tablet.js - o painel da oficina: motor em 3D, bancada de pecas e resultado.
 * Nao conhece audio: avisa main.js quando uma peca ou a aparencia muda.
 *
 * Cada peca tem dois lados: o que ela e (muda o som) e como ela aparece
 * (marca, acabamento, cor). Algumas so tem o segundo.
 */
import { PARTS, traits, optionsOf, chosen, dyno, peaks, presetsFor, boosted } from './parts.js';
import { AREAS, areaOf, BRANDS, FINISH, SWATCHES, FACTORY, wearing, signOf, tidyLook } from './looks.js';
import { Cutaway } from './cutaway.js';
import { Engine3D } from './engine3d.js';

const $ = (s) => document.querySelector(s);
const nf = (v) => Math.round(v).toLocaleString('pt-BR');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class Tablet {
  constructor({ onParts, onLook, onCompare, onSave, onDelete, onToggle }) {
    this.on = { onParts, onLook, onCompare, onSave, onDelete, onToggle };
    this.sel = 'abafador'; this.side = 'peca'; this.look = {}; this.open = false; this.metric = 1; this.comparing = false;
    const pick = (id) => this.select(id, true);
    try { this.cut = new Engine3D($('#engine3d'), $('#part-labels'), pick); }
    catch (err) { this.flat(err, pick); }
    $('#tab-handle').addEventListener('click', () => this.toggle());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) this.toggle(false); });
    const press = (id, on) => { const b = $(id); b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); on(v, b); }); };
    press('#view-cut', (v, b) => { this.cut.cut?.(!v); b.textContent = v ? 'Abrir o motor' : 'Fechar o motor'; });
    press('#view-names', (v) => { this.cut.names = v; this.cut.fresh = true; });
    press('#view-wide', (v, b) => { $('#tablet').classList.toggle('wide', v); b.textContent = v ? 'Reduzir' : 'Ampliar'; });
    $('#view-all').addEventListener('click', () => this.cut.home?.());
    document.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => { this.side = b.dataset.side; this.render(); if (this.side === 'visual') this.cut.focus?.(this.sel); }));
    $('#btn-compare').addEventListener('click', () => { this.comparing = !this.comparing; this.on.onCompare(this.comparing); this.syncButtons(); });
    $('#btn-reset').addEventListener('click', () => { this.look = {}; this.on.onLook({}); this.on.onParts({}); });
    $('#btn-delete').addEventListener('click', () => this.on.onDelete());
    $('#save-form').addEventListener('submit', (e) => { e.preventDefault(); const n = $('#save-name').value.trim(); if (n) this.on.onSave(n.slice(0, 40)); });
    document.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => { this.metric = Number(b.dataset.metric); this.result(); }));
    const plot = $('#dyno'); plot.addEventListener('pointermove', (e) => this.probe(e)); plot.addEventListener('pointerleave', () => this.probe(null));
  }

  /** sem WebGL2 o corte em 2D faz as vezes */
  flat(err, pick = (id) => this.select(id)) { console.warn('[oficina] sem 3D:', err.message); $('#tablet').classList.remove('wait'); $('#tablet').classList.add('flat'); this.cut = new Cutaway($('#cutaway'), pick); this.dirty = true; }

  toggle(want = !this.open) {
    if (want !== this.open && this.on.onToggle) this.on.onToggle(want);
    this.open = want;
    $('#tablet').classList.toggle('open', want);
    $('#tab-handle').setAttribute('aria-expanded', want);
    $('#tab-body').inert = !want;
  }

  set(base, setup, profile, saved, look = {}) {
    this.base = base; this.setup = setup; this.profile = profile; this.saved = saved; this.look = look; this.comparing = false;
    this.dirty = true;   // o motor so e montado quando o tablet abre
    this.curve0 = dyno(base); this.curve = dyno(profile);
    this.render();
  }

  /** near: veio de um clique no 3D, entao a camera ja esta olhando para ela */
  select(id, near = false) {
    this.sel = id; this.side = !PARTS.some((p) => p.id === id) ? 'visual' : !this.areaFor(id) ? 'peca' : this.side; this.render();
    if (this.side === 'visual' || $('#tablet').classList.contains('wide')) this.cut.focus?.(id); else if (!near) this.cut.focus?.(null);
  }

  /** areas de aparencia que existem nesta montagem */
  areaFor(id) {
    const a = areaOf(id), t = traits(this.base); if (!a || !this.cut.restyle) return null;
    if (a.need === 'turbo' && !this.profile.turbo.enabled) return null; if (a.need === 'boost' && !boosted(t, this.setup)) return null;
    if (t.rotary && ['tampa', 'comando', 'polias'].includes(id)) return null; if (id === 'polias' && t.diesel) return a; if (id === 'comando' && (t.diesel || (FACTORY[this.base.id] || {}).mec === 'ohv')) return null;
    const pick = (k) => chosen(PARTS.find((p) => p.id === k), this.base, this.setup).id, loose = pick('ponteira') === 'zoomies';
    if (id === 'abafador' && (loose || pick('abafador') === 'direto')) return null; if (id === 'catalisador' && (loose || (t.noCat ? pick('catalisador') !== 'rua' : pick('catalisador') === 'sem'))) return null; if (id === 'coletor' && loose) return null;
    return a.off && a.off(t) ? null : a;
  }
  /** troca a aparencia de uma area; live = arrastando o seletor, ainda nao guarda */
  dress(id, patch, live = false) {
    const next = { ...this.look, [id]: { ...(this.look[id] || {}), ...patch } }; this.look = tidyLook(next); this.cut.restyle?.(this.look); if (!live) { this.on.onLook(this.look); this.render(); }
  }

  render() {
    const t = traits(this.base), list = $('#parts'), brand = (id) => { const b = (this.look[id] || {}).b; return b && this.areaFor(id) ? BRANDS[b].name : ''; };
    list.innerHTML = '';
    const tile = (id, name, sub, changed) => { const b = el('button', 'part'); b.type = 'button'; b.setAttribute('aria-pressed', id === this.sel); b.classList.toggle('changed', changed); b.append(el('b', '', name), el('span', '', sub)); b.addEventListener('click', () => this.select(id)); list.appendChild(b); };
    for (const part of PARTS) { const o = chosen(part, this.base, this.setup), m = brand(part.id); tile(part.id, t.rotary && part.rotary ? part.rotary : part.name, m ? `${o.name}, ${m}` : o.name, o.id !== 'original' || !!m); }
    const only = AREAS.filter((a) => !PARTS.some((p) => p.id === a.id) && this.areaFor(a.id));
    if (only.length) { list.appendChild(el('h3', 'group', 'Só aparência')); for (const a of only) { const w = wearing(a, this.base.id, this.look), u = this.look[a.id]; tile(a.id, a.name, brand(a.id) || (u && w.m ? FINISH[w.m].name : 'De fábrica'), !!u); } }

    const part = PARTS.find((p) => p.id === this.sel), area = this.areaFor(this.sel), box = $('#choices'); if (!part && !area) { this.sel = 'abafador'; return this.render(); }
    if (!area) this.side = 'peca'; else if (!part) this.side = 'visual';
    $('#choice-title').textContent = part ? (t.rotary && part.rotary ? part.rotary : part.name) : area.name; $('#sides').hidden = !part || !area; document.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.side === this.side));
    box.innerHTML = ''; box.classList.toggle('look', this.side === 'visual');
    if (this.side === 'visual') this.wardrobe(box, area);
    else {
      const now = chosen(part, this.base, this.setup); let group = '';
      for (const o of optionsOf(part, this.base, this.setup)) {
        if (o.group && o.group !== group) box.appendChild(el('h3', 'group', o.group)); group = o.group || '';
        const b = el('button', 'option'); b.type = 'button'; b.setAttribute('aria-pressed', o.id === now.id); b.disabled = !!o.off;
        b.append(el('b', '', o.name), el('span', '', o.off || o.note));
        b.addEventListener('click', () => this.on.onParts({ ...this.setup, [part.id]: o.id }));
        box.appendChild(b);
      }
    }
    const row = $('#presets'), same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
    row.innerHTML = '';
    for (const p of [{ name: 'De fábrica', note: 'Tudo original.', setup: {} }, ...presetsFor(this.base)]) {
      const b = el('button', '', p.name); b.type = 'button'; b.title = p.note; b.setAttribute('aria-pressed', same(p.setup, this.setup));
      b.addEventListener('click', () => this.on.onParts(p.setup)); row.appendChild(b);
    }
    this.result(); this.syncButtons();
  }

  /** marca, acabamento, cor e letras de uma area */
  wardrobe(box, area) {
    const id = area.id, w = wearing(area, this.base.id, this.look), u = this.look[id] || {}, now = w.m && FINISH[w.m];
    const group = (name) => { const g = el('div', 'dress'); g.append(el('h3', '', name)); const d = el('div', 'row'); g.append(d); box.append(g); return d; };
    const chip = (to, label, on, act, cls = 'chip') => { const b = el('button', cls, label); b.type = 'button'; b.setAttribute('aria-pressed', on); b.addEventListener('click', act); to.append(b); return b; };
    if (area.brands) {
      const d = group('Marca'); chip(d, area.text ? 'Original do carro' : 'Sem marca', !u.b, () => this.dress(id, { b: null }));
      for (const k of area.brands) { const m = BRANDS[k], b = chip(d, m.name, u.b === k, () => this.dress(id, { b: k })); b.style.setProperty('--bg', m.bg || '#2a2f34'); b.style.setProperty('--fg', m.c); b.style.fontFamily = m.f; b.classList.add('brand'); if (m.f.startsWith('Impact')) b.style.fontWeight = 400; if (m.i) b.style.fontStyle = 'italic'; }
      const others = u.b ? AREAS.filter((a) => a.id !== id && (a.brands || []).includes(u.b) && this.areaFor(a.id)) : [];
      if (others.length) { const b = el('button', 'kit', `Usar ${BRANDS[u.b].name} também em ${others.length} ${others.length > 1 ? 'outras peças' : 'outra peça'}`); b.type = 'button'; b.title = others.map((a) => a.name).join(', '); b.addEventListener('click', () => { const next = { ...this.look }; for (const a of others) next[a.id] = { ...(next[a.id] || {}), b: u.b }; this.look = tidyLook(next); this.cut.restyle(this.look); this.on.onLook(this.look); this.render(); }); d.parentElement.append(b); }
    }
    const fin = group('Acabamento'); chip(fin, u.b && area.fit && area.fit[u.b] ? 'O da marca' : 'De fábrica', !u.m, () => this.dress(id, { m: null, c: null }));
    for (const k of area.fin) { const b = chip(fin, FINISH[k].name, u.m === k, () => this.dress(id, { m: k, c: FINISH[k].any ? u.c : null })); b.classList.add('finish'); b.dataset.fin = k; b.style.setProperty('--c', u.m === k && u.c ? u.c : FINISH[k].c); }
    const paint = (name, key, cur) => {
      const d = group(name), pick = el('input'); for (const c of SWATCHES) { const b = chip(d, '', (u[key] || '').toLowerCase() === c, () => this.dress(id, { [key]: c }), 'swatch'); b.style.setProperty('--c', c); b.setAttribute('aria-label', `Cor ${c}`); }
      pick.type = 'color'; pick.value = /^#[0-9a-f]{6}$/i.test(cur || '') ? cur : '#808080'; pick.setAttribute('aria-label', `${name}: escolher outra`); pick.title = 'Outra cor'; pick.addEventListener('input', () => this.dress(id, { [key]: pick.value }, true)); pick.addEventListener('change', () => this.dress(id, { [key]: pick.value })); d.append(pick);
    };
    if (now && now.any) paint('Cor', 'c', w.c); const sg = signOf(area, this.base.id, this.look); if (sg) paint('Cor das letras', 'l', sg.color);
    if (!area.fin.length) box.append(el('p', 'none', 'Esta peça não tem o que vestir.'));
    if (this.look[id]) { const b = el('button', 'kit', 'Voltar esta peça ao de fábrica'); b.type = 'button'; b.addEventListener('click', () => { const n = { ...this.look }; delete n[id]; this.look = n; this.cut.restyle(n); this.on.onLook(n); this.render(); }); box.append(b); }
  }

  syncButtons() {
    const n = Object.keys(this.setup).length, a = peaks(this.curve0), b = peaks(this.curve), d = Math.round(b.cv) - Math.round(a.cv);
    $('#tab-sum').textContent = n ? `${n} ${n > 1 ? 'peças trocadas' : 'peça trocada'}, ${nf(b.cv)} cv${d ? ` (${d > 0 ? '+' : '−'}${Math.abs(d)})` : ''}` : `original, ${nf(a.cv)} cv`;
    const c = $('#btn-compare'); c.disabled = !n; c.setAttribute('aria-pressed', this.comparing); c.textContent = this.comparing ? 'Voltar para o seu' : 'Ouvir o original';
    $('#btn-reset').disabled = !n && !Object.keys(this.look).length; $('#btn-delete').hidden = !this.saved;
    $('#save-name').value = this.saved ? this.saved.name : ''; 
  }

  /* ---- resultado: numeros e curva, original contra a montagem ---- */
  result() {
    const a = peaks(this.curve0), b = peaks(this.curve), same = !Object.keys(this.setup).length;
    const row = (id, v0, v1, unit) => {
      const d = Math.round(v1) - Math.round(v0);
      $(id).innerHTML = ''; $(id).append(el('b', '', nf(v1)), el('span', '', unit)); if (d) $(id).append(el('i', d > 0 ? 'up' : 'down', `${d > 0 ? '+' : '−'}${nf(Math.abs(d))}`));
    };
    row('#r-cv', a.cv, b.cv, 'cv'); row('#r-nm', a.nm, b.nm, 'Nm'); row('#r-rpm', this.base.engine.limiterRpm, this.profile.engine.limiterRpm, 'rpm de corte');
    document.querySelectorAll('[data-metric]').forEach((x) => x.setAttribute('aria-pressed', Number(x.dataset.metric) === this.metric));

    const m = this.metric, W = 380, H = 128, L = 38, R = 8, T = 10, B = 20, xm = Math.max(this.curve.at(-1)[0], this.curve0.at(-1)[0]);
    const top = Math.max(...this.curve.map((p) => p[m]), ...this.curve0.map((p) => p[m])), st = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((s) => top / s <= 4) || 5000, ym = Math.ceil(top / st) * st;
    const X = (r) => L + (W - L - R) * r / xm, Y = (v) => H - B - (H - T - B) * v / ym;
    this.scale = { X, Y, xm, W, H, L, R, T, B };
    const path = (c) => c.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[m]).toFixed(1)}`).join('');
    let g = ''; for (let v = 0; v <= ym; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${nf(v)}</text>`;
    const xs = xm > 3500 ? 2000 : 500; for (let r = 0; r <= xm; r += xs) g += `<text x="${X(r)}" y="${H - 5}" text-anchor="middle">${nf(r)}</text>`;
    $('#dyno').innerHTML = `<g class="grid">${g}</g>${same ? '' : `<path class="c0" d="${path(this.curve0)}"/>`}<path class="c1" d="${path(this.curve)}"/><g id="probe"></g>`;
    $('#legend').hidden = same;
    $('#dyno').setAttribute('aria-label', `Curva de ${m === 1 ? 'potência' : 'torque'}. Pico de ${m === 1 ? `${nf(b.cv)} cv a ${nf(b.cvRpm)}` : `${nf(b.nm)} Nm a ${nf(b.nmRpm)}`} rpm.`);
    $('#probe-text').textContent = '';
  }

  probe(e) {
    const s = this.scale, g = $('#probe'); if (!g) return; if (!e) { g.innerHTML = ''; $('#probe-text').textContent = ''; return; }
    const r = $('#dyno').getBoundingClientRect(), rpm = ((e.clientX - r.left) / r.width * s.W - s.L) / (s.W - s.L - s.R) * s.xm;
    const near = (c) => c.reduce((a, b) => (Math.abs(b[0] - rpm) < Math.abs(a[0] - rpm) ? b : a)), p = near(this.curve), q = near(this.curve0), m = this.metric, u = m === 1 ? 'cv' : 'Nm', same = !Object.keys(this.setup).length;
    g.innerHTML = `<line x1="${s.X(p[0])}" x2="${s.X(p[0])}" y1="${s.T}" y2="${s.H - s.B}"/><circle cx="${s.X(p[0])}" cy="${s.Y(p[m])}" r="4"/>`;
    $('#probe-text').textContent = `${nf(p[0])} rpm: ${nf(p[m])} ${u}${same || Math.abs(q[0] - p[0]) > 150 ? '' : ` (original ${nf(q[m])})`}`;
  }

  frame(t, dt) {
    if (this.open) { try { const wait = this.cut.ready === false; $('#tablet').classList.toggle('wait', wait); if (wait) return; } catch (err) { this.flat(err); this.render(); } }
    if (this.open && this.dirty) { this.cut.set(this.base, this.setup, this.profile, this.look); this.dirty = false; }
    if (!this.open) { if (this.live) { $('#tab-live').textContent = ''; this.live = false; } return; }
    this.cut.draw(t, dt, this.sel);
    this.live = true;   // o tablet cobre os mostradores: o essencial vem para a barra
    $('#tab-live').textContent = `${nf(t.rpm)} rpm   ${t.gear < 0 ? 'N' : `${t.gear + 1}ª`}   ${nf(t.speed)} km/h${t.turbo ? `   ${t.boost.toFixed(2).replace('.', ',')} bar` : ''}`;
  }
}
