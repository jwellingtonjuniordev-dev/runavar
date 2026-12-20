# RUNAVAR: auditoria de interface, celular, acessibilidade e desempenho

Branch `runavar-v1.63` (cliente v1.62.0). Build `node build.js` → `dist/index.html` com 2.156 KB.
Servidor local na porta 7303 com comandos de teste ligados. Contas: Teste Iniciante (nv 1, guardião), Teste Casual (nv 35, batedor) e Teste Pro (nv 200, arcanista).
Testes com Playwright e Chromium headless em 1600×1000, 1280×800, iPhone 13 (390×844, DPR 3, toque), Android 360×800 (DPR 2) e Android deitado (800×360). Modos `rv_gfx` 'hd' e 'classico'; idiomas pt e en.
Prints em `/tmp/auditoria/img/` (149 arquivos). Nomes: `<dispositivo>_<gfx>_<idioma>_win_<janela>.png`, `perf_*.png`, `iph_pt_loja.png` etc.
Scripts de teste em `/tmp/audCscripts/`.

> Observação: o Chromium headless desenha por software (sem GPU), então os FPS absolutos são pessimistas. Já a **diferença entre HD e clássico** e o número de desenhos por quadro valem.

---

## A. Desempenho

### 1. O modo "Detalhado" (padrão) derruba o FPS em celular: 10 a 23 FPS contra 45 a 58 no clássico. Gravidade: **alta**
- **Dispositivo:** celular, simulado com CPU 4× mais lenta. No desktop rápido fica em 57–60 FPS.
- **Evidência** (3 s de requestAnimationFrame, CPU 4×, iPhone 390×844):

| Cena | HD: FPS / maior quadro | Clássico: FPS / maior quadro |
|---|---|---|
| vila_brasa (início) | 23,1 / 167 ms | 56,6 / 33 ms |
| recifes_coral 38 16 | **10,3 / 217 ms** (30 long tasks) | 58,1 / 50 ms |
| vila_brasa 8 34 | 16,4 / 117 ms | 49,4 / 67 ms |
| cidadela_pedra | 18,3 / 117 ms | 45,5 / 67 ms |
| porto_salgado | 15,5 / 150 ms | 56,6 / 50 ms |

- Em desktop 1600×1000 com CPU 4×, o HD dá 12,9–33,7 FPS.
- O perfil de CPU mostra **56,6 % do tempo em `drawImage`**.
- Em recifes_coral o HD faz 330 drawImage por quadro (3,39 Mpx). O clássico faz 237 (1,55 Mpx).
- **Causa** em `client/arte-hd.js`:
  - `SP.macro` (linhas 184–190) redesenha uma textura em tela cheia com `globalCompositeOperation='soft-light'` a cada quadro.
  - `SP.waterGlint` (205–219) faz clip com dezenas de retângulos e 2 camadas em modo `screen` a cada quadro.
  - Chamadas em `client/client.js:719-720`.
- **Correção:**
  - Gravar o `macro` dentro dos blocos do `groundCache` (`client.js:682`). Ele é fixo em relação ao mundo, então pode ser desenhado uma vez só.
  - Rodar o `waterGlint` a no máximo 15 Hz, usando um canvas em cache.
  - Criar **qualidade adaptativa** no `loop()` (`client.js:942`): se a média ficar abaixo de 30 FPS por 5 s, desligar macro e glint, ou sugerir "Clássico" com um aviso.
  - Em `body.mobile`, começar com `SP.Q=1`.

### 2. A página do jogo tem 2,2 MB sem compressão, sem ETag e com `no-cache`. Gravidade: **alta**
- **Dispositivo:** todos, pior em celular com 3G/4G.
- **Evidência:** `curl -H 'Accept-Encoding: gzip, br'` em `/jogar` volta sem `content-encoding` e sem `etag`, com `cache-control: no-cache`. O arquivo inteiro baixa de novo a cada visita.
  - Com gzip cai para 1,27 MB.
  - 1,29 MB são 13 PNGs em base64 dentro do HTML.
  - Num 3G rápido (1,6 Mbps) são cerca de 11 s só de download.
  - Medido localmente: tela de login em 0,4 s; poder jogar em 1,0–1,3 s no desktop e 3,1–4,6 s no celular com CPU 4×.
- **Correção:**
  - `server/server.js:152` (`send`) e `:214`: comprimir com `zlib.gzipSync`/`brotliCompressSync` uma vez, guardar com `readCached`, e mandar `ETag` (sha1) respondendo 304 a `If-None-Match`.
  - Em `build.js`: tirar os PNGs base64 do HTML e servir como `/img/<hash>.png` com `cache-control: max-age=31536000, immutable`.

### 3. Dezenas de avisos "willReadFrequently" no console, com leituras lentas da GPU. Gravidade: **média**
- **Dispositivo:** todos. Aparecem 39 a 75 por sessão no modo HD.
- **Evidência:** `Canvas2D: Multiple readback operations using getImageData...`
- **Origem:**
  - `client/sprites.js:122, 255, 660`
  - `client/arte-hd.js:309, 366`
  - `client/arte-dcss.js:44, 171, 191, 196, 340`
- **Correção:** nos canvases temporários usados para ler pixels, usar `getContext('2d', { willReadFrequently: true })`. Pode ser uma opção em `SP.mkCanvas`.

### 4. A memória fica estável. Gravidade: **baixa (positivo)**
- **Evidência:**
  - 40 s de caça automática: heap entre 10 e 14 MB, sem crescer.
  - 120 aberturas e fechamentos de janelas: heap foi de 18 para 13 MB; o DOM foi de 253 para 335 nós (pouco).
  - 250 mensagens no chat: só 64 nós no `#chatlog` (há o limite de 300 linhas por aba, `client.js:974`).
- **Sugestão:** `renderSide()` (`client.js:1188`) recria todas as janelas com `replaceChildren` a cada mudança. Atualizar só a janela que mudou reduz trabalho e evita perder foco e rolagem.

### 5. A janela "Evolução de classe" abre sozinha em todo login de quem tem nível ≥ 30 e não evoluiu. Gravidade: **média**
- **Dispositivo:** todos. No celular cobre o jogo logo que ele abre.
- **Evidência:** `d1600_jogo_hd.png`. A chave `S.promotionOffered = S.name+':'+S.myId` em `client.js:946` vale só para a sessão.
- **Correção:** guardar o "Agora não" em `localStorage` (`store.set('promoLater:'+S.name, Date.now())`) e não perguntar de novo por 24 h, ou só ao falar com o NPC.

---

## B. Celular

### 6. Em retrato, o jogo ocupa só o terço de cima da tela e sobra uma faixa preta enorme. Gravidade: **alta**
- **Dispositivo:** iPhone 13 e Android 360×800, em retrato.
- **Evidência:** `iph_hd_pt_hud.png` e `and_classico_pt_hud.png`.
  - No iPhone o canvas fica com 320×235 px de 390×844.
  - Joystick e botões ficam sobre o preto, bem longe do personagem.
- **Causa:**
  - `VIEWS` (`client.js:458`) só tem formatos deitados (15×11, 17×13, 19×13).
  - `applyScreen()` (`client.js:460`) escolhe a vista por proporção, mas nunca uma em pé.
  - A escala inteira (`resize()`, `client.js:465`) ainda encolhe o canvas.
  - O CSS `body.mobile #viewWrap{align-items:flex-start}` (`style.css:123`) prende o jogo no topo.
- **Correção:**
  - Criar `VIEWS.retrato=[11,17]` (ou 9×15) e escolher essa vista quando `w.clientWidth/w.clientHeight < 0.8`.
  - Centralizar o canvas.
  - Deixar joystick e botões por cima do mapa, não do preto.

### 7. Ao abrir uma janela no celular, ela aparece no fim da gaveta lateral, fora da tela. Gravidade: **alta**
- **Dispositivo:** todos os celulares. Deitado (360 de altura) é o pior caso.
- **Evidência:**
  - Mochila, Missões, Mundo etc. abrem em `#sideWins` com y=673. No celular deitado ficam totalmente invisíveis (`andL_hd_pt_win_bp.png`).
  - No retrato o jogador precisa rolar a gaveta. No 390×844 só o título aparece (`iph_hd_pt_win_bp.png`).
  - A gaveta tem 240 px e cobre 60 % do jogo.
- **Correção:** em `win()`/`renderSide()` (`client.js:1144` e `1188`), quando `IS_MOBILE`:
  - abrir a janela como **folha inferior** em tela cheia (`position:fixed;inset:auto 0 0 0;max-height:70dvh`) e fechar a gaveta;
  - ou pelo menos chamar `w.scrollIntoView({block:'start'})` depois de abrir.

### 8. Botões do menu com 18 px de altura no modo Clássico do celular. Gravidade: **alta**
- **Dispositivo:** Android 360×800 com `rv_gfx=classico`.
- **Evidência:** `and_classico_pt_win_quest.png`. A regra de 36 px só existe para `.detailedGfx.mobile #btnRow button` (`style.css:182`).
- **Correção:** trocar por `body.mobile #btnRow button{min-height:44px;font-size:12px}`, sem depender do modo gráfico. O mesmo vale para `#combat button` (`style.css:41`).

### 9. Campos com fonte de 11 px: o iPhone dá zoom sozinho ao tocar no chat e no login. Gravidade: **alta**
- **Dispositivo:** iPhone (Safari dá zoom em todo campo com fonte abaixo de 16 px).
- **Evidência:**
  - `#chatInput` com 11 px (`chatFocus.fs='11px'`).
  - `#lName`/`#lPass` com 220×20 px e fonte 11 px (`iph_pt_login.png`).
  - Na loja, o campo de quantidade `#sq` tem 60×20.
- **Correção:** `body.mobile input, body.mobile select, body.mobile textarea{font-size:16px;min-height:40px}` em `style.css`.

### 10. Quase todos os botões de janela e modal têm 19–22 px de altura, abaixo dos 44 px recomendados para dedo. Gravidade: **alta**
- **Dispositivo:** celular.
- **Evidência:** a varredura achou 52 a 60 alvos menores que 40 px por tela no celular. Exemplos:
  - modal: "Ok" 29×19, "Fechar" 48×19, "Confirmar" 63×19;
  - loja: "Comprar" 57×19, "Vender" 49×19;
  - NPC: "✕" 24×20, "Missão" 55×22;
  - Tela: "Baixa" 42×19;
  - Opções: checkboxes 13×13;
  - minimapa: "1×" 20×12;
  - tracker: "Viajar até lá" 63×14, "Ocultar" 45×14;
  - barra de atalhos: "⋮⋮" 28×16;
  - "Esqueci a senha" 81×12.
- **Correção:** `body.mobile .modal button, body.mobile #npcBox button, body.mobile #tracker button, body.mobile .win button{min-height:40px;padding:8px 12px;font-size:13px}` e `body.mobile input[type=checkbox]{width:24px;height:24px}`.

### 11. As caixas do topo ficam empilhadas umas sobre as outras. Gravidade: **média**
- **Dispositivo:** celular em retrato.
- **Evidência:** `iph_hd_pt_hud.png`.
  - `#tracker` com top 48 px (`style.css:105`).
  - `#nearBox` com top 50 px (`style.css:149`).
  - `#npcBox` com top 40 px (`style.css:106`).
  - O cartão do jogador próximo (Convidar, Negociar…) cobre o texto da missão e boa parte do jogo.
  - A caixa do NPC cobre cerca de 40 % da área visível (`iph_pt_npc.png`).
- **Correção:**
  - No celular, empilhar numa só coluna `#hudStack` (flex column, gap 4 px).
  - Ou mostrar o nearBox recolhido (só um ícone) e abrir quando tocado.
  - Diminuir o tracker no celular: só o título, e o resto ao tocar.

### 12. Deitado (800×360), o jogo fica com cerca de 210 px de altura; barra de atalhos e chat tomam 40 %. Gravidade: **média**
- **Dispositivo:** Android deitado.
- **Evidência:** `andL_hd_pt_hud.png`.
  - O chat aparece aberto (a classe `chatOff` só é ligada quando `innerWidth<600`, `client.js:1984`).
  - A barra F1–F12 tem os rótulos cortados ("F1(", "F1:").
- **Correção:**
  - Em celular deitado: chat recolhido por padrão (`chatOff` também quando `innerHeight<500`).
  - Barra de atalhos em coluna lateral ou com 6 espaços visíveis.
  - Esconder os rótulos "Fn" no celular (`body.mobile .hk b{display:none}`).

### 13. Textos de ajuda falam de teclado (WASD, Enter, Esc) para quem joga no toque. Gravidade: **média**
- **Dispositivo:** celular.
- **Evidência:**
  - Mensagem de boas-vindas: "Ande com WASD ou as setas. Para falar, aperte Enter…".
  - Placeholder do chat: "Digite e aperte Enter… (Esc cancela)" (`iph_pt_chat_teclado.png`).
  - O placeholder inicial está em `client/index.html` (`#chatInput`).
- **Correção:** quando `IS_MOBILE`, trocar por "Use o analógico para andar; toque em Chat para falar". Fazer o mesmo no servidor (texto de boas-vindas em `shared/engine.js`), mandando um aviso de toque no login.

### 14. No iPhone não existe "toque longo" para Olhar, Usar ou abrir o menu de um jogador. Gravidade: **média**
- **Dispositivo:** iOS. O Safari não dispara `contextmenu` no toque longo.
- **Evidência:** `client.js:1838` usa `mousedown`; `client.js:1844` usa `contextmenu`. Não há tratamento de `pointerdown` com tempo.
- **Correção:** em `view`, guardar o `pointerdown` de toque. Se passar de 450 ms sem mover, chamar a mesma lógica do `contextmenu` (`entMenu`/`ctxMenu`). Depois, cancelar o `mousedown` que o navegador simula.

### 15. A barra de atalhos usa rótulos de teclado e alças de arrastar minúsculas no celular. Gravidade: **baixa**
- **Dispositivo:** celular.
- **Evidência:** "F1…F12" e "⋮⋮" 28×16 (`client.js:1420`). Configurar um atalho exige acertar a alça.
- **Correção:**
  - No celular, toque longo no espaço abre `pickHotkey(i)`.
  - Esconder `.hkMove`.
  - Aumentar os espaços para 52 px.

### 16. O teclado virtual do Android cobre os botões, e o chat não sobe junto. Gravidade: **baixa**
- **Dispositivo:** Android, simulado reduzindo a altura para 55 %.
- **Evidência:** `iph_pt_chat_teclado.png`.
  - O campo continua visível porque o layout se reorganiza.
  - Mas os botões de ação (`#mAct`) ficam sobre o mapa e o NPC.
  - Não existe nenhum uso de `visualViewport` no cliente (grep = 0).
- **Correção:**
  - Com o chat aberto, esconder `#mAct` e `#dpad` (`body.chatting.mobile #mAct,#dpad{display:none}`).
  - No iOS, ouvir `visualViewport.resize` para reposicionar o `#console`.

### 17. Analógico e toque para andar funcionam. Gravidade: **baixa (positivo)**
- **Evidência:**
  - `S.touchDir` muda certo e o personagem anda.
  - O toque no mapa usa `walkTo` (andou de 29 para 35 em 2,4 s).
  - Botões com `touch-action: manipulation`.
  - Nos testes em campos_aurora o passo às vezes foi bloqueado por monstros vizinhos, com a mensagem "Não há espaço.". Isso é esperado.
- **Sugestão:** dar uma vibração curta (`navigator.vibrate(10)`) ao atacar ou bater na parede, e trocar o texto do status por um ícone.

### 18. O minimapa e as miniaturas do atlas aparecem pretos em mapa ainda não explorado, até na cidade inicial. Gravidade: **baixa**
- **Dispositivo:** todos.
- **Evidência:** `d1600_jogo_hd.png` e `iph_hd_pt_win_bp.png`. Só aparece o quadradinho do jogador. Isso vem de `S.st.explored` em `client.js:87` e `:1688`.
- **Correção:** marcar cidades (`def.kind==='town'`) como exploradas por padrão, ou desenhar o contorno do mapa já revelado até ali.

---

## C. Janelas (desktop e geral)

### 19. Esc não fecha janelas, só modais. Gravidade: **média**
- **Dispositivo:** desktop.
- **Evidência:** depois de Esc, mochila, missões, mercado, guilda, amigos, correio, forja, atlas e conquistas continuam abertos (`afterEsc` nos resultados).
  - `client.js:1853` só trata modal, viagem e alvo.
- **Correção:** no `keydown`, se não houver modal e existir `S.topWin`, fazer `S.wins[S.topWin]=0; renderSide()`. Se não houver janela aberta, manter o comportamento atual (parar de atacar).

### 20. Os campos de Guilda e Amigos e as abas do Atlas passam da borda do painel de 186 px. Gravidade: **média**
- **Dispositivo:** desktop 1600 e 1280, em pt e en.
- **Evidência:**
  - `d1600_hd_pt_win_guild.png`: o campo "Sigla" e o botão "Fundar" ficam em x=1571–1684 com a tela em 1600.
  - "Adicionar" dos Amigos em 1571–1633.
  - A aba "Abismo" do Atlas é cortada (`d1600_hd_pt_win_world.png`).
- **Causa:** `input` com `flex:1` sem `min-width:0` (`client.js:1593` e `:1649`).
- **Correção:** `#sideWins input{min-width:0}` e `#sideWins .tabs{flex-wrap:wrap}` em `style.css:185-192`.

### 21. Janela nova abre no fim do painel lateral, abaixo da dobra, e não rola até ela. Gravidade: **média**
- **Dispositivo:** desktop 1280×800 e 1600×1000.
- **Evidência:**
  - Todas as janelas abrem com y=578 (1600) ou 520 (1280).
  - Atlas e Conquistas com 618 px de altura vão até y=1196.
  - Botões "Viajar até o objetivo" e "Ir ao NPC" ficam fora da tela (y 1090–1205).
- **Correção:** depois de `renderSide()`, chamar `$('right').scrollTo({top: w.offsetTop})` na janela recém-aberta. Outra opção é abrir flutuante por padrão (`floatingPanel`) junto ao painel, com `max-height: calc(100vh - 80px)`.

### 22. Muitos textos com 9–10 px (fonte base 11 px, botões 9–10 px). Gravidade: **média**
- **Dispositivo:** desktop.
- **Evidência:**
  - HUD no 1600: 79 textos abaixo de 11 px (49 com 9 px, 30 com 10 px).
  - Atlas: 275.
  - `style.css:2` (body 11 px), `:4` (button 10 px), `:41`, `:45` (9 px), `:58` e `:84` (10 px).
- **Correção:**
  - Subir a base para 12–13 px e os botões para 11–12 px.
  - Criar uma opção "Tamanho do texto" (P/M/G) em `showScreen` que mexe em `--ui-scale` e `font-size` no `html`.

### 23. A loja no celular funciona, mas com alvos pequenos e lista curta. Gravidade: **baixa**
- **Dispositivo:** iPhone.
- **Evidência:** `iph_pt_loja.png`. Modal com 374×430, lista que rola e boa legibilidade. Porém:
  - "Comprar", "Vender" e "Só minha vocação" com 19 px;
  - quantidade com 20 px;
  - a caixa do NPC continua aberta atrás.
- **Correção:**
  - Fechar ou recolher o `#npcBox` enquanto `S.shop` estiver aberto.
  - Pôr botões −/+ ao lado da quantidade.
  - Aplicar a regra do achado 10.

### 24. Faltam fechar ao tocar fora e arrastar para fechar. Gravidade: **baixa**
- **Dispositivo:** celular.
- **Evidência:** `#modalBg` não fecha ao tocar no fundo. As janelas só fecham pelo "×" de cerca de 20 px.
- **Correção:**
  - `$('modalBg').onclick=(e)=>{if(e.target.id==='modalBg')closeModal()}`. Exceto em confirmações importantes.
  - "×" com 40 px no celular.

---

## D. Acessibilidade

### 25. Texto secundário `.dim` com contraste 3,29:1, abaixo do mínimo de 4,5:1 da WCAG AA. Gravidade: **média**
- **Dispositivo:** todos.
- **Evidência:** `#8a8a8a` sobre `#3a3a3a`, usado no app inteiro: descrições, "Nenhuma oferta", opções. Fica em `style.css:82` e `.q .no` em `:58`.
- **Correção:** `.dim{color:#adadad}` (cerca de 4,9:1).

### 26. Conquistas não obtidas com contraste 2,28:1. Gravidade: **média**
- **Dispositivo:** todos.
- **Evidência:** `#7a6e5a` sobre `#3a3a3a` em `client.js:1667`.
- **Correção:** usar `#a89a80` e distinguir por ícone (☆/★) e `opacity`, não só pela cor escura.

### 27. Abas não lidas em vermelho `#ff5050` com 10 px (4,45:1), e o botão "Habilidades (N)" brilhando com 3,3:1. Gravidade: **baixa**
- **Dispositivo:** todos.
- **Correção:**
  - Aba não lida: `#ff7a7a` mais um ponto "•".
  - Botão `.glow`: texto escuro (`#1a1206`) sobre o dourado.

### 28. Mochila, equipamento e barra de atalhos não se usam pelo teclado, e quase não há ARIA. Gravidade: **média**
- **Dispositivo:** desktop.
- **Evidência:**
  - Os espaços (`div.slot`) não recebem foco (só 1 `tabindex` no código).
  - Só 3 `aria-`/`role=` em `client.js`.
  - O canvas não tem descrição.
  - Status e mensagens centrais não usam `aria-live`.
  - No login o Tab funciona, mas o foco é só o `outline:auto 1px`, pouco visível no tema escuro.
- **Correção:**
  - `tabindex=0` e `role=button` com `aria-label=itemDesc()` nos slots; Enter usa o item.
  - `#statusMsg`/`#centerMsg` com `role="status" aria-live="polite"`.
  - `:focus-visible{outline:2px solid #ffd587;outline-offset:1px}` global (hoje só no celular HD, `style.css:180`).
  - `aria-label` no `#view`.

### 29. Falta `prefers-reduced-motion` e opção de reduzir efeitos. Gravidade: **baixa**
- **Evidência:** nenhuma ocorrência no CSS ou JS. Neve, brilho da água e tremores ficam sempre ligados.
- **Correção:** com `matchMedia('(prefers-reduced-motion: reduce)')`, desligar `waterGlint`, as partículas e o `transition` da gaveta. Isso também ajuda no desempenho (achado 1).

### 30. `user-select:none` no body impede copiar texto do chat. Gravidade: **baixa**
- **Evidência:** `style.css:2`.
- **Correção:** `#chatlog, .win .body .q{user-select:text}`.

---

## E. Inglês (i18n)

### 31. A tradução para o inglês está quase completa; sobram atributos `title`. Gravidade: **baixa**
- **Dispositivo:** desktop 1280, `rv_lang=en`.
- **Evidência:** tela, login, opções, controles, guia, mapa e chat estão em inglês. Sobraram em português:
  - `title` dos atalhos: "Arraste para mover. Clique para configurar." (`client.js:1420`);
  - dica de item: "Ember Wand\nDano 8–18 · Alcance 5 casas · Para Arcanista";
  - "Compatíveis com Arcanista";
  - placeholder "seu@email.com".
- **Correção:**
  - Fazer o observador de `client/i18n.js` traduzir também `title`, `placeholder` e `aria-label` (`attributeFilter`).
  - Montar `itemDesc()` com `RV.tr` em cada parte.
  - Adicionar as chaves que faltam em `client/lang-en.js`.

---

## F. Console

### 32. Nenhum erro de JavaScript (`pageerror`) em nenhum dispositivo ou modo. Só os avisos do achado 3. Gravidade: **baixa (positivo)**

### 33. Dois logins na mesma conta ao mesmo tempo: a segunda sessão fica presa na tela de personagens. Gravidade: **baixa**
- **Evidência:** ao rodar dois testes com "Teste Casual" juntos, o segundo levou 14,8 s e não entrou (`andL` na primeira rodada), sem mensagem clara na tela.
- **Correção:** quando o servidor derrubar a sessão anterior, mostrar "Este personagem entrou em outro aparelho" nas duas pontas (`S.onChars` / `loginErr`).

---

## Top 8 melhorias

1. **Desempenho do HD no celular** (achado 1): gravar o `macro` no `groundCache`, rodar o `waterGlint` a 15 Hz e criar qualidade adaptativa no `loop()`. Hoje fica em 10–23 FPS contra 45–58 no clássico com CPU 4×.
2. **Vista em retrato** (achado 6): criar `VIEWS.retrato` (11×17) em `applyScreen()` e centralizar o canvas. Hoje o jogo usa um terço da tela do iPhone.
3. **Janelas no celular como folha inferior** (achado 7): abrir na tela e fechar a gaveta. Hoje abrem fora da tela (y=673; deitado ficam invisíveis).
4. **Tamanho de toque e fonte dos campos** (achados 8, 9 e 10): botões com pelo menos 40–44 px em `body.mobile` em todos os modos, e campos com 16 px para o iPhone não dar zoom.
5. **Compressão e cache da página** (achado 2): gzip/brotli, ETag/304 e PNGs como arquivos com cache longo. Hoje são 2,2 MB baixados a cada visita.
6. **Organizar o HUD do celular** (achados 11, 12 e 13): uma coluna única para tracker, jogador próximo e NPC; chat recolhido quando deitado; textos de ajuda para toque.
7. **Janelas no desktop** (achados 19, 20 e 21): Esc fecha a janela do topo, `min-width:0` nos campos do painel e rolar até a janela recém-aberta.
8. **Contraste, fonte e teclado** (achados 22, 25, 26 e 28): `.dim` com `#adadad`, fonte base de 12–13 px com opção de tamanho, foco visível global, slots com foco e `aria-live` no status.
