/*
 * shifter.js - o cambio. Grelha em H nos carros de alavanca, borboletas
 * nos novos. As duas versoes ficam na pagina e o CSS mostra a do interior.
 */
const still = window.matchMedia('(prefers-reduced-motion: reduce)');

export class Shifter {
  constructor(el, onGear) {
    this.el = el; this.onGear = onGear; this.gear = -1;
  }

  setGears(n) {
    this.n = n;
    this.cols = Math.ceil(n / 2);
    const x = (c) => (c + 0.5) / this.cols * 100;
    const mid = (this.cols - 1) / 2;
    // canaletas: um trilho neutro e um rasgo por coluna
    let path = `M${x(0)} 50H${x(this.cols - 1)}`;
    for (let c = 0; c < this.cols; c++) path += `M${x(c)} 16V${c * 2 + 1 < n ? 84 : 50}`;
    this.at = (g) => (g < 0 ? [x(mid), 50] : [x(Math.floor(g / 2)), g % 2 ? 84 : 16]);

    this.el.innerHTML = `
      <div class="gate" style="--cols:${this.cols}">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>
        <div class="knob" aria-hidden="true"></div>
      </div>
      <div class="paddles">
        <button type="button" class="paddle" data-step="-1" aria-label="Reduzir marcha"><span>−</span></button>
        <div class="strip"></div>
        <button type="button" class="paddle" data-step="1" aria-label="Subir marcha"><span>+</span></button>
      </div>`;
    const gate = this.el.querySelector('.gate'), strip = this.el.querySelector('.strip');
    this.knob = this.el.querySelector('.knob');
    for (let g = -1; g < n; g++) {
      for (const box of [gate, strip]) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'gear'; b.dataset.gear = g;
        b.textContent = g < 0 ? 'N' : g + 1;
        b.setAttribute('aria-label', g < 0 ? 'Neutro' : `${g + 1}ª marcha`);
        if (box === gate) { const [px, py] = this.at(g); b.style.left = `${px}%`; b.style.top = `${py}%`; }
        b.addEventListener('click', () => this.onGear(g));
        box.appendChild(b);
      }
    }
    this.el.querySelectorAll('.paddle').forEach((b) => {
      b.addEventListener('click', () => this.onGear(this.gear + Number(b.dataset.step)));
    });
    this.gear = -1;
    this.place(-1, false);
  }

  /** leva a alavanca ate a marcha passando pelo trilho neutro, como tem de ser */
  place(g, move = true) {
    const [x0, y0] = this.at(this.gear), [x1, y1] = this.at(g);
    this.gear = g;
    const pos = (x, y) => ({ left: `${x}%`, top: `${y}%` });
    Object.assign(this.knob.style, pos(x1, y1));
    this.knob.textContent = g < 0 ? 'N' : g + 1;
    if (move && !still.matches && (x0 !== x1 || y0 !== y1)) {
      this.knob.animate([pos(x0, y0), pos(x0, 50), pos(x1, 50), pos(x1, y1)], { duration: 240, easing: 'ease-in-out' });
    }
    this.el.querySelectorAll('.gear').forEach((b) => {
      const on = Number(b.dataset.gear) === g;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
}
