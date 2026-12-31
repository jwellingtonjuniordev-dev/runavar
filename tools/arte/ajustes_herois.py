#!/usr/bin/env python3
"""2.8: folhas de heróis com pequenos consertos, derivadas das de referência (que não são alteradas).
Uso: python3 tools/arte/ajustes_herois.py   ->  assets/arte/herois-ajustados/<heroi>.png
O build usa a folha ajustada quando ela existe. Linhas: norte, leste, sul, oeste (120x108 cada)."""
import colorsys, os
from PIL import Image
R = os.path.join(os.path.dirname(__file__), '..', '..', 'assets'); DE = os.path.join(R, 'herois-referencia'); PARA = os.path.join(R, 'arte', 'herois-ajustados'); os.makedirs(PARA, exist_ok=True)
folha = lambda n: Image.open(os.path.join(DE, n + '.png')).convert('RGBA')
linha = lambda im, d: im.crop((0, d * 108, 120, d * 108 + 108))
def poe(im, d, c): im.paste(c, (0, d * 108))
claro = lambda p: p[0] * .3 + p[1] * .59 + p[2] * .11
VAZIO = (0, 0, 0, 0); CONTORNO = (24, 14, 20, 255)
def mistura(a, b, t): return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)

# Guardião, de costas: a ponta solta à esquerda da capa vira um caimento contínuo
g = folha('guardiao_m'); c = linha(g, 0); p = c.load()
for y in range(62, 97):
    t = (y - 62) / 34; borda = round(41 - 9 * t ** 1.35); dentro = next(x for x in range(max(borda, 44), 60) if claro(p[x, y]) > 38)
    amostra = [p[x, y] for x in range(46, 52) if p[x, y][0] > 90] or [(150, 28, 32, 255)]; base = amostra[len(amostra) // 2]
    if y > 92: # a barra sobe um pouco na ponta, como do outro lado
        borda += (y - 92) * 3
    for x in range(20, 46):
        if x < borda: p[x, y] = VAZIO
        elif x == borda: p[x, y] = CONTORNO
        elif x < 45: p[x, y] = mistura(base, (92, 14, 22), .75 if x == borda + 1 else .45 if (x - borda) in (4, 5) else .12)
for x in range(20, 46): # fecha a barra
    ys = [y for y in range(80, 100) if p[x, y][3] > 0]
    if ys and x < 44: p[x, max(ys)] = CONTORNO
for y in range(95, 108):
    for x in range(20, 43): p[x, y] = VAZIO
poe(g, 0, c); g.save(os.path.join(PARA, 'guardiao_m.png'))

# Guardiã, de costas: espinho de um lado da capa
g = folha('guardiao_f'); c = linha(g, 0); p = c.load()
for y in range(78, 88):
    for x in range(28, 38 if y < 86 else 36): p[x, y] = VAZIO
poe(g, 0, c); g.save(os.path.join(PARA, 'guardiao_f.png'))

# Arcanista (ela), de frente: sobra branca e braço cortado; o braço vem do outro lado, espelhado
a = folha('arcanista_f'); c = linha(a, 2); p = c.load(); q = c.copy().load()
for y in range(28, 58):
    for x in range(30, 47):
        if x < 45 or claro(p[x, y]) > 130: p[x, y] = VAZIO
for y in range(50, 78):
    for x in range(30, 50):
        m = q[124 - x, y]
        if m[3] > 60: p[x, y] = m
        elif x < 46: p[x, y] = VAZIO
poe(a, 2, c); a.save(os.path.join(PARA, 'arcanista_f.png'))

# Arcanista (ele): de costas, o braço direito estava cortado; de frente, um risco azul solto na mão
a = folha('arcanista_m'); c = linha(a, 0); p = c.load(); q = c.copy().load()
for y in range(44, 70):
    for x in range(72, 95):
        m = q[121 - x, y]; p[x, y] = m if m[3] > 60 else VAZIO
poe(a, 0, c); c = linha(a, 2); p = c.load()
for y in range(68, 84):
    for x in range(30, 42):
        r_, g_, b_, al = p[x, y]
        if al and (b_ > r_ + 25 or y > 77): p[x, y] = VAZIO
poe(a, 2, c); a.save(os.path.join(PARA, 'arcanista_m.png'))

# Ritualista (ela)
f = folha('ritualista_f'); c = linha(f, 2); p = c.load()
for y in range(26, 54): # sobra branca entre o cabelo e o cajado
    for x in range(72, 80):
        if p[x, y][3] and claro(p[x, y]) > 100 and not (y < 35 and x > 76): p[x, y] = VAZIO
for y in range(66, 96):
    lim = round(69 + (y - 66) * .27)
    for x in range(lim, 80): p[x, y] = CONTORNO if x == lim and y < 95 else VAZIO
poe(f, 2, c)
# cajado limpo: a cabeça e a haste, sem a mão
caj = Image.new('RGBA', (120, 108), VAZIO); k = caj.load()
for y in range(12, 101):
    for x in range(74 if y < 35 else 79, 94):
        v = p[x, y if not 51 <= y <= 63 else y + 14]
        if y < 35 and x < 79 and claro(v) > 225: continue
        k[x, y] = v
# perfil: vem do da Arcanista (mesmo cabelo), com o manto branco e azul da Ritualista
s = linha(folha('arcanista_f'), 1); p = s.load()
ESC = [(0, (22, 20, 40)), (34, (52, 72, 104)), (58, (142, 172, 194)), (84, (214, 226, 230)), (125, (246, 248, 246))]; GOLA = [(0, (20, 26, 44)), (34, (44, 76, 108)), (62, (84, 130, 160)), (120, (158, 192, 208))]; AZ = [(0, (18, 20, 44)), (30, (34, 62, 122)), (60, (62, 116, 196)), (120, (128, 176, 226))]
def rampa(R_, l):
    for (l0, c0), (l1, c1) in zip(R_, R_[1:]):
        if l <= l1: return mistura(c0, c1, max(0, (l - l0) / (l1 - l0)))
    return R_[-1][1] + (255,)
CAB = [(0, (12, 10, 24)), (40, (42, 40, 70)), (75, (74, 72, 102)), (140, (116, 114, 144))]
for y in range(10, 104):
    for x in range(120):
        r_, g_, b_, al = p[x, y]
        if al < 40: continue
        h, sa, v = colorsys.rgb_to_hsv(r_ / 255, g_ / 255, b_ / 255); h *= 360; l = claro(p[x, y])
        if y < 46 or (y < 52 and x < 52):
            if 215 <= h <= 345 and l < 140 and sa > .12: p[x, y] = rampa(CAB, l)[:3] + (al,) # cabelo
            if y < 46: continue
            if x < 52: continue
        if (230 <= h <= 359 or h < 8) and sa > .2 and l > 14 and not (h > 345 and l > 110) and not (h < 8 and l > 70):
            if y > 91: n = rampa(GOLA, l) # barra azul, como nas costas
            elif h > 312 and l > 70: n = (176, 146, 84, 255) if y > 60 else (86, 134, 170, 255) # galão: dourado na saia, azul na gola
            elif y < 53: n = rampa(GOLA, l)
            elif h < 272 and y > 72 and x > 58: n = rampa(AZ, l) # gola e pano da frente
            else: n = rampa(ESC, l)
            p[x, y] = n[:3] + (al,)
        elif y > 95 and l > 34 and h < 60: p[x, y] = rampa(AZ, l * .8)[:3] + (al,) # sapatos azuis
lado = Image.new('RGBA', (120, 108), VAZIO); d = -4
m = Image.new('RGBA', (120, 108), VAZIO); m.paste(caj, (d, 1), caj); lado = Image.alpha_composite(s, m); p = lado.load()
MAO = ['.####.', '#abbb#', '#abba#', '#abbb#', '#aabb#', '.####.']
for j, t in enumerate(MAO):
    for i, ch in enumerate(t):
        if ch != '.': p[76 + i, 64 + j] = {'#': CONTORNO, 'a': (198, 132, 104, 255), 'b': (236, 176, 142, 255)}[ch]
poe(f, 1, lado); poe(f, 3, lado.transpose(Image.FLIP_LEFT_RIGHT)); f.save(os.path.join(PARA, 'ritualista_f.png'))
