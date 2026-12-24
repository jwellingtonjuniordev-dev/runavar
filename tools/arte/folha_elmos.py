#!/usr/bin/env python3
"""Junta as 32 camadas de elmo (assets/arte/elmos/<heroi>_<estilo>.png, 120x432 cada) numa folha só.

Uso:  python3 tools/arte/folha_elmos.py
Gera assets/arte/elmos.png: uma coluna por estilo (ESTILOS) e uma faixa de 432 px por herói (HEROIS),
na mesma ordem que client/arte-dcss.js usa para recortar.
"""
import os
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DIR = os.path.join(RAIZ, 'assets', 'arte')
HEROIS = ['guardiao_m', 'guardiao_f', 'batedor_m', 'batedor_f', 'arcanista_m', 'arcanista_f', 'ritualista_m', 'ritualista_f']
ESTILOS = ['couro', 'ferro', 'guerra', 'mago']
W, H = 120, 432


def main():
    folha = Image.new('RGBA', (W * len(ESTILOS), H * len(HEROIS)), (0, 0, 0, 0))
    for r, heroi in enumerate(HEROIS):
        for c, estilo in enumerate(ESTILOS):
            camada = Image.open(os.path.join(DIR, 'elmos', f'{heroi}_{estilo}.png')).convert('RGBA')
            assert camada.size == (W, H), (heroi, estilo, camada.size)
            folha.alpha_composite(camada, (c * W, r * H))
    folha.save(os.path.join(DIR, 'elmos.png'))
    print('folha de elmos:', folha.size)


if __name__ == '__main__':
    main()
