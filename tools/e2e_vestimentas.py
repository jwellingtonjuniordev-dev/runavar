"""Verifica os sprites originais e captura o antes e depois do Ritualista."""
import argparse
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('antes')
parser.add_argument('depois')
parser.add_argument('saida', type=Path)
args = parser.parse_args()
for base in (args.antes, args.depois):
    if urlsplit(base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('use servidores locais')
args.saida.mkdir(parents=True, exist_ok=True)

CHECK = """async () => {
  const { SP, DCSS } = RV;
  const weapons = {
    guardiao: ['espada_curta', 'machado_guerra'],
    batedor: ['arco', 'arco_lunar'],
    arcanista: ['varinha_brasa', 'varinha_rubra'],
    ritualista: ['cetro_gelo', 'cetro_raiz'],
  };
  for (const voc of Object.keys(RV.VOCATIONS)) for (const sex of ['m', 'f']) {
    const source = new Image();
    source.src = DCSS.heroes[voc + '_' + sex]; await source.decode();
    const render = SP.mkCanvas(120, 108);
    const ctx = render.getContext('2d');
    for (let dir = 0; dir < 4; dir++) {
      ctx.clearRect(0, 0, 120, 108);
      ctx.drawImage(source, 0, dir * 108, 120, 108, 0, 0, 120, 108);
      const look = 'p:' + voc + ':#a00000,#654321,#123456,#ffffff,' + sex + ',2,3,2,custom,15';
      const classic = 'p:' + voc + ':#aaaaaa,#aaaaaa,#aaaaaa,#aaaaaa,' + sex;
      if (SP.creature(look, dir, 0).toDataURL() !== render.toDataURL())
        throw Error(voc + ' ' + sex + ' ' + dir + ': sprite alterado');
      const world = (key = '', frame = 0) => SP.worldCreature(look + '|....' + key + '.', dir, frame);
      const [a, b] = weapons[voc];
      const armed = world(a), changed = world(b), empty = world();
      if (new Set([armed, changed, empty].map(({ img }) => img.toDataURL())).size !== 3)
        throw Error(voc + ' ' + sex + ' ' + dir + ': a troca de arma não altera a imagem');
      if (armed.w !== empty.w || armed.h !== empty.h || armed.dy !== empty.dy)
        throw Error('A arma alterou o tamanho ou apoio do herói');
      if (world(a, 6).img.toDataURL() === armed.img.toDataURL())
        throw Error('A arma não se move no ataque');
      if (world('', 1).img !== SP.creature(classic + '|armadura....', dir, 1))
        throw Error('A passada varia com a aparência salva');
    }
  }
}"""
GRID = """() => {
  const c = RV.SP.mkCanvas(680, 280), x = c.getContext('2d');
  Object.assign(c.style, { position:'fixed', inset:'0', zIndex:999999 }); c.id = 'ritualistas';
  document.body.append(c);
  x.fillStyle = '#29242a'; x.fillRect(0, 0, 680, 280);
  x.font = '15px system-ui'; x.fillStyle = '#ede0ce'; x.textAlign = 'center';
  ['Norte', 'Leste', 'Sul', 'Oeste'].forEach((label, d) => x.fillText(label, 163 + d * 143, 23));
  ['m', 'f'].forEach((sex, i) => {
    x.fillText(sex === 'm' ? 'Masculino' : 'Feminino', 51, 84 + 126 * i);
    for (let d = 0; d < 4; d++) {
      const sprite = RV.SP.creature('p:ritualista:#ddd000,#fff000,#fff000,#fff000,' + sex, d, 0);
      x.drawImage(sprite, 103 + 143 * d, 29 + 126 * i, 120, 108);
    }
  });
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'))
    for tag, base in [('antes', args.antes), ('depois', args.depois)]:
        page = browser.new_page(viewport={'width': 820, 'height': 600}, locale='pt-BR')
        page.goto(base.rstrip('/') + '/jogar')
        page.wait_for_function('RV.SP.dcssReady')
        if tag == 'depois':
            page.wait_for_function('RV.SP.heroWeaponsReady')
            page.evaluate(CHECK)
        page.evaluate(GRID)
        page.locator('#ritualistas').screenshot(path=args.saida / f'{tag}.png')
        page.close()

    classic = browser.new_page(locale='pt-BR')
    classic.add_init_script("localStorage.setItem('rv_gfx', 'classico')")
    classic.goto(args.depois.rstrip('/') + '/jogar')
    classic.wait_for_function('RV.SP.heroWeaponsReady && !RV.SP.HD')
    classic.evaluate(CHECK)

    site = browser.new_page(locale='pt-BR')
    site.goto(args.depois)
    site.wait_for_function('RV.SP.originalHeroesReady && Array.from(document.querySelectorAll(".vcard canvas")).filter(c => c.width === 120).length === 8')
    assert site.locator('#pal, input[type=color]').count() == 0
    print('32 vistas verificadas nos dois modos, incluindo equipar, trocar e remover armas. O site mostra os oito modelos originais.')
