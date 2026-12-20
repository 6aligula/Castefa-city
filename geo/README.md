# Cartografía de Castelldefels

El juego utiliza archivos locales de `public/geo`. No necesita acceder a servidores de mapas. Los datos abarcan un rectángulo más extenso que la zona jugable para que la costa y la trama urbana continúen al fondo. [Créditos y licencias](../public/geo/creditos.txt).

## Costa y ciudad

[OpenStreetMap](https://www.openstreetmap.org/copyright), extracto de [Barcelona de BBBike](https://download.bbbike.org/osm/bbbike/Barcelona/) del 12 de diciembre de 2026, bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `extract.py` recompone multipolígonos, recorta por límites, redondea las coordenadas a seis decimales y simplifica los anillos con una tolerancia de dos millonésimas de grado.

El archivo `castelldefels.json` usa coordenadas WGS84 en orden longitud, latitud. `bbox` contiene oeste, sur, este y norte. `origin` está junto a [El Péndulo](https://www.openstreetmap.org/node/2246317116), en [Ribera de Sant Pere, 1](https://pendulobeachclub.com/). La [zona de vóley](https://www.openstreetmap.org/way/1164176003) ocupa aproximadamente 83 × 14 m al suroeste del restaurante. OpenStreetMap representa el conjunto mediante un polígono. El número de pistas, su disposición individual y la escala jugable son recreaciones.

| Capas | Geometría |
| --- | --- |
| `roads`, `rails`, `coast` | Ejes de vías, trayectos ferroviarios y orilla |
| `buildings`, `parks`, `water`, `beaches`, `pitches`, `plazas`, `pools` | Contornos cerrados, con huecos interiores opcionales en `holes` |

Cada elemento guarda `p` (pares de coordenadas), `type`, `name` e `id`. Los identificadores positivos corresponden a vías OSM y los negativos a relaciones. Si se divide una geometría, los fragmentos conservan el identificador de origen. Los edificios incluyen `levels`, con cero cuando se desconoce. Las etiquetas opcionales de circulación y superficie mantienen su valor de texto. El extracto conserva 4.298 contornos de edificios y 3.241 tramos de calles, caminos y vías de acceso. El renderizador selecciona los que entran en su zona de interés.

## Plantas de los edificios

La [Dirección General del Catastro](https://www.catastro.hacienda.gob.es/webinspire/index.html) publica el [conjunto de edificios INSPIRE de Castelldefels](https://www.catastro.hacienda.gob.es/INSPIRE/buildings/08/ES.SDGC.bu.atom_08.xml), código 08055. La edición consultada el 20 de diciembre de 2026 corresponde al 21 de agosto de 2026. La [licencia INSPIRE](https://www.catastro.hacienda.gob.es/webinspire/documentos/Licencia.pdf) contempla la transformación y el uso de productos derivados. Los archivos originales se mantienen fuera de la distribución.

`levels.py` transforma las huellas OSM al sistema ETRS89 / UTM 31N y calcula la superficie compartida con las partes construidas sobre rasante. Para evitar asignaciones dudosas, descarta contornos con identificador repetido, cobertura inferior al 55 % o superior al 105 %. En cada contorno válido estima la mediana de plantas ponderada por superficie. `levels.json` conserva únicamente la estimación entera vinculada al identificador OSM de los edificios que carecen de ese dato.

En este extracto, 1.162 contornos incluyen plantas en OpenStreetMap, 2.753 reciben una estimación a partir del Catastro y 383 quedan sin dato. Hay 34.937 partes de construcciones válidas en la fuente catastral. Como contraste, al aplicar el mismo cálculo a los edificios con plantas conocidas y solape suficiente, se obtiene el mismo valor en 796 de 959 casos y una diferencia de una planta como máximo en 948. Las dos fuentes pueden compartir información de origen. Estas cifras miden la coincidencia entre fuentes.

## Regeneración opcional

Desde la raíz del proyecto con Python 3.13 y curl. Los enlaces de descarga apuntan a las ediciones más recientes y los recuentos pueden cambiar. Al actualizar, revisa las fechas y los créditos.

```sh
python3 -m venv geo/cache/venv
geo/cache/venv/bin/python -m pip install -r geo/requirements.txt
curl -fsSL 'https://download.bbbike.org/osm/bbbike/Barcelona/Barcelona.osm.pbf' -o geo/cache/Barcelona.osm.pbf
curl -fsSL --cacert "$(geo/cache/venv/bin/python -m certifi)" 'https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/08/08055-CASTELLDEFELS/A.ES.SDGC.BU.08055.zip' -o geo/cache/A.ES.SDGC.BU.08055.zip
geo/cache/venv/bin/python geo/extract.py
geo/cache/venv/bin/python geo/levels.py
```

Huellas SHA-256 de las entradas empleadas en esta versión

```text
b2d8546a476cba65389fdb7547c8e2d1f1de87b4c26d8a9c1971ddf3193388f3  Barcelona.osm.pbf
cd7ddd5ab31571d3e06d7e6c7a360ba014a6ec9ba2ed5f909721f1885c5b54a7  A.ES.SDGC.BU.08055.zip
```
