"""Generate an offline WGS84 map of the Castelldefels coast and town from OSM."""

import json
from pathlib import Path
import sys

import osmium as osm
import shapely as geo

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'cache/Barcelona.osm.pbf'
OUTPUT = ROOT.parent / 'public/geo/castelldefels.json'
BBOX = (1.936, 41.253, 2.012, 41.293)
ORIGIN = (1.97134, 41.2652)
FRAME = geo.box(*BBOX)
KEYS = ('highway', 'railway', 'natural', 'building', 'landuse', 'leisure', 'place')
LAYERS = ('roads', 'rails', 'buildings', 'parks', 'water', 'beaches', 'coast', 'pitches', 'plazas', 'pools')
INVALID_ROADS = {'construction', 'proposed', 'abandoned', 'platform', 'services', 'rest_area', 'raceway'}


def classify(obj):
    t = obj.tags
    if obj.is_way():
        if t.get('natural') == 'coastline':
            return 'coast', 'coastline'
        if t.get('railway') == 'rail':
            return 'rails', 'rail'
        road = t.get('highway')
        if road and road not in INVALID_ROADS and t.get('area') != 'yes':
            return 'roads', road
    else:
        building, landuse, natural, leisure = map(t.get, ('building', 'landuse', 'natural', 'leisure'))
        if building and building not in {'no', 'ruins', 'demolished', 'proposed'}:
            return 'buildings', building
        if natural == 'beach':
            return 'beaches', natural
        if natural == 'water':
            return 'water', t.get('water', natural)
        if leisure == 'swimming_pool' and t.get('indoor') != 'yes':
            return 'pools', leisure
        if leisure == 'pitch':
            return 'pitches', t.get('sport', leisure)
        if t.get('place') == 'square' or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes'):
            return 'plazas', 'square'
        if leisure in {'park', 'garden', 'playground'}:
            return 'parks', leisure
        if natural in {'heath', 'wood', 'scrub', 'grassland', 'wetland'}:
            return 'parks', natural
        if landuse in {'grass', 'forest', 'meadow', 'recreation_ground'}:
            return 'parks', landuse
    return None, None


def properties(layer, kind, obj):
    t = obj.tags
    # Negative IDs denote OSM relations, positive IDs denote ways.
    ident = obj.id if obj.is_way() else obj.orig_id() * (1 if obj.from_way() else -1)
    result = dict(id=ident, type=kind, name=t.get('name', ''))
    if layer == 'buildings':
        try:
            result['levels'] = int(t.get('building:levels', '0'))
        except ValueError:
            result['levels'] = 0
    if layer in ('roads', 'rails'):
        for key in ('layer', 'surface', 'oneway', 'lanes', 'bridge', 'tunnel', 'ref'):
            if key in t:
                result[key] = t[key]
    return result


def points(ring):
    return [[round(x, 6), round(y, 6)] for x, y in ring.coords]


def export(source):
    stream = (osm.FileProcessor(str(source)).with_areas(osm.filter.KeyFilter(*KEYS))
              .with_filter(osm.filter.EntityFilter(osm.osm.WAY | osm.osm.AREA))
              .with_filter(osm.filter.KeyFilter(*KEYS)))
    timestamp = stream.header.get('osmosis_replication_timestamp')
    result = dict(bbox=BBOX, origin=ORIGIN, source='© OpenStreetMap contributors',
                  copyright='https://www.openstreetmap.org/copyright',
                  license='https://opendatacommons.org/licenses/odbl/1-0/', timestamp=timestamp)
    result.update({k: [] for k in LAYERS})
    wkb = osm.geom.WKBFactory()
    for obj in stream:
        layer, kind = classify(obj)
        if not layer:
            continue
        try:
            shape = geo.from_wkb(wkb.create_linestring(obj) if obj.is_way() else wkb.create_multipolygon(obj))
        except (RuntimeError, ValueError):
            continue
        if not shape.intersects(FRAME):
            continue
        if not shape.is_valid:
            shape = geo.make_valid(shape)
        if not FRAME.covers(shape):
            shape = shape.intersection(FRAME)
        for part in geo.get_parts(geo.set_precision(shape, 0.000001)):
            if obj.is_area() and part.geom_type == 'Polygon' and part.area > 1e-10:
                part = part.simplify(0.000002)
                p = points(part.exterior)
            elif obj.is_way() and part.geom_type == 'LineString' and part.length > 1e-6:
                p = points(part)
            else:
                continue
            feature = properties(layer, kind, obj)
            feature['p'] = p
            if part.geom_type == 'Polygon' and part.interiors:
                feature['holes'] = [points(r) for r in part.interiors]
            result[layer].append(feature)
    return result


def validate(data):
    shapes = {}
    for layer in LAYERS:
        for item in data[layer]:
            if layer in ('roads', 'rails', 'coast'):
                shape = geo.LineString(item['p'])
            else:
                shape = geo.Polygon(item['p'], item.get('holes', []))
            if shape.is_empty or not shape.is_valid or not FRAME.covers(shape):
                raise ValueError(f"Invalid {layer} geometry {item['id']}")
            shapes[layer, item['id']] = shape
    beach = shapes['beaches', -2161926]
    court = shapes['pitches', 1164176003]
    restaurant = shapes['buildings', 221573938]
    if not all(data[k] for k in LAYERS) or not beach.contains(court) or not restaurant.contains(geo.Point(*ORIGIN)):
        raise RuntimeError('Incomplete extract. Check the source extent and local tags.')


if __name__ == '__main__':
    data = export(Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE)
    validate(data)
    for layer in LAYERS:
        print(layer, len(data[layer]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
