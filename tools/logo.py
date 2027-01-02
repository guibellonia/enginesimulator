"""python tools/logo.py : arte-bruta/logo.jpg (fundo magenta, pixel de 6,5) vira art/logo.png,
quatro camadas empilhadas, no tamanho nativo e na mesma posicao: turbo (sem o rotor, que o js/ui/logo.js desenha girando), unlimited, speed e faixa."""
import os
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); P = 6.5; INK = (12, 18, 38)

a = np.asarray(Image.open(os.path.join(ROOT, 'arte-bruta', 'logo.jpg')).convert('RGB')).astype(float); ny, nx = int(a.shape[0] // P), int(a.shape[1] // P)
span = lambda i: slice(int(round(i * P + 1.5)), int(round(i * P + 5)))
o = np.array([[np.median(a[span(j), span(i)].reshape(-1, 3), 0) for i in range(nx)] for j in range(ny)])
pink = (np.minimum(o[..., 0], o[..., 2]) - o[..., 1]) / 255; solid = pink < .36; o[(pink >= .10) & solid] = INK   # meia celula de fundo: ou e fundo, ou e contorno
ys, xs = np.where(solid); box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1); o, solid = o[box], solid[box]; H, W = solid.shape

lab = np.zeros((H, W), int); n = 0                # pecas soltas
for j, i in zip(*np.where(solid)):
    if lab[j, i]: continue
    n += 1; todo = [(j, i)]; lab[j, i] = n
    while todo:
        y, x = todo.pop()
        for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= v < H and 0 <= u < W and solid[v, u] and not lab[v, u]: lab[v, u] = n; todo.append((v, u))
parts = sorted(((lab == k).sum(), k) for k in range(1, n + 1))[::-1]; print('tamanho', W, H, 'pecas', [(int(c), [int(v) for v in (np.where(lab == k)[1].min(), np.where(lab == k)[0].min(), np.where(lab == k)[1].max(), np.where(lab == k)[0].max())]) for c, k in parts[:8]])

red = solid & (o[..., 0] - o[..., 1] > 55); pal = Image.fromarray(o.clip(0, 255).astype(np.uint8)).quantize(72, Image.MEDIANCUT, dither=Image.NONE).convert('RGB'); rgb = np.array(pal)
rgb[red] = np.where((o[red].sum(1) > 210)[:, None], (226, 34, 58), (132, 20, 44))   # o vermelho e pouco e sumia na paleta

name = {}                                         # turbo a esquerda, as duas linhas pelo topo, a faixa embaixo
for c, k in parts[:4]: y, x = np.where(lab == k); name['turbo' if x.min() < 5 else 'faixa' if y.min() > 55 else 'unlimited' if y.min() < 10 else 'speed'] = k
lab[:int(np.where((lab == name['speed']).sum(1) > 60)[0][0])][lab[:int(np.where((lab == name['speed']).sum(1) > 60)[0][0])] == name['speed']] = 0
yy, xx = np.mgrid[:H, :W]; cx, cy, hole = 34.5, 38.0, 15.6   # o furo do rotor
rgb[(np.hypot(xx - cx, yy - cy) < hole) & (lab == name['turbo'])] = INK
sheet = np.zeros((H * 4, W, 4), np.uint8)
for n, k in enumerate(('turbo', 'unlimited', 'speed', 'faixa')): m = lab == name[k]; sheet[n * H:(n + 1) * H][m] = np.dstack([rgb, np.full((H, W), 255)])[m]
Image.fromarray(sheet).save(os.path.join(ROOT, 'art', 'logo.png'), optimize=True); print('art/logo.png', sheet.shape, os.path.getsize(os.path.join(ROOT, 'art', 'logo.png')))
