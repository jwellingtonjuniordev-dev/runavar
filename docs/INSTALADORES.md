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

## Repositório privado e downloads

Enquanto o repositório for **privado**, os arquivos das Releases só podem ser baixados por quem tem acesso a ele. Também, em repositório privado, o GitHub Actions consome a cota mensal (as máquinas macOS gastam 10 vezes mais rápido). Duas saídas:

1. **Tornar o repositório público** (Settings → General → Change visibility). Actions fica grátis e ilimitado e os links de download do site funcionam para todos.
2. Manter privado e hospedar os instaladores em outro lugar (por exemplo, enviar os arquivos para o próprio VPS e mudar `downloadsUrl` no `config.json` do servidor).

O site de cadastro usa `downloadsUrl` da configuração do servidor para montar os botões de download.
