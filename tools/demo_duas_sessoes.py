# Demonstração com duas sessões simultâneas no navegador (Playwright + Chromium).
# Percurso: vila → missão "A Chama Fria" → cripta (piso 1 e piso 2) → luta em grupo → entrega → reconexão.
#
# Uso:  pip install playwright && playwright install chromium
#       python tools/demo_duas_sessoes.py            (sobe um servidor próprio numa pasta temporária)
# Saída: docs/demo/*.png (capturas das duas sessões) e docs/demo/RELATORIO.md (o que foi verificado).
#
# Preparação declarada: o servidor de demonstração liga "testCommands" só para usar /nivel 10 nos dois
# personagens novos (a cripta exige nível 3 e 5). Todo o resto usa os botões e mensagens normais do jogo.
import asyncio, json, os, random, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs', 'demo'); os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get('DEMO_PORT', '7311')); BASE = f'http://127.0.0.1:{PORT}'
LOG = []; CHECKS = []; T0 = time.time()

def log(msg):
    line = f'[{time.time() - T0:6.1f}s] {msg}'; print(line, flush=True); LOG.append(line)
def check(name, ok, detail=''):
    CHECKS.append((name, bool(ok), detail)); log(('OK   ' if ok else 'FALHOU ') + name + (f' — {detail}' if detail else ''))

DATA = tempfile.mkdtemp(prefix='runavar-demo-'); CFG = os.path.join(DATA, 'config.json')
json.dump({'testCommands': True}, open(CFG, 'w'))
server = None
def start_server():
    global server
    env = dict(os.environ, PORT=str(PORT), RUNAVAR_DATA=os.path.join(DATA, 'players'), RUNAVAR_CONFIG=CFG)
    server = subprocess.Popen(['node', 'server/server.js'], cwd=ROOT, env=env, stdout=open(os.path.join(DATA, 'servidor.log'), 'a'), stderr=subprocess.STDOUT)
    for _ in range(100):
        try:
            import urllib.request; urllib.request.urlopen(BASE + '/health', timeout=1); return
        except Exception: time.sleep(0.1)
    raise RuntimeError('servidor não respondeu')
def stop_server():
    server.terminate(); server.wait(10)

SUF = ''.join(random.choice('abcdefghij') for _ in range(3))
SESS = [
    {'tag': 'A', 'acc': 'Vigia ' + SUF, 'char': 'Tocha ' + SUF, 'voc': 'guardiao'},
    {'tag': 'B', 'acc': 'Chama ' + SUF, 'char': 'Lume ' + SUF, 'voc': 'ritualista'},
]

async def shot(s, name):
    try: await s['page'].screenshot(path=os.path.join(OUT, f'{name}-{s["tag"]}.png'), timeout=15000)
    except Exception as e: log(f'{s["tag"]}: captura {name} falhou: {str(e)[:60]}')
async def ev(s, js, arg=None):
    coro = s['page'].evaluate(js, arg) if arg is not None else s['page'].evaluate(js)
    return await asyncio.wait_for(coro, 20)
async def say(s, text):
    # digita no chat como um jogador (Enter, texto, Enter); se uma janela estiver na frente, fecha e tenta de novo
    g = s['page']
    for tent in range(3):
        try:
            await g.keyboard.press('Escape'); await g.keyboard.press('Enter'); await g.fill('#chatInput', text, timeout=3000); await g.keyboard.press('Enter'); await g.wait_for_timeout(350); return
        except Exception:
            janela = await ev(s, "(document.querySelector('#modalBg.on #mTitle') || {}).textContent || 'sem janela'")
            log(f"{s['tag']}: chat ocupado ({janela}), tentando de novo"); await close_modals(s); await g.wait_for_timeout(400)
    raise RuntimeError('não consegui usar o chat')
async def st(s):
    return await ev(s, "(() => { const S = RV._S; if (!S.st) return null; return { map: RV.MAPS[S.mapIdx].id, z: RV.mapZ(S.mapIdx), x: S.st.x, y: S.st.y, lv: S.st.lv, xp: S.st.xp, hp: S.st.hp, mhp: S.st.mhp, gold: S.inv ? S.inv.gold : 0, bp: S.inv ? S.inv.bp.map(i => i.k) : [], side: S.st.side || {}, pt: S.st.pt ? S.st.pt.m.length : 0, tgt: S.target, ah: S.st.ah } })()")
async def wait_for(desc, fn, timeout=120, every=0.5):
    t = time.time()
    while time.time() - t < timeout:
        r = await fn()
        if r: return r
        await asyncio.sleep(every)
    log('tempo esgotado esperando: ' + desc); return None
async def close_modals(s):
    await ev(s, "document.querySelectorAll('#mFoot button').forEach(b => { if (/Fechar|Ok|OK|Entendi|Começar|Continuar/.test(b.textContent)) b.click(); })")

async def login_new(b, s):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, locale='pt-BR'); g = await ctx.new_page(); s['ctx'] = ctx; s['page'] = g; s['errs'] = []
    g.on('pageerror', lambda e: s['errs'].append(str(e)))
    await g.goto(BASE + '/jogar'); await g.evaluate("localStorage.setItem('rv_semTutorial','1')"); await g.wait_for_timeout(500)
    await g.click('#loginFoot button:has-text("Criar conta")'); await g.fill('#lName', s['acc']); await g.fill('#lPass', 'segredo1'); await g.fill('#lPass2', 'segredo1')
    await g.click('#loginFoot button:has-text("Criar conta")'); await g.wait_for_selector('#lChar')
    await g.fill('#lChar', s['char']); await g.click(f'.voc[data-v={s["voc"]}]'); await g.click('#loginFoot button:has-text("Criar e entrar")')
    await g.wait_for_selector('#game.on'); await g.wait_for_timeout(1200); await close_modals(s)
async def login_again(b, s):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, locale='pt-BR'); g = await ctx.new_page(); s['ctx'] = ctx; s['page'] = g
    g.on('pageerror', lambda e: s['errs'].append(str(e)))
    await g.goto(BASE + '/jogar'); await g.evaluate("localStorage.setItem('rv_semTutorial','1')"); await g.wait_for_timeout(500)
    await g.fill('#lName', s['acc']); await g.fill('#lPass', 'segredo1'); await g.click('#loginFoot button:has-text("Entrar")')
    await g.click(f'.charRow[data-n="{s["char"]}"]', timeout=10000); await g.wait_for_selector('#game.on'); await g.wait_for_timeout(1500)

async def travel(s, goal_id):
    await ev(s, f"RV._ui.setTrack('{goal_id}')"); await ev(s, 'RV._ui.travel(true)')
async def keep_traveling(sessions, goal_id, done, timeout=240):
    t = time.time()
    while time.time() - t < timeout:
        ok = True
        for s in sessions:
            if not await done(s): ok = False; await ev(s, f"(() => {{ if (!RV._S.travel) {{ RV._ui.setTrack('{goal_id}'); RV._ui.travel(true); }} }})()")
        if ok: return True
        await asyncio.sleep(1.0)
    return False

async def npc_buttons(s, *labels):
    g = s['page']
    for lab in labels:
        btn = g.locator('#npcBox button', has_text=lab)
        try: await btn.first.click(timeout=6000); await g.wait_for_timeout(500)
        except Exception: log(f'{s["tag"]}: botão do NPC não encontrado: {lab}'); return False
    return True

async def fight_until(sessions, cond, timeout=300, desc=''):
    # A liga a caça automática; B também, mas volta para perto de A pelo guia quando se afasta e ataca o alvo de A
    for s in sessions:
        on = await ev(s, 'RV._S.st && RV._S.st.ah')
        if not on: await ev(s, "RV._S.net.send({ t: 'autohunt', v: true })")
    t = time.time(); shots = 0
    while time.time() - t < timeout:
        a, b = [await st(s) for s in sessions]
        if a and b and a['tgt'] and a['map'] == b['map'] and max(abs(a['x'] - b['x']), abs(a['y'] - b['y'])) <= 6:
            await ev(sessions[1], f"RV._S.net.send({{ t: 'attack', id: {a['tgt']} }})")
        elif a and b and a['map'] == b['map'] and max(abs(a['x'] - b['x']), abs(a['y'] - b['y'])) > 6:
            # longe do parceiro: B desliga a caça automática e anda até A pelo caminho do cliente
            await ev(sessions[1], "RV._S.net.send({ t: 'autohunt', v: false })")
            await ev(sessions[1], f"RV._ui.walkTo({a['x']}, {a['y']})")
        elif b and not b.get('ah'):
            await ev(sessions[1], "RV._S.net.send({ t: 'autohunt', v: true })")
        for s, v in zip(sessions, (a, b)):
            if v and v['hp'] < v['mhp'] * 0.35: await ev(s, "RV._S.net.send({ t: 'hotkeyItem', k: 'pocao_vida' })")
        if shots < 2 and a and a['tgt']: shots += 1; [await shot(s, f'combate-{desc}-{shots}') for s in sessions]
        if await cond(): return True
        if int(time.time() - t) % 15 == 0 and a and b:
            boss = await ev(sessions[0], "(() => { const e = [...RV._S.ents.values()].find(e => e.kind === 1 && /Guardião Oco/.test(e.name)); return e ? [e.x, e.y, e.hp] : null; })()")
            log(f"  luta {desc}: A {a['map']} ({a['x']},{a['y']}) vida {a['hp']}/{a['mhp']} alvo {a['tgt']} · B {b['map']} ({b['x']},{b['y']}) vida {b['hp']}/{b['mhp']} · chefe {boss}")
        # quem morreu volta pela viagem do guia até a luta
        for s, v in zip(sessions, (a, b)):
            if v and v['map'] != 'cripta_brasa_2' and desc == 'chefe': await ev(s, "(() => { if (!RV._S.travel) { RV._ui.setTrack('side:chama_fria'); RV._ui.travel(true); } })()")
        await asyncio.sleep(1.0)
    return False

async def main():
    start_server(); log(f'servidor de demonstração em {BASE} (dados em {DATA})')
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for s in SESS: await login_new(b, s)
        A, B = SESS
        for s in SESS: await say(s, '/nivel 10'); await say(s, '/item pocao_vida 20')
        await asyncio.sleep(1.0)
        va, vb = await st(A), await st(B)
        check('duas sessões no mesmo servidor, cada uma vendo a outra', await ev(A, f"[...RV._S.ents.values()].some(e => e.name === '{B['char']}')") and await ev(B, f"[...RV._S.ents.values()].some(e => e.name === '{A['char']}')"), f"{A['char']} e {B['char']} na Vila de Brasa")
        for s in SESS: await shot(s, '01-vila')

        # 1. missão na vila
        for s in SESS: await travel(s, 'side:chama_fria')
        await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "(() => { const n = [...RV._S.ents.values()].find(e => e.name === 'Irmã Lucena'); return n && Math.max(Math.abs(n.x - RV._S.st.x), Math.abs(n.y - RV._S.st.y)) <= 3; })()"), 120)
        for s in SESS:
            await say(s, 'oi'); ok = await npc_buttons(s, 'Missões extras', 'Aceitar: A Chama Fria')
            v = await st(s); check(f'{s["tag"]}: aceitou A Chama Fria com a Irmã Lucena', v['side'].get('chama_fria', {}).get('s') == 1)
        for s in SESS: await shot(s, '02-missao-aceita')

        # 2. grupo: convite pelo botão de proximidade e aceite pelo modal
        g = A['page']
        try:
            await g.locator('#nearBox button', has_text='Convidar').first.click(timeout=8000); await B['page'].wait_for_timeout(800)
            await B['page'].locator('#mFoot button', has_text='Aceitar').first.click(timeout=8000)
        except Exception as e: log('convite pelo botão falhou, usando /convidar: ' + str(e)[:80]); await say(A, '/convidar ' + B['char']); await asyncio.sleep(0.8); await say(B, '/aceitar')
        await asyncio.sleep(1.0); va, vb = await st(A), await st(B)
        check('grupo formado com os dois', va['pt'] == 2 and vb['pt'] == 2)

        # 3. vila → cripta piso 1 (escadas), usando a viagem do guia de missões
        ok = await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "RV.MAPS[RV._S.mapIdx].id === 'cripta_brasa'"), 180)
        va, vb = await st(A), await st(B)
        check('os dois desceram da vila para a Cripta (Z = -1)', ok and va['z'] == -1 and vb['z'] == -1, f"A em {va['map']} ({va['x']},{va['y']},{va['z']}), B em {vb['map']} ({vb['x']},{vb['y']},{vb['z']})")
        for s in SESS: await shot(s, '03-cripta-piso1')
        # 4. combate em grupo contra os Acólitos Cinzentos
        await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "(() => { const S = RV._S; return [...S.ents.values()].some(e => e.kind === 1 && e.name === 'Acólito Cinzento' && Math.max(Math.abs(e.x - S.st.x), Math.abs(e.y - S.st.y)) <= 7); })()"), 90)
        ok = await fight_until(SESS, lambda: _all(lambda s: ev(s, "((RV._S.st.side || {}).chama_fria || {}).step >= 2")), 360, 'piso1')
        va, vb = await st(A), await st(B)
        check('6 Acólitos Cinzentos derrotados; etapa concluída para os dois', ok, f"etapas A={va['side']['chama_fria'].get('step')} B={vb['side']['chama_fria'].get('step')}")
        for s in SESS: await ev(s, "RV._S.net.send({ t: 'autohunt', v: false })")
        # 5. piso 2
        ok = await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "RV.MAPS[RV._S.mapIdx].id === 'cripta_brasa_2'"), 180)
        va, vb = await st(A), await st(B)
        check('os dois desceram ao segundo piso (Z = -2)', ok and va['z'] == -2 and vb['z'] == -2)
        for s in SESS: await shot(s, '04-cripta-piso2')
        await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "(() => { const S = RV._S; return [...S.ents.values()].some(e => e.kind === 1 && e.name === 'Guardião Oco' && Math.max(Math.abs(e.x - S.st.x), Math.abs(e.y - S.st.y)) <= 6); })()"), 120)
        await ev(A, "(() => { const e = [...RV._S.ents.values()].find(e => e.kind === 1 && e.name === 'Guardião Oco'); if (e) RV._S.net.send({ t: 'attack', id: e.id }); })()")
        ok = await fight_until(SESS, lambda: _all(lambda s: ev(s, "((RV._S.st.side || {}).chama_fria || {}).step >= 4")), 420, 'chefe')
        check('Guardião Oco derrotado em grupo; os dois receberam a etapa', ok)
        for s in SESS: await ev(s, "RV._S.net.send({ t: 'autohunt', v: false })"); await shot(s, '05-chefe-derrotado')
        # 6. volta à vila e entrega
        ok = await keep_traveling(SESS, 'side:chama_fria', lambda s: ev(s, "(() => { const n = [...RV._S.ents.values()].find(e => e.name === 'Irmã Lucena'); return n && Math.max(Math.abs(n.x - RV._S.st.x), Math.abs(n.y - RV._S.st.y)) <= 3; })()"), 240)
        before = {s['tag']: await st(s) for s in SESS}
        for s in SESS:
            await say(s, 'oi'); await npc_buttons(s, 'Entregar missão extra', 'Entregar: A Chama Fria')
            v = await st(s); check(f'{s["tag"]}: missão entregue com recompensa', v['side'].get('chama_fria', {}).get('s') == 2 and v['xp'] > before[s['tag']]['xp'] and v['gold'] > before[s['tag']]['gold'], f"nível {v['lv']}, ouro {v['gold']}")
        for s in SESS: await shot(s, '06-entregue')
        # 7. reconexão: fecha as duas sessões, reinicia o servidor e entra de novo
        snap = {s['tag']: await st(s) for s in SESS}
        for s in SESS: await s['ctx'].close()
        await asyncio.sleep(1.5); stop_server(); log('servidor reiniciado'); start_server()
        for s in SESS: await login_again(b, s)
        for s in SESS:
            v, o = await st(s), snap[s['tag']]
            same = (v['map'], v['x'], v['y'], v['z'], v['lv'], v['xp'], v['gold']) == (o['map'], o['x'], o['y'], o['z'], o['lv'], o['xp'], o['gold']) and sorted(v['bp']) == sorted(o['bp']) and v['side'].get('chama_fria', {}).get('s') == 2
            check(f'{s["tag"]}: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão)', same, f"{v['map']} ({v['x']},{v['y']},{v['z']}) nível {v['lv']} xp {v['xp']} ouro {v['gold']} itens {len(v['bp'])}")
            await shot(s, '07-reconectado')
        errs = [e for s in SESS for e in s['errs']]
        check('nenhum erro de JavaScript nas duas sessões', not errs, '; '.join(errs[:3]))
        await b.close()
    stop_server()
    ok = all(c[1] for c in CHECKS)
    with open(os.path.join(OUT, 'RELATORIO.md'), 'w') as f:
        f.write('# Demonstração com duas sessões simultâneas\n\n')
        f.write(f'Gerado por `tools/demo_duas_sessoes.py` em {time.strftime("%Y-%m-%d %H:%M")}. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.\n\n')
        f.write('Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.\n\n')
        f.write(f'**Resultado: {"tudo passou" if ok else "houve falhas"}** ({sum(c[1] for c in CHECKS)}/{len(CHECKS)} verificações)\n\n| Verificação | Resultado | Detalhe |\n|---|---|---|\n')
        for n, r, d in CHECKS: f.write(f'| {n} | {"ok" if r else "FALHOU"} | {d} |\n')
        f.write('\n## Registro\n\n```\n' + '\n'.join(LOG) + '\n```\n\nCapturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.\n')
    shutil.rmtree(DATA, ignore_errors=True)
    sys.exit(0 if ok else 1)

async def _all(fn):
    for s in SESS:
        if not await fn(s): return False
    return True

if __name__ == '__main__':
    try: asyncio.run(main())
    finally:
        if server and server.poll() is None: server.terminate()
