# Continuação do Runavar após a 1.35

Repositório [jwellingtonjuniordev-dev/runavar](https://github.com/jwellingtonjuniordev-dev/runavar).

## Antes de propor mudanças

1. Rode `git fetch origin` e confira no GitHub o último PR integrado à `main`. Registre número, link, data e commit do merge. Confira também os PRs abertos.
2. Revise o diff e o código atual da `origin/main`. Verifique quais mudanças continuam presentes e quais já foram alteradas depois do merge.
3. Confira a CI e teste os fluxos diretamente afetados. Registre resultados e lacunas de validação. Para mudanças visuais, compare as mesmas coordenadas, horários e opções gráficas.
4. Apresente os achados antes das propostas. Priorize cada proposta pelo problema observado, benefício, esforço e forma de validar. Recomende a primeira e aguarde a escolha do dono antes de implementar.

## Histórico da 1.35

- O PR #25 introduziu a espera pela confirmação do servidor ao pisar numa saída.
- A 1.35 descarta animações de morte já ativas no cliente e eventos da origem ainda pendentes no servidor quando o jogador muda de mapa. Jogadores que ficam na origem continuam recebendo esses eventos.
- A suíte do motor cobre a separação das filas entre origem e destino. `tools/e2e_transicao.py` verifica o bloqueio de passos extras com 520 ms de atraso e o descarte da animação de morte no destino.

## Ideias para reavaliar

- Reflexos suaves junto a pontes e cais, com luz dinâmica. Compare capturas nas mesmas coordenadas e meça o tempo de renderização em tela móvel.
- Vistas próprias de perfil e de costas para Teodric e Mirela. Compare as quatro direções na Vila de Brasa, mantendo as proporções da 1.34 e os créditos da arte.

## Verificação e revisão

- Rode `node build.js` e `npm test`.
- Em um servidor local com dados de teste e `{"testCommands":true}` em `RUNAVAR_CONFIG`, rode `CHROME_PATH=/usr/bin/chromium python tools/e2e_transicao.py http://localhost:7357` e o percurso de `tools/e2e.py`.
- Use branches `runavar-vX.Y`, `git -c push.negotiate=true push` e PR via `gh api repos/jwellingtonjuniordev-dev/runavar/pulls`. O dono faz o merge e autoriza releases.
