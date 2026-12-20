# RUNAVAR — Auditoria de código, segurança e servidor (branch runavar-v1.63)

Escopo: server/*.js, shared/engine.js, shared/sistemas.js, shared/social.js, client/client.js (o que envia ao servidor).
Base: `npm test` → **107/107 passando**. Servidor local próprio em :7302 (dados em /tmp/audB_data), já encerrado.
Observação de método: as provas práticas foram interrompidas cedo. Só o achado 1 foi reproduzido. Os demais vêm da leitura do código e devem ser confirmados com testes automatizados, em `tests/`, antes de qualquer correção.

---

## Confirmado (reproduzido no servidor local)

### 1. Limite de cadastro (registerPerHour) ignorado pelo WebSocket — ALTA
- Evidência: `server/server.js:316` (login antigo com `create`) e `:307` (`newAcc`) chamam `createChar`/`createAccount` sem `limited('reg:'+ip)`. Só `/api/register` (`:225`) aplica 5/h. O único freio é `loginsPerMinute` (30/min/IP) mais `loginTries` (8 por conexão).
- Prova: no mesmo IP, 7 personagens novos foram criados pelo WS. Depois disso, `/api/register` ainda aceitou mais 5 (201×5, depois 429). A pasta `contas/` cresceu para 36 arquivos em segundos.
- Impacto: criação em massa de contas e personagens (bots, spam no chat e no correio, ocupação de disco ou Upstash, nomes "reservados").
- Correção: aplicar o mesmo `limited('reg:'+ip, registerPerHour, 3600e3)` em `createAccount` e `createChar`, de preferência dentro dessas funções, para que todos os caminhos passem pelo limite. Considerar também um limite global por hora.

---

## Suspeita (só leitura de código)

### Segurança / rede
2. **IP do cliente falsificável com trustProxy — ALTA.** `server.js:109` dá preferência a `cf-connecting-ip` e, na falta dele, ao **primeiro** item de `X-Forwarded-For`. Em Render, Koyeb, docker-compose e Caddy (`render.yaml:14`, `deploy/docker/docker-compose.yml:10`), o cliente controla esses cabeçalhos. Com isso, todos os limites por IP (login, cadastro, recuperação, admin, conexões WS) deixam de valer. Correção: config `proxyHeader` explícita (só `cf-connecting-ip` quando atrás do Cloudflare) ou o **último** IP do XFF menos N proxies confiáveis. Nunca aceitar os dois cabeçalhos ao mesmo tempo.
3. **Possível derrubada do processo por promessa rejeitada sem `.catch` — ALTA.** `server.js:283`: `push.subscribe(...).then(...)` não tem `.catch`. Em `push.js:81-82`, `subscribe` converte com `String()` campos vindos do cliente sem checar o tipo. Uma exceção ali vira rejeição não tratada, e o Node 22 encerra o processo. Correção: `.catch(() => this.send({t:'push', ok:false}))`, validar `typeof === 'string'` em `p256dh`/`auth`/`endpoint` e registrar um `process.on('unhandledRejection', log)` como rede de segurança.
4. **Campo `ch` do chat sem validação — ALTA.** `engine.js:663` grava `ch || 'local'` cru em `p.chatLog`. `sistemas.js:200` copia `chatLog` para `meta.reports`, que é persistido. Como `text` é cortado em 200 e `ch` não, um valor grande fica em memória e no disco e deixa lento o `writeMeta('mundo')` a cada 20 s. Correção: `ch = ['local','world','trade','guild','party','pm'].includes(m.ch) ? m.ch : 'local'` em `handle('say')`.
5. **Mensagens WS de até ~4 MB — MÉDIA.** `server.js:261,268`: cada frame pode ter 64 KB, mas até 64 fragmentos se acumulam (`this.frag`) sem somar o tamanho. O jogo não precisa de mais que ~8 KB. Correção: somar o tamanho dos fragmentos e fechar a conexão acima de 16 KB. Antes do login, aceitar no máximo 2 KB.
6. **Sem anti-flood no chat — MÉDIA.** O limite é de 60 mensagens/s por conexão (`server.js:275`). Os canais `world`/`trade` fazem broadcast para todos (`engine.js:665`), e `trade` não pede nível. Correção: no máximo 1 mensagem/s em world/trade por jogador, nível mínimo também em trade e mute automático em caso de repetição.
7. **Força bruta de senha sem bloqueio por conta — MÉDIA.** Há só limite por IP (que o item 2 anula). Correção: contador por conta (ex.: 10 falhas/15 min → espera exponencial) e mensagem de erro igual para "conta não existe" e "senha incorreta" (hoje é possível descobrir quais contas existem: `server.js:56-57`, `/api/check-name`).
8. **scrypt síncrono no laço de eventos — MÉDIA.** `server.js:31` usa `scryptSync` em cada login e cadastro. Ele bloqueia o tick (100 ms) enquanto calcula. Correção: `crypto.scrypt` assíncrono, com limite de logins simultâneos.
9. **Cabeçalhos HTTP ausentes — MÉDIA.** `send()` (`server.js:136`) não define CSP, `X-Frame-Options`/`frame-ancestors` nem HSTS. O `/admin` pode ser embutido em iframe (clickjacking). Correção: `content-security-policy: default-src 'self'; frame-ancestors 'none'` (ajustar para os inline do jogo) e `strict-transport-security` quando estiver atrás de HTTPS.
10. **SSRF limitado pelo Web Push — BAIXA/MÉDIA.** `push.js:81` aceita qualquer endpoint `https://`, e o servidor faz POST para ele. Correção: lista de hosts permitidos (fcm.googleapis.com, updates.push.services.mozilla.com, *.notify.windows.com, web.push.apple.com).
11. **Conexões não autenticadas sem prazo — BAIXA.** Um socket que só responde aos pings fica aberto indefinidamente. Correção: fechar a conexão se não houver login em 30 s e limitar o total de conexões por IP.
12. **Token de admin sem tamanho mínimo — BAIXA.** `admin.js:283`. Correção: recusar token com menos de 32 caracteres. CSRF está ok (cabeçalho próprio) e o painel escapa HTML corretamente (`admin.html:102`).
13. **E-mail administrativo fixo no código — BAIXA.** `support.js:5`. Correção: mover para variável de ambiente.
14. **Ficha de recuperação de senha na query string — BAIXA.** `conta.js:200` usa `?t=`, que pode ir para logs de proxy. Correção: usar `#t=` como já é feito na confirmação de e-mail, e `referrer-policy: no-referrer` em `/recuperar`.

### Trapaças / economia
15. **Duplicação de itens no Mercado e no Correio após queda do servidor — ALTA.** O Mercado e o Correio vivem em `world.meta`, salvo a cada 20 s (`server.js:359-361`). Já o personagem é salvo em outro momento: autosave de 60 s, ou fila de 2 s via `onSave`. `marketSell` (`sistemas.js:209-216`) nem chama `onSave`. Se o processo cair entre uma gravação e a outra, o item pode existir nos dois lugares (duplicado) ou em nenhum (perdido). O desligamento normal (SIGTERM) salva tudo; o risco está em quedas, OOM e SIGKILL. Correção: gravar a transação junto, isto é, `store.save(serialize(p))` e `saveMeta()` imediatos em toda operação de mercado ou correio. Melhor ainda: um diário (journal) de transações com id único aplicado de forma idempotente na subida.
16. **Trava de saque contornável — MÉDIA.** `useTile` (`engine.js:913`) só confere o dono do corpo do **topo** da pilha. Depois, `openView`/`takeFromOpen` (`:898,932`) listam e entregam itens de **todos** os corpos da casa, e o ouro de todos é recolhido (`:914`). Basta largar um item sem dono por cima de um corpo travado (PvP). Correção: checar `owner/ownerUntil` em cada corpo dentro de `takeFromOpen` e na coleta de ouro.
17. **Depósito acessível à distância depois de morrer — BAIXA.** `playerDeath` usa `place()` e não limpa `p.open` (`engine.js:551`). `storeDepot`/`takeFromOpen` não conferem a distância (`:934,937`). Correção: `p.open = null` na morte e checar `cheb(p, open) <= 1` em todo acesso ao depósito. O `if (...) {}` vazio em `:920` é código morto.
18. **Guerras de guilda nunca terminam — MÉDIA.** `w.ends` é gravado (`sistemas.js:258`), mas `atWar` (`:260`) não o confere. Assim, membros matam sem receber marca para sempre. Correção: `w.on && w.ends > Date.now()` e limpeza das guerras vencidas no `sysTick`.
19. **Rota de missão confirmada pelo cliente — BAIXA.** `setTravel` com `arrived` (`engine.js:252-254`) grava `quests.routeMap` a partir de um destino escolhido pelo próprio cliente. Correção: só aceitar `travelGoal` vindo de uma rota calculada no servidor.
20. **Correio e convites de amizade como forma de assédio — BAIXA.** Qualquer jogador enche a caixa (50) ou a lista de convites (100) de outro por 10 moedas por carta (`social.js`). Correção: limite por remetente/destinatário e opção de bloquear.
21. **Nomes de NPC/monstro como nome de jogador — BAIXA.** O cliente trata como mensagem de sistema uma fala `local` cujo autor tenha o nome de uma entidade monstro (`client.js:980`). Correção: proibir nomes de NPC/monstro no `NAME_RE` e marcar o tipo no próprio servidor.

### Perda de dados / persistência
22. **Gravação sem fsync — BAIXA/MÉDIA.** `store.js:17,25,29` fazem tmp+rename sem `fsync`. Correção: `fs.openSync` + `writeSync` + `fsyncSync` antes do rename e `fsync` da pasta.
23. **Meta inteiro regravado a cada 20 s e crescendo sem limite — MÉDIA.** Mercado (30 ofertas × N personagens), correio, métricas e denúncias vão todos para um único JSON (`server.js:359`). Correção: separar em chaves (mercado, correio, guildas) e limitar o mercado por conta.
24. **Corrida na carga do meta — BAIXA.** `server.js:360` carrega o meta de forma assíncrona depois que o servidor já aceita conexões. Uma oferta feita antes da carga pode ser sobrescrita. Correção: aguardar `loadMeta` antes do `listen`.
25. **Backups sem criptografia contêm hashes e e-mails — BAIXA.** `admin.js:296`. Correção: criptografar (AES-GCM com chave em variável de ambiente) antes do envio externo.

### Memória / desempenho
26. **Vazamento em `withQueue.written` — MÉDIA.** `store.js:70,77,87`: guarda o JSON completo de cada personagem salvo desde a subida e nunca apaga. Correção: guardar só um hash (sha1) ou apagar a entrada ao deslogar.
27. **`/api/ranking` e `list()` com leitura síncrona de todos os arquivos — MÉDIA.** `store.js:26`, cache de 30 s. Correção: manter um índice de ranking incremental (como já é feito no Upstash) e usar `fs.promises`.
28. **`mkList` envia até 400 ofertas a cada pedido, sem limite próprio — MÉDIA.** `sistemas.js:111`. Correção: paginação e no máximo 1 pedido/s.
29. **`event()` e `flush()` custam O(eventos × jogadores) — BAIXA/MÉDIA.** `engine.js:163,1357`, com `JSON.stringify` por entidade a cada tick. Correção: indexar jogadores por mapa (já existe `_byMap`) e usar uma grade espacial.
30. **Andares do Abismo nunca são liberados da memória — BAIXA.** `engine.js:80-84,104`. Correção: descarregar mapas sem jogadores há mais de X minutos.

### Pontos verificados que estão OK
- Não há path traversal no store: `encodeURIComponent` + `NAME_RE`; o download do admin usa regex.
- A troca entre jogadores revalida referência, quantidade, raridade, ouro e espaço (`engine.js:1269-1289`).
- Movimento: `nextMove` acumulativo, folga de no máximo 1 passo. Alcance e linha de visão de ataque e magia são checados no servidor.
- Itens são usados por índice validado no servidor. Compra e venda em NPC exigem estar conversando a ≤ 4 casas.
- O painel admin escapa HTML. O cliente usa `esc()` no chat, no correio e no mercado.

---

## Top 8 correções
1. **Limite de cadastro em todos os caminhos** (`createAccount`/`createChar`), não só em `/api/register` (achado 1, confirmado).
2. **Corrigir `ipOf`**: um único cabeçalho confiável por implantação, e o último salto do XFF (achado 2).
3. **`.catch` em `push.subscribe` + validação de tipos + `process.on('unhandledRejection')`** (achado 3).
4. **Salvar personagem e meta juntos nas operações de Mercado e Correio** (journal ou gravação imediata) (achado 15).
5. **Lista fixa de valores para `ch` e limite de tamanho total da mensagem WS (16 KB)** (achados 4 e 5).
6. **Anti-flood no chat e bloqueio de senha por conta com erro genérico** (achados 6 e 7).
7. **Checar a trava de saque por corpo e limpar `p.open` na morte** (achados 16 e 17).
8. **`atWar` respeitar `ends`, e `scrypt` assíncrono + fim do vazamento em `written`** (achados 18, 8 e 26).
