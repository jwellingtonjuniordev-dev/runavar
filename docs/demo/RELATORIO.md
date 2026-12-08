# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-08 22:20. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha dgi e Lume dgi na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 12, ouro 603 |
| B: missão entregue com recompensa | ok | nível 12, ouro 602 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (28,26,0) nível 12 xp 21961 ouro 603 itens 3 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,25,0) nível 12 xp 21961 ouro 602 itens 5 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.2s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-6bir3fag)
[   8.3s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha dgi e Lume dgi na Vila de Brasa
[  17.1s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  18.7s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  20.8s] OK   grupo formado com os dois
[  23.9s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  28.2s]   luta piso1: A cripta_brasa (15,19) vida 285/285 alvo 0 · B cripta_brasa (14,17) vida 195/195 · chefe None
[  43.8s]   luta piso1: A cripta_brasa (36,21) vida 246/381 alvo 969 · B cripta_brasa (34,20) vida 152/243 · chefe None
[  55.0s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  60.1s] OK   os dois desceram ao segundo piso (Z = -2)
[  80.6s]   luta chefe: A cripta_brasa_2 (33,10) vida 278/381 alvo 0 · B cripta_brasa_2 (35,7) vida 162/243 · chefe [36, 6, 100]
[  96.2s]   luta chefe: A cripta_brasa_2 (37,6) vida 334/381 alvo 1018 · B cripta_brasa_2 (36,5) vida 154/243 · chefe [36, 6, 69]
[ 111.4s]   luta chefe: A cripta_brasa_2 (37,6) vida 340/381 alvo 1018 · B cripta_brasa_2 (36,5) vida 151/243 · chefe [36, 6, 46]
[ 136.7s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 173.8s] OK   A: missão entregue com recompensa — nível 12, ouro 603
[ 175.3s] OK   B: missão entregue com recompensa — nível 12, ouro 602
[ 177.0s] servidor reiniciado
[ 182.2s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (28,26,0) nível 12 xp 21961 ouro 603 itens 3
[ 182.2s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,25,0) nível 12 xp 21961 ouro 602 itens 5
[ 182.3s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
