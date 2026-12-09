#!/usr/bin/env bash
# Liga a cópia dos backups para fora do servidor (o backup diário continua igual; a cópia sai logo depois).
#
#   sudo bash deploy/backup-externo.sh nuvem <endereço-do-bucket> <chave> <segredo> [região]
#       Armazenamento compatível com S3. Exemplos de endereço:
#         Backblaze B2:   https://s3.us-east-005.backblazeb2.com/meu-bucket-runavar   (região: us-east-005)
#         Cloudflare R2:  https://<id-da-conta>.r2.cloudflarestorage.com/runavar      (região: auto)
#   sudo bash deploy/backup-externo.sh pasta <pasta>
#       Outro disco montado (HD externo formatado em ext4, por exemplo). A pasta passa a pertencer ao serviço.
#   sudo bash deploy/backup-externo.sh testar     faz um backup agora e mostra se a cópia saiu
#   sudo bash deploy/backup-externo.sh desligar   tira as duas cópias
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
ENV=/etc/runavar/env; DROP=/etc/systemd/system/runavar.service.d; mkdir -p /etc/runavar "$DROP"; touch "$ENV"; chmod 600 "$ENV"
tira() { sed -i "/^$1=/d" "$ENV"; }
poe() { tira "$1"; echo "$1=$2" >> "$ENV"; }
case "${1:-}" in
  nuvem)
    [[ $# -ge 4 ]] || { sed -n '4,7p' "$0"; exit 1; }
    poe RUNAVAR_BACKUP_S3 "$2"; poe RUNAVAR_BACKUP_S3_KEY "$3"; poe RUNAVAR_BACKUP_S3_SECRET "$4"; poe RUNAVAR_BACKUP_S3_REGION "${5:-auto}"
    systemctl restart runavar; echo "Cópia na nuvem ligada: $2. Teste com: sudo bash deploy/backup-externo.sh testar";;
  pasta)
    [[ $# -ge 2 ]] || { sed -n '9,10p' "$0"; exit 1; }
    mkdir -p "$2"; chown runavar:runavar "$2" || { echo "Não deu para dar a pasta ao serviço (disco FAT/exFAT?). Use um disco ext4 ou a nuvem."; exit 1; }
    poe RUNAVAR_BACKUP_COPY_DIR "$2"
    printf '[Service]\nReadWritePaths=%s\n' "$2" > "$DROP/backup-externo.conf"
    case "$2" in /home/*) printf 'ProtectHome=false\n' >> "$DROP/backup-externo.conf";; esac
    systemctl daemon-reload && systemctl restart runavar; echo "Cópia na pasta ligada: $2. Teste com: sudo bash deploy/backup-externo.sh testar";;
  testar)
    TOK=$(sed -n 's/^RUNAVAR_ADMIN_TOKEN=//p' "$ENV"); CONF=$(systemctl show runavar -p Environment --value | tr ' ' '\n' | sed -n 's/^RUNAVAR_CONFIG=//p'); PORTA=$( [[ -f "$CONF" ]] && node -p "require('$CONF').port || 7171" || echo 7171)
    curl -fsS -X POST -H "x-admin-token: $TOK" -H 'content-type: application/json' -d '{}' "http://127.0.0.1:$PORTA/api/admin/backup"; echo
    echo "Veja o resultado também no painel /admin, em Backups.";;
  desligar)
    for k in RUNAVAR_BACKUP_S3 RUNAVAR_BACKUP_S3_KEY RUNAVAR_BACKUP_S3_SECRET RUNAVAR_BACKUP_S3_REGION RUNAVAR_BACKUP_COPY_DIR; do tira "$k"; done
    rm -f "$DROP/backup-externo.conf"; systemctl daemon-reload; systemctl restart runavar; echo "Cópias externas desligadas.";;
  *) sed -n '2,13p' "$0"; exit 1;;
esac
