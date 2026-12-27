# Continuação do Runavar após a 1.74 (caixa de atributos no computador)

## Antes de começar

- A 1.73 (#66) está na `main`. Confira se o PR da 1.74 já entrou: o dono decide a publicação.
- O #44 (1.53) continua aberto e não foi revisado. Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`), a comparação visual quando houver mudança visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9) e um prompt como este.

## O que a 1.74 fez

- **Falha:** `#bpInfo`, dentro da mochila, mudava de altura a cada item e empurrava a lista (salto medido: 58 px; agora 0).
- **`itemTip(el, it, dica)`** em `client/client.js` liga um item à caixa `#itemTip` no computador e mantém o `title` no celular. Todo lugar novo que mostrar item deve usar `itemTip`, não `title`.
- `#bpInfo` só existe no celular. Lá, tocar em itens ainda pode mudar a altura do texto.

## O que a 1.73 fez

- **Duelo:** `pvpHitCap` tem um valor por nível de `pvpCapLevels` (30, 50, 80, 120, 200); `RV.pvpCap(t)` faz a média entre eles.
- **Fenda:** `run.nivel` é a média de nível no primeiro andar; `degraus` dá a força de cada andar; o chefe usa `RV.vidaDeChefe` e `forca` (multiplica o dano em `damage`).
- **Chefes do Abismo:** vida x (3 + 0,42 por andar, até 40); regeneração de chefe caiu para 0,6% a cada 2 s.
- **Falhas corrigidas:** reflexo sem limite (`reflectCap`) e curandeiro que refazia o chefe.
- **`huntBonus`** substitui `guardiaoHunt` (Guardião 1,35 e Ritualista 1,25, só contra monstros).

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
| `farmXp`, `huntBonus`, `pvpHitCap`, `pvpHealCap`, `relicBoss` | 0.4, por vocação, por vocação e nível, 0.05, 0.015 | equilíbrio |

## Medição (simulador; na caça, um jogador real leva cerca de 1,3 a 1,5 vez mais)

| | Até o 80 | Até o 200 |
|---|---|---|
| Guardião | 12,1 h | 55,4 h |
| Batedor | 11,0 h | 46,0 h |
| Arcanista | 9,3 h | 46,5 h |
| Ritualista | 12,4 h | 50,4 h |

- Duelos: vitórias de cada vocação em 60 lutas (ideal 30) ficam em geral entre 20 e 40 nos níveis 30, 50, 80, 120 e 200. Ainda há pares com vantagem clara (por exemplo, Guardião sobre Ritualista até o 80), compensados por outros.
- Fenda sozinho: as quatro vocações limpam entre 2 e 5 min em todas as faixas testadas (15 a 200).
- Chefes do Abismo: 35 a 80 s no nível sugerido, até o andar 40 (nível 493).

## Pendências (ordem sugerida)

1. O simulador não foge nem mantém distância: conferir os duelos com jogadores de verdade.
2. Nhal'Zur sozinho no nível 85: o Guardião vence, o Arcanista não (é um chefe pensado para grupo).
3. Conferir num celular real os toques com dois dedos, o giro da tela e o painel Eventos.
4. Pendências anteriores: ver CONTINUACAO-1.71, 1.69, 1.68 e 1.67.

## Como validar

- `node build.js`, depois `npm test` (159 testes) e `tools/e2e.py` (porta 7171).
- Contas: `node tools/contas-teste.js` com servidor local em modo de teste. O arquivo `contas-teste.json` nunca vai para o Git.
- Comandos de teste: `/evento fenda`, `/evento aviso`, `/evento mercador porto_salgado`, `/evento andar` (limpa o andar atual).
- Desenhos: `node tools/dcss/escolhas.js && python3 tools/dcss/atlas.py <rltiles> && node build.js`; aljavas em `tools/arte/aljavas.py`.

## Regras

- Não mexer na arte de referência dos heróis. Nada de arte copiada de jogos comerciais.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
