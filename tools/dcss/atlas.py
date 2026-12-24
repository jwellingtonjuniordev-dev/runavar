#!/usr/bin/env python3
"""Monta assets/dcss/atlas.png + atlas.json a partir de assets/dcss/escolhas.json.

Uso:  python3 tools/dcss/atlas.py /caminho/para/crawl-ref/source/rltiles
Cada desenho ocupa uma célula de 32x32 (os que têm outro tamanho ficam centrados, apoiados no chão).

Um caminho pode terminar em "~h120s90v110": variante do mesmo desenho com o matiz girado em 120 graus,
saturação a 90% e brilho a 110% (qualquer parte pode faltar). Serve para não repetir o mesmo ícone.
"""
import json, os, re, sys
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..', '..')
DST = os.path.join(RAIZ, 'assets', 'dcss')


def variante(im, ajuste):
    """Aplica 'h120s90v110' a um desenho RGBA: gira o matiz e escala saturação e brilho."""
    p = {k: int(v) for k, v in re.findall(r'([hsv])(-?\d+)', ajuste)}
    h, sat, val = im.convert('RGB').convert('HSV').split()
    graus = p.get('h', 0) * 256 // 360
    h = h.point(lambda x: (x + graus) % 256)
    sat = sat.point(lambda x: min(255, x * p.get('s', 100) // 100))
    val = val.point(lambda x: min(255, x * p.get('v', 100) // 100))
    out = Image.merge('HSV', (h, sat, val)).convert('RGB').convert('RGBA')
    out.putalpha(im.getchannel('A'))
    return out


def abre(src, f):
    caminho, _, ajuste = f.partition('~')
    caminho, _, quadro = caminho.partition('#')  # '#n': n-ésima coluna de 32 px de uma tira (criaturas da arte própria)
    # recortes do LPC Revised e a arte própria do Runavar ficam no repositório
    base = os.path.join(RAIZ, 'assets') if caminho.startswith(('lpc/', 'arte/')) else src
    im = Image.open(os.path.join(base, caminho + '.png')).convert('RGBA')
    if quadro:
        n = int(quadro)
        im = im.crop((n * 32, 0, n * 32 + 32, 32))
    return variante(im, ajuste) if ajuste else im


def main():
    if len(sys.argv) < 2:
        sys.exit('uso: atlas.py <pasta rltiles do Dungeon Crawl Stone Soup>')
    src = sys.argv[1]
    esc = json.load(open(os.path.join(DST, 'escolhas.json'), encoding='utf8'))
    files = []
    def add(f):
        if f and f not in files:
            files.append(f)
    for g in ('itens', 'criaturas', 'npcs', 'montarias'):
        for f in esc[g].values():
            add(f)
    for frames in esc.get('criaturasQuadros', {}).values():
        for f in frames:
            add(f)
    for g in ('objetos', 'chao', 'efeitos'):
        for frames in esc[g].values():
            for f in frames:
                add(f)
    for f in esc['paredes'].values():  # cada tipo de parede: um desenho ou uma lista de variações
        for g in (f if isinstance(f, list) else [f]):
            add(g)
    b = esc['boneco']
    for f in b['base'].values():
        for g in (f if isinstance(f, list) else [f]):
            add(g)
    for h in b.get('barba', []):
        add('player/beard/' + h)
    for n in b['nu'].values():
        add('player/body/' + n['body']); add('player/legs/' + n['legs']); add('player/boots/' + n['feet'])
    for lst in b['cabelo'].values():
        for h in lst:
            add('player/hair/' + h)
    for f in b['item'].values():
        add(f if f.startswith('arte/') else 'player/' + f)
    cols = 32
    rows = (len(files) + cols - 1) // cols
    atlas = Image.new('RGBA', (cols * 32, rows * 32), (0, 0, 0, 0))
    for i, f in enumerate(files):
        im = abre(src, f)
        if im.size != (32, 32):
            im.thumbnail((32, 32), Image.NEAREST)
        x, y = (i % cols) * 32, (i // cols) * 32
        atlas.paste(im, (x + (32 - im.width) // 2, y + 32 - im.height))
    atlas.save(os.path.join(DST, 'atlas.png'))
    json.dump({'cols': cols, 'files': files}, open(os.path.join(DST, 'atlas.json'), 'w', encoding='utf8'))
    print(len(files), 'desenhos;', atlas.size, os.path.getsize(os.path.join(DST, 'atlas.png')) // 1024, 'KB')


if __name__ == '__main__':
    main()
