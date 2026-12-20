#!/usr/bin/env bash
# Publica una web ya compilada en /opt/proxy/sites/castefa (como root).
#
# AGENTE CODIFICADOR: lee AGENTS.md.
#
# Uso: publish.sh CARPETA   publica el contenido de CARPETA (un `dist`).
#      publish.sh --rollback vuelve a la versión publicada anterior.
#
# Lo usan `scripts/deploy.sh` (despliegue a mano en el VPS) y GitHub Actions
# (`.github/workflows/ci.yml`), que lo llama como
# `sudo /usr/local/bin/castefa-publish` (ver `scripts/setup-deploy-server.sh`).
# Caddy no se reinicia: los archivos cambian en caliente.
set -euo pipefail

DEST=/opt/proxy/sites/castefa
PREV=/opt/proxy/deploy-backups/castefa-previous
URL=https://castefa.elmasarrecho.store/

[[ $EUID -eq 0 ]] || { echo "Hay que ejecutarlo como root (sudo)" >&2; exit 1; }

if [[ "${1:-}" == "--rollback" ]]; then
  [[ -d "$PREV" ]] || { echo "No hay versión anterior en $PREV" >&2; exit 1; }
  rm -rf "$DEST.new" && cp -a "$PREV" "$DEST.new"
else
  SRC="${1:?Uso: publish.sh CARPETA | --rollback}"
  [[ -f "$SRC/index.html" ]] || { echo "$SRC no parece una web compilada (falta index.html)" >&2; exit 1; }
  mkdir -p "$(dirname "$PREV")"
  rm -rf "$PREV" && cp -a "$DEST" "$PREV"
  rm -rf "$DEST.new" && cp -a "$SRC" "$DEST.new"
fi

# Sustituye el contenido en su sitio: el montaje de Docker apunta a la
# carpeta, así que no se puede cambiar por otra con mv.
chown -R root:root "$DEST.new"
find "$DEST" -mindepth 1 -delete
cp -a "$DEST.new/." "$DEST/"
rm -rf "$DEST.new"

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL")
echo "$URL → HTTP $code"
[[ "$code" == 200 ]]
