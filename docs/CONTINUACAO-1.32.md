# Continuação do RUNAVAR — A Marca da Cinza (depois da 1.32)

Atenção: pode haver outra sessão de IA trabalhando ao mesmo tempo. Antes de começar, confira no GitHub os PRs e a `main` mais recentes e use o próximo número de versão livre.

Continue o MMORPG em pixel art do repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar).
- O dono não é programador. Prefere português simples e comparações na mesma situação de jogo.
- A cada versão, entregue uma página de antes e depois e um prompt atualizado como este.
- Vá até onde o seu limite de uso permitir. Se o uso estiver acabando, pare antes e mande o prompt.

## Pedido permanente do dono (resumo)

O dono quer gráficos muito melhores em tudo: texturas do chão e do cenário, itens, personagens, heróis, monstros, movimentos e animações. Busque referências e arte de licença livre na web quando precisar, sempre com crédito. CC0 é o preferido; com CC-BY e CC-BY-SA, a atribuição é obrigatória e a CC-BY-SA também exige compartilhar pela mesma licença. Não copie a arte do Tibia nem do Lootera.

## Estado atual

**Até a 1.27 (já com merge)**
- Ilustrações do Dungeon Crawl Stone Soup (CC0), em `assets/dcss/`, para monstros, itens, NPCs, montarias, chão, paredes e objetos.
- Herói próprio de 48 × 52 em quatro direções, com equipamento em camadas.
- Efeitos de magia, poses de ataque de três chefes e detalhes por bioma.

**1.28 (já com merge, feita por outra sessão):** avisos de golpe em grupo, sequências de ataque de Ixquema e Morvena, escudos de torre mais altos.

**1.29 (branch `runavar-v1.29`) — chão natural, sem aspecto de tabuleiro**
- `client/arte-dcss.js`:
  - `normTile` iguala a cor média das variações de cada chão.
  - A tabela `LIFT` clareia a estrada (`road`), mantendo o relevo.
  - Em metade das casas, o chão natural usa o desenho espelhado.
  - Os objetos naturais (conjunto `MIRROR`) também aparecem espelhados em metade das casas.
- `client/arte-hd.js`:
  - `groundVariant` e `SP.hash2` agora são um hash sem ciclos, no lugar do antigo, que repetia padrões.
  - Saiu o tom alternado por variação (`v % 2`), que gerava o tabuleiro.
  - `SP.macro` desenha manchas largas de luz e sombra (ruído periódico de 256 px, modo `soft-light`), presas ao mundo.
  - `edgeMask` faz bordas mais fundas e irregulares.
- `client/client.js`:
  - `GP(g)` desempata a prioridade dos terrenos naturais, que antes não se misturavam quando tinham a mesma prioridade, como areia e caverna. Pisos construídos (`tiles`, `planks`, `cobble`) continuam com divisa reta.
  - `SP.macro` é chamada depois do chão.
- Grama: saiu `grass_flowers2` (em `tools/dcss/escolhas.js` e `assets/dcss/escolhas.json`).
- Resultados:
  - 85 testes passando.
  - `tools/e2e.py` sem erros.
  - 60 FPS em 1600 × 1000.
  - Comparação em `docs/comparacao-1.29/`.

**1.30 (branch `runavar-v1.30`) — heróis ilustrados e na escala certa (pedido do dono)**
- O dono reclamou que o herói desenhado por código em 48 × 52 (1.25–1.29) tinha qualidade pior e que os NPCs pareciam desproporcionais ao lado dele.
- `boneco()` em `client/arte-dcss.js` voltou a montar o herói com as peças do Dungeon Crawl:
  - ordem das camadas: corpo, botas, calça, roupa, arma, escudo, cabelo, barba e elmo;
  - a pele, o cabelo e a barba vêm da criação do personagem (`D.boneco.base` em lista, `cabelo` e `barba`);
  - o desenho sai num quadro de 40 × 36, com `_off [-4, -7]`;
  - animações: passo com balanço, golpe com recuo e avanço, arco e brilho de magia.
- **Não volte ao herói desenhado por código.** Para melhorar o herói, use ilustrações de qualidade igual ou melhor, em escala coerente com os NPCs e os monstros.

**1.31 (branch `runavar-v1.31`) — quatro direções e passos (pedido do dono)**
- Em `client/arte-dcss.js`:
  - `vista()` gera as vistas: sul é o desenho original; norte fica de costas (espelhado e na sombra; o herói usa `dollLayers(..., true)`, em que o cabelo cobre o rosto); leste e oeste ficam de perfil (corpo estreitado para 26 px e virado para onde anda).
  - `passo()` alterna as pernas: elas são cortadas na linha 22 do desenho.
  - Valem para heróis, NPCs e os tipos `hum`, `skel`, `golem` e `ent`. Os animais de perfil (`rat`, `quad`, `spider`, `crab`) mantêm o passo de patas que já tinham.
- Próximo passo possível para as direções: desenhos de perfil e de costas de verdade. Por exemplo, as folhas de animação do LPC (CC-BY-SA, com crédito e compartilhamento pela mesma licença), desde que fiquem na escala dos NPCs e com qualidade igual ou melhor.

**1.32 (branch `runavar-v1.32`) — itens 1 a 3 da lista abaixo, feitos**
- `SMOOTH` e `suaviza()` em `client/arte-dcss.js` suavizam a terra (`dirt`), a caverna (`cave`) e a lama (`mud`).
- Em `client/client.js`, as árvores grandes (`od.nat && od.big`) saem alguns pixels da fileira, e a borda fora do mapa tem árvores em posições sorteadas, mais uma sombra.
- `SP.desgaste()` em `client/arte-hd.js` acrescenta rachaduras, lascas, lajes gastas, musgo e areia nos pisos `tiles`.
- O próximo da lista é o item 4 (pontes e cais).

## Pontos fracos que ainda vi (próximo ciclo sugerido)

1. **Terra da vila e de estradas de terra:** o desenho `dirt` é granulado demais. Suavize o desenho ou troque-o, e teste um "caminho batido" mais claro no centro.
2. **Borda das florestas fora do mapa:** a fileira de árvores parece uma parede uniforme. Varie o tamanho, use clareiras e alterne com pinheiros e arbustos (`outO` em `client/client.js`).
3. **Pisos construídos grandes** (arenito do deserto, lajotas da Cidadela): ficam monótonos. Acrescente desgaste, rachaduras, areia acumulada nas bordas e algumas lajes quebradas, sorteadas com `SP.hash2`.
4. **Pontes e cais de madeira:** blocos retos, sem perspectiva. Faltam bordas, estacas e sombra na água.
5. **Água:** um brilho do céu que se mova devagar e a margem molhada (areia mais escura junto à água).
6. **Personagens:**
   - Pesquisar animações de golpe e de dano para monstros: um avanço curto já existe; falta um piscar vermelho com recuo.
   - Pesquisar, para os heróis, os quadros do LPC (CC-BY-SA, com crédito) como referência de movimento.
7. Repita as capturas nas mesmas coordenadas, atualize as notas, `RV.VERSION` e este prompt, rode os testes e abra o PR.

## Ferramentas e regras

**Build e testes**
- `node build.js`, `npm test` e `tools/e2e.py` (servidor na porta 7171).
- Comparação entre revisões:
  `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7270 http://localhost:7271 docs/comparacao-1.XX`
- Cuidado: o servidor guarda o `dist` na memória. Reinicie o servidor depois de cada `node build.js`, senão a captura mostra a versão antiga.
- Servidor de teste: `RUNAVAR_CONFIG` com `{"testCommands":true}`. Comandos: `/ir mapa x y`, `/nivel N`, `/item chave N`. `RV._S.opts.light=0` desliga a iluminação nas capturas.

**Arte**
- Para refazer o atlas, veja `assets/dcss/CREDITOS.txt`. É preciso clonar `crawl/crawl` (pasta `crawl-ref/source/rltiles`).

**Git e GitHub**
- Use branches `runavar-vX.Y` e envie com `git -c push.negotiate=true push`.
- Abra o PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge.
- Não faça push na `main` nem push de tags.
- Release só quando o dono pedir, pelo workflow `release.yml`.

**Fica com o dono**
- Credenciais, senhas e chaves.
- Pagamentos.
- Google Play (está parado).
- Configuração do backup e do e-mail.

**Proxy**
- Respeite os bloqueios do proxy; não tente contorná-los.
