# Aplicativo desktop e instaladores

## O que o aplicativo faz

O aplicativo (pasta `desktop/`, feito com Electron) abre uma tela inicial com três opções:

| Opção | O que acontece |
|---|---|
| **Jogar offline** | Abre o jogo embutido. O mundo roda no próprio computador, com Marcados controlados pela máquina para treinar PvP. Salva o progresso localmente. |
| **Jogar online** | Pede o endereço do servidor (ex.: `runavar.exemplo.com` ou `192.168.0.10:7171`), confere se é um servidor de Runavar e abre o jogo. Lembra o último endereço. |
| **Hospedar servidor** | Liga dentro do aplicativo o mesmo servidor usado no VPS e mostra os endereços para amigos na rede local, além do site de cadastro. Os dados ficam na pasta do usuário do aplicativo (botão "Pasta dos dados"). |

Menu **Jogo → Tela inicial** (Ctrl+H) volta para a escolha. F11 alterna tela cheia; Ctrl + / Ctrl − ajustam o zoom.

## Como os instaladores são gerados

Os instaladores são gerados no **GitHub Actions** (workflow `.github/workflows/release.yml`), em máquinas de cada sistema:

| Sistema | Máquina | Arquivos |
|---|---|---|
| Windows | `windows-latest` | `Runavar-<versão>-win-x64.msi` (WiX, atalho na área de trabalho e no menu Iniciar) |
| macOS | `macos-latest` | `Runavar-<versão>-mac-arm64.dmg` (Apple Silicon) e `Runavar-<versão>-mac-x64.dmg` (Intel) |
| Linux | `ubuntu-latest` | `Runavar-<versão>-linux-x86_64.AppImage` e `Runavar-<versão>-linux-amd64.deb` |

Também é publicado `runavar-servidor-<versão>.tar.gz`, com tudo o que um VPS precisa.

### Gerar uma nova versão

```bash
git tag v1.1.0
git push origin v1.1.0
```

Ou, sem tag: aba **Actions → Instaladores → Run workflow** (opcionalmente informando a versão). O workflow roda os testes, cria a Release `v<versão>` e anexa os arquivos. Leva de 10 a 20 minutos.

### Gerar na sua máquina

```bash
node build.js
cd desktop
npm install
npm run dist:win     # no Windows  → desktop/release/*.msi
npm run dist:mac     # no macOS    → desktop/release/*.dmg
npm run dist:linux   # no Linux    → desktop/release/*.AppImage e *.deb
npm start            # só abrir o aplicativo, sem empacotar
```

O `.msi` só pode ser gerado no Windows e o `.dmg` só no macOS.

## Avisos de segurança na primeira execução

Os instaladores **não têm assinatura digital** (certificados de assinatura são pagos). Por isso:

- **Windows**: o SmartScreen mostra "O Windows protegeu o computador". Clique em **Mais informações → Executar assim mesmo**.
- **macOS**: abra com **botão direito → Abrir → Abrir**. Se aparecer "o app está danificado", rode no Terminal `xattr -cr /Applications/Runavar.app` e abra de novo.
- **Linux (AppImage)**: `chmod +x Runavar-*.AppImage` e execute. O `.deb` instala com `sudo apt install ./Runavar-*.deb`.

Para remover os avisos é preciso assinar: certificado de assinatura de código no Windows e conta Apple Developer (US$ 99/ano) com notarização no macOS. O electron-builder já suporta os dois; basta configurar os segredos `CSC_LINK`/`CSC_KEY_PASSWORD` (Windows) e `APPLE_ID`/`APPLE_APP_SPECIFIC_PASSWORD`/`APPLE_TEAM_ID` (macOS) e remover `"identity": null` de `desktop/package.json`.

## Como os botões de download do site funcionam

Os instaladores têm nomes fixos (`Runavar-windows-x64.msi`, `Runavar-mac-arm64.dmg`, `Runavar-mac-x64.dmg`, `Runavar-linux-*.AppImage`, `Runavar-linux-*.deb`). O site aponta para rotas do próprio servidor:

| Rota | Entrega |
|---|---|
| `/download/windows` | .msi |
| `/download/mac` | .dmg Apple Silicon |
| `/download/mac-intel` | .dmg Intel |
| `/download/linux` | .AppImage |
| `/download/deb` | .deb |
| `/api/downloads` | lista em JSON (nome, tamanho, origem) |

1. Se existir o arquivo em `/opt/runavar/downloads` (ou na pasta de `RUNAVAR_DOWNLOADS`), o servidor entrega o arquivo ele mesmo.
2. Senão, consulta a última Release do repositório (`repoUrl` no `config.json`, cache de 10 minutos) e redireciona direto para o arquivo: o download começa sem abrir a página do GitHub.
3. Se ainda não houver Release, mostra uma página explicando que o instalador está sendo gerado, com link para jogar no navegador.

Para copiar os instaladores para o seu servidor: `sudo bash deploy/baixar-instaladores.sh` (o `atualizar.sh` já faz isso).

## Repositório privado e downloads

Enquanto o repositório for **privado**, os arquivos das Releases só podem ser baixados por quem tem acesso a ele. Também, em repositório privado, o GitHub Actions consome a cota mensal (as máquinas macOS gastam 10 vezes mais rápido). Duas saídas:

1. **Tornar o repositório público** (Settings → General → Change visibility). Actions fica grátis e ilimitado e os links de download do site funcionam para todos.
2. Manter privado e hospedar os instaladores em outro lugar (por exemplo, enviar os arquivos para o próprio VPS e mudar `downloadsUrl` no `config.json` do servidor).

`downloadsUrl` continua aceito como página de releases, mas os botões usam as rotas `/download/...` acima.
