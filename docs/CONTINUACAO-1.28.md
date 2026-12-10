# Continuação do RUNAVAR — A Marca da Cinza

Continue o MMORPG em pixel art do repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar). O dono prefere português simples, atualização por PR, comparação na mesma situação de jogo e um prompt de continuidade.

## Estado atual

- A 1.27 foi integrada pelo PR #16. A 1.28 parte de `bc03ffc` e está no branch `runavar-v1.28`. Confira o estado da `main` e do PR no GitHub antes de iniciar outra versão.
- O servidor agora inclui as áreas dos ataques em andamento na atualização da visão do personagem. Quem entra na cripta depois de o chefe começar a preparar o golpe recebe os avisos com o tempo restante. Áreas sobrepostas exibem uma única borda, a barra do impacto mais próximo e um sinal de mais para as demais ameaças. Dano e tempo de reação seguem as regras existentes.
- Ixquema ergue e chicoteia a cauda. Morvena ganhou bolhas e poses de conjuração ao invocar uma cria. As poses usam desenhos originais sobre as ilustrações-base do atlas já licenciado. Escudos de torre e avançados têm uma silhueta diferente, e armas mágicas avançadas aparecem com cor própria durante a conjuração.
- A página `docs/comparacao-1.28/index.html` inclui a cripta escura pelo ponto de vista do segundo jogador, depois de começarem dois ataques. Também compara quadros dos chefes, biomas e modo Clássico. Em celular foi testada a entrada e a atualização das duas áreas até os dois impactos.

## Próxima atualização sugerida

1. Reaproveite a cena de combate em grupo para revisar a legibilidade dos projéteis, curas e condições. Compare Ritualista e Arcanista lado a lado, com equipamento inicial e avançado e com montaria.
2. Dê poses próprias ao chefe final Nhal’Zur. Comece pela onda de fogo e a área de morte, mantendo as áreas e os tempos definidos no motor. Compare o que o jogador vê à distância e em uma tela de celular.
3. Avalie se as explosões deixadas após a morte de um monstro também precisam ser reenviadas quando alguém entra com o efeito em andamento. Na 1.28 elas seguem o envio original por evento.
4. Suba os servidores locais das duas revisões, gere o antes e depois, rode build, testes e teste de navegador. Atualize as notas, a versão e este prompt e abra o PR para o dono.

## Ferramentas e regras

- `node build.js`, `npm test` e `tools/e2e.py`. Para comparar revisões, use dois servidores locais com `{"testCommands":true}` em `RUNAVAR_CONFIG` e diretórios de dados diferentes. Exemplo: `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7280 http://localhost:7281 docs/comparacao-1.28`. O script usa Playwright e Pillow.
- O motor de jogo está em `shared/engine.js` e a integração de avisos em `client/client.js`. Consulte `docs/PROTOCOLO.md` para o campo `aw`. As poses e o desenho de equipamento ficam em `client/arte-dcss.js`. Há um teste de chegada tardia e sobreposição em `tests/engine.test.js`.
- Use arte original ou de licença livre verificada e com crédito. O atlas existente está documentado em `assets/dcss/CREDITOS.txt`. Evite copiar conteúdo ou arte de Tibia e Lootera.
- Use branches `runavar-vX.Y`, `git -c push.negotiate=true push` e PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge. Registre a autoria real da sessão. Só dispare release se ele pedir.
- Credenciais, serviços de pagamento, integrações e publicação no Google Play ficam com o dono. Respeite os bloqueios do proxy do projeto.
