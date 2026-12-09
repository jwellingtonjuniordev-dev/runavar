# Arte em pixel

> **Desligado desde a 1.6**: o jogo voltou ao estilo clássico procedural. Para religar o pacote, mude `"ativo": false` para `true` em `assets/indice.json`, rode `node build.js` e reinicie o servidor.

A pasta `assets/` guarda o pacote de arte refinado do Runavar (escala nativa de 32 px, ampliação por vizinho mais próximo). O jogo usa esses arquivos e, para o que ainda não tem desenho no pacote, continua com o desenho procedural de `client/sprites.js`.

## O que é usado e onde

| Pasta | Uso no jogo |
|---|---|
| `personagens/` | Jogadores: 4 vocações × masculino/feminino. A cor escolhida na criação repinta a capa/roupa de destaque. |
| `npcs/` | Os 9 NPCs (Teodric, Mirela, Borin, Yara, Ondina, Kaia, Varga, Aldric, Hollis). |
| `criaturas/` | 16 monstros e os 10 chefes (chefes em quadros de 64 px). |
| `itens/` | Os sete fragmentos e a Coroa Restaurada. |
| `efeitos/` | Fogo, raio, gelo, cura, impacto, eclipse (morte), renascer (portal e nível) e cinzas. |
| `tilesets/` | Chão principal e caminhos de cada uma das 26 regiões. |
| `cenarios/` | Imagens das regiões na seção **Mundo** do site (`/arte/cenarios/...`). |
| `mapas/`, `conceitos/`, `previas/` | Referência (Tiled e arte conceitual); não entram no jogo. |

## Como funciona

- `assets/indice.json` liga cada arquivo à chave do jogo (vocação, NPC, monstro, item, efeito, mapa), diz o tamanho do quadro e as cores de destaque que podem ser repintadas.
- `client/assets-build.js` embute os PNG em base64 num script `RV.ART`. O `build.js` o coloca em `dist/index.html` (jogo offline, app e demonstração) e o servidor o inclui no `core.js` do site.
- Folhas de sprites: 8 linhas (S, SO, O, NO, N, NE, L, SE) × 8 colunas (parado, 4 passos, 3 de ação). O jogo usa as linhas S, O, N e L e os quatro quadros de caminhada.
- Enquanto as imagens carregam, ou se um arquivo faltar, o desenho procedural aparece no lugar.

## Adicionar ou trocar um desenho

1. Coloque o PNG na pasta certa, no mesmo formato de folha.
2. Ligue o arquivo à chave do jogo em `assets/indice.json` (por exemplo, `"criaturas": { "goblin": { "arquivo": "criaturas/goblin.png", "quadro": 32 } }`).
3. Rode `node build.js` e reinicie o servidor (`sudo bash deploy/atualizar.sh` no servidor).


## Arte do protótipo em PNG (1.15)

Toda a arte em uso é original e gerada por código em `client/sprites.js`, sem arquivos de outros jogos. Para tê-la em arquivos:

```bash
python tools/exportar_arte.py          # grava em assets/prototipo/
```

| Arquivo | Conteúdo |
|---|---|
| `herois.png` | 4 vocações × 2 corpos, em quadros de 48 × 48. Linhas: sul, oeste, norte, leste. Colunas: parado, passo 1, passo 2 |
| `criaturas.png` | Todas as criaturas na mesma organização, em quadros de 64 × 64. Criaturas grandes usam a célula inteira e as comuns ficam embaixo |
| `chao.png`, `objetos.png`, `itens.png` | Chão (32 × 32), objetos e paredes (até 64 × 64) e itens (32 × 32) |
| `indice.json` | Nome e posição de cada quadro |

Cada região tem materiais próprios:
- Vila de Brasa: madeira escura e brasa.
- Cripta: pedra negra e ruínas.
- Deserto: arenito.
- Picos de Gelo: gelo azul.
- Ermos de Cinza: obsidiana e lava.

Criaturas grandes ultrapassam a casa no desenho, mas ocupam uma casa só para colisão.
