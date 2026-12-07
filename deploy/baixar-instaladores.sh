#!/usr/bin/env bash
# Copia os instaladores da última Release do GitHub para /opt/runavar/downloads.
# Assim o seu servidor entrega os downloads sozinho (o site continua funcionando mesmo sem isso:
# sem arquivos locais, /download/<plataforma> redireciona direto para o arquivo no GitHub).
# Uso: sudo bash deploy/baixar-instaladores.sh [dono/repositorio]
set -euo pipefail
REPO="${1:-jwellingtonjuniordev-dev/runavar}"
DEST="${RUNAVAR_DOWNLOADS:-/opt/runavar/downloads}"
mkdir -p "$DEST"
JSON=$(curl -fsSL -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/$REPO/releases/latest") || { echo "Ainda não há Release publicada em $REPO."; exit 0; }
URLS=$(printf '%s' "$JSON" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const a of JSON.parse(s).assets||[])if(/\.(msi|dmg|AppImage|deb)$/.test(a.name))console.log(a.browser_download_url)})')
[[ -n "$URLS" ]] || { echo "A Release ainda não tem instaladores."; exit 0; }
TMP=$(mktemp -d)
for u in $URLS; do echo "Baixando $(basename "$u")..."; curl -fL --retry 3 -o "$TMP/$(basename "$u")" "$u"; done
rm -f "$DEST"/*.msi "$DEST"/*.dmg "$DEST"/*.AppImage "$DEST"/*.deb
mv "$TMP"/* "$DEST"/ && rmdir "$TMP"
id runavar >/dev/null 2>&1 && chown -R runavar:runavar "$DEST" || true
echo "Instaladores em $DEST:"; ls -lh "$DEST"
