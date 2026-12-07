# Hospedagem: como deixar Runavar online de graça

O servidor de Runavar é leve: no teste de carga com **150 jogadores simultâneos** ele usou cerca de **160 MB de RAM** e **5,6 ms dos 100 ms** de cada ciclo, enviando em média **16 KB/s por jogador**. Qualquer máquina com 1 GB de RAM aguenta um servidor pequeno ou médio.

Ele precisa de três coisas que eliminam muita hospedagem "grátis": ficar **ligado 24 horas**, aceitar **WebSocket** e **guardar arquivos** (os personagens ficam em `data/players/`).

## Comparação (dezembro de 2026)

| Opção | Custo | Sempre ligado | Guarda os dados | Precisa de cartão | Veredito |
|---|---|---|---|---|---|
| **Oracle Cloud Always Free** | Grátis para sempre | Sim | Sim (disco de até 200 GB) | Sim, só para verificar identidade | **Recomendada** |
| Google Cloud e2-micro | Grátis para sempre | Sim | Sim (30 GB) | Sim | Boa reserva; só em regiões dos EUA (mais latência para Brasil/Portugal) |
| Seu PC + Cloudflare Tunnel | Grátis | Só enquanto o PC estiver ligado | Sim | Não | Ótima para testar com amigos hoje |
| Render (plano grátis) | Grátis | **Não**: desliga após 15 min sem tráfego | **Não**: apaga arquivos ao desligar | Não | Não serve para este jogo |
| AWS / Azure | Créditos de teste | Sim, por tempo limitado | Sim | Sim | Só como teste temporário |

Sobre a Oracle: a cota grátis das máquinas ARM (Ampere A1) foi reduzida em 2026 para **2 núcleos e 12 GB de RAM no total**, e em algumas regiões populares falta capacidade para criar máquinas ARM. As **duas máquinas AMD "Micro" (1 GB de RAM cada)** continuam no plano gratuito e costumam estar disponíveis. Para Runavar, a AMD Micro basta. Use a ARM se conseguir.

No Google Cloud, a máquina grátis e2-micro só vale nas regiões `us-west1`, `us-central1` e `us-east1`.

## Opção recomendada: Oracle Cloud Always Free

### 1. Criar a conta e a máquina (uns 20 minutos)

1. Crie a conta em <https://www.oracle.com/cloud/free/>. Escolha a **região mais perto dos jogadores** (ex.: *Brazil East (São Paulo)* ou *Spain Central (Madrid)*). A região não pode ser trocada depois.
2. No painel: **Compute → Instances → Create instance**.
3. **Image**: Canonical **Ubuntu 24.04**.
4. **Shape**: *Ampere → VM.Standard.A1.Flex* com 1 núcleo e 6 GB. Se aparecer "Out of capacity", use *AMD → VM.Standard.E2.1.Micro* (sempre grátis).
5. **Networking**: deixe "Assign a public IPv4 address" marcado.
6. **SSH keys**: baixe a chave privada (ou cole a sua pública).
7. Crie. Anote o **IP público**.
8. Libere as portas na rede da Oracle: na página da instância, clique na **Subnet → Security List → Add Ingress Rules**:
   - Source CIDR `0.0.0.0/0`, protocolo TCP, porta de destino **80**
   - Source CIDR `0.0.0.0/0`, protocolo TCP, porta de destino **443**

### 2. Instalar o jogo (5 minutos)

No seu computador:

```bash
ssh -i caminho/da/chave ubuntu@SEU_IP
```

Já no servidor:

```bash
git clone https://github.com/jwellingtonjuniordev-dev/runavar.git
cd runavar
sudo bash deploy/instalar-servidor.sh
```

Como o repositório é privado, o `git clone` vai pedir usuário e senha: use seu usuário do GitHub e um **token** (GitHub → Settings → Developer settings → Personal access tokens → *Fine-grained*, com acesso de leitura a este repositório).

O script instala Node.js 22, cria o serviço `runavar` (reinicia sozinho), configura o **HTTPS automático** com Caddy, abre o firewall interno da imagem Ubuntu da Oracle e agenda **backup diário** dos personagens.

Sem domínio próprio, o endereço fica `https://SEU-IP-COM-HIFENS.sslip.io` (exemplo: `https://129-146-10-20.sslip.io`). É um domínio gratuito que aponta para o seu IP e aceita certificado HTTPS de verdade. Com domínio próprio, aponte um registro **A** para o IP e rode:

```bash
sudo bash deploy/instalar-servidor.sh --dominio jogo.seusite.com
```

### 3. Usar

- Site e cadastro: `https://SEU-ENDEREÇO/`
- Jogo: `https://SEU-ENDEREÇO/jogar`
- No aplicativo desktop: **Jogar online** → digite `SEU-ENDEREÇO`.
- Logs: `journalctl -u runavar -f` · Reiniciar: `sudo systemctl restart runavar`
- Configuração: `/etc/runavar/config.json` · Personagens: `/opt/runavar/data` · Backups: `/opt/runavar/backups`

### 4. Atualizar

Manual, no servidor:

```bash
cd ~/runavar && git pull && sudo bash deploy/atualizar.sh
```

Ou automático pelo GitHub: em **Settings → Secrets and variables → Actions** crie `VPS_HOST` (o IP), `VPS_USER` (`ubuntu`) e `VPS_SSH_KEY` (o conteúdo da chave privada). Depois rode **Actions → Publicar no VPS → Run workflow**. Para publicar a cada push na `main`, crie a variável `AUTO_DEPLOY` com valor `true`.

## Para testar hoje, sem VPS: seu computador + Cloudflare Tunnel

Não precisa de conta nem de abrir portas no roteador. O jogo fica no ar enquanto o seu computador e o script estiverem ligados.

```bash
# Linux / macOS
bash deploy/tunel-cloudflare.sh
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File deploy\tunel-cloudflare.ps1
```

O script liga o servidor e mostra um endereço `https://palavras-aleatorias.trycloudflare.com`. Mande para os amigos. Limitações: o endereço muda a cada vez que o túnel reinicia, o túnel rápido não tem garantia de estabilidade e aceita até 200 requisições simultâneas em andamento. Para um endereço fixo com o seu PC, use um *Named Tunnel* da Cloudflare (conta grátis + um domínio seu).

No aplicativo desktop, a opção **Hospedar servidor** faz o mesmo papel para amigos na mesma rede (Wi-Fi de casa ou LAN), sem túnel.

## Docker (qualquer VPS)

```bash
DOMINIO=jogo.seusite.com docker compose -f deploy/docker/docker-compose.yml up -d
```

Sobe o servidor e o Caddy com HTTPS. Os personagens ficam no volume `runavar-data`.

## Checklist antes de abrir ao público

- `"testCommands": false` na configuração (o instalador já faz isso).
- HTTPS ligado (o instalador faz) e `"trustProxy": true` quando houver Caddy/nginx na frente.
- Backup funcionando: `ls /opt/runavar/backups` no dia seguinte.
- Repositório público ou outro lugar para os instaladores: Releases de repositório **privado** só podem ser baixadas por quem tem acesso ao repositório (veja [INSTALADORES.md](INSTALADORES.md)).
