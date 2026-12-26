# Como se joga

## Controles

| Ação | Como |
|---|---|
| Andar | Setas ou teclado numérico (diagonais 7/9/1/3); clique no chão ou no minimapa |
| Virar sem andar | Ctrl + seta |
| Atacar | Clique na criatura ou na lista de Batalha; Tab alterna alvos; Esc cancela |
| Abrir / usar | Clique em corpos que brilham; botão direito em baús, depósitos, placas, escadas e altar |
| Olhar | Shift + clique |
| Itens | Clique na mochila para usar/equipar; arraste entre mochila, equipamento, corpo e depósito |
| Magias | Digite as palavras (ex.: `sana`) ou use F1–F12 (botão direito no atalho para trocar) |
| NPCs | Chegue perto e diga `oi`; depois `trocar`, `missão`, `tarefa`, `abençoar`, `redistribuir`, `tchau` |
| Mensagem privada | `*Nome* texto` |
| Comandos | `/online`, `/frags`, `/ajuda` |

## Por onde o herói passa
Heróis atravessam a natureza: árvores, arbustos, pedregulhos, cactos, cristais, estalagmites, pingentes de gelo e rochas de lava. Monstros não: ficam presos por eles. Paredes, construções e móveis, água, lava e a borda do mapa bloqueiam todo mundo. Quando o herói passa atrás de uma árvore, ela fica meio transparente.

## Contas e personagens
Cada conta guarda até 5 personagens (`maxCharsPerAccount` no `config.json`). Depois de entrar com conta e senha, escolha o personagem na lista ou crie outro. Sair do jogo volta para a lista sem pedir a senha de novo por 30 minutos naquela aba. Personagens criados antes das contas viram conta na primeira entrada (nome do personagem como conta, mesma senha).

## Começo em grupo: A Chama Fria
Na praça da Vila de Brasa, a Irmã Lucena oferece **A Chama Fria** a partir do nível 3 (piso 1: nível 3; piso 2: nível 4). Etapas:

1. Desça pela escada perto do centro da vila até a **Cripta da Chama Velha** (andar -1).
2. Derrote 6 Acólitos Cinzentos.
3. Desça ao piso 2 (andar -2).
4. Derrote o **Guardião Oco**.
5. Volte à Irmã Lucena.

Em grupo, as mortes de quem está por perto contam para todos.

## Comportamento dos monstros
- **Perseguir**: a maioria vem até você.
- **Manter distância**: arqueiros e conjuradores recuam para atirar.
- **Fugir**: Acólitos e outros monstros fracos correm quando ficam com pouca vida.
- **Preparar ataque**: antes de um golpe especial, o monstro mostra "!", grita o golpe e o chão atingido fica vermelho. Saia de cima antes de acabar o tempo.

## Andares (Z)
Cada mapa tem um andar: 0 na superfície e números negativos abaixo da terra. A posição salva é mapa + X, Y e Z, e o andar aparece embaixo do minimapa.

## Itens por vocação
Armas e armaduras servem só para a vocação certa: Guardião (espadas, machados, maças, escudos), Batedor (arcos, bestas, lanças, flechas), Arcanista (varinhas, chapéu e manto arcanos), Ritualista (cetros, tiara e túnica). Armaduras pesadas (ferro, malha e placas) servem para Guardiões e Batedores. Anéis, amuletos e roupas de couro servem para todos. Passe o mouse ou toque num item para ver o que ele dá; ▲/▼ comparam com o equipado.

## Cura, área e controle
Só a Ritualista cura (a si mesma, o aliado do grupo selecionado ou o grupo inteiro com sana grex). Guardiões gastam metade da mana em magias de área e regeneram vida mais rápido. Magias de área miram no grupo de inimigos mais cheio. Arcanistas e Batedores têm magias de lentidão e de atordoar.

## Vocações e magias

| Vocação | Estilo | Magias |
|---|---|---|
| Guardião | Corpo a corpo, muita vida | `kor sana` (8), `kor ash` (10), `kor vor` (15) |
| Batedor | Arco, besta, lança | `sagitta` (10), `sagitta vor` (20) |
| Arcanista | Varinhas, fogo e raio | `ignis` (8), `fulgor` (12), `ignis vor` (18), `cinis vor` (35) |
| Ritualista | Cetros, gelo e cura | `ignis` (8), `gelu` (12), `gelu vor` (22), `sana kor` (20), `sana orbis` (28) |
| Todas | — | `sana` (1), `lux` (1), `vento ash` (14); `sana vel` (11) para todas menos Guardião |

O número é o nível mínimo. O Grimório (botão Magias) mostra mana e nível de cada uma.

## Personagem masculino ou feminino

Na criação (no jogo ou no site) escolha **Masculino** ou **Feminino**. As personagens femininas têm cabelo longo, rosto próprio e, no Guardião e no Batedor, saia por cima das calças. A vocação, as magias e os atributos são os mesmos.

## Pontos de atributo

Cada nível dá **2 pontos** para gastar na janela **Habilidades**:

| Atributo | Por ponto |
|---|---|
| Vigor | +8 de vida máxima |
| Espírito | +6 de mana máxima |
| Força | +3% de dano corpo a corpo |
| Destreza | +3% de dano à distância e +0,5% de acerto |
| Foco | +3% de dano mágico, de varinhas e de curas |

Yara das Runas devolve todos os pontos por nível × 100 moedas (diga `redistribuir`).

## Saque

A **coleta automática** fica sempre ligada: o saque dos monstros que você derrota vai direto para a mochila, com uma mensagem no chat. Se a mochila encher, o resto fica no corpo, que brilha enquanto tiver itens. O autor da morte tem 10 segundos de prioridade sobre o corpo. (Para desligar no servidor: `forceAutoloot: false` no `config.json`.)

## Ataque automático

Nas zonas de caça (tudo que não é cidade nem arena), quando você está sem alvo o personagem escolhe sozinho o monstro mais próximo a até 5 quadrados e com linha de visão, e se aproxima até o alcance da arma. Nunca escolhe jogadores. Clicar em outro monstro troca o alvo; Esc pausa por 4 segundos; andar com as setas pausa a perseguição. Configurável no servidor com `autoAttack` e `autoAttackRange`.

## Velocidade

O tempo de cada passo é `velocidade do chão × 1000 / velocidade do personagem` (diagonal ×1,5). A velocidade base é 260 + 2 por nível. Grama 110, areia 120, neve 130, lama 140, pântano 150, estradas e pisos 90–95: na grama, no nível 1, um passo leva cerca de 0,42 s.

## Nível mínimo das regiões

| Região | Nível | Região | Nível |
|---|---|---|---|
| Campos de Aurora | 1 | Picos de Gelo | 30 |
| Bosque Sussurrante | 3 | Catacumbas | 35 |
| Minas de Ferro Velho | 8 | Fortaleza Glacial | 38 |
| Pântano de Morvena | 10 | Selva de Ixtal | 40 |
| Costa dos Naufrágios | 14 | Templo Esmeralda | 48 |
| Vale dos Ventos | 18 | Ermos de Cinza | 50 |
| Recifes de Coral | 20 | Caldeirão | 58 |
| Deserto de Kahr'Sun | 22 | Abismo de Cristal | 62 |
| Covil de Morvena | 25 | Floresta Lunar | 66 |
| Tumbas de Sal | 28 | Ruínas de Aldrath | 72 |
| | | Trono do Eclipse | 80 |

Cidades (Vila de Brasa, Porto Salgado, Oásis de Ammar, Cidadela de Pedra) e a Arena não têm nível. Abaixo do nível, a passagem devolve o personagem para a entrada com uma mensagem. O Atlas (botão **Mundo**) mostra a prévia de cada mapa, o nível e se a caça já está liberada para você. Os níveis ficam em `RV.MAP_LEVEL` (`shared/data.js`).

## Raridade dos equipamentos

| Raridade | Cor | Atributos | Vida / mana extra | Venda | Chance (monstro / chefe) |
|---|---|---|---|---|---|
| Comum | cinza | 100% | — | 1× | ~72% / — |
| Incomum | verde | 115% | +15 / +8 | 2× | ~19% |
| Raro | azul | 130% | +35 / +18 | 4× | ~6,5% |
| Épico | roxo | 150% | +60 / +30 | 8× | ~1,9% |
| Lendário | laranja | 180% | +100 / +50 | 16× | ~0,6% (chefes ~2,4%) |

Só armas, escudos e armaduras (cabeça, corpo, pernas, pés, anel, amuleto) têm raridade. Itens das lojas são comuns. Na venda, o mercador compra primeiro os comuns.

## Missões extras

Fale com o NPC e toque em **Missões extras**: aparecem as missões que você pode aceitar, as que estão em andamento e as prontas para entregar.

| Missão | NPC | Nível | Objetivo | Recompensa principal |
|---|---|---|---|---|
| Ratos no Celeiro | Mirela | 1 | 20 ratos | Botas de Couro incomuns |
| Peles para o Inverno | Borin | 4 | 8 Peles de Lobo | Armadura de Couro rara |
| Seda Fina | Yara | 6 | 10 Sedas de Aranha | Amuleto incomum |
| Minério para a Forja | Borin | 10 | 15 Minérios | Escudo de Ferro raro |
| Escamas do Pântano | Kaia | 14 | 12 Escamas | Calça de Malha rara |
| Piratas no Porto | Ondina | 18 | 30 piratas | Besta rara |
| O Sono dos Reis | Aldric | 28 | 25 múmias | Manto épico |
| Cristais do Norte | Varga | 35 | 10 Cristais de Gelo | Escudo Glacial épico |
| Mortos Inquietos | Hollis | 40 | 30 espectros | Amuleto da Lua épico |
| Essência da Marca | Yara | 50 | 5 Essências | Anel de Mana épico |
| Coração de Dragão | Teodric | 60 | 10 dragões | Armadura Dracônica lendária |

## Caça automática

Botão **Caça auto** (no celular, **Auto**). Funciona só fora das cidades e da arena e desliga sozinha ao entrar numa cidade. A cada 0,3 s o personagem:
1. bebe poção de vida abaixo de 45% de vida e usa magia de cura abaixo de 60%;
2. bebe poção de mana abaixo de 30% de mana;
3. escolhe o monstro mais próximo (até 10 quadrados) e persegue;
4. usa a magia de área mais forte disponível quando há 3 ou mais monstros a até 2 quadrados;
5. usa magia de ataque com mais de 50% de mana;
6. sem monstros por perto, anda até o spot de caça mais próximo.
Mover o personagem pausa a perseguição por um instante.

## Pontos automáticos

Ligado por padrão em personagens novos (Habilidades → *Distribuir pontos automaticamente*). Proporções: Guardião 2 Vigor : 1 Força; Batedor 2 Destreza : 1 Vigor; Arcanista 2 Foco : 1 Espírito; Ritualista Espírito, Foco e Vigor.

## Experiência

Cada monstro dá 3× a experiência base (`farmXp`), vezes o bônus de iniciante (4× até o nível 9, 3× até o 19, 2,5× até o 29, 2× até o 39, 1,5× até o 49 e 1,25× até o 69), vezes o bônus da região (+3% por mapa na ordem do mundo, até +75%), vezes 1,5 com Pergaminho da Caça, mais o bônus de grupo.

## Spots de caça

Fora das cidades, os monstros nascem em **spots**: grupos de 6 a 8 criaturas do mesmo tipo num raio de poucos quadrados, como no Tibia. Cada spot fica a pelo menos 10 quadrados do outro, e cada monstro renasce no próprio ponto (~25 s). Junte o spot, use uma magia de área e repita.

## Magias de área

| Vocação | Magia (palavras) | Nível | Área |
|---|---|---|---|
| Guardião | Redemoinho de Aço (`kor vor`) | 8 | em volta, raio 1 |
| Guardião | Abalo Sísmico (`terra kor`) | 18 | onda à frente (terra) |
| Guardião | Furacão de Lâminas (`kor orbis`) | 25 | em volta, raio 2 |
| Batedor | Chuva de Flechas (`sagitta vor`) | 10 | no alvo, raio 2 |
| Batedor | Flecha Explosiva (`sagitta ignis`) | 15 | no alvo, raio 1 (fogo) |
| Batedor | Saraivada (`sagitta orbis`) | 25 | no alvo, raio 3 |
| Arcanista | Onda de Fogo (`ignis vor`) | 10 | onda à frente |
| Arcanista | Bola de Fogo (`ignis orbis`) | 16 | no alvo, raio 2 |
| Arcanista | Tempestade Rubra (`fulgor vor`) | 26 | em volta, raio 3 (energia) |
| Arcanista | Explosão de Cinza (`cinis vor`) | 35 | em volta, raio 4 |
| Ritualista | Tempestade Gélida (`gelu vor`) | 12 | em volta, raio 2 |
| Ritualista | Espinhos da Terra (`terra orbis`) | 16 | no alvo, raio 2 |
| Ritualista | Nevasca (`gelu orbis`) | 30 | em volta, raio 4 |

As magias de área nunca ferem membros do seu grupo e só atingem jogadores quando o PvP permitiria atacá-los. Todas estão no Grimório (botão **Magias**): clique para lançar ou com o botão direito para pôr num atalho.

## Conversar com NPCs

Clique no NPC (ou botão direito → Conversar): o personagem anda até ele e abre uma janela com botões. Os botões mostram o que o NPC faz (Missão, Tarefa, Comprar e vender, Bênção, Redistribuir pontos) e os assuntos que ele conhece; **Tchau** encerra. Digitar no chat continua funcionando.

## Subir de nível mais rápido

- Cada monstro dá **2×** a experiência base (`farmXp` no `config.json` do servidor).
- Os mapas de caça têm cerca de **70% mais monstros**, e os comuns renascem em cerca de **6 s** (`farmRespawnMs`), desde que não haja jogador a menos de 3 casas do ponto. Chefes voltam em 3 minutos.
- **Pergaminho da Caça**: +50% de experiência dos monstros por 30 minutos (400 moedas com Mirela ou Kaia; cai raramente de monstros). **Pergaminho do Mestre Caçador**: 2 horas (cai de chefes e de tarefas avançadas). O tempo de vários pergaminhos se soma; o ícone ao lado da vida mostra quanto falta.
- **Tarefas**: Kaia e o Ermitão oferecem as 4 melhores tarefas para o seu nível, com experiência, ouro e às vezes pergaminhos.
- Em **grupo**, +10% por vocação diferente.

## Jogadores por perto: grupo e negociação

Quando outro jogador está a até 3 quadrados, aparece uma barra (no rodapé da tela de jogo; no celular, no alto) com o nome e o nível dele e os botões:

- **Convidar para grupo**: some se ele já está no seu grupo ou se você está num grupo e não é o líder.
- **Negociar**: envia um pedido; o outro aceita ou recusa numa janela. Na janela de negociação, toque num item da mochila para oferecer, toque na oferta para tirar e digite o ouro. Qualquer mudança desfaz as confirmações. A troca acontece quando os dois tocam em **Aceitar troca**. Máximo de 8 itens por lado; itens de missão não entram; a negociação é cancelada se vocês se afastarem mais de 5 quadrados, mudarem de mapa ou saírem do jogo.
- **Mensagem**: abre uma mensagem privada no chat.

## Grupo (party)

Jogar em grupo divide a experiência e protege os membros entre si.

| Ação | Como |
|---|---|
| Convidar | Chegue a até 3 quadrados do jogador e toque em **Convidar para grupo** na barra que aparece (ou `/convidar Nome`, também de perto). Quem convida vira líder. |
| Aceitar / recusar | Janela que aparece na tela, ou `/aceitar` e `/recusar`. O convite vale 60 segundos. |
| Ver o grupo | Botão **Grupo** (vida e mana de cada membro, líder com ♛), ou `/grupo`. |
| Conversar | Aba **Grupo** do chat. |
| Sair | Botão **Sair do grupo** ou `/sair`. |
| Líder | Botão direito no membro → **Passar liderança** / **Expulsar do grupo**, ou `/lider Nome` e `/expulsar Nome`. |

Regras:
- **Experiência dividida**: a XP que os membros ganharam num monstro é somada e dividida igualmente entre os membros vivos no mesmo mapa a até 12 quadrados do monstro. Cada vocação diferente entre eles dá **+10%** (até +30% com as quatro).
- **Saque**: qualquer membro pode abrir o corpo durante os 10 segundos de prioridade. Com a coleta automática, o ouro é repartido entre os membros perto e os itens vão para quem causou mais dano.
- **Proteção**: membros não podem se atacar e não se ferem com magias de área, nem em regiões sem lei.
- **Tarefas**: matar um monstro conta para a tarefa de todos os membros perto.
- Até 8 membros. Quem sai do jogo sai do grupo; se sobrar só uma pessoa, o grupo é desfeito.

## PvP e Marcas

| Situação | Regra |
|---|---|
| Nível abaixo de 8 | Ninguém ataca nem é atacado por outros jogadores |
| Campos de Aurora | Zona segura no mapa inteiro |
| Templos e depósitos (piso esverdeado) | Zona de proteção: sem combate |
| Modo Seguro (padrão) | Impede atacar inocentes; desligue no botão "Seguro" |
| Atacar um inocente | Marca Branca por 3 minutos; a vítima pode revidar; 60 s sem poder entrar em zona de proteção nem sair do jogo |
| 3 mortes injustas em 24 h | Marca Rubra por 30 minutos; qualquer um pode atacar; ao morrer perde todos os itens e o ouro |
| Dano entre jogadores | 60% do normal |
| Morte comum | Perde 10% da experiência do nível atual (3% abaixo do nível 8), **nunca cai de nível**, e pode perder itens |
| Bênção (Teodric, 2000 moedas) | Na próxima morte: sem perda de itens e só 5% da experiência do nível atual |
| Arena dos Marcados | Sem marcas e sem perdas |
| Ruínas de Aldrath | Matar não dá marca, mas morrer custa normalmente |

## Missões e guia

O **Diário de Missões** lista os objetivos e o quadro no canto da tela mostra o atual: rota entre mapas, próximo passo (trilha, escada, barco ou portal) e distância. Uma seta dourada na tela e no minimapa aponta o caminho, e **Viajar até lá** anda sozinho até o destino (para quando você aperta uma seta, Esc ou toma dano).

Missão principal **A Coroa Partida**: fale com Teodric, derrote os sete guardiões dos fragmentos, leve os sete a Teodric, atravesse o Portal Selado nas Ruínas de Aldrath e derrote Nhal'Zur. Tarefas de caça com Kaia (Oásis e Cidadela) e com o Ermitão Hollis (Bosque).

## Abismo das Eras e aprimoramento

O portal da Vila de Brasa leva ao Abismo das Eras (nível 10+). Cada andar é mais forte que o anterior, e o Abismo não tem fundo: depois do andar 40 os andares continuam sem fim, com criaturas novas e um chefe a cada 5 andares. Andares já alcançados aparecem no teleporte do Atlas.

Abaixo do andar 40 caem **Fragmentos Abissais**. Na bigorna de qualquer cidade, a aba **Aprimorar** da Forja usa fragmentos e moedas para subir um equipamento de +1 até +20; cada nível soma 6% ao ataque, à defesa e à armadura dele. Até +5 o aprimoramento nunca falha; depois a chance cai 8% por nível (mínimo 30%). Falhar só gasta o material, o item não perde nível. Raridade e aprimoramento se somam.
