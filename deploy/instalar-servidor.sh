#!/usr/bin/env bash
# Instala o servidor de Runavar num VPS Ubuntu/Debian (x64 ou ARM, ex.: Oracle Cloud Always Free).
# Faz: Node.js 22, usuário de sistema, serviço systemd, HTTPS automático com Caddy, firewall e backup diário.
#
# Uso (dentro da pasta do repositório, no VPS):
#   sudo bash deploy/instalar-servidor.sh                    # usa <IP>.sslip.io como domínio (HTTPS grátis)
#   sudo bash deploy/instalar-servidor.sh --dominio jogo.meusite.com
#   sudo bash deploy/instalar-servidor.sh --sem-https        # só HTTP na porta 7171 (testes)
set -euo pipefail

DOMINIO=""; HTTPS=1; PORTA=7171
while [[ $# -gt 0 ]]; do case "$1" in
  --dominio) DOMINIO="$2"; shift 2;; --sem-https) HTTPS=0; shift;; --porta) PORTA="$2"; shift 2;;
  *) echo "Opção desconhecida: $1"; exit 1;; esac; done

[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
ORIGEM="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/runavar/app; DADOS=/opt/runavar/data; BACKUP=/opt/runavar/backups; CONF=/etc/runavar/config.json
echo "==> Runavar: instalando a partir de $ORIGEM"

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg rsync debian-keyring debian-archive-keyring apt-transport-https

# Node.js 22 (NodeSource)
if ! command -v node >/dev/null || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "    Node $(node -v)"

# usuário e pastas
id runavar >/dev/null 2>&1 || useradd --system --home /opt/runavar --shell /usr/sbin/nologin runavar
mkdir -p "$APP" "$DADOS" "$BACKUP" /etc/runavar
rsync -a --delete --exclude .git --exclude node_modules --exclude data --exclude desktop/release "$ORIGEM/" "$APP/"
( cd "$APP" && node build.js )
if [[ ! -f "$CONF" ]]; then
  node -e "const c=require('$APP/server/config.json'); c.testCommands=false; c.trustProxy=$HTTPS===1; c.port=$PORTA; console.log(JSON.stringify(c,null,2))" > "$CONF"
  echo "    Configuração criada em $CONF"
fi
chown -R runavar:runavar /opt/runavar
# token do painel /admin (gerado uma vez; fica só neste servidor)
if [[ ! -f /etc/runavar/env ]] || ! grep -q RUNAVAR_ADMIN_TOKEN /etc/runavar/env; then
  echo "RUNAVAR_ADMIN_TOKEN=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)" >> /etc/runavar/env; chmod 600 /etc/runavar/env
fi

# serviço systemd
HOSTBIND=0.0.0.0; [[ $HTTPS -eq 1 ]] && HOSTBIND=127.0.0.1
cat > /etc/systemd/system/runavar.service <<EOF
[Unit]
Description=Servidor do jogo Runavar
After=network-online.target
Wants=network-online.target

[Service]
User=runavar
WorkingDirectory=$APP
Environment=RUNAVAR_DATA=$DADOS
Environment=RUNAVAR_CONFIG=$CONF
Environment=PORT=$PORTA
Environment=HOST=$HOSTBIND
Environment=RUNAVAR_BACKUP_DIR=$BACKUP
EnvironmentFile=-/etc/runavar/env
ExecStart=/usr/bin/node $APP/server/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DADOS $BACKUP

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now runavar
systemctl restart runavar

# firewall (as imagens Ubuntu da Oracle vêm com iptables bloqueando tudo exceto SSH)
abrir() { local p=$1
  if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow "$p"/tcp; fi
  if iptables -S INPUT 2>/dev/null | grep -q -- "-j REJECT"; then iptables -C INPUT -p tcp --dport "$p" -j ACCEPT 2>/dev/null || iptables -I INPUT 5 -p tcp -m state --state NEW --dport "$p" -j ACCEPT; fi; }
if [[ $HTTPS -eq 1 ]]; then abrir 80; abrir 443; else abrir "$PORTA"; fi
if command -v netfilter-persistent >/dev/null; then netfilter-persistent save || true; fi

# HTTPS com Caddy (certificado Let's Encrypt automático)
URL="http://$(hostname -I | awk '{print $1}'):$PORTA"
if [[ $HTTPS -eq 1 ]]; then
  if [[ -z "$DOMINIO" ]]; then IP=$(curl -fsS4 https://ifconfig.me); DOMINIO="${IP//./-}.sslip.io"; fi
  if ! command -v caddy >/dev/null; then
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -y && apt-get install -y caddy
  fi
  cat > /etc/caddy/Caddyfile <<EOF
$DOMINIO {
  encode gzip
  reverse_proxy 127.0.0.1:$PORTA
}
EOF
  systemctl reload caddy || systemctl restart caddy
  URL="https://$DOMINIO"
fi

# backup diário dos personagens (mantém 14 dias)
cat > /etc/cron.daily/runavar-backup <<EOF
#!/bin/sh
tar -czf $BACKUP/jogadores-\$(date +%F).tar.gz -C $DADOS . && find $BACKUP -name 'jogadores-*.tar.gz' -mtime +14 -delete
EOF
chmod +x /etc/cron.daily/runavar-backup

sleep 2
systemctl --no-pager --lines=5 status runavar || true
echo
echo "==> Pronto! Site e cadastro: $URL    Jogo: $URL/jogar"
[[ $HTTPS -eq 0 ]] && echo "    (endereço da rede local; para a internet sem abrir portas: sudo bash deploy/tunel-servico.sh)"
echo "    Configuração: $CONF   Dados: $DADOS   Logs: journalctl -u runavar -f"
echo "    Atualizar depois: cd $ORIGEM && git pull && sudo bash deploy/atualizar.sh"
