## Runavar — A Marca da Cinza

**Downloads**

| Sistema | Arquivo |
|---|---|
| Windows 10/11 | `Runavar-<versão>-win-x64.msi` |
| macOS Apple Silicon | `Runavar-<versão>-mac-arm64.dmg` |
| macOS Intel | `Runavar-<versão>-mac-x64.dmg` |
| Linux (qualquer) | `Runavar-<versão>-linux-x86_64.AppImage` |
| Ubuntu/Debian | `Runavar-<versão>-linux-amd64.deb` |
| Servidor (VPS) | `runavar-servidor-<versão>.tar.gz` |

Os instaladores não são assinados. Windows: "Mais informações → Executar assim mesmo". macOS: botão direito → Abrir (se disser "danificado": `xattr -cr /Applications/Runavar.app`).

**Novidades da 1.1**

- Aplicativo desktop com três modos: jogar offline, conectar a um servidor e hospedar um servidor na rede local.
- Site de cadastro com ranking, status do servidor, mapas e downloads.
- Pontos de atributo, coleta automática de saque e guia de missões com viagem automática.
- Hospedagem sem VPS: personagens podem ficar no Upstash (Koyeb e Render prontos para usar), `render.yaml` e ferramenta de backup/migração.
- Tráfego de rede ~60% menor (o servidor envia só o que mudou).
- Scripts de hospedagem em VPS (Oracle Cloud, Docker, túnel Cloudflare) e publicação automática.
- Correções de segurança no tratamento de mensagens do cliente.
