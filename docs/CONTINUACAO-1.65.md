# Continuação do Runavar após a 1.65 (gráficos detalhados)

## Antes de começar

- Atualize as referências remotas.
- Confira o último PR integrado à `main` e os PRs abertos:
  - a 1.65 saiu da 1.64, que saiu da 1.63, então o PR da 1.65 traz as três (#55, #56);
  - o #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue:
- o PR (branch `runavar-vX.Y`; o merge é do dono);
- a comparação visual (artefato https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9; imagens novas em `img/v<versão>/`);
- um prompt de continuação como este.

## Como a 1.65 foi feita

O dono pediu de 5 a 8 subagentes: Haiku para auditar, Sonnet como dev sênior e Opus orquestrando.
- 4 auditores Haiku cobriram heróis, itens, monstros e mapas. Os relatórios estão em `docs/auditoria-1.65/`.
- 2 devs Sonnet trabalharam em worktrees separadas:
  - escolhas de arte e atlas (`tools/dcss/*`, `assets/dcss/*`, `shared/bestiario.js`);
  - código de desenho (`client/arte-dcss.js`, `client/arte-hd.js`).
- O orquestrador juntou, testou e recusou o que piorou o visual.
- Os auditores Haiku erram às vezes. Exemplo: disseram que não havia moldura de raridade, e havia. Confira sempre no código.

## O que entrou

- **Herói:**
  - Escudo (`lhand`) desenhado nas 4 direções.
  - Lâminas longas reduzidas para caber no quadro.
  - Corrigido o buraco de 3 px nas pernas ao andar.
  - Funções de desenho do herói separadas em `arte-dcss.js`.
- **Ícones:**
  - 31 trocas em `tools/dcss/escolhas.js`.
  - Contorno de 1 px nos DCSS.
  - "+N" nos aprimorados (`itemEl` em `client.js`, classe `.slot b.up`).
- **Monstros:**
  - `monFile` casa o nome por palavra inteira.
  - 191 desenhos distintos no Abismo, antes 113.
  - Matiz por hash nas criaturas do Abismo que dividem desenho.
  - Tintura por elemento mais forte.
  - Halo de chefe (`SP.bossAura`) e respiração (`SP.breath`), os dois desligados em `S.lowFx`.
- **Bestiário:** o chefe de andar usa o elemento do tema. As 451 criaturas comuns ficaram idênticas; só os 8 chefes mudaram de nome, elemento e magias.
- **Mapas:**
  - `SP.wallArt(k, x, y)` aceita uma lista de variações em `escolhas.paredes`.
  - Paredes DCSS de arenito e cristal.
  - Chão DCSS só na cinza (`ash`).
  - Objetos DCSS para portal, portal selado, estalactite, estalagmite e túmulo.
- **Atlas:**
  - `atlas.py` aceita variantes de cor no sufixo `~h..s..v..`, para o mesmo desenho CC0 com outro tom.
  - Atlas com 627 KB.
  - `dist` com cerca de 2357 KB.

## Testado e recusado (não refazer sem motivo novo)

- **Chão DCSS de gelo, lama, pântano, cripta, cristal e arenito:** saturado ou quadriculado, e perde as bordas arredondadas do chão do jogo.
- **"Pena" translúcida nas transições de terreno:** virou quadrados visíveis. O código foi removido.
- **Escadas e buraco DCSS:** pareciam uma caixa preta no chão aberto.
- **Elmo e capuz por cima do herói:** exigiria 32 pontos de ancoragem e brigaria com o cabelo da referência.

## Pendências (ordem sugerida)

### Precisam de decisão do dono

1. **Arte nova.** O teto da biblioteca livre está perto. Pedem desenho novo: armaduras e elmos no herói, tiers altos bem diferentes, jaguar, fada sombria, urso, e objetos de cidade (tocha, poste, bigorna, barril, mesa, cama, estante, braseiro, placa, barco). O caminho é encomendar a um artista ou usar pacotes CC0 ou CC-BY que o dono aprove. Nunca arte de Tibia, Lootera ou de jogo comercial.
2. Casas e estandartes de guilda pagos, e visuais vendidos por ouro (ver CONTINUACAO-1.64).
3. Sistema VIP, etapa 1 (plano em https://claude.ai/artifact/3vLc1HMJgpv2FWUUKMh2YH).

### Técnicas

1. Poses de ataque para os 8 chefes do Abismo e para os 5 chefes fixos que não têm.
2. No leste, o escudo fica quase todo atrás do corpo; estudar um deslocamento.
3. Ícones `quest_*` e minérios/peixes/flechas continuam no desenho do código. Melhorar o desenho procedural da besta (`quest_batedor_72_weapon`).
4. Pendências das versões anteriores: Minério de Ferro duplicado, barra de atalhos do iniciante, celular (folha inferior, HUD), segurança (bloqueio por conta, scrypt assíncrono, CSP/HSTS, endpoints de push, fsync, meta), duas sessões na mesma conta, PNGs embutidos em base64.

## Como validar

- `node build.js`, depois `npm test` (126 testes) e `tools/e2e.py` (porta 7171).
- **Arte:** baixe rltiles na revisão 852fe7f (`git clone --filter=blob:none --no-checkout https://github.com/crawl/crawl`, sparse-checkout `crawl-ref/source/rltiles`, checkout 852fe7fb8598569440e76e212df390a92d4f42bb). Depois rode `node tools/dcss/escolhas.js && python3 tools/dcss/atlas.py <rltiles> && node build.js`. Nada da pasta `UNUSED/`.
- **Comparação:** `python3 tools/comparar_graficos.py http://localhost:<antes> http://localhost:<depois> <pasta>`, com dois servidores em modo de teste. Para não esbarrar no limite de cadastros, use `"registerPerHour": 200` no config de teste. Sempre olhe as capturas antes de aceitar uma troca.
- O servidor guarda o `dist` na memória: reinicie-o a cada build. Pare só os processos que você mesmo iniciou.

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
