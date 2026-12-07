# Roteiro de testes manuais — o que testar para o jogo ficar bem jogável

> Os testes automáticos (`npm test`, `node tools/carga.js`, `python tools/e2e.py`) já cobrem regras, segurança e desempenho; veja [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md). Este roteiro é para o que só um humano jogando percebe.

Este roteiro está em ordem de prioridade. Os blocos **P0** quebram o jogo se falharem; **P1** estragam a experiência; **P2** são polimento e balanceamento.

## 0. Preparação

1. Rode o servidor: `node server/server.js` e abra `http://localhost:7171/jogar` em **duas janelas** (ou dois computadores na mesma rede: `http://IP-DO-SERVIDOR:7171`).
2. Ligue os **comandos de teste** em `server/config.json` (`"testCommands": true`) e reinicie o servidor. Eles vêm desligados por segurança; no modo offline estão sempre ligados. Com eles você pula a escalada de níveis:
   - `/ir <mapa>`: teleporta (ex.: `/ir vale_ventos`, `/ir minas`). Sem argumento, lista os mapas.
   - `/nivel 30`, `/ouro 5000`, `/item espada_cinza 1`, `/curar`, `/limpar` (zera marcas e bloqueios), `/fragmentos` (dá os 7 fragmentos).
   - **Desligue antes de abrir ao público** (`"testCommands": false`).
3. Para testes de PvP rápidos, deixe `whiteSkullMs`, `redSkullMs` e `pzLockMs` menores no `config.json` (por exemplo 20000) e reinicie o servidor.

## P0. Conta, conexão e persistência

- [ ] Criar personagem de cada vocação (Guardião, Batedor, Arcanista, Ritualista) com cores diferentes; o visual aparece igual para o outro jogador.
- [ ] Nome repetido é recusado; senha errada é recusada; nome inválido (2 letras, números) é recusado.
- [ ] Entrar com o mesmo personagem em duas abas: a segunda deve receber "já está online".
- [ ] Ganhar nível, pegar itens, sair pelo botão **Sair**, entrar de novo: nível, itens, posição, ouro e missão continuam.
- [ ] Parar o servidor com Ctrl+C e reiniciar: nada se perde (salvamento automático a cada 60 s e ao desligar).
- [ ] Derrubar a conexão (fechar a aba) **fora de combate**: o personagem some do mundo na hora.
- [ ] Fechar a aba **logo após atacar um Marcado**: o personagem fica no mundo por até 60 s (bloqueio de logout) e pode ser morto. Reabrir e entrar devolve o controle do mesmo corpo.

## P0. Movimento e rede

- [ ] Andar com setas e com o teclado numérico (incluindo diagonais 7/9/1/3). O passo é suave, sem "teleportes".
- [ ] Velocidade: na estrada (pedra) anda mais rápido que na grama, areia, neve, lama e pântano (do mais rápido ao mais lento).
- [ ] Tentar andar em água, parede, árvore ou criatura: o personagem vira, não atravessa, e mostra "Não há espaço."
- [ ] Clique no chão e no minimapa: caminha pelo melhor caminho, desviando de obstáculos.
- [ ] **Com latência real** (servidor em outra máquina ou rede 4G): andar continuamente por 30 s não pode gerar "puxões" para trás. Se gerar, aumente a tolerância em `tryMove` (`nextMove - 90`).
- [ ] Dois jogadores se veem andar suavemente, na direção certa, com nome e barra de vida.
- [ ] Mensagens de chat: Padrão (local), Mundo (precisa de nível 2), Comércio, NPCs, mensagem privada (`*Nome* texto` ou botão direito no jogador).

## P0. Todas as 26 ligações entre mapas

Passe por **cada saída nos dois sentidos** e confirme que chega ao lugar certo e consegue voltar:

| De | Para | Tipo |
|---|---|---|
| Vila de Brasa | Campos de Aurora | borda oeste |
| Vila de Brasa | Bosque Sussurrante | borda norte |
| Vila de Brasa | Minas de Ferro Velho | escada (praça) |
| Vila de Brasa | Porto Salgado | borda leste |
| Campos de Aurora | Pântano de Morvena | borda sul |
| Pântano de Morvena | Covil de Morvena | escada |
| Porto Salgado | Costa dos Naufrágios | borda sul |
| Porto Salgado | Recifes de Coral Partido | barco 1 (cais) |
| Porto Salgado | Deserto de Kahr'Sun | barco 2 (cais) |
| Porto Salgado | Selva de Ixtal | barco 3 (cais) |
| Deserto de Kahr'Sun | Oásis de Ammar | borda leste |
| Oásis de Ammar | Tumbas de Sal | escada |
| Oásis de Ammar | Cidadela de Pedra Negra | portal |
| Bosque Sussurrante | Vale dos Ventos | borda norte |
| Bosque Sussurrante | Floresta Lunar | portal |
| Vale dos Ventos | Picos de Gelo Eterno | borda norte |
| Picos de Gelo Eterno | Fortaleza Glacial | escada |
| Vale dos Ventos | Cidadela de Pedra Negra | borda leste |
| Cidadela de Pedra Negra | Arena dos Marcados | portal |
| Cidadela de Pedra Negra | Catacumbas de Vel'Thar | escada |
| Cidadela de Pedra Negra | Ermos de Cinza | borda norte |
| Selva de Ixtal | Templo Esmeralda | escada |
| Ermos de Cinza | Caldeirão Vulcânico | escada |
| Caldeirão Vulcânico | Abismo de Cristal | escada |
| Ermos de Cinza | Ruínas de Aldrath | borda norte |
| Ruínas de Aldrath | Trono do Eclipse | Portal Selado (só com a Coroa) |

- [ ] Placas ao lado das saídas de borda dizem o destino (botão direito na placa).
- [ ] Ao entrar numa cidade com templo, esse templo vira seu ponto de renascimento.

## P0. Regras de PvP (o coração do jogo)

Use dois jogadores, A e B, ambos `/nivel 25`, exceto quando indicado.

| # | Situação | Resultado esperado |
|---|---|---|
| 1 | A ataca B nos **Campos de Aurora** | Bloqueado: "Esta região é protegida". |
| 2 | A ataca B dentro do **templo** ou do **depósito** (piso esverdeado) | Bloqueado: zona de proteção. |
| 3 | A com nível 25 ataca B com nível 5 | Bloqueado: "A Marca dorme até o nível 8". |
| 4 | A ataca B com o **modo Seguro ligado** | Bloqueado com aviso para desligar o modo Seguro. |
| 5 | A desliga Seguro e ataca B | A ganha **Marca Branca** (ícone de caveira branca); ícone de cadeado vermelho (combate). |
| 6 | B revida A | B **não** ganha marca (A é agressor). |
| 7 | A tenta entrar no templo logo após atacar | Bloqueado por 60 s. |
| 8 | A tenta **Sair** logo após atacar | Bloqueado com aviso. |
| 9 | A mata B (inocente) | A registra 1 morte injusta (`/frags`); B perde 10% da experiência; aviso no canal Mundo. |
| 10 | A mata 3 inocentes em 24 h | A ganha **Marca Rubra**; aviso no Mundo. |
| 11 | B mata A com Marca Rubra | B **não** recebe morte injusta; A **perde todos os itens e o ouro** no corpo. |
| 12 | Corpo de B após a morte | Só A pode saquear nos primeiros 10 s; depois, qualquer um. |
| 13 | Luta na **Arena** | Nenhuma marca, nenhuma perda; o derrotado volta ao saguão da arena. |
| 14 | Luta nas **Ruínas de Aldrath** | Nenhuma marca é dada, mas a morte custa experiência e itens normalmente. |
| 15 | B abençoado (2000 de ouro com Teodric, diga *abençoar*) morre | Não perde itens e perde só 5% da experiência; a bênção é consumida. |
| 16 | Dano entre jogadores | 60% do dano normal (ajuste em `damage()` se quiser lutas mais longas ou mais curtas). |
| 17 | Magias de área (`ignis vor`, `kor vor`) com inocentes por perto e Seguro ligado | Não ferem jogadores inocentes. |

## P1. Combate contra monstros, por vocação

- [ ] **Guardião**: ataque corpo a corpo só adjacente; habilidade Combate e Escudo sobem com o uso; `kor ash`, `kor vor`, `kor sana`.
- [ ] **Batedor**: flechas são consumidas (munição cai de 100); sem flechas aparece aviso; lança funciona sem munição; `sagitta`, `sagitta vor`.
- [ ] **Arcanista/Ritualista**: varinha/cetro gasta mana por disparo; sem mana avisa; nível mágico sobe gastando mana.
- [ ] Cada magia do Grimório: nível mínimo, custo de mana, tempo de recarga ("Você está exausto"), magias de outra vocação recusadas.
- [ ] Atalhos F1–F12: usar, reconfigurar (botão direito), quantidade de poções aparece no atalho.
- [ ] Monstros à distância mantêm distância; envenenamento causa dano por alguns segundos (ícone verde).
- [ ] Corpos aparecem com sangue; botão direito abre; "Pegar tudo" funciona; ouro entra direto.
- [ ] Monstros renascem cerca de 1 minuto depois, mas não na frente do jogador.
- [ ] Morte para monstro: renasce no templo da última cidade, perde experiência, pode cair de nível.

## P1. Economia, inventário e NPCs

- [ ] NPCs: chegar perto e dizer *oi*; *trocar* abre a loja; *tchau* encerra. Palavras-chave em azul respondem.
- [ ] Comprar com ouro suficiente e insuficiente; vender espólios; quantidade 1–100.
- [ ] Mochila cheia (20 espaços): comprar e saquear avisam; itens empilháveis empilham até 100.
- [ ] Arrastar itens entre mochila, equipamento, corpo e depósito; largar no chão arrastando para a tela.
- [ ] Depósito (baús roxos no prédio a nordeste da praça): guardar e retirar; os itens persistem após sair.
- [ ] Equipamento com nível mínimo ou de outra vocação é recusado.
- [ ] Baús de recompensa nas masmorras: dão o prêmio uma única vez por personagem.

## P1. Pontos de atributo, saque e guia

- [ ] Ao subir de nível: +2 pontos, botão **Habilidades** pisca e a janela abre; cada **+** aumenta o atributo e o efeito aparece (Vigor → vida máxima, Espírito → mana máxima).
- [ ] Força, Destreza e Foco aumentam o dano (compare o dano médio em 20 golpes antes e depois de gastar 10 pontos).
- [ ] Yara das Runas: `redistribuir` devolve os pontos e cobra nível × 100 moedas.
- [ ] Coleta automática ligada: mensagem "Saque de …: … (coletado)" e itens na mochila; com mochila cheia o resto fica no corpo.
- [ ] Coleta automática desligada (Opções): corpos com itens brilham; clique esquerdo abre; "Pegar tudo" funciona.
- [ ] Guia: em cada etapa da missão o quadro mostra o objetivo certo, a rota entre mapas e o próximo passo (escada, barco, portal, trilha).
- [ ] **Viajar até lá** atravessa vários mapas sozinho e para ao chegar, ao apertar uma seta/Esc ou ao tomar dano.
- [ ] Trocar de objetivo pelo Diário de Missões muda a seta e o minimapa.

## P1. Missão principal

- [ ] *oi* → *missão* com Teodric: missão aparece no Diário de Missões.
- [ ] Derrotar um chefe de fragmento: o fragmento fica no corpo; o diário marca ✔ quando ele está na mochila.
- [ ] Atalho de teste: `/fragmentos`, depois *missão* com Teodric: recebe a Coroa e há anúncio no Mundo.
- [ ] Portal Selado sem a Coroa: queima e empurra. Com a Coroa: leva ao Trono do Eclipse.
- [ ] Derrotar Nhal'Zur (sugestão de teste: 3 jogadores `/nivel 120`): missão concluída para todos que causaram dano.
- [ ] Tarefas de caça (Kaia ou Hollis, diga *tarefa*): contador sobe, recompensa entregue uma vez.

## P1. Os 26 mapas, um por um

Para cada mapa, verifique: (a) entra e sai pelas ligações; (b) a atmosfera combina (luz, chão, decoração); (c) os monstros listados aparecem e não ficam presos em paredes; (d) o chefe (se houver) está numa área alcançável; (e) não existe área isolada onde o jogador fica preso.

Vila de Brasa · Campos de Aurora · Bosque Sussurrante · Minas de Ferro Velho · Pântano de Morvena · Porto Salgado · Costa dos Naufrágios · Recifes de Coral Partido · Deserto de Kahr'Sun · Oásis de Ammar · Tumbas de Sal · Picos de Gelo Eterno · Fortaleza Glacial · Vale dos Ventos · Cidadela de Pedra Negra · Arena dos Marcados · Catacumbas de Vel'Thar · Selva de Ixtal · Templo Esmeralda · Ermos de Cinza · Caldeirão Vulcânico · Abismo de Cristal · Floresta Lunar · Ruínas de Aldrath · Trono do Eclipse · Covil de Morvena

> A alcançabilidade de saídas, NPCs, chefes e baús já foi verificada automaticamente nos 26 mapas. Mesmo assim, ande por eles: o teste automático não percebe uma área bonita mas sem graça.

## P2. Balanceamento (anote números reais enquanto joga)

- [ ] **Curva de nível**: quanto tempo leva do 1 ao 8 nos Campos (alvo: 20–30 min) e do 8 ao 20 (alvo: 2–3 h). Ajuste `expRate` no `config.json`.
- [ ] **Faixas de nível por mapa** (tabela em NARRATIVA.md): um jogador solo na faixa sugerida deve sobreviver gastando poções, mas sem morrer o tempo todo.
- [ ] **Chefes**: Grakk deve ser possível para 1–2 jogadores nível 25; Nhal'Zur deve exigir grupo. Ajuste `hp`/`atk` em `shared/data.js`.
- [ ] **Vocações em PvP**: 1x1 entre vocações no mesmo nível na Arena. Nenhuma deve vencer mais de 70% das lutas.
- [ ] **Economia**: o ouro de 1 hora de caça na faixa certa deve pagar as poções gastas e sobrar para equipamento. Se sobrar demais, reduza `lootRate`.
- [ ] **Punições**: Marca Branca de 3 min e Marca Rubra de 30 min são valores de teste; em servidor público, use 15 min e algumas horas.

## P2. Desempenho e segurança

- [ ] Endereço `/status` mostra jogadores online; observe o uso de CPU com 10+ jogadores (o mundo leva menos de 1 ms por ciclo em teste).
- [ ] Teste de abuso: enviar movimentos muito rápidos (modificando o cliente) não deve fazer o personagem correr mais rápido; o servidor ignora.
- [ ] Mais de 60 mensagens por segundo de um cliente são descartadas.
- [ ] As senhas ficam salvas com hash (scrypt) em `data/players/*.json`; nunca em texto puro.
- [ ] **Antes de abrir ao público**: `testCommands: false`, servir atrás de HTTPS (nginx ou Caddy repassando `/ws`) e fazer backup da pasta `data/`.

## P2. Interface

- [ ] Resoluções 1366×768, 1920×1080 e janela pequena: a tela de jogo escala sem distorcer os pixels.
- [ ] Opções: esconder nomes, barras e iluminação dinâmica.
- [ ] Minimapa revela só o que foi explorado e lembra entre sessões.
- [ ] Mensagens de status (texto branco na base da tela) não cobrem informações importantes.

## Limitações conhecidas (próximos passos sugeridos)

- Sem andares verticais (cada escada leva a outro mapa, não a outro andar do mesmo mapa).
- Sem grupo/party com divisão de experiência, sem guildas e sem troca direta entre jogadores.
- Sem sons e sem música.
- Persistência em arquivos JSON: bom para dezenas de jogadores; para centenas, migre para um banco de dados.
- IA dos monstros é simples (persegue, mantém distância, usa magias); não foge com pouca vida.
