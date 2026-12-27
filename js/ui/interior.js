/*
 * interior.js - o menu do interior, irmao do catalogo de motores.
 *
 * Duas telas no mesmo quadro: escolher um interior pronto e, no botao
 * "Customizar interior", trocar peca por peca. Em cima fica o painel de
 * verdade, andando com o motor; passar o mouse numa opcao ja mostra como
 * ficaria. Nao conhece audio nem armazenamento: avisa main.js do que mudou.
 */
import { SKINS, MATCH, skinById } from './skins.js';
import { Cluster, thumbnail, showcase } from './cluster.js';
import { material } from './materials.js';
import { GAUGES, KITS, CLUSTERS, FACES, NEEDLES, BEZELS, DIGITS, LIGHTS, MOUNTS, SHIFTS, MATERIALS, KNOBS, ROOM, dial, dress, tidyCfg, sameCfg, gaugeById } from './dash-parts.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const ALL = 'Todos', MINE = 'Meus interiores';
/* o que se troca. art: como desenhar a amostra da opcao */
const BENCH = [
  { id: 'kits', name: 'Kits prontos', list: KITS, art: 'wide' },
  { id: 'gauges', name: 'Relógios', list: GAUGES, art: 'gauge' },
  { id: 'cluster', name: 'Quadro principal', list: CLUSTERS, art: 'wide' },
  { id: 'face', name: 'Fundo', list: FACES, art: 'dial' },
  { id: 'needle', name: 'Ponteiros', list: NEEDLES, art: 'dial' },
  { id: 'bezel', name: 'Aros', list: BEZELS, art: 'dial' },
  { id: 'digits', name: 'Números', list: DIGITS, art: 'dial' },
  { id: 'light', name: 'Iluminação', list: LIGHTS, art: 'dial' },
  { id: 'mount', name: 'Suporte', list: MOUNTS },
  { id: 'shift', name: 'Luz de troca', list: SHIFTS },
  { id: 'dash', name: 'Painel', list: MATERIALS, art: 'stuff' },
  { id: 'con', name: 'Console', list: MATERIALS, art: 'stuff' },
  { id: 'top', name: 'Topo', list: MATERIALS, art: 'stuff' },
  { id: 'knob', name: 'Manopla', list: KNOBS, art: 'knob' }
];
const ZONES = { left: 'Lado esquerdo', main: 'Quadro', right: 'Lado direito' };

export class Interior {
  /** onUse(id) escolhe um interior; onCfg(cfg) troca pecas; onSave(nome), onDelete() */
  constructor(on) {
    this.on = on;
    this.box = $('#garage'); this.list = $('#gar-list'); this.search = $('#gar-search'); this.detail = $('#gar-detail');
    this.canvas = $('#gar-preview'); this.stage = new Cluster(this.canvas);
    this.custom = false; this.group = ALL; this.bench = 'kits'; this.slot = ['left', 0]; this.temp = null;
    this.search.addEventListener('input', () => this.render());
    $('#gar-mode').addEventListener('click', () => this.toggleCustom());
    this.box.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') { this.search.value = ''; this.group = ALL; this.render(); } else { this.custom = false; this.temp = null; } });
    this.box.addEventListener('toggle', (e) => { if (e.newState !== 'open') return; this.stage.resize(); const on = this.list.querySelector('.cat-row.on'); if (on) on.scrollIntoView({ block: 'center' }); });
    this.box.addEventListener('keydown', (e) => this.key(e));
    this.list.addEventListener('pointerleave', () => { if (this.custom) this.try(null); });
    this.canvas.addEventListener('pointerdown', (e) => this.touch(e));
    this.canvas.addEventListener('pointermove', (e) => { this.canvas.style.cursor = this.under(e) ? 'pointer' : ''; });
  }

  get open() { return this.box.matches(':popover-open'); }
  show(custom = false) { if (!this.open) this.box.showPopover(); if (custom !== this.custom) this.toggleCustom(custom); }
  hide() { if (this.open) this.box.hidePopover(); }

  /** choice: 'auto', id de fabrica ou 'my:...'. cfg: a montagem em uso */
  set({ choice, skin, cfg, mine, profile, setup, cfgOf }) {
    Object.assign(this, { choice, skin, cfg: tidyCfg(cfg), mine, profile, setup, cfgOf });
    this.stage.setProfile(profile, setup); this.temp = null; this.paint();
    if (this.open) this.render();
  }

  /** o palco mostra a montagem em uso ou a que esta sob o mouse */
  paint(look = null) {
    const d = look || dress(this.skin, this.temp || this.cfg, SKINS), box = $('.gar-stage').style;
    for (const [k, v] of [['--c-dash', d.vars.dash], ['--c-hood', d.vars.hood], ['--c-hoodr', d.vars.hoodR.split(' ').map((r) => Math.min(48, parseFloat(r) * 0.5) + 'px').join(' ')], ['--c-tx', material(d.mats.dash)], ['--c-htx', material(d.mats.hood)]]) box.setProperty(k, v);
    this.stage.setSkin(d);
  }
  try(cfg) { const next = cfg ? tidyCfg(cfg) : null; if (JSON.stringify(next) === JSON.stringify(this.temp)) return; this.temp = next; this.paint(); }

  /** com o carro desligado o palco usa um instante de vitrine, para a luz aparecer */
  frame(t, sens) {
    if (!this.open) return;
    const [dt, ds] = showcase(this.stage.env);
    this.stage.sel = this.custom && this.bench === 'gauges' ? this.slot : null;
    if (t.running) this.stage.draw(t, sens); else this.stage.draw(dt, { ...ds, km: sens.km });
  }

  toggleCustom(want = !this.custom) {
    this.custom = want; this.search.value = ''; this.temp = null; this.paint(); this.render(); this.list.scrollTop = 0;
  }

  /* ================= desenho das listas ================= */
  render() {
    const c = this.custom, mode = $('#gar-mode');
    this.box.classList.toggle('bench-on', c);
    mode.textContent = c ? 'Voltar aos interiores' : 'Customizar interior';
    this.search.placeholder = c ? 'Buscar peça, cor ou material' : 'Buscar interior';
    this.words = plain(this.search.value).split(/\s+/).filter(Boolean);
    const top = this.list.scrollTop, held = this.list.contains(document.activeElement) ? this.active : null;
    this.rows = []; this.list.innerHTML = '';
    if (c) { this.benchGroups(); this.slots(); this.benchList(); this.benchDetail(); } else { this.shelf(); }
    if (!this.rows.length) {
      const none = el('p', 'cat-none', `Nada com "${this.search.value}".`); none.append(btn('', 'Limpar busca', () => { this.search.value = ''; this.render(); this.search.focus(); })); this.list.append(none);
    }
    // a lista e refeita a cada peca trocada: o lugar e o foco ficam onde estavam
    this.list.scrollTop = top;
    const back = held && this.rows.find((r) => r.id === held); if (back) back.row.querySelector('.cat-pick').focus({ preventScroll: true });
  }
  hits(text) { const t = plain(text); return this.words.every((w) => t.includes(w)); }

  groupButton(name, count, on, fn, dot) {
    const b = btn('', name, fn); b.setAttribute('aria-pressed', on);
    if (count !== undefined) b.append(el('i', '', String(count))); else if (dot) { const i = el('i', 'dot'); i.title = 'Trocado'; b.append(i); }
    $('#gar-groups').append(b); return b;
  }
  row({ id, on, art, name, sub, tag, use, look }) {
    const row = el('div', 'cat-row'); row.dataset.id = id; row.classList.toggle('on', !!on);
    const pick = btn('cat-pick'); if (on) pick.setAttribute('aria-current', 'true');
    const label = el('span', 'cat-name'); label.append(el('b', '', name), el('span', '', sub));
    if (art) pick.append(art); pick.append(label); if (tag) pick.append(el('span', 'cat-cv', tag));
    pick.addEventListener('click', use); row.append(pick);
    const peek = () => { this.active = id; this.list.querySelectorAll('.cat-row').forEach((r) => r.classList.toggle('look', r === row)); if (look) look(); };
    row.addEventListener('pointerenter', peek); row.addEventListener('focusin', peek);
    this.list.append(row); this.rows.push({ id, row, use }); return row;
  }

  /* ---- prateleira: interiores prontos e os salvos ---- */
  shelf() {
    const auto = skinById(MATCH[this.profile.id]) || SKINS[0], label = (s) => `${s.name}, ${s.year}`;
    const items = [
      ...this.mine.map((m) => ({ id: 'my:' + m.id, group: MINE, name: m.name, s: skinById(m.base) || SKINS[0], cfg: m.cfg, sub: `sobre ${label(skinById(m.base) || SKINS[0])}` })),
      { id: 'auto', group: 'Automático', name: 'Combinar com o motor', s: auto, sub: `agora: ${label(auto)}` },
      ...SKINS.map((s) => ({ id: s.id, group: s.group, name: s.name, s, sub: String(s.year) }))
    ].map((i) => ({ ...i, cfg: i.cfg || this.cfgOf(i.s.id), find: [i.name, i.sub, i.group, i.s.note].join(' ') }));
    const fits = items.filter((i) => this.hits(i.find)), names = [ALL, ...new Set(items.map((i) => i.group))];
    if (!fits.some((i) => this.group === ALL || i.group === this.group)) this.group = ALL;
    $('#gar-groups').innerHTML = '';
    for (const n of names) this.groupButton(n, fits.filter((i) => n === ALL || i.group === n).length, this.group === n, () => { this.group = n; this.render(); });
    let last = null;
    for (const i of fits.filter((x) => this.group === ALL || x.group === this.group)) {
      if (i.group !== last) { this.list.append(el('h3', '', i.group)); last = i.group; }
      const look = dress(i.s, i.cfg, SKINS), changed = Object.keys(tidyCfg(i.cfg)).length;
      this.row({ id: i.id, on: i.id === this.choice, art: this.wide(look), name: i.name, sub: i.sub, tag: changed && !i.id.startsWith('my:') ? 'customizado' : '',
        use: () => { this.on.onUse(i.id); this.hide(); }, look: () => { this.paint(look); this.about(i, look); } });
    }
    const now = items.find((i) => i.id === this.choice) || items[0], look = dress(now.s, now.cfg, SKINS); this.active = now.id; this.paint(look); this.about(now, look);
  }
  about(i, look) {
    const d = this.detail, dl = el('dl'), kind = look.screen ? 'tela' : look.over ? 'giro central e telas' : `${look.dials(this.stage.env).filter(Boolean).length} relógios`;
    d.innerHTML = '';
    for (const [k, v] of [['Quadro', kind], ['Câmbio', i.s.shift === 'paddle' ? 'borboletas' : 'alavanca'], ['Partida', i.s.start === 'button' ? 'botão' : 'chave'], ['Peças trocadas', String(Object.keys(tidyCfg(i.cfg)).length)]]) dl.append(el('dt', '', k), el('dd', '', v));
    const acts = el('div', 'gar-acts');
    if (i.id !== this.choice) acts.append(btn('go', 'Usar este interior', () => { this.on.onUse(i.id); this.hide(); }));
    acts.append(btn(i.id === this.choice ? 'go' : '', 'Customizar interior', () => { if (i.id !== this.choice) this.on.onUse(i.id); this.toggleCustom(true); }));
    d.append(el('h2', '', i.name), el('p', '', i.s.note), dl, acts);
  }

  /* ---- bancada: peca por peca ---- */
  now(id) { const b = BENCH.find((x) => x.id === id); return this.cfg[id] || b.list[0].id; }
  benchGroups() {
    $('#gar-groups').innerHTML = '';
    for (const b of BENCH) {
      const changed = b.id === 'gauges' ? this.cfg.main || this.cfg.left || this.cfg.right : b.id !== 'kits' && this.cfg[b.id];
      this.groupButton(b.name, undefined, !this.words.length && this.bench === b.id, () => { this.search.value = ''; this.bench = b.id; this.temp = null; this.paint(); this.render(); this.list.scrollTop = 0; }, changed);
    }
  }
  /** o que esta em cada lugar agora; o quadro de fabrica tambem conta */
  placed(zone) {
    if (zone !== 'main') return this.cfg[zone] || [];
    if (this.cfg.main) return this.cfg.main;
    const d = dress(this.skin, this.cfg, SKINS); return d.screen || d.over ? [] : d.dials(this.stage.env).filter(Boolean).map((x) => x.role);
  }
  slots() {
    const box = $('#gar-slots'); box.innerHTML = '';
    if (this.bench !== 'gauges' || this.words.length) { box.hidden = true; return; } box.hidden = false;
    for (const z of ['left', 'main', 'right']) {
      const list = this.placed(z), g = el('div', 'zone'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', ZONES[z]); g.append(el('span', '', ZONES[z]));
      for (let i = 0; i <= list.length && i < ROOM[z]; i++) {
        const id = list[i], b = btn(id ? '' : 'add', id ? gaugeById(id).name : '+ relógio', () => { this.slot = [z, i]; this.temp = null; this.paint(); this.render(); });
        b.setAttribute('aria-pressed', this.slot[0] === z && this.slot[1] === i); g.append(b);
      }
      box.append(g);
    }
  }
  /** a montagem que resulta de por (ou tirar, com null) um relogio no lugar escolhido */
  put(id) {
    const [z, i] = this.slot, list = [...this.placed(z)], old = list[i], twin = list.indexOf(id);
    if (!id) list.splice(i, 1); else { if (twin >= 0 && twin !== i) { if (old) list[twin] = old; else list.splice(twin, 1); } if (i < list.length) list[i] = id; else list.push(id); }
    if (z === 'main' && !list.length) return this.cfg;
    return { ...this.cfg, [z]: list };
  }
  use(b, o) {
    if (b.id === 'kits') return o.cfg;
    const next = { ...this.cfg, [b.id]: o.id };
    if (b.id === 'cluster' && o.id !== 'ponteiro') delete next.main;   // tela nova nao tem onde por os relogios do meio
    return next;
  }
  benchList() {
    const shown = this.words.length ? BENCH : BENCH.filter((b) => b.id === this.bench);
    for (const b of shown) {
      const list = b.list.filter((o) => this.hits([o.name, o.note, b.name, o.group || ''].join(' '))); if (!list.length) continue;
      if (this.words.length) this.list.append(el('h3', '', b.name));
      if (b.id === 'gauges') { this.gaugeList(list); continue; }
      for (const o of list) {
        const next = tidyCfg(this.use(b, o)), on = b.id === 'kits' ? sameCfg(o.cfg, this.cfg) : this.now(b.id) === o.id;
        this.row({ id: `${b.id}:${o.id}`, on, art: this.art(b, o, next), name: o.name, sub: o.note, use: () => this.on.onCfg(next), look: () => this.try(next) });
      }
    }
  }
  gaugeList(list) {
    const [z, i] = this.slot, here = this.placed(z), now = here[i];
    if (now && !(z === 'main' && here.length === 1) && !this.words.length) this.row({ id: 'gauge:none', name: `Tirar: ${gaugeById(now).name}`, sub: 'O lugar fica vazio e os outros se ajeitam.', use: () => { const n = this.put(null); this.on.onCfg(n); }, look: () => this.try(this.put(null)) });
    let last = null;
    for (const g of list) {
      if (!dial(g.id, this.stage.env)) continue;   // turbo em aspirado, vacuo em diesel
      if (!this.words.length && g.group !== last) { this.list.append(el('h3', '', g.group)); last = g.group; }
      const next = this.put(g.id), others = ['left', 'main', 'right'].some((q) => this.placed(q).includes(g.id));
      this.row({ id: 'gauge:' + g.id, on: g.id === now, art: this.sample(this.cfg, g.id), name: g.name, sub: g.note, tag: others && g.id !== now ? 'já no painel' : '', use: () => { this.on.onCfg(next); }, look: () => this.try(next) });
    }
  }
  benchDetail() {
    const d = this.detail, cfg = this.cfg, keys = Object.keys(cfg); d.innerHTML = '';
    d.append(el('h2', '', 'Sua montagem'), el('p', '', keys.length ? `Sobre o interior ${this.skin.name}, ${this.skin.year}.` : `Tudo de fábrica no ${this.skin.name}. Escolha uma peça na lista: ela entra na hora.`));
    const ul = el('ul', 'gar-parts');
    const line = (name, value, off) => { const li = el('li'), t = el('div'); t.append(el('span', '', name), el('b', '', value)); li.append(t); const x = btn('', '×', off); x.setAttribute('aria-label', `Voltar ${name} ao de fábrica`); x.title = 'Voltar ao de fábrica'; li.append(x); ul.append(li); };
    const without = (k) => () => { const n = { ...cfg }; delete n[k]; this.on.onCfg(n); };
    for (const z of Object.keys(ZONES)) if (cfg[z]) line(ZONES[z], cfg[z].map((id) => gaugeById(id).name).join(', '), without(z));
    for (const b of BENCH) if (cfg[b.id]) line(b.name, b.list.find((o) => o.id === cfg[b.id]).name, without(b.id));
    d.append(ul);
    const face = dress(this.skin, cfg, SKINS); if (face.screen && !face.left.length && !face.right.length) d.append(el('p', 'gar-tip', 'Este quadro é uma tela: fundo, ponteiro e aro valem para os relógios que você puser dos lados.'));
    const acts = el('div', 'gar-acts'), reset = btn('', 'Tudo de fábrica', () => this.on.onCfg({})); reset.disabled = !keys.length; acts.append(reset);
    const own = this.choice.startsWith('my:'); if (own) acts.append(btn('', 'Excluir', () => this.on.onDelete()));
    const form = el('form', 'gar-save'), name = el('input'); name.type = 'text'; name.maxLength = 40; name.placeholder = 'Nome do seu interior'; name.setAttribute('aria-label', 'Nome do seu interior'); name.autocomplete = 'off';
    name.value = own ? (this.mine.find((m) => 'my:' + m.id === this.choice) || {}).name || '' : ''; const save = btn('go', 'Salvar'); save.type = 'submit'; form.append(name, save);
    form.addEventListener('submit', (e) => { e.preventDefault(); const n = name.value.trim(); if (n) this.on.onSave(n.slice(0, 40)); });
    d.append(form, acts);
  }

  /* ---- amostras ---- */
  wide(look) {
    const c = el('canvas', 'art-wide'); c.style.setProperty('--c-dash', look.vars.dash); c.style.setProperty('--c-hood', look.vars.hood); c.style.setProperty('--c-tx', material(look.mats.dash));
    thumbnail(c, look, this.profile, this.setup, { w: 440, h: 132 }); return c;
  }
  sample(cfg, only = 'rpm') { const c = el('canvas', 'art-dial'); thumbnail(c, dress(this.skin, { cluster: 'ponteiro', ...cfg }, SKINS), this.profile, this.setup, { w: 84, h: 84, only }); return c; }
  art(b, o, next) {
    if (b.art === 'wide') return this.wide(dress(this.skin, next, SKINS));
    if (b.art === 'dial') return this.sample({ ...next, cluster: ['digital', 'corrida', 'super', 'tela'].includes(next.cluster) ? 'ponteiro' : next.cluster });
    if (b.art === 'stuff') { const s = el('span', 'art-stuff'), raw = b.id === 'dash' ? 'dash' : b.id, m = o.mat; s.style.background = `linear-gradient(rgb(255 255 255 / .14), transparent 45%, rgb(0 0 0 / .22)), ${material(m || this.skin.mats[raw])}, ${o.color || this.skin.vars[raw]}`; return s; }
    if (b.art === 'knob') { const s = el('span', 'art-knob', '3'); s.style.setProperty('--knob', o.knob || this.skin.vars.knob); s.style.setProperty('--knobInk', o.ink || this.skin.vars.knobInk); return s; }
    return null;
  }

  /* ---- mouse no palco, teclado e controle ---- */
  under(e) { if (!this.custom) return null; const r = this.canvas.getBoundingClientRect(); return this.stage.hit(e.clientX - r.left, e.clientY - r.top); }
  touch(e) { const d = this.under(e); if (!d) return; this.bench = 'gauges'; this.search.value = ''; this.temp = null; this.slot = [...d.slot]; this.paint(); this.render(); }

  step(n) {
    if (!this.rows.length) return;
    const at = this.rows.findIndex((r) => r.id === this.active), to = this.rows[at < 0 ? 0 : (at + n + this.rows.length) % this.rows.length];
    to.row.querySelector('.cat-pick').focus({ preventScroll: true }); to.row.scrollIntoView({ block: 'nearest' });
  }
  cycleGroup(n) { const all = [...$('#gar-groups').children], at = all.findIndex((b) => b.getAttribute('aria-pressed') === 'true'); all[(at + n + all.length) % all.length].click(); }
  pickActive() { const r = this.rows.find((x) => x.id === this.active); if (r) r.use(); }
  key(e) {
    if (e.target.matches('.gar-save input')) return;
    const typing = e.target === this.search;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.step(typing ? 0 : 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.step(-1); }
    else if (e.key === 'Enter' && typing) { e.preventDefault(); this.pickActive(); }
    else if (!typing && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) this.search.focus();
  }
}
