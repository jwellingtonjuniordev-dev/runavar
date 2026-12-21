# Auditoria gráfica: itens, armas, armaduras, acessórios, poções, pergaminhos e materiais (Detalhado)

Versão 1.65, branch `runavar-v1.65`. Somente leitura no repositório; tudo foi escrito em `/tmp/aud65/itens/`.

## Método
- Renderizei os 248 itens de `RV.ITEMS` (mais as chaves de `semDesenho`) com `RV.SP.item(k)` no navegador (modo Detalhado, `rv_gfx=hd`), em canvas, e amplifiquei 3x (vizinho mais próximo).
- Folhas de contato agrupadas por slot/tipo e por tier: `folha_*.png` (rótulo com a chave e o nome).
- Medi a área útil de cada ícone e procurei imagens pixel a pixel idênticas (script em `scripts/analise.py`).
- Para as trocas, olhei candidatos em `/tmp/rltiles` (folhas `scripts/cand_*.png`) e confirmei que cada PNG existe e tem 32x32.
- Scripts em `scripts/` (`captura.py`, `folha.py`, `analise.py`, `cand.py`, `proposta.py`).

## 1. Estado atual: o que está bom
- **Poções** (`pocao_vida`, `pocao_vida_forte`, `pocao_mana`, `pocao_mana_forte`): vermelha, roxa-rosa, azul e azul-ciano. Têm cores diferentes e legíveis, e a progressão vida/mana funciona.
- **Progressão de espadas, cetros e varinhas (t1..t8)**: cada tier tem cor e forma próprias; espada e cetro sobem bem de nível (t1 roxo com estrela, t8 dourado).
- **Armaduras e elmos (t1..t8 de couraça e elmo)**: a maioria tem material e cor próprios (obsidiana, ônix, runa, astro, eclipse, aurora, abismo, eternidade).
- **Armas e ferramentas comuns** (`espada_curta`, `machado_guerra`, `maca_estrela`, `lamina_eclipse`, `picareta`, `vara_pesca`, `arco_longo`): reconhecíveis.
- **Botas e calçados** (`botas_couro`, `botas_vento`, `botas_rastreador`): distintos entre si.
- **Itens de missão** (`quest_*`, 40 chaves): desenhados pelo código, com cor por grupo (gelo, trilha, prisma, santuário). A diferença 38/72 aparece na cor.

## 2. Problemas concretos

### 2.1 Desenho que não combina com o nome ou o tipo
| Chave | Nome | Problema | Arquivo atual |
|---|---|---|---|
| `t6_grevas` | Grevas de Aurora | Ícone minúsculo (8x14), ilegível | `player/legs/metal_gray` |
| `t7_grevas` | Grevas de Abismo | Parece um monstro/peça de armadura verde, não uma calça | `player/legs/metal_green` |
| `t7_arco` | Arco de Abismo | Desenho é um cesto/bundle, não arma | `item/weapon/ranged/triple_crossbow` |
| `t8_arco` | Arco de Eternidade | Mesmo problema: bloco dourado ilegível | `item/weapon/ranged/triple_crossbow2` |
| `cetro_gelo` | Cetro de Gelo | Cetro dourado, sem cor de gelo | `item/staff/staff01` |
| `cetro_glacial` | Cetro Glacial | Cetro verde-limão, sem cor de gelo | `item/staff/staff05` |
| `escudo_glacial` | Escudo Glacial | Escudo roxo e dourado, sem cor de gelo | `item/armour/shields/kite_shield3` |
| `amuleto_vigilia` | Amuleto da Vigília | Desenho é um frasco azul num cordão, não pingente | `item/amulet/sapphire` |
| `pergaminho_caca` / `pergaminho_mestre` | Pergaminhos | Os ícones são braços segurando um rolo (`scroll-*`), não um pergaminho | `item/scroll/scroll-brown`, `scroll-purple` |
| `varinha_raio` | Varinha do Trovão | Lê-se como espada curta, não como varinha | `item/wand/gem_silver` |
| `varinha_brasa` | Varinha de Brasa | Gema verde; o nome pede cor de brasa | `item/wand/gem_copper` |
| `tiara_aurora` | Tiara da Aurora | Desenho é um amuleto dourado, não tiara | `item/amulet/golden` |
| `t8_capuz` | Capuz de Eternidade | Desenho é um elmo romano, não capuz | `item/armour/headgear/helmet_art3` |
| `mochila` | Mochila | Lê-se como saco/fruto com cipó; é um saco, não mochila | `item/misc/misc_sack` |
| `escama` | Escama | Desenho é uma armadura inteira, não uma escama | `item/armour/swamp_dragon_armour` |
| `escudo_madeira` | Escudo de Madeira | Lê-se como barril | `item/armour/shields/buckler1` |
| `quest_batedor_72_weapon` | Besta do Véu de Aldrath | Desenho são duas lâminas cruzadas, não besta (gerado pelo código) | desenho do código |
| `t7_manto` | Manto de Abismo | Aparece cortado: só o topo do ombro e os chifres, sem o corpo | `item/armour/quicksilver_dragon_armour` |
| `calca_couro` | Calça de Couro | Ícone muito pequeno (12x9), quase some | `player/legs/pants_short_brown` |

### 2.2 Desenhos repetidos (pixel a pixel idênticos)
- `arco_lunar` = `t6_arco`: `item/weapon/ranged/longbow3`
- `chapeu_mago` = `t7_capuz`: `item/armour/headgear/wizard_hat`
- `calca_malha` = `t8_grevas`: `player/legs/leg_armour01`
- `botas_vento` = `t8_botas`: `item/armour/boots_ego1`
- `varinha_rubra` = `t8_varinha`: `item/wand/gem_gold`
- `t1_botas` = `t4_botas`: `item/armour/boots3`
- `t2_botas` = `t6_botas`: `item/armour/boots_ego2`
- `flecha` = `flecha_flamejante`: desenho gerado pelo código, idêntico. `flecha_perfurante` também é quase igual. Falta a ponta de fogo.
- Os 7 **montarias** (`montaria_lobo`, `_javali`, `_lagarto`, `_urso`, `_draco`, `_abissal`, `_rena`) usam o mesmo `misc_horn`. Não se distinguem.

### 2.3 Parecidos (não idênticos)
- `t1_elmo` (Obsidiana) e `t5_elmo` (Eclipse): elmos com espinhos quase iguais.
- `t8_couraca` (Eternidade) e `t8_manto` (Eternidade): ambos dourados de dragão.
- `presa` e `osso`: dois ossos parecidos.
- `arco_longo` e `arco_lunar` usam longbow parecidos.
- `t7_capuz` (Abismo) e `chapeu_mago`: é o mesmo chapéu de mago azul.

### 2.4 Tamanho e corte (célula 32x32)
- Ícones de conteúdo pequeno (maior lado < 20 px): `calca_couro` (12x9), `t6_grevas` (8x14), `t7_grevas` (12x12), anéis (`anel_vigor`, `anel_mana`, `anel_forca`, `anel_vento`, 14 a 19 px), `faca`, `calca_malha`, `t1..t5_grevas`.
- Os desenhos DCSS ocupam a célula toda, então algumas peças (`t7_manto`, `amuleto_*`, `tiara_aurora`) ficam encostadas na borda. Não é corte grave, mas a sombra some na borda.
- Os itens sem desenho DCSS (quests `quest_*`, minérios, barras, peixes, flechas, `biscoito_gengibre`, `picareta`) saem em canvas 64x64 do código, e o cliente os mostra em 32x32. Ficam com outro acabamento e outra escala do que os desenhos DCSS, o que cria inconsistência entre itens lado a lado.

### 2.5 Inconsistência de dados
- `escolhas.json` não tem `picareta` em `itens`, mas `tools/dcss/escolhas.js` mapeia `picareta` para `item/misc/misc_tremorstones` (`ITEM_FIX`). O JSON deve estar desatualizado: rodar `node tools/dcss/escolhas.js` regenera. Não rodei, pois isso escreve no repositório.
- `semDesenho` lista `item:picareta`, `item:peixe*`, `item:minerio*`, `item:barra_*`, `item:flecha*`, `item:biscoito_gengibre`. Esses itens são desenhados pelo código (64 px), não por DCSS. Isso é intencional, mas vale saber.

### 2.6 Brilho de raridade e +N
- Não encontrei moldura de raridade nem brilho para aprimoramento nos ícones. `RV.rarityOf` e `RV.RARITY` aparecem só em textos (`client.js` linhas 1047, 1094, 1122, 1602). Nada é desenhado no slot do inventário com a cor da raridade.
- Os ícones DCSS são recortados direto do atlas (`cut()` em `client/arte-dcss.js` linha 148), sem contorno nem moldura. Os ícones procedurais recebem `outline(0.28)` em `client/arte-hd.js` linha 533 e `outline(0.3)` em `client/sprites.js` linha 865. Isso gera estilo diferente entre os dois grupos.

## 3. Propostas (ordenadas por impacto/esforço)

### 3.1 Trocas de PNG conferidas (baixo esforço, alto impacto) — ver `trocas.json` e `proposta_top.png`
| Chave | Atual | Proposto (existe em /tmp/rltiles) |
|---|---|---|
| `t6_grevas` | `player/legs/metal_gray` | `player/legs/pants_red` |
| `t7_grevas` | `player/legs/metal_green` | `player/legs/pants_black` |
| `t8_grevas` | `player/legs/leg_armour01` (duplicado) | `player/legs/pants_l_white` |
| `t7_arco` | `item/weapon/ranged/triple_crossbow` | `item/weapon/ranged/arbalest3` |
| `t8_arco` | `item/weapon/ranged/triple_crossbow2` | `item/weapon/ranged/arbalest2` (vira besta; ver 4) |
| `escudo_glacial` | `item/armour/shields/kite_shield3` | `item/armour/shields/tower_shield_louise` (azul-gelo) |
| `cetro_gelo` | `item/staff/staff01` | `item/staff/i-staff_cold` (floco de neve) |
| `cetro_glacial` | `item/staff/staff05` | `item/staff/staff-artefact7` (ciano) |
| `amuleto_vigilia` | `item/amulet/sapphire` | `item/amulet/amethyst` |
| `t8_varinha` | `item/wand/gem_gold` (duplicado) | `item/wand/gem_plastic` |
| `pergaminho_caca` | `item/scroll/scroll-brown` | `item/parchment/base_parchment_mid_level` (pergaminho de verdade) |
| `pergaminho_mestre` | `item/scroll/scroll-purple` | `item/parchment/parchment_single_tloc` (roxo com runa) |

Observações sobre as trocas:
- Todos os caminhos foram verificados (existem, 32x32). As grevas são peças do boneco (`player/`), não `item/`; por isso o caminho começa em `player/`.
- Para `i-staff_cold` (ícone de identificação), confirmei visualmente que tem 32x32 e é legível. Pode ficar pequeno demais se o cliente usar outra escala.

### 3.2 Correções de código (médio esforço)
1. **Montarias:** tingir o `misc_horn` por montaria (cor e pelo) no código, ou usar `montaria_*` com cor diferente. Resolve 7 duplicados.
2. **Flechas:** pintar a ponta com cor de fogo (`flecha_flamejante`), veneno (`flecha_perfurante`) e runa (`flecha_runica`). Hoje são iguais.
3. **Raridade no slot:** desenhar moldura de 1 px com `RV.rarityOf(it).c` no inventário, na loja e no chão. Hoje a cor de raridade só aparece em texto.
4. **+N de aprimoramento:** pequena marca (ponto ou brilho) no canto quando `it.ench > 0`. Hoje nada aparece no ícone.
5. **Contorno uniforme:** aplicar `outline` ou uma sombra de 1 px aos ícones DCSS no `cut()`, para igualar aos procedurais. Testar antes em 32px.
6. **Ícones pequenos:** para anéis e calças, ampliar o desenho em 1,3x no `cut()` (ou dar um desenho maior), sem mudar o atlas.

### 3.3 Duplicados sem troca conferida (depende de outros PNGs ou de arte nova)
- `t1_botas` / `t4_botas`, `t2_botas` / `t6_botas`, `t8_botas` / `botas_vento`: o `item/armour/` tem poucos calçados (`boots1..3`, `boots_art1..2`, `boots_ego1..3`). Não há PNG novo que combine. Ver 4.
- `arco_lunar` / `t6_arco`: faltam longbows sem uso.
- `t7_capuz` / `chapeu_mago`: não há outro chapéu de mago em `/tmp/rltiles`.
- `t8_capuz`: `helmet_art3` é um elmo romano. Não encontrei capuz com a mesma silhueta.

### 3.4 Itens sem troca possível (desenho mantido)
- `varinha_raio`, `tiara_aurora`, `mochila`, `escama`, `presa`/`osso`: não achei PNG melhor. `item/misc/misc_sack_inert` tem o mesmo problema.
- `quest_batedor_72_weapon` (besta): o desenho é gerado pelo código, então a correção está no código (desenhar besta).

## 4. Limite da técnica e o que exige arte nova
- Com rltiles, o item fica com 32x32 e a paleta de cada peça. Não há PNG para 8 tiers distintos de cada slot (faltam calçados, capuzes, bestas e pergaminhos de tier). Os duplicados em 2.2 e 3.3 são limite do acervo, não erro de escolha.
- Para ter silhueta própria por tier (por exemplo, capuz e calça de Abismo, mochila, tiara, escama), precisa de arte nova: um desenhista ou um pacote de ícones compatível com licença CC0/CC-BY.
- Raridade, +N e contorno uniforme são código, e não arte. Essas melhorias valem mais por esforço do que as trocas de PNG: resolvem o problema de leitura do inventário inteiro.
- Não usei nada da pasta `UNUSED/` nem arte comercial.

## Arquivos
- Folhas de contato: `/tmp/aud65/itens/folha_00_0.png` a `folha_22_0.png` (por grupo).
- Antes e depois das trocas: `/tmp/aud65/itens/proposta_top.png` (atual à esquerda, proposto à direita, 3x).
- Trocas: `/tmp/aud65/itens/trocas.json` (12 itens).
- Scripts: `/tmp/aud65/itens/scripts/`. Dados: `itens.json` (tabela dos 248 itens) e `render.json` (ícones em data URL).
- Pré-visualização das trocas: renderizei o PNG de `/tmp/rltiles` em 3x com Pillow. O jogo usa o mesmo arquivo como recorte 32x32 do atlas, então o resultado é equivalente, mas não foi validado dentro do jogo.
