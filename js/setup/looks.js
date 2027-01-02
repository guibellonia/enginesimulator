/*
 * looks.js - a cara do motor: acabamentos, cores e marcas de cada peca.
 *
 * So aparencia. Nada daqui muda o som: quem muda e a peca (parts.js).
 *
 *   FINISH   acabamentos: como a superficie reflete, e se aceita cor
 *   BRANDS   marcas. So o nome escrito, nas cores que cada uma costuma usar;
 *            nenhum logotipo e copiado
 *   AREAS    o que da para vestir, com os acabamentos e as marcas que cabem
 *   FACTORY  como cada carro sai de fabrica
 *
 * O que o usuario escolhe e { area: { m: acabamento, c: cor, b: marca, l: cor
 * das letras } }, e so o que ele mexeu fica guardado.
 */
const lin = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);

/* metal, aspereza, verniz, desenho, forca do desenho (ver stage.js) */
export const FINISH = {
  original: { name: 'De fábrica' },
  fundido: { name: 'Fundido', p: [0.95, 0.46, 0, 1, 0.36], c: '#bcbfc1' },
  polido: { name: 'Polido', p: [1, 0.11, 0, 0, 0], c: '#dfe1e3' },
  escovado: { name: 'Escovado', p: [1, 0.27, 0, 2, 1], c: '#cdcfd1' },
  cromado: { name: 'Cromado', p: [1, 0.045, 0, 0, 0], c: '#eceded' },
  inox: { name: 'Inox', p: [1, 0.19, 0, 0, 0], c: '#c6c1bb', heat: 1 },
  titanio: { name: 'Titânio queimado', p: [1, 0.22, 0, 5, 0.17], c: '#bdb5aa', heat: 1 },
  titanioliso: { name: 'Titânio escovado', p: [1, 0.29, 0, 2, 0.8], c: '#aaa49b' },
  carbono: { name: 'Fibra de carbono', p: [0.3, 0.34, 1, 3, 1], c: '#2b2d30' },
  pintado: { name: 'Tinta de motor', p: [0, 0.42, 0.45, 1, 0.16], c: '#a2231c', any: 1 },
  brilho: { name: 'Pintura brilhante', p: [0, 0.34, 1, 0, 0], c: '#a2231c', any: 1 },
  metalico: { name: 'Pintura metálica', p: [0.45, 0.36, 1, 6, 1], c: '#2d55a8', any: 1 },
  enrugado: { name: 'Pintura enrugada', p: [0, 0.52, 0.12, 4, 1], c: '#17181a', any: 1 },
  fosco: { name: 'Fosco', p: [0, 0.80, 0, 0, 0], c: '#1c1d1f', any: 1 },
  anodizado: { name: 'Anodizado', p: [1, 0.25, 0, 0, 0], c: '#2f5fd0', any: 1 },
  ceramica: { name: 'Cerâmica', p: [0.12, 0.60, 0, 1, 0.22], c: '#1d1e20', any: 1 },
  manta: { name: 'Manta dourada', p: [1, 0.17, 0, 7, 1], c: '#e3b34a' },
  ferro: { name: 'Ferro cru', p: [0.5, 0.56, 0, 1, 0.8], c: '#5d6164' },
  silicone: { name: 'Silicone', p: [0, 0.38, 0.15, 0, 0], c: '#1f49b8', any: 1 }
};
/** cores prontas para quem nao quer abrir o seletor */
export const SWATCHES = ['#c5281c', '#e2661b', '#e9b52b', '#3f9b46', '#17857f', '#2463c9', '#5b3aa6', '#c23a86', '#f0efec', '#8d9296', '#33363a', '#121315'];

/* ================= marcas =================
   f: letra. c: cor das letras. bg: cor da plaqueta, quando ela tem uma. */
const G = 'Bahnschrift, "Arial Narrow", sans-serif', H = 'Impact, "Arial Black", sans-serif', A = '"Arial Black", Arial, sans-serif', R = 'Georgia, "Times New Roman", serif', U = '"Segoe UI", Arial, sans-serif';
const B = (name, f = G, c = '#f2f2f0', o = {}) => ({ name, f, c, ...o });
export const BRANDS = {
  valvetronic: B('Valvetronic Designs', G, '#f2f2f0', { t: 'VALVETRONIC', s: 'DESIGNS', bg: '#111214' }), akrapovic: B('Akrapovič', U, '#e7e7e5', { t: 'AKRAPOVIČ', w: 700, bg: '#17181a' }), hks: B('HKS', A, '#f3f3f1', { i: 1, bg: '#1c1c78' }),
  greddy: B('GReddy', A, '#f3f3f1', { i: 1, bg: '#1b1c1e' }), tomei: B('Tomei', A, '#f3f3f1', { t: 'TOMEI', bg: '#c1121f' }), fujitsubo: B('Fujitsubo', G, '#f3f3f1', { t: 'FUJITSUBO', i: 1, bg: '#12357c' }), kakimoto: B('Kakimoto Racing', H, '#f3f3f1', { t: 'KAKIMOTO', s: 'RACING', bg: '#b01217' }),
  zigen: B('5Zigen', A, '#f3f3f1', { t: '5ZIGEN', i: 1, bg: '#0f5fb0' }), blitz: B('Blitz', A, '#f3f3f1', { t: 'BLITZ', i: 1, bg: '#0d3f9e' }), apexi: B("A'PEXi", A, '#f3f3f1', { i: 1, bg: '#22262b' }), invidia: B('Invidia', G, '#f3f3f1', { t: 'INVIDIA', bg: '#2b2d31' }),
  milltek: B('Milltek Sport', G, '#f3f3f1', { t: 'MILLTEK', s: 'SPORT', bg: '#b01217' }), remus: B('Remus', A, '#f3f3f1', { t: 'REMUS', bg: '#141517' }), capristo: B('Capristo', R, '#f3f3f1', { i: 1, bg: '#141517' }), ipe: B('iPE Innotech', G, '#f3f3f1', { t: 'iPE', s: 'INNOTECH', bg: '#a4161a' }),
  armytrix: B('Armytrix', H, '#f3f3f1', { t: 'ARMYTRIX', bg: '#17181a' }), eisenmann: B('Eisenmann', G, '#f3f3f1', { t: 'EISENMANN', bg: '#23262a' }), supersprint: B('Supersprint', G, '#f3f3f1', { i: 1, bg: '#a4161a' }), fi: B('Fi Exhaust', A, '#f3f3f1', { t: 'Fi', s: 'EXHAUST', i: 1, bg: '#141517' }),
  borla: B('Borla', A, '#f3f3f1', { t: 'BORLA', i: 1, bg: '#141517' }), magnaflow: B('MagnaFlow', G, '#f3f3f1', { t: 'MAGNAFLOW', i: 1, bg: '#17181a' }), corsa: B('Corsa', A, '#f3f3f1', { t: 'CORSA', i: 1, bg: '#a4161a' }), flowmaster: B('Flowmaster', H, '#f3f3f1', { t: 'FLOWMASTER', bg: '#a4161a' }),
  cherrybomb: B('Cherry Bomb', H, '#f3f3f1', { t: 'CHERRY BOMB' }), hooker: B('Hooker', H, '#f3f3f1', { t: 'HOOKER', bg: '#a4161a' }), kooks: B('Kooks', H, '#f3f3f1', { t: 'KOOKS', bg: '#141517' }), fullrace: B('Full-Race', A, '#f3f3f1', { t: 'FULL-RACE', bg: '#141517' }), mugen: B('Mugen', A, '#f3f3f1', { t: 'MUGEN', bg: '#a4161a' }),
  tubi: B('Tubi Style', R, '#f3f3f1', { t: 'TUBI', s: 'STYLE', bg: '#a4161a' }), ansa: B('ANSA Marmitte', A, '#f3f3f1', { t: 'ANSA', bg: '#c1121f' }), kline: B('Kline Innovation', G, '#f3f3f1', { t: 'KLINE', bg: '#141517' }), novitec: B('Novitec', G, '#f3f3f1', { t: 'NOVITEC', bg: '#22262b' }), larini: B('Larini Systems', R, '#f3f3f1', { t: 'LARINI', bg: '#12357c' }), kadron: B('Kadron', H, '#f3f3f1', { t: 'KADRON', bg: '#a4161a' }), burns: B('Burns Stainless', G, '#f3f3f1', { t: 'BURNS', s: 'STAINLESS', bg: '#141517' }),
  spoon: B('Spoon Sports', A, '#f3f3f1', { t: 'SPOON', s: 'SPORTS', bg: '#1360b0' }), nismo: B('Nismo', A, '#f3f3f1', { t: 'NISMO', i: 1, bg: '#a4161a' }), soul: B('SOUL', G, '#f3f3f1', { t: 'SOUL', bg: '#141517' }), fabspeed: B('Fabspeed', G, '#f3f3f1', { t: 'FABSPEED', bg: '#a4161a' }), jcr: B('JCR', A, '#f3f3f1', { i: 1, bg: '#141517' }),
  garrett: B('Garrett', A, '#f3f3f1', { t: 'GARRETT', bg: '#a4161a' }), borgwarner: B('BorgWarner', U, '#f3f3f1', { w: 700, bg: '#12468f' }), precision: B('Precision Turbo', H, '#f3f3f1', { t: 'PRECISION', s: 'TURBO', bg: '#141517' }), ihi: B('IHI', A, '#f3f3f1', { bg: '#12468f' }), kkk: B('KKK', A, '#f3f3f1', { bg: '#141517' }), holset: B('Holset', A, '#f3f3f1', { t: 'HOLSET', bg: '#a4161a' }),
  masterpower: B('Masterpower', H, '#f3f3f1', { t: 'MASTERPOWER', bg: '#a4161a' }), spa: B('SPA Turbo', A, '#f3f3f1', { t: 'SPA', s: 'TURBO', i: 1, bg: '#12468f' }), biagio: B('Biagio Turbos', G, '#f3f3f1', { t: 'BIAGIO', s: 'TURBOS', bg: '#141517' }), whipple: B('Whipple', H, '#f3f3f1', { t: 'WHIPPLE', bg: '#a4161a' }), vortech: B('Vortech', A, '#f3f3f1', { t: 'VORTECH', bg: '#141517' }), weiand: B('Weiand', H, '#f3f3f1', { t: 'WEIAND', bg: '#a4161a' }),
  turbosmart: B('Turbosmart', A, '#f3f3f1', { t: 'TURBOSMART', bg: '#a4161a' }), tial: B('TiAL', A, '#f3f3f1', { bg: '#141517' }), forge: B('Forge', G, '#f3f3f1', { t: 'FORGE', bg: '#12468f' }), mishimoto: B('Mishimoto', A, '#f3f3f1', { t: 'MISHIMOTO', bg: '#a4161a' }), wagner: B('Wagner Tuning', G, '#f3f3f1', { t: 'WAGNER', s: 'TUNING', bg: '#141517' }), arc: B('ARC', A, '#f3f3f1', { i: 1, bg: '#141517' }), csf: B('CSF', A, '#f3f3f1', { bg: '#a4161a' }),
  samco: B('Samco Sport', A, '#f3f3f1', { t: 'SAMCO', s: 'SPORT', i: 1 }), hps: B('HPS', A, '#f3f3f1'), vibrant: B('Vibrant', A, '#f3f3f1', { t: 'VIBRANT', bg: '#141517' }),
  kn: B('K&N', A, '#f3f3f1', { i: 1, bg: '#a4161a' }), bmc: B('BMC', A, '#f3f3f1', { i: 1, bg: '#a4161a' }), injen: B('Injen', A, '#f3f3f1', { t: 'INJEN', bg: '#141517' }), aem: B('AEM', A, '#f3f3f1', { i: 1, bg: '#a4161a' }), gruppem: B('GruppeM', G, '#f3f3f1', { t: 'GRUPPE M', bg: '#a4161a' }), eventuri: B('Eventuri', G, '#f3f3f1', { t: 'EVENTURI', bg: '#141517' }),
  holley: B('Holley', H, '#f3f3f1', { t: 'HOLLEY', bg: '#a4161a' }), edelbrock: B('Edelbrock', R, '#f3f3f1', { i: 1, w: 700, bg: '#a4161a' }), weber: B('Weber', A, '#f3f3f1', { t: 'WEBER' }),
  jun: B('JUN', A, '#f3f3f1', { bg: '#a4161a' }), crower: B('Crower', A, '#f3f3f1', { t: 'CROWER', bg: '#a4161a' }), compcams: B('COMP Cams', H, '#f3f3f1', { t: 'COMP CAMS', bg: '#a4161a' }), kelford: B('Kelford Cams', G, '#f3f3f1', { t: 'KELFORD', s: 'CAMS', bg: '#141517' }), schrick: B('Schrick', G, '#f3f3f1', { t: 'SCHRICK', bg: '#12468f' }), skunk2: B('Skunk2', A, '#f3f3f1', { t: 'SKUNK2', i: 1, bg: '#141517' }), toda: B('Toda Racing', A, '#f3f3f1', { t: 'TODA', s: 'RACING', bg: '#a4161a' }),
  carrillo: B('CP-Carrillo', A, '#f3f3f1', { t: 'CP-CARRILLO', bg: '#12468f' }), je: B('JE Pistons', A, '#f3f3f1', { t: 'JE', s: 'PISTONS', bg: '#a4161a' }), wiseco: B('Wiseco', A, '#f3f3f1', { t: 'WISECO', bg: '#a4161a' }), mahle: B('Mahle', A, '#f3f3f1', { t: 'MAHLE', bg: '#12468f' }), manley: B('Manley', A, '#f3f3f1', { t: 'MANLEY', bg: '#a4161a' }),
  exedy: B('Exedy', A, '#f3f3f1', { t: 'EXEDY', bg: '#a4161a' }), act: B('ACT', A, '#f3f3f1', { bg: '#a4161a' }), osgiken: B('OS Giken', A, '#f3f3f1', { t: 'OS GIKEN', bg: '#12468f' }), sachs: B('Sachs', A, '#f3f3f1', { t: 'SACHS', bg: '#12468f' }), ceramicpower: B('Ceramic Power', H, '#f3f3f1', { t: 'CERAMIC POWER', bg: '#a4161a' }),
  quaife: B('Quaife', A, '#f3f3f1', { t: 'QUAIFE', bg: '#a4161a' }), samsonas: B('Samsonas', G, '#f3f3f1', { t: 'SAMSONAS', bg: '#141517' }), ppg: B('PPG', A, '#f3f3f1', { bg: '#a4161a' }), getrag: B('Getrag', G, '#f3f3f1', { t: 'GETRAG', bg: '#12468f' }), tremec: B('Tremec', A, '#f3f3f1', { t: 'TREMEC', bg: '#a4161a' }), zf: B('ZF', A, '#f3f3f1', { bg: '#12468f' }),
  id: B('Injector Dynamics', G, '#f3f3f1', { t: 'INJECTOR', s: 'DYNAMICS', bg: '#a4161a' }), bosch: B('Bosch', A, '#f3f3f1', { t: 'BOSCH', bg: '#a4161a' }), aeromotive: B('Aeromotive', H, '#f3f3f1', { t: 'AEROMOTIVE', bg: '#a4161a' }), radium: B('Radium', G, '#f3f3f1', { t: 'RADIUM', bg: '#141517' }),
  fueltech: B('FuelTech', A, '#f3f3f1', { t: 'FUELTECH', i: 1, bg: '#a4161a' }), haltech: B('Haltech', A, '#1b1c1e', { t: 'HALTECH', bg: '#efb71c' }), motec: B('MoTeC', A, '#f3f3f1', { i: 1, bg: '#a4161a' }), link: B('Link ECU', G, '#f3f3f1', { t: 'LINK', bg: '#a4161a' }), cobb: B('COBB', A, '#f3f3f1', { bg: '#12468f' }), hondata: B('Hondata', A, '#f3f3f1', { t: 'HONDATA', bg: '#141517' }), pandoo: B('Pandoo', A, '#f3f3f1', { t: 'PANDOO', bg: '#12468f' }), injepro: B('InjePro', A, '#f3f3f1', { t: 'INJEPRO', bg: '#a4161a' }),
  ngk: B('NGK', A, '#f3f3f1', { bg: '#a4161a' }), denso: B('Denso', A, '#f3f3f1', { t: 'DENSO', bg: '#a4161a' }), msd: B('MSD', A, '#f3f3f1', { bg: '#a4161a' }), okada: B('Okada Projects', G, '#f3f3f1', { t: 'OKADA', s: 'PROJECTS', bg: '#12468f' }), splitfire: B('Splitfire', A, '#f3f3f1', { t: 'SPLITFIRE', bg: '#12468f' }),
  gates: B('Gates', A, '#f3f3f1', { t: 'GATES', bg: '#a4161a' }), ati: B('ATI Damper', A, '#f3f3f1', { t: 'ATI', bg: '#a4161a' }), fluidampr: B('Fluidampr', G, '#f3f3f1', { t: 'FLUIDAMPR', bg: '#141517' }), hjs: B('HJS', A, '#f3f3f1', { bg: '#12468f' }), gesi: B('GESI', A, '#f3f3f1', { bg: '#141517' })
};

/* ================= areas =================
   main: material que recebe o acabamento. fit: o que a marca costuma trazer
   (acabamento, cor), usado enquanto o usuario nao escolhe outro. */
const METAL = ['escovado', 'polido', 'cromado', 'titanio', 'titanioliso', 'carbono'], PAINT = ['pintado', 'brilho', 'metalico', 'enrugado', 'fosco'];
export const AREAS = [
  { id: 'bloco', name: 'Bloco e cárter', main: ['bloco', 'carter'], fin: ['fundido', 'polido', 'ferro', ...PAINT] },
  { id: 'tampa', name: 'Tampas de válvulas', main: ['tampa'], fin: ['fundido', 'polido', 'escovado', 'cromado', 'carbono', 'anodizado', ...PAINT], brands: ['hks', 'tomei', 'greddy', 'mugen', 'spoon', 'nismo', 'jun', 'toda', 'edelbrock', 'holley'], text: true },
  { id: 'ignicao', name: 'Bobinas e velas', main: ['bobina'], fin: ['fosco', 'brilho', 'anodizado', 'polido'], brands: ['ngk', 'denso', 'bosch', 'msd', 'okada', 'splitfire', 'hks'], fit: { okada: ['anodizado', '#2f5fd0'], msd: ['brilho', '#b3201a'], splitfire: ['brilho', '#2463c9'], hks: ['anodizado', '#5b3aa6'] }, off: (t) => (t.diesel ? 'Diesel não tem vela.' : null) },
  { id: 'polias', name: 'Polias e correias', main: ['polia'], fin: ['escovado', 'polido', 'anodizado', 'fosco'], brands: ['gates', 'ati', 'fluidampr', 'hks', 'greddy'], fit: { hks: ['anodizado', '#5b3aa6'], greddy: ['anodizado', '#2463c9'], ati: ['fosco', '#16171a'] } },
  { id: 'comando', name: 'Comando', main: ['polcam'], fin: ['anodizado', 'polido', 'escovado', 'fosco'], brands: ['hks', 'tomei', 'greddy', 'jun', 'crower', 'compcams', 'kelford', 'schrick', 'skunk2', 'toda'], fit: { hks: ['anodizado', '#5b3aa6'], tomei: ['anodizado', '#c5281c'], greddy: ['anodizado', '#2463c9'], skunk2: ['anodizado', '#2463c9'], jun: ['anodizado', '#c5281c'], toda: ['anodizado', '#e9b52b'] } },
  { id: 'pistoes', name: 'Pistões e bielas', main: ['pistao'], fin: ['polido', 'fundido', 'ceramica', 'anodizado'], brands: ['carrillo', 'je', 'wiseco', 'mahle', 'manley', 'hks', 'tomei'], fit: { mahle: ['ceramica', '#2b2d31'], carrillo: ['polido'] } },
  { id: 'admissao', name: 'Coletor de admissão e filtro', main: ['plenum'], also: ['filtro'], fin: ['fundido', 'polido', 'escovado', 'carbono', 'anodizado', ...PAINT], brands: ['kn', 'hks', 'apexi', 'bmc', 'injen', 'aem', 'gruppem', 'eventuri', 'blitz', 'greddy', 'holley', 'edelbrock', 'weber'], filter: { kn: '#b3201a', hks: '#3f9b46', apexi: '#8d9296', bmc: '#c5281c', injen: '#2463c9', aem: '#8d9296', gruppem: '#b3201a', eventuri: '#b3201a', blitz: '#2463c9', greddy: '#3f9b46', holley: '#b3201a', edelbrock: '#b3201a', weber: '#8d9296' }, fit: { gruppem: ['carbono'], eventuri: ['carbono'], edelbrock: ['polido'], holley: ['fosco', '#1c1d1f'] } },
  { id: 'coletor', name: 'Coletor de escape', main: ['coletor'], fin: ['inox', 'titanio', 'polido', 'ceramica', 'ferro', 'manta'], brands: ['tomei', 'hks', 'greddy', 'fullrace', 'kooks', 'hooker', 'akrapovic', 'soul', 'fabspeed', 'jcr', 'supersprint', 'kline', 'burns', 'larini', 'mugen'], fit: { tomei: ['titanio'], akrapovic: ['titanio'], jcr: ['titanio'], hooker: ['ceramica', '#1d1e20'] } },
  { id: 'turbo', name: 'Turbo e compressor', main: ['turbofrio'], fin: ['fundido', 'polido', 'cromado', 'anodizado', 'pintado', 'enrugado', 'ceramica'], brands: ['garrett', 'borgwarner', 'hks', 'greddy', 'precision', 'ihi', 'kkk', 'holset', 'masterpower', 'spa', 'biagio', 'whipple', 'vortech', 'weiand'], fit: { precision: ['polido'], whipple: ['enrugado', '#17181a'], weiand: ['polido'] }, need: 'boost' },
  { id: 'alivio', name: 'Válvula de alívio', main: ['alivio'], fin: ['anodizado', 'polido', 'fosco'], brands: ['hks', 'turbosmart', 'tial', 'greddy', 'blitz', 'forge', 'spa'], fit: { hks: ['polido'], turbosmart: ['anodizado', '#c5281c'], tial: ['anodizado', '#2463c9'], greddy: ['polido'], blitz: ['anodizado', '#2463c9'], forge: ['anodizado', '#2463c9'], spa: ['anodizado', '#e9b52b'] }, need: 'turbo' },
  { id: 'intercooler', name: 'Intercooler', main: ['tanque'], fin: ['fundido', 'polido', 'escovado', 'fosco', 'brilho'], brands: ['hks', 'greddy', 'mishimoto', 'garrett', 'wagner', 'arc', 'csf', 'blitz', 'apexi', 'spa'], fit: { mishimoto: ['fosco', '#16171a'], wagner: ['fosco', '#16171a'], arc: ['polido'] }, need: 'turbo' },
  { id: 'mangueiras', name: 'Mangueiras e tubos', main: ['manga'], also: ['pressao'], fin: ['silicone', 'fosco'], brands: ['samco', 'mishimoto', 'hps', 'vibrant', 'forge', 'hks'], fit: { samco: ['silicone', '#2463c9'], mishimoto: ['silicone', '#121315'], hps: ['silicone', '#121315'], vibrant: ['silicone', '#33363a'], forge: ['silicone', '#2463c9'], hks: ['silicone', '#5b3aa6'] }, need: 'turbo' },
  { id: 'catalisador', name: 'Catalisador', main: ['catalisador'], fin: ['inox', 'escovado', 'titanio', 'ceramica'], brands: ['hjs', 'gesi', 'magnaflow', 'hks', 'akrapovic', 'soul', 'fabspeed'], fit: { akrapovic: ['titanio'] } },
  { id: 'abafador', name: 'Abafador', main: ['abafador'], also: ['linha'], fin: ['inox', 'escovado', 'polido', 'titanio', 'titanioliso', 'carbono', 'ceramica', 'pintado'], brands: ['valvetronic', 'akrapovic', 'hks', 'greddy', 'tomei', 'fujitsubo', 'kakimoto', 'zigen', 'blitz', 'apexi', 'invidia', 'milltek', 'remus', 'capristo', 'ipe', 'armytrix', 'eisenmann', 'supersprint', 'fi', 'borla', 'magnaflow', 'corsa', 'flowmaster', 'cherrybomb', 'fabspeed', 'soul', 'jcr', 'tubi', 'kline', 'novitec', 'larini', 'ansa', 'kadron'],
    fit: { valvetronic: ['escovado'], akrapovic: ['titanioliso'], tomei: ['titanio'], hks: ['polido'], jcr: ['titanio'], flowmaster: ['pintado', '#5d6164'], cherrybomb: ['pintado', '#b3201a'], capristo: ['titanioliso'], ipe: ['escovado'], armytrix: ['escovado'], fi: ['escovado'], borla: ['polido'], magnaflow: ['polido'], corsa: ['polido'] } },
  { id: 'ponteira', name: 'Ponteira', main: ['ponteira'], fin: ['cromado', 'polido', 'escovado', 'titanio', 'carbono', 'anodizado', 'fosco'], brands: ['valvetronic', 'akrapovic', 'hks', 'greddy', 'tomei', 'fujitsubo', 'kakimoto', 'zigen', 'blitz', 'apexi', 'invidia', 'milltek', 'remus', 'capristo', 'ipe', 'armytrix', 'eisenmann', 'supersprint', 'fi', 'borla', 'corsa', 'jcr', 'tubi', 'kline', 'novitec', 'larini', 'ansa', 'kadron'],
    fit: { valvetronic: ['titanio'], akrapovic: ['carbono'], hks: ['titanio'], tomei: ['titanio'], greddy: ['polido'], fujitsubo: ['polido'], kakimoto: ['polido'], zigen: ['anodizado', '#c79a2c'], jcr: ['titanio'], fi: ['fosco', '#16171a'], armytrix: ['titanio'], ipe: ['titanio'], invidia: ['titanio'] } },
  { id: 'combustivel', name: 'Flauta e bicos', main: ['flauta'], fin: ['anodizado', 'polido', 'escovado', 'fosco'], brands: ['id', 'bosch', 'aeromotive', 'radium', 'fueltech', 'hks', 'greddy'], fit: { aeromotive: ['anodizado', '#c5281c'], radium: ['anodizado', '#33363a'], id: ['anodizado', '#c5281c'], fueltech: ['anodizado', '#c5281c'], hks: ['anodizado', '#5b3aa6'] } },
  { id: 'remap', name: 'Central', main: ['central'], fin: ['fosco', 'anodizado', 'escovado', 'carbono'], brands: ['fueltech', 'haltech', 'motec', 'aem', 'link', 'hks', 'apexi', 'cobb', 'hondata', 'pandoo', 'injepro', 'bosch'], fit: { motec: ['anodizado', '#33363a'], hks: ['anodizado', '#5b3aa6'], apexi: ['anodizado', '#8d9296'] } },
  { id: 'volante', name: 'Volante e embreagem', main: ['embreagem'], fin: ['ferro', 'polido', 'anodizado', 'brilho'], brands: ['exedy', 'act', 'osgiken', 'sachs', 'ceramicpower', 'hks'], fit: { exedy: ['brilho', '#c5281c'], act: ['brilho', '#121315'], osgiken: ['anodizado', '#e9b52b'], hks: ['anodizado', '#5b3aa6'], ceramicpower: ['brilho', '#e2661b'] } },
  { id: 'cambio', name: 'Caixa de câmbio', main: ['caixa'], fin: ['fundido', 'polido', 'ferro', ...PAINT], brands: ['quaife', 'samsonas', 'ppg', 'getrag', 'tremec', 'zf', 'osgiken'] }
];
export const areaOf = (id) => AREAS.find((a) => a.id === id);

/* ================= como sai de fabrica =================
   mec: dohc (dois comandos por cabecote), sohc (um) ou ohv (varetas).
   air: refrigerado a ar. itb: uma borboleta por cilindro. Cada area: [acabamento, cor, letreiro] */
const K = '#17181a', GR = '#8d9296', RED = '#a81f1a';
const cast = { bloco: ['fundido'], tampa: ['fundido'] };
export const FACTORY = {
  'generic-i4': { ...cast, tampa: ['enrugado', K, '16 VÁLVULAS'] }, '2jz-gte': { bloco: ['ferro'], tampa: ['fundido', 0, 'TOYOTA TWIN CAM 24'] }, '1jz-gte': { bloco: ['ferro'], tampa: ['enrugado', K, 'TOYOTA TWIN CAM 24'] },
  'corvette-v8-cam': { mec: 'ohv', bloco: ['fundido'], tampa: ['enrugado', RED, 'CORVETTE'] }, 'mustang-v8-turbo': { bloco: ['fundido'], tampa: ['enrugado', '#1c3f8f', 'POWERED BY FORD'] },
  'vw-20-tdi': { bloco: ['ferro'], tampa: ['fosco', K, 'TDI'] }, 'cummins-6bt': { mec: 'ohv', bloco: ['pintado', '#8f8876'], tampa: ['pintado', '#8f8876', 'CUMMINS TURBO'] }, 'mb-om352': { mec: 'ohv', bloco: ['pintado', '#5c7387'], tampa: ['pintado', '#5c7387', 'MERCEDES-BENZ'] }, 'scania-v8': { mec: 'ohv', bloco: ['pintado', '#a9adb0'], tampa: ['pintado', '#c03a1c', 'SCANIA V8'] },
  'mw-m3-gtr': { itb: 1, bloco: ['fundido'], tampa: ['carbono', 0, 'BMW MOTORSPORT'] }, 'mw-mustang-sc': { bloco: ['fundido'], tampa: ['enrugado', K, 'POWERED BY FORD'] }, 'mw-supra-800': { bloco: ['pintado', '#23262a'], tampa: ['brilho', '#d56a16', 'TOYOTA TWIN CAM 24'] }, 'mw-evo-8': { bloco: ['ferro'], tampa: ['enrugado', RED, 'DOHC 16V TURBO'] }, 'mw-rx7-bridge': { bloco: ['fundido'] }, 'mw-gallardo-v10': { bloco: ['fundido'], tampa: ['enrugado', K, 'LAMBORGHINI'] },
  'vf-skyline-r34': { itb: 1, bloco: ['ferro'], tampa: ['enrugado', RED, 'NISSAN TWIN CAM 24'] }, 'vf-supra-brian': { bloco: ['ferro'], tampa: ['polido', 0, 'TOYOTA TWIN CAM 24'] }, 'vf-charger-toretto': { mec: 'ohv', bloco: ['pintado', '#c4501a'], tampa: ['cromado', 0, '426 HEMI'] }, 'vf-s2000-suki': { bloco: ['fundido'], tampa: ['enrugado', RED, 'HONDA VTEC'] }, 'vf-nsx-mia': { bloco: ['fundido'], tampa: ['enrugado', RED, 'HONDA VTEC'] },
  'u2-350z-rachel': { bloco: ['fundido'], tampa: ['fosco', K, 'NISSAN 3.5'] }, 'u2-g35': { bloco: ['fundido'], tampa: ['fosco', K, 'INFINITI'] }, 'cb-db9-wolf': { bloco: ['fundido'], tampa: ['enrugado', GR, 'ASTON MARTIN'] }, 'cb-rx7-kenji': { bloco: ['fundido'] }, 'cb-charger-angie': { mec: 'ohv', bloco: ['pintado', '#c4501a'], tampa: ['pintado', '#c4501a', '440 MAGNUM'] }, 'cb-lemans-darius': { bloco: ['fundido'], tampa: ['carbono', 0, 'AUDI'] }, 'cb-corvette-cross': { mec: 'ohv', bloco: ['fundido'], tampa: ['enrugado', RED, 'CORVETTE 7.0'] },
  'gm-vectra-8v': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', 'GM 2.0 MPFI'] }, 'gm-vectra-16v': { bloco: ['ferro'], tampa: ['enrugado', K, 'DOHC 16V'] }, 'gm-vectra-v6': { bloco: ['ferro'], tampa: ['enrugado', K, 'V6 24V'] }, 'golf-vr6': { bloco: ['ferro'], tampa: ['fosco', K, 'VR6'] }, 'ap-chevette': { mec: 'sohc', bloco: ['ferro'], tampa: ['brilho', RED, 'AP TURBO'] }, 'alfa-busso': { bloco: ['fundido'], tampa: ['fundido', 0, 'ALFA ROMEO'] },
  'gm-opala-41': { mec: 'ohv', bloco: ['pintado', '#c8742a'], tampa: ['pintado', '#c8742a', 'CHEVROLET'] }, 'gm-opala-diplomata': { mec: 'ohv', bloco: ['pintado', '#1f2226'], tampa: ['cromado', 0, 'CHEVROLET 250-S'] }, 'gm-omega-30': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', '3.0i'] }, 'gm-omega-41': { mec: 'ohv', bloco: ['ferro'], tampa: ['fosco', K, '4.1i'] },
  'gm-kadett-gsi': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', 'GM 2.0 MPFI'] }, 'gm-astra-8v': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', 'GM 2.0 MPFI'] }, 'gm-astra-gsi': { bloco: ['ferro'], tampa: ['enrugado', RED, 'DOHC 16V'] }, 'gm-chevette-14': { mec: 'sohc', bloco: ['ferro'], tampa: ['pintado', '#c8742a', 'CHEVROLET'] }, 'gm-corsa-10': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', 'GM 1.0 MPFI'] }, 'gm-corsa-16': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', '#33363a', 'GM 1.6 MPFI'] }, 'gm-corsa-18': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', K, 'GM 1.8'] },
  'vw-gol-gti': { mec: 'sohc', bloco: ['ferro'], tampa: ['fundido', 0, 'AP 2000i'] }, 'vw-voyage-ap': { mec: 'sohc', bloco: ['ferro'], tampa: ['fundido', 0, 'AP 1800'] }, 'vw-voyage-16': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', K, '1.6 TOTAL FLEX'] }, 'vw-santana-20': { mec: 'sohc', bloco: ['ferro'], tampa: ['fundido', 0, 'AP 2000'] }, 'vw-golf-18t': { bloco: ['ferro'], tampa: ['fosco', K, '1.8 20V TURBO'] },
  'fiat-uno-turbo': { mec: 'sohc', bloco: ['ferro'], tampa: ['enrugado', RED, 'TURBO i.e.'] }, 'fiat-uno-fire': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', K, 'FIRE FLEX'] }, 'fiat-palio-18r': { mec: 'sohc', bloco: ['ferro'], tampa: ['fosco', RED, '1.8 R'] }, 'fiat-marea-turbo': { bloco: ['ferro'], tampa: ['enrugado', RED, 'FIAT 20V TURBO'] },
  'ford-maverick-302': { mec: 'ohv', bloco: ['pintado', '#1f4fa0'], tampa: ['cromado', 0, 'FORD 302'] }, 'ford-xr3-cht': { mec: 'ohv', bloco: ['ferro'], tampa: ['pintado', '#1f4fa0', 'FORD CHT'] }, 'ford-f1000-mwm': { mec: 'ohv', bloco: ['pintado', '#3f6b57'], tampa: ['pintado', '#3f6b57', 'MWM'] }, 'honda-civic-15t': { bloco: ['fundido'], tampa: ['fosco', K, 'EARTH DREAMS'] }, 'vw-jetta-gli': { bloco: ['ferro'], tampa: ['fosco', K, '2.0 TSI'] }, 'vw-up-tsi': { bloco: ['fundido'], tampa: ['fosco', K, '1.0 TSI'] }, 'gm-cruze-14t': { bloco: ['fundido'], tampa: ['fosco', K, 'ECOTEC TURBO'] }, 'gm-cruze-sport6': { bloco: ['fundido'], tampa: ['fosco', K, 'ECOTEC TURBO'] }, 'fiat-punto-tjet': { bloco: ['ferro'], tampa: ['enrugado', RED, 'T-JET 16V'] },
  'gtr-r35': { bloco: ['fundido'], tampa: ['enrugado', RED, 'NISSAN'] }, 'murcielago-lp640': { bloco: ['fundido'], tampa: ['enrugado', GR, 'LAMBORGHINI'] }, 'mclaren-f1': { itb: 1, bloco: ['fundido'], tampa: ['enrugado', K, 'BMW M POWER'], coletor: ['titanio'] }, 'ferrari-599': { bloco: ['fundido'], tampa: ['enrugado', RED, 'FERRARI'] },
  'bmw-m3-e30': { itb: 1, bloco: ['ferro'], tampa: ['enrugado', '#5a5d60', 'BMW M POWER'] }, 'bmw-m3-e46': { itb: 1, bloco: ['ferro'], tampa: ['enrugado', K, 'BMW M POWER'] }, 'bmw-m5-e60': { itb: 1, bloco: ['fundido'], tampa: ['enrugado', K, 'BMW M POWER'] }, 'bmw-m5-f90': { bloco: ['fundido'], tampa: ['fosco', K, 'M TWINPOWER TURBO'] }, 'bmw-m3-g80': { bloco: ['fundido'], tampa: ['fosco', K, 'M TWINPOWER TURBO'] },
  'porsche-boxster-s': { bloco: ['fundido'], tampa: ['fosco', '#2c2e31', 'PORSCHE'] }, 'mw-cayman-baron': { bloco: ['fundido'], tampa: ['fosco', '#2c2e31', 'PORSCHE'] }, 'porsche-930-turbo': { air: 1, mec: 'sohc', bloco: ['fundido'], tampa: ['fundido', 0, 'PORSCHE'], admissao: ['fundido'] }, 'porsche-gt3-rs': { itb: 1, bloco: ['fundido'], tampa: ['enrugado', K, 'PORSCHE'] }, 'porsche-992-gt3-rs': { itb: 1, bloco: ['fundido'], tampa: ['enrugado', K, 'PORSCHE'], coletor: ['titanio'], abafador: ['titanioliso'], ponteira: ['titanio'] }, 'porsche-gt2-rs': { bloco: ['fundido'], tampa: ['enrugado', RED, 'PORSCHE'] }, 'porsche-carrera-gt': { bloco: ['fundido'], tampa: ['carbono', 0, 'CARRERA GT'] }, 'porsche-918': { bloco: ['fundido'], tampa: ['carbono', 0, '918 SPYDER'] }
};

/* ================= materiais da cena =================
   Cada linha e um material. Os que uma area veste comecam com o de fabrica. */
const M = (c, metal, rough, coat = 0, pat = 0, k = 0, c2 = [0, 0, 0], burn = 0) => [...(typeof c === 'string' ? lin(c) : c), metal, rough, coat, pat, k, ...c2, burn];
const BASE = {
  nada: M('#808080', 0, 0.5), bloco: M('#bcbfc1', 0.95, 0.46, 0, 1, 0.36), carter: M('#b4b7ba', 0.95, 0.44, 0, 1, 0.32), cabecote: M('#c3c6c8', 0.95, 0.42, 0, 1, 0.32), tampa: M('#17181a', 0, 0.52, 0.12, 4, 1), corte: M([0.50, 0.030, 0.022], 0, 0.34, 0.25), poco: M([0.018, 0.020, 0.022], 0, 0.9),
  aco: M('#bfc1c3', 1, 0.27), cromo: M('#e6e7e8', 1, 0.07), alu: M('#d6d8da', 1, 0.24), latao: M('#dcc07a', 1, 0.24), ouro: M('#e8c574', 1, 0.16), preto: M([0.016, 0.017, 0.019], 0, 0.42), escuro: M([0.085, 0.09, 0.095], 0.8, 0.42), junta: M([0.05, 0.052, 0.055], 0.3, 0.6), borracha: M([0.014, 0.0145, 0.016], 0, 0.62), correia: M([0.040, 0.041, 0.044], 0, 0.66, 0, 8, 1), plastico: M([0.022, 0.023, 0.026], 0, 0.5),
  polia: M('#b9bcbe', 1, 0.24, 0, 2, 0.8), polcam: M('#b9bcbe', 1, 0.22), bobina: M([0.02, 0.021, 0.024], 0, 0.42), fio: M([0.35, 0.02, 0.02], 0, 0.4, 0.2), porcelana: M('#efeeea', 0, 0.25, 0.8), pistao: M('#d2d4d6', 1, 0.28), biela: M('#a9acae', 1, 0.30), virabrequim: M('#6f7376', 0.9, 0.34), munhao: M('#e6e7e8', 1, 0.08), bronze: M('#d8bd77', 1, 0.24), valvula: M('#dcdddf', 1, 0.12), mola: M('#aeb1b3', 1, 0.25), eixo: M('#c4c6c8', 1, 0.18),
  plenum: M('#c3c6c8', 0.95, 0.38, 0, 1, 0.4), borboleta: M('#c9a75a', 1, 0.3), filtro: M([0.42, 0.028, 0.02], 0.05, 0.65), caixaar: M([0.018, 0.019, 0.021], 0, 0.45, 0, 1, 0.15), coletor: M('#c6c1bb', 1, 0.19, 0, 0, 0, [0, 0, 0], 1), turbofrio: M('#c6c9cb', 0.95, 0.34, 0, 1, 0.35), turboquente: M([0.24, 0.18, 0.145], 0.7, 0.58, 0, 9, 0.9), roda: M('#dfe1e3', 1, 0.14), alivio: M('#dfe1e3', 1, 0.1), tanque: M('#c3c6c8', 0.95, 0.36, 0, 1, 0.16), aleta: M('#9fa3a6', 1, 0.42), manga: M([0.02, 0.065, 0.30], 0, 0.38, 0.15), pressao: M('#d6d8da', 1, 0.12),
  fibra3: M('#2b2d30', 0.3, 0.34, 1, 3, 1), linha: M('#c6c1bb', 1, 0.20, 0, 0, 0, [0, 0, 0], 0.55), catalisador: M('#c4c0ba', 1, 0.24, 0, 2, 0.8), colmeia: M([0.50, 0.42, 0.33], 0.2, 0.7), abafador: M('#c2c3c4', 1, 0.26, 0, 2, 0.8), miolo: M('#c6c1bb', 1, 0.25), la: M([0.55, 0.47, 0.28], 0, 0.9), ponteira: M('#e6e7e8', 1, 0.07), embreagem: M('#5d6164', 0.6, 0.45), volante: M('#a6a9ab', 1, 0.26), caixa: M('#b7babc', 0.95, 0.46, 0, 1, 0.32), engrenagem: M('#b9bcbe', 1, 0.25), ativa: M('#e8c574', 1, 0.16),
  flauta: M('#c9a75a', 1, 0.24), bico: M([0.02, 0.021, 0.024], 0, 0.4), malha: M('#8f9295', 0.9, 0.42), conexao: M('#b3201a', 1, 0.25), galao: M('#d6d8da', 1, 0.32), central: M([0.03, 0.032, 0.036], 0, 0.6), tela: M([0.10, 0.42, 0.62], 0, 0.3, 0, 10), parafuso: M('#c9cbcd', 1, 0.18), carcaca: M('#c0c3c5', 0.95, 0.36, 0, 1, 0.3), cobre: M('#cc7f52', 1, 0.3), tinta: M('#ffffff', 0, 0.38, 0.4), alca: M('#d0d2d3', 1, 0.15), ventoinha: M('#c4c7c9', 0.9, 0.34, 0, 1, 0.3), fibra: M('#a2231c', 0, 0.34, 1)
};
export const SLOTS = Object.keys(BASE);
export const SLOT = Object.fromEntries(SLOTS.map((n, k) => [n, k]));

const rowOf = (m, c) => { const f = FINISH[m]; return M(c || f.c, f.p[0], f.p[1], f.p[2], f.p[3], f.p[4], lin(c || f.c).map((v) => Math.min(1, v * 2.2 + 0.08)), f.heat ? 1 : 0); };
/** o que vale numa area: escolha do usuario, depois o que a marca traz, depois a fabrica */
export function wearing(area, id, look = {}) {
  const u = look[area.id] || {}, f = (FACTORY[id] || {})[area.id], fit = u.b && area.fit && area.fit[u.b];
  const m = u.m || (fit && fit[0]) || (f && f[0]) || null, own = u.m && u.m !== (fit && fit[0]);
  return { m, c: u.c || (!own && fit && fit[1]) || (!u.m && f && f[1]) || (m && FINISH[m].c) || null, b: u.b || null, l: u.l || null, text: u.b ? null : f && f[2] };
}
/** tabela de materiais pronta para a placa: 12 numeros por linha */
export function table(id, look = {}) {
  const out = new Float32Array(SLOTS.length * 12); SLOTS.forEach((n, k) => out.set(BASE[n], k * 12));
  for (const a of AREAS) {
    const w = wearing(a, id, look); if (w.m) for (const n of a.main) { const r = rowOf(w.m, w.c); out.set(r, SLOT[n] * 12); }
    if (a.filter && w.b) out.set(lin(a.filter[w.b]), SLOT.filtro * 12);
  }
  const t = wearing(areaOf('abafador'), id, look); if (t.m && ['titanio', 'titanioliso', 'inox', 'polido', 'escovado'].includes(t.m)) out.set(rowOf(t.m === 'escovado' ? 'inox' : t.m, null), SLOT.linha * 12);
  return out;
}
/** tira o que voltou ao de fabrica */
export function tidyLook(look) { const o = {}; for (const a of AREAS) { const u = look && look[a.id]; if (!u) continue; const q = {}; if (u.m && FINISH[u.m] && u.m !== 'original') q.m = u.m; if (/^#[0-9a-f]{6}$/i.test(u.c || '')) q.c = u.c; if (u.b && BRANDS[u.b] && (a.brands || []).includes(u.b)) q.b = u.b; if (/^#[0-9a-f]{6}$/i.test(u.l || '')) q.l = u.l; if (Object.keys(q).length) o[a.id] = q; } return o; }

/* ================= folha de letreiros =================
   Um canvas com os nomes que esta montagem usa. */
export class Signs {
  constructor() { this.c = document.createElement('canvas'); this.g = this.c.getContext('2d'); this.reset(); }
  reset() { this.at = new Map(); this.list = []; this.y = 0; }
  /** pede um letreiro e recebe a posicao dele na folha; plate = com plaqueta de fundo */
  ask(key, { text, sub, font = G, color = '#f2f2f0', bg = null, italic = false, weight = 700 }) {
    if (this.at.has(key)) return this.at.get(key);
    const g = this.g, H0 = 96, pad = 26; g.font = `${italic ? 'italic ' : ''}${weight} 74px ${font}`; const w1 = g.measureText(text).width; g.font = `600 30px ${G}`; const w2 = sub ? g.measureText(sub).width * 1.25 : 0, W = Math.min(1000, Math.ceil(Math.max(w1, w2) + pad * 2));
    const r = { key, text, sub, font, color, bg, italic, weight, w: W, h: H0, x: 4, y: this.y + 4, w1 }; this.y += H0 + 10; r.uv = null; r.k = W / H0; this.list.push(r); this.at.set(key, r); return r;
  }
  /** acerta o tamanho da folha; so depois disso as posicoes valem */
  layout() { this.W = 1024; this.H = 128; while (this.H < this.y + 8) this.H *= 2; for (const r of this.list) r.uv = [r.x / this.W, r.y / this.H, (r.x + r.w) / this.W, (r.y + r.h) / this.H]; }
  paint(colors = {}) {
    const g = this.g; this.c.width = this.W; this.c.height = this.H; g.clearRect(0, 0, this.W, this.H); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const r of this.list) {
      const cx = r.x + r.w / 2, col = colors[r.key] || r.color; if (r.bg) { g.fillStyle = r.bg; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 12); g.fill(); g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 3; g.beginPath(); g.roundRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 8); g.stroke(); g.globalAlpha = 1; }
      g.fillStyle = col; g.font = `${r.italic ? 'italic ' : ''}${r.weight} ${r.sub ? 58 : 74}px ${r.font}`; g.fillText(r.text, cx, r.y + (r.sub ? r.h * 0.40 : r.h * 0.53), r.w - 24); if (r.sub) { g.font = `600 25px ${G}`; g.save(); g.translate(cx, r.y + r.h * 0.78); const w = g.measureText(r.sub).width; g.scale(Math.min(1.7, (r.w - 40) / w), 1); g.fillText(r.sub, 0, 0); g.restore(); }
    }
    return this.c;
  }
}
/** letreiro de uma area: a marca escolhida, ou o que vem de fabrica */
export function signOf(area, id, look, plain = false) {
  const w = wearing(area, id, look);
  if (w.b) { const b = BRANDS[w.b]; return { text: b.t || b.name, sub: plain ? null : b.s, font: b.f, color: w.l || b.c, bg: plain ? null : b.bg, italic: !!b.i, weight: b.f === H ? 400 : b.w || 700 }; }
  return w.text ? { text: w.text, color: w.l || (light(w.c) ? '#1b1c1e' : '#e9e9e6'), font: G } : null;
}
const light = (c) => { if (!c) return true; const [r, g, b] = lin(c); return r * 0.3 + g * 0.6 + b * 0.1 > 0.32; };
