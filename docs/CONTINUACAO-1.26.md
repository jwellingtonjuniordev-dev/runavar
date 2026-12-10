# Continuação do RUNAVAR — A Marca da Cinza

Continue o MMORPG em pixel art do repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar). O dono prefere português simples e quer ver as mudanças na mesma situação de jogo sempre que possível. Compare antes e depois e entregue um prompt atualizado a cada versão.

## Estado

- A versão 1.25 entrou na `main` pelo PR #14. A 1.26 parte de `9d93581` e está no branch `runavar-v1.26`. Confirme no GitHub o estado do PR e da `main` antes de iniciar outra versão.
- A 1.26 tem um herói original de 48 × 52, desenhado no cliente. Há frente, costas e perfis, quadros de andar, preparar e executar um golpe, puxar e disparar o arco, e preparar e lançar magia. A aparência e o equipamento seguem os dados já salvos. Apoiamos o pé na mesma posição no mapa e mantemos a renderização clássica disponível.
- As quatro vocações usam a mesma estrutura de animação. As armas, as cores, as silhuetas das roupas e a aparência do personagem diferenciam os desenhos. Os perfis usam espelhamento. A direção do ataque com arma segue o alvo.
- As bordas dos pisos usam as variações de textura dos vizinhos. Água rasa e funda têm brilhos diferentes. As árvores próprias de pinheiro e palmeira e as fachadas das cidades foram redesenhadas. Ratos, quadrúpedes, aranhas e caranguejos têm passada própria. Aves e fantasmas têm balanço distinto, e monstros em carga mudam de postura. Os controles de toque ficaram mais contrastados.
- A comparação está em `docs/comparacao-1.26/index.html`. Traz norte, leste, sul e oeste, os mesmos quatro pontos da 1.25, a cripta com luz dinâmica, uma grade geral e capturas de celular. Os pontos são `vila_brasa 27 25`, `bosque_sussurrante 8 23`, `porto_salgado 41 14` e `cripta_brasa 8 9`.

## Próximo ciclo sugerido

1. Diferencie mais as vocações em movimento, especialmente Ritualista e Arcanista. Compare ataque, recuo e conjuração com níveis de equipamento diferentes, com foco na leitura em celular. Use o herói da 1.26 como referência antes de expandir arte ou alterar a escala.
2. Escolha dois ou três chefes frequentes e faça sequências próprias de preparação, ataque e recuperação. A 1.26 usa as ilustrações existentes para a maioria dos monstros. As passadas e a postura de carga ainda são aplicadas por tipo.
3. Expanda a variedade por bioma em mapas específicos. Priorize gelo, deserto e pântano. Reuse as cenas de comparação quando fizer sentido e acrescente uma cena iluminada para cada bioma alterado.
4. Atualize as notas, a versão, a página visual e este prompt. Rode build, testes e teste de navegador. Confira o modo Clássico e o celular, e abra um PR para revisão.

## Ferramentas e regras

- `node build.js` gera `dist/index.html`. `npm test` executa os testes automatizados. `tools/e2e.py` percorre o jogo no Chromium. Os testes visuais usam servidores locais com `{"testCommands":true}` em `RUNAVAR_CONFIG` e diretórios de dados separados. Esse comando de teste fica fora do servidor público.
- Refaça a comparação usando `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7260 http://localhost:7263 docs/comparacao-1.26`. As portas correspondem a dois servidores locais e o script identifica as versões automaticamente. Requer Playwright e Pillow.
- O cliente clássico está em `client/sprites.js`, o terreno em `client/arte-hd.js` e o herói e atlas em `client/arte-dcss.js`. O cliente escolhe as poses com base nos eventos de ataque e magia do servidor em `client/client.js`. As cores de equipamento vêm de `RV.ITEMS`.
- Use arte original ou de licença livre verificada, com crédito quando necessário. Os créditos do atlas estão em `assets/dcss/CREDITOS.txt`. A 1.26 criou desenhos no próprio Runavar sem incorporar novo pacote de arte.
- Faça branches `runavar-vX.Y`, use `git -c push.negotiate=true push` e abra PR com `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O usuário faz o merge. Registre a autoria real da sessão. Só dispare release se o dono pedir.
- Credenciais, serviços de pagamento, integrações e publicação no Google Play ficam com o dono. Respeite os bloqueios do proxy do projeto. Evite copiar conteúdo ou arte de Tibia e Lootera.
