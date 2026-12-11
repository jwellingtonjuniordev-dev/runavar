# Continuação do Runavar após a 1.34

Confira a `main`, os PRs e o próximo número livre no repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar). O dono prefere versões pequenas, português simples, comparação nas mesmas coordenadas e um prompt atualizado por versão.

## Entregue

- A 1.33 tinha heróis com 30 pixels visíveis em tiles de 32, aranhas e escorpiões que chegavam a 32 e monstros que chegavam a 64. A 1.34 calcula a escala do mapa a partir da silhueta parada. Heróis e NPCs ficam perto de 27 pixels, ratos em 14, aranhas e escorpiões em 20. Criaturas grandes comuns podem chegar a 46 de altura e chefes a 54. O limite de largura preserva a leitura dos corpos mais largos. As montarias têm escala própria, com cavaleiro encaixado acima do ponto de apoio. Retratos e dados salvos continuam usando os formatos existentes.
- A Ritualista agora consegue selecionar um aliado do grupo pela interface e manter a seleção enquanto o alvo estiver ao alcance. O alvo de cura tem contorno verde. A cura em círculo cobre as mesmas casas do efeito visual. A conjuração no personagem e os efeitos de área, recuperação e impacto no alvo têm papéis diferentes.
- Os snapshots carregam bloqueio de movimento, lentidão e veneno. Clientes próximos acompanham a aplicação e a expiração. O bloqueio impede tanto o movimento manual quanto a perseguição automática.
- A comparação em `docs/comparacao-1.34/index.html` inclui a grade na escala do mapa, as mesmas cenas em 1.33 Detalhado e 1.34 Detalhado e Clássico, e a versão para celular.

## Próxima atualização

1. Trabalhe os reflexos da água em escala de mapa e sob luz dinâmica. Comece por pontes estreitas, cais em ângulo e margem de deserto. Compare exatamente as mesmas coordenadas, horários e opções de luz.
2. Em seguida, avalie ilustrações próprias de costas e perfil para Teodric e Mirela. Use a escala do mapa da 1.34 como referência para preservar a leitura das proporções, e mantenha o alinhamento das camadas nas quatro direções. Expanda para os heróis depois de comparar o resultado na Vila de Brasa. Use arte original ou livre com crédito.
3. Atualize as notas, a versão e este prompt. Rode build, testes, percurso no Chromium e antes e depois. Abra um PR para revisão.

## Ferramentas e regras

- `node build.js`, `npm test`. Use um servidor local com `{"testCommands":true}` em `RUNAVAR_CONFIG` e rode `CHROME_PATH=/usr/bin/chromium python tools/e2e.py http://localhost:7341 /tmp/runavar-e2e`.
- Compare com duas revisões, servidores e dados separados. Exemplo `CHROME_PATH=/usr/bin/chromium python tools/comparar_graficos.py http://localhost:7340 http://localhost:7341 docs/comparacao-1.34`. O script usa Playwright e Pillow.
- As regras da arte do atlas estão em `assets/dcss/CREDITOS.txt`. Evite copiar conteúdo ou arte de Tibia e Lootera.
- Use branches `runavar-vX.Y`, `git -c push.negotiate=true push` e PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge. Só dispare release se o dono pedir.
