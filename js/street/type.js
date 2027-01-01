/*
 * type.js - letra de pixel, para placas, avisos e placar. Cinco linhas de
 * altura; acento e um pontinho a mais em cima ou embaixo.
 */
const F = { A: '0110100111111001 1001', B: '1110100111101001 1110', C: '0111100010001000 0111', D: '1110100110011001 1110', E: '1111100011101000 1111', F: '1111100011101000 1000', G: '0111100010111001 0111', H: '1001100111111001 1001', I: '11101001 0010111', J: '0011000100011001 0110', K: '1001101011001010 1001', L: '1000100010001000 1111', M: '10001110111010110001 10001', N: '10001110011010110011 10001', O: '0110100110011001 0110', P: '1110100111101000 1000', Q: '0110100110011010 0101', R: '1110100111101010 1001', S: '0111100001100001 1110', T: '111010010010010', U: '1001100110011001 0110', V: '10001100010101001010 00100', W: '10001100011010111011 10001', X: '10001010100010001010 10001', Y: '10001010100010000100 00100', Z: '1111000101101000 1111',
  0: '0110100110011001 0110', 1: '010110010010111', 2: '1110000101101000 1111', 3: '1110000101100001 1110', 4: '1001100111110001 0001', 5: '1111100011100001 1110', 6: '0110100011101001 0110', 7: '1111000100100100 0100', 8: '0110100101101001 0110', 9: '0110100101110001 0110',
  '-': '000000111000000', '.': '00001', ',': '0000001101', '!': '11101', '?': '1110000100100000 0100', '/': '001001010100100', ':': '01010', "'": '11000', '+': '000010111010000', '%': '1001000100101000 1001' };
const G = {}; for (const [k, v] of Object.entries(F)) { const s = v.replace(/ /g, ''); G[k] = [s, s.length / 5]; }
const MARK = { '\u0301': [2, -2], '\u0302': [1, -2], '\u0303': [1, -2], '\u0300': [1, -2], '\u0327': [2, 5] };
const glyphs = (t) => { const out = []; for (const ch of String(t).toUpperCase().normalize('NFD')) { if (MARK[ch]) { if (out.length) out[out.length - 1].mark = MARK[ch]; } else out.push({ g: G[ch], sp: ch === ' ' }); } return out; };
/** largura em pixels */
export const width = (t, k = 1) => glyphs(t).reduce((w, c) => w + (c.g ? c.g[1] + 1 : 3) * k, -k);
/** escreve; `room` espreme pulando o espaco entre letras quando nao cabe */
export function write(g, t, x, y, color, k = 1, room = 1e9) {
  const tight = width(t, k) > room ? 0 : 1; g.fillStyle = color; x = Math.round(x); y = Math.round(y);
  for (const c of glyphs(t)) { if (!c.g) { x += 3 * k; continue; } const [s, w] = c.g; for (let i = 0; i < s.length; i++) if (s[i] === '1') g.fillRect(x + (i % w) * k, y + (i / w | 0) * k, k, k); if (c.mark) g.fillRect(x + c.mark[0] * k - (w < 4 ? k : 0), y + c.mark[1] * k, k * (c.mark[1] > 0 ? 1 : 2), k); x += (w + tight) * k; }
  return x;
}
/** com contorno, para ficar em cima do cenario */
export function label(g, t, x, y, color, k = 1, ink = '#120c1a') { for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) write(g, t, x + i * k, y + j * k, ink, k); return write(g, t, x, y, color, k); }
