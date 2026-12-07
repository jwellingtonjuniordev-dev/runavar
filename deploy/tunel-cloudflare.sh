#!/usr/bin/env bash
# Hospedagem grátis a partir do SEU computador (Linux/macOS), sem abrir portas no roteador:
# liga o servidor e cria um túnel Cloudflare (trycloudflare.com). Não precisa de conta.
# O endereço muda cada vez que o túnel reinicia; para um endereço fixo veja docs/HOSPEDAGEM.md.
# Uso: bash deploy/tunel-cloudflare.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PORTA=${PORT:-7171}
if ! command -v cloudflared >/dev/null; then
  echo "Instalando cloudflared nesta pasta..."
  OS=$(uname -s | tr '[:upper:]' '[:lower:]'); ARCH=$(uname -m); case "$ARCH" in x86_64) ARCH=amd64;; aarch64|arm64) ARCH=arm64;; esac
  if [[ "$OS" == darwin ]]; then curl -fsSL -o cf.tgz "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-$ARCH.tgz" && tar -xzf cf.tgz && rm cf.tgz
  else curl -fsSL -o cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$ARCH"; fi
  chmod +x cloudflared; CF=./cloudflared
else CF=cloudflared; fi
node build.js
PORT=$PORTA node server/server.js & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 2
echo "Abrindo o túnel... procure abaixo a linha com https://....trycloudflare.com e mande para os amigos."
$CF tunnel --no-autoupdate --url "http://localhost:$PORTA"
