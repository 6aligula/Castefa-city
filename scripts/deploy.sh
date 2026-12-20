#!/usr/bin/env bash
# Despliega Castefa City en producción a mano, desde el propio VPS:
# https://castefa.elmasarrecho.store
#
# AGENTE CODIFICADOR: lee AGENTS.md.
#
# Lo normal es no usarlo: cada merge a master se despliega solo con GitHub
# Actions (`.github/workflows/ci.yml`). Esto queda para emergencias.
# Pasa los tests, compila y publica con `scripts/publish.sh` (necesita sudo).
# Vuelta atrás: `scripts/deploy.sh --rollback`.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" == "--rollback" ]]; then
  sudo bash scripts/publish.sh --rollback
else
  npm test
  npm run build
  sudo bash scripts/publish.sh "$PWD/dist"
fi
