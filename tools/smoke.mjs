/* Verificacao final: os modulos carregam e os perfis sao validos */
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ENGINE_PROFILES, getProfile, firingFrequency } = await import(
  pathToFileURL(path.join(ROOT, 'js/engines/index.js')).href);
const { renderImpulse } = await import(pathToFileURL(path.join(ROOT, 'js/audio/impulse.js')).href);

const req = ['engine', 'combustion', 'exhaust', 'intake', 'mechanical', 'starter',
  'drivetrain', 'turbo', 'backfire', 'ecu', 'cabin', 'synth', 'mix'];
let erros = 0;
console.log('\nperfil              cil bancadas turbo  lenta corte  marchas  IR ms  campos');
for (const p of ENGINE_PROFILES) {
  const falta = req.filter((k) => !p[k]);
  const banks = new Set(p.cylinders.map((c) => (c.bank | 0) || 0)).size;
  const declared = p.exhaust.banks || 1;
  const ir = renderImpulse(48000, p.cabin);
  let bad = 0;
  for (const ch of ir) for (const v of ch) if (!Number.isFinite(v)) bad++;
  const ok = falta.length === 0 && banks >= declared && bad === 0
    && getProfile(p.id).id === p.id;
  if (!ok) erros++;
  console.log(
    `${ok ? ' ' : '!'} ${p.id.padEnd(17)} ${String(p.cylinders.length).padStart(2)}` +
    `   ${declared}/${banks}    ${(p.turbo.enabled ? 'sim' : 'nao')}` +
    `   ${String(p.engine.idleRpm).padStart(4)}  ${String(p.engine.limiterRpm).padStart(4)}` +
    `    ${String(p.drivetrain.gearRatios.length).padStart(2)}` +
    `    ${String(Math.round(ir[0].length / 48)).padStart(4)}` +
    `   ${falta.length ? 'FALTA ' + falta.join(',') : 'ok'}`);
}
// frequencia de ignicao coerente
const i4 = getProfile('generic-i4');
const f = firingFrequency(i4, 6000);
if (Math.abs(f - 200) > 0.1) { console.log('! frequencia de ignicao errada:', f); erros++; }
console.log(erros ? `\n${erros} PROBLEMA(S)\n` : '\ntudo certo\n');
process.exit(erros ? 1 : 0);
