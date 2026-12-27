# Continuação do Runavar após a 1.70 (recargas independentes)

## Antes de começar

- Atualize as referências remotas e confira se o PR da 1.70 foi integrado. **O dono pediu para ser avisado antes de publicar a 1.70: não integre sem o sim dele.**
- O #44 (1.53) continua aberto e não foi revisado. Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`), a comparação visual quando houver mudança visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9) e um prompt como este.

## O que a 1.70 fez

- **`shared/engine.js`:** saiu a recarga global de magias (`gcd`). Cada magia usa `p.spellCd[magia]`; itens usam `p.itemCd[efeito]` (`heal`, `mana`, `food`, `xpboost`), no lugar de `potCd`. `p.autoCd` mantém a caça automática em uma magia por segundo.
- **`client/client.js`:** `onTap` faz o segundo dedo valer (o navegador não gera `click` com outro dedo na tela). Na barra de atalhos, só a alça de mover (`dragging`) conta como arrastar.
- **Testes:** `tests/recargas.test.js`, mais as três contas de teste (iniciante, casual, pro) em celular simulado com dois toques.

## Medição (todas as magias de ataque, um alvo)

| Personagem | Primeira rajada antes | Agora | Dano/s antes | Agora |
|---|---|---|---|---|
| Guardião 10 | 36 | 84 | 33 | 37 |
| Batedor 35 | 209 | 1.076 | 186 | 301 |
| Arcanista 200 | 1.924 | 19.882 | 1.857 | 4.980 |
| Guardião 200 | 1.561 | 7.081 | 1.411 | 2.015 |

Um Guardião 200 tem 5.255 de vida: a rajada do Arcanista 200 pode derrubá-lo de uma vez.

## Pendências (ordem sugerida)

1. Decisão do dono: limitar a rajada entre jogadores (por exemplo, recarga comum curta só contra jogadores, ou dano reduzido).
2. Conferir num celular real os toques com dois dedos e o giro da tela.
3. Pendências anteriores: ver CONTINUACAO-1.69, 1.68 e 1.67.

## Como validar

- `node build.js`, depois `npm test` (142 testes) e `tools/e2e.py` (porta 7171).
- Contas: `node tools/contas-teste.js` com servidor local em modo de teste. O arquivo `contas-teste.json` nunca vai para o Git.
- Dois toques em Playwright: `Input.dispatchTouchEvent`; em `touchEnd`, a lista é de quem **solta**.

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
