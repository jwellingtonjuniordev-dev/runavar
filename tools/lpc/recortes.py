#!/usr/bin/env python3
"""Recorta desenhos do LPC Revised (OGA-BY 3.0) em células de 32x32 para o atlas do modo Detalhado.

Uso:  python3 tools/lpc/recortes.py /caminho/para/LPC   (clone de https://github.com/ElizaWy/LPC)
Gera assets/lpc/<nome>.png. Créditos em assets/lpc/CREDITOS.txt.
Cada recorte é (arquivo, caixa x0, y0, x1, y1). Desenhos menores que 32x32 ficam centrados e apoiados no chão;
maiores são reduzidos para caber (vizinho mais próximo).
"""
import os, sys
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DST = os.path.join(RAIZ, 'assets', 'lpc')
C = lambda cx, cy: (cx * 32, cy * 32, cx * 32 + 32, cy * 32 + 32)  # célula da grade de 32
PL, COG = 'Terrain/plants_summer.png', 'Terrain/mushrooms.png'
RECORTES = {
    'bush0': (PL, C(0, 0)), 'bush1': (PL, C(2, 0)), 'bush2': (PL, C(6, 1)),
    'tuft0': (PL, C(8, 1)), 'tuft1': (PL, C(9, 1)), 'tuft2': (PL, C(10, 1)),
    'mushroom0': (COG, C(3, 0)), 'mushroom1': (COG, C(4, 0)), 'mushroom2': (COG, C(3, 3)), 'mushroom3': (COG, C(0, 3)), 'mushroom4': (COG, C(5, 3)),
    'barrel0': ('Objects/Furniture/Barrel.png', (2, 10, 30, 47)), 'barrel1': ('Objects/Furniture/Barrel.png', (34, 10, 62, 48)),
    'crate0': ('Objects/Furniture/Crate.png', C(0, 1)), 'crate1': ('Objects/Furniture/Crate.png', C(1, 1)),
    'anvil0': ('Objects/Furniture/Smithing/Anvils.png', (32, 5, 64, 29)),
    'chest0': ('Objects/Furniture/Chest.png', (66, 0, 94, 27)), 'chest1': ('Objects/Furniture/Chest.png', (98, 0, 126, 27)),
}


def celula(im):
    bb = im.getbbox()
    if bb: im = im.crop(bb)
    if im.width > 32 or im.height > 32:
        k = min(32 / im.width, 32 / im.height)
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    out = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    out.alpha_composite(im, ((32 - im.width) // 2, 32 - im.height))  # centrado, apoiado no chão
    return out


def main():
    if len(sys.argv) < 2: sys.exit('uso: recortes.py <pasta do LPC Revised>')
    os.makedirs(DST, exist_ok=True)
    for nome, (arq, caixa) in RECORTES.items():
        celula(Image.open(os.path.join(sys.argv[1], arq)).convert('RGBA').crop(caixa)).save(os.path.join(DST, nome + '.png'))
    print(len(RECORTES), 'recortes em', DST)


if __name__ == '__main__':
    main()
