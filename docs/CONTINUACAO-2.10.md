# Continuação do Runavar após a 2.10 (pesca com um toque)

## Antes de começar

- Da 1.87 à 2.0 tudo foi publicado na `main` em 30/12/2026, com autorização do dono para a sequência inteira. A autorização valia só para essa sequência: nas próximas versões, volte a pedir o ok antes de integrar.
- A 2.1 foi publicada em 30/12/2026 (#85). A 2.2 foi publicada em 31/12/2026 (#86). A 2.3 foi publicada em 31/12/2026 (#87). A 2.4 foi publicada em 31/12/2026 (#88). A 2.5 foi publicada em 31/12/2026 (#89). A 2.6 foi publicada em 31/12/2026 (#90). A 2.7 foi publicada em 31/12/2026 (#91). A 2.8 foi publicada em 31/12/2026 (#92). A 2.9 foi publicada em 31/12/2026 (#93). A 2.10 está num PR próprio: confira se já entrou; o dono decide a publicação.
- O servidor de produção é o PC do dono. Se o PC desliga, o site cai (erro 530) e a atualização espera ele voltar.
- O #44 (1.53) continua aberto e não foi revisado. Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`), a comparação visual quando houver mudança visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9) e um prompt como este. Arte, nomes e textos são originais: nunca copie os do Tibia. A caça automática fica.

## O que a 2.10 fez

- `client/client.js`: `ehAgua` e `temVara`; `clicaMapa` manda `use` quando o toque é na água (o servidor já pescava, mas só Ctrl+clique chegava lá). Menu do botão direito com "Pescar".
- Teste da Fenda das Cinzas mede a posição no instante da volta (antes a mira automática o fazia falhar às vezes).
- Testes em `tests/v2100.test.js`.

## O que a 2.9 fez

- `client/pincel.js`: `SP.Pincel`, o pincel procedural (elipse, tubo, polígono, placa, contorno, sombra) e as paletas de seis tons em `SP.pincel.TINTA`. **Toda arte nova passa por ele**: nada de retângulo chapado.
- `client/pecas.js`: peças, lugares secretos, móveis, `SP.parede` (alto, frente e lateral conforme os vizinhos), `SP.telhado`, `SP.guardaPonte`, `SP.ameia`, `SP.alcapao`, `SP.pranchaPonte`, `SP.chamine`, `SP.veioMinerio`, `SP.arvoreNatal` e os itens (calças, mochilas, bolsas, corda, pá, cavalo). Tudo fica em cache.
- Minas de Ferro e Abismo de Cristal usam o chão contínuo de `arte-hd.js` (`CONT` ganhou `crystal`).
- `SIDE_TXT` conhece `sobe` e `desce` (era o "undefined" nos telhados).
- Testes em `tests/v290.test.js`.
- **Falta:** ver no iPhone; VIP e servidor fora do PC dependem do dono.

## O que a 2.8 fez

- `shared/interiores.js` (depois de `sitios.js`): `cidade`, `masmorra` (usa `m._rooms` e `TEMAS`) e `gruta`; `m.lugares` lista o que foi posto. `RV.comSitios = false` desliga. Só pode depender dos módulos que o site carrega (`core.js`).
- `client/pecas.js`: `SP.peca`, desenhos próprios (poço, barraca, banco, cerca, balcão, armeiro, prateleira, tacho, fosso, barras).
- `tools/arte/ajustes_herois.py` gera `assets/arte/herois-ajustados/`; o build usa a folha ajustada no lugar da de referência, que não muda.
- `client/arte-dcss.js`: `PANO` e `andaDePano` fazem o passo de mantos e capas.
- Testes em `tests/v280.test.js`.
- **Falta:** ver no iPhone; VIP e servidor fora do PC dependem do dono.

## O que a 2.7 fez

- `deploy/atualizar.sh` manda SIGUSR2 quando `/status` traz `suave: 1`; senão reinicia direto. `server/server.js`: `atualiza()` conta (`RV.CONFIG.avisoAtualizarSeg`, 120), avisa (`atualiza`, `reinicia`) e chama `close()`.
- `W.guardaVivos` / `W.reviveVivo` em `shared/segundo.js`; meta `vivos`, válida por 15 minutos. Os logins esperam `revividos`.
- `RV_TAG` (impressão da página) decide se o jogo aberto recarrega.
- A descida suave vale a partir da atualização seguinte à 2.7: quem reinicia é o servidor que já está rodando.
- Queda brusca (falta de luz) não passa por aqui: a caça em segundo plano termina.
- Testes em `tests/v270.test.js`.

## O que a 2.6 fez

- `shared/sitios.js` (depois de `continente.js`): `semeia(m)` põe lugares nas regiões abertas com sorteio próprio, depois do mapa pronto. `tenta` desfaz o lugar se alguma casa antes alcançável ficar presa. `m.sitios` lista o que foi posto; `TEMA` define os materiais por chão. `RV.comSitios = false` desliga (testes).
- Objeto novo `corrimao`, desenhado por `corrimaoArt` no cliente.
- **Medição das vocações refeita:** a da 2.5 não distribuía os pontos de atributo e errou contra o Arcanista. Com os pontos, em 9 combinações de região e nível, ele fica em cerca de 95% da média. Nada foi mudado no equilíbrio.
- Testes em `tests/v260.test.js`.
- **Falta:** ver no iPhone; interiores das cidades e masmorras não mudaram nesta versão.

## O que a 2.5 fez

- `shared/segundo.js`: `overflow` manda para o baú em segundo plano (`bg.bau`, `bg.cheio`); `damage` zera golpe em chefe; `onNotify('heroi')`. Chefe ignora quem tem `p.bg` (`monsterThink`).
- `server/server.js`: passes guardados em `voltas` (só o sha256), sobrevivem ao reinício; `BOOT` identifica a subida. `client/client.js`: caso `passe` recarrega se a versão mudou e religa a caça.
- `shared/engine.js`: `arcoGuardado` e `voltaArco`. Lanças em `shared/data.js`, desenhos em `assets/dcss/escolhas.json`.
- Reiniciar o servidor ainda encerra a caça de quem estava em segundo plano; o resumo aparece na volta.
- **Medição das vocações** (30 min, 4 inícios, equipamento comum do nível, em mil de experiência por hora: Guardião / Batedor / Arcanista / Ritualista): nível 30 no Bosque 74/52/50/57; 60 no Vale 144/138/70/104; 80 nos Ermos 354/319/236/315; 130 no Caldeirão 479/414/344/372. O Arcanista fica atrás em todas. Nada foi mudado: o dono decide.
- **Falta:** ver no iPhone e num Android de verdade; variedade no cenário.

## O que a 2.4 fez

- `shared/segundo.js` (carregado por último no servidor): `emFundo`, `fundoTick`, `saiDoFundo`, `resumoFundo`. `p.bg` marca o herói sem ninguém na tela; o resumo vai no salvamento (`resumo`) e é mostrado uma vez.
- Tempos em `RV.CONFIG.fundoMs` (2 h) e `RV.CONFIG.esperaMs` (2 min). O dono pensa em dar mais tempo ao VIP depois.
- `server/server.js`: mensagens `fundo`, `frente`, `volta`. O "passe" reconecta um só personagem, por até 3 h depois da queda; sair ou trocar a senha o cancela.
- `client/client.js`: `reconecta`, `tentaVoltar`, `mostraResumo`. O passe fica no `sessionStorage`: se o aparelho fechar o aplicativo de vez, o jogador entra com a senha, mas o herói seguiu caçando.
- Testes em `tests/v240.test.js` e um de conexão no arquivo de testes do servidor.
- **Falta:** ver no iPhone e num Android de verdade; variedade no cenário.

## O que a 2.3 fez

- `shared/engine.js`: `recarrega` (puxa munição da mochila e das bolsas até 100), `semFlechas` (troca o arco pela lança de maior ataque e avisa), `melhorGuardado`. Mensagem `semFlechas` para o cliente.
- O arco não volta sozinho quando o jogador compra mais flechas: ele equipa de novo à mão.
- Testes em `tests/v230.test.js`.
- **Falta:** variedade no cenário (pontes, muralhas, ruínas, interiores), que passou para a próxima versão.

## O que a 2.2 fez

- **`shared/borda.js`** (carregado por último). `noQuadro(e, mapa, fn)` empresta quem ataca, ou o alvo do monstro, às coordenadas da outra região; o lugar verdadeiro fica em `e._q`. Nunca mude o mapa de alguém emprestado sem passar por `devolve`. `podeAlem` barra cidades; `distMundo` mede a distância entre regiões; `at`, `los`, `event`, `damage`, `canAttack`, `bestCenter`, `playerTick` e `monsterThink` são estendidos ali.
- Monstro que atravessa guarda a região de origem em `e.casa`; `voltaCasa` devolve. Limite de 12 casas para dentro.
- **Andar de baixo:** `RV.buracoPerto` (servidor e cliente), nível 4 em `vizinhosManda`, `espiaBaixo` no cliente.
- **Compra:** `buy` leva o que cabe (`RV.cabemPeso`), mensagem `lojaMsg` para a loja e o Mercado.
- Testes em `tests/v220.test.js`. Simulação com 24 robôs na borda por 15 minutos de jogo: nenhuma posição quebrada.
- **Falta:** ver no iPhone do dono; mais variedade no cenário (pontes, muralhas, ruínas, interiores).

## O que a 2.1 fez

- **Forja:** relato de jogador parado no nível 3. O ferro só abria no 5 e a experiência era quase igual para tudo. Níveis novos em `RV.RECIPES`, experiência em `RV.forjaXp` (por material), `RV.craftXpDe`, `doCraft(p, k, vezes)` até 50 por vez. O aprimoramento de item (+1 a +20) foi conferido em todas as peças e não tinha falha.
- **Corpo alongado:** `alonga()` em `client/arte-dcss.js` estica do queixo aos pés (`ESTICA` 1,36) depois do herói pronto; a folha do herói sai com 120x130 (`SP.HEROI_H`, `SP.heroiY`). NPCs e criaturas em forma de gente: `alto` em `SP.worldCreature`. No cavaleiro o tronco é mais curto.
- **Magias:** `client/efeitos.js` (`EF` = 26 animações de 9 quadros, `PJ` = projéteis). `sp.fx` em `shared/data.js` escolhe a animação; sem ele vale a do elemento (`ELFX`). As palavras vão no evento `cs`.

## O que a 2.0 fez

- **`shared/continente.js`** (depois de `trajes.js`; também vai no `core.js` do site, logo após `mapgen.js`). `RV.costurasDe(id)` diz como duas regiões se encaixam (x lá = x + ox). As 4 fileiras em comum são refeitas iguais nos dois lados por `costura()`. A posição da passagem é fixa (`RV.bordaPos`, tabela `FIXO` para uma região não cair em cima da outra; `tests/v200.test.js` confere).
- **Atravessar:** `GameMap.exitAt` responde na borda inteira; `W.atravessa` troca a região sem mudar a casa do mundo e manda `map` com `c: 1`. No cliente, `atravessaMapa` desloca tudo o que está na tela (`deslocaTela`).
- **Vizinhos:** `W.vizinhosManda` manda `va`, `vr` e `vg` (quem e o que está na região ao lado, com nível 1, 2 ou 3). No cliente ficam em `S.viz` e `S.vizG`, separados de `S.ents`. Não há combate por cima da borda.
- **Desenho:** a classe `Mundo` junta as regiões do continente. `render` soma o canto da região, desenha e desfaz; `S.local(fn)` roda algo nas coordenadas da região.
- **Andares de cima:** `RV.ANDARES` em `shared/eventos-dados.js` (`sobre` = região de baixo, mesmas coordenadas; chão `ceu` = sem piso, `telha` = telhado, `prancha`). Torres em `RV.TORRES`. Mapa novo entra sempre por `RV.MAPAS_EXTRA`.
- **Caça automática:** `spotStep` guarda a distância até cada spot. Medido em 5 regiões, partindo de cada spot: rende o mesmo que antes na média.
- **Correção:** `telhadoImg` guardava a fileira do primeiro prédio daquele tamanho; agora é `topoTelhado(b)`.
- **Falta:** ver no iPhone do dono; combate por cima da borda; masmorras ainda trocam de tela (são outro nível, por escada).

## O que a 1.91 fez

- **`shared/trajes.js`**: `RV.TRAJES` (15, com cores, tecido `pad`, acessórios `cab` e `cos`), `RV.MOUNTS[k].pede`, `W.pedidoLinhas`. NPCs `alfaiate` e `estribeiro` em todas as cidades. `p.trajes` (bits 1, 2, 4), `p.mounts`, `p.mount`. O `look` ganhou `.traje.acessórios` depois das cores.
- **`client/montarias.js`**: tudo desenhado ponto a ponto (classe `Tela`); `SP.montado`, `SP.acessorio`, `SP.PADRAO`. As folhas de referência dos heróis não mudam.
- Golpe de outro jogador derruba da montaria (`W.apeia`).

## O que a 1.90 fez

- Encantamentos: `RV.ENC`, `W.encanta`, aba Encantar na Forja. O número `r` do item = raridade + 10×aprimoramento + 1000×(10×tipo + grau).
- Duelos: `RV.CONFIG.pvpPar` (6 duplas, 13 níveis) multiplica o dano entre jogadores. Medido nos níveis 72 e 95: todas as duplas entre 7 e 13 vitórias em 20.

## O que a 1.87, a 1.88 e a 1.89 fizeram

- **1.87:** Bairro das Lareiras (`genBairro`), `shared/casas.js` (casas, casas de guilda, móveis, aluguel) e cinco bênçãos (`RV.bencaosDe`).
- **1.88:** `shared/segredos.js` e `RV.SEGREDOS` (corda, pá, facão, alavancas, chaves, portas de nível). `W.mudaTile` troca uma casa por um tempo.
- **1.89:** `shared/bolsas.js` (bolsas com janela própria, arrastar, empurrar, mira de runa).
- **1.86.1:** herói sem marca de defesa esquivava de 10% das explosões desde a 1.85 (`marcaDefesa`). Um teste instável tinha apontado o erro: investigue teste instável, não o contorne.

## O que a 1.86 fez

- **Telhados:** `building()` em `shared/mapgen.js` registra `m.buildings`; `desenhaTelhados` em `client/client.js`. Os nomes aparecem por cima do telhado de propósito, para achar as lojas.
- **Cidades:** `enfeitaCidade` (fim da geração, com sorteio próprio, sem fechar passagens), `fauna` (só no aparelho do jogador) e moradores `anda: 1` em `shared/classico.js`, desenhados com a folha dos heróis (`traje`).
- **Chão e rocha contínuos:** `contMapa` e `rochaMapa` em `client/arte-hd.js`, desenhos de 6x6 casas.
- **Traje:** `outfit.cores` (três índices de `RV.TRAJE_CORES`), mensagem `traje`, quarto trecho do `look`, `vestir` em `client/arte-dcss.js`.

## O que a 1.82 à 1.85 fez

Pedido do dono: ficar o mais parecido possível com o gênero clássico (Tibia) sem perder a originalidade e **mantendo a caça automática**. Nunca copie arte, mapas, nomes ou textos do Tibia.

- **`shared/classico.js`** (novo, carregado por último e também no site): runas (`RV.RUNAS`, `W.usaRuna`, `W.gravaRuna`), campos (`W.poeCampo`, `W.camposTick`, `W.campoDoChefe`), fôlego (`RV.VIGOR`; o campo salvo é `vigor`, mas na tela é Fôlego porque Vigor já é atributo), presas do dia (`RV.presasDoDia`), treino longe do jogo (`treino`, `saiu`), estudo e marcas (`RV.ESTUDO`, `RV.MARCAS`, `marcas`, `marcasOk`), mochilas (`cap` no item, `RV.bpCap(p)`) e carga (`RV.peso`, `RV.cargaMax`).
- **Runas em duelo** valem `RV.RUNA_DUELO` (0,4). Com o valor cheio o Guardião ganhava todas as lutas nos níveis 40 e 80.
- **Runas não têm preço de venda:** gravar custa só mana, e vender viraria ouro sem fim.
- **Visão:** `RV.VISTA` = 11 casas de lado e 10 para cima e para baixo. `fullWide()` no cliente preenche a tela no computador e no celular de lado.
- **Servidor:** índice de jogadores por mapa (`playersOn`), linha da criatura montada uma vez por ciclo (`entRow`), busca de caminho com fila de prioridade. Com 200 jogadores simulados: média de 28 para cerca de 20 ms e p99 de 102 para 59 a 69 ms (varia com a máquina).
- **Rua contínua:** `ruaHD` em `client/arte-hd.js`.
- **Equipamento não muda o desenho do herói** (decisão do dono, 30/12/2026, como no Tibia): arma, escudo, elmo e roupa não aparecem. O código das peças continua atrás de `SP.vitrine`, desligado. O contorno dourado das 3 peças divinas ficou.
- **Testes:** `tests/v185.test.js`. `tests/helpers.js` neutraliza o descanso e as presas do dia.
- **Ficou para depois:** casas, corda e pá, mundo contínuo, encantar equipamentos, várias bênçãos, armas que evoluem com o uso.

## O que a 1.81 fez

- `W.anuncio`, `W.anuncioParar` e `W.anuncioTick` em `shared/eventos.js`; guardados em `meta.anuncios`. Só `server/admin.js` chama (`aviso`, `aviso-parar` e as mudanças com `anunciar`).
- Contra imitação, em `shared/data.js`: `RV.nomeReservado` (herói e guilda; o painel pode usar) e `RV.limpaFala` (todo texto do chat). Quem já tinha um nome reservado antes da 1.81 continua com ele.
- O painel mostra alerta vermelho se `testCommands` estiver ligado.

## O que a 1.80 fez

- Painel: ações `gestao`, `contas`, `xp`, `quedas`, `queda-item`, `dar-item` e `personagem` em `server/admin.js`. Os valores ficam em `meta.adm` e viram `RV.ADM` (servidor e cliente); `W.admSet` valida.
- `RV.mapXpBonus` e `RV.admDrop` já incluem os multiplicadores; `RV.rollRarity` inclui a sorte.
- Fenrir: `RV.FENRIR`, `W.fenrirOpen`, `W.fenrirRun` e `W.divinoPremio` em `shared/eventos.js`. Vida e golpe em `FEN_BASE`, `FEN_NIVEL`, `FEN_GOLPE`. Robôs sem o conjunto divino: vitória em todas as lutas em grupo (80, 100, 150 e 200) e sozinhos no 200.
- Raridade da peça: Rara até a força 139, Épica até 199, Lendária em 200.
- Itens com `preso: 1` não caem, não vão ao chão, Mercado, Correio ou troca.
- Missão com `repete: 1` volta no dia seguinte (UTC); etapa com `give` entrega material.
- Duelos no nível 80 já eram desiguais antes (guardião perde de batedor e arcanista); o conjunto muda pouco.

## O que a 1.79 fez

- Tutorial: a marca ficava no aparelho (`rv_guiaVisto`). Agora só vale `p.flags.tut/guia`, do personagem. Os testes automáticos usam `rv_semTutorial`.
- Itens: `LISTA` em `shared/eventos-dados.js` (20 relíquias por vocação). Duelos medidos nos níveis 95 e 110 (60 por par): iguais aos da 1.78. No nível 95 o guardião já perdia quase sempre para batedor e arcanista antes desta versão.
- Grupo: `RV.PACTOS` tem `prova` (chamas, altar, irmaos, runas, cerco); as regras estão em `PROVAS`, `shared/eventos.js`. Chefe que volta usa `semPremio`.
- Solo: `RV.SIDEQUESTS` com `solo: 1`, em `shared/historia.js`.
- Ajuda: `RV.FAQ` (site e jogo), `RV.OPINIOES`, `W.opiniao`, guardado em `meta.opinioes` (até 500, 5 por dia por herói); painel em `/admin`.

## O que a 1.78 fez

- `fullPortrait()` não olha mais a "Área visível" salva: em pé é sempre tela cheia. O dono joga num iPhone com "Normal 15x11" salvo e o app na tela de início.
- `screenGap()`: no app instalado do iPhone o sistema informa altura menor que a tela (falha do WebKit, bug 313800). A diferença vai para `--gap`; o mapa cobre a faixa e os botões ficam acima dela. **Só foi testado em simulação: falta confirmar no aparelho do dono.**

## O que a 1.77 fez

- `fragCedo` e `RV.fragChance` em `shared/bestiario.js`: Fragmento Abissal em regiões de nível 50 ou mais, antes do andar 20. Medido no simulador (caça automática sem pausa): 6 a 7 pedras por hora no nível 52, cerca de 10 no 100, 16 a 25 no 150, 22 a 27 no 200 e 53 a 67 no 260 (andar 20).

## O que a 1.76 fez

- **Tela cheia em pé:** `fullPortrait()` em `client/client.js` escolhe escala inteira e quantas casas mostrar; classe `telaCheia` no `body` e o bloco final de `client/style.css`. O servidor passou a enviar 10 casas para cima e para baixo. De lado, nada mudou.
- **Guias:** janela `guias` (`renderGuias`, `guiaClasse`, `guiaPedras`). Os dados saem do jogo: `RV.sourcesOf`, `RV.bestSource`, `RV.ORES`, `RV.ORE_MAPS`, `RV.upCost`.
- **`RV.ALIAS`:** `minerio_ferro` virou `minerio`. Use sempre `minerio`.
- **Forja:** `doUpgrade` confere o item (`k`, `r`) pedido; `RV.upBonus` para itens sem ataque, defesa ou armadura.

## O que a 1.75 fez

- **Magias** em `RV.SPELLS`, tipos novos `buff` (guard, ward, might, regen), `taunt` e `dash`. No motor: `addBuff`, `buffOf`, `buffTick`, `dash`. Em duelo, `guard` e `ward` valem metade. Texto do Grimório: `RV.spellInfo`.
- **Baú:** `RV.depotCap()` (padrão 400, chave `depotSlots`), `storeSame`, `renderDepot` no cliente.
- **Celular:** `#bpInfo` saiu; o toque usa `showTip`.
- **Duelo:** `pvpCapLevels` ganhou os níveis 100 e 150. Sempre que mudar magia, meça de novo os duelos nos sete níveis.
- **Chefes do Abismo:** vida x (3 + 0,55 por andar, até 45).

## O que a 1.74 fez

- **Falha:** `#bpInfo`, dentro da mochila, mudava de altura a cada item e empurrava a lista (salto medido: 58 px; agora 0).
- **`itemTip(el, it, dica)`** em `client/client.js` liga um item à caixa `#itemTip` no computador e mantém o `title` no celular. Todo lugar novo que mostrar item deve usar `itemTip`, não `title`.

## O que a 1.73 fez

- **Duelo:** `pvpHitCap` tem um valor por nível de `pvpCapLevels` (30, 50, 80, 120, 200); `RV.pvpCap(t)` faz a média entre eles.
- **Fenda:** `run.nivel` é a média de nível no primeiro andar; `degraus` dá a força de cada andar; o chefe usa `RV.vidaDeChefe` e `forca` (multiplica o dano em `damage`).
- **Chefes do Abismo:** vida x (3 + 0,42 por andar, até 40); regeneração de chefe caiu para 0,6% a cada 2 s.
- **Falhas corrigidas:** reflexo sem limite (`reflectCap`) e curandeiro que refazia o chefe.
- **`huntBonus`** substitui `guardiaoHunt` (Guardião 1,35 e Ritualista 1,25, só contra monstros).

## Onde está cada coisa

- **`shared/eventos-dados.js`** (carregado antes de `bestiario.js`): 56 itens (`RV.RELIQUIAS` são os raros), chefes dos eventos, `RV.FENDAS`, `RV.PACTOS`, `RV.EVENTO_MAPAS` e o NPC `mercador`.
- **`shared/eventos.js`** (carregado por último): aviso global, missões diárias, Fenda, Pacto, Mercador e o painel. `W.runs` guarda as partidas em andamento.
- **`shared/mapgen.js`:** `genEvento`. Os mapas de evento têm `def.evento` e não têm saídas.
- **`client/client.js`:** `renderEvents`, `eventBanner`, `eventHud`.
- **Posição salva:** os 10 mapas novos entraram antes dos andares 41+ do Abismo. `serialize` agora grava `mapId`, e `RV.mapaDoSave` corrige quem salvou antes da 1.72 (`RV.MAP_SHIFT`). Ao criar mapas novos, `mapId` resolve.

## Configuração (config.json do servidor)

| Chave | Padrão | O que faz |
|---|---|---|
| `noticeEveryMin`, `noticeText`, `noticeUntil` | 20, texto, 2027-01-31 | aviso global e a data em que ele para (vazio = nunca) |
| `fendaEveryMin`, `fendaEntryMin`, `fendaRunMin`, `fendaDaily` | 60, 5, 12, 3 | Fenda |
| `pactoRunMin`, `pactoDaily` | 15, 3 | Pacto |
| `mercEveryMin`, `mercStayMin` | 120, 30 | Mercador |
| `farmXp`, `huntBonus`, `pvpHitCap`, `pvpHealCap`, `relicBoss` | 0.4, por vocação, por vocação e nível, 0.05, 0.015 | equilíbrio |

## Medição (simulador; na caça, um jogador real leva cerca de 1,3 a 1,5 vez mais)

| | Até o 80 | Até o 200 |
|---|---|---|
| Guardião | 11,4 h | 51,5 h |
| Batedor | 10,7 h | 48,2 h |
| Arcanista | 9,7 h | 49,1 h |
| Ritualista | 9,8 h | 50,1 h |

- Duelos: cada vocação vence de 21 a 42 de 60 lutas (ideal 30) nos níveis 50, 80, 100, 120, 150 e 200.
- Chefes do Abismo: 35 a 90 s no nível sugerido.

## Pendências (ordem sugerida)

1. O simulador não foge nem mantém distância: conferir os duelos com jogadores de verdade.
2. Nhal'Zur sozinho no nível 85: o Guardião vence, o Arcanista não (é um chefe pensado para grupo).
3. Conferir num celular real os toques com dois dedos, o giro da tela e o painel Eventos.
4. Pendências anteriores: ver CONTINUACAO-1.71, 1.69, 1.68 e 1.67.

## Como validar

- `node build.js`, depois `npm test` (202 testes) e `tools/e2e.py` (porta 7171).
- Contas: `node tools/contas-teste.js` com servidor local em modo de teste. O arquivo `contas-teste.json` nunca vai para o Git.
- Comandos de teste: `/evento fenda`, `/evento aviso`, `/evento mercador porto_salgado`, `/evento andar` (limpa o andar atual).
- Desenhos: `node tools/dcss/escolhas.js && python3 tools/dcss/atlas.py <rltiles> && node build.js`; aljavas em `tools/arte/aljavas.py`.

## Regras

- Não mexer na arte de referência dos heróis. Nada de arte copiada de jogos comerciais.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
