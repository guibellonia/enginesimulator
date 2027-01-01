/*
 * stack.js - o carro em camadas.
 *
 * So existe o desenho de lado. Dele sai um volume: o perfil da a altura, e a
 * largura vem de uma receita (cintura, teto mais estreito, cantos redondos).
 * Cada altura e uma camada, desenhada um pixel acima da anterior. As pecas
 * moram no mesmo desenho, com um numero que diz que largura cada uma tem.
 *
 * Eixos: x da traseira para a frente, y do lado de la para o de ca, z do chao
 * para cima. Os pixels levam no alfa o que sao: ver CODE.
 */
export const PITCH = 0.27;          // quanto do topo aparece: 0 e de lado puro, 1 e de cima
export const CODE = { solid: 255, paint: 254, well: 253, glass: 252, lamp: 251 };
/* largura de cada tipo de peca, de dentro (a) para fora (b), em fracao da meia largura */
const SPAN = [null, [0, 0.80], [0, 0.34], [0, 1.0], [0.72, 1.10], [0.40, 0.66], [0.93, 1.07], [0.90, 1.05]];
export const PART = { body: 0, wing: 1, hood: 2, under: 3, flare: 4, tip: 5, side: 6, skirt: 7 };

const isGlass = (c) => c[3] === CODE.glass;

/** art: { w, h, d, p } ja com as pecas. car: { wheels, wide, ox } (rodas ja no desenho) */
export function buildStack(art, car) {
  const { w: L, h: H, d, p, b } = art, M = 5, W = car.wide + M * 2, mid = (W - 1) / 2, hw = car.wide / 2;
  const has = (x, z) => d[((H - 1 - z) * L + x) * 4 + 3] > 0, at = (x, z) => ((H - 1 - z) * L + x) * 4;
  const x0 = car.ox, x1 = car.ox + car.len - 1, mine = (x, z) => has(x, z) && (p[(H - 1 - z) * L + x] === 0 || b[(H - 1 - z) * L + x] === 1);
  const roof = new Int16Array(L).fill(-1); for (let x = 0; x < L; x++) for (let z = H - 1; z >= 0; z--) if (mine(x, z)) { roof[x] = z; break; }
  /* cintura: a base do vidro lateral, no meio do carro */
  let belt = Math.round(car.high * 0.6), low = H; for (let x = x0 + car.len * 0.35 | 0; x < x0 + car.len * 0.62; x++) for (let z = car.high * 0.42 | 0; z < car.high; z++) if (d[at(x, z) + 3] === CODE.glass) { low = Math.min(low, z); break; }
  if (low < H) belt = low;
  const peak = Math.max(...roof);

  /* ---- de que e feito o topo, coluna por coluna ---- */
  const glass = new Uint8Array(L), tone = []; let paints = [];
  for (let x = x0; x <= x1; x++) {
    let gl = 0, pick = null; for (let k = 1; k < 6; k++) { const i = at(x, roof[x] - k); if (roof[x] - k < 0) break; const c = [d[i], d[i + 1], d[i + 2], d[i + 3]]; if (isGlass(c)) gl++; if (!pick && k > 1 && (c[3] === CODE.paint || c[0] + c[1] + c[2] > 60)) pick = c; if (c[3] === CODE.paint && k < 5) paints.push(c[0]); }
    glass[x] = gl > 1 && roof[x] > belt && roof[x] < peak && Math.abs(roof[Math.min(x1, x + 6)] - roof[Math.max(x0, x - 6)]) > 1 ? 1 : 0; tone[x] = pick;
  }
  /* frestas de borracha dentro do vidro fecham, e vidro curto demais nao e vidro */
  const runs = (on, max, v) => { for (let x = x0; x <= x1;) { let e = x; while (e <= x1 && glass[e] === glass[x]) e++; if (glass[x] === on && e - x < max && x > x0 && e <= x1) glass.fill(v, x, e); x = e; } }; runs(0, 10, 1); runs(1, 8, 0);
  const panes = []; for (let x = x0; x <= x1;) { let e = x; while (e <= x1 && glass[e] === glass[x]) e++; if (glass[x]) panes.push([e - x, x, e]); x = e; } panes.sort((a, b) => b[0] - a[0]); for (const [, a, b] of panes.slice(2)) glass.fill(0, a, b);   // para-brisa e vigia, mais nada
  /* teto de lona ou de carbono: so vale em trecho comprido; farol e grade nao tingem o capo */
  const own = new Uint8Array(L), other = (x) => !!tone[x] && tone[x][3] !== CODE.paint && !glass[x] && roof[x] > belt; for (let x = x0; x <= x1;) { let e = x; while (e <= x1 && other(e) === other(x)) e++; if (other(x) && e - x > 13) { const s = [0, 0, 0]; for (let q = x; q < e; q++) for (let c = 0; c < 3; c++) s[c] += tone[q][c] / (e - x); for (let q = x; q < e; q++) { own[q] = 1; tone[q] = s; } } x = e; }
  paints.sort((a, b) => a - b); const P = Math.max(84, Math.min(108, paints[paints.length * 0.5 | 0] || 100));
  const T = new Uint8ClampedArray(L * W * 4), plan = new Uint8Array(L * W);
  for (let x = x0; x <= x1; x++) for (let y = 0; y < W; y++) {
    const t = Math.abs(y - mid) / hw, e = Math.pow(Math.abs(2 * (x - x0) / (car.len - 1) - 1), 7); if (t > Math.pow(Math.max(0, 1 - e), car.boxy ? 0.10 : 0.22)) continue;
    const i = (y * L + x) * 4, cab = roof[x] > belt + 3, inner = glass[x] && t < 0.70, rim = glass[x] && !inner && t < 0.76 || inner && (!glass[x - 2] || !glass[x + 2]);
    plan[y * L + x] = 1;
    if (rim) { T.set([22, 22, 28, 255], i); continue; }
    if (inner) { const s = Math.sin(((x - x0) * 0.9 + y * 0.55) * 0.12) > 0.72 ? 1.5 : 1; T.set([36 * s, 47 * s, 66 * s, CODE.glass], i); continue; }
    const c = tone[x]; if (own[x] || (car.boxy && c && c[3] !== CODE.paint && !glass[x])) { const f = 1.06 - 0.16 * t * t; T.set([c[0] * f, c[1] * f, c[2] * f, 255], i); continue; }
    let f = 1.06 - 0.20 * t * t; if (!cab && x > x0 + car.len * 0.6) { const edge = Math.abs(t - 0.60 + (x1 - x) / car.len * 0.3); if (edge < 0.035) f = 1.34; else if (edge < 0.07) f = 0.86; }   // vincos do capo
    if (cab && t > 0.60 && t < 0.66) f = 0.80;   // borracha do teto
    const s = car.stripe && car.stripe(t, x); if (s) { T.set([s[0] * f, s[1] * f, s[2] * f, 255], i); continue; }
    const v = P * f; T.set([v, v, v, CODE.paint], i);
  }

  /* a cor de cima de cada peca, sem o contorno escuro e alisada ao longo do carro */
  const cap = new Float32Array(L * 9 * 4); for (let q = 1; q < 9; q++) { const c = []; for (let x = 0; x < L; x++) { let hit = null; for (let z = H - 1; z >= 0; z--) { const i = at(x, z); if (d[i + 3] && p[i >> 2] === q && d[i] + d[i + 1] + d[i + 2] > 130) { hit = [d[i], d[i + 1], d[i + 2], d[i + 3]]; break; } } c.push(hit); } for (let x = 0; x < L; x++) { const near = []; for (let k = -3; k <= 3; k++) if (c[x + k]) near.push(c[x + k]); if (near.length) { near.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); cap.set(near[near.length >> 1], (q * L + x) * 4); } } }
  const well = (x, z) => { for (const [cx, r] of car.wheels) if (Math.hypot(x + 0.5 - cx, z + 0.5 - r) < r + (z < r ? 2.4 : 0.9)) return true; return false; };
  const DEEP = 14, occ = new Uint8Array(L * W * H), span = new Int16Array(H * 2).fill(-1);
  for (let z = 0; z < H; z++) for (let x = 0; x < L; x++) {
    if (!has(x, z)) continue; const q = p[(H - 1 - z) * L + x], shell = q === 0 || b[(H - 1 - z) * L + x] === 1, hole = shell && well(x, z); if (span[z * 2] < 0) span[z * 2] = x; span[z * 2 + 1] = x;
    const k = (z - belt) / Math.max(1, peak - belt), limit = z <= belt ? 1 : roof[x] > belt + 2 && !car.boxy ? 0.86 - 0.20 * k : 0.92;
    for (let y = 0; y < W; y++) {
      const t = (y - mid) / hw, a = Math.abs(t); let on;
      on = shell && plan[y * L + x] && a <= limit && !(hole && (t > 1 - DEEP / hw || t < DEEP / hw - 1 || z < 10));
      if (!on && q) { const s = SPAN[q]; on = q >= 4 ? t >= s[0] && t <= s[1] : a <= s[1]; }
      if (on) occ[(z * W + y) * L + x] = 1;
    }
  }
  return { L, W, H, occ, T, art, span, well, car, hw, mid, cap, roof };
}

/** desenha o volume girado. `gap` separa as camadas (so para mostrar) */
export function renderStack(m, yaw, gap = 1) {
  const { L, W, H, occ, T, art, span, car } = m, { d, p, b: shell } = art, co = Math.cos(yaw), si = Math.sin(yaw), cx = L / 2, cy = W / 2;
  const w = Math.ceil(L * co + W * Math.abs(si)) + 4, dep = Math.ceil((W * co + L * Math.abs(si)) * PITCH / 2) + 1, h = Math.ceil(H * gap) + dep * 2 + 4, ox = w / 2, oy = h - dep - 2;
  const out = new Uint8ClampedArray(w * h * 4), on = (x, y, z) => x >= 0 && y >= 0 && x < L && y < W && occ[(z * W + y) * L + x];
  /* de cima para baixo: o que ja foi pintado esconde o resto */
  for (let z = H - 1; z >= 0; z--) {
    if (span[z * 2] < 0) continue; const base = Math.round(oy - z * gap), pad = Math.ceil(W / 2 * Math.abs(si)) + 2, a = Math.max(0, Math.floor((span[z * 2] - cx) * co + ox) - pad), b = Math.min(w, Math.ceil((span[z * 2 + 1] - cx) * co + ox) + pad);
    for (let j = dep; j >= -dep; j--) {
      const sy = base + j, Y = (j + 0.5) / PITCH; if (sy < 0 || sy >= h) continue;
      for (let sx = a; sx < b; sx++) {
        const o = (sy * w + sx) * 4; if (out[o + 3]) continue;
        const X = sx + 0.5 - ox, x = Math.floor(X * co - Y * si + cx), y = Math.floor(X * si + Y * co + cy); if (!on(x, y, z)) continue;
        /* anda ate a beira de ca: se ela chega logo, isto e a face lateral */
        let bx = x, by = y, edge = false; for (let k = 1; k <= 9; k++) { const yy = Y + k, nx = Math.floor(X * co - yy * si + cx), ny = Math.floor(X * si + yy * co + cy); if (!on(nx, ny, z)) { edge = true; break; } bx = nx; by = ny; }
        const s = ((H - 1 - z) * L + bx) * 4, q0 = p[s >> 2], q = q0 >= 4 && shell[s >> 2] && (by - m.mid) / m.hw < SPAN[q0][0] ? 0 : q0;   // para dentro da peca ainda e carro
        if (edge && q === 0 && m.well(bx, z) && by >= W - 24) { out[o] = 15; out[o + 1] = 13; out[o + 2] = 19; out[o + 3] = CODE.well; continue; }
        if (q || (edge && (!on(bx, by + 2, z) || bx > car.ox + car.len * 0.95 || bx < car.ox + car.len * 0.05))) {
          const c = (q * L + x) * 4, K = m.cap; if (!edge && K[c + 3]) { out[o] = K[c]; out[o + 1] = K[c + 1]; out[o + 2] = K[c + 2]; out[o + 3] = K[c + 3]; continue; } const i = s;
          const t = (by * L + bx) * 4; if (!q && d[i + 3] === CODE.paint && m.roof[bx] - z < 2 && T[t + 3] === CODE.paint) { out[o] = out[o + 1] = out[o + 2] = T[t]; out[o + 3] = CODE.paint; continue; }   // a quina do capo leva a cor de cima: sem tracejado
          if (d[i + 3]) { out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; out[o + 3] = d[i + 3]; continue; }
        }
        let r = 0, g = 0, bl = 0, n = 0, code = 0; for (let k = -1.4; k < 1.5; k += 1.4) { const yy = Y + k, nx = Math.floor(X * co - yy * si + cx), ny = Math.floor(X * si + yy * co + cy); if (!on(nx, ny, z)) continue; const i = (ny * L + nx) * 4; if (!T[i + 3] || (code && T[i + 3] !== code)) continue; code = T[i + 3]; r += T[i]; g += T[i + 1]; bl += T[i + 2]; n++; }
        if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = bl / n; out[o + 3] = code; } else if (d[s + 3]) { out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = d[s + 3]; }
      }
    }
  }
  /* onde ficam as rodas, as luzes e a ponteira neste angulo; z conta do chao */
  const put = (x, y, z = 0) => ({ x: (x - cx) * co + y * si + ox, y: oy + (-(x - cx) * si + y * co) * PITCH - z * gap });
  return { w, h, ox, oy, d: out, put, near: m.hw, co };
}
