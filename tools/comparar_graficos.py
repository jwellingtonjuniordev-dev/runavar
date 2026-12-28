#!/usr/bin/env python3
"""Captura dois servidores locais com testCommands e cria a página de comparação."""
import argparse
import asyncio
import html
import os
from pathlib import Path
import secrets
from urllib.parse import urlsplit

from PIL import Image
from playwright.async_api import async_playwright

SCENES = [
    ('vila', 'Vila de Brasa', 'vila_brasa', 27, 25),
    ('bosque', 'Bosque Sussurrante', 'bosque_sussurrante', 8, 23),
    ('porto', 'Porto Salgado', 'porto_salgado', 41, 14),
    ('pantano', 'Pântano de Morvena', 'pantano_morvena', 30, 20),
    ('cais', 'Cais do Pântano', 'pantano_morvena', 35, 17),
    ('recife', 'Recifes de Coral Partido', 'recifes_coral', 38, 16),
    ('costa', 'Costa dos Naufrágios', 'costa_naufragios', 54, 50),
    ('barco', 'Barco nos Recifes', 'recifes_coral', 36, 11),
    ('deserto', "Deserto de Kahr’Sun", 'deserto_kahrsun', 54, 22),
    ('gelo', 'Picos de Gelo Eterno', 'picos_gelo', 10, 32),
    ('cripta', 'Cripta da Chama Velha', 'cripta_brasa', 8, 9),
]
DIRECTIONS = """
(checkFrames) => {
  const { SP, VOCATIONS } = RV;
  const canvas = document.createElement('canvas');
  canvas.id = 'direcoes';
  canvas.width = 672; canvas.height = 428;
  Object.assign(canvas.style, { position: 'fixed', inset: '0', zIndex: '999999' });
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#181716'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const columns = [
    ['Parado', 'guardiao', 0], ['Passo A', 'guardiao', 1], ['Passo B', 'guardiao', 3],
    ['Prepara golpe', 'guardiao', 5], ['Golpe', 'guardiao', 6],
    ['Puxa o arco', 'batedor', 7], ['Dispara', 'batedor', 8],
    ['Prepara magia', 'arcanista', 9], ['Lança magia', 'arcanista', 10],
  ];
  const looks = {};
  for (const voc of Object.keys(VOCATIONS)) {
    const p = RV.newCharacter('', voc, { head:'#7a4a1a', body:'#2a5a9a', legs:'#4a3a2a', feet:'#3a2a1a' });
    looks[voc] = RV.lookOf(voc, p.outfit) + (SP.HD ? '|' + RV.equipmentLook(p.eq) : '');
  }
  ctx.textAlign = 'center';
  ctx.font = '12px system-ui';
  const actions = (frame) => SP.directionalHeroes ? frame : frame >= 7 ? 0 : frame;
  const directions = [0, 1, 2, 3];
  directions.forEach((dir, row) => {
    const y = 16 + row * 103;
    ctx.fillStyle = '#ead9bc';
    ctx.fillText(['Norte', 'Leste', 'Sul', 'Oeste'][dir], 29, y + 42);
    columns.forEach(([label, voc, frame], i) => {
      const x = 56 + i * 68;
      ctx.fillStyle = '#28231f'; ctx.fillRect(x, y, 65, 87);
      const sprite = SP.creature(looks[voc], dir, actions(frame));
      const scale = 1.2 / (sprite._q || 1);
      const w = Math.round(sprite.width * scale), h = Math.round(sprite.height * scale);
      ctx.drawImage(sprite, x + Math.round((65 - w) / 2), y + 65 - h, w, h);
      ctx.fillStyle = '#ede1ce'; ctx.fillText(label, x + 32, y + 82, 62);
    });
  });
  if (checkFrames && SP.directionalHeroes) {
    const bytes = (voc, dir, frame) => SP.creature(looks[voc], dir, frame).toDataURL();
    if (new Set(directions.map(dir => bytes('guardiao', dir, 0))).size !== 4) {
      throw new Error('Direções do herói indistinguíveis');
    }
    if (SP.originalHeroesReady) return;
    for (const dir of directions) {
      for (const [voc, frames] of [['guardiao', [0,1,3,5,6]], ['batedor', [0,7,8]], ['arcanista', [0,9,10]]]) {
        if (new Set(frames.map(frame => bytes(voc, dir, frame))).size !== frames.length) {
          throw new Error('Quadros repetidos para ' + voc + ' na direção ' + dir);
        }
      }
    }
  }
}
"""
BOSSES = """
() => {
  const { SP, MONSTERS } = RV;
  const canvas = document.createElement('canvas');
  canvas.id = 'chefes';
  canvas.width = 672; canvas.height = 714;
  Object.assign(canvas.style, { position: 'fixed', inset: '0', zIndex: '999999' });
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#181716'; ctx.fillRect(0, 0, 672, 714);
  ctx.font = '12px system-ui'; ctx.textAlign = 'center';
  const columns = [['Parado', 0], ['Preparação', 11], ['Carga', 12], ['Impacto', 13], ['Recuperação', 14]];
  const rows = ['boss_oco', 'boss_akhet', 'boss_hjalmor', 'boss_ixquema', 'boss_morvena'].map(key => [key, '']);
  rows.push(['boss_nhalzur', 'fire'], ['boss_nhalzur', 'death']);
  rows.forEach(([key, element], row) => {
    const y = 12 + row * 100, look = 'm:' + key;
    const label = element ? "Nhal’Zur · " + (element === 'fire' ? 'Fogo' : 'Morte') : MONSTERS[key].name;
    ctx.fillStyle = '#ead9bc'; ctx.fillText(label, 64, y + 44, 120);
    const images = new Set();
    columns.forEach(([label, frame], i) => {
      const x = 132 + i * 106;
      const pose = SP.bossSequence?.(look) ? frame : SP.HD && (frame === 11 || frame === 12) ? 11 : 0;
      const sprite = SP.creature(look, 1, pose, undefined, element);
      images.add(sprite.toDataURL());
      ctx.fillStyle = '#28231f'; ctx.fillRect(x, y, 101, 88);
      ctx.drawImage(sprite, x + 18, y + 3, 64, 64);
      ctx.fillStyle = '#ede1ce'; ctx.fillText(label, x + 50, y + 81);
    });
    if (SP.bossSequence?.(look) && images.size !== columns.length) {
      throw new Error('Quadros repetidos no chefe ' + key);
    }
  });
}
"""
SCALE = """
() => {
  const { SP, VOCATIONS } = RV;
  const canvas = SP.mkCanvas(672, 322);
  canvas.id = 'escala';
  Object.assign(canvas.style, { position:'fixed', inset:'0', zIndex:'999999' });
  document.body.append(canvas);
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#181716'; c.fillRect(0, 0, 672, 322);
  c.textAlign = 'center'; c.font = '12px system-ui';
  const player = (voc) => {
    const p = RV.newCharacter('', voc);
    return RV.lookOf(voc, p.outfit) + (SP.HD ? '|' + RV.equipmentLook(p.eq) : '');
  };
  const rider = player('ritualista');
  const actors = [
    ...Object.keys(VOCATIONS).map(voc => [VOCATIONS[voc].name, player(voc)]),
    ['Ritualista montada', rider, 'mt:montaria_lobo'], ['Mirela', 'n:mirela'],
    ['Teodric', 'n:teodric'], ['Bandido', 'm:bandido'], ['Rato', 'm:rato'],
    ['Aranha', 'm:aranha'], ['Dragão', 'm:dragao'], ['Nhal’Zur', 'm:boss_nhalzur'],
  ];
  const draw = (look, x, y, mounted = false) => {
    if (SP.worldCreature) {
      const { img, dx, dy, w, h } = SP.worldCreature(look, 2, 0, mounted);
      c.drawImage(img, x + dx * 2, y + dy * 2, w * 2, h * 2);
    } else {
      const img = SP.creature(look, 2, 0);
      const [dx, dy] = SP.creatureOffset(img);
      const scale = 2 / (img._q || 1);
      c.drawImage(img, x + dx * 2, y + (dy + (mounted ? -9 : 0)) * 2, img.width * scale, img.height * scale);
    }
  };
  actors.forEach(([label, look, mount], i) => {
    const x = 24 + i % 6 * 112, y = 60 + Math.floor(i / 6) * 157;
    c.fillStyle = '#302822'; c.fillRect(x, y, 64, 64);
    c.strokeStyle = '#776044'; c.strokeRect(x + 0.5, y + 0.5, 63, 63);
    if (mount) draw(mount, x, y + (SP.worldCreature ? 0 : 4));
    draw(look, x, y, !!mount);
    c.fillStyle = '#ede1ce'; c.fillText(label, x + 32, y + 84, 106);
  });
}
"""
EQUIPMENT = """
() => {
  const { SP, VOCATIONS } = RV;
  const canvas = SP.mkCanvas(672, 428);
  canvas.id = 'equipamento';
  Object.assign(canvas.style, { position:'fixed', inset:'0', zIndex:'999999' });
  document.body.append(canvas);
  const x = canvas.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#181716'; x.fillRect(0,0,672,428);
  x.font = '12px system-ui'; x.textAlign = 'center';
  const arms = { guardiao:'t8_espada', batedor:'t8_arco', arcanista:'t8_varinha', ritualista:'t8_cetro' };
  const phases = { guardiao:6, batedor:8, arcanista:10, ritualista:10 };
  Object.keys(VOCATIONS).forEach((voc, row) => {
    const appearance = { head:'#7a4a1a', body:'#2a5a9a', legs:'#4a3a2a', feet:'#3a2a1a',
      sex:row%2?'f':'m', skin:row%3, hair:row+1 };
    const hero = RV.newCharacter('',voc,appearance);
    const look = RV.lookOf(voc,appearance);
    const advanced = { ...hero.eq, body:{k:row<2?'t8_couraca':'t8_manto'}, rhand:{k:arms[voc]},
      lhand:row===0 ? {k:'escudo_torre'} : null };
    const equipment = eq => look + (SP.HD ? '|' + RV.equipmentLook(eq) : '');
    const active = equipment(advanced);
    const y = 12 + row * 103;
    const entries = [
      ['Inicial', equipment(hero.eq), 2, 0],
      ['Avançado', active, 2, 0],
      ['Andando de costas', active, 0, 3],
      ['Em ação', active, 1, phases[voc]],
      ['Na montaria', active, 1, 0],
    ];
    x.fillStyle = '#e8d7bb'; x.fillText(VOCATIONS[voc].name, 62, y+43);
    entries.forEach(([label,lk,dir,frame],col) => {
      const px=128+106*col;
      x.fillStyle='#28231f'; x.fillRect(px,y,102,88);
      const sprite=SP.creature(lk,dir,frame);
      if (col===4) {
        const mount=SP.creature('mt:montaria_lobo',dir,0);
        x.drawImage(mount,px+25,y+27,52,48);
      }
      const h=46, w=Math.round(h*sprite.width/sprite.height);
      x.drawImage(sprite,px+Math.round((102-w)/2),y+(col===4?5:12),w,h);
      x.fillStyle='#e8d7bb'; x.fillText(label,px+51,y+81);
    });
  });
}
"""
GRID = """
() => {
  const { SP, ITEMS, MONSTERS, VOCATIONS } = RV;
  const canvas = document.createElement('canvas');
  canvas.id = 'comparacao';
  canvas.width = 672; canvas.height = 544;
  Object.assign(canvas.style, { position: 'fixed', inset: '0', zIndex: '999999', width: '672px', height: '544px' });
  document.body.append(canvas);
  const x = canvas.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#181716'; x.fillRect(0, 0, canvas.width, canvas.height);
  const player = RV.newCharacter('', 'guardiao', { head: '#7a4a1a', body: '#2a5a9a', legs: '#4a3a2a', feet: '#3a2a1a' });
  const equipped = (p) => SP.HD ? RV.lookOf(p.voc, p.outfit) + '|' +
    ['head','body','legs','feet','rhand','lhand'].map(slot => p.eq[slot]?.k || '').join('.') : RV.lookOf(p.voc, p.outfit);
  const rows = [
    ['Vocações e equipamento inicial', Object.keys(VOCATIONS).map(v => {
      const p = RV.newCharacter('', v, player.outfit);
      return [VOCATIONS[v].name, SP.creature(equipped(p), 2, 0)];
    })],
    ['Quadros com o mesmo herói', [0,1,3,5,6].map((frame, i) => [
      ['Parado', 'Passo A', 'Passo B', 'Preparação', 'Golpe'][i], SP.creature(equipped(player), 1, frame)])],
    ['Criaturas', ['rato', 'lobo', 'aranha', 'golem_pedra', 'ab1_7'].map(k => [
      MONSTERS[k].name, SP.creature('m:' + k, 2, 0)])],
    ['Itens', ['calca_couro','t8_grevas','barra_mithril','peixe_dourado','biscoito_gengibre'].map(k => [
      ITEMS[k].name, SP.item(k)])],
    ['Efeitos de magia', ['fire','ice','energy','poison','death','teleport'].map((k,i) => [
      ['Fogo','Gelo','Energia','Veneno','Morte','Teleporte'][i], SP.fx(k,2)])],
  ];
  rows.forEach(([heading, entries], row) => {
    const top = 14 + row * 107, step = 640 / entries.length;
    x.fillStyle = '#ead9bc'; x.font = 'bold 15px sans-serif'; x.fillText(heading, 16, top + 12);
    entries.forEach(([label, sprite], i) => {
      const mid = 16 + (i + 0.5) * step;
      x.fillStyle = '#28231f'; x.fillRect(18 + i * step, top + 18, step - 4, 81);
      const scale = Math.min(1.7 / (sprite._q || 1), 55 / sprite.height);
      const w = Math.round(sprite.width * scale), h = Math.round(sprite.height * scale);
      x.drawImage(sprite, Math.round(mid - w / 2), top + 76 - h, w, h);
      x.fillStyle = '#ede1ce'; x.font = '11px sans-serif'; x.textAlign = 'center';
      x.fillText(label, mid, top + 93, step - 8); x.textAlign = 'start';
    });
  });
}
"""


async def screenshot(locator, path):
    raw = path.with_suffix('.png')
    await locator.screenshot(path=raw, timeout=15000)
    with Image.open(raw) as image:
        image.save(path, lossless=True, method=5)
    raw.unlink()


async def capture(browser, base, mode, output, mobile=False):
    context = await browser.new_context(
        viewport={'width': 390, 'height': 844} if mobile else {'width': 1200, 'height': 750},
        is_mobile=mobile, has_touch=mobile, locale='pt-BR',
    )
    errors = []
    page = await context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    await page.add_init_script(f"""
      localStorage.setItem('rv_gfx', '{'classico' if mode == 'classico' else 'hd'}');
      localStorage.setItem('rv_semTutorial', '1');
    """)
    password = secrets.token_urlsafe(16)
    account = 'Comparar ' + ''.join(secrets.choice('abcdefghijklm') for _ in range(6))
    character = 'Marcado ' + account.split()[-1]
    buttons = page.locator('#loginFoot')
    await page.goto(base.rstrip('/') + '/jogar')
    await buttons.get_by_text('Criar conta', exact=True).click()
    await page.fill('#lName', account)
    await page.fill('#lPass', password)
    await page.fill('#lPass2', password)
    # desde a 1.53 o cadastro pede um e-mail de recuperação; nos testes locais usa-se um domínio reservado
    if await page.locator('#lEmail').count():
        await page.fill('#lEmail', 'teste@exemplo.test')
    await buttons.get_by_text('Criar conta', exact=True).click()
    await page.fill('#lChar', character)
    version = await page.evaluate('RV.VERSION')
    if mode == 'classico':
        assert not await page.evaluate('RV.SP.HD')
    if mode != 'classico':
        await page.wait_for_function('RV.SP.dcssReady')
    if mobile:
        await page.locator('[data-sx=f]').tap()
        await screenshot(page.locator('#loginBody'), output / 'criacao-celular.webp')
    await buttons.get_by_text('Criar e entrar', exact=True).click()
    await page.wait_for_selector('#game.on')
    await page.wait_for_function('RV._S.st && RV._S.ents.get(RV._S.myId)')
    await page.evaluate('RV._S.opts.light = 0')
    if mobile:
        assert await page.evaluate("document.body.classList.contains('mobile')")
        look = await page.evaluate('RV._S.ents.get(RV._S.myId).look')
        assert look.split(':')[2].split(',')[4] == 'f', look
        await page.reload()
        await page.locator(f'.charRow[data-n="{character}"]').wait_for()
        assert await page.evaluate("""() => {
          const c = RV._S.acct.list[0];
          return c.eq.includes('espada_curta') && c.outfit.sex === 'f';
        }""")
        await page.wait_for_function("""() => {
          const c = RV._S.acct.list[0], image = document.querySelector('.charRow canvas');
          const look = RV.lookOf(c.voc, c.outfit) + '|' + c.eq;
          return RV.SP.dcssReady && image.width === RV.SP.creature(look, 2, 0).width;
        }""")
        await page.locator(f'.charRow[data-n="{character}"]').tap()
        await page.wait_for_selector('#game.on')
        await page.wait_for_function('RV._S.st && RV._S.ents.get(RV._S.myId)')
        await screenshot(page.locator('#game'), output / 'jogo-celular.webp')
    else:
        await page.evaluate('''() => {
          const S = RV._S;
          S.opts.names = 0; S.opts.bars = 0; S.opts.tracker = 0; S.season = '';
        }''')
        # A crônica de boas-vindas abre depois da primeira entrada no jogo.
        await page.locator('#modalBg.on').wait_for()
        await page.keyboard.press('Escape')
        async def say(command):
            if await page.locator('#modalBg.on').count():
                await page.keyboard.press('Escape')
            if await page.locator('#chatInput').get_attribute('readonly') is not None:
                await page.keyboard.press('Enter')
            await page.fill('#chatInput', command)
            await page.keyboard.press('Enter')

        await say('/nivel 200')
        await page.wait_for_function('RV._S.st?.lv === 200')
        for slug, _, map_id, x, y in SCENES:
            print(f'{mode}: {map_id} {x} {y}', flush=True)
            await say(f'/ir {map_id} {x} {y}')
            await page.wait_for_function(
                '([id,x,y]) => { const s = RV._S; return RV.MAPS[s.mapIdx].id === id && s.me.x === x && s.me.y === y; }',
                arg=[map_id, x, y],
            )
            await page.wait_for_timeout(250)
            await screenshot(page.locator('#view'), output / f'{slug}-{mode}.webp')
        if mode != 'classico':
            await page.evaluate('RV._S.opts.light = 1')
            await page.wait_for_timeout(250)
            await screenshot(page.locator('#view'), output / f'cripta-luz-{mode}.webp')
        await page.evaluate(SCALE)
        await screenshot(page.locator('#escala'), output / f'escala-{mode}.webp')
        await page.locator('#escala').evaluate('(canvas) => canvas.remove()')
        await page.evaluate(GRID)
        await screenshot(page.locator('#comparacao'), output / f'grade-{mode}.webp')
        await page.locator('#comparacao').evaluate('(canvas) => canvas.remove()')
        await page.evaluate(DIRECTIONS, mode == 'depois')
        await screenshot(page.locator('#direcoes'), output / f'direcoes-{mode}.webp')
        await page.locator('#direcoes').evaluate('(canvas) => canvas.remove()')
        await page.evaluate(BOSSES)
        await screenshot(page.locator('#chefes'), output / f'chefes-{mode}.webp')
        await page.locator('#chefes').evaluate('(canvas) => canvas.remove()')
        await page.evaluate(EQUIPMENT)
        await screenshot(page.locator('#equipamento'), output / f'equipamento-{mode}.webp')
    await context.close()
    if errors:
        raise RuntimeError(f'{mode}: {errors}')
    print(f'{mode}{" (celular)" if mobile else ""}: capturas concluídas', flush=True)
    return version


def page(output, versions):
    modes = [
        ('antes', f'{versions["antes"]} · Detalhado'),
        ('depois', f'{versions["depois"]} · Detalhado'),
        ('classico', f'{versions["classico"]} · Clássico'),
    ]
    title = f'Runavar {versions["depois"]} · Antes e depois'
    content = []
    sections = [
        ('escala', 'Escala dos personagens em tiles de 32 pixels'),
        ('chefes', 'Preparação, ataque e recuperação dos chefes'),
        ('equipamento', 'Equipamento, animação e montaria'),
        ('direcoes', 'Movimento nas quatro direções'), *SCENES,
        ('cripta-luz', 'Cripta com iluminação dinâmica'), ('grade', 'Heróis, criaturas, itens e efeitos'),
    ]
    if all((output / f'combate-grupo-{mode}.webp').is_file() for mode in ('antes', 'depois')):
        sections.insert(0, ('combate-grupo', 'Avisos sobrepostos na cripta'))
    for slug, label, *_ in sections:
        shown = modes[:2] if slug in ('cripta-luz', 'combate-grupo') else modes
        figures = ''.join(
            f'<figure><a href="{slug}-{mode}.webp"><img src="{slug}-{mode}.webp" '
            f'alt="{html.escape(label)} · {version}" loading="lazy"></a>'
            f'<figcaption>{version}</figcaption></figure>'
            for mode, version in shown
        )
        layout = 'grid pair' if len(shown) == 2 else 'grid'
        detail = ''
        if slug == 'combate-grupo':
            detail = ('<p>Vista do segundo jogador no celular, ao entrar na cripta depois que os dois golpes começaram. '
                      'A barra indica o primeiro impacto. O sinal de mais marca outra ameaça na mesma casa.</p>')
        content.append(f'<section><h2>{html.escape(label)}</h2>{detail}<div class="{layout}">{figures}</div></section>')
    if all((output / f'dupla-{slug}.webp').is_file() for slug in ('cura', 'impacto')):
        figures = ''.join(
            f'<figure><a href="dupla-{slug}.webp"><img src="dupla-{slug}.webp" '
            f'alt="{label}" loading="lazy"></a><figcaption>{label}</figcaption></figure>'
            for slug, label in [
                ('cura', 'Ritualista com um aliado selecionado para cura'),
                ('impacto', 'Arcanista e Ritualista em combate após desfazer o grupo'),
            ]
        )
        content.insert(1, f'<section><h2>Combate com dois jogadores</h2><div class="grid pair">{figures}</div></section>')
    (output / 'index.html').write_text('''<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITLE__</title>
<style>
  :root{color-scheme:dark;font:16px/1.5 system-ui;background:#191613;color:#f0e5d4}
  main{max-width:1500px;margin:auto;padding:20px}h1,h2{font-family:Georgia,serif;color:#f4d69f}
  h1{margin-bottom:0}section{margin:2rem 0}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
  figure a{display:block}figure a:focus-visible{outline:2px solid #ffd587}
  figure{margin:0;border:1px solid #6d5542;background:#26201b}figcaption{padding:7px 10px}
  img{width:100%;display:block;image-rendering:pixelated}.mobile{max-width:700px;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
  @media(max-width:850px){.grid{grid-template-columns:1fr}.mobile{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
<main><h1>__TITLE__</h1>
<p>As cenas usam as mesmas coordenadas. As primeiras capturas usam luz uniforme, e a seção da cripta com iluminação dinâmica mostra o resultado em jogo.</p>
'''.replace('__TITLE__', title) + '\n'.join(content) + '''
<section><h2>Teste no celular</h2><div class="grid mobile">
<figure><img src="criacao-celular.webp" alt="Prévia do modelo escolhido"><figcaption>Criação</figcaption></figure>
<figure><img src="jogo-celular.webp" alt="Jogo com os controles de toque"><figcaption>Jogo</figcaption></figure>
</div></section></main></html>
''', encoding='utf-8')


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('antes')
    parser.add_argument('depois')
    parser.add_argument('saida', type=Path)
    args = parser.parse_args()
    for url in (args.antes, args.depois):
        if urlsplit(url).hostname not in {'localhost', '127.0.0.1', '::1'}:
            parser.error('use servidores locais com dados de teste')
    args.saida.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        chrome = os.environ.get('CHROME_PATH')
        browser = await playwright.chromium.launch(executable_path=chrome)
        versions = {}
        for mode, base in [('antes', args.antes), ('depois', args.depois), ('classico', args.depois)]:
            versions[mode] = await capture(browser, base, mode, args.saida)
        await capture(browser, args.depois, 'depois', args.saida, mobile=True)
    page(args.saida, versions)


if __name__ == '__main__':
    asyncio.run(main())
