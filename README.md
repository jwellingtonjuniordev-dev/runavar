# Runavar — A Marca da Cinza

MMORPG 2D **online e PvP** em pixel art no estilo clássico: movimento por casas, alvo por clique, magias por palavras, caveiras de PvP ("Marcas"), corpos para saquear, depósito, NPCs por palavras-chave e interface com minimapa, equipamento, lista de batalha e chat em abas.

- **68 mapas** com posição em X, Y e Z (andar), 4 vocações, 29 magias, **523 criaturas** com características próprias (19 chefes), 203 itens, 10 NPCs, missão principal, 17 missões extras (uma com escolha de lado) e tarefas de caça. Sem nível máximo.
- **Abismo das Eras sem fundo**: andares infinitos, cada um mais forte, com criaturas próprias e um chefe a cada 5 andares; equipamentos aprimoráveis até +20.
- Moderação (silenciar, denunciar, filtro de chat), recuperação de senha por e-mail, vários mundos, vigia do servidor e atualização automática.
- **Português e inglês**, notificações no celular e no computador, amigos e correio.
- Temporadas por data (Inverno das Luzes no Natal) e backup diário com cópia fora do servidor.
- Ofícios (mineração, pesca, forja), mercado entre jogadores, guildas e guerras, chefes de evento, conquistas, títulos, montarias, ciclo de dia e noite e tutorial jogável.
- Mochila de 40 espaços com envio para o baú e teleporte entre cidades.
- **Começo em grupo**: Vila de Brasa (NPCs e comércio) → Campos de Aurora (área selvagem) → **Cripta da Chama Velha**, masmorra de dois pisos ligados por escadas, com a missão **A Chama Fria** feita em grupo do início ao fim.
- Monstros com comportamento visível: perseguem, mantêm distância, **fogem** com pouca vida e **preparam ataques** marcando o chão em vermelho antes de acertar.
- Minimapa com 1 pixel por casa, revelado conforme você explora; escala inteira para pixels nítidos; som e música sintetizados pelo próprio jogo.
- **Arte, mundo e história originais.** Toda a pixel art é gerada por código; nenhum arquivo de outro jogo é usado.
- **Zero dependências no servidor e no cliente**: só Node.js 22.
- **Três formas de jogar**: navegador, aplicativo desktop (Windows `.msi`, macOS `.dmg`, Linux `.AppImage`/`.deb`) ou offline.
- **Site de cadastro** com ranking, status do servidor e downloads, servido pelo próprio servidor.

## Começo rápido

```bash
git clone https://github.com/jwellingtonjuniordev-dev/runavar.git
cd runavar
npm start            # gera o cliente e liga o servidor na porta 7171
```

| Endereço | O que é |
|---|---|
| `http://localhost:7171/` | Site: cadastro, história, mapas, ranking, downloads |
| `http://localhost:7171/jogar` | O jogo no navegador |
| `http://localhost:7171/status` | Situação do servidor em JSON |

Amigos na mesma rede usam `http://SEU-IP:7171`. Para a internet sem VPS, veja **[docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md)** (Koyeb + Upstash, grátis e sem cartão).

## Demonstração com duas sessões

```bash
pip install playwright && playwright install chromium   # só na primeira vez
python tools/demo_duas_sessoes.py
```

Sobe um servidor temporário, abre duas sessões do navegador (Guardião e Ritualista), aceita a missão na vila, forma o grupo, desce os dois pisos da cripta, luta em grupo, entrega a missão, reinicia o servidor e confere se posição, experiência, ouro, itens e missão voltaram. O resultado fica em [docs/demo/RELATORIO.md](docs/demo/RELATORIO.md), com capturas das duas telas.

Outros comandos: `npm test` (testes automáticos), `python tools/e2e.py http://localhost:7171` (visita todos os mapas no navegador), `python tools/exportar_arte.py` (exporta a arte do protótipo para `assets/prototipo/`).

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/GUIA-DO-JOGADOR.md](docs/GUIA-DO-JOGADOR.md) | Guia rápido para quem está começando a jogar |
| [docs/ARTE.md](docs/ARTE.md) | Pacote de arte em pixel: o que é usado e como trocar desenhos |
| [docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md) | Como deixar o jogo online de graça, sem VPS (Koyeb + Upstash) ou com VPS |
| [docs/INSTALADORES.md](docs/INSTALADORES.md) | Como gerar e publicar os instaladores de Windows, macOS e Linux; o aplicativo desktop |
| [docs/SERVIDOR.md](docs/SERVIDOR.md) | Configuração, painel admin, API HTTP, segurança, backups |
| [docs/ESCALA.md](docs/ESCALA.md) | Teste de carga (200 jogadores) e como crescer para mais mundos |
| [docs/ANDROID.md](docs/ANDROID.md) | Gerar o app Android (Play Store) a partir do jogo no navegador |
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Como o código é organizado: motor, gerador de mapas, cliente, sprites |
| [docs/PROTOCOLO.md](docs/PROTOCOLO.md) | Mensagens WebSocket entre cliente e servidor |
| [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) | Como alterar o jogo, testes automáticos, carga e ponta a ponta |
| [docs/JOGABILIDADE.md](docs/JOGABILIDADE.md) | Controles, vocações, magias, PvP, atributos, missões |
| [NARRATIVA.md](NARRATIVA.md) | História, personagens e guia dos mapas |
| [docs/HISTORIA-DO-AUTOR.md](docs/HISTORIA-DO-AUTOR.md) | Como trocar a premissa provisória pela sua história (textos em `shared/historia.js`) |
| [TESTES.md](TESTES.md) | Roteiro de testes manuais para deixar o jogo bem jogável |

## Estrutura

```
shared/       dados do jogo (data.js), textos da história (historia.js), gerador de mapas e motor
client/       interface, renderização, pixel art procedural (sprites.js) e áudio sintetizado (audio.js)
assets/prototipo/  arte do protótipo exportada em PNG (folhas de sprites + índice)
server/       servidor HTTP + WebSocket, contas, site, API (server.js) e config.json
site/         site de cadastro (servido em /)
desktop/      aplicativo Electron e configuração dos instaladores
deploy/       scripts para VPS, Docker e túnel Cloudflare
tests/        testes automáticos (node --test)
tools/        teste de carga, teste no navegador, demonstração com duas sessões e exportação da arte
.github/      CI, geração de instaladores e publicação no VPS
```

## Créditos da arte

- Arte própria do Runavar (elmos, armas dos tiers 5 a 8, jaguar, urso, fada, escaravelho, objetos de cenário e ícones de missão e materiais): gerada pelo dono com o gerador de imagens do ChatGPT, em `assets/arte/` (veja `assets/arte/CREDITOS.txt`). Segue a licença do jogo.

O modo Gráficos Detalhados também usa arte livre de terceiros, que não está sob a reserva de direitos abaixo:

- Dungeon Crawl Stone Soup tiles (CC0), por muitos artistas da equipe de Crawl: `assets/dcss/CREDITOS.txt`.
- LPC Revised (OGA-BY 3.0): arbustos, tufos de capim e cogumelos por Lanea Zimmerman (Sharm), Eliza Wyatt (DeathsDarling) e Hyptosis; barril e baú por Lanea Zimmerman e Eliza Wyatt; caixote por Eliza Wyatt; bigorna por BlueCarrot16. Detalhes em `assets/lpc/CREDITOS.txt`.

## Licença

Todos os direitos reservados ao dono do repositório, exceto a arte de terceiros listada em "Créditos da arte".
