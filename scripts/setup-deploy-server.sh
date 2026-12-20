#!/usr/bin/env bash
# Prepara el VPS para que GitHub Actions despliegue Castefa City. Se ejecuta
# una sola vez, en el VPS y con sudo:
#
#   sudo bash scripts/setup-deploy-server.sh "ssh-ed25519 AAAA... castefa-gha"
#
# AGENTE CODIFICADOR: lee AGENTS.md.
#
# Crea el usuario `castefa-deploy`, que solo entra con esa clave y solo puede
# hacer una cosa como root: `/usr/local/bin/castefa-publish` (copia de
# `scripts/publish.sh`). Si cambias publish.sh, vuelve a ejecutar esto.
set -euo pipefail

USER_NAME=castefa-deploy
PUBKEY="${1:?Pasa la clave pública de despliegue entre comillas}"
[[ $EUID -eq 0 ]] || { echo "Ejecútalo con sudo" >&2; exit 1; }

id "$USER_NAME" &>/dev/null || useradd --create-home --shell /bin/bash "$USER_NAME"
home=$(getent passwd "$USER_NAME" | cut -d: -f6)
install -d -m 700 -o "$USER_NAME" -g "$USER_NAME" "$home/.ssh" "$home/castefa-dist"
echo "$PUBKEY" > "$home/.ssh/authorized_keys"
chown "$USER_NAME:$USER_NAME" "$home/.ssh/authorized_keys"
chmod 600 "$home/.ssh/authorized_keys"

install -m 755 -o root -g root "$(dirname "$0")/publish.sh" /usr/local/bin/castefa-publish

rule="$USER_NAME ALL=(root) NOPASSWD: /usr/local/bin/castefa-publish $home/castefa-dist, /usr/local/bin/castefa-publish --rollback"
echo "$rule" > /etc/sudoers.d/castefa-deploy
chmod 440 /etc/sudoers.d/castefa-deploy
visudo -cf /etc/sudoers.d/castefa-deploy

command -v rsync >/dev/null || { apt-get update -qq && apt-get install -y -qq rsync; }
echo "Listo: $USER_NAME puede desplegar en /opt/proxy/sites/castefa"
