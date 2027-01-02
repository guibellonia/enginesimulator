/*
 * gauges.js - osciloscopio da saida (canvas 2D).
 */

function css(name, fallback, of = document.documentElement) {
  const v = getComputedStyle(of).getPropertyValue(name).trim();
  return v || fallback;
}

export class Scope {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
  }
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const r = this.c.getBoundingClientRect();
    this.c.width = Math.round(r.width * dpr);
    this.c.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = r.width; this.h = r.height;
  }
  draw(data) {
    if (!this.w) this.resize();
    const g = this.ctx, w = this.w, h = this.h;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = css('--line', '#444', this.c);
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    if (!data) return;

    // dispara no cruzamento por zero para a imagem nao "correr"
    const n = data.length;
    const view = Math.min(n, 1400);
    let start = 0;
    for (let i = 1; i < n - view; i++) {
      if (data[i - 1] <= 0 && data[i] > 0) { start = i; break; }
    }
    let peak = 1e-4;
    for (let i = start; i < start + view; i++) peak = Math.max(peak, Math.abs(data[i]));
    const scale = (h * 0.44) / Math.max(peak, 0.02);

    g.strokeStyle = css('--accent', '#ff8a3d', this.c);
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i < view; i++) {
      const x = (i / view) * w;
      const y = h / 2 - data[start + i] * scale;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}
