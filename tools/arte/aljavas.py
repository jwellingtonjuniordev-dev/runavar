# Desenha as aljavas (arte própria do Runavar): python3 tools/arte/aljavas.py
import os
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'arte', 'armas')
CORES = {  # couro claro, couro, sombra, metal, pena
    'aljava_couro': ('#b07a44', '#8a5a2c', '#5a3818', '#c8b070', '#e8e0d0'),
    'aljava_vento': ('#7fae8c', '#4f8262', '#2c5240', '#d8e4e0', '#bfe8ff'),
    'aljava_noite': ('#6a5a94', '#443868', '#271f42', '#a8a0c8', '#c070ff'),
    'aljava_estrela': ('#5a86c8', '#345a98', '#1e3564', '#f0d060', '#fff2b0'),
    'aljava_gaviao': ('#b4b8c0', '#80858f', '#4a4e58', '#c09040', '#f4f4f4'),  # 1.79
}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
for nome, (cl, md, es, mt, pn) in CORES.items():
    im = Image.new('RGBA', (32, 32)); px = im.load(); cl, md, es, mt, pn = map(rgb, (cl, md, es, mt, pn)); pau = rgb('#c09860')
    # tubo inclinado: de (20, 9) no alto a (10, 28) embaixo
    for t in range(20):
        cx, y = 20 - t * 0.52, 9 + t; w = 4 if t < 15 else 4 - (t - 14) * 0.5
        for x in range(32):
            d = x - cx
            if abs(d) <= w: px[x, y] = mt if t in (0, 1, 13) else cl if d < -w * 0.35 else es if d > w * 0.45 else md
    if nome == 'aljava_estrela':
        for x, y in ((16, 15), (15, 16), (16, 16), (17, 16), (16, 17)): px[x, y] = mt
    # três flechas saindo da boca
    for bx, topo in ((18, 3), (21, 1), (24, 4)):
        for y in range(topo, 9):
            x = bx + (8 - y) // 3
            if x < 31:
                px[x, y] = pau
                if y < topo + 4: px[x - 1, y] = pn; px[x + 1, y] = pn if y % 2 else md
    # alça
    for t in range(12): px[min(31, 24 + (t if t < 4 else 4 if t < 7 else 10 - t) // 2), 12 + t] = es
    # contorno escuro
    base = im.copy().load()
    for y in range(32):
        for x in range(32):
            if base[x, y][3] == 0 and any(0 <= x + a < 32 and 0 <= y + b < 32 and base[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = (24, 16, 14, 255)
    im.save(os.path.join(OUT, nome + '.png'))
