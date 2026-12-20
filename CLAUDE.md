# CLAUDE.md

Lee y sigue [AGENTS.md](AGENTS.md) antes de codificar. Resumen:

- `npm test` después de cada cambio y `npm run check` antes de cada commit.
- Lugares reales: consulta antes el Catastro, la web del Ayuntamiento y Google Maps / Street View.
- Commit local en cada punto de control en verde.
- Funcionalidades nuevas: añádelas a `docs/FUNCIONALIDADES.md` con su prueba.

## Despliegue

- Producción: <https://castefa.elmasarrecho.store>, en este mismo VPS.
- Desplegar: `scripts/deploy.sh` (tests, build y copia a `/opt/proxy/sites/castefa`). Volver atrás: `scripts/deploy.sh --rollback`.
- Lo sirve el proxy común `proxy-caddy` (`/opt/proxy`: `Caddyfile` y `docker-compose.yml`), que da HTTPS a todas las webs del servidor. Antes de editarlo, copia en `/opt/proxy/deploy-backups/` y comprueba después que los demás dominios siguen respondiendo.
- Node para el usuario `claude`: `~/.local/node/bin` (el de `/usr/local/bin` no es accesible).
