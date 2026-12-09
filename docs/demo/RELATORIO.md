# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-09 20:14. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha eci e Lume eci na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 12, ouro 604 |
| B: missão entregue com recompensa | ok | nível 12, ouro 606 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,24,0) nível 12 xp 21875 ouro 604 itens 4 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,23,0) nível 12 xp 21875 ouro 606 itens 5 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.4s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-dt5o25nt)
[   8.2s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha eci e Lume eci na Vila de Brasa
[  17.0s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  18.6s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  20.7s] OK   grupo formado com os dois
[  23.9s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  28.4s]   luta piso1: A cripta_brasa (15,19) vida 285/285 alvo 0 · B cripta_brasa (14,17) vida 195/195 · chefe None
[  44.4s]   luta piso1: A cripta_brasa (22,19) vida 262/381 alvo 976 · B cripta_brasa (25,19) vida 201/243 · chefe None
[  48.5s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  53.6s] OK   os dois desceram ao segundo piso (Z = -2)
[  74.3s]   luta chefe: A cripta_brasa_2 (34,7) vida 261/381 alvo 0 · B cripta_brasa_2 (33,10) vida 216/243 · chefe [35, 7, 100]
[  90.2s]   luta chefe: A cripta_brasa_2 (35,6) vida 206/381 alvo 1018 · B cripta_brasa_2 (33,10) vida 224/243 · chefe [35, 7, 48]
[ 104.6s]   luta chefe: A cripta_brasa_2 (35,6) vida 206/381 alvo 1018 · B cripta_brasa_2 (33,10) vida 231/243 · chefe [35, 7, 13]
[ 109.8s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 127.8s] OK   A: missão entregue com recompensa — nível 12, ouro 604
[ 129.3s] OK   B: missão entregue com recompensa — nível 12, ouro 606
[ 131.0s] servidor reiniciado
[ 136.4s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,24,0) nível 12 xp 21875 ouro 604 itens 4
[ 136.5s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,23,0) nível 12 xp 21875 ouro 606 itens 5
[ 136.6s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
