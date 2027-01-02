"""street-cars.py - folhas com carros de lado -> um PNG por carro, todos na mesma escala (48 pixels por metro).

    python tools/street-cars.py <pasta das imagens> [carro ...]

Cada folha tem de 1 a 4 carros verdes, um embaixo do outro, com a frente para a direita.
Sai art/cars/<id>.png e art/cars.json, com o tamanho e as rodas de cada um, e art/aros.png, com
a roda da frente de cada carro em resolucao maior: na rua ela tem o dobro dos pixels da lataria."""
import sys, os, json, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); from street_common import *

PPM = 48
SHEETS = {   # arquivo: [(id, comprimento em mm)]; None pula o desenho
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
 'car_sheet_transparent.png': [('chevrolet-opala-coupe', 4740), ('chevrolet-opala-sedan', 4795), ('chevrolet-omega-sedan', 4738), ('chevrolet-omega-suprema', 4768)],
 'Pixel_art_cars_sheet_adb2bce4.jpg': [('chevrolet-kadett', 4010), ('chevrolet-astra-99', 4110), ('chevrolet-astra-gsi', 4199), ('chevrolet-chevette-73', 4124)],
 'Quatro Carros Verdes em Pixel Art (1).png': [('chevrolet-corsa-wind', 3729), ('chevrolet-corsa-sedan', 4026), ('chevrolet-corsa-c', 3822), (None, 0)],
 'Pixel_art_car_sheet_e972a38b.jpg': [('vw-gol-gti', 3849), ('vw-voyage-quadrado', 4072), ('vw-voyage-g5', 4230), ('vw-santana', 4527)],
 'Pixel_art_car_sprite_sheet_89777738.png': [('fiat-uno-turbo', 3644), ('fiat-uno-novo', 3770), ('fiat-palio', 3850), ('fiat-marea', 4391)],
 'Pixel_art_car_sheet_dc4e9b5f.png': [('vw-golf-mk4', 4149), ('ford-maverick-gt', 4580), ('ford-escort-xr3', 4060), ('ford-f1000', 5060)],
 'Pixel_art_car_sprite_sheet_0cec14bf.png': [('vw-jetta-gli', 4702), ('vw-up-tsi', 3689), ('chevrolet-cruze-sedan', 4665), ('chevrolet-cruze-hatch', 4448)],
 'Pixel_art_car_sprites_378b93e7.png': [('fiat-punto-tjet', 4065), ('honda-civic-g10', 4637)],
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

BR = {c for f, l in SHEETS.items() if f.startswith(('car_sheet', 'Pixel_art_cars', 'Quatro Carros', 'Pixel_art_car_sheet_e97', 'Pixel_art_car_sprite', 'Pixel_art_car_sheet_dc4', 'Pixel_art_car_sprites')) for c, _ in l}   # as folhas dos brasileiros
def unaerial(o):
    """tira a antena: risco fino e escuro acima da linha do teto"""
    al = o[..., 3] > 0; H, W = al.shape; top = np.where(al.any(0), al.argmax(0), H); roof = np.array([np.median(top[max(0, x - 14):x + 15]) for x in range(W)]); c = o[..., :3].astype(int); tall = [x for x in range(int(W * .05), int(W * .62)) if top[x] < roof[x] - 3]
    for x in {q for t in tall for q in range(t - 7, t + 8)}:
        o[top[x]:max(top[x], int(roof[x])), x] = 0
    for b in boxes(o[..., 3] > 0, 1):
        if b[4].sum() < 60: o[b[1]:b[3], b[0]:b[2]][b[4]] = 0
    return o
def unrail(o):
    """tira o rack preto de fabrica: no lugar dele entra o da garagem"""
    c = o[..., :3].astype(int); g = (o[..., 3] > 0) & (c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 14); H, W = g.shape
    for x in range(int(W * .08), int(W * .56)):
        t = int((o[:, x, 3] > 0).argmax()); n = next((k for k in range(9) if g[t + k, x]), 0); o[t:t + n, x] = 0
    return o

def sill(o, ws):
    """ultima linha da soleira, entre as rodas: se saiu tracejada, sai inteira"""
    a, b = int(ws[0][0] + ws[0][1] + 3), int(ws[1][0] - ws[1][1] - 3); al = o[..., 3] > 0
    for y in range(o.shape[0] - 1, o.shape[0] // 2, -1):
        n = al[y, a:b].mean()
        if n > .85: break
        o[y, a:b] = 0
    return o
AERIAL = ('vw-golf-mk4', 'vw-gol-gti', 'vw-voyage-g5', 'vw-jetta-gli', 'vw-up-tsi', 'chevrolet-cruze-sedan', 'chevrolet-cruze-hatch')

def unpink(v):
    """vidro desenhado sobre fundo magenta fica roxo: volta ao cinza azulado dos outros"""
    c = v[..., :3].astype(float); p = np.minimum(c[..., 0], c[..., 2]) - c[..., 1]; t = (v[..., 3] > 0) & (p > 3) & (c[..., 0] < 1.25 * c[..., 2] + 4); l = c @ LUM
    for i, k in enumerate((.72, .84, 1.04)): v[..., i] = np.where(t, np.clip(l * k * .80, 0, 255), v[..., i])
    return v

RIM = 2.6   # pixels do recorte da roda para cada pixel da lataria
def rim(v, o, k):
    """a roda da frente, recortada da folha antes de reduzir"""
    ws = wheels(o)
    if len(ws) < 2: return None
    x, r = ws[1][0] / k, ws[1][1] / k; h = v.shape[0]; s = r * 1.12; cy = h - r; x0, y0, n = int(round(x - s)), int(round(cy - s)), int(round(2 * s)); pad = n
    big = np.zeros((h + 2 * pad, v.shape[1] + 2 * pad, 4), np.uint8); big[pad:pad + h, pad:pad + v.shape[1]] = v; c = Image.fromarray(big[pad + y0:pad + y0 + n, pad + x0:pad + x0 + n]); m = int(round(n * k * RIM))
    return np.array(c.resize((m, m), Image.BOX if m < n else Image.NEAREST)), round(ws[1][1] * RIM, 2)

def sheet(job):
    path, cars = job; a = load(path); pink = path.endswith('.jpg'); m = a[..., 3] > 127; rows = m.sum(1) > 2; e = np.nonzero(np.diff(np.r_[0, rows, 0]))[0].reshape(-1, 2); bands = [b for b in e if b[1] - b[0] > 60]; res = []
    if len(cars) == 1: bands = [(0, int(a.shape[0] * .40))]; a = a[:, :int(a.shape[1] * .69)]; m = a[..., 3] > 127
    while len(bands) > len(cars):   # pedaco solto (antena): junta na faixa mais perto
        i = min(range(len(bands) - 1), key=lambda i: bands[i + 1][0] - bands[i][1]); bands[i] = (bands[i][0], bands[i + 1][1]); del bands[i + 1]
    assert len(bands) == len(cars), (path, bands)
    for (y0, y1), (cid, mm) in zip(bands, cars):
        if not cid: continue
        b = max(boxes(m[y0:y1], 400, 3), key=lambda b: b[4].sum()); v = crop(a[y0:y1], b); v = unpink(v) if pink else v; w = round(mm / 1000 * PPM); k = w / v.shape[1]
        o = unedge(shrink(v, w, v.shape[0] * k, 56)); c = o[..., :3].astype(int); green = (o[..., 3] > 0) & (c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 14); lum = c @ LUM
        ref = np.percentile(lum[green & (lum > 40)], 55); gain = 96 / ref          # o mesmo verde em todas as folhas
        o[green, :3] = np.clip(c[green] * gain, 0, 255); o = unaerial(o) if cid in AERIAL else unrail(o) if cid == 'fiat-uno-novo' else o; ys = np.nonzero(o[..., 3].any(1))[0]; o = o[ys[0]:ys[-1] + 1]; o = sill(o, wheels(o)) if cid in BR else o
        Image.fromarray(o).save(os.path.join(OUT, 'cars', cid + '.png'), optimize=True); res.append((cid, {'w': o.shape[1], 'h': o.shape[0], 'wheels': wheels(o), 'gain': round(float(gain), 2)}, rim(v, o, k)))
    return res

def aros(got, only):
    """as rodas de fabrica num atlas so: art/aros.json diz onde esta cada uma e o raio do pneu nela"""
    A, P = os.path.join(OUT, 'aros.json'), os.path.join(OUT, 'aros.png'); box = json.load(open(A)) if only and os.path.exists(A) else {}; all_ = {}
    if box: big = np.array(Image.open(P).convert('RGBA')); all_ = {i: (big[y:y + n, x:x + n], r) for i, (x, y, n, r) in box.items()}
    all_.update((i, w) for i, _, w in got if w); W, x, y, row, pos = 1000, 0, 0, 0, {}
    for i, (v, r) in all_.items():
        n = v.shape[0]
        if x + n > W: x, y, row = 0, y + row + 1, 0
        pos[i] = [x, y, n, r]; x += n + 1; row = max(row, n)
    o = np.zeros((y + row, W, 4), np.uint8)
    for i, (x, y, n, _) in pos.items(): o[y:y + n, x:x + n] = all_[i][0]
    o[..., 3] = np.where(o[..., 3] > 127, 255, 0); o[o[..., 3] == 0] = 0; Image.fromarray(o).quantize(255, method=Image.FASTOCTREE, dither=0).save(P, optimize=True); json.dump(pos, open(A, 'w'))

if __name__ == '__main__':
    src = sys.argv[1]; only = sys.argv[2:]; os.makedirs(os.path.join(OUT, 'cars'), exist_ok=True); J = os.path.join(OUT, 'cars.json')   # com nomes depois da pasta, refaz so as folhas desses carros
    todo = [(os.path.join(src, f), c) for f, c in SHEETS.items() if not only or any(i in only for i, _ in c)]; data = json.load(open(J)) if only else {}
    with ProcessPoolExecutor() as ex: got = [x for r in ex.map(sheet, todo) for x in r]
    data.update((i, d) for i, d, _ in got); aros(got, only)
    json.dump(data, open(J, 'w'), indent=0); [print(k, v) for k, v in data.items() if not only or any(k == i for _, c in todo for i, _ in c)]
