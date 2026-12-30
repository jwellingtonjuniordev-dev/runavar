# Servidor: configuração, administração e API

## Rodar

```bash
node server/server.js                       # porta 7171, dados em data/players
PORT=8080 node server/server.js             # outra porta
RUNAVAR_DATA=/srv/runavar node server/server.js
RUNAVAR_CONFIG=/etc/runavar/config.json node server/server.js
DEV=1 node server/server.js                 # reconstrói o cliente a cada acesso (desenvolvimento)
```

| Variável de ambiente | Padrão | Uso |
|---|---|---|
| `PORT` | `7171` | Porta HTTP e WebSocket |
| `HOST` | `0.0.0.0` | Interface de rede; `127.0.0.1` quando há proxy na frente |
| `RUNAVAR_DATA` | `data/players` | Pasta dos personagens |
| `RUNAVAR_CONFIG` | `server/config.json` | Arquivo de configuração |
| `TRUST_PROXY` | — | `1` para confiar no `X-Forwarded-For` (atrás de Caddy, nginx, Koyeb, Render) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | — | Quando definidas, os personagens ficam no Upstash em vez da pasta (para hospedagens sem disco permanente) |
| `RUNAVAR_PREFIX` | `rv` | Prefixo das chaves no Upstash (permite vários servidores no mesmo banco) |
| `DEV` | — | `1` para recarregar o cliente e o site a cada acesso |

O servidor também pode ser usado como módulo (é assim que o aplicativo desktop hospeda):

```js
const { start } = require('./server/server.js');
const srv = start({ port: 7171, dataDir: '/caminho', configFile: '/caminho/config.json', quiet: true });
const { port, lan } = await srv.ready;   // lan = IPs da rede local
await srv.close();                        // salva todos e encerra
```

## Configuração (`config.json`)

| Chave | Padrão | O que faz |
|---|---|---|
| `port` | 7171 | Porta (a variável `PORT` tem prioridade) |
| `maxPlayers` | 200 | Jogadores conectados ao mesmo tempo |
| `testCommands` | false | Comandos de teste (`/ir`, `/nivel`, `/ouro`, `/item`, `/curar`, `/limpar`, `/fragmentos`). **Nunca ligue em servidor público.** |
| `registrations` | true | Permite criar personagens (site e jogo) |
| `registerPerHour` | 5 | Cadastros por IP por hora |
| `loginsPerMinute` | 30 | Tentativas de login por IP por minuto |
| `connectionsPerMinute` | 20 | Conexões WebSocket novas por IP por minuto |
| `trustProxy` | false | Usar o IP do `X-Forwarded-For` (ligue atrás de proxy) |
| `expRate`, `lootRate` | 1 | Multiplicadores de experiência e de chance de saque |
| `pvpMinLevel` | 8 | Nível em que o PvP é liberado |
| `whiteSkullMs`, `redSkullMs` | 180000, 1800000 | Duração das Marcas Branca e Rubra (ms) |
| `fragsForRed` | 3 | Mortes injustas em 24 h para a Marca Rubra |
| `pzLockMs` | 60000 | Bloqueio de zona de proteção e de saída após PvP (ms) |
| `farmRespawnMs`, `bossRespawnMs` | 6000, 180000 | Renascimento de monstros comuns (média) e chefes (ms). `respawnMs` (60000) é só o teto dos comuns. Um `bossRespawnMs` de exatamente 300000 é o padrão antigo e vale como 180000 |
| `pvpSpellMs` | 1000 | Intervalo entre magias de ataque que atingem outro jogador (ms) |
| `respawnClear`, `respawnRetryMs` | 3, 2000 | Não renasce com um jogador a menos de tantas casas do ponto; espera para tentar de novo (ms) |
| `autosaveSec` | 60 | Intervalo do salvamento automático; só grava quem mudou |
| `downloadsUrl` | Releases do GitHub | Link dos botões de download do site |
| `repoUrl` | Repositório | Link "Código-fonte" no rodapé do site |

Mudanças na configuração valem após reiniciar o servidor.

## Endereços HTTP

| Método e caminho | Resposta |
|---|---|
| `GET /` | Site: cadastro, história, mapas, ranking, downloads |
| `GET /jogar` | Cliente do jogo (modo online) |
| `GET /core.js` | Dados, gerador de mapas e sprites (usado pelo site para desenhar) |
| `GET /status` | `{ ok, version, online, players[], maps, uptime, registrations, downloadsUrl }` |
| `GET /health` | `{ ok, tickMs }` para monitoramento |
| `GET /api/ranking?by=level\|pvp` | `{ by, total, top[25] }` com nome, vocação, nível, abates PvP, mortes, visual |
| `GET /api/check-name?name=` | `{ valid, free }` |
| `POST /api/register` | Corpo JSON `{ name, pass, voc, outfit: { head, body, legs, feet } }`. Respostas: `201 { ok, name, voc }`, `400 { error }`, `403` (cadastros fechados), `429` (limite por IP) |
| `GET /ws` (upgrade) | WebSocket do jogo (veja [PROTOCOLO.md](PROTOCOLO.md)) |

## Contas e dados

- Cada personagem é um arquivo `data/players/<nome>.json` ou, com Upstash, a chave `rv:p:<nome>` (mais um resumo em `rv:rank` para o ranking). Nome e senha são a conta (um personagem por nome).
- Backup e migração entre disco e Upstash: `node tools/backup.js exportar|importar` (veja [HOSPEDAGEM.md](HOSPEDAGEM.md)).
- Senhas são guardadas com **scrypt** e sal aleatório; a comparação é em tempo constante.
- As gravações passam por uma fila que junta mudanças do mesmo personagem e tenta de novo se o banco falhar. No disco a gravação é atômica (arquivo temporário + renomear). Salva a cada 60 s, ao sair, ao morrer e ao desligar o servidor (Ctrl+C, `systemctl stop` ou o SIGTERM das plataformas).
- Para apagar um personagem: remova o arquivo com o personagem offline.
- Senha esquecida: `node tools/senha.js "Nome" novaSenha` (no VPS: `sudo -u runavar RUNAVAR_DATA=/opt/runavar/data node /opt/runavar/app/tools/senha.js "Nome" novaSenha`).

## Painel admin e backups

- Abra `/admin` no endereço HTTPS do jogo. Configure `RUNAVAR_ADMIN_TOKEN` como segredo da hospedagem. O instalador de VPS também grava um token em `/etc/runavar/env`.
- Para o suporte, configure `RUNAVAR_EMAIL_PROVIDER`, `RUNAVAR_EMAIL_KEY` e `RUNAVAR_EMAIL_FROM` conforme a seção de recuperação. Com o envio de e-mail ativo, o painel exige o token e um código enviado a **jwellingtonjuniordev@gmail.com**. O código vale 10 minutos e a sessão vale 30 minutos. Servidores sem envio de e-mail oferecem apenas as ferramentas de moderação do painel anterior.
- Defina `RUNAVAR_PUBLIC_URL` com o endereço HTTPS público do jogo, por exemplo `https://runavar.example.com`. Na pesquisa de contas ou na ficha do personagem, **Enviar link de recuperação** envia um link de uso único apenas ao e-mail confirmado pelo jogador. Ao concluir a troca, o jogo encerra as sessões daquela conta neste servidor.
- Na ficha do personagem, consulte equipamento, mochila, depósito, itens pendentes e baús recolhidos. Para alterar a ficha, peça ao jogador para sair do jogo e informe o motivo da alteração. O painel permite adicionar ouro e aumentar o nível, concedendo os pontos de atributo correspondentes. Pode entregar itens à mochila ou ao depósito, remover itens de uma posição e reabrir um baú de exploração por mapa.
- **Reiniciar personagem** volta ao nível 1 e repõe o progresso e os itens iniciais. Nome, conta, vocação e aparência são preservados. O histórico mostra o identificador da cópia anterior. **Restaurar cópia** usa esse identificador e guarda outra cópia da ficha que substituir.
- O painel também mantém a lista de jogadores online, denúncias, avisos, expulsões, banimentos, ajuste de nível, ranking, métricas e backups.
- **Backup diário** em `.json.gz` na pasta `RUNAVAR_BACKUP_DIR` (padrão: `backups` ao lado dos dados), no horário `backupHour` (UTC, padrão 4), guardando os últimos `backupKeep` (padrão 14).
- O ranking é refeito sozinho a cada 6 horas.
- Chefe de evento: `eventEveryHours` (padrão 6; 0 desliga).
- Mercado, guildas, guerras e eventos ficam num registro próprio do mundo, salvo a cada 20 segundos quando muda.

## Backup fora do servidor

O backup diário fica em `/opt/runavar/backups`. Se o disco do servidor falhar, ele vai junto. Para mandar uma cópia de cada backup para fora:

**Nuvem (recomendado): Backblaze B2, grátis até 10 GB, sem cartão de crédito**
1. Crie a conta em backblaze.com. Em **Buckets**, crie um bucket privado (ex.: `runavar-backups`) e anote o *Endpoint* (ex.: `s3.us-east-005.backblazeb2.com`).
2. Em **Application Keys**, crie uma chave só para esse bucket, com leitura e escrita. Anote o *keyID* e a *applicationKey*.
3. No servidor:
```
sudo bash deploy/backup-externo.sh nuvem https://s3.us-east-005.backblazeb2.com/runavar-backups SEU_KEYID SUA_APPLICATIONKEY us-east-005
sudo bash deploy/backup-externo.sh testar
```
4. Para apagar as cópias antigas sozinho, crie em **Lifecycle Settings** do bucket uma regra personalizada: esconder os arquivos 30 dias depois do envio e apagar 1 dia depois de escondidos.

Também funciona com o Cloudflare R2 (região `auto`), o Wasabi ou a AWS S3.

**Outro disco** (HD externo formatado em ext4): `sudo bash deploy/backup-externo.sh pasta /media/HD/runavar-backups`.

O painel `/admin`, em Backups, mostra quando saiu a última cópia ou o erro, se falhou. Para desligar: `sudo bash deploy/backup-externo.sh desligar`.

**Restaurar** (com o servidor desligado):
```
sudo systemctl stop runavar
sudo -u runavar RUNAVAR_DATA=/opt/runavar/data node /opt/runavar/app/tools/restaurar.js runavar-AAAA-MM-DD-HH-MM.json.gz            # mostra o conteúdo
sudo -u runavar RUNAVAR_DATA=/opt/runavar/data node /opt/runavar/app/tools/restaurar.js runavar-AAAA-MM-DD-HH-MM.json.gz --aplicar  # grava
sudo systemctl start runavar
```

## Temporadas

O Inverno das Luzes liga sozinho de 1º de dezembro a 6 de janeiro. No `config.json`, `"forceSeason": "natal"` força a temporada (para testar) e `"nenhuma"` desliga. `"natalEveryMin"` muda o intervalo do Ladrão de Presentes (padrão 120 minutos).

## Recuperação de senha por e-mail

Desligada até você configurar um serviço de envio. O mais simples é a **Brevo** (grátis, 300 e-mails por dia, sem precisar de domínio próprio):

1. Crie uma conta em brevo.com, confirme o e-mail remetente (Senders) e gere uma chave em **SMTP & API → API Keys**.
2. No servidor, acrescente em `/etc/runavar/env` e reinicie (`sudo systemctl restart runavar`):

```
RUNAVAR_EMAIL_PROVIDER=brevo
RUNAVAR_EMAIL_KEY=sua-chave
RUNAVAR_EMAIL_FROM=o-remetente-confirmado@exemplo.com
RUNAVAR_PUBLIC_URL=https://runavar.com
```

Também funciona com a **Resend** (`RUNAVAR_EMAIL_PROVIDER=resend`), que exige um domínio próprio verificado. O cadastro no site e no jogo pede um e-mail de recuperação. O Runavar envia um link de confirmação de uso único válido por 24 horas. Quem já tinha um endereço cadastrado pode confirmá-lo em **Opções → E-mail para recuperar a senha → Reenviar confirmação**. O login e os personagens continuam disponíveis durante a confirmação.

A página `/recuperar` envia um link de uso único, válido por uma hora, apenas para um endereço confirmado. Ao alterar o endereço, o anterior continua válido até o jogador confirmar o novo. Use o endereço HTTPS público em `RUNAVAR_PUBLIC_URL` para que os links de confirmação e recuperação apontem para o servidor certo.

## Notificações (Web Push)

Funcionam sozinhas, sem conta em nenhum serviço: as chaves são criadas na primeira vez e guardadas junto com os dados do mundo. Exigem o jogo em HTTPS. Opcional: `RUNAVAR_PUSH_CONTACT=mailto:voce@exemplo.com` em `/etc/runavar/env`, o contato que os serviços de notificação veem.

## Moderação

- Filtro de palavrões no chat, ligado por padrão (`"chatFilter": false` no `config.json` desliga).
- Os jogadores denunciam pelo menu do jogador. As denúncias aparecem no painel `/admin` com as últimas mensagens do denunciado; dali dá para silenciar por 1 hora ou 1 dia, ou arquivar.
- Silenciar também pelo painel, por minutos (0 tira o silêncio), com o jogador online ou não.

## Vários mundos

Rode um servidor por mundo (veja [ESCALA.md](ESCALA.md)) e, no `config.json` de **cada** um, coloque a lista completa e o nome do próprio mundo:

```json
"worldName": "Brasa",
"worlds": [ { "name": "Brasa", "url": "https://runavar.com" }, { "name": "Geada", "url": "https://geada.runavar.com" } ]
```

O site mostra os mundos com quantos jogam em cada um, e a tela de entrada do jogo ganha a escolha de mundo. Cada mundo tem suas próprias contas.

## Atualização automática

Na pasta clonada do runavar no servidor: `sudo bash deploy/auto-atualizar.sh ligar`. A cada 5 minutos o servidor confere a branch `main` do GitHub e, se mudou, baixa e roda `deploy/atualizar.sh`. Funciona mesmo com o servidor atrás de roteador. Para ver o que aconteceu: `sudo bash deploy/auto-atualizar.sh estado`; para desligar: `... desligar`.

## Vigia (alertas)

O workflow **Vigia do servidor** (`.github/workflows/vigia.yml`) consulta `/health` a cada 10 minutos. Se o jogo não responder ou ficar lento, abre uma issue com a etiqueta `alerta` (o GitHub avisa por e-mail) e fecha quando volta. O domínio vem da variável de repositório `RUNAVAR_DOMINIO` (padrão `runavar.com`). Para receber também no Telegram, crie os segredos `TELEGRAM_TOKEN` (do @BotFather) e `TELEGRAM_CHAT`.

## Segurança implementada

- O servidor é **autoritativo**: valida velocidade de movimento, alcance de ataque e de uso, posse de itens, vocação e nível, conversa com NPC antes de comprar, quantidades.
- Nomes de propriedades especiais do JavaScript (`constructor`, `__proto__`…) são recusados em magias, atributos, itens e vocações.
- Limites por IP (cadastro, login, conexões) e de 60 mensagens por segundo por conexão.
- Frames WebSocket sem máscara, maiores que 64 KB ou com mais de 64 fragmentos derrubam a conexão. Corpo HTTP limitado a 4 KB.
- Campo-isca no cadastro do site contra robôs simples.
- Keep-alive: ping a cada 25 s; conexões sem resposta por 90 s são fechadas (proxies como a Cloudflare cortam WebSockets ociosos).

## Monitoramento

- `journalctl -u runavar -f` mostra entradas, saídas, cadastros e erros.
- `curl https://SEU-ENDEREÇO/health` retorna o tempo do último ciclo do mundo (`tickMs`); acima de 50 ms o servidor está sobrecarregado.
- Serviços gratuitos como UptimeRobot podem consultar `/health` a cada 5 minutos e avisar por e-mail.

## Gestão do jogo pelo painel (1.80)

No topo de `/admin`:

- **Experiência:** marque um ou mais mapas e escolha o multiplicador (0,1 a 20). 1 é o normal.
- **Itens raros:** chance de equipamentos e de itens de até 5%, sorte na raridade, peças divinas por vitória (1 a 5) e chance de um item específico.
- **Dar item:** com o jogador dentro ou fora do jogo. Fora do jogo, vai para a mochila ou, se ela estiver cheia, para o baú.
- **Criar personagem:** só em conta que já existe e com vaga.

Tudo vale na hora e fica salvo nos dados do mundo (`meta.adm`). As últimas 100 mudanças ficam no histórico do painel.

### Anúncio mundial (1.81)

Em `/admin`, Anúncio mundial: mensagem de até 300 letras, tipo, prazo para quem entrar depois (até 7 dias) e repetição (de 15 minutos a 3 horas). Os ativos aparecem na lista e podem ser encerrados. Em Experiência e Itens raros, "Anunciar para todos" avisa a mudança. Só o painel envia: o jogo ignora qualquer tentativa vinda de jogador.

Se o painel mostrar um alerta vermelho sobre comandos de teste, deixe `"testCommands": false` na configuração do servidor.
