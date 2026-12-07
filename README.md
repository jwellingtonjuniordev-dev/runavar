# Runavar — A Marca da Cinza

MMORPG 2D **online e PvP** em pixel art no estilo clássico: movimento por casas, alvo por clique, magias por palavras, caveiras de PvP ("Marcas"), corpos para saquear, depósito, NPCs por palavras-chave e interface com minimapa, equipamento, lista de batalha e chat em abas.

- **26 mapas**, 4 vocações, 17 magias, 72 criaturas (10 chefes), 63 itens, 9 NPCs, missão principal com guia de rota e tarefas de caça.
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

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/GUIA-DO-JOGADOR.md](docs/GUIA-DO-JOGADOR.md) | Guia rápido para quem está começando a jogar |
| [docs/ARTE.md](docs/ARTE.md) | Pacote de arte em pixel: o que é usado e como trocar desenhos |
| [docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md) | Como deixar o jogo online de graça, sem VPS (Koyeb + Upstash) ou com VPS |
| [docs/INSTALADORES.md](docs/INSTALADORES.md) | Como gerar e publicar os instaladores de Windows, macOS e Linux; o aplicativo desktop |
| [docs/SERVIDOR.md](docs/SERVIDOR.md) | Configuração, administração, API HTTP, segurança, backups |
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Como o código é organizado: motor, gerador de mapas, cliente, sprites |
| [docs/PROTOCOLO.md](docs/PROTOCOLO.md) | Mensagens WebSocket entre cliente e servidor |
| [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) | Como alterar o jogo, testes automáticos, carga e ponta a ponta |
| [docs/JOGABILIDADE.md](docs/JOGABILIDADE.md) | Controles, vocações, magias, PvP, atributos, missões |
| [NARRATIVA.md](NARRATIVA.md) | História, personagens e guia dos 26 mapas |
| [TESTES.md](TESTES.md) | Roteiro de testes manuais para deixar o jogo bem jogável |

## Estrutura

```
shared/       dados do jogo, gerador de mapas e motor (rodam no servidor e no navegador)
client/       interface, renderização e pixel art procedural
server/       servidor HTTP + WebSocket, contas, site, API (server.js) e config.json
site/         site de cadastro (servido em /)
desktop/      aplicativo Electron e configuração dos instaladores
deploy/       scripts para VPS, Docker e túnel Cloudflare
tests/        testes automáticos (node --test)
tools/        teste de carga e teste no navegador
.github/      CI, geração de instaladores e publicação no VPS
```

## Licença

Todos os direitos reservados ao dono do repositório.
