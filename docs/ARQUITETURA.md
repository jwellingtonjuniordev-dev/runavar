# Arquitetura

```
             navegador / aplicativo                         servidor (Node.js)
 ┌──────────────────────────────────────┐        ┌──────────────────────────────────────┐
 │ client/client.js                     │  WS    │ server/server.js                     │
 │  rede · previsão de movimento        │◄──────►│  HTTP (site, /jogar, API) · WebSocket│
 │  renderização · interface · guia     │  JSON  │  contas · limites · salvamento       │
 │ client/sprites.js  (pixel art)       │        │                                      │
 │ shared/data.js · mapgen.js           │        │ shared/engine.js  (mundo autoritativo)│
 │ shared/engine.js (só no modo offline)│        │ shared/data.js · mapgen.js           │
 └──────────────────────────────────────┘        └──────────────────────────────────────┘
```

Os arquivos de `shared/` são os mesmos no servidor e no navegador. Eles se registram em `globalThis.RV`, então funcionam com `require` no Node e com `<script>` no navegador.

## shared/data.js
Tudo o que define o conteúdo: vocações, chãos e objetos, itens, magias, monstros (com o "molde" de pixel art de cada um), NPCs e falas, tarefas, os 26 mapas (tipo, tema, monstros, PvP) e as ligações entre eles (`RV.LINKS`). Para criar conteúdo novo quase sempre basta editar este arquivo.

## shared/mapgen.js
Gerador **determinístico**: a mesma semente (o id do mapa) produz o mesmo mapa no servidor e no cliente, então o mapa nunca trafega pela rede. Tipos: `town` (estradas, praça, templo, depósito, lojas, casas, cais), `outdoor` (ruído para terreno, lagos/lava, decoração, ruínas), `cave` (autômato celular), `dungeon` (salas e corredores), `arena`, `throne`. Depois posiciona saídas, abre caminhos e pontes entre elas, NPCs, baús, pontos de nascimento de monstros e fontes de luz. Os testes garantem que tudo seja alcançável nos 26 mapas.

## shared/engine.js
A classe `World` mantém entidades (jogadores, monstros, NPCs), ocupação por tile, itens no chão e a fila de renascimento. `tick()` roda a cada 100 ms: IA dos monstros (só em mapas com jogadores), ataques, regeneração, condições (veneno), renascimento, expiração de corpos e envio do estado para cada jogador (`flush`). `handle(player, msg)` aplica os comandos do cliente com todas as validações. Regras de PvP: `canAttack`, `onPvpAggression`, `playerDeath`, `skullOf`.

## client/sprites.js
Pixel art 100% procedural num buffer de 32 bits: elipses e retângulos com sombreamento de 4 tons (luz do noroeste), contorno escuro automático, granulação. Moldes de criaturas (`hum`, `quad`, `rat`, `blob`, `spider`, `scorp`, `snake`, `wing`, `ghost`, `golem`, `ent`, `crab`, `dragon`, `skel`) em 4 direções e 3 quadros. Chãos com variações e animação (água, lava), bordas entre chãos por prioridade, paredes com perspectiva oblíqua, objetos altos de 64 px, itens, efeitos, projéteis e ícones. Tudo fica em cache depois do primeiro desenho.

## client/client.js
- **Rede**: `WSNet` (online) e `LocalNet` (offline: cria um `World` no próprio navegador, com Marcados controlados pela máquina).
- **Previsão**: o cliente anda na hora e manda `move` com um número de sequência; a resposta do servidor traz a última sequência processada e corrige a posição se necessário.
- **Renderização**: tela nativa de 15×11 tiles (480×352) desenhada em camadas (chão, bordas, itens, objetos e criaturas em ordem de linha, efeitos, luz) e ampliada sem suavização. Nomes, barras, textos e o guia de missões são desenhados por cima na resolução da tela.
- **Interface**: minimapa com áreas exploradas, equipamento, mochila, contêineres, batalha, habilidades e atributos, diário de missões, grimório, loja, chat com abas, atalhos F1–F12, arrastar e soltar.
- **Guia de missões**: calcula objetivos a partir do estado da missão, encontra a rota entre mapas pelo grafo de `RV.LINKS` e a próxima saída; a viagem automática usa A* com heap.

## server/server.js
HTTP e WebSocket implementados à mão (RFC 6455), sem dependências. `server/store.js` escolhe onde guardar os personagens (pasta ou Upstash via REST) e mantém uma fila de gravação. Serve o site (`site/index.html`), o jogo (`dist/index.html` com `RV_ONLINE=true`), a API, faz cadastro e login, limites por IP, ping de keep-alive e salvamento. Exporta `start()` para uso embutido.

## build.js
Junta `client/index.html`, `client/style.css` e os scripts num único `dist/index.html` de ~290 KB, que funciona aberto direto do disco (modo offline) ou servido pelo servidor (modo online).

## desktop/
Aplicativo Electron: `main.js` (janela, menus, modos offline/online/hospedar), `preload.js` (ponte segura), `launcher.html` (tela inicial). O `package.json` contém a configuração do electron-builder para `.msi`, `.dmg`, `.AppImage` e `.deb`. Os arquivos do jogo entram como recursos extras em `resources/runavar/`.
