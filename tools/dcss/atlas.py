#!/usr/bin/env python3
"""Monta assets/dcss/atlas.png + atlas.json a partir de assets/dcss/escolhas.json.

Uso:  python3 tools/dcss/atlas.py /caminho/para/crawl-ref/source/rltiles
Cada desenho ocupa uma célula de 32x32 (os que têm outro tamanho ficam centrados, apoiados no chão).
"""
import json, os, sys
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..', '..')
DST = os.path.join(RAIZ, 'assets', 'dcss')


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
    for g in ('objetos', 'chao', 'efeitos'):
        for frames in esc[g].values():
            for f in frames:
                add(f)
    for f in esc['paredes'].values():
        add(f)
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
        add('player/' + f)
    cols = 32
    rows = (len(files) + cols - 1) // cols
    atlas = Image.new('RGBA', (cols * 32, rows * 32), (0, 0, 0, 0))
    for i, f in enumerate(files):
        im = Image.open(os.path.join(src, f + '.png')).convert('RGBA')
        if im.size != (32, 32):
            im.thumbnail((32, 32), Image.NEAREST)
        x, y = (i % cols) * 32, (i // cols) * 32
        atlas.paste(im, (x + (32 - im.width) // 2, y + 32 - im.height))
    atlas.save(os.path.join(DST, 'atlas.png'))
    json.dump({'cols': cols, 'files': files}, open(os.path.join(DST, 'atlas.json'), 'w', encoding='utf8'))
    print(len(files), 'desenhos;', atlas.size, os.path.getsize(os.path.join(DST, 'atlas.png')) // 1024, 'KB')


if __name__ == '__main__':
    main()
