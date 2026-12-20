# Auditoria de jogabilidade e progressão — Runavar (branch runavar-v1.63)

Data: 20/12/2026. Servidor de teste local na porta 7301, dados em `/tmp/audA`, comandos de teste ligados.
Nenhum arquivo do repositório foi alterado.

**Como foi feito**
- Jogo no navegador (Playwright + Chromium, gráficos HD):
  - conta nova criada pela tela ("Novato Auditor", Guardião): cadastro, crônica, tutorial, primeira missão, ida aos Campos, 3 min de caça automática;
  - "Teste Casual" (nível 35, Batedor): diário, loja, mercado, viagem até a caça recomendada;
  - "Teste Pro" (nível 200, Arcanista): forja e aprimoramento, diário;
  - "Teste Iniciante" (nível 9): morte para Grakk.
- Simulações no próprio motor (`tests/helpers.js`), com caça automática por 4–5 minutos de jogo em cada mapa, vocação e nível. Os scripts ficaram em `/tmp/audA_run/sim/` e `/tmp/audA_run/py/`:
  - `sim.js`: XP/h, ouro/h, mortes;
  - `side.js`: missões extras;
  - `frag.js`: fragmentos;
  - `final.js`: chefe final;
  - `mine.js`: mineração;
  - `pvp.js`: PvP.
- Prints: `/tmp/auditoria/img/` (ini-*, cas-*, pro-*).

Números de referência das simulações (caça automática, equipamento inicial, salvo indicação):

| Perfil | Mapa | XP/h | Ouro/h | Mortes |
|---|---|---|---|---|
| Guardião nv 1 | Campos de Aurora | 26 mil | 420 | 0 |
| Arcanista nv 1 | Campos de Aurora | 71 mil | 950 | 0 |
| Arcanista nv 3 | Cripta da Chama | 349 mil (nv 3→13 em 5 min) | 4,2 mil | 0 |
| Guardião nv 5 | Abismo andar 1 | 20 mil (12 abates/h) | 130 | 0 |
| Arcanista nv 5 | Abismo andar 1 | 332 mil (192 abates/h) | 3,9 mil | 0 |
| Batedor nv 35 | Catacumbas | 1,16 mi | 33 mil | 0 |
| Batedor nv 35 | Abismo andar 3 | 3,23 mi | 39 mil | 0 |
| Batedor nv 65 | Floresta Lunar | 0,26 mi | 8,7 mil | 0 |
| Batedor nv 65 | Abismo andar 6 | 5,0 mi | 87 mil | 0 |
| Arcanista nv 200 (Astro) | Abismo andar 16 | 20,9 mi | 372 mil | 0 |
| Arcanista nv 200 (varinha inicial e couro) | Abismo andar 16 | 13,5 mi | 244 mil | 0 |

---

## Achados (ordenados por impacto)

### 1. A caça automática faz o chefe não soltar o fragmento da missão principal, sem aviso
- **Gravidade:** alta · **Perfil:** casual/pro
- **Evidência:** `shared/engine.js:463`. Itens `quest` só caem se `!killer.autoHunt`. Teste `sim/frag.js`, Grakk morto por Arcanista nv 40:
  - com caça automática: "Saque de Grakk: 320 moedas" e **0 fragmentos**;
  - sem caça automática: Fragmento do Ferro.
- Nenhuma mensagem explica a diferença. O chefe leva 5 min para voltar, e o diário continua mandando "Derrote Grakk".
- **Correção:**
  - deixar o fragmento cair sempre (ele já é exclusivo da missão); ou
  - desligar a caça automática ao chegar perto de um chefe de missão (`autoHuntTick`, tratar chefes que derrubam `RV.FRAGMENTS`); ou
  - no mínimo, mostrar no saque: "Fragmento não caiu: desligue a Caça automática contra chefes de missão".

### 2. Missões extras não contam abates da caça automática e desligam o ataque automático
- **Gravidade:** alta · **Perfil:** iniciante/casual
- **Evidência:**
  - `engine.js:1146` (`sideKill`): sai se `p.autoHunt && !manualSpell`;
  - `engine.js:222-225` e `1114` (`missionActive`): com qualquer missão extra ativa, `autoTarget` não roda;
  - `engine.js:1177`: aceitar a missão desliga a caça.
- Teste `sim/side.js` com "Ratos no Celeiro" ativa:
  - rato colado ao herói por 5 s sem ataque (alvo 0);
  - com caça automática, 6 abates e a missão em **0/20**;
  - na mesma situação, a tarefa de caça (`task`) contou 3/15.
- O jogo não explica nada disso (busca por "não conta" no cliente e no guia: nada). Para o jogador, "o personagem parou de lutar sozinho e a missão não anda".
- **Correção:**
  - escolher uma regra só, de preferência contar os abates da caça automática para missões `kill` como já acontece com tarefas;
  - se o freio contra robôs for necessário, mostrar no rastreador "Abates da Caça automática não contam: ataque clicando" e um aviso ao aceitar;
  - não desligar `autoTarget` por missão extra ativa.

### 3. "Caça recomendada" manda para mapas com nível de entrada maior que o do jogador
- **Gravidade:** alta · **Perfil:** casual
- **Evidência:** `client/client.js:320` (tabela `HUNT`) contra `shared/data.js:490` (`MAP_LEVEL`):

  | Na tabela `HUNT` | Nível exigido |
  |---|---|
  | 34 → selva_ixtal | 40 |
  | 42 → ermos_cinza | 50 |
  | 48 → floresta_lunar | 66 |
  | 55 → caldeirao | 58 |

  Os níveis 34–37 e 42–57 recebem destino trancado.
- Reproduzido com o Teste Casual (nv 35): Missões → "Caça recomendada: Selva de Ixtal" → Viajar. O herói atravessa 2 mapas e para no barco com "⚠ Selva de Ixtal exige nível 40 (você: 35)". Print `cas-06-caca-recomendada.png`.
- Depois do nível 75 a recomendação fica para sempre nas Ruínas, e o Abismo nunca aparece.
- **Correção:** gerar a recomendação a partir de `RV.MAP_LEVEL` (o maior mapa com `MAP_LEVEL <= nível`, entre as áreas de caça) em vez da tabela fixa, e incluir os andares do Abismo.

### 4. Dois itens diferentes com o mesmo nome "Minério de Ferro"
- **Gravidade:** alta · **Perfil:** casual
- **Evidência:**
  - `minerio` (`shared/data.js`): cai de gnolls e golens, vende por 25, é pedido pela evolução de classe (`data.js:211`) e pela missão "Minério para a Forja";
  - `minerio_ferro` (`shared/sistemas.js:16`): vem da mineração, vende por 0, serve só para barras.
- Quem minera "Minério de Ferro" para a evolução ou para o Borin não progride. Print `pro-02-missoes.png` ("0/10 Minério de Ferro").
- **Correção:** renomear `minerio` para "Minério Bruto" ou "Pedaço de Minério" (ou fazer evolução e missão aceitarem os dois), e na descrição dizer de onde vem.

### 5. O aprimoramento +1 a +20 fica fora de alcance de quase todos
- **Gravidade:** alta · **Perfil:** pro
- **Evidência:**
  - Fragmentos Abissais só caem no andar 41 ou mais (`shared/bestiario.js:174`);
  - o andar 41 exige nível ≈505 (`MAP_LEVEL = L-10`, `L = 15 + 40×12,5`);
  - não existe outra fonte (grep: só `bestiario.js`).
- O nível 200 alcança no máximo o andar 16. A janela Forja → Aprimorar do Pro lista 12 itens com "1 fragmento · chance 100%" e "Você tem 0" (print `pro-01-forja.png`): o principal objetivo de fim de jogo aparece, mas está trancado por ~300 níveis.
- **Correção:**
  - fragmentos com chance baixa a partir do andar 10 (crescendo com o andar), nos chefes de evento e de cada 5 andares, e como recompensa de tarefas de nível alto;
  - limitar o +N pelo andar atingido (ex.: +5 até o andar 20, +10 até o 30), em vez de trancar tudo.

### 6. O Abismo rende 3 a 19 vezes mais que o mundo e torna mapas e missões irrelevantes
- **Gravidade:** alta · **Perfil:** casual/pro
- **Evidência (simulações):**

  | Nível | Mapa do mundo | Abismo |
  |---|---|---|
  | 18 | Vale dos Ventos: 0,79 mi XP/h | andar 2: 2,33 mi |
  | 35 | Catacumbas: 1,16 mi | andar 3: 3,23 mi |
  | 65 | Floresta Lunar: 0,26 mi | andar 6: 5,0 mi |

- O portal do Abismo fica na vila inicial (nível 5).
- **Causas:**
  - monstros gerados com XP ≈ L×6–10;
  - bônus de mapa sempre no teto de +75% (achado 7).
- **Correção:**
  - reduzir a XP dos monstros do Abismo (`bestiario.js`, `criar`) para a média dos mapas de mesmo nível;
  - ou dar aos mapas do mundo bônus por exploração e missões;
  - medir de novo com `sim.js`.

### 7. O bônus de XP do mapa vem da posição na lista, não da dificuldade
- **Gravidade:** média · **Perfil:** todos
- **Evidência:** `shared/data.js:501` (`mapXpBonus = 1 + min(0.75, índice×0.03)`):

  | Mapa | Nível | Bônus |
  |---|---|---|
  | Cripta da Chama | 3 | +75% (máximo) |
  | Covil | 25 | +75% |
  | Recifes | 20 | +21% |
  | Vale dos Ventos | 18 | +39% |
  | Campos | 1 | +3% |

- **Correção:** calcular por `MAP_LEVEL` (ex.: `1 + min(0.75, nível/100)`) ou tirar o bônus.

### 8. O tutorial não guarda o progresso e se contradiz com o rastreador de missão
- **Gravidade:** alta · **Perfil:** iniciante
- **Evidência** (`client/client.js:1497-1516`):
  - `S.tut` fica só na memória: ao entrar de novo, volta ao passo 1 (reproduzido: passos 2 e 3 feitos, relogin, "passo 1 de 6");
  - o passo 2 só termina abrindo um diálogo de NPC: quem já aceitou a missão fica preso nele (`tut6.py`: 60 s nos Campos e ainda "passo 2");
  - depois de aceitar a Missão (passo 2), o rastreador passa a mostrar "Derrote Grakk, nível sugerido 25+" com ⚠ "exige nível 8" e "Viajar até lá" leva à escada trancada (print `ini-09-viajar-minas.png`). Ao mesmo tempo, o tutorial diz "Vá aos Campos de Aurora; a seta dourada e o botão Viajar até lá mostram o caminho". A seta e o botão apontam para outro lugar.
- **Correção:**
  - gravar o passo no servidor (`flag tutStep`);
  - avaliar cada passo pelo estado (`q.main>0` conta como "falou com Teodric");
  - durante o tutorial, fixar o rastreador em "Campos de Aurora";
  - a missão da Coroa só deve aparecer como próximo passo a partir do nível 8 (antes disso, mostrar "Suba ao nível 8 nos Campos e no Bosque").

### 9. A primeira tela empilha quatro instruções ao mesmo tempo
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:** print `ini-04-entrada.png`. Aparecem juntos:
  - o modal "Crônica de Runavar";
  - o tutorial "passo 1";
  - o rastreador "Fale com o Ancião Teodric";
  - o aviso do presente de inverno;
  - o selo "PvP com Marcas" sobre a vila.
- Também: a Crônica diz que os Campos são "zona segura", mas lá há monstros; "segura" ali quer dizer só sem PvP.
- **Correção:**
  - mostrar a crônica, depois o tutorial;
  - esconder o rastreador até o passo 2;
  - dizer "Campos de Aurora: sem combate entre jogadores".

### 10. A caça automática é ensinada no 3º minuto e o jogo passa a jogar sozinho
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:**
  - o passo 6 do tutorial manda ligar a Caça auto;
  - em `hunt.py`, o novato foi do nível 1 ao 6 em 3 min sem nenhum comando (cura e poções automáticas). Mortes simuladas com equipamento inicial: zero do nível 1 ao 12 nos mapas iniciais;
  - multiplicadores de XP no começo: `farmXp 3` (`engine.js:20`) × `LOW_LEVEL_XP 4` (`data.js:486`) = 12×.
- O jogador não aprende a lutar, curar nem mirar e não sente nenhum desafio.
- **Correção:**
  - liberar a Caça auto a partir do nível 8 (ou depois de "A Chama Fria");
  - baixar o multiplicador inicial para 2–3× no total;
  - no tutorial, ensinar a curar (`sana`/F10) e a beber poção.

### 11. A progressão é rápida demais e o conteúdo se esgota em poucas horas
- **Gravidade:** alta · **Perfil:** todos (retenção)
- **Evidência:**
  - curva: nível 80 = 7,9 mi de XP, nível 200 = 129 mi (`data.js:28`);
  - com os ritmos medidos (Abismo: 2–5 mi/h no nível 18–65; 20 mi/h no 200), um jogador chega ao nível 80 (portal do chefe final) em ~2–3 h e ao 200 em ~10 h;
  - no nível 18, o Abismo andar 2 deu 7 níveis em 4 min.
- **Correção:**
  - aplicar o rebalanceamento do achado 6;
  - cortar `LOW_LEVEL_XP` pela metade;
  - colocar metas por nível (missões, chefes, conjuntos) para que cada faixa dure pelo menos 1–2 sessões.

### 12. Recompensas de tarefas, missões extras e eventos não valem o esforço
- **Gravidade:** média · **Perfil:** casual/pro
- **Evidência:**
  - tarefas (`data.js:385`): "40 múmias" no nível 30 paga 20 mil de XP, quando caçar dá ~1,1 mi/h (1,8% de uma hora). "Cavaleiro caído" (nv 72) paga 120 mil, ~2% de uma hora no Abismo;
  - missão extra "O Sono dos Reis" (nv 28): 55 mil;
  - evento Arauto (`sistemas.js:279`): 1500 moedas + 4000+nv×60 de XP (nv 200: 16 mil de XP, ~3 s de caça).
- **Correção:**
  - escalar a XP da recompensa com o nível do jogador (ex.: 15–25 min da XP/h esperada no nível);
  - adicionar itens exclusivos: conjunto de missão, fragmento abissal, título.

### 13. Os chefes de evento nascem em mapas de iniciante
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:**
  - `sistemas.js:264`: `EVENT_MAPS` inclui `campos_aurora` (nv 1) e `bosque_sussurrante` (nv 3);
  - o Arauto tem 9000 de vida, ataque 70 e ondas de 60–110 contra heróis de 150–250 de vida, e o servidor inteiro recebe "Juntem-se!";
  - a lista também tem `deserto_ammar`, que não existe (o certo seria `deserto_kahrsun`): o filtro esconde o erro.
- **Correção:** sortear só entre mapas com `MAP_LEVEL >= 18`, corrigir o id e colocar no anúncio o nível recomendado.

### 14. O equipamento quase não importa no fim de jogo; o Abismo permitido no nível 200 não oferece risco
- **Gravidade:** alta · **Perfil:** pro
- **Evidência:**
  - Arcanista nível 200 com varinha inicial e roupa de couro no andar 16 (o mais fundo permitido): 0 mortes em 5 min e 13,5 mi de XP/h (com equipamento Astro: 20,9 mi/h, 0 mortes);
  - a descrição do andar recomenda "a partir do nível L+25 para Arcanista", com L ≈ 203;
  - o Ritualista nível 200 também não morre.
- **Correção:**
  - deixar os andares acima do nível do jogador perigosos (dano dos monstros proporcional a L: `bestiario.js`, `criar`);
  - permitir descer alguns andares acima do nível com aviso, para que o equipamento faça diferença;
  - revisar o `MAP_LEVEL` do Abismo (`L-10`), que tranca justamente o conteúdo desafiador.

### 15. O chefe final morre sozinho para um Guardião nível 80 em 79 s
- **Gravidade:** média · **Perfil:** casual/pro
- **Evidência:** `sim/final.js`, Nhal'Zur (30.000 de vida):

  | Herói | Resultado |
  |---|---|
  | Guardião nv 80 com conjunto Obsidiana (t1) e poções | vence em 78,8 s sem morrer |
  | Arcanista nv 80 (t1) | morre com o chefe em 65% |
  | Nível 200 | vence em 11 s |

- **Correção:**
  - dar ao Nhal'Zur fases (invocações, `deathBlast`, ondas com aviso) e escalar a vida pelo número de atacantes;
  - igualar o Arcanista: hoje a magia de alvo único rende pouco contra chefes.

### 16. Desequilíbrio entre vocações (Guardião fraco no começo; magos fracos no meio)
- **Gravidade:** média · **Perfil:** iniciante/casual
- **Evidência:**

  | Situação | Resultado |
  |---|---|
  | Nível 1 nos Campos, abates/h | Guardião 324 × Arcanista 756 |
  | Abismo andar 1, nível 5, abates/h | Guardião 12 × Arcanista 192 |
  | Nível 35 nas Catacumbas, XP/h | Guardião 1,59 mi; Batedor 1,16 mi; Arcanista 0,52 mi; Ritualista 0,40 mi |

- O Guardião é a vocação padrão (primeira da lista e do perfil iniciante).
- **Correção:**
  - aumentar o ataque base do Guardião nos níveis 1–15 (`playerAttack`: `0.085*atk*sk`) ou dar `kor vor` no nível 1;
  - varinhas e cetros que crescem com o nível mágico (`dmg` × (1 + ml/50)).

### 17. A barra de atalhos do iniciante começa com magias que ele ainda não pode usar
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:**
  - `client.js:1340` (`defaultHot`): no Guardião nível 1, F1–F4 são Golpe Brutal (nv 10), Redemoinho (nv 8), Abalo Sísmico e Furacão (nv 25);
  - a única cura (Cura Leve) fica no F10;
  - a poção de mana fica no F6 com 0 unidades (print `ini-04-entrada.png`).
- **Correção:** atalhos padrão pelo nível (F1 = Cura Leve, F2 = poção de vida) e as magias aparecendo conforme forem liberadas, com aviso "Nova magia: kor vor (F3)".

### 18. A morte em PvE pode levar a mochila inteira e não diz onde nem por quanto tempo recuperar
- **Gravidade:** média · **Perfil:** casual
- **Evidência:**
  - `engine.js:529-531`: a partir do nível 8, sem bênção, há 10% de chance de perder **a mochila toda** e 5% por peça equipada (≈37% de perder algo);
  - o corpo some em 3 min (`corpseMs`, `engine.js:14`) e qualquer um pode saquear na hora, porque na morte por monstro o dono é 0;
  - o modal de morte (`client.js:162`) não diz onde nem quanto tempo resta, e sempre diz "Volte e recupere o que ficou no seu corpo", mesmo sem perda nenhuma (print `ini-12-morte.png`: "Perdeu 0 de experiência").
- **Correção:**
  - na morte por monstro, perder no máximo 1 item ou só XP;
  - prazo de 10 min e corpo só do dono;
  - modal com mapa, cronômetro e botão "Viajar até o corpo";
  - texto condicional.

### 19. Mineração e forja exigem milhares de cliques e trazem pouca recompensa
- **Gravidade:** média · **Perfil:** casual
- **Evidência:**
  - cada golpe de picareta exige um clique (`sistemas.js`, `useSys`, recarga de 1,5 s);
  - 30 min de cliques sem parar (1200 cliques) dão Mineração 15 e só 23 pratas;
  - Mithril exige Mineração 27 (~4000 cliques) e Obsidiana, Mineração 47;
  - receitas t1 pedem Forja 35 (17 mil de XP de forja, ≈800 barras) e t2, Forja 60, para itens que também caem no Abismo;
  - minérios e barras vendem por 0 no NPC.
- **Correção:**
  - mineração e pesca contínuas (clique uma vez e repete até a mochila encher ou o herói se mover);
  - nível de forja mais rápido (XP = 6 + 3×lvl da receita);
  - preço de venda para barras;
  - receitas exclusivas (por exemplo, sockets/encantos) que não caem do Abismo.

### 20. Um nível 200 mata um nível 8–10 na cidade e na caça de iniciante com pouca punição
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:**
  - Vila de Brasa e quase todos os mapas têm `pvp:'normal'`; só os Campos são `safe`;
  - a Marca desperta no nível 8 (`engine.js:7`), que o novato atinge em <10 min de caça automática;
  - `sim/pvp.js`: Arcanista nv 200 matou um Guardião nv 10 no Pântano em 4,1 s; o agressor ficou só com Marca Branca e 1/3 de frag (dá para repetir 2 vezes por dia sem virar Rubra).
- **Correção:**
  - proteção por diferença de nível fora de "Terra sem Lei" (ex.: não atacar quem tem menos de 50% do seu nível, ou menos de nível 30);
  - cidades `safe`;
  - Bosque e Cripta `safe`.

### 22. As tarefas de caça ficam longe do iniciante; o diário manda para o Bosque
- **Gravidade:** baixa · **Perfil:** iniciante
- **Evidência:** Kaia, que dá as tarefas, só existe no Oásis de Ammar e na Cidadela; o Ermitão fica no Bosque. As tarefas de nível 1 (rato, coelho) são para os Campos.
- **Correção:** um NPC de tarefas na Vila de Brasa (ou o Ermitão também na vila).

### 23. O Abismo andar 1 abre no nível 5 com portal na vila e criaturas de nível ~15
- **Gravidade:** média · **Perfil:** iniciante
- **Evidência:**
  - portal em `vila_brasa (32,29)`, `MAP_LEVEL abismo_1 = 5`;
  - Guardião nv 5: 12 abates/h; Guardião nv 12: 1 morte em 5 min.
- Para o Guardião, é uma armadilha logo na saída do templo.
- **Correção:** entrada do andar 1 no nível 12 ou 15, e aviso no portal com o nível recomendado por vocação.

### 24. Economia frouxa: ouro sobra e quase não há onde gastar
- **Gravidade:** média · **Perfil:** casual/pro
- **Evidência:**
  - nível 35: ~33–44 mil de ouro/h; nível 200: ~370 mil/h;
  - gastos: poção 45–420, bênção 2000, guilda 10.000; o Pergaminho da Caça (+50% de XP por 30 min) custa 400 e acumula tempo (20 pergaminhos = 10 h de bônus por 8 mil);
  - o único gasto grande (aprimorar) está trancado (achado 5);
  - o mercado começa vazio e minérios não vendem.
- **Correção:**
  - pergaminho com preço proporcional ao nível e sem acumular mais que 2 h;
  - gastos úteis: reparo, sockets, casas e baús de guilda, viagem paga, nomes, cosméticos;
  - parte do ouro dos monstros do Abismo trocada por materiais.

### 25. Guildas não dão nenhuma vantagem
- **Gravidade:** baixa · **Perfil:** pro
- **Evidência:** `sistemas.js:236-262`: a guilda tem chat, cargos e guerra de 24 h. Não há banco, bônus, ranking nem missão de guilda, e criar custa 10.000.
- **Correção:** bônus pequeno de XP em grupo da mesma guilda, baú de guilda, ranking semanal de guerras/Abismo com título.

### 26. Na Arena não existe partida marcada nem fila
- **Gravidade:** baixa · **Perfil:** pro
- **Evidência:** a arena é só um mapa com `pvp:'arena'` (`engine.js:511-518`). O placar existe (`arenaResult`), mas não há fila, desafio nem recompensa.
- **Correção:** comando "/desafiar Nome" com contagem regressiva, ranking semanal e título para o topo.

### 27. As vendas do mercado não dão retorno visível a quem compra
- **Gravidade:** baixa · **Perfil:** casual
- **Evidência:** print `cas-05-mercado.png`, "Nenhuma oferta" num servidor novo. Não há ordens de compra nem preço médio.
- **Correção:** histórico de preço por item e ordem de compra ("pago X por Y").

### 28. A evolução de classe pede materiais de nível baixo e rende pouco
- **Gravidade:** baixa · **Perfil:** casual
- **Evidência:**
  - `data.js:211`: no nível 30, pede 12 sedas e 6 peles (de monstros nível 4–6);
  - recompensa: +5 pontos num atributo (≈ 2,5 níveis);
  - o modal aparece a cada login até ser respondido (prints `cas-01`, `pro`).
- **Correção:** pedir algo do nível (ex.: matar o chefe do Covil, materiais do nível 30) e dar uma magia ou passiva exclusiva.

### 29. O chat mostra as chaves `{coroa}`, `{missão}` dos diálogos
- **Gravidade:** baixa · **Perfil:** todos
- **Evidência:** `engine.js:728` (`npcSay`) manda o texto cru para o chat; só a caixa do NPC tira as chaves. Print `ini-07-missao.png`: "Pergunte sobre a {coroa}, a {marca} ou peça uma {missão}."
- **Correção:** `t.replace(/[{}]/g,'')` também na mensagem do chat (ou destacar a palavra no cliente).

### 30. O balão de fala do NPC cobre o próprio NPC e o jogador
- **Gravidade:** baixa · **Perfil:** iniciante
- **Evidência:** print `ini-07-missao.png`: a fala longa de Teodric (6 linhas) cobre o templo, e a mesma fala também aparece na caixa de diálogo e no chat.
- **Correção:** quando a caixa de diálogo estiver aberta, mostrar no balão só a primeira frase, ou nada.

### 31. O guia tem textos confusos ou desatualizados
- **Gravidade:** baixa · **Perfil:** iniciante
- **Evidência:** `data.js:648`:
  - "Cada monstro dá o dobro da experiência de antes" (frase de nota de versão);
  - "Abra Habilidades e clique em +" (os pontos já são distribuídos sozinhos por padrão, `autoPts`);
  - o guia não fala da perda de itens na morte nem que a caça automática não conta para missões extras e fragmentos.
- **Correção:** reescrever os itens 3, 5 e 8 e incluir um item "Caça automática: o que conta e o que não conta".

### 32. A viagem automática leva até a porta trancada sem perguntar
- **Gravidade:** média · **Perfil:** iniciante/casual
- **Evidência:** prints `ini-09` (escada das Minas no nível 1) e `cas-06` (barco para a Selva no nível 35). A viagem gasta 30–60 s e termina num aviso já conhecido.
- **Correção:** em `toggleTravel`, se `RV.mapLevel(destino) > nível`, abrir uma confirmação: "Você precisa do nível X. Quer ir para Y (adequado)?".

### 33. O trono final não tem ataque automático, diferente do resto do jogo
- **Gravidade:** baixa · **Perfil:** casual
- **Evidência:** `isFarmZone` (`engine.js:1348`) exclui `kind:'throne'`. No teste, um herói parado no trono sem alvo morreu repetidas vezes sem revidar (`sim.js` em `trono_eclipse`: 62 mortes em 5 min, sem caça possível).
- **Correção:** permitir `autoTarget` (não a caça) em `throne`, ou avisar na entrada: "Aqui você escolhe o alvo".

### 34. Ninguém avisa quando a mochila enche durante a caça automática
- **Gravidade:** baixa · **Perfil:** casual
- **Evidência:** `overflow` (`engine.js:819`) pergunta "baú ou chão" no meio da caça automática, com janela modal. Na caça longa, o saque vai para o chão até o jogador responder.
- **Correção:** com caça automática ligada, mandar direto ao baú (ou vender o lixo cinza) e avisar só no chat.

### 35. Vida perdida a cada golpe vira spam no registro
- **Gravidade:** baixa · **Perfil:** todos
- **Evidência:** `engine.js:436` gera "Você perdeu N de vida por um ataque de um(a) X" a cada golpe recebido.
- **Correção:** juntar em "Você recebeu N de dano de X nos últimos 5 s", ou só mostrar quando a vida estiver abaixo de 30%.

### 36. A ferramenta de contas de teste entrega ao Pro um equipamento que ele não pode usar
- **Gravidade:** baixa · **Perfil:** pro (ferramenta)
- **Evidência:**
  - `tools/contas-teste.js:17` dá t8 (Eternidade, nível 430) a um herói nível 200;
  - `t8_grevas` é só de Guardião e Batedor;
  - o Pro começa com varinha de brasa e couro;
  - `/nivel` não chama `autoPoints`, então o Casual ficou com 68 pontos parados.
- **Correção:**
  - usar t4 (Astro, nível 200) e itens da vocação;
  - em `/nivel` (`engine.js:687`), chamar `this.autoPoints(p)`.

---

## Top 8 melhorias recomendadas
1. **Caça automática coerente:**
   - fragmentos de chefe caem sempre (achado 1);
   - os abates contam para missões extras como já contam para tarefas, e aceitar uma missão não desliga o ataque automático (achado 2);
   - aviso claro de qualquer exceção.
2. **Corrigir a "Caça recomendada" e a viagem até destinos trancados:** gerar a partir de `MAP_LEVEL`, incluir o Abismo e confirmar antes de viajar para mapa acima do nível (achados 3 e 32).
3. **Tutorial persistente e sem conflito:**
   - salvar o passo no servidor e avaliar pelo estado;
   - durante o tutorial, o rastreador mostra só os Campos;
   - a Coroa só vira objetivo no nível 8;
   - abrir as telas em sequência (achados 8, 9, 17).
4. **Rebalancear o Abismo contra o mundo:**
   - XP dos monstros do Abismo próxima à dos mapas do mesmo nível;
   - bônus de mapa por nível, não por posição na lista;
   - andar 1 a partir do nível 12–15 (achados 6, 7, 23).
5. **Abrir o fim de jogo:**
   - Fragmentos Abissais a partir do andar 10, em chefes e eventos;
   - andares mais fundos perigosos o bastante para o equipamento importar;
   - Nhal'Zur com fases (achados 5, 14, 15).
6. **Desambiguar "Minério de Ferro" e tornar mineração e forja contínuas e viáveis** (achados 4 e 19).
7. **Ritmo e recompensas:**
   - reduzir o multiplicador de XP inicial e liberar a caça automática a partir do nível 8;
   - recompensas de tarefas, missões e eventos proporcionais ao nível;
   - gastos de ouro úteis (achados 10, 11, 12, 24).
8. **Morte e PvP mais justos para quem está começando:**
   - morte por monstro sem perder a mochila inteira;
   - modal com local, cronômetro e "Viajar até o corpo";
   - proteção por diferença de nível e cidades e mapas iniciais sem PvP;
   - eventos fora dos mapas de iniciante (achados 13, 18, 20).
