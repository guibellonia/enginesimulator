/*
 * lamps.js - luzes-espia. Cada uma acende por um motivo que existe na
 * telemetria; nenhuma e enfeite.
 */
const I = {
  battery: '<path d="M4 8h16v10H4zM7 8V5.5h3V8M14 8V5.5h3V8M6.8 13h3.4M13.8 13h3.4M15.5 11.3v3.4"/>',
  oil: '<path d="M3 11h3l2-2h6l2 3 5-2.5-4.5 7.5H8l-2-3H3zM10.5 9V6.5M8.5 6.5h4"/>',
  coil: '<path d="M2.5 16.5H6c2 0 2.6-9 0-9s-1.5 9 1.8 9 3.6-9 1-9-1.5 9 1.8 9 3.6-9 1-9-1.5 9 1.8 9h4.6"/>',
  brake: '<circle cx="12" cy="12" r="6"/><path d="M12 8.7v4M12 15v.4M4.7 5.5a9.5 9.5 0 0 0 0 13M19.3 5.5a9.5 9.5 0 0 1 0 13"/>',
  limit: '<path d="M4.5 17a9 9 0 1 1 15 0M12 13l5-4.5M16.2 17h3.3"/>',
  fuel: '<path d="M6 19V5.5h7V19M4.5 19h10M6 10.5h7M13 12h2.5v4.5a1.5 1.5 0 0 0 3 0V9L16 6.5M3.5 3.5l17 17"/>',
  clutch: '<path d="M8 5v14M8 8h3v8H8M16 5v14M16 8h-3v8h3M3.5 12H8M16 12h4.5"/>',
  turbo: '<path d="M20 5h-7.5a6.5 6.5 0 1 0 6.5 6.5M20 5v4.5h-7.5a2.2 2.2 0 1 0 2.2 2.2"/>'
};

const LAMPS = [
  { id: 'battery', label: 'Bateria', tone: 'red', on: (t) => t.ignition && !t.running },
  { id: 'oil', label: 'Óleo', tone: 'red', on: (t) => t.ignition && !t.running },
  { id: 'coil', label: 'Aquecimento', tone: 'amber', diesel: true, on: (t, m) => m.preheat },
  { id: 'brake', label: 'Freio', tone: 'red', on: (t) => t.brake > 0.03 },
  { id: 'clutch', label: 'Embreagem', tone: 'amber', on: (t) => t.slipping || t.shifting },
  { id: 'fuel', label: 'Freio-motor', tone: 'green', on: (t) => t.fuelCut },
  { id: 'limit', label: 'Corte de giro', tone: 'red', on: (t) => t.limiter },
  { id: 'turbo', label: 'Pressão', tone: 'green', turbo: true, on: (t) => t.spool > 0.55 }
];

export class Lamps {
  constructor(el) {
    this.el = el; this.items = [];
  }
  setProfile(p) {
    const diesel = p.engine.fuel === 'diesel', turbo = !!(p.turbo && p.turbo.enabled);
    this.el.innerHTML = '';
    this.items = LAMPS.filter((l) => (!l.diesel || diesel) && (!l.turbo || turbo)).map((l) => {
      const li = document.createElement('li');
      li.className = `lamp ${l.tone}`;
      li.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[l.id]}</svg><span></span>`;
      li.lastChild.textContent = diesel && l.id === 'limit' ? 'Governador' : l.label;
      this.el.appendChild(li);
      return { li, l, was: null };
    });
  }
  update(t, more) {
    for (const it of this.items) {
      const on = !!it.l.on(t, more);
      if (on !== it.was) { it.li.classList.toggle('on', on); it.was = on; }
    }
  }
}
