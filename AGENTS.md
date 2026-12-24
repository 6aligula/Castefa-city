# AGENTS.md · Guía para agentes codificadores

Lee este archivo entero antes de escribir código. Es corto a propósito.

## Flujo obligatorio

1. **Antes de codificar**: lee este archivo, `docs/FUNCIONALIDADES.md` y la
   cabecera del módulo que vas a tocar.
2. **Lugares reales**: antes de cambiar una calle, un edificio o un lugar con
   nombre propio, consulta:
   - el Catastro (Sede Electrónica: <https://www1.sedecatastro.gob.es/>),
   - la web oficial del Ayuntamiento (<https://www.castelldefels.org/>),
   - Google Maps y Street View (la imagen más reciente: usa «Ver más fechas»),
   - OpenStreetMap (los datos del juego salen de ahí; ver `geo/README.md`).

   Deja en un comentario la fuente y la fecha de la referencia.
3. **Después de cada cambio**:
   - `npm test`: tests unitarios. Tienen que pasar todos.
   - `npm run check`: tests, compilación de la demo y prueba de
     funcionalidades en navegador, en escritorio y en móvil. Revisa las
     capturas de `test-results/desktop` y `test-results/mobile`.
4. **Punto de control**: con todo en verde, haz un commit local que describa
   el cambio. Si algo se rompe, vuelve al último commit en verde.
5. **Funcionalidad nueva**: añádela a `docs/FUNCIONALIDADES.md` con un test
   unitario o un paso en `scripts/smoke.mjs` marcado con su identificador.

## Arquitectura

Capas, de abajo arriba. Una capa solo importa de las de debajo.

| Capa | Módulos | Regla |
| --- | --- | --- |
| Datos | `public/geo/*.json`, `geo/*.py` | Se regeneran con los scripts; no se editan a mano |
| Lógica pura | `geography.js`, `physics.js`, `daylight.js` | Sin Three.js ni DOM. Se prueban con `node --test` |
| Geometría y materiales | `shapes.js`, `surfaces.js` | `Batch`, rótulos, texturas procedurales en shader |
| Atrezo | `props.js` | Piezas reutilizables que escriben en un `Batch` |
| Lugares | `places/*.js`, `landmarks.js` | Un lugar real con nombre propio por archivo, con sus fuentes |
| Escenarios | `coast.js`, `beach.js`, `city.js` (+ `cityprops.js`) | Disposición: dónde va cada cosa, troceada en bloques |
| Actores | `actors.js` (fachada), `actors/mesh.js`, `actors/person.js` (cuerpo, LOD), `actors/head.js` (cara), `actors/hair.js` (mechones), `actors/skin.js` (material piel/pelo/ojos/tela), `actors/car.js`, `actors/tractor.js` | Personas y coches: geometría y animación, nunca posición |
| Cielo y luz | `daylight.js`, `sky.js`, `post.js` | Hora y sol, cielo fotográfico con IBL, postprocesado (GTAO, bloom) |
| Sistemas | `volley.js`, `life.js`, `club.js`, `cabezon.js`, `dario.js` (+ `girl.js`), `bat.js` (bate y motosierra), `tractor.js`, `tracks.js`, `wake.js`, `sound.js` (+ `reggaeton.js`), `radar.js`, `camera.js`, `input.js` | Cada uno expone `update` o `animate` |
| Orquestación | `main.js` | Conecta sistemas, entrada e interfaz. Sin lógica nueva |

Convenciones:

- **Cabecera** en cada archivo: qué hace y el aviso «AGENTE CODIFICADOR: lee
  AGENTS.md». Cada función o clase exportada lleva JSDoc.
- **Unidades SI**: metros, segundos, m/s y radianes. +Y es arriba y +Z apunta
  hacia el mar.
- **Escala**: la horizontal está comprimida (`geography.js › project`). Las
  velocidades y la gravedad son reales.
- **Tamaño**: si un archivo pasa de unas 400 líneas, divídelo por
  responsabilidades, como `beach.js` → `props.js` + `places/`.
- **Rendimiento**: el decorado va en `Batch`, una malla por bloque de 100 m.
  Evita crear mallas sueltas por objeto. Usa el detalle `fine` solo cerca.
- **Personas**: cada color de la malla de una persona necesita tipo de superficie
  (`surfaceKinds` en `actors/head.js`): 0 tela, 1 piel, 2 pelo, 3 brillo, 4 piel con barba. Las
  piezas finas (dedos, mechones) van solo en el detalle cercano (`DETAIL_DISTANCE`).
- **Transparencias**: los materiales con `alphaTest` o `transparent` quedan fuera
  de la oclusión ambiental (`post.js`); no hace falta marcarlos.
- **Presupuesto de render**: menos de 1500 draw calls y 3 M de triángulos
  (F-REN-01). Míralo con `window.castefa.state().render`.
- **Sin conexión**: nada se descarga de internet en tiempo de ejecución. Las
  texturas fotográficas y los cielos HDR (Poly Haven, CC0) viven en
  `public/media/`, se cargan antes de empezar (`media.js`) y la demo los
  incrusta. Cada recurso nuevo va con su origen en `public/media/CREDITOS.txt`
  y solo con licencia CC0 o equivalente. El sonido es sintetizado.
- **Materiales PBR**: usa `MeshStandardMaterial` y `surfaces.js › surface()`
  (textura triplanar + patrón). El material base de `Batch` elige textura por
  color (`autoSurface`): marrones → madera; resto → hormigón suave.
- **Idioma**: la interfaz, la documentación y los docstrings van en español.
- **Determinismo**: el decorado usa `random(seed)` de `shapes.js`, no
  `Math.random`, para que el mundo sea igual en cada carga.
- **Estado para pruebas**: `window.castefa.state()` expone el estado en
  solo lectura. Amplíalo si una prueba nueva lo necesita.

## Mapa rápido

- Playa y paseo: `beach.js` (disposición), `props.js` (piezas),
  `coast.js` (arena, dunas, losas, agua, cielo).
- El Péndulo: `places/pendulo.js`.
- Pistas de vóley: posición en `geography.js › courts`, juego en `volley.js`.
- Darío: `dario.js` (comportamiento y frases), `speech.js` (bocadillo y voz).
- Bate de béisbol: `bat.js` (golpe y a quién alcanza), `physics.js › tumble` (caída), acción `bat` en `actors/person.js`. Sangre de Darío: `blood.js` (`BLOOD` la quita).
- Tractor con pala: `actors/tractor.js` (malla y `LOADER`), `tractor.js` (pala: arena, montones, arrastrar gente), `physics.js › TRACTOR`, `main.js › plow`.
- Movimiento: `physics.js` (simulación), `main.js › walk/drive` (entrada).
- Cámara: `camera.js` (exploración) y `volley.js` (partido).
- Luz y hora: `daylight.js` (cálculo) y `coast.js` (aplicación).
- Texturas: `surfaces.js` (asfalto, panot, estuco, césped, tejido), recursos en `media.js`.
- Copas de árbol: `foliage.js` (tarjetas con racimos de ramitas reales), usadas por `cityprops.js › tree()` vía `b.foliage`.
- Agua a pie: `geography.js › waterDepth`, `physics.js › SURFACES.water`, `wake.js`.
