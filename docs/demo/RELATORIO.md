# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-09 23:38. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha fej e Lume fej na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 12, ouro 594 |
| B: missão entregue com recompensa | ok | nível 12, ouro 589 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,23,0) nível 12 xp 22221 ouro 594 itens 5 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,24,0) nível 12 xp 22221 ouro 589 itens 6 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.3s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-i4l78765)
[   7.9s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha fej e Lume fej na Vila de Brasa
[  16.7s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  18.2s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  20.4s] OK   grupo formado com os dois
[  23.5s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  26.9s]   luta piso1: A cripta_brasa (13,17) vida 285/285 alvo 0 · B cripta_brasa (12,15) vida 195/195 · chefe None
[  42.5s]   luta piso1: A cripta_brasa (41,20) vida 188/381 alvo 987 · B cripta_brasa (37,18) vida 202/243 · chefe None
[  46.6s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  47.6s] OK   os dois desceram ao segundo piso (Z = -2)
[  67.1s]   luta chefe: A cripta_brasa_2 (33,13) vida 311/381 alvo 0 · B cripta_brasa_2 (33,9) vida 192/243 · chefe [34, 9, 100]
[  82.8s]   luta chefe: A cripta_brasa_2 (33,10) vida 375/381 alvo 1018 · B cripta_brasa_2 (33,9) vida 159/243 · chefe [34, 9, 64]
[  97.1s]   luta chefe: A cripta_brasa_2 (33,10) vida 381/381 alvo 1018 · B cripta_brasa_2 (33,9) vida 130/243 · chefe [34, 9, 37]
[ 112.4s]   luta chefe: A cripta_brasa_2 (33,10) vida 381/381 alvo 1018 · B cripta_brasa_2 (33,9) vida 141/243 · chefe [34, 9, 0]
[ 113.4s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 131.3s] OK   A: missão entregue com recompensa — nível 12, ouro 594
[ 132.8s] OK   B: missão entregue com recompensa — nível 12, ouro 589
[ 134.5s] servidor reiniciado
[ 139.7s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,23,0) nível 12 xp 22221 ouro 594 itens 5
[ 139.8s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,24,0) nível 12 xp 22221 ouro 589 itens 6
[ 139.9s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
