# Hospedagem: como deixar Runavar online de graça

O servidor precisa de três coisas: **ficar ligado**, aceitar **WebSocket** e **guardar os personagens** em algum lugar que não suma. Ele é leve: com 10 jogadores ativos usa cerca de 120 MB de RAM e 1,6 KB/s de tráfego por jogador (cerca de 6 MB por hora de jogo).

## Qual escolher

| Opção | Precisa de VPS? | Cartão? | Fica no ar | Melhor para |
|---|---|---|---|---|
| **Koyeb + Upstash** | Não | Não (plano Hobby) | Sim; dorme após 1 h sem ninguém e acorda em segundos | **Recomendada sem VPS** |
| Render + Upstash | Não | Não | Dorme após 15 min sem tráfego; acordar leva ~1 min | Reserva; só 5 GB de tráfego por mês |
| Seu PC + Cloudflare Tunnel | Não | Não | Enquanto o PC estiver ligado | Testar com amigos hoje |
| App desktop → Hospedar | Não | Não | Enquanto o app estiver aberto | Amigos na mesma rede (Wi-Fi/LAN) |
| VPS (Oracle, Google) | Sim | Sim | Sempre | Servidor sério, no futuro |

**Por que Upstash junto?** Koyeb e Render não têm disco permanente no plano grátis: os arquivos somem a cada reinício ou atualização. O Upstash é um banco de dados gratuito (sem cartão, 256 MB e 500 mil comandos por mês) onde o servidor guarda os personagens. Basta informar duas variáveis de ambiente; o resto é automático. Cada gravação gasta 2 comandos, e o servidor só grava quando algo mudou: 20 jogadores jogando 2 horas por dia gastam cerca de 150 mil comandos por mês.

---

## Opção recomendada: Koyeb + Upstash (passo a passo, ~15 minutos)

### 1. Banco de dados no Upstash

1. Entre em <https://console.upstash.com> com sua conta do GitHub ou Google.
2. **Create Database** → tipo **Redis** → nome `runavar` → região **eu-central-1 (Frankfurt)** → plano **Free** → criar.
3. Na página do banco, procure a seção **REST API** e copie os dois valores:
   - `UPSTASH_REDIS_REST_URL` (algo como `https://nome-12345.upstash.io`)
   - `UPSTASH_REDIS_REST_TOKEN` (um texto longo)

### 2. Servidor na Koyeb

1. Antes, aceite o pull request no GitHub para o código novo ir para o branch `main`.
2. Entre em <https://app.koyeb.com> com sua conta do GitHub. Escolha o plano **Hobby** (gratuito).
3. **Create Web Service** → **GitHub** → autorize a Koyeb a ver o repositório `runavar` (funciona com repositório privado) → branch `main`.
4. **Builder**: *Buildpack* (detecta o Node.js sozinho). Comando de execução: deixe o padrão (`npm start`).
5. **Instance**: **Free**. **Region**: **Frankfurt**.
6. **Environment variables**: adicione
   - `UPSTASH_REDIS_REST_URL` = o valor copiado
   - `UPSTASH_REDIS_REST_TOKEN` = o valor copiado (marque como *Secret*)
   - `TRUST_PROXY` = `1`
7. **Ports**: `8000`, protocolo HTTP, caminho `/`. **Health check**: HTTP no caminho `/health`.
8. **Deploy**. Em 2 a 4 minutos aparece o endereço, algo como `https://runavar-seunome.koyeb.app`.

### 3. Conferir

- Abra o endereço: deve aparecer o site com "Servidor online".
- Nos logs da Koyeb deve aparecer `Personagens salvos em: upstash` e `Upstash conectado.`
- Cadastre um personagem, jogue em `/jogar`, depois clique em **Redeploy** na Koyeb e entre de novo: o personagem tem que continuar lá.
- No aplicativo desktop: **Jogar online** → `runavar-seunome.koyeb.app`.
- Em `server/config.json`, troque `downloadsUrl` se os instaladores estiverem em outro lugar.

Cada push no `main` publica a nova versão automaticamente.

### Como ela "dorme"

O serviço grátis da Koyeb dorme depois de **1 hora sem visitas e sem ninguém conectado**. Enquanto houver um jogador online, ele não dorme. Quando alguém abre o site de novo, ele acorda em poucos segundos. Se quiser que nunca durma, crie um alarme grátis no <https://cron-job.org> ou no <https://uptimerobot.com> que abra `https://SEU-ENDEREÇO/health` a cada 30 minutos.

---

## Alternativa: Render + Upstash

1. Crie o banco no Upstash (passo 1 acima).
2. Em <https://dashboard.render.com>: **New → Blueprint** → escolha o repositório. O arquivo `render.yaml` já configura tudo (Frankfurt, plano grátis, `/health`).
3. Quando pedir, cole `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Endereço: `https://runavar.onrender.com` (ou parecido).

Limites do plano grátis: dorme após **15 minutos** sem tráfego e leva cerca de 1 minuto para acordar; um alarme no cron-job.org abrindo `/health` a cada 10 minutos evita isso e cabe nas 750 horas mensais. O tráfego incluído é de **5 GB por mês** (cerca de 850 horas-jogador); sem cartão cadastrado, passar disso suspende o serviço até o mês seguinte.

---

## Para testar hoje: seu computador + Cloudflare Tunnel

Sem conta e sem mexer no roteador. Fica no ar enquanto o seu computador e o script estiverem ligados.

```bash
bash deploy/tunel-cloudflare.sh                                        # Linux / macOS
powershell -ExecutionPolicy Bypass -File deploy\tunel-cloudflare.ps1   # Windows
```

Aparece um endereço `https://palavras-aleatorias.trycloudflare.com` para mandar aos amigos. Ele muda a cada vez que o túnel reinicia. Os personagens ficam na pasta `data/players` do seu computador.

## PC dedicado em casa (ligado 24 horas)

Qualquer PC com Ubuntu 20.04 ou mais novo, 2 GB de RAM e 2 Mbps de upload aguenta até ~20 jogadores. Ligue por cabo e impeça a suspensão (`sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target`; em notebook, `HandleLidSwitch=ignore` em `/etc/systemd/logind.conf`).

```bash
git clone https://github.com/jwellingtonjuniordev-dev/runavar.git && cd runavar
sudo bash deploy/instalar-servidor.sh --sem-https   # servidor como serviço, backup diário
sudo bash deploy/tunel-servico.sh                   # túnel Cloudflare como serviço: endereço https grátis
runavar-endereco                                    # mostra o endereço atual
```

O endereço grátis (`*.trycloudflare.com`) muda quando o PC ou o túnel reinicia. Para um endereço fixo: tenha um domínio na Cloudflare, crie um túnel em **Zero Trust → Networks → Tunnels**, adicione um *Public Hostname* apontando para `http://localhost:7171`, copie o token e rode `sudo bash deploy/tunel-servico.sh --token SEU_TOKEN`.

## Amigos na mesma rede: aplicativo desktop

No aplicativo, **Hospedar servidor → Ligar servidor**. Ele mostra o endereço da sua rede (ex.: `http://192.168.0.10:7171`) para os amigos abrirem no navegador ou no próprio aplicativo.

---

## No futuro: VPS

Quando quiser um servidor sempre ligado e sem limites de plano grátis, qualquer VPS Ubuntu serve (Oracle Cloud Always Free, Google Cloud e2-micro, ou um VPS pago de ~US$ 4/mês):

```bash
git clone https://github.com/jwellingtonjuniordev-dev/runavar.git && cd runavar
sudo bash deploy/instalar-servidor.sh                       # HTTPS grátis em <IP>.sslip.io
sudo bash deploy/instalar-servidor.sh --dominio jogo.seusite.com
```

O script instala Node.js, cria o serviço que reinicia sozinho, configura HTTPS (Caddy), abre o firewall e agenda backup diário. Atualizar: `git pull && sudo bash deploy/atualizar.sh`, ou pelo GitHub com o workflow **Publicar no VPS** (segredos `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`). Na Oracle, libere também as portas 80 e 443 na *Security List* da sub-rede.

Com Docker: `DOMINIO=jogo.seusite.com docker compose -f deploy/docker/docker-compose.yml up -d`.

---

## Backup e mudança de hospedagem

```bash
# copiar todos os personagens do Upstash para uma pasta no seu computador
UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... node tools/backup.js exportar
# enviar uma pasta de personagens para o Upstash (ex.: ao sair do PC para a Koyeb)
UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... node tools/backup.js importar data/players
# de volta para disco (ex.: ao ir para um VPS)
RUNAVAR_DATA=/opt/runavar/data node tools/backup.js importar backup-2026-12-07
```

Faça o `exportar` de vez em quando: o plano grátis do Upstash não tem backup automático.

## Antes de abrir ao público

- `"testCommands": false` (já é o padrão).
- `TRUST_PROXY=1` em Koyeb e Render (os limites por IP dependem disso).
- Um backup recente.
- Instaladores num lugar que os jogadores consigam baixar (Releases de repositório privado só abrem para quem tem acesso; veja [INSTALADORES.md](INSTALADORES.md)).
