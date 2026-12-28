# Uso: CHROME_PATH=/usr/bin/chromium python tools/e2e_transicao.py http://localhost:7356
# Requer servidor local com testCommands e um diretório de dados de teste.
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from secrets import choice,token_urlsafe
base = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://localhost:7171'
if urlsplit(base).hostname not in ('localhost', '127.0.0.1', '::1'):
    sys.exit('Use um servidor local com dados de teste.')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'))
    p=browser.new_page(locale='pt-BR')
    p.add_init_script("""localStorage.setItem('rv_semTutorial','1');
    window.WebSocket=class extends WebSocket {
      set onmessage(fn) { this.addEventListener('message', event => setTimeout(() => {
        if (JSON.parse(event.data).t==='map' && window.captureDeath) {
          // Entrega uma morte do mapa de origem logo antes da confirmação da travessia.
          fn(new MessageEvent('message', {data: JSON.stringify({t:'s', ev:[['dd', 12, 12, 'm:rato', 2]]})}));
          window.deathBeforeMap = RV._S.dying.length;
          fn(event);
          window.remnant=RV._S.dying.length;
        } else fn(event);
      }, 520)); }
    };""")
    p.goto(base + '/jogar')
    foot=p.locator('#loginFoot')
    foot.get_by_text('Criar conta',exact=True).click()
    name='Travessia '+''.join(choice('abcdefghi') for _ in range(7))
    p.fill('#lName',name); secret=token_urlsafe(14); p.fill('#lPass',secret);p.fill('#lPass2',secret)
    foot.get_by_text('Criar conta',exact=True).click()
    p.fill('#lChar',name);foot.get_by_text('Criar e entrar',exact=True).click()
    p.wait_for_function('RV._S.st')
    p.locator('#modalBg.on').wait_for()
    p.keyboard.press('Escape')
    p.evaluate("RV._S.net.send({t:'say', ch:'local', text:'/nivel 200'})")
    p.wait_for_function('RV._S.st.lv===200')
    p.locator('#mFoot').get_by_text('Agora não', exact=True).click()
    p.wait_for_function("RV._S.st.promotion === 'later'")
    exit=p.evaluate("""() => {
      const {map:m}=RV._S;
      for(const ex of m.exits) {
        if(ex.sealed) continue;
        for(let d=0;d<4;d++){
          const x=ex.x-RV.DX[d],y=ex.y-RV.DY[d];
          if(m.walkable(x,y)&&!m.exitAt(x,y))return {x,y,d,to:ex.to,from:m.idx,id:m.def.id};
        }
      }
    }""")
    p.evaluate("ex=>RV._S.net.send({t:'say',ch:'local',text:'/ir '+ex.id+' '+ex.x+' '+ex.y})",exit)
    p.wait_for_function("ex=>RV._S.me.x===ex.x&&RV._S.me.y===ex.y",arg=exit)
    p.wait_for_timeout(650)
    p.evaluate('window.captureDeath=true')
    key=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'][exit['d']]
    p.keyboard.down(key)
    p.wait_for_function('RV._S.pendingExit>0')
    before=p.evaluate('RV._S.seq')
    p.wait_for_timeout(330)
    assert p.evaluate('RV._S.seq')==before
    assert p.evaluate('RV._S.mapIdx')==exit['from']
    p.keyboard.up(key)
    p.wait_for_function('to=>RV._S.mapIdx===to && !RV._S.pendingExit',arg=exit['to'])
    print('Saída real com atraso de 520 ms: passo adicional bloqueado e destino confirmado.')
    assert p.evaluate('window.deathBeforeMap') > 0, 'O efeito deve existir antes da travessia'
    assert p.evaluate('window.remnant') == 0, 'O efeito do mapa anterior apareceu no destino'
    print('A animação de morte foi descartada na transição.')
