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
# 1.17: painel /admin e backups feitos pelo próprio servidor (ajusta o serviço uma vez só)
SVC=/etc/systemd/system/runavar.service
if [[ -f $SVC ]] && ! grep -q RUNAVAR_BACKUP_DIR $SVC; then
  mkdir -p /opt/runavar/backups && chown runavar:runavar /opt/runavar/backups
  sed -i 's#^Environment=HOST=\(.*\)#Environment=HOST=\1\nEnvironment=RUNAVAR_BACKUP_DIR=/opt/runavar/backups\nEnvironmentFile=-/etc/runavar/env#' $SVC
  sed -i 's#^ReadWritePaths=\(.*\)#ReadWritePaths=\1 /opt/runavar/backups#' $SVC
  systemctl daemon-reload
fi
if [[ ! -f /etc/runavar/env ]] || ! grep -q RUNAVAR_ADMIN_TOKEN /etc/runavar/env; then
  mkdir -p /etc/runavar; echo "RUNAVAR_ADMIN_TOKEN=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)" >> /etc/runavar/env; chmod 600 /etc/runavar/env
fi
systemctl restart runavar
echo "Painel de administração: https://SEU-DOMINIO/admin  (token: sudo cat /etc/runavar/env)"
# instaladores (opcional; se falhar, o site redireciona para o GitHub)
bash "$ORIGEM/deploy/baixar-instaladores.sh" || true
sleep 2 && systemctl --no-pager --lines=3 status runavar
echo "Atualizado."
