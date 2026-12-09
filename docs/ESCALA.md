# Escala: quantos jogadores aguenta e como crescer

## Teste de carga

`node tools/carga.js 200` liga um mundo com 200 robôs que andam, caçam no automático (incluindo nos andares do Abismo), falam e trocam de mapa. Resultado na 1.19, numa máquina de 2 núcleos:

| Medida | Valor |
|---|---|
| Turno do mundo, média | 15,5 ms (limite confortável: 50 ms) |
| Turno do mundo, pior 1% | 46 ms |
| Tráfego por jogador | 7,1 KB/s |
| Memória do processo | 178 MB |

Com isso um VPS simples (1 vCPU, 1 GB) atende 200 jogadores. O limite padrão é `maxPlayers: 200` no `config.json`; suba aos poucos e acompanhe `tickMs` em `/health`.

## O que deixa o servidor rápido

- Cada mapa guarda a lista das próprias criaturas e jogadores, então monstros só procuram alvos no próprio mapa.
- Só é enviado para cada jogador o que está perto dele.
- As gravações passam por uma fila que junta mudanças do mesmo personagem.

## Para passar de 500 jogadores: mais mundos

Um processo Node usa um núcleo. O caminho mais simples é rodar **vários mundos** (como servidores separados de um MMO), cada um com sua porta e sua pasta de dados:

1. Copie o serviço `runavar` para `runavar-2` com `PORT=7172` e `RUNAVAR_DATA=/opt/runavar/data2`.
2. No proxy (Caddy/Nginx), aponte `mundo2.seu-dominio` para a porta 7172.
3. Liste os mundos no `config.json` de cada servidor (veja "Vários mundos" em [SERVIDOR.md](SERVIDOR.md)): o site e a tela de entrada mostram a escolha.

Com Upstash, dê a cada mundo um prefixo de chaves diferente com a variável `RUNAVAR_PREFIX` (por exemplo `rv2`). Personagens não passam de um mundo para outro.
