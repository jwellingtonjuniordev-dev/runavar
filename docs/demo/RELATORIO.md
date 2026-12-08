# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-08 21:25. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha aec e Lume aec na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 12, ouro 608 |
| B: missão entregue com recompensa | ok | nível 12, ouro 610 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (29,26,0) nível 12 xp 22739 ouro 608 itens 4 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,23,0) nível 12 xp 22335 ouro 610 itens 7 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.3s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-senpl2ow)
[   8.1s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha aec e Lume aec na Vila de Brasa
[  17.9s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  19.4s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  21.5s] OK   grupo formado com os dois
[  24.5s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  29.0s]   luta piso1: A cripta_brasa (15,19) vida 285/285 alvo 969 · B cripta_brasa (13,18) vida 195/195 · chefe None
[  44.6s]   luta piso1: A cripta_brasa (27,28) vida 248/381 alvo 952 · B cripta_brasa (27,25) vida 168/243 · chefe None
[  56.8s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  67.0s] OK   os dois desceram ao segundo piso (Z = -2)
[  92.6s]   luta chefe: A cripta_brasa_2 (36,6) vida 313/381 alvo 998 · B cripta_brasa_2 (33,13) vida 34/243 · chefe [36, 7, 90]
[ 108.0s]   luta chefe: A cripta_brasa_2 (36,6) vida 234/381 alvo 1018 · B cripta_brasa_2 (37,6) vida 109/243 · chefe [36, 7, 69]
[ 123.2s]   luta chefe: A cripta_brasa_2 (36,6) vida 252/381 alvo 1018 · B cripta_brasa_2 (37,6) vida 150/243 · chefe [36, 7, 53]
[ 138.4s]   luta chefe: A cripta_brasa_2 (36,6) vida 203/381 alvo 1018 · B cripta_brasa_2 (37,6) vida 115/243 · chefe [36, 7, 27]
[ 152.7s]   luta chefe: A cripta_brasa_2 (36,6) vida 175/381 alvo 1018 · B cripta_brasa_2 (37,6) vida 104/243 · chefe [36, 7, 4]
[ 155.7s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 195.9s] OK   A: missão entregue com recompensa — nível 12, ouro 608
[ 197.4s] OK   B: missão entregue com recompensa — nível 12, ouro 610
[ 199.0s] servidor reiniciado
[ 204.2s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (29,26,0) nível 12 xp 22739 ouro 608 itens 4
[ 204.3s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,23,0) nível 12 xp 22335 ouro 610 itens 7
[ 204.3s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
