#!/usr/bin/env bash
# Despliega Castefa City en producción: https://castefa.elmasarrecho.store
#
# AGENTE CODIFICADOR: lee AGENTS.md.
#
# Compila la web estática, guarda la versión publicada anterior y copia la
# nueva a /opt/proxy/sites/castefa, que el contenedor `proxy-caddy` sirve en
# solo lectura. Caddy no se reinicia: los archivos cambian en caliente.
# Necesita sudo. Vuelta atrás: `scripts/deploy.sh --rollback`.
set -euo pipefail

DEST=/opt/proxy/sites/castefa
PREV=/opt/proxy/deploy-backups/castefa-previous
URL=https://castefa.elmasarrecho.store/
cd "$(dirname "$0")/.."

if [[ "${1:-}" == "--rollback" ]]; then
  [[ -d "$PREV" ]] || { echo "No hay versión anterior en $PREV" >&2; exit 1; }
  sudo rm -rf "$DEST.new" && sudo cp -a "$PREV" "$DEST.new"
else
  npm test
  npm run build
  sudo mkdir -p "$(dirname "$PREV")"
  sudo rm -rf "$PREV" && sudo cp -a "$DEST" "$PREV"
  sudo rm -rf "$DEST.new" && sudo cp -a dist "$DEST.new"
fi

# Sustituye el contenido en su sitio: el montaje de Docker apunta a la
# carpeta, así que no se puede cambiar por otra con mv.
sudo chown -R root:root "$DEST.new"
sudo find "$DEST" -mindepth 1 -delete
sudo cp -a "$DEST.new/." "$DEST/"
sudo rm -rf "$DEST.new"

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL")
echo "$URL → HTTP $code"
[[ "$code" == 200 ]]
