# Continuação do RUNAVAR — A Marca da Cinza

Continue o MMORPG em pixel art do repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar). O dono prefere português simples e comparações na mesma situação de jogo. Entregue uma página de antes e depois e um prompt atualizado a cada versão.

## Estado atual

- A 1.26 foi integrada pelo PR #15. A 1.27 parte de `87e4e95` e está no branch `runavar-v1.27`. Confira no GitHub se esse branch já entrou na `main` antes de escolher a base.
- Guardião Oco, Akhet e Hjalmor têm quatro poses próprias de ataque no Detalhado. O Guardião ergue fragmentos, Akhet concentra selos e o Jarl ergue o martelo. As ilustrações base vêm do atlas licenciado que já existia. Os fragmentos, selos e detalhes do martelo são desenhados pelo Runavar.
- O servidor envia início, atualização de prazo e impacto do ataque preparado. Um atordoamento que adia o golpe reenvia as casas marcadas com o tempo restante. No Detalhado, os avisos aparecem sobre a iluminação, com contorno claro e barra de progresso. O dano, alcance e área seguem as regras existentes.
- O herói mantém a base 48 × 52 e o equipamento em camadas. Cada vocação ganhou perfil de passo, roupa e conjuração. A 1.27 também acrescentou ondulações de areia, marcas na neve e no gelo e pequenos charcos e junco no pântano.
- A página `docs/comparacao-1.27/index.html` compara a 1.26, a 1.27 e o Clássico. Além das cenas anteriores, traz Pântano de Morvena (30,20), Deserto de Kahr’Sun (54,22), Picos de Gelo Eterno (10,32) e quadros dos três chefes.

## Próximo ciclo sugerido

1. Repita os preparos em combate real com dois jogadores, especialmente sob múltiplas ameaças e com o mapa escuro. Verifique a leitura dos avisos quando o jogador entra na área depois do início de um ataque.
2. Escolha um chefe móvel e um invocador para o próximo conjunto de poses. Amplie a animação dos outros monstros mais vistos sem encurtar a janela de reação dos jogadores.
3. Dê mais distinção às vocações com equipamento avançado. Compare Ritualista e Arcanista em tela pequena e teste armaduras, mãos ocupadas e montagem. Considere ajustar a leitura dos impactos de magia e dos projéteis.
4. Refaça as mesmas cenas e acrescente uma comparação do combate em movimento. Atualize as notas, a versão e este prompt. Rode build, testes e teste de navegador. Abra um PR para revisão.

## Ferramentas e regras

- `node build.js`, `npm test` e `tools/e2e.py`. Para comparar revisões, use dois servidores locais com `{"testCommands":true}` em `RUNAVAR_CONFIG` e dados separados. Exemplo: `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7270 http://localhost:7271 docs/comparacao-1.27`. O script usa Playwright e Pillow.
- O terreno e as diferenças por bioma ficam em `client/arte-hd.js`. As poses ficam em `client/arte-dcss.js`. A integração dos eventos e do aviso de chão fica em `client/client.js`. O motor envia os eventos em `shared/engine.js` e o teste de atordoamento está em `tests/engine.test.js`.
- Use arte original ou de licença livre verificada e com crédito. O atlas existente está documentado em `assets/dcss/CREDITOS.txt`. Evite copiar conteúdo ou arte de Tibia e Lootera.
- Use branches `runavar-vX.Y`, `git -c push.negotiate=true push` e PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge. Registre a autoria real da sessão. Só dispare release se ele pedir.
- Credenciais, serviços de pagamento, integrações e publicação no Google Play ficam com o dono. Respeite os bloqueios do proxy do projeto.
