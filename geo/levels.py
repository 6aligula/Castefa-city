"""Estimate missing floor counts for OSM footprints from INSPIRE building parts."""

from collections import Counter
import json
from pathlib import Path
import xml.etree.ElementTree as ET
import zipfile

from pyproj import Transformer
import shapely as geo

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent / 'public/geo'
ZIP = ROOT / 'cache/A.ES.SDGC.BU.08055.zip'
UTM = Transformer.from_crs(4326, 25831, always_xy=True)


def ring(node):
    pos = node.find('.//{*}posList')
    if pos.get('srsDimension') != '2':
        raise ValueError('Expected pairs of easting and northing values')
    ordinates = map(float, pos.text.split())
    return list(zip(ordinates, ordinates, strict=True))


def read_parts():
    with zipfile.ZipFile(ZIP) as archive, archive.open('A.ES.SDGC.BU.08055.buildingpart.gml') as f:
        for _, member in ET.iterparse(f):
            if not member.tag.endswith('}featureMember'):
                continue
            n = int(member.findtext('.//{*}numberOfFloorsAboveGround') or '0')
            if n > 0:
                if not member.find('.//{*}Surface').get('srsName').endswith('::25831'):
                    raise ValueError('Expected EPSG:25831')
                for patch in member.findall('.//{*}PolygonPatch'):
                    shell = ring(patch.find('{*}exterior'))
                    holes = [ring(h) for h in patch.findall('{*}interior')]
                    poly = geo.Polygon(shell, holes)
                    if poly.is_valid and poly.area > 0:
                        yield poly, n
            member.clear()


def estimate(b, tree, floors):
    footprint = geo.Polygon(b['p'], b.get('holes', []))
    footprint = geo.transform(footprint, UTM.transform, interleaved=False)
    area = Counter()
    for i in tree.query(footprint, predicate='intersects'):
        area[floors[i]] += footprint.intersection(tree.geometries[i]).area
    # Ignore incidental overlaps and ambiguous cases. Use a weighted median to
    # model a stepped roof without letting a lift shaft set the entire height.
    coverage = sum(area.values())
    if not 0.55 * footprint.area <= coverage <= 1.05 * footprint.area:
        return None
    cumulative = 0
    for level in sorted(area):
        cumulative += area[level]
        if cumulative >= coverage * .5:
            return level


if __name__ == '__main__':
    buildings = json.loads((DATA / 'castelldefels.json').read_text(encoding='utf8'))['buildings']
    polygons, floors = zip(*read_parts())
    tree = geo.STRtree(polygons)
    counts = Counter(b['id'] for b in buildings)
    levels = {}
    for b in buildings:
        if b['levels'] or counts[b['id']] > 1:
            continue
        n = estimate(b, tree, floors)
        if n is not None:
            levels[b['id']] = n
    print(len(polygons), 'parts,', len(levels), 'estimated building heights', Counter(levels.values()))
    if not levels:
        raise RuntimeError('No reliable overlap with OSM')
    (DATA / 'levels.json').write_text(json.dumps(levels, separators=(',', ':'), sort_keys=True) + '\n',
                                      encoding='utf8')
