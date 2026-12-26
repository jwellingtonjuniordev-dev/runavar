# Continuação do Runavar após a 1.69 (renascimento mais rápido)

## Antes de começar

- Atualize as referências remotas e confira o último PR integrado à `main` e os PRs abertos. O #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`), a comparação visual quando houver mudança visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9) e um prompt como este. O merge é do dono; as versões 1.68 e 1.69 foram integradas por pedido expresso dele ("pode publicar").

## O que a 1.69 fez

Valores escolhidos pelo dono:
- `farmRespawnMs` 6000 (média; sorteio de 70% a 130%), antes 25000.
- `bossRespawnMs` 180000, antes 300000. Vale também para o chefe final.
- `respawnClear` 3 casas, antes 8 fixo no código; `respawnRetryMs` 2000, antes 8000.

O servidor instalado lê `/etc/runavar/config.json`, uma cópia feita na instalação. Por isso `server/server.js` tem `OLD_DEFAULTS`: um valor igual ao padrão antigo é ignorado e vale o novo. Ao mudar outro padrão que exista em `server/config.json`, acrescente-o ali.

## Medições (`tools/simular-caca.js`, 10 min, média de 6 rodadas)

| Situação | XP/h 1.68 | XP/h 1.69 | Mortes por rodada na 1.69 |
|---|---|---|---|
| Guardião 20, Recifes, sem equipamento | 137 mil | 76 mil | 1 a 3 (antes 0) |
| Guardião 20, Recifes, equipado | 196 mil | 352 mil | 0 |
| Guardião 35, Tumbas | 297 mil | 442 mil | 0 |
| Guardião 65, Abismo de Cristal | 405 mil | 544 mil | 0 |
| Arcanista 100, Abismo 9, equipamento fraco | 1,22 milhão | 1,09 milhão | 1 a 3 (antes 0 a 1) |

As metas de ritmo da 1.64 (nível 80 em ~20 h, 200 em ~100 h) encurtam. Se o dono achar rápido demais, `farmXp` ajusta só a experiência.

## Pendências (ordem sugerida)

1. Ouvir os jogadores sobre dificuldade e excesso de ouro com o novo ritmo.
2. Conferir o giro da tela num celular real (1.68).
3. Pendências anteriores: ver CONTINUACAO-1.68 e CONTINUACAO-1.67.

## Como validar

- `node build.js`, depois `npm test` (139 testes) e `tools/e2e.py` (porta 7171).
- `tests/renascimento.test.js` cobre os tempos e a distância.
- Pare só os processos que você mesmo iniciou.

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
