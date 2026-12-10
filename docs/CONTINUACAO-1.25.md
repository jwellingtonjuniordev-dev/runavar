# Continuação do RUNAVAR — A Marca da Cinza

Continue o RUNAVAR, um MMORPG 2D em pixel art com conteúdo próprio e inspiração no gênero de Tibia. O usuário é o dono do jogo e prefere português simples.

- Repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar)
- Site [runavar.com](https://runavar.com)
- A `main` usada como base foi `a102f4b`. O GitHub confirmou que o PR #13 foi integrado e inclui o trabalho do #12.
- O trabalho desta sessão está no branch `runavar-v1.25`. Confirme no GitHub se ele já foi integrado antes de escolher a base da próxima versão.

## Prioridade do dono

Melhorar substancialmente os gráficos e movimentos. Em cada atualização, preservar o enquadramento e a situação das capturas sempre que possível. Entregar uma página de antes e depois e um novo prompt com o que foi feito e o próximo passo. Manter o modo Clássico disponível.

## Entregue na 1.25.0

- Texturas de grama, terra, areia, caminhos, caverna e águas. Água animada, mantendo espuma nas bordas. Árvores, plantas, paredes, estátuas, fontes, altares, portas e teias receberam novos desenhos no modo Detalhado.
- Herói em 40 × 48 com botas e arma se movendo em camadas. Tem poses de andar, preparar e executar o ataque. A arte ainda usa a pose frontal/lateral do boneco, com espelhamento para oeste, sem uma folha de animação desenhada em quatro direções.
- Pele, cabelo e barba na criação. O botão Ver rosto alterna a prévia com elmo e a sem elmo. A lista de personagens usa equipamento salvo, e a criação mostra o equipamento inicial da vocação.
- Novos efeitos de fogo, gelo, energia, veneno, morte e teleporte. Monstros do Abismo têm tratamento de cor pelo elemento. Há novos ícones de grevas, barras, peixes e biscoito, além de molduras e ícones em parte dos botões.
- Atlas refeito com a revisão de Crawl indicada em `assets/dcss/CREDITOS.txt`. Trocaram-se desenhos antigos de licença incerta identificados no catálogo. As flechas voltaram aos ícones próprios do Runavar.
- Comparação com **1.24 Detalhado**, **1.25 Detalhado** e **1.25 Clássico**, com quatro cenas, uma grade e capturas de celular. A página e as imagens estão no repositório, em `docs/comparacao-1.25/`. São capturas novas de pontos reproduzíveis no jogo.

## Como trabalhar e verificar

- Node.js sem dependências de execução, com servidor WebSocket próprio. `node build.js` gera `dist/index.html`. Rode `npm test` e `tools/e2e.py`. Use `tools/demo_duas_sessoes.py` para o caminho cooperativo.
- As listas de scripts compartilhados ficam em `build.js`, `server/server.js` e `tests/helpers.js`.
- Arte Clássica em `client/sprites.js`. Modo Detalhado em `client/arte-hd.js` e `client/arte-dcss.js`. `RV.DCSS` é embutido por `client/assets-build.js`. A configuração em `localStorage.rv_gfx` aceita `hd` e `classico`.
- Para refazer o atlas, consulte `assets/dcss/CREDITOS.txt`. As tabelas são geradas por `tools/dcss/escolhas.js` e o atlas por `tools/dcss/atlas.py`. Preserve o formato de personagens antigos. `RV.equipmentLook` monta os seis campos visuais do equipamento, e `RV.appearanceOf` valida as três opções de aparência.
- Para novas comparações, suba duas revisões localmente, com portas e pastas de dados separadas. Aponte `RUNAVAR_CONFIG` para um JSON com `{"testCommands":true}`. Rode `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7200 http://localhost:7202 docs/comparacao-1.25` com Playwright e Pillow disponíveis. Ajuste rótulos e pasta para a versão seguinte.
- Coordenadas para repetir as fotos: `vila_brasa 27 25`, `bosque_sussurrante 8 23`, `porto_salgado 41 14`, `cripta_brasa 8 9`. O script entra no jogo, usa `/ir mapa x y`, captura `#view`, desenha a grade com `RV.SP.creature`, `RV.SP.item` e `RV.SP.fx`, e desliga a luz dinâmica para facilitar a comparação.

## Próxima atualização sugerida

1. Comece por um herói com quadros originais de frente, costas e perfis. Faça primeiro um conjunto completo de andar, corpo a corpo, arco e magia para uma vocação. Valide o encaixe de arma, elmo e escudo e o tamanho na tela do celular antes de expandir. Avalie o LPC como referência ou ativo conforme licença e atribuição, sem assumir que houve aprovação para adotar a licença.
2. Refine as áreas lado a lado com as cenas já salvas. Priorize menos repetição nas bordas, mais silhuetas específicas por bioma e fachadas de construção distinguíveis. Teste o contraste da água e das criaturas também com a luz ligada.
3. Dê quadros próprios às criaturas mais vistas e aos chefes principais. Compare a leitura dos ataques enquanto o personagem se move. Revise as texturas restantes e o contraste dos botões no celular.
4. Atualize `RV.VERSION`, as notas e a página visual. Rode os testes, valide no navegador e abra um PR para o dono. Entregue o prompt de continuidade atualizado.

## Regras e pendências do dono

- Use branches `runavar-vX.Y` e abra PR com `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. Use `git -c push.negotiate=true push`. O dono faz o merge. Registre a autoria real de cada sessão.
- Sem acesso a senhas, chaves ou dados de pagamento do usuário. O próprio dono configura credenciais e integrações. Respeite os bloqueios do proxy do projeto. Evite tags via push. Só dispare `release.yml` com `versao` quando o dono pedir.
- Use arte original ou de licença livre verificada e com crédito. Jamais copie arte de Tibia ou Lootera. CC BY exige atribuição e CC BY-SA também exige preservar a licença aplicável ao material derivado.
- Google Play segue pausado. Backup Backblaze B2, e-mail Brevo, história do autor, revisão do inglês por um falante fluente e publicação de releases dependem do dono.
