# Continuação do Runavar após a 1.72 (eventos, relíquias e equilíbrio)

## Antes de começar

- Atualize as referências remotas e confira se o PR da 1.72 já entrou na `main`. O dono pediu para ver os números antes de publicar.
- O #44 (1.53) continua aberto e não foi revisado. Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`), a comparação visual quando houver mudança visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9) e um prompt como este.

## Onde está cada coisa

- **`shared/eventos-dados.js`** (carregado antes de `bestiario.js`): 56 itens (`RV.RELIQUIAS` são os raros), chefes dos eventos, `RV.FENDAS`, `RV.PACTOS`, `RV.EVENTO_MAPAS` e o NPC `mercador`.
- **`shared/eventos.js`** (carregado por último): aviso global, missões diárias, Fenda, Pacto, Mercador e o painel. `W.runs` guarda as partidas em andamento.
- **`shared/mapgen.js`:** `genEvento`. Os mapas de evento têm `def.evento` e não têm saídas.
- **`client/client.js`:** `renderEvents`, `eventBanner`, `eventHud`.
- **Posição salva:** os 10 mapas novos entraram antes dos andares 41+ do Abismo. `serialize` agora grava `mapId`, e `RV.mapaDoSave` corrige quem salvou antes da 1.72 (`RV.MAP_SHIFT`). Ao criar mapas novos, `mapId` resolve.

## Configuração (config.json do servidor)

| Chave | Padrão | O que faz |
|---|---|---|
| `noticeEveryMin`, `noticeText`, `noticeUntil` | 20, texto, 2027-01-31 | aviso global e a data em que ele para (vazio = nunca) |
| `fendaEveryMin`, `fendaEntryMin`, `fendaRunMin`, `fendaDaily` | 60, 5, 12, 3 | Fenda |
| `pactoRunMin`, `pactoDaily` | 15, 3 | Pacto |
| `mercEveryMin`, `mercStayMin` | 120, 30 | Mercador |
| `farmXp`, `guardiaoHunt`, `pvpHitCap`, `pvpHealCap`, `relicBoss` | 0.4, 1.35, por vocação, 0.05, 0.015 | equilíbrio |

## Medição (simulador, caça automática sem pausa; um jogador real leva cerca de 1,3 a 1,5 vez mais)

| | Até o 80 antes | Agora | Até o 200 antes | Agora |
|---|---|---|---|---|
| Guardião | 5,6 h | 10,3 h | 32,2 h | 59,8 h |
| Batedor | 4,0 h | 10,9 h | 21,2 h | 56,7 h |
| Arcanista | 4,2 h | 11,1 h | 18,5 h | 46,6 h |
| Ritualista | 5,4 h | 12,9 h | 23,0 h | 51,6 h |

- Duelos no nível 200: de 0,1 a 1,6 s para 7 a 10 s. No nível 80, de 6 a 13 s.
- Chefes fixos no nível sugerido: de 6 a 23 s para 18 a 95 s; Nhal'Zur, cerca de 3 min com o Guardião 85.
- Fenda sozinho: a maioria limpa em 3 a 11 min; no nível 15 ninguém passa do chefe sozinho.

## Pendências (ordem sugerida)

1. No nível 30, o Batedor vence quase todos os duelos. No 80, o Ritualista perde a maioria.
2. Chefes do Abismo acima do andar 50 ainda caem em 10 a 20 s; no andar 80 (nível 493) o Guardião morre em 2 s.
3. A Ritualista limpa a Fenda devagar (5 a 12 min) e não termina sozinha em algumas faixas.
4. Conferir num celular real os toques com dois dedos, o giro da tela e o painel Eventos.
5. Pendências anteriores: ver CONTINUACAO-1.71, 1.69, 1.68 e 1.67.

## Como validar

- `node build.js`, depois `npm test` (155 testes) e `tools/e2e.py` (porta 7171).
- Contas: `node tools/contas-teste.js` com servidor local em modo de teste. O arquivo `contas-teste.json` nunca vai para o Git.
- Comandos de teste: `/evento fenda`, `/evento aviso`, `/evento mercador porto_salgado`, `/evento andar` (limpa o andar atual).
- Desenhos: `node tools/dcss/escolhas.js && python3 tools/dcss/atlas.py <rltiles> && node build.js`; aljavas em `tools/arte/aljavas.py`.

## Regras

- Não mexer na arte de referência dos heróis. Nada de arte copiada de jogos comerciais.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
