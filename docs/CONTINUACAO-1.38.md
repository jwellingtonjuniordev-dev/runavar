# Continuação do Runavar após a 1.38

## Antes de propor mudanças

1. Atualize as referências remotas. Confira o último PR integrado à `main`, os PRs abertos, o diff e o estado da CI.
2. Teste os fluxos diretamente afetados. Para arte, compare na mesma escala e nas mesmas condições.
3. Relate o que entrou, os achados e as lacunas. Proponha melhorias com benefício, esforço e teste esperado. Aguarde a escolha do dono antes de começar outra versão.

## Entregue

- Os modelos da referência recebem elmo, traje, calças, botas, arma e escudo do atlas. Novos personagens podem escolher cores e tom de pele. O site mostra as oito variantes.
- Três setores visitados desbloqueiam a visualização completa da região e, nas áreas de caça, o teleporte. Destinos inéditos mantêm a rota a pé.
- Viagens de farm ativam a caça quando o destino é confirmado. Rotas de missão, tarefas, missões extras e evoluções impedem o uso da caça automática enquanto pertinentes.
- As quatro vocações ganham missões de recolha no nível 30, com entrega na zona protegida da Vila de Brasa, um nome de classe evoluída e mais cinco pontos num atributo.
- Pedidos de amizade exigem resposta. A Forja está no menu e as janelas abrem ancoradas, podendo ser arrastadas pelo título. Montarias estão desativadas, e os dados legados foram preservados.

## Próximas propostas a reavaliar

- Reavaliar a espera de 20 segundos por um alvo quando uma passagem temporariamente bloqueada volta a abrir.
- Medir o desempenho móvel e rever os pontos de encaixe da armadura nos perfis.
- Retomar a proposta de reflexos na água perto de pontes, cais e margens.

Use `node build.js`, `npm test` e `tools/e2e.py`. Abra um PR para revisão. O dono faz o merge e autoriza releases.
