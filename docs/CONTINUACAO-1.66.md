# Continuação do Runavar após a 1.66 (arte livre para objetos de cidade)

## Antes de começar

- Atualize as referências remotas.
- Confira o último PR integrado à `main` e os PRs abertos:
  - a 1.66 saiu da 1.65, que saiu da 1.64 e da 1.63, então o PR da 1.66 traz todas (#55, #56, #57);
  - o #44 (1.53) continua aberto e não foi revisado.
- Use o próximo número de versão livre.

O dono não é programador. Responda em português simples. A cada versão, entregue:
- o PR (branch `runavar-vX.Y`; o merge é do dono);
- a comparação visual, quando houver mudança visual;
- um prompt de continuação como este.

## O que a 1.66 fez

- **Pacote livre:** o dono pediu um pacote de arte livre, ou geração por motor gráfico ou IA, ou então uma lista de prompts.
- **LPC Revised:** veio de https://github.com/ElizaWy/LPC (licença OGA-BY 3.0, crédito aos artistas; revisão f07f7f5).
  - `tools/lpc/recortes.py <clone>` recorta 18 células de 32x32 em `assets/lpc/`: arbustos, tufos, cogumelos, barril, caixote, bigorna e baú. O resultado é reprodutível.
  - `tools/dcss/escolhas.js` tem o atalho `lpc(nome, n)`, e `tools/dcss/atlas.py` lê `lpc/...` da pasta `assets/`.
  - Os créditos estão em `assets/lpc/CREDITOS.txt` e no README ("Créditos da arte").
  - `tests/arte-lpc.test.js` confere que cada recorte existe e tem crédito.
- **Testados e recusados:** o junco do LPC (tem água azul na base) e a fogueira como braseiro de templo.
- **Lista de prompts:** documento "Runavar: artes que faltam (prompts)", em https://claude.ai/artifact/LGvxDHvnzZucrB2XRrRspM. Cobre:
  - elmos sobre as folhas de referência dos heróis (4 estilos × 8 folhas);
  - armas t5 a t8 (16 armas, em ícone e na mão);
  - 6 criaturas, mais as poses de 13 chefes;
  - 23 objetos de cenário;
  - 61 ícones que ainda são desenhados por código.

## Limites deste ambiente

- Não há gerador de imagens.
- O OpenGameArt está bloqueado no shell, e só o GitHub abre. O pacote "LPC bears, deer, lions and more" (CC-BY 4.0: ursos e leões) e a fada LPC só entram se o dono anexar os .zip ou liberar opengameart.org nas configurações de rede.
- Personagens e roupas do LPC não servem para os heróis, porque o corpo é outro; a arte de referência dos heróis não pode mudar.

## Pendências (ordem sugerida)

1. **Arte nova:** quando o dono enviar PNGs ou pacotes, recortar, montar o atlas, testar e mostrar o antes e depois. Siga as chaves do documento de prompts.
2. **Créditos no jogo:** uma tela ou um rodapé com os créditos da arte (DCSS e LPC), porque a OGA-BY pede crédito em lugar razoável.
3. Pendências das versões anteriores (ver CONTINUACAO-1.65): poses de chefes, escudo no leste, ícones `quest_*`, Minério de Ferro duplicado, celular, segurança, duas sessões, PNGs em base64, VIP.

## Como validar

- `node build.js`, depois `npm test` (128 testes) e `tools/e2e.py` (porta 7171).
- Arte: rltiles na revisão 852fe7f e LPC na revisão f07f7f5. Depois `python3 tools/lpc/recortes.py <LPC>`, `node tools/dcss/escolhas.js`, `python3 tools/dcss/atlas.py <rltiles>` e `node build.js`.
- Comparação: `tools/comparar_graficos.py`, com `"registerPerHour": 200` no config de teste. Olhe as capturas antes de aceitar qualquer troca.
- Em scripts Playwright próprios, use `locale='pt-BR'`; sem isso, a tela abre em inglês.

## Regras

- Não mexer na arte de referência dos heróis.
- Nunca digitar senhas, chaves ou dados de pagamento.
- Não fazer push na `main` nem de tags.
- Respeitar os bloqueios do proxy.
- Commits terminam com as linhas Co-Authored-By e Claude-Session usadas no projeto.
