# Demonstração com duas sessões simultâneas

Gerado por `tools/demo_duas_sessoes.py` em 2026-12-09 22:54. Duas abas do Chromium, cada uma com sua conta, no mesmo servidor autoritativo.

Preparação declarada: o servidor da demonstração liga `testCommands` só para `/nivel 10` e 20 poções nos personagens novos. Deslocamento, missão, grupo, combate e entrega usam os comandos normais do cliente.

**Resultado: tudo passou** (13/13 verificações)

| Verificação | Resultado | Detalhe |
|---|---|---|
| duas sessões no mesmo servidor, cada uma vendo a outra | ok | Tocha iaj e Lume iaj na Vila de Brasa |
| A: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| B: aceitou A Chama Fria com a Irmã Lucena | ok |  |
| grupo formado com os dois | ok |  |
| os dois desceram da vila para a Cripta (Z = -1) | ok | A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1) |
| 6 Acólitos Cinzentos derrotados; etapa concluída para os dois | ok | etapas A=2 B=2 |
| os dois desceram ao segundo piso (Z = -2) | ok |  |
| Guardião Oco derrotado em grupo; os dois receberam a etapa | ok |  |
| A: missão entregue com recompensa | ok | nível 13, ouro 629 |
| B: missão entregue com recompensa | ok | nível 13, ouro 630 |
| A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,24,0) nível 13 xp 23734 ouro 629 itens 5 |
| B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) | ok | vila_brasa (30,23,0) nível 13 xp 23734 ouro 630 itens 6 |
| nenhum erro de JavaScript nas duas sessões | ok |  |

## Registro

```
[   0.3s] servidor de demonstração em http://127.0.0.1:7311 (dados em /tmp/runavar-demo-j3t1yqeg)
[   7.9s] OK   duas sessões no mesmo servidor, cada uma vendo a outra — Tocha iaj e Lume iaj na Vila de Brasa
[  16.6s] OK   A: aceitou A Chama Fria com a Irmã Lucena
[  18.1s] OK   B: aceitou A Chama Fria com a Irmã Lucena
[  20.1s] OK   grupo formado com os dois
[  23.2s] OK   os dois desceram da vila para a Cripta (Z = -1) — A em cripta_brasa (10,9,-1), B em cripta_brasa (9,8,-1)
[  27.4s]   luta piso1: A cripta_brasa (15,19) vida 285/285 alvo 0 · B cripta_brasa (12,17) vida 195/195 · chefe None
[  43.1s]   luta piso1: A cripta_brasa (22,24) vida 242/381 alvo 955 · B cripta_brasa (22,21) vida 202/243 · chefe None
[  70.5s] OK   6 Acólitos Cinzentos derrotados; etapa concluída para os dois — etapas A=2 B=2
[  75.6s] OK   os dois desceram ao segundo piso (Z = -2)
[  95.2s]   luta chefe: A cripta_brasa_2 (33,9) vida 232/381 alvo 1018 · B cripta_brasa_2 (33,13) vida 185/243 · chefe [36, 7, 100]
[ 110.6s]   luta chefe: A cripta_brasa_2 (34,8) vida 183/381 alvo 1018 · B cripta_brasa_2 (33,11) vida 193/243 · chefe [35, 7, 65]
[ 125.8s]   luta chefe: A cripta_brasa_2 (34,8) vida 402/404 alvo 1018 · B cripta_brasa_2 (33,11) vida 221/256 · chefe [35, 7, 7]
[ 129.8s] OK   Guardião Oco derrotado em grupo; os dois receberam a etapa
[ 156.8s] OK   A: missão entregue com recompensa — nível 13, ouro 629
[ 158.3s] OK   B: missão entregue com recompensa — nível 13, ouro 630
[ 160.0s] servidor reiniciado
[ 165.1s] OK   A: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,24,0) nível 13 xp 23734 ouro 629 itens 5
[ 165.1s] OK   B: progresso recuperado após reconectar (posição X/Y/Z, experiência, ouro, itens e missão) — vila_brasa (30,23,0) nível 13 xp 23734 ouro 630 itens 6
[ 165.2s] OK   nenhum erro de JavaScript nas duas sessões
```

Capturas: arquivos `*-A.png` (Guardião) e `*-B.png` (Ritualista) nesta pasta.
