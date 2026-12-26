# Continuação do Runavar após a 1.68 (girar o celular)

## Antes de começar

- Atualize as referências remotas e confira o último PR integrado à `main` e os PRs abertos.
  - A 1.68 saiu da `main` com a 1.67 já integrada (#60).
  - O #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue o PR (branch `runavar-vX.Y`; o merge é do dono), a comparação visual (https://claude.ai/artifact/VJRCa8SFJZ3qwJy2QdW8p9, imagens em `img/v<versão>/`) e um prompt como este.

## O que a 1.68 fez

- **Causa do defeito:** `#left` não tinha `min-height:0`. O `<canvas id="view">` tem tamanho fixo em px, então a altura da tela em pé segurava o layout ao deitar. Corrigido em `client/style.css`, seção "1.68".
- **`client/client.js`:**
  - `onScreenChange` reage a `resize` e `orientationchange` (0, 250 e 700 ms); um `ResizeObserver` em `#viewWrap` chama `refit`.
  - No giro, `S.releaseStick` solta o analógico e `renderSide` recoloca as janelas.
  - `positionPanel` mantém a janela inteira na tela no celular, e `clearOfControls` a afasta de `#dpad` e `#mAct`.
- **Celular deitado** (`orientation:landscape` e `max-height:520px`): chat sobreposto no centro, quadro da missão estreito, avisos entre os controles. O chat começa fechado se a tela tem menos de 520 px de altura.
- **Testes:** `tests/tela-celular.test.js` confere o código; a medição na tela foi feita com Playwright (ver abaixo).

## Pendências (ordem sugerida)

1. Conferir num celular real (iPhone e Android), dentro do navegador e com o jogo instalado na tela inicial. A validação foi em emulação do Chromium.
2. Barra de atalhos do celular: as alças de mover cobrem parte dos ícones, e as magias trancadas aparecem sem explicação.
3. Pendências anteriores (ver CONTINUACAO-1.67): peso do download, armaduras de tronco e ataques de chefes, elmo da ritualista, tela de créditos, Minério de Ferro duplicado, segurança, duas sessões, VIP.

## Como validar

- `node build.js`, depois `npm test` (136 testes) e `tools/e2e.py` (porta 7171).
- **Giro:** em Playwright, contexto com `is_mobile`, `has_touch` e `locale='pt-BR'`. Alterne o tamanho da tela entre 844x390, 390x844, 640x360 e 844x300 e meça se os elementos saem da tela ou se cruzam.
- O servidor guarda o `dist` na memória: reinicie-o a cada build. Pare só os processos que você mesmo iniciou.

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
