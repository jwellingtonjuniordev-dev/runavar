# Continuação do Runavar após a 1.63 (auditoria completa)

## Antes de começar

- Atualize as referências remotas.
- Confira o último PR integrado à `main` e os PRs abertos. O #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre: outras sessões podem estar trabalhando em paralelo.

O dono não é programador. Responda em português simples. A cada versão, entregue:
- o PR (branch `runavar-vX.Y`; o merge é do dono);
- uma comparação visual, quando houver mudança visual;
- um prompt de continuação como este.

## O que a 1.63 fez

**Auditoria**
- Três auditores trabalharam em paralelo (orquestrador e subagentes), cada um com seu servidor local e as três contas de teste.
- Relatórios completos, com evidência e arquivo:linha, em `docs/auditoria-1.63/`:
  - `jogabilidade.md`: 35 achados;
  - `codigo-seguranca.md`: 30 achados;
  - `interface-celular.md`: 33 achados.
- Os prints ficaram só no ambiente da auditoria, em `/tmp/auditoria/img`.

**Contas de teste**
- Ferramenta: `node tools/contas-teste.js http://localhost:PORTA`, sempre num servidor local com `{"testCommands":true}`; ela recusa qualquer endereço que não seja localhost.
- Cria:
  - **Teste Iniciante:** nível 1, Guardião;
  - **Teste Casual:** nível 35, Batedor, ouro e poções;
  - **Teste Pro:** nível 200, Arcanista, faixa t4, fragmentos e 500 mil de ouro.
- Os pontos de atributo são distribuídos automaticamente.
- As senhas saem em `contas-teste.json`, que está no `.gitignore`.

## Corrigido na 1.63 (com testes em `tests/seguranca.test.js`)

**Servidor** (`server/server.js`, `server/store.js`)
- Limite de cadastro também no WebSocket.
- `ipOf` lê `cf-connecting-ip` ou o último salto do X-Forwarded-For.
- `.catch` no push e `unhandledRejection` registrado.
- Fragmentos de mensagem limitados a 64 KB no total.
- Mercado e Correio gravam o personagem e o meta logo após cada operação.
- `written` guarda só um hash (sha1).
- `/jogar` vai com gzip, ETag e resposta 304.

**Motor** (`shared/engine.js`, `shared/sistemas.js`)
- Chat:
  - lista fixa de canais;
  - anti-flood de 6 falas a cada 5 s;
  - Comércio exige nível 2;
  - `npcSay` tira as chaves `{}` também no chat.
- `lootLocked()` filtra a lista e o ouro de corpos reservados.
- `playerDeath` limpa `p.open`.
- `atWar` respeita `ends`.
- Caça automática:
  - o fragmento de chefe (`md.boss`) cai também com ela;
  - ao ligá-la, o jogo mostra um aviso explicando o que conta.
- Missões extras não entram mais em `missionActive`.
- `EVENT_MAPS`: corrigido o id de `deserto_ammar` e retirados os mapas de iniciante.
- Regra mantida de propósito (testes antigos a protegem): missões extras e itens de missão comuns não contam com a caça automática.

**Cliente** (`client/client.js`, `client/style.css`)
- A "Caça recomendada" só mostra mapas que o nível já libera (`MAP_LEVEL`).
- O tutorial guarda o passo por personagem e o passo 2 reconhece `q.main > 0`.
- A janela de evolução aparece no máximo uma vez por dia.
- Celular:
  - vista `retrato` 11×15;
  - qualidade automática em `watchFps()`: primeiro `S.lowFx`, que tira `SP.macro` e `SP.waterGlint`; depois `S.qCap`, que baixa `SP.Q`.
- Esc fecha a última janela aberta.
- CSS da auditoria: botões de 40 px e campos de 16 px no celular, `min-width:0` nos campos, `.dim` com mais contraste e `:focus-visible`.

## Pendências (ordem sugerida)

### Precisam de decisão do dono

São balanceamento, então explique as opções e pergunte antes de mexer.

1. **Abismo:** rende de 3 a 19 vezes mais XP que os mapas do mesmo nível. O portal do andar 1 abre no nível 5, com criaturas de nível ~15. O bônus de mapa vem da posição na lista, e por isso a Cripta de nível 3 ganha +75%. Ver `jogabilidade.md`, achados 4 e 11.
2. **Ritmo:** o nível 80 sai em ~2–3 h e o 200 em ~10 h. A XP inicial é 12× (`farmXp` 3 × `LOW_LEVEL_XP` 4). A caça automática é liberada no 3º minuto do tutorial.
3. **Fim de jogo:** os Fragmentos Abissais (aprimoramento +20) só caem a partir do andar 41, que exige nível ~505. No nível 200, o Abismo permitido não oferece risco. O chefe final morre sozinho para um Guardião nível 80.
4. **Morte e PvP:** há 10% de chance de perder a mochila inteira. O corpo dura 3 min e o aviso não diz onde está nem quanto tempo resta. A cidade é PvP normal, e um nível 200 mata um nível 10 em 4 s.
5. **Ouro sobrando:** 370 mil/h no nível 200, e quase nada em que gastar.
6. **Missões extras e caça automática:** manter a regra atual, ou contar os abates nas zonas de caça como já acontece com as tarefas?

### Técnicas (podem ser feitas direto)

1. Minério de Ferro duplicado: o item que cai de monstros e o da mineração são itens diferentes. Unificar, ou aceitar os dois na evolução e na missão do Borin.
2. Barra de atalhos do iniciante: começa com magias bloqueadas. Mostrar a magia trancada com "nv X" e avisar quando ela for liberada, sem trocar a barra salva dos veteranos.
3. Celular:
   - janelas abrindo no fim da gaveta lateral: transformar em folha inferior;
   - HUD empilhado no topo;
   - textos de ajuda falando de WASD e Enter para quem joga no toque.
4. Segurança ainda pendente:
   - bloqueio de senha por conta;
   - mensagens de login que revelam se a conta existe;
   - `scryptSync` bloqueando o tick no login (usar a versão assíncrona);
   - cabeçalhos CSP, X-Frame-Options e HSTS;
   - Web Push aceita qualquer endpoint https;
   - gravações sem fsync;
   - meta inteiro regravado a cada 20 s, crescendo sem limite.
5. Duas sessões na mesma conta: a segunda fica presa, sem aviso.
6. Os PNGs embutidos em base64 (1,29 MB) poderiam virar arquivos com cache longo.

## Como validar

- `node build.js`, depois `npm test` (112 testes) e `tools/e2e.py` (porta 7171).
- O servidor guarda o `dist` na memória: reinicie-o a cada build. Pare só os processos que você mesmo iniciou.
- Comparação visual: `tools/comparar_graficos.py` (veja o prompt da 1.62).

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
