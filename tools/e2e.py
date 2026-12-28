# Teste ponta a ponta no navegador (opcional): pip install playwright && playwright install chromium
# Uso: python tools/e2e.py http://localhost:7171  -> visita todos os mapas anunciados no login, testa cadastro pelo site e procura erros no console
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:7171'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'e2e-capturas'
CHROME = os.environ.get('CHROME_PATH')
async def main():
    os.makedirs(OUT, exist_ok=True); errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}))
        site = await b.new_page(viewport={'width': 1280, 'height': 900}, locale='pt-BR'); site.on('pageerror', lambda e: errs.append('site: ' + str(e)))
        await site.goto(BASE + '/'); await site.wait_for_timeout(1500); await site.screenshot(path=f'{OUT}/site.png', full_page=True)
        await site.fill('#rName', 'Testador Final'); await site.fill('#rPass', 'segredo123'); await site.fill('#rPass2', 'segredo123'); await site.fill('#rEmail', 'teste@exemplo.test')
        await site.click('#vocs button >> nth=2'); await site.click('#regBtn'); await site.wait_for_selector('#regMsg.ok', timeout=5000)
        g = await b.new_page(viewport={'width': 1280, 'height': 800}, locale='pt-BR'); g.on('pageerror', lambda e: errs.append('jogo: ' + str(e)))
        g.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        await g.goto(BASE + '/jogar'); await g.evaluate("localStorage.setItem('rv_semTutorial', '1')"); await g.wait_for_timeout(800)
        await g.fill('#lName', 'Testador Final'); await g.fill('#lPass', 'segredo123'); await g.click('#loginFoot button:has-text("Entrar")'); await g.click('.charRow[data-n="Testador Final"]', timeout=8000); await g.wait_for_selector('#game.on', timeout=8000)
        async def say(command):
            if await g.locator('#modalBg.on').count():
                await g.keyboard.press('Escape')
            if await g.locator('#chatInput').get_attribute('readonly') is not None:
                await g.keyboard.press('Enter')
            await g.fill('#chatInput', command)
            await g.keyboard.press('Enter')

        await say('/nivel 200')
        await g.wait_for_function('RV._S.st?.lv === 200')
        ids = await g.evaluate('RV.MAPS.map(m => m.id)')
        for i, mid in enumerate(ids):
            await say('/ir ' + mid)
            await g.wait_for_function('id => RV.MAPS[RV._S.mapIdx]?.id === id && !!RV._S.st', arg=mid)
            await g.screenshot(path=f'{OUT}/{i+1:02d}-{mid}.png')
        await b.close()
    print('ERROS:' if errs else 'Nenhum erro no navegador.'); [print(' ', e) for e in errs]
    sys.exit(1 if errs else 0)
asyncio.run(main())
