/*
 * parts.js - o catalogo da oficina.
 *
 * Cada peca tem poucas opcoes com nome de gente; cada opcao e uma funcao
 * que mexe no perfil do motor. O usuario escolhe "abafador direto", e aqui
 * isso vira amortecimento, ganho e reflexao. Nada de numero tecnico na tela.
 *
 *   buildProfile(base, { abafador: 'direto', turbo: 'grande' }) -> perfil
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BLOWER = 1.42;   // quanto o compressor mecanico multiplica o torque

/** o que o motor de origem tem, para saber que opcoes fazem sentido */
export function traits(base) {
  const blower = base.whine.enabled && base.whine.kind === 'blower';
  const turbo = base.turbo.enabled;
  return {
    diesel: base.engine.fuel === 'diesel',
    rotary: base.engine.cycleDeg === 360,
    vee: base.cylinders.some((c) => c.bank === 1),
    merged: base.cylinders.some((c) => c.bank === 1) && base.exhaust.banks === 1,   // V com as bancadas num cano so
    turbo, blower,
    bridge: base.engine.cycleDeg === 360 && base.combustion.lopeVariance > 0.5,
    loud: base.exhaust.muffler.amount < 0.22,   // ja sai da caixa com o escape quase livre
    noCat: base.noCat,      // ja sai da caixa sem catalisador
    openAir: base.openAir   // e com a admissao aberta
  };
}

/** entorta a curva: multiplica por "low" em baixo giro e "high" em cima */
function bend(p, low, high) {
  const L = p.engine.limiterRpm;
  p.engine.torqueCurve = p.engine.torqueCurve.map(([r, t]) => {
    const x = clamp((r / L - 0.15) / 0.7, 0, 1);
    return [r, t * (low + (high - low) * x * x * (3 - 2 * x))];
  });
}
/* Voz do escape. Os motores saem calibrados por gravacao, cada um com o seu
   brilho; por isso as pecas empurram a partir dele, em vez de fixar valores.
   k > 1 abre, k < 1 fecha. */
function voice(p, k) {
  const x = p.exhaust;
  x.open = clamp(x.open * k + (k > 1 ? (k - 1) * 1.6 : 0), 0, 8);
  x.damping *= Math.sqrt(k); x.outletDamping *= Math.sqrt(k);
}
/** admissao mais presente: k vezes a de fabrica, e nunca menos que um minimo
    em relacao ao escape, para se ouvir em qualquer motor */
const breathe = (p, k, min) => { p.intake.gain = Math.min(6, Math.max(p.intake.gain * k, min * p.exhaust.gain, min * 0.8)); };
/** abaixa o carro inteiro, e nao so a ponteira: em alguns motores o que
    se ouve vem mais do bloco e da admissao do que do cano */
const hush = (p, k) => { p.exhaust.gain *= k; p.mechanical.blockGain *= Math.sqrt(k); p.intake.gain *= Math.sqrt(k); };
/** desigualdade entre cilindros: 0 = todos iguais, 1 = como veio, mais = rouco */
const uneven = (p, k) => { for (const c of p.cylinders) c.power = clamp(1 + ((c.power || 1) - 1) * k, 0.5, 1.5); };
const torque = (p, k) => { p.engine.torqueCurve = p.engine.torqueCurve.map(([r, t]) => [r, t * k]); };

/** veste o escape com a cor medida de uma peca: bark = ressonancias na boca,
    low/damp/open = grave, reflexo e agudo em relacao ao que o carro tinha */
const tone = (o) => (p) => {
  const x = p.exhaust; x.bark = [...x.bark, ...o.bark]; x.gain *= o.gain; x.open = clamp(x.open * o.open + (o.air || 0), 0, o.top || 8);
  x.radiationHp *= o.low; x.outletDamping *= o.damp; x.muffler.amount = clamp(o.fill ?? x.muffler.amount * (o.box ?? 1), 0, 0.95);
  p.mechanical.blockGain *= o.block ?? 0.75;   // com escape de verdade ele passa a frente do bloco
  p.backfire.level *= o.pop ?? 1; torque(p, o.nm || 1);
};
/** saidas que encurtam a linha: o cano nao chega ate a traseira */
const SIDE = { boomtube: 0.72, sidepipe: 0.70, zoomies: 0 };
const shorten = (p, k) => { p.exhaust.mainPipeLength = Math.max(0.6, p.exhaust.mainPipeLength * k); };
/** saida aberta dispensa catalisador e abafador: o volume que eles ja tinham
    devolvido nao se soma outra vez, e quem era muito abafado nao explode */
const freed = (p, base) => { const k = p.exhaust.gain / base.exhaust.gain; if (k > 1 && p.turbo.enabled === base.turbo.enabled) p.exhaust.gain *= k ** -0.65; p.exhaust.gain *= 1 - 0.6 * Math.max(0, base.exhaust.muffler.amount - 0.4); };
/** zoomies dispensam tudo que vem depois do cabecote */
const bare = (setup, what) => (setup && setup.ponteira === 'zoomies' ? `Com zoomies não há ${what}.` : null);

/** rotativo: quanto as faces do rotor diferem entre si */
const faces = (p, k) => { if (p.combustion.faces) p.combustion.faces = p.combustion.faces.map((f) => f.map((v) => clamp(1 + (v - 1) * k, 0.3, 1.9))); };

function setTurbo(p, base, o) {
  const L = p.engine.limiterRpm, tb = p.turbo, d = p.engine.fuel === 'diesel';
  const was = base.turbo.enabled ? base.turbo.exhaustTransmit : 1.45;
  Object.assign(tb, {
    enabled: true, spoolRpm: L * o.wake, fullRpm: L * o.full, torqueGain: d ? 1 + (o.gain - 1) * 1.15 : o.gain,
    maxBoost: d ? o.bar * 1.3 : o.bar, turbineLevel: 0.28, exhaustLp: d ? 1000 : 1700, exhaustTransmit: o.pass
  }, o.set);
  p.exhaust.gain *= clamp(was / o.pass, 0.7, 2.0) ** 0.8;
  if (!base.turbo.enabled) { tb.bovMode = d ? 'none' : 'valve'; tb.bovLevel = 0.75; tb.flutterLevel = 0.8; }
}
function noBoost(p, base) {
  if (base.turbo.enabled) p.exhaust.gain *= base.turbo.exhaustTransmit * 0.85;
  p.turbo.enabled = false; p.whine.enabled = false;
}

const FUELS = {
  original: { color: '#d99a3a', flame: [255, 150, 60] },
  premium: { color: '#e9c04c', flame: [255, 180, 90] },
  etanol: { color: '#8fcbe3', flame: [120, 175, 255] },
  corrida: { color: '#7fc07a', flame: [255, 226, 160] },
  diesel: { color: '#a8a04a', flame: [255, 120, 45] }
};
/* ---- receitas prontas. O que nao couber no motor e ignorado ---- */
export const PRESETS = [
  { id: 'rua', name: 'Rua esportiva', note: 'Mais voz e força, sem perder a lenta.', setup: { combustivel: 'premium', admissao: 'filtro', catalisador: 'esportivo', abafador: 'esportivo', ponteira: 'discreta', remap: 'borbulha' } },
  { id: 'discreto', name: 'Lobo em pele de cordeiro', note: 'Muita força, quase nenhum barulho.', setup: { turbo: 'pequeno', pistoes: 'forjado', combustivel: 'premium', abafador: 'silencioso' } },
  { id: 'drift', name: 'Drift', note: 'Turbo grande, giro solto e stututu a cada soltada.', setup: { turbo: 'grande', pistoes: 'forjado', comando: 'esportivo', admissao: 'filtro', catalisador: 'sem', abafador: 'esportivo', ponteira: 'canhao', remap: 'pops', volante: 'leve', cambio: 'curto', combustivel: 'etanol' } },
  { id: 'arrancada', name: 'Arrancada', note: 'Tudo pela força. A lenta que se vire.', setup: { turbo: 'grande', pistoes: 'giro', comando: 'bravo', admissao: 'filtro', coletor: 'curto', catalisador: 'sem', abafador: 'direto', escape: 'lateral', volante: 'leve', cambio: 'retos', combustivel: 'corrida' } },
  { id: 'aspirado', name: 'Aspirado de pista', note: 'Sem pressão: cornetas, giro alto e dentes retos.', setup: { turbo: 'nenhum', pistoes: 'giro', comando: 'bravo', admissao: 'cornetas', coletor: 'longo', catalisador: 'sem', abafador: 'direto', volante: 'leve', cambio: 'retos', combustivel: 'corrida' } },
  { id: 'muscle', name: 'Muscle', note: 'Compressor na correia, lenta engasgando e ronco borbulhante.', setup: { turbo: 'compressor', comando: 'bravo', coletor: 'desigual', catalisador: 'sem', abafador: 'camaras', ponteira: 'boomtube', escape: 'duplo', combustivel: 'premium' } }
];
export function presetsFor(base) {
  const t = traits(base);
  const cv = (setup) => peaks(dyno(buildProfile(base, setup))).cv;
  return PRESETS.filter((p) => !(t.diesel && (p.id === 'aspirado' || p.id === 'muscle')) && !((t.rotary || t.turbo) && p.id === 'muscle'))
    .map((p) => {
      const full = tidy(base, p.setup);
      if (p.id === 'aspirado' || !full.turbo) return { ...p, setup: full };
      // carro que ja vem com turbina melhor fica com a dele
      const { turbo, ...rest } = full, keep = tidy(base, rest);
      return { ...p, setup: cv(keep) > cv(full) ? keep : full };
    });
}

export const fuelLook = (base, setup) => FUELS[traits(base).diesel ? 'diesel' : setup.combustivel || 'original'];

/* Ordem de montagem: o turbo vem primeiro porque outras pecas dependem dele. */
export const PARTS = [
  {
    id: 'turbo', name: 'Turbo e compressor',
    options(t) {
      const o = [{ id: 'original', name: t.turbo ? 'Turbo original' : t.blower ? 'Compressor original' : 'Aspirado', note: t.turbo || t.blower ? 'Como sai da preparação de fábrica deste motor.' : 'Sem pressão: resposta imediata e som limpo.' }];
      if (t.turbo || t.blower) o.push({ id: 'nenhum', name: 'Sem pressão', note: 'Vira aspirado: perde força, ganha escape limpo e resposta.', apply: noBoost });
      o.push({
        id: 'pequeno', name: 'Turbo pequeno', note: 'Enche cedo e assobia agudo. Bom de rua.',
        apply(p, b) { noBoost(p, b); p.exhaust.gain = b.exhaust.gain; setTurbo(p, b, { wake: 0.25, full: 0.43, gain: 1.45, bar: 0.8, pass: 0.72, set: { count: 1, spoolTime: 0.5, coastTime: 1.0, rotorRpm: 175000, whistleHz: 11800, whistleLevel: 0.5, huffHz: 350, whooshLevel: 0.50, bovTime: 0.6, flutterTime: 1.2, flutterHz: 13, cooHz: 610 } }); }
      }, {
        id: 'grande', name: 'Turbo grande', note: 'Demora, depois empurra de uma vez. Sopro grosso e stututu forte.',
        apply(p, b) { noBoost(p, b); p.exhaust.gain = b.exhaust.gain; setTurbo(p, b, { wake: 0.40, full: 0.64, gain: 2.15, bar: 1.9, pass: 0.80, set: { count: 1, spoolTime: 1.1, coastTime: 1.9, rotorRpm: 115000, whistleHz: 8900, whistleLevel: 0.6, huffHz: 275, whooshLevel: 0.72, bovTime: 0.85, flutterTime: 1.6, flutterHz: 10.5, cooHz: 510 } }); }
      }, {
        id: 'duplo', name: 'Biturbo', note: 'Dois menores: enche no meio do caminho entre os outros dois.',
        apply(p, b) { noBoost(p, b); p.exhaust.gain = b.exhaust.gain; setTurbo(p, b, { wake: 0.29, full: 0.50, gain: 1.80, bar: 1.3, pass: 0.74, set: { count: 2, spoolTime: 0.72, coastTime: 1.4, rotorRpm: 150000, whistleHz: 10800, whistleLevel: 0.5, huffHz: 315, whooshLevel: 0.62, bovTime: 0.75, flutterTime: 1.4, flutterHz: 11.5, cooHz: 560 } }); }
      });
      if (!t.diesel && !t.rotary && !t.blower) {
        o.push({
          id: 'compressor', name: 'Compressor mecânico', note: 'Na correia: pressão na hora e aquele uivo que sobe com o giro.',
          apply(p, b) { noBoost(p, b); torque(p, BLOWER); Object.assign(p.whine, { enabled: true, kind: 'blower', order: 12.6, caseHz: 1050, level: 0.040, harmonics: [1, 0.62, 0.42, 0.24, 0.13, 0.07] }); }
        });
      }
      return o;
    },
    // a curva de um motor com compressor ja traz a pressao embutida
    before(p, base, pick) { if (traits(base).blower && pick !== 'original') torque(p, 1 / BLOWER); }
  },
  {
    id: 'combustivel', name: 'Combustível',
    options: (t) => (t.diesel
      ? [{ id: 'original', name: 'Diesel', note: 'Acende por compressão. Este motor só aceita diesel.' }]
      : [
        { id: 'original', name: 'Gasolina comum', note: 'O ponto de partida.' },
        { id: 'premium', name: 'Gasolina premium', note: 'Aguenta mais pressão: um pouco mais de força.', apply(p) { torque(p, 1.03); } },
        { id: 'etanol', name: 'Etanol', note: 'Queima mais fria e forte. Chama azulada, som mais seco, estala menos.', apply(p) { torque(p, 1.07); p.exhaust.gasSpeed *= 0.96; p.exhaust.damping *= 1.08; p.backfire.level *= 0.75; p.backfire.overrunChance *= 0.6; } },
        { id: 'corrida', name: 'Gasolina de corrida', note: 'A mais forte, e a que mais estoura no escape.', apply(p) { torque(p, 1.10); p.backfire.level *= 1.3; p.backfire.overrunChance = Math.min(0.5, p.backfire.overrunChance * 1.8); } }
      ])
  },
  {
    id: 'pistoes', name: 'Pistões e bielas', rotary: 'Rotores',
    options: (t) => [
      { id: 'original', name: 'Originais', note: 'Peso e limite de giro de fábrica.' },
      {
        id: 'forjado', name: 'Forjados', note: 'Aguentam mais pressão e um pouco mais de giro.',
        apply(p) {
          p.engine.limiterRpm = Math.round(p.engine.limiterRpm * 1.05 / 50) * 50; p.engine.inertia *= 0.92;
          if (p.turbo.enabled) { p.turbo.torqueGain = 1 + (p.turbo.torqueGain - 1) * 1.18; p.turbo.maxBoost *= 1.18; } else torque(p, 1.04);
          p.mechanical.tickLevel *= 1.15;
        }
      },
      {
        id: 'giro', name: 'Leves, de giro alto', note: t.diesel ? 'Corte mais alto, raro num diesel.' : 'Corte bem mais alto: a força muda para cima.',
        apply(p) {
          const k = t.diesel ? 1.10 : 1.14;
          p.engine.torqueCurve = p.engine.torqueCurve.map(([r, n]) => [r * k, n * 0.98]);
          p.engine.limiterRpm = Math.round(p.engine.limiterRpm * k / 50) * 50; p.engine.inertia *= 0.80;
        }
      }
    ]
  },
  {
    id: 'comando', name: 'Comando de válvulas', rotary: 'Janelas',
    options(t) {
      const cam = (id, name, note, o) => ({
        id, name, note,
        apply(p) {
          const c = p.combustion, e = p.engine;
          c.lopeVariance = o.lope; c.lopeMisfire = o.miss; e.idleHunt = o.hunt;
          e.idleRpm = Math.round(e.idleRpm + o.idle); c.exhaustOpenDeg = Math.min(e.cycleDeg * 0.42 + 0, c.exhaustOpenDeg + o.open);
          bend(p, o.low, o.high); p.intake.gain *= o.air;
        }
      });
      if (t.rotary) {
        return [
          { id: 'original', name: t.bridge ? 'Bridge port' : 'Janelas de rua', note: t.bridge ? 'O "brap brap" clássico na lenta.' : 'Como saiu da Mazda: lenta quase lisa.' },
          t.bridge
            ? { id: 'rua', name: 'Janelas de rua', note: 'Lenta lisa e mais força embaixo.', apply(p) { Object.assign(p.combustion, { lopeVariance: 0, lopeMisfire: 0 }); p.engine.idleHunt = 0.02; p.engine.idleRpm = 850; faces(p, 0.55); bend(p, 1.10, 0.92); } }
            : { id: 'bridge', name: 'Bridge port', note: 'O "brap brap" na lenta e mais fôlego em cima.', apply(p) { Object.assign(p.combustion, { lopeVariance: 0.95, lopeMisfire: 0.34 }); p.engine.idleHunt = 0.16; p.engine.idleRpm = 1150; p.combustion.exhaustOpenDeg += 11; faces(p, 1.2); bend(p, 0.90, 1.08); } },
          { id: 'bravo', name: 'Peripheral port', note: 'De pista: quase não tem lenta, e grita em cima.', apply(p) { Object.assign(p.combustion, { lopeVariance: 1.0, lopeMisfire: 0.45 }); p.engine.idleHunt = 0.2; p.engine.idleRpm = 1450; p.combustion.exhaustOpenDeg += 18; faces(p, 1.35); bend(p, 0.80, 1.12); } }
        ];
      }
      const o = [{ id: 'original', name: 'Original', note: 'Como veio neste motor.' }];
      if (t.diesel) {
        o.push({ id: 'esportivo', name: 'Esportivo', note: 'Respira melhor em cima. A lenta continua firme.', apply(p) { bend(p, 0.96, 1.09); p.combustion.exhaustOpenDeg += 8; } });
        return o;
      }
      o.push(cam('manso', 'Manso', 'Lenta lisa e força embaixo. Para rodar todo dia.', { lope: 0, miss: 0, hunt: 0, idle: 0, open: -8, low: 1.07, high: 0.94, air: 0.95 }));
      o.push(cam('esportivo', 'Esportivo', 'Lenta marcada e fôlego em cima.', { lope: 0.35, miss: 0.04, hunt: 0.07, idle: 60, open: 10, low: 0.95, high: 1.08, air: 1.08 }));
      o.push(cam('bravo', 'Bravo', 'O motor engasga na lenta: prap prap prap. Acorda no alto.', { lope: 0.62, miss: 0.12, hunt: 0.16, idle: 170, open: 24, low: 0.86, high: 1.15, air: 1.18 }));
      return o;
    }
  },
  {
    id: 'admissao', name: 'Admissão',
    options(t, setup) {
      const boost = boosted(t, setup);
      return [
        { id: 'original', name: t.openAir ? 'Original, já aberta' : 'Caixa original', note: 'Abafada e discreta.' },
        { id: 'filtro', name: 'Filtro esportivo', note: boost ? 'Deixa ouvir o turbo respirando.' : 'O motor passa a roncar também pela frente.', apply(p) { p.intake.airboxLp *= 1.6; breathe(p, 2.2, 0.75); p.turbo.whooshLevel *= 1.35; p.turbo.flutterLevel *= 1.25; torque(p, 1.02); } },
        {
          id: 'cornetas', name: 'Cornetas', note: 'Uma boca aberta por cilindro: rosna ao pisar.',
          off: boost ? 'Não combina com turbo nem compressor.' : t.rotary || t.diesel ? 'Não existe para este motor.' : null,
          apply(p) { p.intake.airboxLp = 4200; breathe(p, 3.4, 1.5); p.intake.hornHz *= 1.25; p.intake.hornQ *= 1.4; p.intake.plenumQ *= 0.6; bend(p, 0.99, 1.06); }
        }
      ];
    }
  },
  {
    id: 'coletor', name: 'Coletor de escape',
    options: () => {
      const run = (k) => (p) => { for (const c of p.cylinders) c.runner = clamp(c.runner * k, 0.14, 1.8); };
      return [
        { id: 'original', name: 'Original', note: 'Comprimentos de fábrica.' },
        { id: 'curto', name: 'Curto', note: 'Som mais agudo e nervoso, força em cima.', apply(p) { run(0.55)(p); p.exhaust.runnerDamping *= 1.3; voice(p, 1.15); bend(p, 0.97, 1.04); } },
        { id: 'longo', name: 'Longo, tubos iguais', note: 'Som cheio e afinado, força no meio.', apply(p) { const m = p.cylinders.reduce((q, c) => q + c.runner, 0) / p.cylinders.length; for (const c of p.cylinders) c.runner = clamp(m * (p.cylinders.length > 8 ? 1.2 : 1.5), 0.14, 1.8); uneven(p, 0.15); p.combustion.cylSpread *= 0.4; bend(p, 1.05, 1.0); } },
        { id: 'desigual', name: 'Tubos desiguais', note: 'Cada cilindro chega numa hora: ronco borbulhante.', apply(p) { p.cylinders.forEach((c, i) => { c.runner = clamp(c.runner * (i % 2 ? 1.75 : 0.62), 0.14, 1.8); c.power = clamp((c.power || 1) * (i % 2 ? 0.86 : 1.14), 0.5, 1.5); }); p.exhaust.cylinderReflection = Math.min(0.82, p.exhaust.cylinderReflection + 0.05); torque(p, 0.98); } }
      ];
    }
  },
  {
    id: 'catalisador', name: 'Catalisador',
    options: (t, setup) => (t.noCat
      ? [
        { id: 'original', name: 'Sem catalisador', note: 'Este motor já vem sem.' },
        { id: 'rua', name: 'De rua', note: 'Tira a aspereza e um pouco da força.', off: bare(setup, 'catalisador'), apply(p) { voice(p, 0.42); p.exhaust.gain *= 0.88; p.backfire.level *= 0.6; torque(p, 0.96); } }
      ]
      : [
        { id: 'original', name: 'Original', note: 'Filtra o agudo do escape.' },
        { id: 'esportivo', name: 'Esportivo', note: 'Passa mais gás e um pouco mais de voz.', off: bare(setup, 'catalisador'), apply(p) { voice(p, 1.3); p.exhaust.gain *= 1.07; torque(p, 1.02); } },
        { id: 'sem', name: 'Sem catalisador', note: 'Som cru e estouros mais fortes.', off: bare(setup, 'catalisador'), apply(p) { voice(p, 1.85); p.exhaust.gain *= 1.15; p.backfire.level *= 1.25; p.backfire.overrunChance = Math.min(0.5, p.backfire.overrunChance * 1.4); torque(p, 1.03); } }
      ])
  },
  {
    id: 'abafador', name: 'Abafador',
    /* CAMARAS E GLASSPACK sairam da mesma picape com os dois, gravada do mesmo
       lugar: a camara e oca em 230 a 450 Hz e tem um fio em 2 kHz; o
       glasspack tem mais grave de 60 a 90 Hz e o rasgado de 570 a 900. */
    options(t, setup) {
      const off = bare(setup, 'abafador'), muscle = [
        { id: 'camaras', group: 'Muscle', name: 'De câmaras', note: 'Estilo Flowmaster: chapas em V no lugar da lã. Ronco oco e grosso.', apply: tone({ bark: [[330, 0.9, 0.70], [2000, 1.0, 0.60]], gain: t.loud ? 0.90 : 1.10, open: 1.10, low: 1.15, damp: 1.10, fill: 0.36, block: 0.9, nm: 1.015 }) },
        { id: 'glasspack', group: 'Muscle', name: 'Glasspack', note: 'Estilo Cherry Bomb: tubo furado com lã em volta. Grave, com um rasgado por cima.', apply: tone({ bark: [[78, 1.0, 0.70], [700, 0.9, 0.70], [2000, 0.9, -0.45]], gain: t.loud ? 0.95 : 1.15, open: 1.20, low: 0.80, damp: 1.25, fill: 0.14, block: 0.9, pop: 1.1, nm: 1.025 }) }
      ];
      const mute = { id: 'silencioso', name: 'Silencioso', note: 'Para não acordar a rua.', apply(p) { const m = p.exhaust.muffler; m.amount = clamp(Math.max(0.88, m.amount * 1.15), 0, 0.95); m.damping *= 0.6; voice(p, 0.3); hush(p, 0.40); torque(p, 0.98); } };
      const free = { id: 'direto', name: 'Direto', note: 'Um cano e mais nada.', apply(p) { p.exhaust.muffler.amount = Math.min(p.exhaust.muffler.amount, 0.03); voice(p, 1.5); p.exhaust.outletReflection = Math.max(-0.72, p.exhaust.outletReflection - 0.05); p.exhaust.gain *= 1.22; torque(p, 1.035); } };
      const list = t.loud
        ? [
          { id: 'original', name: 'Original, já livre', note: 'Este sai de fábrica quase sem abafador.' }, mute,
          { id: 'rua', name: 'De rua', note: 'Fecha a garganta sem calar o motor.', apply(p) { const m = p.exhaust.muffler; m.amount = 0.55; m.damping *= 0.8; voice(p, 0.6); p.exhaust.gain *= 0.85; torque(p, 0.99); } }, free
        ]
        : [
          { id: 'original', name: 'Original', note: 'Como veio neste motor.' }, mute,
          { id: 'esportivo', name: 'Esportivo', note: 'Encorpado, sem gritar.', apply(p) { const m = p.exhaust.muffler; m.amount *= 0.5; m.damping *= 1.6; voice(p, 1.2); p.exhaust.gain *= 1.10; torque(p, 1.02); } }, free
        ];
      return [...list, ...muscle].map((o) => (off && o.id !== 'original' ? { ...o, off } : o));
    }
  },
  {
    /* JAPONESAS. A cor de cada uma saiu de quatro videos do mesmo canal, em seis em linha turbo parecidos: o que se copia e a DIFERENCA de
       uma para a outra, faixa por faixa, e nao o som do carro.
         canhao    grave de 60 a 90 Hz, oco em 400 e escura em cima
         pista     180 e 540 Hz, a mais clara
         abafada   so o grave de 90 Hz; o medio some
         discreta  cheia de 150 a 900 Hz, sem gritar */
    id: 'ponteira', name: 'Ponteira',
    options(t, setup) {
      const tip = tone, jp = 'Japonesas', us = 'Muscle', big = t.loud || t.vee, spun = boosted(t, setup || {}) && (setup?.turbo || 'original') !== 'compressor' && !(t.blower && !setup?.turbo);
      const also = (k, o) => (p, base) => { shorten(p, k); freed(p, base); tone(o)(p); };
      return [
        { id: 'original', name: 'De fábrica', note: 'O cano que veio no carro.' },
        { id: 'canhao', group: jp, name: 'Canhão N1', note: 'Boca enorme e reta: ronco grave e oco, de carro de drift.', apply: tip({ bark: [[64, 0.9, 1.15], [400, 1.2, 0.60], [1900, 0.5, -0.50]], gain: 1.12, open: 0.25, low: 0.62, damp: 0.85, box: 0.70, nm: 1.015 }) },
        { id: 'canhaofechado', group: jp, name: 'Canhão com silenciador', note: 'O mesmo canhão com o miolo parafusado na boca, para passar na rua.', apply: tip({ bark: [[70, 0.9, 0.55], [230, 1.0, 0.25], [700, 0.6, -0.45]], gain: 0.55, open: 0.12, low: 0.80, damp: 0.60, pop: 0.6, nm: 0.98 }) },
        { id: 'pista', group: jp, name: 'Esportiva de pista', note: 'Ponta dourada: médio rasgado, a mais clara de todas.', apply: tip({ bark: [[190, 1.1, 0.70], [540, 1.1, 1.05], [2700, 0.6, 1.60]], gain: t.loud || t.vee ? 0.52 : 0.78, open: 2.0, air: 1.6, low: 1.35, damp: 1.35, box: 0.75, nm: 1.015 }) },
        { id: 'abafada', group: jp, name: 'Canhão silencioso', note: 'Boca grande com miolo de lã: só o grave chega na rua.', apply: tip({ bark: [[92, 1.0, 0.80], [300, 0.5, -0.80], [1100, 0.5, -0.62]], gain: 0.76, open: 0.12, low: 0.80, damp: 0.75, pop: 0.7 }) },
        { id: 'discreta', group: jp, name: 'Discreta de aço', note: 'Encorpada e educada, para usar todo dia.', apply: tip({ bark: [[160, 0.9, 0.30], [320, 1.0, 0.70], [900, 0.8, 0.55], [2600, 0.7, 0.40]], gain: 0.70, open: 1.05, low: 1.0, damp: 1.0, pop: 0.85 }) },
        { id: 'boomtube', group: us, name: 'Boom tube', note: 'Boca larga e achatada saindo antes da roda, como na NASCAR: seco, aberto e alto.', apply: also(SIDE.boomtube, { bark: [[125, 1.0, 0.70], [340, 0.7, 0.60], [2900, 0.6, 2.20]], gain: big ? 0.54 : 0.62, open: 1.8, air: 1.0, top: 4.2, low: 1.20, damp: 1.35, fill: 0.03, pop: 1.25, nm: 1.03 }) },
        { id: 'sidepipe', group: us, name: 'Side pipes', note: 'Cano grosso correndo embaixo da porta, como no Cobra: grave cheio e batida marcada.', apply: also(SIDE.sidepipe, { bark: [[82, 0.9, 1.20], [132, 1.7, 1.90], [228, 1.3, -0.60], [520, 0.7, -0.30]], gain: big ? 0.84 : 1.0, open: 1.25, air: 0.3, low: 0.85, damp: 1.20, box: 0.45, pop: 1.15, nm: 1.02 }) },
        {
          id: 'zoomies', group: us, name: 'Zoomies', note: 'Um cano aberto por cilindro, de dragster: estala e não tem nada no caminho.',
          off: t.rotary ? 'Não existe para este motor.' : spun ? 'Não dá com turbo: ele precisa do gás de todos os cilindros.' : null,
          apply(p, base) {
            const x = p.exhaust; freed(p, base); x.zoomies = true; x.mainPipeLength = 0.35; x.bankSpread = 0.10; x.width = Math.max(x.width, 0.56);
            tone({ bark: [[140, 1.0, 0.60], [365, 1.6, 1.60], [560, 1.2, -0.25], [2800, 0.6, 2.40]], gain: big ? 0.48 : 0.70, open: 2.0, air: 1.4, top: 4.2, low: 1.30, damp: 1.6, fill: 0, pop: 1.4, nm: 1.02 })(p);
          }
        }
      ];
    }
  },
  {
    id: 'escape', name: 'Escapamento',
    options(t, setup) {
      const side = { id: 'lateral', name: 'Saída lateral', note: 'Cano curtinho saindo na porta: seco e alto.', off: setup && setup.ponteira in SIDE ? 'A ponteira escolhida já sai na lateral.' : null, apply(p) { p.exhaust.mainPipeLength = Math.max(0.7, p.exhaust.mainPipeLength * 0.42); p.exhaust.radiationHp *= 1.25; voice(p, 1.25); p.exhaust.gain *= 1.08; } };
      if (t.merged) {
        return [
          { id: 'original', name: 'Simples', note: 'As duas bancadas se juntam num cano só.' },
          { id: 'duplo', name: 'Duplo', note: 'Uma linha por bancada: cada lado ronca sozinho.', apply(p) { p.exhaust.banks = 2; p.exhaust.bankSpread = 0.10; p.exhaust.gain *= 1.4; torque(p, 1.02); } }, side
        ];
      }
      return t.vee
        ? [
          { id: 'original', name: 'Duplo', note: 'Uma linha por bancada: é daí que vem o ronco.' },
          { id: 'simples', name: 'Simples', note: 'As bancadas se juntam: perde o balanço, fica liso.', apply(p) { p.exhaust.banks = 1; p.exhaust.gain *= 0.9; torque(p, 0.98); } }, side
        ]
        : [
          { id: 'original', name: 'Simples', note: 'Uma linha só até a traseira.' },
          { id: 'duplo', name: 'Duplo', note: 'Metade dos cilindros em cada cano: mais rouco.', apply(p) { p.exhaust.banks = 2; p.exhaust.bankSpread = 0.16; p.exhaust.gain *= 1.45; p.cylinders.forEach((c, i) => { c.bank = i < p.cylinders.length / 2 ? 0 : 1; }); torque(p, 1.01); } }, side
        ];
    }
  },
  {
    id: 'remap', name: 'Remap da central',
    options: (t) => (t.diesel
      ? [{ id: 'original', name: 'De fábrica', note: 'Diesel não estala: não sobra gasolina no escape.' }]
      : [
        { id: 'original', name: 'De fábrica', note: 'Estala de vez em quando, sem desenho.' },
        { id: 'pops', name: 'Pops and bangs', note: 'Rajadas de estalos secos ao tirar o pé.', apply(p) { p.backfire.remap = 'pops'; torque(p, 1.05); } },
        { id: 'borbulha', name: 'Borbulhado', note: 'Um borbulho miúdo e grave por cima do ronco.', apply(p) { p.backfire.remap = 'borbulha'; torque(p, 1.05); } }
      ])
  },
  {
    id: 'volante', name: 'Volante do motor',
    options: () => [
      { id: 'original', name: 'Original', note: 'Pesado: gira macio e demora a cair.' },
      { id: 'leve', name: 'Leve', note: 'O giro sobe e desce num estalo.', apply(p) { p.engine.inertia *= 0.58; p.engine.idleHunt = Math.max(p.engine.idleHunt, 0.03); } }
    ]
  },
  {
    id: 'cambio', name: 'Câmbio',
    options: (t) => [
      { id: 'original', name: 'Original', note: 'Relação de fábrica.' },
      { id: 'curto', name: 'Relação curta', note: 'Arranca mais forte e troca mais.', apply(p) { p.drivetrain.finalDrive *= 1.22; p.drivetrain.shiftTime *= 0.8; } },
      { id: 'retos', name: 'Dentes retos', note: 'Troca seca e uivo de carro de corrida.', off: t.diesel && 'Não existe para este motor.', apply(p) { p.drivetrain.shiftTime = Math.min(0.10, p.drivetrain.shiftTime); const n = p.drivetrain.gearRatios.length; Object.assign(p.gearWhine, { enabled: true, level: 0.06, teeth: Array.from({ length: n }, (_, i) => Math.round(13 + 13 * i / Math.max(1, n - 1))) }); } }
    ].filter((o) => !(o.id === 'retos' && t.gearWhine))
  }
];

/** ha pressao no coletor com esta montagem? */
export function boosted(t, setup) {
  const pick = setup.turbo || 'original';
  return pick === 'original' ? t.turbo || t.blower : pick !== 'nenhum';
}

export function optionsOf(part, base, setup) { return part.options(traits(base), setup); }
export function chosen(part, base, setup) {
  const all = optionsOf(part, base, setup);
  return all.find((o) => o.id === setup[part.id] && !o.off) || all[0];
}
/** tira da montagem o que e original ou deixou de caber */
export function tidy(base, setup) {
  const out = {};
  for (const part of PARTS) {
    const o = chosen(part, base, { ...setup, ...out });
    if (o.id !== 'original') out[part.id] = o.id;
  }
  return out;
}

export function buildProfile(base, setup) {
  const p = structuredClone(base);
  for (const part of PARTS) {
    const o = chosen(part, base, setup);
    if (part.before) part.before(p, base, o.id);
    if (o.apply) o.apply(p, base);
  }
  // o que entrou novo precisa de um canal aberto na mesa de som
  const lift = 1.1 / p.mix.master;   // cada motor tem o seu volume geral; o que entra acompanha
  if (p.turbo.enabled && !p.mix.turbo) p.mix.turbo = Math.min(2, 0.55 * lift);
  if ((p.whine.enabled || p.gearWhine.enabled) && !p.mix.whine) p.mix.whine = Math.min(2, 0.75 * lift);
  // embreagem que segura a forca nova
  const peak = Math.max(...dyno(p).map((d) => d[2]));
  p.drivetrain.clutchCapacity = Math.max(p.drivetrain.clutchCapacity, peak * 1.45);
  return p;
}

/** curva no volante do motor: [rpm, cv, Nm], a plena carga */
export function dyno(p) {
  const e = p.engine, tb = p.turbo, c = e.torqueCurve, out = [];
  const at = (r) => {
    for (let i = 1; i < c.length; i++) if (r <= c[i][0]) return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (r - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
    return c[c.length - 1][1];
  };
  const step = e.limiterRpm > 3500 ? 100 : 50;
  for (let r = Math.ceil(e.idleRpm / step) * step; r <= e.limiterRpm; r += step) {
    const flow = tb.enabled ? clamp((r - tb.spoolRpm) / (tb.fullRpm - tb.spoolRpm), 0, 1) : 0;
    const drag = e.fric0 + e.fric1 * r + e.fric2 * r * r + e.pump * r * (e.fuel === 'diesel' ? 1.6 : 0.14);
    const nm = Math.max(0, at(r) * (1 + (tb.torqueGain - 1) * flow) - drag);
    out.push([r, nm * r * Math.PI / 30 / 735.5, nm]);
  }
  return out;
}
export const peaks = (curve) => {
  const cv = curve.reduce((a, b) => (b[1] > a[1] ? b : a)), nm = curve.reduce((a, b) => (b[2] > a[2] ? b : a));
  return { cv: cv[1], cvRpm: cv[0], nm: nm[2], nmRpm: nm[0] };
};
