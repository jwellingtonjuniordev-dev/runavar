#!/usr/bin/env bash
# Atualização automática do servidor: a cada 5 minutos confere se a branch main do GitHub mudou e,
# se mudou, baixa a versão nova e roda deploy/atualizar.sh. Funciona mesmo com o servidor atrás de roteador
# (é o servidor que busca as novidades; o GitHub não precisa acessar o servidor).
#
#   sudo bash deploy/auto-atualizar.sh ligar      liga (rode dentro da pasta clonada do runavar)
#   sudo bash deploy/auto-atualizar.sh desligar   desliga
#   sudo bash deploy/auto-atualizar.sh estado     mostra a última verificação
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Rode com sudo."; exit 1; }
PASTA="$(cd "$(dirname "$0")/.." && pwd)"; DONO="$(stat -c %U "$PASTA")"; BRANCH="${RUNAVAR_BRANCH:-main}"
case "${1:-}" in
  ligar)
    cat > /etc/systemd/system/runavar-auto.service <<SVC
[Unit]
Description=Runavar: atualiza sozinho quando a branch $BRANCH muda
After=network-online.target
[Service]
Type=oneshot
Environment=RUNAVAR_BRANCH=$BRANCH
ExecStart=/usr/bin/env bash $PASTA/deploy/auto-atualizar.sh rodar
SVC
    cat > /etc/systemd/system/runavar-auto.timer <<TMR
[Unit]
Description=Runavar: verificar atualizações a cada 5 minutos
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
TMR
    systemctl daemon-reload && systemctl enable --now runavar-auto.timer
    echo "Atualização automática ligada: a cada 5 minutos o servidor confere a branch $BRANCH de $PASTA."
    echo "Ver o que aconteceu: sudo journalctl -u runavar-auto -n 30";;
  desligar)
    systemctl disable --now runavar-auto.timer 2>/dev/null || true; rm -f /etc/systemd/system/runavar-auto.{service,timer}; systemctl daemon-reload; echo "Atualização automática desligada.";;
  estado)
    systemctl --no-pager status runavar-auto.timer || true; journalctl -u runavar-auto -n 15 --no-pager || true;;
  rodar)
    cd "$PASTA"; g() { sudo -u "$DONO" git -C "$PASTA" "$@"; }
    g fetch -q origin "$BRANCH"
    if [[ "$(g rev-parse HEAD)" == "$(g rev-parse "origin/$BRANCH")" ]]; then echo "Sem novidades."; exit 0; fi
    if [[ -n "$(g status --porcelain --untracked-files=no)" ]]; then echo "Há mudanças locais em $PASTA; atualização automática pulada (resolva com git status)."; exit 1; fi
    g checkout -q "$BRANCH" && g merge -q --ff-only "origin/$BRANCH"
    echo "Nova versão: $(g log --oneline -1)"; bash "$PASTA/deploy/atualizar.sh";;
  *) sed -n '2,10p' "$0"; exit 1;;
esac
