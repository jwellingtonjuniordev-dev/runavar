#!/usr/bin/env bash
# Coloca o servidor de Runavar na internet por um túnel da Cloudflare que liga sozinho com o PC.
# Não precisa abrir portas no roteador e funciona mesmo com CGNAT. Rode depois de instalar-servidor.sh.
#
#   sudo bash deploy/tunel-servico.sh                 # endereço grátis *.trycloudflare.com (muda se o PC/túnel reiniciar)
#   sudo bash deploy/tunel-servico.sh --dominio runavar.com   # endereço fixo com seu domínio na Cloudflare (sem cartão)
#   sudo bash deploy/tunel-servico.sh --token TOKEN   # endereço fixo usando um túnel criado no painel Zero Trust
#   runavar-endereco                                   # mostra o endereço atual do túnel grátis
set -euo pipefail
TOKEN=""; DOMINIO=""; PORTA=7171
while [[ $# -gt 0 ]]; do case "$1" in --token) TOKEN="$2"; shift 2;; --dominio) DOMINIO="$2"; shift 2;; --porta) PORTA="$2"; shift 2;; *) echo "Opção desconhecida: $1"; exit 1;; esac; done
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

if [[ -n "$DOMINIO" ]]; then
  # túnel nomeado gerenciado localmente: não precisa do plano Zero Trust nem de cartão
  export TUNNEL_ORIGIN_CERT=/root/.cloudflared/cert.pem
  if [[ ! -f "$TUNNEL_ORIGIN_CERT" ]]; then
    echo; echo "==> Autorização: abra o endereço abaixo no navegador, escolha $DOMINIO e clique em Authorize."
    cloudflared tunnel login
  fi
  cloudflared tunnel list -o json | grep -q '"name":"runavar"' || cloudflared tunnel create runavar
  TID=$(cloudflared tunnel list -o json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const t=JSON.parse(s).find(x=>x.name==='runavar');process.stdout.write(t?t.id:'')})")
  [[ -n "$TID" ]] || { echo "Não encontrei o túnel runavar."; exit 1; }
  mkdir -p /etc/cloudflared && cp "/root/.cloudflared/$TID.json" /etc/cloudflared/
  printf 'tunnel: %s\ncredentials-file: /etc/cloudflared/%s.json\ningress:\n  - hostname: %s\n    service: http://localhost:%s\n  - hostname: www.%s\n    service: http://localhost:%s\n  - service: http_status:404\n' "$TID" "$TID" "$DOMINIO" "$PORTA" "$DOMINIO" "$PORTA" > /etc/cloudflared/config.yml
  cloudflared tunnel route dns --overwrite-dns runavar "$DOMINIO"
  cloudflared tunnel route dns --overwrite-dns runavar "www.$DOMINIO"
  systemctl disable --now runavar-tunel 2>/dev/null || true
  [[ -f /etc/systemd/system/cloudflared.service ]] || cloudflared service install
  systemctl enable cloudflared >/dev/null; systemctl restart cloudflared
  sleep 3; systemctl --no-pager --lines=3 status cloudflared || true
  echo; echo "==> Pronto! Site e cadastro: https://$DOMINIO    Jogo: https://$DOMINIO/jogar"
  echo "    Se o domínio acabou de ir para a Cloudflare, pode levar algumas horas até o endereço funcionar."
  exit 0
fi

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
