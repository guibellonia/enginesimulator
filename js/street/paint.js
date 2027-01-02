/*
 * paint.js - pintura, vidro e luz do lugar sobre um quadro ja desenhado.
 *
 * O pixel de lataria nao tem cor, so claridade. Cada acabamento e uma tabela de
 * claridade para cor: trocar a pintura nao redesenha o carro.
 */
import { CODE } from './stack.js';
export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const WHITE = [255, 255, 255];

export const FINISHES = [
  { id: 'solida', name: 'Sólida' }, { id: 'metalica', name: 'Metálica' }, { id: 'perolada', name: 'Perolada', two: true }, { id: 'candy', name: 'Candy' },
  { id: 'fosca', name: 'Fosca' }, { id: 'camaleao', name: 'Camaleão', two: true }, { id: 'cromada', name: 'Cromada' }
];

/** tabela de 256 claridades para a pintura */
export function paintTable(look, ink) {
  const A = hex(look.paint), B = hex(look.second || '#7a3cff'), k = look.finish || 'solida', out = new Uint8ClampedArray(768), dark = 1 - lum(A) * 0.4;
  for (let i = 0; i < 256; i++) {
    const t = i / 100; let c;
    if (k === 'cromada') { const s = smooth((Math.sin(t * 7.4 - 1.1) + 1) / 2 * 1.5 - 0.25); c = mix(mix([26, 30, 42], [246, 249, 255], s), A, 0.30 * (1 - s * 0.6)); }
    else {
      const base = k === 'camaleao' ? mix(B, A, smooth(t * 1.25 - 0.42)) : A, p = { metalica: 1.38, candy: 1.75, perolada: 1.2, fosca: 0.78, camaleao: 1.2 }[k] || 1.15;
      const lo = k === 'fosca' ? 0.14 + 0.78 * Math.pow(Math.min(1, t), p) : Math.pow(Math.min(1, t), p), over = Math.max(0, t - 1);
      c = mix(ink, base, lo); const shine = { fosca: 0.18, metalica: 1.25, candy: 1.35, perolada: 1.15, camaleao: 1.1 }[k] || 0.9; c = mix(c, k === 'perolada' ? mix(B, WHITE, 0.55) : WHITE, Math.min(0.92, over * shine * dark));
    }
    out.set(c, i * 3);
  }
  return out;
}
export const GLASS = { original: null, claro: [1.55, 1.6, 1.6], fume: [0.5, 0.5, 0.52], preto: [0.16, 0.16, 0.18], azul: [0.55, 0.95, 1.9], ambar: [1.9, 1.15, 0.5], verde: [0.6, 1.5, 0.9] };

/** f: quadro de renderStack. Devolve a parte da frente e o fundo das caixas de roda */
/** cell: lado do grao da metalica, em pixels do quadro */
export function dress(f, look, light, outline = true, cell = 1) {
  const { w, h, d } = f, ink = light.ink, tab = paintTable(look, ink), spark = { metalica: 9, candy: 5, camaleao: 7, perolada: 4 }[look.finish] || 0, tint = GLASS[look.glass] || null;
  const o = new Uint8ClampedArray(d.length), back = new Uint8ClampedArray(d.length), [lr, lg, lb] = light.tint; let wells = false;
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const a = d[i + 3]; if (!a) continue; let r = d[i], g = d[i + 1], b = d[i + 2];
    if (a === CODE.well) { back[i] = r * lr; back[i + 1] = g * lg; back[i + 2] = b * lb; back[i + 3] = 255; wells = true; continue; }
    if (a === CODE.paint) { const k = r * 3; r = tab[k]; g = tab[k + 1]; b = tab[k + 2]; if (spark) { const s = Math.sin((cell > 1 ? ((n / w / cell | 0) * w + (n % w / cell | 0)) : n) * 12.9898) * 43758.5; const q = (s - Math.floor(s) - 0.5) * spark * (d[i] / 90); r += q; g += q; b += q; } }
    else if (a === CODE.glass && tint) { r *= tint[0]; g *= tint[1]; b *= tint[2]; }
    if (a === CODE.lamp && light.lamps) { r = r * 1.5 + 30; g = g * 1.35 + 18; b = b * 1.25 + 10; } else { r *= lr; g *= lg; b *= lb; }
    o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255;
  }
  if (outline) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3]) continue; const on = (k) => d[k] && d[k] !== CODE.well; if ((x && on(i - 1)) || (x < w - 1 && on(i + 7)) || (y && on(i - w * 4 + 3)) || (y < h - 1 && on(i + w * 4 + 3))) { o[i] = ink[0] * 0.8; o[i + 1] = ink[1] * 0.8; o[i + 2] = ink[2] * 0.8; o[i + 3] = 255; } }
  return { front: o, back: wells ? back : null };
}
