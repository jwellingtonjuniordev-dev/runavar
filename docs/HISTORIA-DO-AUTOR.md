# Como colocar a sua história no Runavar

O campo "história do autor" veio vazio, então o jogo usa uma **premissa provisória**: *A Marca da Cinza*. Ela está escrita para ser trocada.

## Onde ficam os textos

| Arquivo | O que tem |
|---|---|
| `shared/historia.js` | Premissa, tom, fatos essenciais, facções, a Irmã Lucena e a missão em grupo **A Chama Fria** (etapas, diálogos e recompensas) |
| `shared/data.js` | Falas dos outros NPCs (`RV.NPCS`), missões extras (`RV.SIDEQUESTS`), a crônica de abertura (`RV.INTRO`) e o guia (`RV.GUIDE`) |
| `NARRATIVA.md` | A bíblia da história: personagens, regiões e a missão principal |

## Regras de escrita

- Palavras entre chaves, como `{cripta}`, viram **botões** no diálogo do NPC e abrem a fala da chave com o mesmo nome em `keys`.
- `{name}` é trocado pelo nome do jogador.
- Uma missão em etapas (`type: 'steps'`) aceita quatro tipos de etapa:
  - `reach`: chegar a um mapa (`map`).
  - `kill`: derrotar `n` criaturas `m`, opcionalmente num mapa.
  - `talk`: voltar ao NPC para entregar.
  - Mortes feitas pelo grupo por perto contam para todos os membros.
- Mantenha os `id` (de mapas, monstros, NPCs e missões), porque o progresso salvo dos jogadores usa esses nomes. Troque à vontade os nomes exibidos (`name`) e os textos.

## Fatos essenciais

Liste em `RV.PREMISSA.essencial` (em `shared/historia.js`) os fatos e personagens que não podem mudar. Quem reescrever os diálogos deve preservá-los. Hoje são:

1. Os Marcados renascem na Chama do templo da Vila de Brasa.
2. A Coroa de Cinza foi quebrada pelo rei Aldric para prender Nhal'Zur.
3. Sob a vila existe a Cripta da Chama Velha, onde a primeira Chama foi acesa.

## Facções

- **Guardiões da Chama** (Teodric): protegem a vila e a Chama.
- **Vigília de Brasa** (Irmã Lucena): descem primeiro às profundezas.
- **Acólitos Cinzentos**: inimigos. Acreditam que a Chama é mentira e rezam ao frio. Aparecem na cripta: fogem quando feridos e preparam bolas de cinza.

Depois de editar, rode `npm test`, porque os testes conferem se a missão em grupo continua completa.
