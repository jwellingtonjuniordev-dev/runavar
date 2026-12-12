# Continuação do Runavar após a 1.40

1. Atualize as referências remotas. Confira o último PR integrado à `main`, os PRs abertos, o diff e a CI.
2. Verifique os fluxos diretamente afetados. Para arte, compare na mesma escala e nas mesmas condições.
3. Relate os achados e as lacunas. Proponha melhorias com benefício, esforço e teste esperado. Aguarde a escolha do dono.

## Entregue

- Site, jogo Clássico e jogo Detalhado usam as mesmas folhas enviadas. A criação mantém a escolha de vocação e modelo, com as cores da referência.
- A renderização ignora roupas, armas equipadas e tintas salvas. Os itens continuam a alterar os atributos e o combate. Projéteis e efeitos de combate continuam a representar a ação.
- Apenas as duas folhas do Ritualista foram refeitas a partir do material enviado. Os recortes que antes perdiam braço ou mão preservam agora a pose com cajado. O perfil oeste continua espelhado quando a vista original correspondente não existe.
- O antes e depois está em `docs/comparacao-1.40`. Use `node build.js`, `npm test` e `tools/e2e_vestimentas.py` com servidores locais da versão anterior e da atual.

O dono faz o merge e autoriza releases.
