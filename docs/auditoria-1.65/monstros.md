# Auditoria gráfica: monstros, chefes e NPCs (modo Detalhado)

Versão 1.65, branch `runavar-v1.65`. Só leitura no repositório. Tudo o que foi gerado está em `/tmp/aud65/monstros/`.

## 0. Como o levantamento foi feito

- Sprites exportados no navegador com `RV.SP.creature('m:'+chave, 2, 0)`, via `captura.py`. Dados em `raw/lista.json` (540 criaturas: 81 fixas de `RV.MONSTERS` e 459 do Abismo, com 8 chefes de andar em 5/10/…/40).
- Os andares 1 a 40 foram gerados no carregamento (`shared/bestiario.js`, linha 210). Não precisou de `RV.abismoAte`.
- Folhas em 3x com vizinho mais próximo, feitas por `folhas.py`. Os chefes saem em 3x com célula maior.
- Mapeamento conferido em `assets/dcss/escolhas.json` ('criaturas'): todas as 540 chaves têm arquivo e todos os caminhos existem em `/tmp/rltiles`.
- A tintura por elemento (`monsterColor`) foi replicada em Python para o teste em `tint_elementos.png`. A fórmula vem de `client/arte-dcss.js`, linhas 333-350. Não é captura direta do jogo.

## 1. Estado atual: o que está bom

- O mapeamento é total: nenhuma criatura cai no desenho próprio do jogo. Os 540 tipos têm desenho do rltiles.
- Quase todos os monstros fixos casam com o nome: Lobo, Javali, Cobra, Serpente Marinha, Guerreiro Glacial, Dragão Ancestral, Golem de Cristal, Vigia, Velthar, Akhet, Grakk, Morvena, Selenyth, Nhal'Zur e Ixquema estão bem.
- Os chefes fixos de `boss_*` têm poses de ataque próprias (6 de 11, ver 3.4), e o tamanho 64px deixa a diferença de escala clara.
- A tintura por elemento existe e aparece bem em desenhos claros: gelo fica azul, energia roxa, terra verde (`tint_elementos.png`).

## 2. Problemas concretos

Chave em negrito = `RV.MONSTERS` (fixa). Família = `fam` do bestiário.

### 2.1 Desenho que não combina com o nome
| Chave | Nome | Desenho atual (`escolhas.json`) | Problema |
|---|---|---|---|
| `escaravelho` | Escaravelho Sagrado | `mon/animals/goliath_beetle` | O desenho é um caranguejo vermelho de patas longas, não um besouro (`candidatos_mon2.png`). |
| `jaguar` | Jaguar | `mon/animals/hell_hound` | É um cão infernal; é igual ao de `cao_infernal` e ao de `Felino` do Abismo. |
| `brutamontes` | Brutamontes da Neve | `mon/humanoids/ogre` | Ogro rosa, sem nada de neve. |
| `cobra_venenosa` | Jararaca Rubra | `mon/animals/black_mamba` | Desenho azul-preto, não vermelho. |
| `pirata_atirador` | Pirata Atirador | `mon/humanoids/...kobold_brigand` | É um kobold, não um pirata arqueiro. |
| `urso` | Urso Pardo | `mon/animals/black_bear` | Desenho cinza-preto; "pardo" pede tom marrom. Resolve com tintura (3.2). |
| `rato` | Rato da Brasa | `mon/animals/rat` | Nome de fogo, sem nenhum elemento visível. Resolve com tintura (3.2). |
| `fada_sombria` | Fada Sombria | `mon/holy/cherub` | É um anjo gordinho de cor clara, lido como "sagrado", não como sombrio. |
| `ab35_chefe` (gerado) | Draco Imortal Voraz | `mon/animals/raven` | **Chefe de dragão com desenho de corvo.** Causa: em `monFile`, o nome "Ravenous" casa com a base "Raven", porque a busca é só por substring (`' '+b`, sem limite de palavra). "Draco" não tem base própria em `BASE_POOL`, então o corvo sobra. |

### 2.2 Muitas criaturas, um só desenho, sem variação
- As 459 criaturas do Abismo usam **113 desenhos**. Para as 245 de elemento `phys` (sem tintura), há só **94 desenhos** diferentes. Ou seja, "Escorpião Voraz" e "Escorpião Cruel" são pixel a pixel iguais. O mesmo vale para "Toupeira Feroz" e "Toupeira Voraz" (`quokka`), "Ossudo Selvagem" e "Ossudo Feroz" (`bone_dragon`), e os três "Boneco de Neve Furioso" (`ice_beast`).
- Causa: quando existe arquivo, `SP.creature` usa só o desenho e o elemento (`arte-dcss.js`, linhas 464-510). A paleta da família (`spr.c`, `fam.spr(pal, el)`) é calculada e não é usada. Ou seja, a cor própria de cada criatura se perde.
- Desenhos mais repetidos no Abismo: `emperor_scorpion` (13), `deep_elf_demonologist` (13), `scorpion` (11), `bone_dragon` (11), `treant` (10), `human3` (10), `shadow_wraith` (10).
- Regra de família com desenho sem sentido: a família `draco` usa `lindwurm` e `mongrel_wurm` para "Wyvern" e "Serpe Alada". São serpentes sem asas (`candidatos_mon2.png`). O `wyvern` com asas existe e não é usado nessas famílias.

### 2.3 Chefes que não parecem chefes
- **Elemento:** todos os 8 chefes do Abismo são `phys`. Causa: `criar(k, 0, …, true)` em `shared/bestiario.js`, linha 170. Com `i=0`, a expressão `i % 3 === 0 ? 'phys' : …` sempre dá `phys`. Por isso o chefe nunca tem cor de elemento (`folha_chefes.png`).
- **Aura:** os chefes do Abismo não têm halo nem poses. Os fixos têm poses só em 6 de 11 (`bossPalettes` em `arte-dcss.js`, linha 351). Faltam `boss_grakk`, `boss_vorrak`, `boss_selenyth`, `boss_velthar` e `boss_vigia`. No modo Clássico já existe halo de chefe (`client/sprites.js`, linha 600 e `auraDe`, linha 602), que o modo Detalhado não usa.
- **Tamanho:** chefes são `spr.big` (64px), e o Abismo ainda cria `big` em 18% das famílias de corpo grande. Visualmente o tamanho ajuda, mas sem aura o chefe fica igual a um monstro grande.

### 2.4 Elemento que não aparece
- A tintura é suave: o deslocamento médio é de 3 a 12 níveis por canal (dados das 25-29 pares por elemento). Em desenhos escuros ou já coloridos o efeito some. Fogo em "Rato da Brasa" fica marrom-rosado; sagrado e terra quase iguais ao físico (`tint_elementos.png`).
- Veneno/morte e energia são pouco distintos: "Lacrau Maldito" (`death`) é quase igual ao "Escorpião" físico.

### 2.5 Animação
- Monstros do Abismo só têm passo (`passo`) e a variação de `stride`. Não há pose de ataque, de conjuração nem de morte. Os chefes fixos (6) têm pose; os do Abismo (8) não têm.
- Para `ghost`/`wing` há subida no passo. Para o resto não há animação de respiração ou idle.

### 2.6 Outros
- Textos: "Tatu-Pedra Pétreo" aparece em inglês como "Stone Stone Armadillo" (`BASE_EN` + qualidade). Só o nome em inglês, mas é visível em outras línguas.
- Eventos: `ladrao_presentes_0/1/2` e `boneco_neve_0/1/2` usam desenhos iguais em grupo. Não é erro, mas o grupo parece cópia.
- "Sentinela de Sal" (`guardiao_tumba`) usa `guardian_mummy`. O nome e o desenho não batem bem, mas é aceitável como guardião.

## 3. Propostas, da de maior impacto/menor esforço para a de maior esforço

### 3.1 Código (sem arte nova)
1. **Corrigir o elemento dos chefes** (`shared/bestiario.js`, linha 135-139): para `boss` escolher de `tema.el` sem depender de `i`, por exemplo `pick(tema.el)`, ou fixar um elemento do tema. Impacto alto, esforço mínimo.
2. **Corrigir a busca de base** (`tools/dcss/escolhas.js`, `monFile`): casar por palavra inteira (regex `\b`) e preferir a base mais longa. Com isso "Ravenous" não puxa "Raven", e "Draco" passa a casar com `Drake`. Afeta `ab35_chefe`. Depois de rodar `node tools/dcss/escolhas.js`, conferir o total de 540.
3. **Variação por criatura**: aplicar matiz e brilho por `hash(chave)` (rotação de ±20 a 30 graus, por exemplo) sobre o desenho. Assim criaturas de um mesmo desenho ficam distintas sem arte nova. Usar `spr.c` (a paleta que já existe) como base da variação, pois hoje ela é calculada e não usada.
4. **Halo para chefes no HD**: reaproveitar a lógica `auraDe` do Clássico (`client/sprites.js`, linha 602) para desenhar um brilho na cor do elemento atrás de todo `m.boss` em `SP.creature`. Vale para os 8 do Abismo e para os 11 fixos.
5. **Poses para os 8 chefes do Abismo e para os 5 fixos que faltam**: usar um dos padrões que já existem (`bossPose`) com as cores do elemento.
6. **Tintura mais forte para desenhos escuros**: trocar a mistura de 32% por um `overlay`/`screen` com a cor do elemento, ou adicionar um contorno na cor do elemento. Testar com `tint_elementos.png`.
7. **Animação de respiração** (oscilação de 1 pixel no idle) para todos os monstros, com `frame` já disponível.

### 3.2 Trocas de desenho (com caminho conferido em /tmp/rltiles)
Em `trocas.json`. Os caminhos existem e foram conferidos visualmente:
- `escaravelho` → `mon/animals/bombardier_beetle` (besouro azul; melhor que `goliath_beetle`).
- `aracnideo` (família) → `mon/animals/bombardier_beetle`, `mon/animals/orb_spider`, `mon/animals/wolf_spider`, `mon/animals/boulder_beetle`.
- `brutamontes` → `mon/humanoids/giants/frost_giant` (gigante de gelo; combina com "da Neve").
- `cobra_venenosa` (Jararaca Rubra) → `mon/animals/water_moccasin` (marrom-avermelhado; mais próximo de uma jararaca).
- `pirata_atirador` → `mon/humanoids/elves/deep_elf_archer` (arqueiro).
- `jaguar` → `mon/animals/hound` (sem felino no rltiles; é o canino mais próximo, ver 4).
- `draco` (família) → `mon/dragons/wyvern`, `mon/dragons/swamp_drake`, `mon/dragons/rime_drake`, `mon/dragons/fire_dragon` (tira as serpentes sem asas).
- `ab35_chefe` (chave gerada) → `mon/dragons/death_drake`, `mon/dragons/swamp_drake`. Gerada, então só vale depois da correção 3.1.2.
- Para `urso` e `rato`, não troque o desenho: aplique a tintura marrom ao `black_bear` e o fogo ao `rat` (3.1.3 e 3.1.6).

Rejeitados depois de conferir: `mon/animals/orange_rat` (é um rato, mas escuro e com brilho roxo; ok para fogo, pouco legível), `mon/animals/boulder_beetle` (é um besouro cinza espinhoso, fraco), `mon/animals/quokka_lord_of_skulls` (é quase igual ao `quokka`; não separa "Rei" de "Toupeira"), `mon/animals/polar_bear` (urso branco, sem relação com "Urso Pardo").

### 3.3 Esforço maior
- Um desenho próprio de feiticeiro/gelo, de fada sombria e de jaguar. Exigiria arte nova, fora do rltiles.

## 4. Limite do que dá para melhorar com essa técnica
- O rltiles tem 1.696 PNGs de monstro, com poucos felinos, fadas e rostos variados. Para "Jaguar", "Fada Sombria" e "Urso Pardo" não há desenho correto. Só há como aproximar.
- 113 desenhos para 459 criaturas é o teto: sem arte nova, a variedade vem de tintura, matiz e halo (3.1.3 a 3.1.6), não de desenhos novos.
- Chefes do Abismo precisam de halo e pose por código (3.1.4 e 3.1.5): o desenho de base continua o mesmo.
- Arte nova exigiria um pacote com felinos, fadas, besouros, neve e os chefes do Abismo. A licença CC0 do rltiles continua valendo para o que vier dele, mas nada fora dele pode entrar.

## 5. Arquivos
- `folha_fixos_1.png`, `folha_fixos_2.png`: os 81 monstros fixos, com chave e desenho atual.
- `folha_abismo_familias.png`: 3 criaturas de cada uma das 16 famílias (sorteio fixo, semente 65).
- `folha_chefes.png`: os 8 chefes do Abismo e os 14 fixos de chefe/evento (3x).
- `candidatos_mon2.png`, `candidatos_mon.png`: candidatos de troca conferidos.
- `tint_elementos.png`: a mesma criatura nos 6 elementos e no físico (replicação da fórmula).
- `ratos.png`: comparação de ratos e toupeiras.
- `raw/sprites/*.png`: os 540 sprites brutos (32px ou 64px). `raw/lista.json`: metadados.
- `captura.py` e `folhas.py`: scripts de captura e de montagem.
- `trocas.json`: `{chave ou família: [caminhos em /tmp/rltiles]}`. Chave de `RV.MONSTERS`: `escaravelho`, `brutamontes`, `cobra_venenosa`, `pirata_atirador`, `jaguar`. Família do bestiário: `aracnideo`, `draco`. Chave gerada: `ab35_chefe`.
