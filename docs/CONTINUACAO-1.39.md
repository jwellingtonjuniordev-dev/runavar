# Continuação do Runavar após a 1.39

## Antes de propor mudanças

1. Atualize as referências remotas. Confira o último PR integrado à `main`, os PRs abertos, o diff e a CI.
2. Verifique os fluxos diretamente afetados. Para arte, compare na mesma escala e nas mesmas condições.
3. Relate o que entrou, os achados e as lacunas. Proponha melhorias com benefício, esforço e teste esperado. Aguarde a escolha do dono.

## Entregue

- As folhas RGBA da referência continuam em `assets/herois-referencia`. Sem equipamento nem tintas, o quadro corresponde pixel a pixel à folha em cada direção.
- Elmo, torso, calças e botas recebem a textura da grelha do atlas dentro da silhueta da referência. As partes cobertas por capas no verso preservam a ordem visual do desenho. Armas e escudos têm as suas camadas.
- Site e jogo usam oito tintas. É possível voltar à cor original por região. O campo `dyes` guarda as regiões pintadas e mantém a compatibilidade com personagens da 1.38.
- A comparação em `docs/comparacao-1.39/index.html` inclui os oito modelos e os mesmos equipamentos antes e depois.

## Verificação

Use `node build.js`, `npm test` e `tools/e2e.py`. Para comparar roupas, suba dois servidores locais com dados separados e `testCommands` e rode `CHROME_PATH=/usr/bin/chromium python tools/e2e_vestimentas.py http://localhost:7383 http://localhost:7392 docs/comparacao-1.39`. O dono faz o merge e autoriza releases.
