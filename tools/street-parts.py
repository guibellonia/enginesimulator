"""street-parts.py - folhas de pecas, rodas e vinis -> um atlas por tipo em art/parts.

    python tools/street-parts.py <pasta das imagens> [asas escapes arcos aero rodas vinis teto]

Tudo sai no dobro do tamanho em que aparece no carro: quem encaixa (js/street/kits.js)
reduz para a medida de cada um. `art/parts.json` guarda a caixa de cada peca, em ordem."""
import sys, os, json, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); from street_common import *
OUT = os.path.join(os.path.dirname(__file__), '..', 'art')

def level(o):
    c = o[..., :3].astype(int); g = (o[..., 3] > 0) & (c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 14); l = c @ LUM
    if g.sum() > 20: o[g, :3] = np.clip(c[g] * 96 / max(30, np.percentile(l[g & (l > 30)], 60)), 0, 255)
    return o

def cells(a, cols, rows):
    H, W = a.shape[:2]; out = []
    for r in range(rows):
        for c in range(cols):
            y, x = H * r // rows, W * c // cols; s = a[y:H * (r + 1) // rows, x:W * (c + 1) // cols]; m = s[..., 3] > 110; bs = boxes(m, 60, 6)
            keep = np.zeros_like(m)
            for b in bs: keep[b[1]:b[3], b[0]:b[2]] |= b[4]
            ys, xs = np.nonzero(keep); v = s[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(); v[..., 3] = np.where(keep[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 255, 0); out.append(v)
    return out

def parts(a, want, join=4, least=700):
    bs = reading(boxes(a[..., 3] > 127, least, join))
    if len(bs) != want: print('   achei', len(bs), 'de', want)
    return [crop(a, b) for b in bs]

def atlas(name, imgs, width=900):
    x = y = row = 0; pos = []
    for v in imgs:
        h, w = v.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 2, 0
        pos.append([x, y, w, h]); x += w + 2; row = max(row, h)
    o = np.zeros((y + row, max(p[0] + p[2] for p in pos), 4), np.uint8)
    for v, (x, y, w, h) in zip(imgs, pos): o[y:y + h, x:x + w] = v
    os.makedirs(os.path.join(OUT, 'parts'), exist_ok=True); im = Image.fromarray(o); im.save(os.path.join(OUT, 'parts', name + '.png'), optimize=True); return name, pos

def fit(v, w=None, h=None, colors=36, **k):
    H, W = v.shape[:2]; s = w / W if w else h / H; return shrink(v, W * s, H * s, colors, **k)

def job(a):
    kind, src = a; f = lambda n: load(os.path.join(src, n))
    if kind == 'asas':
        P = parts(f('Coleção Pixel Art de Aerofólios Automotivos.png'), 24); return atlas(kind, [level(unfringe(fit(v, w=v.shape[1] * .31))) for v in P])
    if kind == 'escapes':
        P = parts(f('Grade de escapamentos em pixel art.png'), 20); N = parts(f('Car_exhaust_pixel_art_sheet_861c148c.png'), 20, 6, 1500); new = (0, 1, 2, 3, 4, 8, 11, 15, 19)   # os desta folha que se leem melhor no tamanho do carro
        return atlas(kind, [fit(N[i], w=N[i].shape[1] * .145) if i in new else fit(v, w=v.shape[1] * .22) for i, v in enumerate(P)])
    if kind == 'teto':
        P = parts(f('Pixel_art_roof_racks_sheet_a107f6c6.png'), 6, 10, 3000); return atlas(kind, [shrink(v, v.shape[1] * .245, v.shape[0] * .205, 36) for v in P], 600)
    if kind == 'arcos':
        P = parts(f('fender_flares_transparent.png'), 16); return atlas(kind, [level(unfringe(fit(v, w=v.shape[1] * .29), 1)) for v in P])
    if kind == 'aero':
        P = parts(f('aero_parts_transparent.png'), 20, 5, 1500); return atlas(kind, [level(unfringe(fit(v, w=v.shape[1] * .31), 1)) for v in P], 700)
    if kind == 'rodas':
        P = parts(f('Pixel_art_car_wheel_rims_a101f920.png'), 24, 4, 3000) + parts(f('Sprite Sheet de Aros Pixel Art Metálicos.png'), 24, 2, 3000); return atlas(kind, [shrink(v, 64, 64, 28) for v in P], 800)
    P = cells(f('Adesivos Pixelados Tribais para Carros.png'), 2, 4) + cells(f('Cartela Pixel Art de Adesivos Coloridos.png'), 2, 4); return atlas('vinis', [fit(v, w=400, colors=24, sharp=.2, alpha=.42) for v in P], 820)

if __name__ == '__main__':
    with ProcessPoolExecutor() as ex: data = dict(ex.map(job, [(k, sys.argv[1]) for k in (sys.argv[2:] or ('asas', 'escapes', 'arcos', 'aero', 'rodas', 'vinis', 'teto'))]))
    if sys.argv[2:]: data = {**json.load(open(os.path.join(OUT, 'parts.json'))), **data}   # so as folhas pedidas
    json.dump(data, open(os.path.join(OUT, 'parts.json'), 'w'))
    for k, v in data.items(): print(k, len(v), 'pecas, larguras', [p[2] for p in v][:24])
