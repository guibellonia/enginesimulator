/*
 * main.js - interface, entrada do usuario e laco de desenho.
 */
import { EngineAudio } from './audio/engine-audio.js';
import { ENGINE_PROFILES, getProfile, firingFrequency } from './engines/index.js';
import { Scope } from './ui/gauges.js';
import { Cluster } from './ui/cluster.js';
import { SKINS, MATCH, skinById } from './ui/skins.js';
import { dress, tidyCfg } from './ui/dash-parts.js';
import { Interior } from './ui/interior.js';
import { Senders } from './ui/senders.js';
import { material } from './ui/materials.js';
import { Shifter } from './ui/shifter.js';
import { Lamps } from './ui/lamps.js';
import { Tablet } from './setup/tablet.js';
import { buildProfile, tidy } from './setup/parts.js';
import { tidyLook } from './setup/looks.js';
import { Catalog } from './ui/catalog.js';
import { Pad } from './ui/gamepad.js';
import { Track } from './track/track.js';
import { Street } from './street/street.js';
import { Title } from './ui/title.js';
import { Logo } from './ui/logo.js';
import { segments } from './ui/segments.js';
import { CAR_OF, tidyStreet, tipOf } from './street/data.js';

const $ = (sel) => document.querySelector(sel);
const audio = new EngineAudio();

/* O motor em uso e sempre base + pecas: `base` e o perfil de fabrica,
   `setup` so guarda o que foi trocado, e `profile` e o resultado. */
let mine = [], lastEngine = null;
try {
  mine = JSON.parse(localStorage.getItem('meus-motores')) || [];
  lastEngine = localStorage.getItem('motor');   // abre com o motor da ultima vez
} catch (_) { /* sem armazenamento */ }
const savedOf = (id) => (id && id.startsWith('my:') && mine.find((m) => 'my:' + m.id === id)) || null;

let saved = savedOf(lastEngine);          // entrada de "Meus motores", quando for uma
let base = saved ? getProfile(saved.base) : ENGINE_PROFILES.find((p) => p.id === lastEngine) || ENGINE_PROFILES[0];
let setup = saved ? tidy(base, saved.setup) : {};
let profile = buildProfile(base, setup);
/* aparencia das pecas: a de um motor salvo mora nele; a dos de fabrica, aqui, por motor */
let looks = {}; try { looks = JSON.parse(localStorage.getItem('aparencia')) || {}; } catch (_) { /* sem armazenamento */ }
const lookNow = () => tidyLook(saved ? saved.look : looks[base.id]);
const keepMine = () => { try { localStorage.setItem('meus-motores', JSON.stringify(mine)); } catch (_) { /* sem armazenamento */ } };

/* ---------------- estado dos controles ---------------- */
const ctl = { gear: -1, ignition: false, starter: false };
let street = null;  // a estrada vista de lado
let title = null;   // a tela de titulo
let track = null;   // dinamometro e cronometro: enquanto medem, quem dirige sao eles

let telemetry = {
  rpm: 0, speed: 0, gear: -1, running: false, stalled: false,
  ignition: false, starter: false, fuelCut: false, limiter: false,
  clutch: 0, slipping: false, shifting: false, throttle: 0, brake: 0,
  load: 0, torque: 0, boost: 0, spool: 0, rotor: 0, valve: 0, surge: 0, turbo: false
};

/* ---------------- elementos ---------------- */
const cluster = new Cluster($('#cluster'));
const lamps = new Lamps($('#lamps'));
let km = 86412.4;   // hodometro: continua de onde parou
try { km = Number(localStorage.getItem('km')) || km; } catch (_) { /* sem armazenamento */ }
const senders = new Senders(km);
setInterval(() => { try { localStorage.setItem('km', senders.v.km.toFixed(1)); } catch (_) { /* sem armazenamento */ } }, 5000);
const scope = new Scope($('#scope'));
const els = {
  ignition: $('#btn-ignition'),
  starter: $('#btn-starter'),
  btnEngine: $('#btn-engine'),
  carName: $('#car-name'),
  carSpec: $('#car-spec'),
  carArt: $('#car-art'),
  engineDesc: $('#engine-desc'),
  status: $('#status'),
  info: $('#info-line'),
  turboSlider: $('#turbo-slider'),
  knockSlider: $('#knock-slider'),
  whineSlider: $('#whine-slider'),
  ecuBlock: $('#ecu-block'),
  rowBackfire: $('#row-backfire'),
  backfireMode: $('#backfire-mode'),
  bovMode: $('#bov-mode'),
  remapMode: $('#remap-mode'),
  rowRemap: $('#row-remap'),
  rowBov: $('#row-bov'),
  rowFlutter: $('#row-flutter'),
  row2step: $('#row-2step'),
  row3step: $('#row-3step'),
  rowPop: $('#row-pop'),
  btnBackfire: $('#btn-backfire'),
  footBang: document.querySelectorAll('[data-bang]'),
  trim: $('#trim'),
  btnInterior: $('#btn-interior')
};

/* =================================================================
 * Pedal
 * -----------------------------------------------------------------
 * O valor e enviado ao motor no proprio evento, e nao no laco de
 * desenho: requestAnimationFrame congela quando a aba perde o foco, e o
 * pedal nao pode ficar preso no ultimo valor por causa disso.
 * ================================================================= */
class Pedal {
  constructor({ el, val, rise, fall, onChange }) {
    this.el = el;
    this.val = val;
    this.rise = rise;
    this.fall = fall;
    this.onChange = onChange;
    this.value = 0;
    this.pointer = null;   // pressao vinda do mouse (ou null)
    this.key = false;      // tecla pressionada
    this.ramp = 0;         // posicao comandada pelo teclado
    this.pad = 0;          // posicao do gatilho do controle

    el.addEventListener('pointerdown', async (e) => {
      e.preventDefault();
      await boot();
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* ponteiro sintetico */ }
      this.pointer = this.fromEvent(e);
      this.apply(this.pointer);
    });
    el.addEventListener('pointermove', (e) => {
      if (this.pointer !== null) {
        this.pointer = this.fromEvent(e);
        this.apply(this.pointer);
      }
    });
    const release = () => {
      if (this.pointer === null) return;
      this.pointer = null;
      this.apply(Math.max(this.ramp, this.pad));
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  fromEvent(e) {
    const r = this.el.getBoundingClientRect();
    return Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
  }

  apply(v) {
    const t = Math.max(0, Math.min(1, v));
    if (Math.abs(t - this.value) < 0.0015 && !(t === 0 && this.value !== 0)) return;
    this.value = t;
    this.onChange(t);
    this.el.style.setProperty('--v', t.toFixed(3));   // o pedal afunda no CSS
    this.val.textContent = Math.round(t * 100) + '%';
  }

  /** so mostra: alguem de fora esta pisando. `value` vazio obriga a reenviar depois */
  show(v) { this.value = NaN; this.el.style.setProperty('--v', v.toFixed(3)); this.val.textContent = Math.round(v * 100) + '%'; }

  /** rampa do teclado e gatilho do controle (o mouse tem prioridade) */
  tick(dt) {
    this.ramp = this.key
      ? Math.min(1, this.ramp + dt * this.rise)
      : Math.max(0, this.ramp - dt * this.fall);
    if (this.pointer === null) this.apply(Math.max(this.ramp, this.pad));
  }
}

const throttle = new Pedal({
  el: $('#pedal'), val: $('#pedal-val'),
  rise: 4.5, fall: 7,
  onChange: (v) => { if (!track || !track.tied) audio.setControls({ throttle: v }); }
});
const brake = new Pedal({
  el: $('#brake'), val: $('#brake-val'),
  rise: 6, fall: 9,
  onChange: (v) => { if (!track || !track.tied) audio.setControls({ brake: v }); }
});

function applyProfileToUi() {
  const id = saved ? 'my:' + saved.id : base.id;
  els.carName.textContent = saved ? saved.name : base.car; els.carSpec.textContent = saved ? `${base.car}, ${base.spec}` : base.spec; paintCar();
  try { localStorage.setItem('motor', id); } catch (_) { /* sem armazenamento */ }
  catalog.set(id, mine);
  els.engineDesc.textContent = profile.description;
  senders.setProfile(profile, setup);
  cluster.setProfile(profile, setup);
  lamps.setProfile(profile);
  if (shifter.n !== profile.drivetrain.gearRatios.length) shifter.setGears(profile.drivetrain.gearRatios.length);
  shifter.place(ctl.gear, false);
  tablet.set(base, setup, profile, saved, lookNow());
  if (track) track.changed();
  if (street) street.changed();
  if (title) title.changed();
  applySkin();
  const turbo = !!(profile.turbo && profile.turbo.enabled);
  els.turboSlider.style.display = turbo ? '' : 'none';
  els.rowBov.style.display = turbo ? '' : 'none';
  /* Diesel nao tem faisca nem borboleta: backfire, 2-step e valvula de
     alivio nao existem nele. Sobra o flutter, que e do compressor. */
  const diesel = profile.engine.fuel === 'diesel';
  els.knockSlider.style.display = diesel ? '' : 'none';
  els.whineSlider.style.display = profile.whine.enabled || profile.gearWhine.enabled ? '' : 'none';
  const lag = els.backfireMode.querySelector('option[value="antilag"]');
  lag.hidden = lag.disabled = !turbo;
  els.rowBackfire.style.display = els.rowRemap.style.display = diesel ? 'none' : '';
  els.remapMode.value = setup.remap || 'original';
  els.btnBackfire.style.display = diesel ? 'none' : '';
  els.footBang.forEach((e) => { e.hidden = diesel; });
  els.ecuBlock.style.display = diesel && !turbo ? 'none' : '';
  const valve = els.bovMode.querySelector('option[value="valve"]');
  valve.hidden = valve.disabled = diesel;
  if (turbo) els.bovMode.value = ecu.bovMode || profile.turbo.bovMode || 'valve';
  syncFlutterRow();
  els.backfireMode.value = ecu.backfireMode;
  syncEcuInputs();
}

/* a cadencia do stututu so importa no modo flutter */
function syncFlutterRow() {
  const turbo = !!(profile.turbo && profile.turbo.enabled);
  els.rowFlutter.style.display = (turbo && ecu.bovMode === 'flutter') ? '' : 'none';
}

/* mostra so as linhas que fazem sentido para o modo escolhido */
function syncEcuRows() {
  const m = ecu.backfireMode;
  els.rowPop.style.display = m === 'off' || profile.engine.fuel === 'diesel' ? 'none' : '';
  els.row2step.style.display = m === '2step' ? '' : 'none';
  els.row3step.style.display = m === '3step' ? '' : 'none';
}
function syncEcuInputs() {
  document.querySelectorAll('[data-ecu]').forEach((el) => {
    el.value = String(ecu[el.dataset.ecu]);
    const label = el.parentElement.querySelector('.val');
    if (label) {
      label.textContent = el.dataset.ecu.endsWith('Rpm')
        ? String(Math.round(Number(el.value))) : Number(el.value).toFixed(2);
    }
  });
  syncEcuRows();
}

/* troca de peca com o motor ligado: giro, marcha e ajustes da mesa ficam */
function installParts(next) {
  const had = { remap: setup.remap, turbo: profile.turbo.enabled, whine: profile.whine.enabled || profile.gearWhine.enabled };
  setup = tidy(base, next);
  profile = buildProfile(base, setup);
  if (profile.turbo.enabled && !had.turbo) { mix.turbo = profile.mix.turbo; ecu.bovMode = profile.turbo.bovMode; }
  if ((profile.whine.enabled || profile.gearWhine.enabled) && !had.whine) mix.whine = profile.mix.whine;
  if (!profile.turbo.enabled && ecu.backfireMode === 'antilag') ecu.backfireMode = 'overrun';
  // o mapa so se ouve com o escape livre para estalar
  if (setup.remap && setup.remap !== had.remap && ['off', 'antilag'].includes(ecu.backfireMode)) ecu.backfireMode = 'overrun';
  applyProfileToUi();
  syncMixInputs();
  if (audio.ready) audio.retune(profile, { mix, tune, ecu });
}

/* ---------------- troca de motor ----------------
   Com o motor ligado, o novo ja entra na lenta: da para comparar um com o
   outro sem dar partida de novo a cada vez. */
function chooseEngine(id) {
  const warm = telemetry.running && ctl.ignition;
  saved = savedOf(id);
  base = getProfile(saved ? saved.base : id);
  setup = saved ? tidy(base, saved.setup) : {};
  profile = buildProfile(base, setup);
  Object.assign(mix, profile.mix);
  Object.assign(tune, profile.synth);
  conv.wet = profile.cabin.wet;
  syncTuneInputs();
  Object.assign(ecu, profile.ecu, {
    bovMode: (profile.turbo && profile.turbo.bovMode) || 'valve'
  });
  applyProfileToUi();
  syncMixInputs();
  if (audio.ready) {
    audio.loadProfile(profile, warm);
    audio.setMix(mix);
    audio.setTune(tune);
    audio.setEcu(ecu);
    audio.setConvolution(conv.wet);
  }
  if (!warm) setIgnition(false);
  setGear(-1);
}

/* ---------------- marchas ---------------- */
function setGear(g) {
  if (track && track.tied) return;
  const max = profile.drivetrain.gearRatios.length - 1;
  ctl.gear = Math.max(-1, Math.min(max, g));
  shifter.place(ctl.gear);
  audio.setControls({ gear: ctl.gear });
}

/* =================================================================
 * Interior
 * -----------------------------------------------------------------
 * 'auto' escolhe o que combina com o motor. A preferencia fica guardada
 * no navegador.
 * ================================================================= */
/* `interior` e 'auto', o id de um interior de fabrica ou 'my:...'. As pecas
   trocadas (ver dash-parts.js) ficam guardadas por interior: cada carro
   lembra da sua montagem. */
let interior = 'auto', dashes = {}, cabins = [];
try {
  interior = localStorage.getItem('interior') || 'auto';
  dashes = JSON.parse(localStorage.getItem('interior-pecas')) || {};
  cabins = JSON.parse(localStorage.getItem('meus-interiores')) || [];
} catch (_) { /* sem armazenamento */ }
const cabinOf = (id) => (id.startsWith('my:') && cabins.find((m) => 'my:' + m.id === id)) || null;
if (interior !== 'auto' && !skinById(interior) && !cabinOf(interior)) interior = 'auto';
let skin = null, skinKey = '';

const skinLabel = (s) => `${s.name}, ${s.year}`;
const skinFor = (choice) => { const m = cabinOf(choice); return skinById(m ? m.base : choice === 'auto' ? MATCH[profile.id] : choice) || SKINS[0]; };
const cfgNow = () => { const m = cabinOf(interior); return tidyCfg(m ? m.cfg : dashes[skinFor(interior).id]); };

function applySkin() {
  const raw = skinFor(interior), cfg = cfgNow(), own = cabinOf(interior), changed = Object.keys(cfg).length > 0;
  els.btnInterior.textContent = own ? own.name : (interior === 'auto' ? `Auto: ${skinLabel(raw)}` : skinLabel(raw)) + (changed ? ' *' : '');
  els.btnInterior.title = changed && !own ? 'Com peças trocadas' : '';
  cabin.set({ choice: interior, skin: raw, cfg, mine: cabins, profile, setup, cfgOf: (id) => dashes[id] || {} });
  const key = raw.id + JSON.stringify(cfg); if (key === skinKey) return;
  skinKey = key; skin = dress(raw, cfg, SKINS);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(skin.vars)) root.style.setProperty('--' + k, v);
  for (const k of ['top', 'dash', 'con', 'trim', 'hood', 'ctl']) root.style.setProperty('--tx-' + k, material(skin.mats[k]));
  Object.assign(root.dataset, { skin: skin.id, shift: skin.shift, start: skin.start });
  root.style.colorScheme = skin.light ? 'light' : 'dark';
  root.toggleAttribute('data-paper', !!skin.paper);   // console trocado por um material claro
  cluster.setSkin(skin);
}

function keepInterior() {
  try {
    localStorage.setItem('interior', interior);
    localStorage.setItem('interior-pecas', JSON.stringify(dashes));
    localStorage.setItem('meus-interiores', JSON.stringify(cabins));
  } catch (_) { /* sem armazenamento */ }
  applySkin();
}
const cabin = new Interior({
  onUse: (id) => { interior = id; keepInterior(); },
  onCfg: (cfg) => {
    const own = cabinOf(interior), next = tidyCfg(cfg);
    if (own) own.cfg = next; else dashes[skinFor(interior).id] = next;
    keepInterior();
  },
  onSave: (name) => {
    const own = cabinOf(interior);
    if (own && own.name === name) { keepInterior(); return; }
    const m = { id: Date.now().toString(36), name, base: skinFor(interior).id, cfg: cfgNow() };
    if (!own) delete dashes[m.base];   // a montagem mudou de dono: o de fabrica volta ao original
    cabins.push(m); interior = 'my:' + m.id; keepInterior();
  },
  onDelete: () => { const own = cabinOf(interior); if (!own) return; cabins = cabins.filter((m) => m !== own); interior = own.base; keepInterior(); }
});

/* ---------------- ignicao e partida ---------------- */
let preheatUntil = 0;   // luz da bobina: as velas aquecedoras do diesel
function setIgnition(on) {
  ctl.ignition = on;
  els.ignition.classList.toggle('on', on);
  els.ignition.querySelector('.sw-state').textContent = on ? 'ligada' : 'desligada';
  els.ignition.setAttribute('aria-pressed', on);
  preheatUntil = on && profile.engine.fuel === 'diesel' ? performance.now() + 2600 : 0;
  audio.setControls({ ignition: on });
  if (!on) setStarter(false);
}

/* A chave de partida e momentanea, como a de um carro. Mas um clique curto
   nao pode ficar sem efeito: se o usuario soltar antes de 600 ms, o arranque
   continua girando ate o motor pegar (limite de 2 s). */
let starterAutoUntil = 0;
let starterDownAt = 0;

function setStarter(on) {
  if (on && !ctl.ignition) return;
  if (ctl.starter === on) return;
  ctl.starter = on;
  els.starter.classList.toggle('on', on);
  els.starter.querySelector('.sw-state').textContent = on ? 'girando' : 'segure';
  audio.setControls({ starter: on });
}
function starterPress() {
  starterDownAt = performance.now();
  starterAutoUntil = 0;
  setStarter(true);
}
function starterRelease() {
  if (!ctl.starter) return;
  if (performance.now() - starterDownAt < 600) starterAutoUntil = performance.now() + 2000;
  else setStarter(false);
}
function updateStarter(now) {
  if (!ctl.starter) return;
  if (telemetry.running || !ctl.ignition) { starterAutoUntil = 0; setStarter(false); return; }
  if (starterAutoUntil && now > starterAutoUntil) { starterAutoUntil = 0; setStarter(false); }
}

els.ignition.addEventListener('click', async () => {
  await boot();
  setIgnition(!ctl.ignition);
});
els.starter.addEventListener('pointerdown', async (e) => {
  e.preventDefault();
  await boot();
  starterPress();
});
els.starter.addEventListener('pointerup', starterRelease);
els.starter.addEventListener('pointerleave', starterRelease);
els.starter.addEventListener('pointercancel', starterRelease);

/* ---------------- teclado ---------------- */
const THROTTLE_KEYS = ['w', 'arrowup'];
const BRAKE_KEYS = ['s', 'arrowdown'];
const heldThrottle = new Set();
const heldBrake = new Set();

window.addEventListener('keydown', async (e) => {
  if (e.repeat || catalog.open || cabin.open || e.target.matches('input[type=text]')) return;   // digitando
  setInput('keys');
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (title.open) { if (title.key(k)) e.preventDefault(); return; }   // Enter e espaco ja sao do botao em foco
  if (k === 'escape' && !street.open && !track.open && !tablet.open) { title.show(); return; }
  if (street.key(k)) { e.preventDefault(); return; }
  if (!street.open && track.key(k)) { e.preventDefault(); return; }
  if (THROTTLE_KEYS.includes(k)) {
    e.preventDefault(); await boot();
    heldThrottle.add(k); throttle.key = true; return;
  }
  if (BRAKE_KEYS.includes(k)) {
    e.preventDefault(); await boot();
    heldBrake.add(k); brake.key = true; return;
  }
  if (k === 'p') { e.preventDefault(); await boot(); starterPress(); return; }
  if (k === 'b') {
    e.preventDefault(); await boot();
    if (profile.engine.fuel !== 'diesel') audio.backfire(1);
    return;
  }
  if (k === 'i') { await boot(); setIgnition(!ctl.ignition); return; }
  if (k === 'n') { setGear(-1); return; }
  if (k === 'm') { e.preventDefault(); catalog.show(); return; }
  if (k === 'c') { e.preventDefault(); cabin.show(true); return; }
  if (k === 'e' || k === 'arrowright') { e.preventDefault(); setGear(ctl.gear + 1); return; }
  if (k === 'q' || k === 'arrowleft') { e.preventDefault(); setGear(ctl.gear - 1); return; }
  if (k >= '1' && k <= '9') setGear(Number(k) - 1);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (THROTTLE_KEYS.includes(k)) { heldThrottle.delete(k); throttle.key = heldThrottle.size > 0; }
  if (BRAKE_KEYS.includes(k)) { heldBrake.delete(k); brake.key = heldBrake.size > 0; }
  if (k === 'p') starterRelease();
});
window.addEventListener('blur', () => {
  heldThrottle.clear(); heldBrake.clear();
  throttle.key = false; brake.key = false;
  starterRelease();
  pad.drop();
});

/* =================================================================
 * Controle de Xbox
 * -----------------------------------------------------------------
 * Gatilhos dosam os pedais, como no jogo. Com o catalogo aberto, os mesmos
 * botoes andam na lista. O rodape mostra os atalhos do que foi usado por
 * ultimo: teclado ou controle.
 * ================================================================= */
function setInput(kind) { document.documentElement.dataset.input = kind; }
setInput('keys');

/* O navegador so libera som depois de um gesto na pagina, e nem todos contam
   o controle como gesto. Sem isso, boot() ficaria esperando para sempre. */
async function padBoot() {
  if (audio.ready) { audio.resume().catch(() => {}); return true; }
  const u = navigator.userActivation;
  if (u && !u.hasBeenActive) {
    title.tell('Controle conectado. Falta um clique na página: o navegador só libera o som depois dele.');
    return false;
  }
  await boot();
  return true;
}

const PAD_DRIVE = {
  start: () => setIgnition(!ctl.ignition),
  a: () => starterPress(),
  rb: () => setGear(ctl.gear + 1),
  lb: () => setGear(ctl.gear - 1),
  y: () => setGear(-1),
  left: () => track.key('d'), right: () => track.key('t'), ls: () => track.key('g'),
  x: () => { if (profile.engine.fuel !== 'diesel') audio.backfire(1); }
};
const PAD_LIST = {
  up: () => catalog.step(-1), down: () => catalog.step(1),
  lb: () => catalog.cycleGroup(-1), rb: () => catalog.cycleGroup(1),
  a: () => catalog.pickActive(), x: () => catalog.hear(catalog.active),
  b: () => catalog.hide(), back: () => catalog.hide()
};
const PAD_CABIN = {
  up: () => cabin.step(-1), down: () => cabin.step(1),
  lb: () => cabin.cycleGroup(-1), rb: () => cabin.cycleGroup(1),
  a: () => cabin.pickActive(), x: () => cabin.toggleCustom(),
  b: () => cabin.hide(), back: () => cabin.hide(), rs: () => cabin.hide()
};
const pad = new Pad({
  onPress: async (name, how) => {
    setInput('pad');
    if (catalog.open) { if (PAD_LIST[name]) PAD_LIST[name](); return; }
    if (cabin.open) { if (PAD_CABIN[name]) PAD_CABIN[name](); return; }
    if (title.open) { if (name === 'up') title.key('arrowup'); else if (name === 'down') title.key('arrowdown'); else if ((name === 'a' || name === 'start') && await padBoot()) title.go(); return; }
    if (name === 'back') { catalog.show(); return; }
    if (name === 'b' && !street.open && !track.open && !tablet.open) { title.show(); return; }
    if (name === 'up' && !street.open && !(await padBoot())) return;   // entrar na rua liga o som
    if (street.press(name, how)) return;
    if (street.open && (name === 'left' || name === 'right' || name === 'ls')) return;
    if (name === 'rs') { cabin.show(true); return; }
    if (PAD_DRIVE[name] && await padBoot()) PAD_DRIVE[name]();
  },
  onRelease: (name) => { if (name === 'a') starterRelease(); },
  onSide: (d) => { if (!catalog.open && !cabin.open) street.side(d); },
  onPedals: (gas, stop) => {
    if (title.open) { gas = stop = 0; } else if (gas || stop) { setInput('pad'); padBoot(); }
    throttle.pad = gas; brake.pad = stop;
    throttle.tick(0); brake.tick(0);
  },
  onConnect: (on) => {
    setInput(on ? 'pad' : 'keys');
    els.status.textContent = on ? 'Controle conectado' : 'Controle desconectado';
  }
});

/* O que se sente na mao: cada batida no corte, cada estouro e o arranque. */
const felt = { limiter: false, pops: 0, crank: 0 };
function feel(t, now) {
  if (t.limiter && !felt.limiter && profile.engine.fuel !== 'diesel') pad.rumble(0.35, 0.6, 55);
  if ((t.pops || 0) > felt.pops) pad.rumble(0.8, 0.3, 80);
  if (t.starter && !t.running && now > felt.crank) { felt.crank = now + 160; pad.rumble(0.3, 0.1, 120); }
  felt.limiter = t.limiter; felt.pops = t.pops || 0;
}

/* ---------------- mixagem e ajuste sonoro ---------------- */
const mix = Object.assign({}, profile.mix);
const tune = Object.assign(
  { pipeScale: 1, muffler: 1, harshness: 1 },
  profile.synth
);
const conv = { wet: profile.cabin.wet };
const ecu = Object.assign({}, profile.ecu, {
  bovMode: (profile.turbo && profile.turbo.bovMode) || 'valve'
});

function bindSliders(attr, store, onApply) {
  document.querySelectorAll(`[data-${attr}]`).forEach((el) => {
    const key = el.dataset[attr];
    const label = el.parentElement.querySelector('.val');
    const sync = () => {
      store[key] = Number(el.value);
      if (label) label.textContent = Number(el.value).toFixed(key === 'hfGain' ? 3 : 2);
      onApply();
    };
    el.addEventListener('input', sync);
    el.value = String(store[key] ?? 1);
    sync();
  });
}
function syncTuneInputs() {
  document.querySelectorAll('[data-tune]').forEach((el) => {
    el.value = String(tune[el.dataset.tune]);
    const lb = el.parentElement.querySelector('.val');
    if (lb) lb.textContent = Number(el.value).toFixed(el.step.length > 4 ? 3 : 2);
  });
  document.querySelectorAll('[data-conv]').forEach((el) => {
    el.value = String(conv[el.dataset.conv]);
    const lb = el.parentElement.querySelector('.val');
    if (lb) lb.textContent = Number(el.value).toFixed(2);
  });
}

function syncMixInputs() {
  document.querySelectorAll('[data-mix]').forEach((el) => {
    el.value = String(mix[el.dataset.mix] ?? 0.5);
    const label = el.parentElement.querySelector('.val');
    if (label) label.textContent = Number(el.value).toFixed(2);
  });
}
bindSliders('mix', mix, () => audio.setMix(mix));
bindSliders('tune', tune, () => audio.setTune(tune));
bindSliders('conv', conv, () => audio.setConvolution(conv.wet));

/* ---------------- chip / ECU ---------------- */
document.querySelectorAll('[data-ecu]').forEach((el) => {
  el.addEventListener('input', () => {
    ecu[el.dataset.ecu] = Number(el.value);
    const label = el.parentElement.querySelector('.val');
    if (label) {
      label.textContent = el.dataset.ecu.endsWith('Rpm')
        ? String(Math.round(Number(el.value))) : Number(el.value).toFixed(2);
    }
    audio.setEcu(ecu);
  });
});
els.backfireMode.addEventListener('change', async () => {
  await boot();
  ecu.backfireMode = els.backfireMode.value;
  syncEcuRows();
  audio.setEcu(ecu);
});
els.bovMode.addEventListener('change', async () => {
  await boot();
  ecu.bovMode = els.bovMode.value;
  syncFlutterRow();
  audio.setEcu(ecu);
});
els.remapMode.addEventListener('change', async () => {   // o mesmo remap da Oficina, a mao
  await boot();
  installParts({ ...setup, remap: els.remapMode.value });
});
els.btnBackfire.addEventListener('click', async () => {
  await boot();
  audio.backfire(1);
});

const drawn = new Map();   // carros ja desenhados
/** o carro desenhado, com a pintura que ele tem na rua: no catalogo e no cabecalho */
async function drawCar(p, own, cv) {
  const turn = cv.turn = (cv.turn || 0) + 1;   // trocou de carro antes de este chegar: vale o ultimo
  const look = tidyStreet(p.id, street.looks[own || p.id]), key = p.id + JSON.stringify(look); let done = drawn.get(key);
  if (!done) {
    await street.shop.open(); const src = await street.shop.body((CAR_OF[p.id] || CAR_OF['generic-i4'])[0]);
    done = document.createElement('canvas'); done.width = cv.width; done.height = cv.height; street.stamp(look, done, p.id, src, null); drawn.set(key, done);
  }
  if (cv.turn !== turn) return; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(done, 0, 0);
}
function paintCar() { if (street) drawCar(base, saved ? 'my:' + saved.id : null, els.carArt).catch(() => {}); }
const shifter = new Shifter($('#shifter'), setGear);
const catalog = new Catalog({
  engines: ENGINE_PROFILES,
  onPick: chooseEngine,
  onHear: async (p, done) => {
    if (!p) { audio.stopPreview(); return; }
    await boot();
    audio.preview(p, done);
  },
  /* o desenho do carro na lista, com a pintura que ele tem na rua */
  onArt: drawCar
});
const tablet = new Tablet({
  onParts: installParts,
  onLook: (look) => {
    if (saved) { saved.look = look; keepMine(); return; }
    if (Object.keys(look).length) looks[base.id] = look; else delete looks[base.id];
    try { localStorage.setItem('aparencia', JSON.stringify(looks)); } catch (_) { /* sem armazenamento */ }
  },
  onCompare: (original) => {
    if (!audio.ready) return;
    const p = original ? base : profile;
    audio.retune(p, { mix: { ...mix, turbo: mix.turbo || p.mix.turbo }, tune, ecu });
  },
  onSave: (name) => {
    const look = lookNow();
    if (saved && saved.name === name) Object.assign(saved, { base: base.id, setup, look });
    else { saved = { id: Date.now().toString(36), name, base: base.id, setup, look }; mine.push(saved); }
    keepMine(); applyProfileToUi();
  },
  onDelete: () => {
    mine = mine.filter((m) => m !== saved);
    saved = null; keepMine(); applyProfileToUi();
  },
  onToggle: (open) => { if (open && track) track.close(); }
});
track = new Track({
  audio, boot, tablet,
  tele: () => telemetry, sens: () => senders.v,
  engine: () => { const n = Object.keys(setup).length; return { id: saved ? 'my:' + saved.id : base.id, car: saved ? saved.name : base.car, spec: saved ? `${base.car}, ${base.spec}` : base.spec, parts: n ? `${n} ${n > 1 ? 'peças trocadas' : 'peça trocada'}` : 'original', setup, profile }; },
  start: () => { setIgnition(true); setStarter(true); starterAutoUntil = performance.now() + 4000; }
});
street = new Street({
  audio, boot, cluster, engines: ENGINE_PROFILES,
  base: () => base, setup: () => setup, profile: () => profile, key: () => (saved ? 'my:' + saved.id : base.id), tele: () => telemetry,
  gear: () => ctl.gear, setGear, install: installParts, pick: chooseEngine, catalog: () => catalog.show(), menu: () => title.show(), rumble: (a, b, ms) => pad.rumble(a, b, ms),
  start: () => { setIgnition(true); setStarter(true); starterAutoUntil = performance.now() + 4000; },
  closeOthers: () => { track.close(); tablet.toggle(false); }, left: () => { onResize(); paintCar(); }
});
$('#btn-street').addEventListener('click', () => street.toggle());
paintCar(); for (const q of [els.bovMode, els.remapMode, els.backfireMode]) segments(q);
title = new Title({
  shop: street.shop, boot: () => boot(),
  car: () => ({ engine: base.id, look: tidyStreet(base.id, street.looks[saved ? 'my:' + saved.id : base.id]), tip: tipOf(setup), name: saved ? saved.name : base.car, note: saved ? `${base.car}, ${base.spec}` : base.spec }),
  items: [
    { id: 'correr', name: 'Correr', note: 'A rua, os rachas e a polícia', load: () => street.toggle(true) },
    { id: 'garagem', name: 'Garagem', note: 'Pintura, vinil, rodas e kits do seu carro', load: () => street.toggle(true), go: () => street.tune() },
    { id: 'oficina', name: 'Oficina', note: 'O motor aberto: troque as peças e ouça a diferença', go: () => tablet.toggle(true) },
    { id: 'carros', name: 'Carros', note: `${ENGINE_PROFILES.length} motores, separados por marca`, stay: true, go: () => catalog.show() },
    { id: 'painel', name: 'Painel', note: 'Instrumentos, câmbio, dinamômetro e cronômetro' }
  ]
});
const mark = new Logo('tudo', 'Unlimited Speed, abrir o menu'); $('#btn-menu').append(mark.cv); $('#btn-menu').addEventListener('click', () => title.show());
applyProfileToUi();

/* ---------------- inicializacao do audio ---------------- */
let booting = null;
async function boot() {
  /* Depois de iniciado, NAO esperar o resume(): se o navegador segurar a
     promessa (aba sem gesto do usuario, por exemplo), todo controle que
     faz "await boot()" ficaria morto. Religar o contexto e um efeito
     colateral, nao um pre-requisito. */
  if (audio.ready) { audio.resume().catch(() => {}); return; }
  if (booting) return booting;
  booting = (async () => {
    try {
      await audio.init(profile);
      await audio.resume();
      audio.onTelemetry = (t) => {
        const held = track.tied; telemetry = t; track.feed(t); audio.tyres(t.burn || 0);
        // a alavanca acompanha o piloto; quando ele devolve o carro, e em neutro
        const g = track.tied ? t.gear : held ? -1 : ctl.gear;
        if (g !== ctl.gear) { ctl.gear = g; shifter.place(g); }
      };
      audio.onProcessorError = () => {
        title.fail('O processador de áudio parou. Recarregue a página (F5).');
      };
      audio.setMix(mix);
      audio.setTune(tune);
      audio.setEcu(ecu);
      audio.setConvolution(conv.wet);
      audio.setControls({ gear: ctl.gear, ignition: ctl.ignition, throttle: 0, brake: 0 });
    } catch (err) {
      title.fail(err.message);
      booting = null;
      throw err;
    }
  })();
  return booting;
}

/* ---------------- laco principal ---------------- */
let last = performance.now();
let lastStatus = '';

/** frase para leitores de tela; as luzes do painel dizem o mesmo a quem ve */
function statusText(t) {
  if (!t.ignition) return 'Ignição desligada';
  if (t.starter && !t.running) return 'Dando partida';
  if (t.stalled) return 'O motor morreu';
  return t.running ? 'Motor ligado' : 'Ignição ligada';
}

const br = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

function loop(now) {
  // o primeiro quadro pode vir com hora anterior a `last`: tempo negativo
  // empurrava os dois pedais ate o fundo
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;

  pad.poll(now);
  updateStarter(now);
  if (track.tied) { throttle.show(telemetry.foot || 0); brake.show(telemetry.brake || 0); } else { throttle.tick(dt); brake.tick(dt); }

  const t = telemetry;
  feel(t, now);
  const sens = senders.step(t, dt);
  title.frame(dt);
  if (!title.open && !street.open) { mark.speed(t.running ? 3 + 70 * (t.turbo ? t.rotor : t.rpm / profile.engine.limiterRpm * 0.5) : t.ignition ? 2 : 0); mark.frame(dt); }   // a turbina da marca gira com a do motor
  cluster.draw(t, sens);
  cabin.frame(t, sens);
  if (!street.open) scope.draw(audio.waveform());
  tablet.frame(t, dt);
  track.frame(now, dt);
  street.frame(now, dt, t);
  lamps.update(t, { preheat: t.ignition && !t.running && now < preheatUntil });
  // a fita de luz do seda de tela esquenta perto do corte
  els.trim.style.setProperty('--heat', Math.max(0, Math.min(1, t.rpm / profile.engine.limiterRpm * 1.6 - 0.55)).toFixed(2));
  const st = statusText(t);
  if (st !== lastStatus) { els.status.textContent = st; lastStatus = st; }

  const parts = [`${br(t.rpm)} rpm`, `${br(t.speed)} km/h`, `${br(t.torque)} Nm`,
    `${br(firingFrequency(profile, t.rpm))} ignições/s`, `embreagem ${br(t.clutch * 100)}%`];
  if (t.turbo) parts.push(`${br(t.boost, 2)} bar`, `turbo ${br(t.rotor * profile.turbo.rotorRpm / 1000)} mil rpm`);
  els.info.textContent = t.ignition ? parts.join('   ') : 'Ligue a ignição e segure a partida.';

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* gancho de depuracao: window.SIM.audio / .telemetria / .perfil */
window.SIM = {
  audio,
  ctl,
  throttle,
  brake,
  get telemetria() { return telemetry; },
  get perfil() { return profile; },
  senders, cabin, tablet,
  get pista() { return track; },
  get rua() { return street; },
  get titulo() { return title; }
};

const onResize = () => { cluster.resize(); scope.resize(); if (cabin.open) cabin.stage.resize(); };
window.addEventListener('resize', onResize);
onResize();
