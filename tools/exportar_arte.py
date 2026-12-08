# Exporta a arte original do protótipo (gerada por código em client/sprites.js) para PNG.
# Uso: python tools/exportar_arte.py [pasta]      (padrão: assets/prototipo)
# Gera folhas de sprites em escala nativa (quadrado de 32 × 32 px; criaturas grandes em 64 × 64):
#   herois.png    — 4 vocações × 2 corpos; linhas = direções (sul, oeste, norte, leste); colunas = parado, passo 1, passo 2
#   criaturas.png — todas as criaturas na mesma organização (uma faixa por criatura)
#   chao.png      — todos os tipos de chão; objetos.png — objetos, paredes e saídas; itens.png — todos os itens
#   indice.json   — nome, arquivo e posição de cada quadro
import asyncio, base64, json, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'prototipo')
JS = r"""() => {
  const SP = RV.SP; SP.setQuality(1); const out = {}; const index = {};
  const sheet = (name, cells, cw, ch, cols) => { const rows = Math.ceil(cells.length / cols); const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * rows; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    cells.forEach(([label, img, w, h], i) => { const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch; if (img) x.drawImage(img, cx + (cw - (w || img.width)) / 2, cy + (ch - (h || img.height)), w || img.width, h || img.height); (index[name] = index[name] || []).push({ nome: label, x: cx, y: cy, w: cw, h: ch }); });
    out[name] = c.toDataURL('image/png'); };
  const strip = (look) => { const cells = []; for (const d of [2, 3, 0, 1]) for (const f of [0, 1, 2]) cells.push(SP.creature(look, d, f, 1)); return cells; };
  // heróis
  const H = []; const outfit = { head: '#7a4a1a', body: '#2a5a9a', legs: '#4a3a2a', feet: '#3a2a1a' };
  for (const v of Object.keys(RV.VOCATIONS)) for (const sx of ['m', 'f']) { const look = RV.lookOf(v, Object.assign({}, outfit, { sex: sx })); strip(look).forEach((img, i) => H.push([`${v}-${sx}-${['sul', 'oeste', 'norte', 'leste'][Math.floor(i / 3)]}-${i % 3}`, img])); }
  sheet('herois', H, 48, 48, 12);
  const C = []; for (const k of Object.keys(RV.MONSTERS)) strip('m:' + k).forEach((img, i) => C.push([`${k}-${['sul', 'oeste', 'norte', 'leste'][Math.floor(i / 3)]}-${i % 3}`, img]));
  sheet('criaturas', C, 64, 64, 12);
  const G = []; RV.GROUNDS.forEach((g, i) => { if (g) G.push([g.k, SP.ground(i, 3, 5, 0)]); }); sheet('chao', G, 32, 32, 8);
  const O = []; RV.OBJECTS.forEach((o) => { if (o) O.push([o.k, SP.obj(o.k)]); }); sheet('objetos', O, 64, 64, 10);
  const I = Object.keys(RV.ITEMS).map((k) => [k, SP.item(k)]); sheet('itens', I, 32, 32, 12);
  return { out, index };
}"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['node', 'build.js'], cwd=ROOT, check=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); g = await b.new_page()
        await g.goto('file://' + os.path.join(ROOT, 'dist', 'index.html')); await g.wait_for_timeout(800)
        r = await g.evaluate(JS)
        for name, url in r['out'].items():
            open(os.path.join(OUT, name + '.png'), 'wb').write(base64.b64decode(url.split(',')[1]))
        json.dump(r['index'], open(os.path.join(OUT, 'indice.json'), 'w'), ensure_ascii=False, indent=1)
        await b.close()
    print('arte exportada em', OUT, ':', ', '.join(sorted(os.listdir(OUT))))
asyncio.run(main())
