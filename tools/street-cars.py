"""street-cars.py - folhas com carros de lado -> um PNG por carro, todos na mesma escala (48 pixels por metro).

    python tools/street-cars.py <pasta das imagens>

Cada folha tem de 1 a 4 carros verdes, um embaixo do outro, com a frente para a direita.
Sai art/cars/<id>.png e art/cars.json, com o tamanho e as rodas de cada um."""
import sys, os, json, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); from street_common import *

PPM = 48
SHEETS = {   # arquivo: [(id, comprimento em mm)]
 'Quatro Ícones Verdes em Pixel Art.png': [('toyota-supra-mk4', 4515), ('dodge-charger-1970', 5283), ('honda-s2000', 4135), ('honda-nsx', 4425)],
 'Quatro Cupês Verdes em Pixel Art.png': [('nissan-350z', 4310), ('infiniti-g35-coupe', 4628), ('bmw-m3-e46', 4492), ('mazda-rx7-fd', 4295)],
 'Carros Esportivos Verdes em Pixel Art.png': [('mitsubishi-evo-8', 4490), ('ford-mustang-2005', 4765), ('lamborghini-gallardo', 4300), ('porsche-cayman-987', 4341)],
 'cars_transparent.png': [('aston-martin-db9', 4710), ('audi-le-mans-quattro', 4370), ('chevrolet-corvette-c6', 4460), ('chevrolet-chevette', 4160)],
 'Sprite sheet de carros verdes em pixel art.png': [('chevrolet-vectra-b', 4495), ('vw-golf-mk3', 4020), ('alfa-romeo-156-gta', 4430), ('toyota-chaser-jzx100', 4715)],
 'Pixel_art_car_sheet_caf188e9.png': [('bmw-m3-e30', 4346), ('bmw-m5-e60', 4855), ('bmw-m5-f90', 4965), ('bmw-m3-g80', 4794)],
 'Pixel_art_car_sheet_51ea7b98.png': [('porsche-boxster-986', 4315), ('porsche-930', 4291), ('porsche-992-gt3-rs', 4572), ('porsche-991-gt2-rs', 4549)],
 'Pixel_art_car_sheet_495ed3f4.png': [('porsche-carrera-gt', 4613), ('porsche-918', 4643), ('nissan-gtr-r35', 4655), ('ford-mustang-2018', 4784)],
 'Pixel_art_car_sheet_a2f953be.png': [('lamborghini-murcielago', 4610), ('mclaren-f1', 4287), ('ferrari-599', 4665), ('vw-golf-mk7', 4255)],
 'Pixel_art_vehicles_side_view_e745a19a.png': [('dodge-ram-1994', 5700), ('mercedes-1113', 6900), ('scania-v8', 5900)],
 'Ficha Pixel Art do Skyline Verde.png': [('nissan-skyline-r34', 4600)],
}
OUT = os.path.join(os.path.dirname(__file__), '..', 'art')

def wheels(v):
    """a silhueta do pneu perto do chao e um arco: a largura de cada linha da o raio"""
    al = v[..., 3] > 0; h, w = al.shape; g = np.nonzero(al[h - 3:].any(0))[0]; isl = [k for k in np.split(g, np.nonzero(np.diff(g) > 8)[0] + 1) if len(k) > 4]; out = []
    for k in isl:
        c = (k[0] + k[-1] + 1) / 2; rs, cs = [], []
        for n in range(3, 11):
            row = al[h - 1 - n]; x = int(c)
            if not row[x]: continue
            a = b = x
            while a > 0 and row[a - 1]: a -= 1
            while b < w - 1 and row[b + 1]: b += 1
            half = (b - a + 1) / 2; t = n + .5
            if half > 34: break
            rs.append((half * half + t * t) / (2 * t)); cs.append((a + b + 1) / 2)
        if rs: out.append([round(float(np.median(cs)), 1), round(float(np.median(rs)), 1)])
    return out

def sheet(job):
    path, cars = job; a = load(path); m = a[..., 3] > 127; rows = m.sum(1) > 2; e = np.nonzero(np.diff(np.r_[0, rows, 0]))[0].reshape(-1, 2); bands = [b for b in e if b[1] - b[0] > 60]; res = []
    if len(cars) == 1: bands = [(0, int(a.shape[0] * .40))]; a = a[:, :int(a.shape[1] * .69)]; m = a[..., 3] > 127
    while len(bands) > len(cars):   # pedaco solto (antena): junta na faixa mais perto
        i = min(range(len(bands) - 1), key=lambda i: bands[i + 1][0] - bands[i][1]); bands[i] = (bands[i][0], bands[i + 1][1]); del bands[i + 1]
    assert len(bands) == len(cars), (path, bands)
    for (y0, y1), (cid, mm) in zip(bands, cars):
        b = max(boxes(m[y0:y1], 400, 3), key=lambda b: b[4].sum()); v = crop(a[y0:y1], b); w = round(mm / 1000 * PPM); k = w / v.shape[1]
        o = unedge(shrink(v, w, v.shape[0] * k, 56)); c = o[..., :3].astype(int); green = (o[..., 3] > 0) & (c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 14); lum = c @ LUM
        ref = np.percentile(lum[green & (lum > 40)], 55); gain = 96 / ref          # o mesmo verde em todas as folhas
        o[green, :3] = np.clip(c[green] * gain, 0, 255); ys = np.nonzero(o[..., 3].any(1))[0]; o = o[ys[0]:ys[-1] + 1]
        Image.fromarray(o).save(os.path.join(OUT, 'cars', cid + '.png'), optimize=True); res.append((cid, {'w': o.shape[1], 'h': o.shape[0], 'wheels': wheels(o), 'gain': round(float(gain), 2)}))
    return res

if __name__ == '__main__':
    src = sys.argv[1]; os.makedirs(os.path.join(OUT, 'cars'), exist_ok=True)
    with ProcessPoolExecutor() as ex: data = dict(x for r in ex.map(sheet, [(os.path.join(src, f), c) for f, c in SHEETS.items()]) for x in r)
    json.dump(data, open(os.path.join(OUT, 'cars.json'), 'w'), indent=0); [print(k, v) for k, v in data.items()]
