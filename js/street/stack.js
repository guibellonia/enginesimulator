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
/* onde cada tipo de peca comeca e acaba na largura: -1 e a lateral de la, 0 o meio e 1 a de ca.
   A lamina da asa nao vai ate o lado de la: inteira, de tao de lado, ela vira um bloco em pe */
export const PART = { body: 0, blade: 1, hood: 2, under: 3, flare: 4, tip: 5, side: 6, skirt: 7, post: 8, tail: 9, fin: 10, rack: 11 };
const SPAN = [null, [0.12, 0.78], [-0.34, 0.34], [0.42, 1.0], [0.88, 1.08], [0.40, 0.66], [0.93, 1.07], [0.90, 1.05], [0.64, 0.76], [-0.80, 0.80], [-0.05, 0.05], [0.44, 0.54]], KINDS = SPAN.length;


/** luz: o que o desenho marca como farol, e o vermelho de refletor que ele deixou como moldura */
const glow = (d, i) => d[i + 3] === CODE.lamp || (d[i + 3] === CODE.solid && d[i] > 105 && d[i] > d[i + 1] * 1.9 && d[i] > d[i + 2] * 1.7);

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
  const glass = new Uint8Array(L), tone = []; let paints = [], gs = [0, 0, 0], gn = 0;
  for (let x = x0; x <= x1; x++) { let pick = null; for (let k = 1; k < 6; k++) { if (roof[x] - k < 0) break; const i = at(x, roof[x] - k), c = [d[i], d[i + 1], d[i + 2], d[i + 3]]; if (!pick && k > 1 && !glow(d, i) && (c[3] === CODE.paint || c[0] + c[1] + c[2] > 60)) pick = c; if (c[3] === CODE.paint && k < 5) paints.push(c[0]); } tone[x] = pick; }
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] === CODE.glass) { gs[0] += d[i]; gs[1] += d[i + 1]; gs[2] += d[i + 2]; gn++; } const pane = gn > 20 ? gs.map((v) => v / gn * 0.78) : [36, 47, 66];
  /* os vidros saem da forma do teto, e nao da cor: grelha e farol tambem sao escuros. O para-brisa vai do fim
     do teto ate o capo; o vigia desce ate a tampa, ou so ate a metade em quem tem a traseira caida */
  let flat0 = x1, flat1 = x0; for (let x = x0; x <= x1; x++) if (roof[x] >= peak - 2) { flat0 = Math.min(flat0, x); flat1 = Math.max(flat1, x); }
  /* onde acaba o vidro lateral, na frente, acaba a coluna: numa cunha de motor central o capo segue a linha do
     para-brisa, e nao ha dobra para achar */
  let nose = 0; for (let x = x0 + car.len * 0.5 | 0, gap = 0; x <= x1 && gap < 8; x++) { let n = 0; for (let z = belt; z < peak; z++) if (d[at(x, z) + 3] === CODE.glass) n++; if (n > 1) { nose = x; gap = 0; } else gap++; } if (nose > x0 + car.len * 0.77) nose = 0;   // tao na frente ja e sombra de farol
  /* o teto cai de leve antes do para-brisa: sem isto o vidro comecava no meio dele, feito calvicie */
  let brow = flat1 - 1; while (brow < x1 - 24 && roof[brow] - roof[brow + 8] < 2.4 && roof[brow + 8] > belt + 6) brow++;
  if (car.front !== false) for (let x = brow, n = 0; x <= x1 && roof[x] > belt + 1 && (n < 14 || x < nose + 4 || roof[x - 6] - roof[Math.min(x1, x + 6)] > 4); x++, n++) glass[x] = 1;
  if (car.back !== false) { let deck = x0; for (let x = flat0; x >= x0; x--) if (roof[x] <= belt + 3) { deck = x; break; } const fast = deck - x0 < car.len * 0.15, end = fast ? belt + (peak - belt) * 0.40 : belt + 2; for (let x = car.hatch ? Math.min(flat0, x0 + car.hatch + 2) : flat0 + 1; x >= x0 && roof[x] > end && !(car.lid && x <= car.lid.x); x--) glass[x] = car.back === 'grelha' ? 2 : 1; }
  /* o vidro de cima vai ate a coluna. Com moldura pintada em volta, e o perfil mostrando mais um pedaco dele na
     frente da coluna, pareciam dois vidros */
  const open = glass.map((v) => (v === 1 ? 1 : 0));
  /* teto de lona ou de carbono: so vale em trecho comprido; farol e grade nao tingem o capo */
  const own = new Uint8Array(L), other = (x) => !!tone[x] && tone[x][3] !== CODE.paint && !glass[x] && roof[x] > belt && tone[x][0] + tone[x][1] + tone[x][2] < 270;   // escuro: farol claro nao conta, senao vira listra no capo
  const g0 = glass.indexOf(1), g1 = glass.lastIndexOf(1);   // da ponta do vigia a ponta do para-brisa
  if (Array.isArray(car.top)) for (let x = g0; x <= g1; x++) if (!glass[x]) { own[x] = 1; tone[x] = car.top; }
  if (car.lid && car.lid.c) for (let x = x0; x <= car.lid.x; x++) { own[x] = 1; tone[x] = car.lid.c; }   // aerofolio preto de fabrica
  if (car.top === undefined) for (let x = x0; x <= x1;) { let e = x; while (e <= x1 && other(e) === other(x)) e++; if (other(x) && e - x > 13) { const s = [0, 0, 0]; for (let q = x; q < e; q++) for (let c = 0; c < 3; c++) s[c] += tone[q][c] / (e - x); for (let q = x; q < e; q++) { own[q] = 1; tone[q] = s; } } x = e; }
  paints.sort((a, b) => a - b); const P = Math.max(84, Math.min(108, paints[paints.length * 0.5 | 0] || 100));
  const bed = car.bed; const T = new Uint8ClampedArray(L * W * 4), plan = new Uint8Array(L * W);
  for (let x = x0; x <= x1; x++) for (let y = 0; y < W; y++) {
    const t = Math.abs(y - mid) / hw, e = Math.pow(Math.abs(2 * (x - x0) / (car.len - 1) - 1), 7); if (t > Math.pow(Math.max(0, 1 - e), car.boxy ? 0.10 : 0.22)) continue;
    const i = (y * L + x) * 4, cab = roof[x] > belt + 3, side = roof[x] <= belt || car.boxy ? 0.92 : 0.86 - 0.20 * (roof[x] - belt) / Math.max(1, peak - belt), inner = glass[x] && t < (open[x] ? side + 0.012 : side - 0.13), rim = glass[x] && !inner && t < side - 0.08 || inner && (!glass[x - 2] || !glass[x + 2]);   // o vidro acompanha a cabine, que estreita para cima
    plan[y * L + x] = 1;
    if (bed && x > bed.a && x < bed.b && t < (bed.tarp ? 0.90 : bed.wall + 0.03)) {   // cacamba: lona esticada sobre os arcos, ou o fundo dela
      const u = (x - bed.a) / (bed.b - bed.a), near = (y - mid) / hw; let c, f;
      if (bed.tarp) { c = bed.tarp; const w = u * bed.bows, e = Math.abs(w - Math.round(w)); f = 1.10 - 0.26 * t * t - 0.20 * Math.sin(Math.PI * (w % 1)) + (e < 0.035 ? 0.14 : 0) + 0.05 * Math.sin(x * 0.9 + y * 0.55); if (t > 0.84) f *= 0.66; }
      else if (bed.skin === 'madeira') { const k = y / 9 | 0; c = [158, 112, 70]; f = (y % 9 === 0 ? 0.56 : 0.86 + 0.22 * Math.abs(Math.sin(k * 2.7))) * (0.94 + 0.10 * Math.sin(x * 0.35 + k * 1.9)); }
      else { c = [66, 67, 74]; f = (y / 6 | 0) % 2 ? 1.12 : 0.74; }
      if (!bed.tarp) f *= (near > 0.25 ? 0.72 : 1) * (x > bed.b - 12 ? 0.80 + 0.016 * (bed.b - x) : 1); T.set([c[0] * f, c[1] * f, c[2] * f, 255], i); continue;
    }
    if (rim) { T.set([22, 22, 28, 255], i); continue; }
    if (inner && glass[x] === 2) { const s = (x >> 1) % 3; T.set(s ? [30, 30, 36, 255] : [62, 62, 70, 255], i); continue; }   // motor atras: tampa com grelha
    if (inner) { const s = Math.sin(((x - x0) * 0.9 + y * 0.55) * 0.12) > 0.72 ? 1.38 : 1; T.set([pane[0] * s, pane[1] * s, pane[2] * s, CODE.glass], i); continue; }
    if (car.band && x > g1 + 2 && t > car.band[0] && t < car.band[1]) { const f = 1.1 - 0.2 * t; T.set([32 * f, 32 * f, 36 * f, 255], i); continue; }
    const c = tone[x]; if (own[x] || (car.boxy && c && c[3] !== CODE.paint && !glass[x])) { const f = 1.06 - 0.16 * t * t; T.set([c[0] * f, c[1] * f, c[2] * f, 255], i); continue; }
    let f = 1.06 - 0.20 * t * t; if (!cab && x > x0 + car.len * 0.6) { const edge = Math.abs(t - 0.60 + (x1 - x) / car.len * 0.3); if (edge < 0.035) f = 1.34; else if (edge < 0.07) f = 0.86; }   // vincos do capo
    if (cab && t > side - 0.10 && t < side - 0.04) f = 0.80;   // borracha do teto
    const s = car.stripe && (!car.cabin || cab) && car.stripe(t, x); if (s) { T.set([s[0] * f, s[1] * f, s[2] * f, 255], i); continue; }
    const v = P * f; T.set([v, v, v, CODE.paint], i);
  }

  /* a cor de cima de cada peca, sem o contorno escuro e alisada ao longo do carro */
  const cap = new Float32Array(L * KINDS * 4); for (let q = 1; q < KINDS; q++) { const c = []; for (let x = 0; x < L; x++) { let hit = null; for (let z = H - 1; z >= 0; z--) { const i = at(x, z); if (d[i + 3] && p[i >> 2] === q && d[i] + d[i + 1] + d[i + 2] > 130) { hit = [d[i], d[i + 1], d[i + 2], d[i + 3]]; break; } } c.push(hit); } for (let x = 0; x < L; x++) { const near = []; for (let k = -3; k <= 3; k++) if (c[x + k]) near.push(c[x + k]); if (near.length) { near.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); cap.set(near[near.length >> 1], (q * L + x) * 4); } } }
  /* a lamina tem frente e tras marcadas, e escurece o que esta embaixo dela */
  const reach = (q) => { let a = L, e = -1; for (let i = 0; i < p.length; i++) if (p[i] === q) { a = Math.min(a, i % L); e = Math.max(e, i % L); } return e < 0 ? null : [a, e]; }, blade = reach(PART.blade), ramp = reach(PART.tail);
  if (blade) for (let x = blade[0] - 1; x <= blade[1]; x++) for (let y = 0; y < W; y++) { const t = (y - mid) / hw, i = (y * L + x) * 4; if (t > -0.45 && t < 0.86 && T[i + 3]) { T[i] *= 0.66; T[i + 1] *= 0.66; T[i + 2] *= 0.66; } }
  const well = (x, z) => { for (const [cx, r] of car.wheels) if (Math.hypot(x + 0.5 - cx, z + 0.5 - r) < r + (z < r ? 2.4 : 0.9)) return true; return false; };
  /* antena e outras pontas finas: existem num lugar so, e nao na largura toda do carro */
  const tall = new Int16Array(L).fill(H); for (let x = x0 + 4; x <= x1 - 4; x++) { let a = x, e = x; while (roof[a - 1] > roof[x] - 4) a--; while (roof[e + 1] > roof[x] - 4) e++; const n = Math.max(roof[a - 2], roof[e + 2]); if (e - a < 3 && roof[x] - n > 14) tall[x] = n; }   // larga e grade, e nao antena
  const hollow = (x, z, a) => { if (!bed || bed.tarp || x <= bed.a || x >= bed.b || z <= bed.floor || a >= bed.wall) return false; if (z <= bed.floor + 5 && a > bed.wall - 0.26) for (const [cx, r] of car.wheels) if (Math.abs(x - cx) < r * 0.92) return false; return true; };   // sobra a caixa de roda
  const DEEP = 14, occ = new Uint8Array(L * W * H), span = new Int16Array(H * 2).fill(-1);
  for (let z = 0; z < H; z++) for (let x = 0; x < L; x++) {
    if (!has(x, z)) continue; const q = p[(H - 1 - z) * L + x], shell = q === 0 || b[(H - 1 - z) * L + x] === 1, hole = shell && well(x, z); if (span[z * 2] < 0) span[z * 2] = x; span[z * 2 + 1] = x;
    const k = (z - belt) / Math.max(1, peak - belt), limit = z <= belt ? 1 : roof[x] > belt + 2 && !car.boxy ? 0.86 - 0.20 * k : 0.92;
    for (let y = 0; y < W; y++) {
      const t = (y - mid) / hw, a = Math.abs(t); let on;
      on = shell && plan[y * L + x] && a <= limit && !(hole && (t > 1 - DEEP / hw || t < DEEP / hw - 1 || z < 10));
      if (on && z > tall[x]) on = t > 0.69 && t < 0.735; if (on && hollow(x, z, a)) on = false;
      if (!on && q) on = t >= SPAN[q][0] && t <= SPAN[q][1];
      if (on) occ[(z * W + y) * L + x] = 1;
    }
  }
  /* farol e lanterna param no canto. O desenho e de lado, entao virado a ultima coluna se repete pela largura toda,
     e a luz virava uma faixa: nas alturas em que ha luz na ponta, ali entra a cor da lataria */
  const ends = [[x0, 1], [x1, -1]].map(([from, dir]) => {
    const lit = new Uint8Array(H), fill = new Array(H).fill(null), tip = (z) => { for (let k = 0; k < car.len * 0.2; k++) if (mine(from + dir * k, z)) return from + dir * k; return -1; }, px = (x, z) => { const i = at(x, z); return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
    for (let z = 0; z < H; z++) { const t = tip(z); if (t < 0) continue; for (let k = 0; k < 10; k++) if (mine(t + dir * k, z) && glow(d, at(t + dir * k, z))) { lit[z] = 1; break; } }
    /* a cor de cada linha na ponta, sem a luz; e os blocos de luz, com a moldura preta deles */
    const side = (z) => { const t = z >= 0 && z < H ? tip(z) : -1; return t < 0 ? null : px(t + dir * 2, z); }, dark = (c) => c && c[3] === CODE.solid && c[0] + c[1] + c[2] < 190, runs = []; for (let z = 0; z < H; z++) if (lit[z]) { const r = runs[runs.length - 1]; if (r && z - r[1] < 7) r[1] = z; else runs.push([z, z]); }
    for (const [a, b] of runs) {
      let lo = a - 1, hi = b + 1; if (dir > 0) { const same = (z, t) => { const c = side(z); return c && c[3] === CODE.solid && Math.abs(tip(z) - t) < 2; }; for (let k = 0; k < 12 && same(lo, tip(a)); k++) lo--; for (let k = 0; k < 12 && same(hi, tip(b)); k++) hi++; }   // atras a moldura vai junto; o para-choque fica, que ele avanca
      else for (let k = 1; k < 6; k++) { const c = side(lo - k); if (!dark(c)) { if (c && c[3] === CODE.paint) lo -= k - 1; break; } } if (dir < 0) for (let k = 1; k < 6; k++) { const c = side(hi + k); if (!dark(c)) { if (c && c[3] === CODE.paint) hi += k - 1; break; } }
      const past = (z, step) => { let c = side(z); for (let k = 0; k < 6 && c && glow(c, 0); k++) c = side(z += step); return c; }, under = past(lo - 1, -1), over = past(hi + 1, 1), lv = []; for (let z = a; z <= b; z++) { const t = tip(z); for (let k = 0, n = 0; t >= 0 && k < 44 && n < 6; k++) { const c = px(t + dir * k, z); if (c[3] === CODE.paint && c[0] > 56) { lv.push(c[0]); n++; } } } lv.sort((u, v) => u - v);
      const v = lv.length > 5 ? Math.min(P, lv[lv.length >> 1]) * 0.94 : 0, held = under && over && under[3] === CODE.solid && over[3] === CODE.solid, c = held && (b - a < 9 || !v) ? under : v ? [v, v, v, CODE.paint] : under || [38, 38, 44, 255];   // neblina dentro da grade, ou lanterna no chassi: a cor de volta dela
      for (let z = Math.max(0, lo); z <= Math.min(H - 1, hi); z++) fill[z] = c;
    }
    return fill;
  });
  return { L, W, H, occ, T, art, span, well, car, hw, mid, cap, roof, blade, ramp, open, ends };
}

/** desenha o volume girado. `gap` separa as camadas (so para mostrar) */
export function renderStack(m, yaw, gap = 1) {
  const { L, W, H, occ, T, art, span, car } = m, { d, p, b: shell } = art, co = Math.cos(yaw), si = Math.sin(yaw), cx = L / 2, cy = W / 2;
  const w = Math.ceil(L * co + W * Math.abs(si)) + 4, dep = Math.ceil((W * co + L * Math.abs(si)) * PITCH / 2) + 1, h = Math.ceil(H * gap) + dep * 2 + 4, ox = w / 2, oy = h - dep - 2;
  const out = new Uint8ClampedArray(w * h * 4), who = new Uint8Array(w * h), on = (x, y, z) => x >= 0 && y >= 0 && x < L && y < W && occ[(z * W + y) * L + x];
  const end = Math.abs(yaw) > 0.01 ? m.ends[yaw > 0 ? 0 : 1] : null, out2 = yaw > 0 ? -2 : 2;   // a ponta que este angulo mostra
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
        const s = ((H - 1 - z) * L + bx) * 4, q0 = p[s >> 2], q = q0 && shell[s >> 2] && ((by - m.mid) / m.hw < SPAN[q0][0] || (!edge && z < m.roof[bx])) ? 0 : q0; who[sy * w + sx] = q;   // para dentro da peca ainda e carro
        if (q === 0 && end) { const g = (y * L + x) * 4, c = end[z] && m.open[x] && T[g + 3] ? [T[g], T[g + 1], T[g + 2], T[g + 3]] : end[z]; if (c && (yaw > 0 ? x < car.ox + car.len * 0.2 : x > car.ox + car.len * 0.8) && on(x, y + 6, z) && (glow(d, s) || (m.roof[x] - z > 1 && (!on(x + out2, y, z) || (d[s + 3] !== CODE.paint && !on(x + out2 * 5, y, z)))))) { out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = c[3]; continue; } }
        /* por dentro da cacamba: a parede de la, e nao a lataria de fora */
        if (edge && q === 0 && car.bed && !car.bed.tarp && bx > car.bed.a && bx < car.bed.b && z > car.bed.floor && by < m.mid && m.roof[bx] - z > 2) { const b = car.bed, wood = b.skin === 'madeira', up = (z - b.floor) / (m.roof[bx] - b.floor), rib = (bx - b.a) % (wood ? 32 : 20) < 2; const c = wood ? [134, 94, 58] : [50, 51, 57], f = wood ? ((z - b.floor) % 7 === 0 ? 0.55 : 0.84 + 0.24 * up) * (rib ? 0.72 : 1) : (rib ? 1.35 : 0.82 + 0.34 * up); out[o] = c[0] * f; out[o + 1] = c[1] * f; out[o + 2] = c[2] * f; out[o + 3] = 255; continue; }
        if (edge && q === 0 && m.well(bx, z) && by >= W - 24) { out[o] = 15; out[o + 1] = 13; out[o + 2] = 19; out[o + 3] = CODE.well; continue; }
        if (q || (edge && (!on(bx, by + 2, z) || bx > car.ox + car.len * 0.95 || bx < car.ox + car.len * 0.05))) {
          const c = (q * L + x) * 4, K = m.cap; if (!edge && q === PART.blade && K[c + 3]) {   // por cima da lamina: clareia perto, escurece longe, e as duas bordas fecham
            const t = (y - m.mid) / m.hw, f = (0.96 + 0.22 * (x - m.blade[0]) / Math.max(1, m.blade[1] - m.blade[0])) * (0.86 + 0.20 * (t - 0.12) / 0.66), k3 = K[c + 3] === CODE.paint ? 104 / Math.max(1, K[c]) : 1; out[o] = K[c] * f * k3; out[o + 1] = K[c + 1] * f * k3; out[o + 2] = K[c + 2] * f * k3; out[o + 3] = K[c + 3]; continue; }
          if (q === PART.tail && K[c + 3] === CODE.paint) { const u = (m.ramp[1] - x) / Math.max(1, m.ramp[1] - m.ramp[0]), v = u > 0.90 ? 150 : u < 0.06 ? 62 : 84 + 34 * u; if (!edge || d[s] < 70) { out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = CODE.paint; continue; } }   // ducktail: uma rampa so, que clareia ate a beira de tras
          if (car.up && q === PART.tip && !edge && !(z < H - 1 && d[s - L * 4 + 3])) { out[o] = 24; out[o + 1] = 20; out[o + 2] = 26; out[o + 3] = 255; continue; }   // cano em pe: por cima so se ve a boca
          if (!edge && K[c + 3]) { out[o] = K[c]; out[o + 1] = K[c + 1]; out[o + 2] = K[c + 2]; out[o + 3] = K[c + 3]; continue; } const i = s;
          if (!q && m.open[bx] && m.roof[bx] - z < 5 && (m.roof[bx] - z < 4 || d[i + 3] !== CODE.paint)) { const w = (Math.round(m.mid) * L + bx) * 4; if (T[w + 3] !== CODE.paint) { out[o] = T[w]; out[o + 1] = T[w + 1]; out[o + 2] = T[w + 2]; out[o + 3] = T[w + 3]; continue; } }   // o vidro vai ate a coluna, sem tira pintada nem risco no meio
          const t = (by * L + bx) * 4; if (!q && m.roof[bx] - z < 3 && T[t + 3] === CODE.paint && d[i + 3] !== CODE.lamp) { out[o] = out[o + 1] = out[o + 2] = T[t]; out[o + 3] = CODE.paint; continue; }   // a quina do capo e da coluna leva a cor de cima: sem tracejado
          if (d[i + 3]) { out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; out[o + 3] = d[i + 3]; continue; }
        }
        /* degrau entre a cabine e a porta: e a lateral que continua, e nao uma faixa da cor de cima cortando os vidros */
        if (!edge && q === 0 && y > m.mid && m.roof[x] - z > 3 && !(car.bed && x > car.bed.a && x < car.bed.b)) { const u = ((H - 2 - z) * L + bx) * 4; if (d[u + 3]) { out[o] = d[u]; out[o + 1] = d[u + 1]; out[o + 2] = d[u + 2]; out[o + 3] = d[u + 3]; continue; } }
        let r = 0, g = 0, bl = 0, n = 0, code = 0; const foot = car.bed && !car.bed.tarp && x > car.bed.a && x < car.bed.b && z <= car.bed.floor + 5 && y < m.mid ? 6 : 0;   // o pe da parede de la ja e fundo
        for (const k of [0, -1.4, 1.4]) { const yy = Y + k, nx = Math.floor(X * co - yy * si + cx), ny = Math.floor(X * si + yy * co + cy); if (!on(nx, ny, z)) continue; const i = ((ny + foot) * L + nx) * 4; if (!T[i + 3] || (code && T[i + 3] !== code)) continue; code = T[i + 3]; r += T[i]; g += T[i + 1]; bl += T[i + 2]; n++; }
        if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = bl / n; out[o + 3] = code; } else if (d[s + 3]) { out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = d[s + 3]; }
      }
    }
  }
  /* risco escuro em volta de asa e capo, para nao sumirem na lataria da mesma cor */
  const own = (k) => who[k] === PART.blade || who[k] === PART.hood || who[k] === PART.post || who[k] === PART.fin || who[k] === PART.rack || (car.up && who[k] === PART.tip); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, o = k * 4; if (!out[o + 3] || own(k) || out[o + 3] === CODE.well) continue; if (own(k - 1) || own(k + 1) || own(k - w) || own(k + w)) { out[o] *= 0.50; out[o + 1] *= 0.50; out[o + 2] *= 0.50; } }
  /* onde ficam as rodas, as luzes e a ponteira neste angulo; z conta do chao */
  const put = (x, y, z = 0) => ({ x: (x - cx) * co + y * si + ox, y: oy + (-(x - cx) * si + y * co) * PITCH - z * gap });
  return { w, h, ox, oy, d: out, put, near: m.hw, co };
}
