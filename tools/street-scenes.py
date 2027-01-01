"""street-scenes.py - cenarios do street view -> art/scenes/<lugar>-longe.png, -meio.png e -coisas.png

    python tools/street-scenes.py <pasta das imagens>

As faixas de fundo viram uma tira comprida, com as emendas pontilhadas. As coisas de beira de
estrada saem ja na altura em que aparecem (em pixels do jogo) e vao para um atlas por lugar."""
import sys, os, json, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); from street_common import *
OUT = os.path.join(os.path.dirname(__file__), '..', 'art')
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + .5) / 16
J = 'Pixel_art_roadside_objects_sprites_'; B = 'Pixel_art_building_fronts_'; G = 'Pixel_art_racing_game_'
P = lambda f, n, **k: (f + '.png', n, k)   # nome = altura; a ordem e a de leitura, '-' pula

PLACES = {
 'deserto': {
  'longe': [G + 'layer_9ffaa177.png', G + 'landscape_bacacb9b.png'], 'meio': ['Desert_racing_game_parallax_layer_210ed30a.png'],
  'coisas': [
   ('Pixel_art_desert_roadside_objects_230d4420.png', 'cacto1:150 cacto2:118 josue1:112 seca1:104 barril1:66 ocotillo1:72 pedra1:58 figueira1:58 agave1:50 arbusto1:48 pedrinhas1:30 bola1:36 capim1:38 cranio:26'),
   ('Pixel_art_desert_roadside_objects_3c5c891c.png', 'cacto3:158 cacto4:122 josue2:118 seca2:104 pedra2:74 barril2:54 ocotillo2:70 figueira2:56 agave2:48 arbusto2:46 bola2:32 capim2:34 pedrinhas2:28 -'),
   (J + '7fc6583f.png', 'caixadagua:236 motel:204 - poste:226 luz:232 - porteira:62 picape:84 bomba:82 cerca:54 losango:86 escudo:84 caixacorreio:48 tambor:42'),
   (J + '73cfa159.png', '- - outdoor:190 - - placa:112 - - - - - - - -')],
  'predios': [(B + '77eb29dc.png', 'lanchonete:128 hotel:152 posto1:118 saloon:190 oficina:154 adobe:128'), (B + '8801593d.png', '- - posto2:122 - oficina2:160 -')]},
 'toquio': {
  'longe': ['Pixel_art_Tokyo_skyline_background_bb878c8d.png'], 'meio': ['Pixel_art_Tokyo_racing_panorama_72125221.png', 'Pixel_art_Tokyo_racing_panorama_7cd4b7e5.png'],
  'coisas': [
   (G + 'sprites_93f40f27.png', 'poste:232 luz:230 letreiro:190 portico:214 caixadagua:168 pedagio:92 placaazul:108 maquina1:74 maquina2:74 semaforo:120 telefone:66 seta:56 lanternas:44 moto:56 cone:30'),
   (G + 'objects_b5cb4924.png', 'cerejeira1:190 cedro:214 pinheiro:150 carpas:206 bambu:150 cerejeira2:128 torii:136 ponto:112 - hortensia:54 moita:50 lanterna:72 jizo:52 pedra:50')],
  'predios': [(G + 'buildings_aa7a6af5.png', 'izakaya1:250 fliperama1:244 mercado1:236 ramen1:226 neon1:262 capsula1:258'), (G + 'buildings_1e337d23.png', 'izakaya2:214 fliperama2:232 mercado2:252 ramen2:232 neon2:262 capsula2:254')]},
 'rio': {
  'longe': ['Pixel_art_Rio_de_Janeiro_fef54b0d.png', 'Pixel_art_Rio_de_Janeiro_813f820f.png'], 'meio': ['Pixel_art_Rio_racing_panorama_d736ac65.png', 'Pixel_art_Rio_racing_panorama_b13ee6b8.png'],
  'coisas': [
   (J + '32eba33c.png', 'palmeira:246 - coqueiro1:176 ipeamarelo:156 iperosa:148 mangueira:150 embauba:156 bananeira:112 - primavera:70 costela:60 bromelia:52 - pedra:48'),
   (J + '616a5e8d.png', 'orelhao:86 poste:226 - placa:116 losango:86 quiosque:110 guardasol1:84 pneus1:62 pontoonibus:104 caramelo1:40 pedagio:96 frade:44 pipa:72 relogio:132'),
   (J + '1cfde7cf.png', '- luz:236 - - - - quiosque2:118 guardasol2:84 - - pneus2:58 caramelo2:38 - -')],
  'predios': [(B + '73d34ebf.png', 'padaria1:232 bar1:138 predio1:272 casa1:206 ruina1:210 modernista1:186'), (B + '754ea133.png', 'padaria2:228 bar2:136 predio2:276 casa2:212 ruina2:212 modernista2:184')]}}

def strip(paths, loose=False, w=1024, h=256, seam=150):
    """cada faixa emenda na seguinte, e a ultima na primeira, com pontilhado. loose: um pedaco so, que some nas pontas"""
    ims = []
    for p in paths:
        a = load(p); k = w / a.shape[1]; v = shrink(a, w, a.shape[0] * k, 72, sharp=.25); o = np.zeros((h, w, 4), np.uint8); n = min(h, v.shape[0]); o[h - n:] = v[v.shape[0] - n:]; ims.append(o)
    step = w - seam; L = step * len(ims); out = np.zeros((h, L, 4), np.uint8); d = np.tile(BAYER, (h // 4 + 1, seam // 4 + 1))[:h, :seam]
    for i, v in enumerate(ims): x = i * step; out[:, x + seam:x + step] = v[:, seam:step]
    for i, v in enumerate(ims):
        prev = ims[i - 1]; x = i * step; A, C = prev[:, step:w].astype(int), v[:, :seam].astype(int)   # corta na coluna em que as duas mais se parecem
        gap = np.abs(A - C).sum((0, 2)) / h; gap = np.convolve(np.pad(gap, 4, 'edge'), np.ones(9) / 9, 'valid'); c = 12 + int(np.argmin(gap[12:-12])); t = np.clip((np.arange(seam) - c) / 16 + .5, 0, 1)[None, :]
        out[:, x:x + seam] = np.where((t > d)[..., None], v[:, :seam], prev[:, step:w])
    if loose:   # em vez de emendar a ultima na primeira, as duas pontas se desfazem
        n = 90; out = np.concatenate([ims[0][:, :seam], out[:, seam:], ims[-1][:, step:w]], 1); L = out.shape[1]; d = np.tile(BAYER, (h // 4 + 1, n // 4 + 1))[:h, :n]; f = np.linspace(0, 1, n)[None, :]; out[:, :n][f < d] = 0; out[:, L - n:][f[:, ::-1] < d] = 0
    return out

def noline(a):
    """tira a linha fina de chao embaixo dos predios: o que tem 6 pixels ou menos de altura"""
    m = a[..., 3] > 127; H = m.shape[0]; up = np.zeros(m.shape, np.int16); dn = np.zeros(m.shape, np.int16)
    for y in range(H): up[y] = np.where(m[y], (up[y - 1] if y else 0) + 1, 0)
    for y in range(H - 1, -1, -1): dn[y] = np.where(m[y], (dn[y + 1] if y < H - 1 else 0) + 1, 0)
    a = a.copy(); a[(up + dn - 1) <= 7, 3] = 0; return a

def place(job):
    name, src = job; d = PLACES[name]; f = lambda n: os.path.join(src, n); os.makedirs(os.path.join(OUT, 'scenes'), exist_ok=True)
    for k in ('longe', 'meio'): Image.fromarray(strip([f(n) for n in d[k]], k == 'meio' and name == 'rio')).save(os.path.join(OUT, 'scenes', f'{name}-{k}.png'), optimize=True)
    got = {}; note = []
    for kind in ('coisas', 'predios'):
        for file, names in d[kind]:
            a = load(f(file)); names = names.split()
            if kind == 'predios': a = noline(a)
            bs = reading(boxes(a[..., 3] > 127, 1500, 10))
            if len(bs) != len(names): note.append(f'{name} {file}: achei {len(bs)}, esperava {len(names)}')
            for b, n in zip(bs, names):
                if n == '-': continue
                n, h = n.split(':'); v = crop(a, b); got[n] = (shrink(v, v.shape[1] * int(h) / v.shape[0], int(h), 48, sharp=.3), kind == 'predios')
    x = y = row = 0; pos = {}; W = 1400
    for n, (v, big) in sorted(got.items(), key=lambda i: -i[1][0].shape[0]):
        h, w = v.shape[:2]
        if x + w > W: x, y, row = 0, y + row + 2, 0
        pos[n] = [x, y, w, h, int(big)]; x += w + 2; row = max(row, h)
    o = np.zeros((y + row, W, 4), np.uint8)
    for n, (x, y, w, h, _) in pos.items(): o[y:y + h, x:x + w] = got[n][0]
    Image.fromarray(o).save(os.path.join(OUT, 'scenes', f'{name}-coisas.png'), optimize=True); return name, pos, note

if __name__ == '__main__':
    with ProcessPoolExecutor() as ex: res = list(ex.map(place, [(k, sys.argv[1]) for k in PLACES]))
    json.dump({n: p for n, p, _ in res}, open(os.path.join(OUT, 'scenes.json'), 'w')); [print(l) for _, _, n in res for l in n]; print({n: len(p) for n, p, _ in res})
