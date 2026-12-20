# Continuação do Runavar após a 1.64 (balanço)

## Antes de começar

- Atualize as referências remotas.
- Confira o último PR integrado à `main` e os PRs abertos:
  - a 1.64 foi feita em cima da 1.63, então o PR da 1.64 também traz a 1.63 (#55);
  - o #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre: outras sessões podem estar trabalhando em paralelo.

O dono não é programador. Responda em português simples. A cada versão, entregue:
- o PR (branch `runavar-vX.Y`; o merge é do dono);
- uma comparação visual, quando houver mudança visual;
- um prompt de continuação como este.

## O que a 1.64 fez

A 1.64 aplicou as seis sugestões de balanço que o dono aprovou depois da auditoria da 1.63. A curva de experiência não mudou, então ninguém perde nível. Os testes novos estão em `tests/balanco.test.js`.

1. **Ritmo**
   - `RV.CONFIG.farmXp` passou de 3 para 1. Com o `LOW_LEVEL_XP`, o começo rende 4x (antes 12x).
   - A caça automática se libera no nível 8 (`RV.CONFIG.huntMinLevel`).
2. **Abismo**
   - `RV.mapXpBonus` agora usa o nível do mapa: +1% por nível, até +75%. Antes usava a posição do mapa na lista, o que dava +75% a todo o Abismo.
   - O Abismo rende `RV.CONFIG.abyssXp` (0,75) disso.
   - O portal do andar 1 abre no nível 15.
   - O Atlas mostra o bônus real, que pode ser negativo no Abismo.
3. **Fim de jogo**
   - Fragmentos Abissais caem a partir do andar 20 (`FRAG_ANDAR` em `bestiario.js`): 2% de chance por abate no andar 20, subindo até 12%.
   - Os chefes do andar soltam 1 fragmento, mais 1 a cada 10 andares.
   - Abaixo do andar 10, o ataque das criaturas sobe 2% por andar, até +60%.
   - Nhal'Zur passou a ter 60 mil de vida, ataque 260 e armadura 55.
4. **Morte e PvP**
   - Na morte para monstro, o equipamento nunca cai. Da mochila caem 1 ou 2 itens.
   - O corpo é do dono por 10 minutos (`RV.CONFIG.playerCorpseMs`). O aviso de morte diz o mapa e a posição.
   - As quatro cidades viraram `pvp: 'safe'`.
   - Uma morte injustificada de alguém 50 ou mais níveis abaixo dá Marca rubra na hora.
5. **Ouro**
   - O aprimoramento passou a custar `(u+1)² × nível do item × 60` moedas (antes `(u+1) × nível × 40`).
   - O barco cobra 3 moedas por nível a partir do nível 20 (`RV.boatFare`).
   - O Pergaminho da Caça acumula no máximo 3 horas.
6. **Missões extras**
   - Abates de missões do tipo "kill" e dos passos "kill" contam na caça automática dentro das áreas de caça (`isFarmZone`).
   - Itens de missão e o chefe final continuam pedindo o jogador no comando.

## Medições (simulador `tools/simular-caca.js`, caça perfeita, com poções)

| Situação | Antes (1.63) | Depois (1.64) |
|---|---|---|
| Nível 10, Campos de Aurora | 66 mil XP/h | 16 mil XP/h |
| Nível 35, Abismo 3 | 1,9 milhão XP/h | 165 a 390 mil XP/h |
| Nível 65, Abismo 5 vs. Abismo de Cristal | Abismo igual ou acima | Abismo ~1,3x |
| Nível 200, Abismo 16 (Arcanista) | 16,3 milhões XP/h | 3,8 milhões XP/h |
| Nível 80 (Guardião) | poucas horas | ~17 h |
| Nível 200 (Guardião com equipamento da faixa) | ~18 h | ~68 h |

O simulador não tem pausas para viajar, comprar ou morrer. Um jogador real deve levar 1,3 a 1,5 vez mais.

Para ajustar o ritmo sem mexer na curva:
- `RV.CONFIG.farmXp` muda tudo;
- `RV.LOW_LEVEL_XP` muda só o começo;
- `RV.CONFIG.abyssXp` muda só o Abismo.

Sem equipamento, o Guardião já não sobrevive nos andares fundos. Isso é intencional.

## Pendências (ordem sugerida)

### Precisam de decisão do dono

1. Ouro: casas e estandartes de guilda pagos e visuais vendidos por ouro (hoje o visual só se escolhe na criação). Os visuais VIP continuam exclusivos. O sistema VIP (etapa 1) espera o pedido do dono; veja o plano em https://claude.ai/artifact/3vLc1HMJgpv2FWUUKMh2YH.
2. Depois de alguns dias com jogadores reais, conferir se o nível 80 em ~20 h e o 200 em ~100 h se confirmam (`/metricas` ou os registros de morte e nível).

### Técnicas (podem ser feitas direto)

1. Minério de Ferro duplicado: unificar os dois itens ou aceitar ambos na evolução e na missão do Borin.
2. Barra de atalhos do iniciante: mostrar a magia trancada com "nv X".
3. Celular: janelas como folha inferior, HUD empilhado, textos de WASD para quem joga no toque.
4. Segurança ainda pendente:
   - bloqueio de senha por conta;
   - mensagens de login que revelam se a conta existe;
   - `scrypt` assíncrono;
   - cabeçalhos CSP, X-Frame-Options e HSTS;
   - lista de endpoints do Web Push;
   - fsync;
   - meta crescendo sem limite.
5. Duas sessões na mesma conta: a segunda fica presa, sem aviso.
6. Os PNGs embutidos em base64 poderiam virar arquivos com cache longo.
7. A dica da caça automática ainda não tem tradução em inglês em `lang-en.js`.

## Como validar

- `node build.js`, depois `npm test` (120 testes) e `tools/e2e.py` (porta 7171).
- O servidor guarda o `dist` na memória: reinicie-o a cada build. Pare só os processos que você mesmo iniciou.
- Ritmo: `node tools/simular-caca.js guardiao 80 abismo_6 5 80 t1_espada,t1_elmo,t1_couraca,t1_grevas,t1_botas,t1_escudo`.
- Contas de teste: `node tools/contas-teste.js` com o servidor local em modo de teste (o arquivo `contas-teste.json` nunca vai para o Git).

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
