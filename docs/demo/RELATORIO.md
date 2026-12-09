# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-09 22:34. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha aae e Lume aae na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 12, ouro 583 |
| B: missão entregue com recompensa | ok | nível 12, ouro 583 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,23,0) nível 12 xp 21572 ouro 583 itens 4 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,24,0) nível 12 xp 21572 ouro 583 itens 6 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.3s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-45ovt_b0)
[   8.2s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha aae e Lume aae na Vila de Brasa
[  17.1s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  18.6s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  20.7s] OK   grupo formado com os dois
[  23.7s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  28.0s]   luta piso1: A cripta_brasa (15,19) vida 285/285 alvo 0 · B cripta_brasa (14,17) vida 195/195 · chefe None
[  43.7s]   luta piso1: A cripta_brasa (29,24) vida 255/381 alvo 986 · B cripta_brasa (26,22) vida 156/243 · chefe None
[  52.9s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  58.0s] OK   os dois desceram ao segundo piso (Z = -2)
[  78.4s]   luta chefe: A cripta_brasa_2 (34,10) vida 289/381 alvo 0 · B cripta_brasa_2 (35,7) vida 164/243 · chefe [36, 6, 100]
[  94.0s]   luta chefe: A cripta_brasa_2 (36,7) vida 345/381 alvo 1018 · B cripta_brasa_2 (35,7) vida 163/243 · chefe [36, 6, 65]
[ 109.2s]   luta chefe: A cripta_brasa_2 (36,7) vida 314/381 alvo 1018 · B cripta_brasa_2 (35,7) vida 162/243 · chefe [36, 6, 43]
[ 123.4s]   luta chefe: A cripta_brasa_2 (36,7) vida 349/381 alvo 1018 · B cripta_brasa_2 (35,7) vida 176/243 · chefe [36, 6, 11]
[ 133.6s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 151.6s] OK   A: missão entregue com recompensa — nível 12, ouro 583
[ 153.1s] OK   B: missão entregue com recompensa — nível 12, ouro 583
[ 154.8s] servidor reiniciado
[ 160.1s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,23,0) nível 12 xp 21572 ouro 583 itens 4
[ 160.1s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,24,0) nível 12 xp 21572 ouro 583 itens 6
[ 160.2s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
