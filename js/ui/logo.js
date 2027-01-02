/*
 * logo.js - a marca do jogo. As camadas em pixel vem de art/logo.png; o rotor
 * da turbina e vetor, desenhado a cada quadro, entao gira liso em qualquer
 * tamanho. Cada peca anda sozinha: e o que deixa o titulo entrar por partes.
 */
const ART = new URL('../../art/logo.png', import.meta.url).href;
export const W = 226, H = 78;
const CX = 35, CY = 38.5, TIP = 14.4, HUB = 3.6, BLADES = 11, PITCH = Math.PI * 2 / BLADES;
const ROW = { turbo: 0, unlimited: 1, speed: 2, faixa: 3 };
/** pedacos que se pode mostrar: a marca inteira ou so a turbina */
export const CROP = { tudo: [0, 0, W, H], turbo: [0, 0, 76, 73] };

let sheet = null;
const load = () => (sheet = sheet || (async () => { const i = new Image(); i.src = ART; await i.decode(); return i; })());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const DARK = [58, 68, 92], LIGHT = [222, 230, 238];

/** uma pa: nasce no cubo, curva para tras e abre na ponta */
function blade(g, a, alpha) {
  const at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r], lit = clamp(0.5 + 0.5 * Math.cos(a + 0.35 + Math.PI * 0.72), 0, 1);   // a luz vem de cima, da esquerda, e fica parada
  g.globalAlpha = alpha; g.beginPath(); g.moveTo(...at(HUB - 0.6, -0.10)); g.quadraticCurveTo(...at(TIP * 0.62, -0.02), ...at(TIP, 0.36)); g.arc(0, 0, TIP, a + 0.36, a + 0.36 + PITCH * 0.56); g.quadraticCurveTo(...at(TIP * 0.60, 0.34), ...at(HUB - 0.6, 0.44)); g.closePath();
  g.fillStyle = `rgb(${mix(DARK, LIGHT, 0.18 + lit * 0.56)})`; g.fill();
  g.beginPath(); g.moveTo(...at(HUB, -0.06)); g.quadraticCurveTo(...at(TIP * 0.62, 0.0), ...at(TIP - 0.3, 0.37)); g.lineWidth = 0.9; g.strokeStyle = `rgb(${mix(DARK, [255, 255, 255], 0.42 + lit * 0.58)})`; g.stroke();
}
/** o rotor no angulo `a`. `w`: quanto ele andou desde o quadro passado, para borrar quando passa do que o olho separa */
function rotor(g, a, w) {
  const n = clamp(Math.ceil(Math.abs(w) / PITCH * 7), 1, 7); g.save(); g.translate(CX, CY); g.fillStyle = '#0c1226'; g.beginPath(); g.arc(0, 0, TIP + 1.2, 0, 7); g.fill();
  for (let s = 0; s < n; s++) for (let i = 0; i < BLADES; i++) blade(g, a - w * s / n + i * PITCH, 1 / (s + 1));
  g.globalAlpha = 1; const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; disc(HUB + 0.5, '#0c1226'); disc(HUB, '#a9b6c4'); disc(HUB - 1.1, '#e9eff4'); disc(HUB - 1.7, '#3a445c');
  g.fillStyle = '#d3dce4'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(a + i * Math.PI / 3) * 1.35, Math.sin(a + i * Math.PI / 3) * 1.35); g.fill(); g.restore();
}

export class Logo {
  /** crop: 'tudo' ou 'turbo'. O tamanho na tela vem do CSS: basta dar a largura */
  constructor(crop = 'tudo', name = 'Unlimited Speed') {
    this.box = CROP[crop]; this.parts = crop === 'turbo' ? ['turbo'] : Object.keys(ROW); this.cv = document.createElement('canvas'); this.cv.className = 'logo'; this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', name); this.cv.style.aspectRatio = `${this.box[2]} / ${this.box[3]}`;
    this.a = 0; this.spin = 2; this.to = 2; this.at = {}; this.ready = load().then((i) => { this.img = i; });
  }
  /** voltas: rad/s que o rotor deve buscar. Turbina enche rapido e demora a parar */
  speed(v) { this.to = v; }
  frame(dt) {
    if (!this.img) return; this.spin += (this.to - this.spin) * (1 - Math.exp(-dt * (this.to > this.spin ? 3.2 : 0.9))); const w = this.spin * dt; this.a = (this.a + w) % (Math.PI * 2);
    const cv = this.cv, d = devicePixelRatio || 1, cw = Math.round(cv.clientWidth * d); if (!cw) return; const [x, y, bw, bh] = this.box, k = cw / bw, ch = Math.round(bh * k); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    for (const part of this.parts) {
      const s = this.at[part] || {}, o = s.o ?? 1; if (o <= 0) continue; g.setTransform(k, 0, 0, k, ((s.x || 0) - x) * k, ((s.y || 0) - y) * k); g.globalAlpha = o;
      if (s.cut !== undefined) { g.save(); g.beginPath(); g.rect(0, 0, W * s.cut, H); g.clip(); }
      g.imageSmoothingEnabled = false; g.drawImage(this.big(Math.ceil(k)), 0, ROW[part] * H * Math.ceil(k), W * Math.ceil(k), H * Math.ceil(k), 0, 0, W, H); if (part === 'turbo') { g.globalAlpha = 1; rotor(g, this.a, w); }
      if (s.cut !== undefined) g.restore();
    }
  }
  /** pixels dobrados em numero inteiro antes da escala quebrada, para todos ficarem do mesmo tamanho */
  big(k) { if (this.bigK === k) return this.bigCv; const c = document.createElement('canvas'); c.width = W * k; c.height = H * 4 * k; const q = c.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(this.img, 0, 0, c.width, c.height); this.bigK = k; return (this.bigCv = c); }
}
