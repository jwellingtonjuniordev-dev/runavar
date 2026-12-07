#!/usr/bin/env bash
# Coloca o servidor de Runavar na internet por um túnel da Cloudflare que liga sozinho com o PC.
# Não precisa abrir portas no roteador e funciona mesmo com CGNAT. Rode depois de instalar-servidor.sh.
#
#   sudo bash deploy/tunel-servico.sh                 # endereço grátis *.trycloudflare.com (muda se o PC/túnel reiniciar)
#   sudo bash deploy/tunel-servico.sh --token TOKEN   # endereço fixo com seu domínio (token do painel Cloudflare Zero Trust)
#   runavar-endereco                                   # mostra o endereço atual do túnel grátis
set -euo pipefail
TOKEN=""; PORTA=7171
while [[ $# -gt 0 ]]; do case "$1" in --token) TOKEN="$2"; shift 2;; --porta) PORTA="$2"; shift 2;; *) echo "Opção desconhecida: $1"; exit 1;; esac; done
[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
systemctl is-active --quiet runavar || { echo "O serviço runavar não está rodando. Rode antes: sudo bash deploy/instalar-servidor.sh --sem-https"; exit 1; }

# cloudflared pelo repositório oficial da Cloudflare
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
  apt-get update -y && apt-get install -y cloudflared
fi
echo "    $(cloudflared --version | head -1)"

# atrás do túnel todos chegam como "localhost": confiar no IP real enviado pela Cloudflare
CONF=/etc/runavar/config.json
if [[ -f "$CONF" ]]; then node -e "const f='$CONF',fs=require('fs');const c=JSON.parse(fs.readFileSync(f));c.trustProxy=true;fs.writeFileSync(f,JSON.stringify(c,null,2))"; systemctl restart runavar; fi

if [[ -n "$TOKEN" ]]; then
  systemctl disable --now runavar-tunel 2>/dev/null || true
  cloudflared service install "$TOKEN"
  systemctl enable --now cloudflared
  echo; echo "==> Túnel com endereço fixo instalado. No painel da Cloudflare, o Public Hostname deve apontar para http://localhost:$PORTA"
  exit 0
fi

cat > /etc/systemd/system/runavar-tunel.service <<EOF
[Unit]
Description=Túnel Cloudflare do Runavar (endereço trycloudflare.com)
After=network-online.target runavar.service
Wants=network-online.target

[Service]
DynamicUser=yes
ExecStart=/usr/bin/cloudflared tunnel --no-autoupdate --url http://localhost:$PORTA
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
cat > /usr/local/bin/runavar-endereco <<'EOF'
#!/bin/sh
URL=$(journalctl -u runavar-tunel --no-pager -o cat 2>/dev/null | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | grep -v '//api\.' | tail -1)
if [ -n "$URL" ]; then echo "Site e cadastro: $URL"; echo "Jogo:            $URL/jogar"; else echo "O túnel ainda não informou o endereço. Tente em alguns segundos (sudo systemctl status runavar-tunel)."; fi
EOF
chmod +x /usr/local/bin/runavar-endereco
systemctl daemon-reload
systemctl enable runavar-tunel >/dev/null
systemctl restart runavar-tunel
echo "Esperando o túnel abrir..."
for i in $(seq 1 30); do sleep 2; if journalctl -u runavar-tunel --no-pager -o cat | grep -q 'trycloudflare.com'; then break; fi; done
echo; runavar-endereco
echo; echo "Esse endereço muda quando o PC ou o túnel reinicia. Para ver o atual: runavar-endereco"
