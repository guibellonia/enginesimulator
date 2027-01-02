"""street_common.py - o que os conversores da arte do street view dividem."""
import numpy as np
from PIL import Image

LUM = np.array([.3, .59, .11])

def flood(ok):
    """tudo o que esta marcado e encosta na borda da imagem"""
    H, W = ok.shape; seen = np.zeros_like(ok); seen[0], seen[-1], seen[:, 0], seen[:, -1] = ok[0], ok[-1], ok[:, 0], ok[:, -1]
    while True:   # varre nas quatro direcoes ate parar de crescer: bem mais rapido que pixel a pixel
        n = seen.sum()
        for ax, rev in ((0, 0), (0, 1), (1, 0), (1, 1)):
            v = seen if not rev else np.flip(seen, ax); k = ok if not rev else np.flip(ok, ax); v = v if ax == 0 else v.T; k = k if ax == 0 else k.T
            for i in range(1, v.shape[0]): v[i] |= v[i - 1] & k[i]
        if seen.sum() == n: return seen

def load(path):
    """RGBA com alfa limpo. Se veio com fundo, tira: cor lisa qualquer, branco, xadrez ou a chave magenta.
    Ninguem precisa apagar fundo na mao antes de mandar a imagem."""
    a = np.array(Image.open(path).convert('RGBA'))
    if (a[..., 3] > 250).mean() <= .97: return a
    rgb = a[..., :3].astype(int); ring = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)]); mid = np.median(ring, 0)
    if min(mid[0], mid[2]) - mid[1] > 90:                    # magenta: sai em todo lugar, e a borda misturada com ele tambem
        pink = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]; out = pink > 46; near = pink > 12
        for _ in range(2): p = np.pad(out, 1); out |= near & (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])
        a[out, 3] = 0; return a
    lo = (rgb.min(2) > 225) & (rgb.max(2) - rgb.min(2) < 14)   # branco, ou xadrez claro
    if lo.reshape(-1)[:: 97].mean() < .15 or np.abs(mid - 255).max() > 40: lo = np.abs(rgb - mid).max(2) < 26
    a[flood(lo), 3] = 0; return a

def boxes(mask, min_area, join=1):
    """ilhas da mascara, com uma folga para juntar pedacos soltos da mesma peca"""
    from collections import deque
    k = max(1, join); H, W = mask.shape; h, w = -(-H // k), -(-W // k)
    small = np.zeros((h * k, w * k), bool); small[:H, :W] = mask; small = small.reshape(h, k, w, k).any((1, 3)); lab = np.zeros((h, w), int); n = 0; out = []
    for y, x in zip(*np.nonzero(small)):
        if lab[y, x]: continue
        n += 1; q = deque([(y, x)]); lab[y, x] = n; pts = []
        while q:
            i, j = q.popleft(); pts.append((i, j))
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    a, b = i + di, j + dj
                    if 0 <= a < h and 0 <= b < w and small[a, b] and not lab[a, b]: lab[a, b] = n; q.append((a, b))
        p = np.array(pts); y0, x0 = p.min(0) * k; y1, x1 = (p.max(0) + 1) * k
        own = np.zeros((h, w), bool); own[p[:, 0], p[:, 1]] = True
        m = mask[y0:min(H, y1), x0:min(W, x1)] & np.kron(own[y0 // k:y1 // k, x0 // k:x1 // k], np.ones((k, k), bool))[:min(H, y1) - y0, :min(W, x1) - x0]
        if m.sum() >= min_area:
            ys, xs = np.nonzero(m); out.append((x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1, m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
    return out

def reading(bs):
    """ordem de leitura: fileiras de cima para baixo, da esquerda para a direita"""
    rows = []
    for b in sorted(bs, key=lambda b: (b[1] + b[3]) / 2):
        c = (b[1] + b[3]) / 2
        for r in rows:
            if r[0] < c < r[1] or b[1] < (r[0] + r[1]) / 2 < b[3]: r[2].append(b); r[0] = min(r[0], b[1]); r[1] = max(r[1], b[3]); break
        else: rows.append([b[1], b[3], [b]])
    return [b for r in rows for b in sorted(r[2], key=lambda b: b[0])]

def crop(a, b):
    v = a[b[1]:b[3], b[0]:b[2]].copy(); v[~b[4], 3] = 0; return v

def shrink(v, w, h, colors=40, sharp=.35, alpha=.5):
    """muda de tamanho sem borrar: media por area e depois a cor mais proxima da paleta original"""
    w, h = max(1, int(round(w))), max(1, int(round(h))); al = (v[..., 3] > 127).astype(np.float32); rgb = v[..., :3].astype(np.float32)
    size = lambda c: np.array(Image.fromarray(c, 'F').resize((w, h), Image.BOX if w <= v.shape[1] else Image.NEAREST))
    A = size(al); C = np.dstack([size(rgb[..., i] * al) for i in range(3)]) / np.maximum(A, 1e-3)[..., None]
    if sharp:
        P = np.pad(C, ((1, 1), (1, 1), (0, 0)), 'edge'); blur = (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 4; C = np.clip(C + (C - blur) * sharp, 0, 255)
    px = rgb[al > 0]; pal = np.array(Image.fromarray(px[:: max(1, len(px) // 60000)].astype(np.uint8)[None]).quantize(colors, method=Image.MEDIANCUT).convert('RGB'))[0]; pal = np.unique(pal, axis=0).astype(np.float32)
    dist = ((C.reshape(-1, 1, 3) - pal[None]) ** 2 * np.array([.9, 1.4, .7])).sum(2); idx = np.argmin(dist, 1); far = dist[np.arange(len(idx)), idx] > 500   # cor rara (lanterna): fica a dela
    o = np.zeros((h, w, 4), np.uint8); o[..., :3] = np.where(far[:, None], C.reshape(-1, 3), pal[idx]).reshape(h, w, 3); o[..., 3] = (A >= alpha) * 255; o[o[..., 3] == 0] = 0
    return o

def unedge(v, depth=1.3, dark=52):
    """tira o contorno escuro de fora: cada pixel dele recebe a cor do vizinho de dentro"""
    v = v.copy(); h, w = v.shape[:2]; al = v[..., 3] > 0; lum = v[..., :3] @ LUM; d = np.where(al, 99., 0)
    for _ in range(4):
        p = np.pad(d, 1); d = np.where(al, np.minimum(d, np.minimum.reduce([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]]) + 1), 0)
    bad = al & (d <= depth) & (lum < dark); ok = al & ~bad
    for _ in range(4):
        todo = bad & ~ok
        if not todo.any(): break
        new = ok.copy()
        for y, x in zip(*np.nonzero(todo)):
            best = None
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    i, j = y + dy, x + dx
                    if (dy or dx) and 0 <= i < h and 0 <= j < w and ok[i, j]:
                        k = (d[i, j], -abs(dy) - abs(dx))
                        if best is None or k > best[0]: best = (k, v[i, j, :3].copy())
            if best: v[y, x, :3] = best[1]; new[y, x] = True
        ok = new
    return v

def unfringe(v, n=2):
    """restos claros do fundo branco na beirada"""
    v = v.copy()
    for _ in range(n):
        al = v[..., 3] > 0; p = np.pad(al, 1); edge = al & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]); c = v[..., :3].astype(int)
        v[edge & (c.min(2) > 150) & (c.max(2) - c.min(2) < 40), 3] = 0
    return v
