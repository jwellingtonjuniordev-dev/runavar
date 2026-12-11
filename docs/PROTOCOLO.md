# Protocolo WebSocket

Conexão em `ws(s)://servidor/ws`. Cada mensagem é um objeto JSON com o campo `t` (tipo).

## Cliente → servidor

| `t` | Campos | Efeito |
|---|---|---|
| `login` | `name`, `pass`, `create?: { voc, outfit: { head, body, legs, feet, sex } }` (`sex`: `m` ou `f`) | Entra (ou cria e entra) |
| `move` | `d` (0 N, 1 L, 2 S, 3 O, 4 NE, 5 SE, 6 SO, 7 NO), `s` (sequência) | Anda uma casa |
| `turn` | `d` (0–3) | Vira sem andar |
| `attack` | `id` (0 cancela) | Define o alvo |
| `say` | `text`, `ch` (`local`, `world`, `trade`, `party`, `pm`), `to?` | Fala; palavras mágicas lançam magias; `/comandos` |
| `useInv` / `lookInv` / `drop` / `store` | `i` (índice na mochila) | Usar/equipar, olhar, largar, guardar no depósito |
| `useEq` | `slot` | Desequipar |
| `use` / `look` | `x`, `y` | Usar/abrir tile adjacente; olhar |
| `take` | `i` | Pegar item do contêiner aberto |
| `closeCont` | — | Fechar contêiner |
| `buy` / `sell` | `k` (item), `n` (1–100) | Comprar/vender com o NPC da conversa |
| `secure` / `chase` / `autoloot` | `v` (booleano) | Modo seguro, perseguir, coleta automática |
| `mode` | `v` (0 ofensivo, 1 equilibrado, 2 defensivo) | Postura de combate |
| `attr` | `k` (`vig`, `esp`, `forca`, `des`, `foco`) | Gasta um ponto de atributo |
| `hotkeyItem` | `k` | Usa o primeiro item desse tipo da mochila |
| `logout` | — | Sai (recusado durante o bloqueio de combate) |
| `pinvite` | `id` ou `name` | Convida para o grupo (cria o grupo se preciso; só o líder convida) |
| `paccept` / `pdecline` | `id` (do grupo) | Aceita / recusa um convite |
| `pleave` | — | Sai do grupo |
| `pkick` / `plead` | `id` (do membro) | Líder expulsa / passa a liderança |

## Servidor → cliente

| `t` | Conteúdo |
|---|---|
| `loginErr` | `msg` |
| `welcome` | `id`, `map`, `x`, `y`, `name`, `voc` |
| `map` | `map`, `x`, `y` (troca de mapa ou renascimento) |
| `s` | Mudanças a cada 100 ms: `a` (entidades novas ou alteradas), `r` (ids que saíram de vista), `g` (chão visível, só se mudou), `m` (seu estado, só se mudou), `ev` (eventos), `aw` (ataques preparados na área visível, só se mudou). Ao trocar de mapa ou renascer, o servidor reenvia tudo. |
| `inv` | `eq`, `bp`, `gold` |
| `msg` | `ch` (`log`, `local`, `npc`, `world`, `trade`, `pm`), `from`, `text`, `x?`, `y?`, `lvl?`, `sys?`, `peer?` |
| `cont` | `title`, `kind` (`tile`/`depot`), `items[[k,n]]`, `gold` — ou `close: 1` |
| `shop` | `npc`, `buy[[k,preço]]`, `sell[[k,preço]]` — ou `close: 1` |
| `target` | `id` (alvo cancelado pelo servidor) |
| `death` | `text`, `arena?` |
| `pinv` | `id` (grupo), `from` (quem convidou) |

O estado `m` inclui `pt` quando você está em um grupo: `{ id, l: id do líder, m: [[id, nome, nível, vocação, vida %, mana %, mesmo mapa 0/1, online 0/1]] }`.

A aparência de jogadores nas entidades é `p:<vocação>:<cabeça>,<tronco>,<pernas>,<pés>[,f]` (`,f` = personagem feminino).
| `bye` | Saída confirmada |

### Conteúdo de `s`

- `a`: lista de `[id, tipo (0 jogador, 1 monstro, 2 NPC), nome, x, y, direção, vida %, visual, marca (0/1/2), duração do passo ms, nível, extras, condições]`. Os extras de jogador são `montaria|guilda|título|equipamento`. O campo final é uma máscara com 1 para bloqueio de movimento, 2 para lentidão e 4 para veneno. Clientes que recebem uma linha sem o campo podem usar 0. Visual: `p:<vocação>:<cabeça>,<tronco>,<pernas>,<pés>`, `m:<monstro>` ou `n:<npc>`.
- `g`: `[x, y, sprite, grande, tem saque]` (corpos e itens visíveis).
- `m`: posição, sequência processada `s`, vida, mana, nível, experiência, nível mágico, habilidades, velocidade, alvo, marca, bloqueio de PvP, condições (`rooted`, `slow`, `poison`), ouro, missão, pontos e atributos, modo de PvP do mapa.

- `aw`: `[horaDoServidorMs, ataques]`. Cada ataque é `[idDaAmeaça, inícioMs, impactoMs, elemento, [[x, y], ...]]`. IDs negativos representam explosões após a morte de uma criatura. Ao receber o campo, substitua as marcações de ataques de monstros pelas áreas atuais. Uma lista vazia encerra essas marcações. Os horários usam o mesmo relógio do servidor, e o campo chega mesmo quando o jogador entra na área depois da preparação.

### Eventos (`s.ev`)

`['fx', x, y, tipo, papel?]` efeito visual. O papel opcional distingue `area` (casa da magia), `impact` (dano) e `recovery` (cura) · `['pr', x0, y0, x1, y1, tipo]` projétil · `['tx', x, y, texto, cor]` número flutuante.

`['su', idDoMonstro]` indica uma invocação executada. As explosões que ficam no chão após uma morte usam o ID negativo da criatura no evento `wn` e na lista `aw`.
