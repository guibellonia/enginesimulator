/* node tools/sobre.mjs : reescreve a lista de carros de sobre/index.html a partir do catalogo.
   Rode depois de criar ou renomear um carro. */
import { readFileSync, writeFileSync } from 'fs';
import { ENGINE_PROFILES } from '../js/engines/index.js';
const FILE = new URL('../sobre/index.html', import.meta.url), esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cars = ENGINE_PROFILES.filter((p) => p.id !== 'generic-i4'), by = new Map();
for (const p of cars) by.set(p.brand, [...(by.get(p.brand) || []), p]);
const list = [...by].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([brand, all]) => `      <div><dt>${esc(brand)}</dt>${all.map((p) => `<dd>${esc(p.car)}<small>${esc(p.spec)}</small></dd>`).join('')}</div>`).join('\n');
const block = `<!-- carros: escrito por tools/sobre.mjs -->
  <section class="ab-cars">
    <h2>Os carros</h2>
    <p>São ${cars.length}, de ${by.size} marcas: esportivos, clássicos, carros de rua brasileiros e até caminhão. Cada um tem o próprio ronco.</p>
    <dl>
${list}
    </dl>
  </section>
  <!-- /carros -->`;
const html = readFileSync(FILE, 'utf8'), made = html.replace(/<!-- carros:[\s\S]*<!-- \/carros -->/, () => block);
if (!made.includes(block)) throw new Error('não achei as marcas <!-- carros --> em sobre/index.html'); writeFileSync(FILE, made); console.log(cars.length, 'carros,', by.size, 'marcas');
