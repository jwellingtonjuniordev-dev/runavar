# Continuação do Runavar após a 1.33

Repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar). O dono prefere português simples, antes e depois nas mesmas coordenadas e um prompt atualizado por versão. Confira a `main`, os PRs e o próximo número livre antes de iniciar. Há outras sessões desenvolvendo o jogo.

## Entregue

- A 1.32 já compunha as quatro vocações com peças ilustradas do atlas. A 1.33 aplica a lógica de encaixe do estudo à arte já usada no jogo. Em `client/arte-dcss.js`, corpo, calça e botas recebem a passada antes da composição. Armas e escudos têm movimento e ordem de desenho próprios. Guardião, Batedor, Arcanista e Ritualista funcionam no cliente comum, inclusive retratos e montarias. A arte mantém o tamanho da 1.32. A escala maior do estudo original segue como referência.
- Equipamento vem de `RV.equipmentLook`, na ordem de elmo, traje, calça, botas, arma e escudo. Aparência vem de `RV.lookOf`. Cada item atual desses seis espaços tem mapa no atlas. O clássico mantém seu renderizador.
- Nhal’Zur tem poses próprias para a onda de fogo e a área de morte, sincronizadas pelos avisos existentes. Os projéteis elementais ganharam rastros curtos no Detalhado. Explosões de monstros mortos entram na lista `aw` com ID negativo, permitindo aviso tardio sem alterar a duração ou o dano.
- A água ao lado da madeira ganha sombra de contato. Cais e pontes têm bordas com estacas, e areia junto à água aparece mais escura.
- O antes e depois em `docs/comparacao-1.33/index.html` inclui as mesmas coordenadas do ciclo anterior, equipamento inicial e avançado, montarias, poses do chefe final e celular.

## Próxima atualização sugerida

1. Revise as curas, condições e impactos em combate com mais de um jogador. Compare Ritualista e Arcanista em armadura avançada e com montaria, mantendo a diferença entre o brilho de conjuração e o impacto no alvo.
2. Continue a melhoria da água com reflexos suaves em escala de mapa e teste sob luz dinâmica. Confira as bordas de pontes estreitas, cais em ângulo e margem de deserto.
3. Avalie ilustrações próprias de costas e perfil para NPCs e heróis, mantendo a altura atual e o alinhamento das camadas. Teste Teodric e Mirela primeiro no mesmo enquadramento da Vila de Brasa. Use arte original ou livre com crédito, e preserve a licença de redistribuição.
4. Atualize as notas, a versão e este prompt. Rode build, testes, percurso no Chromium e antes e depois. Abra um PR para revisão.

## Ferramentas e regras

- `node build.js`, `npm test`. Para a verificação de navegador, suba um servidor local com `{"testCommands":true}` em `RUNAVAR_CONFIG` e rode `CHROME_PATH=/usr/bin/chromium python tools/e2e.py http://localhost:7331 /tmp/runavar-e2e`.
- Comparação com duas revisões, servidores e dados separados: `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7330 http://localhost:7331 docs/comparacao-1.33`. O script usa Playwright e Pillow. Reinicie o servidor depois de gerar outro build.
- Arte do atlas e suas regras de reprodução em `assets/dcss/CREDITOS.txt`. Evite copiar conteúdo ou arte de Tibia e Lootera.
- Use branches `runavar-vX.Y`, `git -c push.negotiate=true push` e PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge. Só dispare release se o dono pedir.
- Credenciais, serviços de pagamento, integrações e publicação no Google Play ficam com o dono. Respeite os bloqueios do proxy do projeto.
