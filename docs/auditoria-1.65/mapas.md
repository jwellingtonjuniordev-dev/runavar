# Auditoria gráfica: mapas e cenário (Detalhado, v1.65)

Escopo: chão, transições, paredes, água, árvores, pedras, construções, portais, iluminação e os andares temáticos do Abismo. Nenhum arquivo do repositório foi editado.

## 1. Capturas feitas

- Modo Detalhado, nível 200, viewport 1200x750, `RV._S.opts.light` em 0 (luz desligada) e 1 (luz ligada), área `#view`.
- 17 cenas com luz desligada e ligada (`capturas/<cena>-luz0.png` e `-luz1.png`): as 11 de SCENES, selva_ixtal, ermos_cinza, trono_eclipse, abismo_1, abismo_12 e abismo_25.
- 7 andares extras, só com luz desligada, para comparar temas: abismo_6, 11, 16, 21, 26, 31 e 36.
- Folhas de contato em `folhas/`. Scripts em `sessao.py`, `capturar.py` e `capturar_abismo.py`. Todos os navegadores foram fechados.
- Ressalva: as capturas foram feitas na resolução do `#view` (798x546), não em 1200x750 inteiro.

## 2. O que está bom

- Chão natural com variação: grama, terra, areia, selva e pedra usam desenhos do DCSS (`escolhas.js`, `out.chao`), com ruído macro por cima (`SP.macro`). Em Vila de Brasa, Bosque e Deserto a leitura do terreno é boa.
- Árvores e palmeiras do DCSS (`out.objetos.tree/pine/palm`) têm sombra de contato e combinam com o chão. A densidade do Bosque Sussurrante e da Selva de Ixtal é a melhor do conjunto.
- Água com borda de espuma e margens (`SP.border`, `SP.borderFoam`) funciona em Porto Salgado, Costa dos Naufrágios e Recifes.
- Sistema de luz: com a luz ligada, o vinheta e as tochas/portais com brilho (`light`/`lc` em `shared/data.js`) dão clima. Isso se vê em Pântano, Selva e Criptas.
- Trono do Eclipse e Abismo 36 têm atmosfera forte; o contraste com a fonte de luz funciona.

## 3. Problemas concretos

### 3.1 Paredes repetem a mesma textura (problema mais visível e mais barato de corrigir)
- `client/arte-dcss.js:207`: `SP.wallArt = (k) => cut(D.paredes[k])` devolve uma única imagem por tipo de parede.
- `client/arte-hd.js:398-410`: a textura entra com alfa 0,8 e só é espelhada quando `variant & 1`. Por isso cada tipo de parede tem só duas aparências.
- Efeito visto: Salões Gélidos (abismo_11 e abismo_12) tem blocos de gelo idênticos em grade; Galerias (abismo_1) e Grutas Fúngicas (abismo_6) usam o mesmo `w_cave`, com o mesmo bloco bege; o Trono do Eclipse (`w_obsidian`) parece um tabuleiro.
- Como a variação por casa já existe (`groundVariant`, `client/arte-hd.js:155`), basta aceitar uma lista de texturas por tipo.

### 3.2 Chão sem arte DCSS: quase todos os temas do Abismo e vários mapas usam o procedural
- Têm desenho DCSS em `out.chao`: grass, dirt, sand, road, cave, jungle, water, deepwater.
- Sem desenho DCSS (ficam no `groundHD` procedural): ice, mud, swamp, ash, darkstone, crystal, sandstone, void, snow, moon, wood, stone, marble, lava.
- Efeito: Pântano de Morvena, Ermos de Cinza (ash), Picos de Gelo (snow) e os temas Fungos, Gélidos, Fornalhas, Criptas, Cristal, Ruínas e Vazio usam chão feito por código. Ele é mais liso e mais "de desenho", principalmente o `tiles` com grade de 16 px (`client/arte-hd.js:113-121`).
- Criptas (abismo_21) e Criptas (abismo_25) saem quase iguais: mesmo chão `darkstone` e mesma parede `w_ruin`.

### 3.3 Padrão em grade visível
- Ladrilhos (`tiles`, `client/arte-hd.js:113`): a grade de 16 px aparece inteira nos mapas de Trono, Abismo 36 e Jardins de Cristal (abismo_26).
- Calçamento (`cobble`, `client/arte-hd.js:100`): o Voronoi repete a cada 32 px. Na Vila de Brasa dá para ver o mesmo padrão de pedra em toda a praça.
- Transição dura: na Vila de Brasa a borda entre o calçamento e a grama é reta e sem mistura. A borda só é desenhada quando o vizinho tem prioridade maior (`client/client.js:676`). Como `road` (prioridade 8) é maior que `grass` (5), a borda aparece só do lado da grama, em um tom que quase não contrasta.

### 3.4 Paredes de cristal com hachura
- `client/arte-hd.js:384`: o ramo `icy` (usado por `w_ice` e `w_crystal`) desenha listras brancas diagonais a cada 11 px.
- Em abismo_26 (Jardins de Cristal) essas listras cobrem as paredes inteiras e parecem riscos, não facetas de cristal. `w_crystal` e `w_sand` não têm textura DCSS (`D.paredes` não tem essas chaves), então ficam só com esse procedural.

### 3.5 Objetos no estilo Clássico misturados ao Detalhado
- `SP.obj` cai no desenho Clássico quando a chave não está em `D.objetos` (`client/arte-dcss.js:247-251`). `out.objetos` (em `tools/dcss/escolhas.js`) tem só 14 chaves: tree, pine, palm, deadtree, rock, boulder, flowers, statue, column, fountain, altar, door, web.
- Chaves de `RV.O` sem arte DCSS: bush, cactus, crystal, mushroom, tuft, stalagmite, bones, torch, barrel, crate, table, chest, tomb, coral, reed, icicle, sign, depot, bookshelf, brazier, lamp, bed, anvil, skullpile, banner, tent, moonflower, lavarock, portal, boat, stairs_down, stairs_up, ladder, hole, sealed_portal, pathway.
- Onde aparecem nas capturas: poste de luz e bigorna na Vila de Brasa, portal roxo na vila, arbustos redondos na Selva de Ixtal, cogumelos, juncos e tufos no Pântano, pedrinhas de gelo nos Picos, ossos em quase todo mapa.
- Nos temas do Abismo, 12 das 16 chaves de decoração são Clássicas (stalagmite, bones, torch, mushroom, reed, icicle, brazier, lavarock, tomb, skullpile, crystal, coral). Só rock, web, column e statue têm desenho DCSS.
- Falta de desenho também nas paredes: `w_wood` (fachadas das casas, `shared/mapgen.js:281`), `w_hedge`, `w_jungle`, `w_crystal` e `w_sand` ficam no procedural.
- Os portais e saídas não têm sombra (`NOSHADOW`, `client/client.js:482`), e as tochas ficam sem sombra de contato. Isso faz parte da sensação de "flutuar".

### 3.6 Temas do Abismo parecem repetidos
- `shared/bestiario.js:76-84` (TEMAS): cada tema tem um chão base e uma parede fixos, e os cinco andares de cada tema usam a mesma paleta. Não há mudança por andar, só a dificuldade muda.
- Pares iguais ou quase: abismo_11 e abismo_12 (Gélidos, mesma parede de gelo); abismo_21 e abismo_25 (Criptas, mesmo chão e mesma parede); abismo_1 e abismo_6 (mesma parede `w_cave`, com chão diferente mas o mesmo "bloco de piso" bege).
- Abismo_36 (O Vazio) e Trono do Eclipse usam o mesmo tabuleiro roxo; o Vazio se diferencia pouco do Trono.
- Abismo_16 (Fornalhas, `ash` + `w_obsidian`) é quase só cinza. Não há lava nem brasa na área vista, e o tema vira um "cinza" sem identidade.

### 3.7 Paredes sem volume
- As paredes do Abismo (abismo_1, abismo_6) têm face de topo e laterais iguais. Só há uma sombra fina na borda (`SP.wallShade`, `client/arte-hd.js:355`), e a base da parede não escurece o chão em volta.
- Nas captures, os blocos da Galeria parecem azulejos flutuando no chão, e não rocha.

### 3.8 Cores
- `w_ruin` está com `saturate(0.35)` (`client/arte-hd.js:403`), então as paredes das criptas ficam lavadas e iguais ao chão.
- O Vazio e o Trono estão muito saturados em roxo. Com a luz ligada, o roxo domina a tela.

## 4. Trocas propostas

Arquivo `trocas.json` (formato: seções `chao`, `paredes`, `objetos`, cada uma com chaves). Usei três chaves de seção separadas, porque o texto pedia `"chao|paredes|objetos"` e não ficou claro se era uma chave ou as três; se for outro formato, é só converter. Todos os caminhos foram conferidos em `/tmp/rltiles/`, sem pastas `UNUSED/`.

- Chão: `ice` (icy_floor0/3), `mud` (mud0/2), `swamp` (swamp0/2), `ash` (grey_dirt4-7), `darkstone` (crypt0/5), `crystal` (crystal_floor0/3), `sandstone` (sandstone_floor0/4).
- Paredes: `w_sand` (sandstone_wall0/4), `w_crystal` (crystal_wall_depths_1/2), `w_ice` (ice_wall0-3), `w_cave` (stone2_brown0-3), `w_obsidian` (stone_dark0-3). As três últimas já existem, mas passam a ter variação.
- Objetos: `portal` (gateways/portal), `stairs_down`/`stairs_up` (gateways/stone_stairs_down/up), `sealed_portal` (gateways/expired_portal, a confirmar), `hole` (traps/shaft), `icicle` (traps/ice_thorn0-2), `stalagmite` (statues/depths_crumbled_column), `tomb` (vaults/gravestone_blank).
- Conferi visualmente em folhas de contato. Ainda não apliquei no jogo, e não há como validar a aparência final sem regenerar o atlas. Para testar: `node tools/dcss/escolhas.js && python3 tools/dcss/atlas.py /tmp/rltiles && node build.js`, depois capturar de novo.
- Candidatos que descartei: `dngn/floor/salt0` para neve (cinza com manchas, não lê como neve); `dngn/wall/wall_vines0` para `w_jungle` (é tijolo cinza, não tem trepadeira); `dngn/wall/volcanic_wall*` para Fornalhas (vermelho demais para `w_obsidian` compartilhado com o Trono).

## 5. Propostas de código, por impacto e esforço

1. **Paredes com lista de texturas (baixo esforço, alto impacto).** `SP.wallArt` escolhe a textura por `variant`, com espelhamento e rotação de 90°. Em `client/arte-dcss.js:207` e `client/arte-hd.js:398-410`. Junto com as trocas de paredes, acaba a repetição nas grades de gelo, cave e obsidiana.
2. **Chão DCSS nos temas do Abismo e em Pântano/Ermos/Picos (médio esforço, alto impacto).** Aplicar as trocas de `chao` e rodar o pipeline de atlas. Para lava, manter o procedural animado, porque `lava00` é estático.
3. **Variação por andar dentro do tema (médio esforço, alto impacto).** Trocar a parede ou o chão por faixa de andares (ex.: Galerias 1-2 com `w_cave`, 3-5 com `stone_mossy0`), via `shared/bestiario.js` TEMAS e `shared/mapgen.js`. Acaba com os pares idênticos (11/12, 21/25).
4. **Ruído de cor e de forma em vez de grade (médio esforço).** Para `tiles` e `cobble`, usar ruído para deslocar as juntas e trocar o tom por casa, e tirar a grade de 16 px. Usar também o `SP.desgaste` (já existe) em mais chãos.
5. **Hachura de cristal (baixo esforço).** Em `client/arte-hd.js:384`, tirar o ramo `icy` de `w_crystal` ou usar a textura DCSS quando houver. Reduz o ruído visual nos Jardins de Cristal.
6. **Transição dura (médio esforço).** Desenhar a borda também do lado do calçamento, ou usar uma faixa de mistura de 2-3 px entre `road` e `grass`. Em `client/client.js:676`.
7. **Sombra de contato e oclusão nas bases (baixo esforço).** Escurecer o chão adjacente às paredes (gradiente de 4-6 px) e pôr sombra oval sob tochas, bancos, mesas e tronos (hoje `NOSHADOW` tira quase tudo, em `client/client.js:482`).
8. **Névoa e cor do Abismo por andar (baixo esforço).** Aplicar um matiz leve por andar em `SP.groundArt`, para o andar 36 não ser igual ao Trono.

## 6. Limites da técnica e o que exige arte nova

- As texturas DCSS são de topo e 32x32. Elas dão textura de chão, mas não volume de parede: a fachada continua sendo uma faixa colorida ou um bloco com sombra.
- Não encontrei em `/tmp/rltiles/dngn/` desenho para: tocha de parede, poste, bigorna, barril, caixote, mesa, cadeira, cama, estante, bandeira, tenda, arbusto, cacto, cogumelo, junco, tufo, coral, lavarock, lanterna, braseiro, placa e barco. Para essas chaves, o Clássico continua. Parte existe em outras pastas (`mon/fungi_plants/`, `player/`, `item/`), mas são sprites de monstro ou de item, não de cenário. Usar esses seria fora do escopo de `dngn/`, e preciso de aprovação antes.
- Não há chão de neve branca uniforme nem chão roxo de vazio entre os desenhos conferidos. Para esses, a saída é o procedural ou arte nova.
- Parede com faces (cubo iluminado de três lados) exige arte nova ou um gerador de facetas por código, com iluminação de canto.
- Para lavar a grade e o tom do Abismo sem arte nova, as propostas 1 a 4 e 8 resolvem a maior parte do que aparece nas capturas.

## Arquivos
- `/tmp/aud65/mapas/RELATORIO.md` (este arquivo)
- `/tmp/aud65/mapas/trocas.json`
- `/tmp/aud65/mapas/capturas/` (17 cenas x 2 luzes, mais 7 andares do Abismo com luz desligada, e `_log.txt` com as coordenadas)
- `/tmp/aud65/mapas/folhas/` (folhas de contato dos achados e dos candidatos)
