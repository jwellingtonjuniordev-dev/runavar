# Desenvolvimento e testes

## Ciclo de trabalho

```bash
DEV=1 node server/server.js     # recarrega o cliente e o site a cada acesso
# edite shared/, client/, site/ e recarregue o navegador
node build.js                   # gera dist/index.html (para o modo offline e para distribuir)
```

Para conteúdo novo, edite `shared/data.js`: itens em `RV.ITEMS`, monstros em `RV.MONSTERS` (o campo `spr` escolhe o molde de pixel art), magias em `RV.SPELLS`, NPCs em `RV.NPCS`, mapas em `RV.MAPS` e ligações em `RV.LINKS`. Rode os testes depois: eles verificam se todos os mapas continuam conectados.

## Testes automáticos

```bash
npm test                          # node --test: motor, fuzz e servidor (~1 min)
node tools/carga.js 150 25        # 150 jogadores por 25 s: tempo de ciclo, banda, memória
python tools/e2e.py http://localhost:7171   # navegador real: cadastro pelo site, login, os 28 mapas
```

| Arquivo | O que cobre |
|---|---|
| `tests/engine.test.js` | 28 mapas determinísticos e alcançáveis; as 28 ligações nos dois sentidos; movimento e velocidade validados; todas as regras de PvP (zona segura, nível 8, modo seguro, Marca Branca, revide, bloqueio de PZ e de logout, 3 mortes → Marca Rubra, perda total, arena, Terra sem Lei, bênção, dano a 60%); saque com prioridade e coleta automática; loja, depósito, magias, equipamento, poções, missão principal, tarefas, atributos, baús, monstros fora da PZ, nomes especiais do JavaScript, serialização |
| `tests/fuzz.test.js` | 30.000 mensagens aleatórias e malformadas de 6 jogadores, verificando que nada quebra e que vida, mana, ouro, mochila, atributos e ocupação continuam válidos |
| `tests/upstash.test.js` | Servidor guardando personagens num Upstash simulado: cadastro, login, reinício sem disco, ranking e quantidade de comandos gastos |
| `tests/server.test.js` | Páginas, cadastro (válido, duplicado, inválido, robô, corpo gigante, vocação falsa), ranking sem dados sensíveis, login, senha errada, login duplicado, mensagens malformadas e excesso de mensagens, frames inválidos, persistência após reinício, limite por IP |
| `tools/carga.js` | Carga com N jogadores andando, falando, curando e atacando |
| `tools/e2e.py` | Teste no navegador (precisa de `pip install playwright` e `playwright install chromium`) |

O CI (`.github/workflows/ci.yml`) roda sintaxe, `npm test`, carga com 80 jogadores e um teste de fumaça do servidor a cada push.

## Resultados da última verificação

| Verificação | Resultado |
|---|---|
| Testes do motor, fuzz, servidor e Upstash | 33 de 33 aprovados |
| Fuzz | 15 rodadas de 30.000 mensagens sem falhas |
| Carga | 150 jogadores: ciclo médio 7 ms (p99 14 ms) de 100 ms; 6,8 KB/s por jogador; 150 MB de RAM. 10 jogadores: 0,5 ms e 1,6 KB/s por jogador |
| Navegador | Site, cadastro, login e os 28 mapas sem erros no console |

Bugs encontrados e corrigidos nesta verificação: palavras como `constructor` e `toString` eram aceitas como magia, atributo, vocação e espaço de equipamento, corrompendo o personagem; o limite de login por IP não era configurável.

## Traduções (inglês)

O jogo é escrito em português. A versão em inglês fica em `client/lang-en.js`: cada linha liga o texto em português ao texto em inglês, e `{}` marca a parte que muda (números, nomes). Exemplo: `"Você pegou {} moedas de ouro.": "You picked up {} gold coins."`. As partes que mudam também são traduzidas (nomes de itens, mapas e criaturas). Os nomes das criaturas geradas do Abismo saem em inglês do próprio `shared/bestiario.js`.

Ao criar um texto novo, acrescente a linha em `client/lang-en.js`. Um texto sem tradução aparece em português, sem quebrar nada. Para achar o que falta, abra o jogo com o navegador em inglês e procure palavras em português na tela.
