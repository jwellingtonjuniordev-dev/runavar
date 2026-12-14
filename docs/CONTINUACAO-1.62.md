# Continuação do Runavar após a 1.62

Antes de começar:
- Atualize as referências remotas.
- Confira o último PR integrado à `main` e os PRs abertos. O #44 (1.53) ficou aberto e não foi revisado aqui.
- Use o próximo número de versão livre. Outras sessões de IA trabalham em paralelo.

O dono não é programador. Responda em português simples e entregue sempre:
- PR em branch `runavar-vX.Y`;
- comparação antes/depois nas mesmas coordenadas;
- prompt de continuação como este.

O merge é do dono.

## Entregue na 1.59 (cais, pontes e água no Detalhado)

Tudo em `client/client.js`, exceto o brilho da água:

- `paintGroundTile`:
  - a madeira (`wood`) não recebe mais a borda ondulada dos terrenos naturais, nem as quinas (`DIAG`); fica com borda reta;
  - a água desenha `waterShallow()` antes das bordas: um degradê turquesa por baixo da margem.
- `wetBorder()`: quando a borda de um terreno natural (`NATURAL_SHORE`) avança sobre a água, ela fica escurecida (molhada). Do lado da terra, `shoreDetail()` faz um degradê de 7 px que continua essa faixa.
- `waterShore()` e `dockOverWater()`:
  - espuma só junto à terra natural;
  - junto à madeira: sombra do cais, lateral de tábuas (lado norte) e estacas em pé com marola animada;
  - são desenhados sem rotação, para as estacas ficarem verticais.
- `shoreDetail()` recebe agora o `ctx` certo. Antes desenhava sempre em `nctx`, mesmo dentro dos blocos de chão guardados em memória.
- `SP.waterGlint()` em `client/arte-hd.js`: duas camadas de reflexos que se movem, recortadas só nas casas de água. `terrainLayer` coleta essas casas em `waterTiles`. Mantém 60 FPS.
- `tools/comparar_graficos.py`:
  - preenche `#lEmail` no cadastro;
  - ganhou as cenas `cais` (pantano_morvena 35 17), `recife` (recifes_coral 38 16) e `costa` (costa_naufragios 54 50).
- `RV.VERSION` voltou a acompanhar as versões: estava parado em 1.41.

## Entregue na 1.60

- **Dano:** `markHurt()` em `client/client.js` lê o evento `tx` numérico vermelho (r ≥ 0xc0, g ≤ 0x70) e marca `hurtAt` em quem está na casa. O lado do recuo vem de quem golpeou essa casa nos últimos 600 ms. No desenho, há um tranco de até 2,5 px e uma sobreposição vermelha (`hurtTint`) por 260 ms.
- **Barco:** `SP.boatHD(bob, beached)` em `client/arte-hd.js`, mais `boatSpot()` e `drawBoat()` em `client/client.js`. `boatSpot()` procura água em linha reta, até 3 casas, e guarda o resultado em `m._boatSpots`. Cuidado: `m._boats` já existe e é outra coisa.
- **Fundo da água:** `SP.subaqua(deep, hash)` desenha, raramente, pedrinhas na água rasa e algas na funda, antes da água rasa e das bordas.
- `tools/comparar_graficos.py` ganhou a cena `barco` (recifes_coral 36 11).

## Entregue na 1.61

Em `client/client.js`:
- `roundWaterCorners()`: nas casas de água com terra natural (`NATURAL_SHORE`) em dois lados vizinhos, desenha um quarto de círculo de terra de raio 22, com umidade e espuma tracejada. Roda depois de `hdGroundExtras`. É só visual: `mapgen` e colisão não mudaram.
- `wetBorder(bd, side)`: a borda que avança sobre a água escurece em degradê, de 0 junto à terra até 0,46 perto da água. Saiu a faixa molhada reta do lado da terra.
- `waterShore()`: usa `SP.borderFoam(gi, side, tx, ty, fr)` (`client/arte-hd.js`), que segue a mesma curva `edgeMask` da borda.
- Barco ancorado: o casco entra em `lateBoats` e é desenhado depois de objetos e criaturas, antes dos golpes (`drawSwing`).

## Entregue na 1.62

- `softenWater(m)` em `shared/mapgen.js` roda no fim de `RV.generateMap`, depois de saídas, NPCs, baús e monstros. São duas passadas:
  - água rasa vira terra natural (`SOFT_LAND`) nos cantos e em pontas sorteadas (16%), sem encostar na funda;
  - água funda vira rasa, com a mesma regra.
- Ficam de fora: casas a até 2 de saídas, barcos e madeira, e casas com objeto.
- O sorteio usa um hash próprio da casa e do mapa, e não o `rng` do mapa, para não deslocar mais nada.
- `RV.SOFT_WATER = false` desliga a passada (usado no teste).
- `tests/margens.test.js` confere em todos os mapas, exceto os do Abismo:
  - saídas, NPCs, spawns, baús e templo idênticos;
  - só água mudou;
  - nenhuma casa andável ficou bloqueada;
  - o mapa sai igual a cada geração.
- `tests/engine.test.js` (ofícios): a pescaria recoloca o personagem na beira da água se um monstro o afastar.

## Como validar

- `node build.js`, `npm test` (105 testes) e `tools/e2e.py` (porta 7171).
- Comparação: suba a `main` numa worktree, na porta 7270, e o branch na 7271. Depois rode `python3 tools/comparar_graficos.py http://localhost:7270 http://localhost:7271 docs/comparacao-X.Y`.
- O servidor guarda o `dist` na memória: reinicie-o depois de cada build.
- Conta de teste: o nome aceita só letras, e o cadastro pede e-mail. Use o domínio reservado `exemplo.test`.

## Próximos itens sugeridos (visual)

1. Pedir ao dono uma partida visual em celular para conferir a legibilidade da espuma e da água rasa em telas pequenas.
2. Retomar a lista visual geral: interface (molduras e ícones) ou efeitos de clima por bioma, conforme a escolha do dono.

## Regras

- Não mexer na arte de referência dos heróis (1.37/1.40).
- Arte nova só de licença livre e com crédito.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Release só quando o dono pedir, pelo `release.yml`.
- Respeitar os bloqueios do proxy.
