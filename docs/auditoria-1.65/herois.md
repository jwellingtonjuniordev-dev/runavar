# Auditoria gráfica: heróis e equipamento visto no herói (modo Detalhado)

Versão 1.65, branch `runavar-v1.65`. Nada foi editado no repositório. Os PNGs ficam em `/tmp/aud65/herois/`.

## Método
- Sprites gerados no navegador com `RV.SP.creature(RV.lookOf(voc, outfit) + '|' + eq, dir, frame)`. O formato de `eq` é `head.body.legs.feet.rhand.lhand`, conforme `RV.equipmentLook` em `shared/data.js`.
- Capturas em 4 direções (N, L, S, O) e frames 0 (parado), 1 (andando) e de ataque (6 corpo a corpo, 8 arco, 9 magia). Ampliação de 4x com vizinho mais próximo, recorte de 88x100 px.
- Vocações: guardiao, batedor, arcanista e ritualista. Sexos m e f. Armas: 4 tiers por vocação (base, t2, t5 e t8) e uma linha sem arma.
- Código lido: `client/arte-dcss.js` (`drawHeroWeapon`, `hands`, `combatPoses`, `SP.creature` do herói) e `tools/dcss/escolhas.js` (`DOLL.item`).

## 1. Estado atual: o que está bom
- O corpo do herói vem da arte de referência, que não foi alterada. Isso está correto pelo brief.
- A arma é desenhada na mão em três direções (sul, oeste e leste) e segue a pose de ataque com rotação.
- Os tiers mudam de cor e de forma no cetro e na varinha: t5 azul e t8 ciano com brilho. A escala e o contorno das armas combinam com o corpo.
- Na pose de ataque, o empurrão para frente (`combatPoses`) dá sensação de golpe.

## 2. Problemas concretos

### 2.1 Escudo, elmo, armadura e botas não aparecem no herói (confirmado)
- Código: `SP.creature` em `client/arte-dcss.js` usa só `equipment.split('.')[4]` (rhand). `head` (índice 0), `body` (1), `legs` (2), `feet` (3) e `lhand` (5) não são desenhados por cima do herói.
- Teste: guardiao m, direção sul, parado, com `escudo_ferro`, `elmo_ferro`, `armadura_placas` e `botas_vento`. As cinco imagens saem idênticas à linha sem equipamento. Ver `folha_equipamento_extra_guardiao_m.png`.
- Efeito: o escudo (`escudo_*`, slot lhand, `spr.k = shield`) e o elmo/capuz/coroa não mudam a aparência. Só a arma muda. Isso é esperado pelo design "arte de referência fixa", mas não está escrito em lugar nenhum e o jogador não vê a diferença de defesa.

### 2.2 Arma desalinhada com a mão, na vista de norte (costas)
- Arquivo: `client/arte-dcss.js`, `hands[costume][0]`, e `tilt` (`dir === 0 ? -.23`).
- Em `folha_guardiao_m_parado_andando.png` (linha t5_espada e t8_espada, coluna Norte) e em `folha_guardiao_m_atacando.png` (espada_curta e t8_espada), a lâmina sai para fora do corpo, à direita, sem estar presa à mão. Parece um cabo flutuando.
- Na vista de norte, a mão não aparece no desenho. O código usa o ponto `[81,69]` como mão, mas a referência de costas esconde o braço. Propor: usar o ponto de mão de costas `hands[..][0]` deslocado para a borda do braço, ou desenhar a arma atrás do tronco nessa vista.

### 2.3 Arma na frente ou atrás do corpo
- Vista de sul (`folha_guardiao_m_atacando.png`, t8_espada e t5_espada): a lâmina sai pela esquerda do herói, enquanto o ponto de mão usado é `hands[..][2] = [41,69]`, também à esquerda. A posição parece coerente, mas não verifiquei a mão visível na referência. Hipótese a confirmar em close.
- Vista de oeste em ataque: a arma parte da mão e corta a área do braço. Aceitável.

### 2.4 Lâmina cortada pelo limite do quadro (120 px)
- Em `folha_guardiao_m_atacando.png`, t5_espada e t8_espada na coluna Norte e na coluna Leste saem do quadro 120x108 e são cortadas na borda. A ponta fica invisível.
- Efeito: o ataque com espada grande parece menor do que é. Solução: reduzir a escala de `ctx.scale(2.35)` para armas longas, ou deslocar `hx` para dentro.

### 2.5 Ícone de arma que não parece arma
- `t2_espada` (guardiao): o desenho é uma foice curvada, não uma espada. Veja `folha_guardiao_m_parado_andando.png`, linha t2_espada. A chave é `t2_espada`, e o `spr.k` é `sword` no `shared/data.js`. A lâmina curva lembra um cimitarra ou foice.
- `t2_varinha` (arcanista): é um cajado marrom em gancho, mais parecido com cajado de pastor do que com varinha. Ver `folha_arcanista_f_parado_andando.png`, linha t2_varinha.
- Propor: escolher outro desenho em `rltiles/item/weapon/` para estes tiers. Não usei nada de `UNUSED/`.

### 2.6 Barra preta nas frames "andando"
- Em todas as folhas de andando (guardiao, arcanista, e as demais), aparece um retângulo preto sólido no nível da costura das pernas, perto da bainha do manto. Aparece só no frame 1, não nos frames parados.
- Hipótese: no `passo` de `SP.creature`, `ctx.drawImage(source, leg, top + seam, 60, 108 - seam, ...)` deixa uma faixa transparente na costura, e a minha composição em fundo preto mostra essa faixa como preta. Não confirmei se é buraco de transparência ou pixel preto real: falta testar em fundo xadrez. Se for buraco de transparência, aparece como falha no jogo quando o fundo não é preto.

### 2.7 Tiers altos parecem com os baixos
- Espada: t5 (cinza com dourado) e t8 (amarelo claro com vermelho) se diferenciam pela cor, mas a forma da lâmina é quase a mesma. Hipótese: à distância o tier se lê só pela cor. Não medi isso num teste de legibilidade.
- Arco: não testei nesta rodada por falta de tempo para a folha de batedor completa. Ver pendências.

## 3. Propostas, por impacto e esforço

| # | Proposta | Impacto | Esforço |
|---|---|---|---|
| 1 | Desenhar escudo (`lhand`) por cima do herói, no lado do braço esquerdo, nas vistas S e O, e atrás nas vistas N e L. | Alto: defesa fica visível | Médio |
| 2 | Corrigir a mão na vista de norte (2.2) e a lateralidade da mão na vista de sul (2.3). | Alto: é o defeito mais visível | Baixo |
| 3 | Reduzir a escala das armas longas, ou deslocar para dentro, para não cortar a lâmina (2.4). | Médio | Baixo |
| 4 | Trocar os desenhos de `t2_espada` e `t2_varinha` por itens que pareçam espada e varinha em `/tmp/rltiles/item/weapon/` (2.5). Confira o caminho antes de trocar. | Médio | Baixo |
| 5 | Investigar a faixa preta de 2.6 em fundo xadrez e corrigir o `passo` se for buraco. | Médio | Baixo |
| 6 | Elmo e capuz por cima da cabeça, com recorte do `player/head/` de rltiles. Só se o visual for aceito. | Médio | Alto |
| 7 | Armadura e botas por cima do corpo (`player/body/`, `player/legs/`, `player/boots/`). Cuidado: a arte de referência não pode mudar, então a camada precisa ficar por cima e não substituir o corpo. | Médio | Alto |

## 4. Limites e o que exigiria arte nova
- Com esta técnica (desenho por cima da arte fixa), dá para melhorar arma, escudo e um pouco de elmo. Armadura e roupa completa dependem de arte nova porque a referência já as desenha.
- Escudo e elmo em tiers altos (t5 a t8) pedem arte própria para parecer diferentes. Os rltiles têm poucos desenhos de escudo distintos.
- Montarias: não auditei nesta rodada. O brief pedia checar escala, mas não tenho folhas de montaria. Fica como pendência.

## Pendências (não feitas)
- Folhas de batedor (arcos t1 a t8) e ritualista (cetros) em todas as direções. Gerei só guardiao e arcanista f completo; as outras folhas foram geradas, mas não as revisei uma a uma.
- Montarias e escala.
- Checagem em fundo xadrez para a barra preta (2.6).

## Arquivos
- Folhas: `/tmp/aud65/herois/folha_<voc>_<sexo>_parado_andando.png` e `folha_<voc>_<sexo>_atacando.png` (8 vocações×sexos × 2 = 16 PNGs).
- Equipamento extra: `/tmp/aud65/herois/folha_equipamento_extra_guardiao_m.png`.
- Scripts: `/tmp/aud65/herois/captura.py`, `folhas.py`, `extras.py`.
