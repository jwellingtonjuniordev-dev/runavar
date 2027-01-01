# Continuação do Runavar após a 3.0.1 (pesca com um toque)

## Antes de começar

- A 3.0 foi publicada em 01/01/2027 (#94). A 3.0.1 está no PR #95: confira se já entrou. **Não integre sem o ok do dono**: integrar na `main` publica no servidor dele.
- O dono não é programador. Responda em português simples. Arte, nomes e textos são originais: o vídeo que ele mandou serviu só de referência de estilo; nenhum desenho de outro jogo foi copiado.

## O que a 3.0.1 fez

- `client/client.js`: `ehAgua` e `temVara`; `clicaMapa` manda `use` quando o toque é na água (antes só Ctrl+clique pescava, e no celular não dava). Menu do botão direito com "Pescar".
- Teste da Fenda das Cinzas mede a posição no instante da volta.
- Testes em `tests/v301.test.js`.

## O que a 3.0 fez

Toda a arte do mundo passou a ser vista de cima, com a altura subindo na diagonal (para cima e para a esquerda).

- `client/obliquo.js`: `SP.FABRICA`, função pura (sem DOM). Monta formas 3D simples e reduz a pixel art com contorno. Tem gente (`gente`), 12 famílias de bicho (`BICHO`; esqueleto usa o corpo de gente), objetos (`OBJ`), magias (`FX`, 9 quadros) e projéteis (`TIRO`, 16 direções).
- `client/obliquo-jogo.js`: transforma o visual do jogo em receita (`heroi`, `pessoa`, `criatura`) e troca `SP.worldCreature`, `SP.creature`, `SP.corpse`, `SP.peca`, `SP.parede`, `SP.ground`, `SP.border`, `SP.corner`, `SP.desenhaEfeito` e `SP.desenhaProjetil`. Os desenhos saem de um Worker; enquanto o definitivo não chega, aparece um rascunho rápido. Memória limitada.
- **O equipamento volta a aparecer no herói** (pedido do dono em 01/01/2027; muda a decisão da 1.85). Com traje vestido, aparecem o traje e a arma.
- Andar usa 8 quadros (4 por casa). Criaturas também têm pose de golpe.
- Magia em área varia de uma casa para outra (três viradas e um pequeno atraso).
- Nada mudou no servidor, nas regras, nos mapas ou nos salvamentos.
- **Voltar atrás:** no navegador, `localStorage.rv_arte = 'antiga'` mostra a arte da 2.9. O modo Clássico também não mudou.

## Falta

- Ver no iPhone do dono.
- Continuam com o desenho anterior: água, lava, rua de pedra, piso de madeira, telhados, escadas, buracos, portais, barcos, teias, tapete, grades, ícones de itens e a fauna das cidades.
- Testes em `tests/v300.test.js`.

## Refinamento pedido pelo dono ("muito redondo e liso")
- `pinta` (client/obliquo.js): a luz é quebrada em planos (normal arredondada com ruído), poucos tons por cor (1.9 passos por tom), textura por material (`TEX`), silhueta irregular (`RUGA`), dobras escurecem (oclusão) e uma parte faz sombra na outra.
- Contorno: usa a cor do vizinho escurecida, mais leve no lado da luz (antes era preto fixo).
- Para deixar mais liso: diminuir `jf`, os pesos de `TEX` e `RUGA`. Para mais pixelado: aumentar.
- Pisos e paredes: grão por pixel (`grao` em `piso`, e no fim do laço de `SP.parede`).
