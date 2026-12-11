# Continuação do Runavar após a 1.37

## Antes de propor mudanças

1. Rode `git fetch origin`; confira o último PR realmente integrado à `main`, o diff, a CI e os PRs abertos.
2. Revise as mudanças no código atual e rode testes dos fluxos afetados. Para arte, compare nas mesmas coordenadas, escala e luz.
3. Apresente os achados, as lacunas de validação e propostas priorizadas com benefício, esforço e teste. Aguarde a escolha do dono antes de implementar.

## Entrega

- Oito modelos da imagem enviada foram recortados, com alfa real, quatro direções e encaixe de armas e escudos do atlas. Perfis ausentes foram derivados de outras vistas. A arte nova está em `assets/herois-referencia` e a comparação em `docs/comparacao-1.37`.
- Cabelo e traje estão fixos nos modelos de referência do modo Detalhado. Os itens equipados mantêm seus efeitos e armas e escudos mudam visualmente. O Clássico usa os próprios sprites.
- A renderização do mapa mostra os heróis a pé mesmo com montaria equipada. A coleção e o bónus de velocidade continuam disponíveis.

## Próximas propostas a reavaliar

1. Verifique a espera da auto-caça quando a passagem desocupa. A revisão da 1.36 confirmou que um alvo pode continuar excluído durante o prazo de 20 segundos após um bloqueio temporário.
2. Confirme se o dono quer variantes independentes de pele, cabelo e roupa na arte de referência. Isso exige camadas desenhadas para as áreas ocultas em cada direção.
3. Retome a avaliação dos reflexos da água junto a cais, pontes e margens, com luz dinâmica e medição de desempenho móvel.

Use `node build.js`, `npm test` e `tools/e2e.py`. Abra um PR para revisão. O dono faz o merge e autoriza releases.
