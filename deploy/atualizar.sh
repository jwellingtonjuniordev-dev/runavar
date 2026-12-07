#!/usr/bin/env bash
# Atualiza um servidor já instalado com instalar-servidor.sh (mantém dados e configuração).
# Uso: cd ~/runavar && git pull && sudo bash deploy/atualizar.sh
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
ORIGEM="$(cd "$(dirname "$0")/.." && pwd)"
tar -czf /opt/runavar/backups/antes-de-atualizar-$(date +%F-%H%M).tar.gz -C /opt/runavar/data . || true
rsync -a --delete --exclude .git --exclude node_modules --exclude data --exclude desktop/release "$ORIGEM/" /opt/runavar/app/
( cd /opt/runavar/app && node build.js )
chown -R runavar:runavar /opt/runavar/app
systemctl restart runavar
# instaladores (opcional; se falhar, o site redireciona para o GitHub)
bash "$ORIGEM/deploy/baixar-instaladores.sh" || true
sleep 2 && systemctl --no-pager --lines=3 status runavar
echo "Atualizado."
