# CLAUDE.md

Lee y sigue [AGENTS.md](AGENTS.md) antes de codificar. Resumen:

- `npm test` después de cada cambio y `npm run check` antes de cada commit.
- Lugares reales: consulta antes el Catastro, la web del Ayuntamiento y Google Maps / Street View.
- Commit local en cada punto de control en verde.
- Funcionalidades nuevas: añádelas a `docs/FUNCIONALIDADES.md` con su prueba.

## Despliegue

- Producción: <https://castefa.elmasarrecho.store>, en este mismo VPS.
- Desplegar: automático con GitHub Actions en cada merge a master (`.github/workflows/ci.yml`, entorno `production`). A mano, en el VPS: `scripts/deploy.sh`; volver atrás: `scripts/deploy.sh --rollback`.
- master está protegida: los PR de otros necesitan la aprobación de @6aligula (CODEOWNERS); el dueño puede fusionar o hacer push sin aprobación.
- Lo sirve el proxy común `proxy-caddy` (`/opt/proxy`: `Caddyfile` y `docker-compose.yml`), que da HTTPS a todas las webs del servidor. Antes de editarlo, copia en `/opt/proxy/deploy-backups/` y comprueba después que los demás dominios siguen respondiendo.
- Node para el usuario `claude`: `~/.local/node/bin` (el de `/usr/local/bin` no es accesible).
