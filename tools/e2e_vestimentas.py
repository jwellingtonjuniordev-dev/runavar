"""Compara a roupa no Chromium e verifica que o alfa do corpo permanece igual."""
import argparse
import os
from io import BytesIO
from pathlib import Path
from secrets import choice, token_urlsafe
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('antes')
parser.add_argument('depois')
parser.add_argument('saida', type=Path)
args = parser.parse_args()
for base in (args.antes, args.depois):
    if urlsplit(base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('use servidores locais com dados de teste')
out = args.saida
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'))
    for version, base in [('antes', args.antes), ('depois', args.depois)]:
        p = b.new_page(viewport={'width': 1000, 'height': 1000}, locale='pt-BR')
        p.goto(base.rstrip('/') + '/jogar')
        p.wait_for_function('RV.SP.dcssReady')
        result = p.evaluate("""async (final) => {
    const {SP}=RV;
    const c=SP.mkCanvas(902,858), x=c.getContext('2d');
    Object.assign(c.style,{position:'fixed',inset:'0',zIndex:'999999'});
    document.body.append(c); c.id='arte39';
    x.fillStyle='#242124';x.fillRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;
    const groups=['guardiao','batedor','arcanista','ritualista'];
    const clothes=[
      ['elmo_ferro','cota_malha','calca_malha','botas_couro','espada_longa','escudo_ferro'],
      ['capuz_cacador','gibao_rastreador','calca_couro','botas_rastreador','arco_longo',''],
      ['chapeu_arcano','manto_arcano','calca_couro','botas_couro','varinha_rubra',''],
      ['tiara_aurora','tunica_ritual','calca_couro','botas_couro','cetro_glacial',''],
    ];
    const pixels=(im)=>im.getContext('2d').getImageData(0,0,120,108).data;
    const identical=(a,b)=>a.every((v,i)=>v===b[i]);
    const alpha=(a,b)=>a.every((v,i)=>i%4!==3||v===b[i]);
    let checks=0, items=0;
    x.fillStyle='#f0dfa9';x.textAlign='center';x.font='14px system-ui';
    ['Original sul','Norte','Leste','Sul','Oeste','Tinta violeta'].forEach((label,i)=>x.fillText(label,205+121*i,23));
    for(const [i,voc] of groups.entries()) for(const [j,sex] of ['m','f'].entries()){
      const y=43+(i*2+j)*101, outfit={...RV.newCharacter('',voc).outfit,sex};
      const look=RV.lookOf(voc,outfit), eq=clothes[i].join('.');
      const dyed={...outfit,body:'#8040c0',custom:true};
      if(final) dyed.dyes=2;
      const tint=RV.lookOf(voc,dyed);
      const views=[SP.creature(look+'|.....',2,0),...Array.from({length:4},(_,d)=>SP.creature(look+'|'+eq,d,0)),SP.creature(tint+'|'+eq,2,0)];
      x.fillStyle='#ebd9cb';x.fillText(RV.VOCATIONS[voc].name+' · '+sex.toUpperCase(),67,y+45);
      views.forEach((im,k)=>{
        const mid=205+k*121; x.fillStyle='#38313a';x.fillRect(mid-53,y,106,88);
        x.drawImage(im,mid-50,y-1,100,90);
      });
      if(!final) continue;
      const raw=new Image(); raw.src=RV.DCSS.heroes[voc+'_'+sex];await raw.decode();
      for(let d=0;d<4;d++){
        const frame=SP.mkCanvas(120,108);
        frame.getContext('2d').drawImage(raw,0,d*108,120,108,0,0,120,108);
        const base=pixels(SP.creature(look+'|.....',d,0));
        if(!identical(base,pixels(frame)))throw Error(voc+sex+d+' referência alterada');
        for(const pose of [0,1,3,6,8,10]){
          const naked=pixels(SP.creature(look+'|.....', d, pose));
          const dressed=pixels(SP.creature(look+'|'+clothes[i].slice(0,4).join('.')+'..',d,pose));
          const colored=pixels(SP.creature(tint+'|'+clothes[i].slice(0,4).join('.')+'..',d,pose));
          if(!alpha(naked,dressed)||!alpha(naked,colored)||identical(naked,dressed)||identical(dressed,colored))throw Error(voc+sex+d+' roupa ou tinta');
          checks++;
        }
      }
      for(const [key,item] of Object.entries(RV.ITEMS)){
        const part=['head','body','legs','feet'].indexOf(item.slot);
        if(part<0 || item.voc&&!item.voc.includes(voc))continue;
        const id=['','','','','',''];id[part]=key;
        if(!RV.DCSS.boneco.item[key])throw Error(key+' sem grelha');
        const base=pixels(SP.creature(look+'|.....',2,0));
        const worn=pixels(SP.creature(look+'|'+id.join('.'),2,0));
        if(!alpha(base,worn)||identical(base,worn))throw Error(voc+' '+key+' sobreposto ou ausente');
        items++;
      }
    }
    return {checks,items};
  }""",version == 'depois')
        shot = p.locator('#arte39').screenshot()
        with Image.open(BytesIO(shot)) as img:
            img.convert('RGB').save(out / f'{version}.webp', quality=93)
        print(version,result,flush=True)
    site=b.new_page(locale='pt-BR',viewport={'width':1160,'height':900})
    site.goto(args.depois)
    site.wait_for_function('RV.SP.dcssReady && document.querySelectorAll(".vcard canvas").length===8')
    assert site.locator('#pal button').count()==9
    game=b.new_page(locale='pt-BR',viewport={'width':1280,'height':900})
    game.goto(args.depois.rstrip('/') + '/jogar')
    f=game.locator('#loginFoot')
    f.get_by_text('Criar conta',exact=True).click()
    name = 'Prova ' + ''.join(choice('abcdefghijk') for _ in range(7))
    password = token_urlsafe(12)
    game.fill('#lName',name);game.fill('#lPass',password);game.fill('#lPass2',password)
    f.get_by_text('Criar conta',exact=True).click()
    game.fill('#lChar',name)
    assert game.locator('.pal button').count()==9
    game.locator('.voc[data-v=arcanista]').click()
    game.locator('[data-p=body]').click()
    game.locator('[data-c="#8040c0"]').click()
    game.locator('[data-p=head]').click()
    assert game.locator('[data-c=""]').get_attribute('aria-pressed')=='true'
    f.get_by_text('Criar e entrar',exact=True).click()
    game.wait_for_function("RV._S.ents.get(RV._S.myId)?.look.endsWith(',custom,2')")
    print('site e jogo: paleta de oito cores, original por parte e tinta do Arcanista persistida',flush=True)
