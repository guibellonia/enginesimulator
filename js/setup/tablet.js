/*
 * tablet.js - o painel da oficina: motor em corte, bancada de pecas e
 * resultado. Nao conhece audio: avisa main.js quando uma peca muda.
 */
import { PARTS, traits, optionsOf, chosen, dyno, peaks, presetsFor } from './parts.js';
import { Cutaway } from './cutaway.js';
import { Engine3D } from './engine3d.js';

const $ = (s) => document.querySelector(s);
const nf = (v) => Math.round(v).toLocaleString('pt-BR');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class Tablet {
  constructor({ onParts, onCompare, onSave, onDelete }) {
    this.on = { onParts, onCompare, onSave, onDelete };
    this.sel = 'abafador'; this.open = false; this.metric = 1; this.comparing = false;
    const pick = (id) => this.select(id);
    try { this.cut = new Engine3D($('#engine3d'), $('#part-labels'), pick); }
    catch (err) {   // sem WebGL2: o corte em 2D faz as vezes
      console.warn('[oficina] sem 3D:', err.message);
      $('#tablet').classList.add('flat'); this.cut = new Cutaway($('#cutaway'), pick);
    }
    $('#tab-handle').addEventListener('click', () => this.toggle());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) this.toggle(false); });
    $('#btn-compare').addEventListener('click', () => { this.comparing = !this.comparing; this.on.onCompare(this.comparing); this.syncButtons(); });
    $('#btn-reset').addEventListener('click', () => this.on.onParts({}));
    $('#btn-delete').addEventListener('click', () => this.on.onDelete());
    $('#save-form').addEventListener('submit', (e) => { e.preventDefault(); const n = $('#save-name').value.trim(); if (n) this.on.onSave(n.slice(0, 40)); });
    document.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => { this.metric = Number(b.dataset.metric); this.result(); }));
    const plot = $('#dyno'); plot.addEventListener('pointermove', (e) => this.probe(e)); plot.addEventListener('pointerleave', () => this.probe(null));
  }

  toggle(want = !this.open) {
    this.open = want;
    $('#tablet').classList.toggle('open', want);
    $('#tab-handle').setAttribute('aria-expanded', want);
    $('#tab-body').inert = !want;
  }

  set(base, setup, profile, saved) {
    this.base = base; this.setup = setup; this.profile = profile; this.saved = saved; this.comparing = false;
    this.dirty = true;   // o motor so e montado quando o tablet abre
    this.curve0 = dyno(base); this.curve = dyno(profile);
    this.render();
  }

  select(id) { this.sel = id; this.render(); }

  render() {
    const t = traits(this.base), list = $('#parts');
    list.innerHTML = '';
    for (const part of PARTS) {
      const o = chosen(part, this.base, this.setup), b = el('button', 'part');
      b.type = 'button'; b.setAttribute('aria-pressed', part.id === this.sel); b.classList.toggle('changed', o.id !== 'original');
      b.append(el('b', '', t.rotary && part.rotary ? part.rotary : part.name), el('span', '', o.name));
      b.addEventListener('click', () => this.select(part.id));
      list.appendChild(b);
    }
    const part = PARTS.find((p) => p.id === this.sel), now = chosen(part, this.base, this.setup), box = $('#choices');
    $('#choice-title').textContent = t.rotary && part.rotary ? part.rotary : part.name;
    box.innerHTML = ''; let group = '';
    for (const o of optionsOf(part, this.base, this.setup)) {
      if (o.group && o.group !== group) box.appendChild(el('h3', 'group', o.group)); group = o.group || '';
      const b = el('button', 'option'); b.type = 'button'; b.setAttribute('aria-pressed', o.id === now.id); b.disabled = !!o.off;
      b.append(el('b', '', o.name), el('span', '', o.off || o.note));
      b.addEventListener('click', () => this.on.onParts({ ...this.setup, [part.id]: o.id }));
      box.appendChild(b);
    }
    const row = $('#presets'), same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
    row.innerHTML = '';
    for (const p of [{ name: 'De fábrica', note: 'Tudo original.', setup: {} }, ...presetsFor(this.base)]) {
      const b = el('button', '', p.name); b.type = 'button'; b.title = p.note; b.setAttribute('aria-pressed', same(p.setup, this.setup));
      b.addEventListener('click', () => this.on.onParts(p.setup)); row.appendChild(b);
    }
    this.result(); this.syncButtons();
  }

  syncButtons() {
    const n = Object.keys(this.setup).length, a = peaks(this.curve0), b = peaks(this.curve), d = Math.round(b.cv) - Math.round(a.cv);
    $('#tab-sum').textContent = n ? `${n} ${n > 1 ? 'peças trocadas' : 'peça trocada'}, ${nf(b.cv)} cv${d ? ` (${d > 0 ? '+' : '−'}${Math.abs(d)})` : ''}` : `original, ${nf(a.cv)} cv`;
    const c = $('#btn-compare'); c.disabled = !n; c.setAttribute('aria-pressed', this.comparing); c.textContent = this.comparing ? 'Voltar para o seu' : 'Ouvir o original';
    $('#btn-reset').disabled = !n; $('#btn-delete').hidden = !this.saved;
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
    if (this.open && this.dirty) { this.cut.set(this.base, this.setup, this.profile); this.dirty = false; }
    if (!this.open) { if (this.live) { $('#tab-live').textContent = ''; this.live = false; } return; }
    this.cut.draw(t, dt, this.sel);
    this.live = true;   // o tablet cobre os mostradores: o essencial vem para a barra
    $('#tab-live').textContent = `${nf(t.rpm)} rpm   ${t.gear < 0 ? 'N' : `${t.gear + 1}ª`}   ${nf(t.speed)} km/h${t.turbo ? `   ${t.boost.toFixed(2).replace('.', ',')} bar` : ''}`;
  }
}
