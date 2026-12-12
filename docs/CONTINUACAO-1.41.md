# Continuação do Runavar após a 1.41

1. Atualize as referências remotas. Confira o último PR integrado à `main`, os PRs abertos, o diff e a CI.
2. Verifique os fluxos diretamente afetados. Para arte, compare na mesma escala e nas mesmas condições.
3. Relate os achados e as lacunas. Proponha melhorias com benefício, esforço e teste esperado. Aguarde a escolha do dono.

## Entregue

- A caça automática ignora monstros sem linha de visão e escolhe o mais próximo que esteja ao alcance ou tenha caminho para uma posição de ataque.
- A perda de visão invalida também um alvo já selecionado. Se o monstro voltar a aparecer, é elegível novamente na próxima seleção.
- As regras da 1.38 para a caça em áreas de farm e o bloqueio durante missões continuam vigentes.

## Validação

Use `node build.js` e `npm test`. Os testes de regressão cobrem as quatro vocações, a troca para o alvo acessível mais próximo e a recuperação de linha de visão. O dono faz o merge e autoriza releases.
