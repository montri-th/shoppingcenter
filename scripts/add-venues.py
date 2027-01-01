#!/usr/bin/env python3
"""Rows the registry gained since the last full export, into the public files, without the export (0.28.0, DATA_METHOD.md §50).

    python3 -I scripts/add-venues.py --rows <csv: the new rows of 01_VENUES, every column> --first-row 11688 --on 2027-01-01 [--dry]
    python3 -I scripts/add-venues.py --settle 2027-01-01      (0.29.0: the round counted what stands round every centre: `later` goes)
    python3 -I scripts/add-venues.py --checked                (0.29.0: scripts/checked-venues.json: places that closed, that are about to, and
                                                               stores whose point stood beside them; safe to repeat)

The registry's export is read whole at a data round. Between two rounds a batch of rows can join it, written from one file and
read back equal; this step puts the same file through the very rules of scripts/build-data.py (qualification, display group,
count role, point, district, D36 for retail components, D6 for components without a qualified parent) and adds the records to
data/venues.json, data/details/, data/pending.json and data/build-report.json. No published record changes: the step stops when
a venue id is already there, when the counts of the published rows do not come out as published, or when the point of a row
stands in another district than the registry names (`--accept ID,…` for one that was looked at).

A centre of the set of “รอบศูนย์นี้” that joins this way carries `later`: what stands round it is counted with everyone's at
the next round, and the page says “not counted yet” until then, never that there is nothing.

The outlines here are those the page draws (data/districts/<province>.geojson, corners within 35 m), so a point close to a
district's edge is checked against the name the registry gives.
"""
import argparse
import csv
import hashlib
import importlib.util
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from shapely.geometry import Point, shape

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('build_data', ROOT / 'scripts/build-data.py')
bd = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bd)
DATA = ROOT / 'data'
LOCALE_GROUPS = ('mall', 'community', 'outlet')      # js/venue-locale.js LOCALE_GROUPS
EDGE_M = 60                                          # within this of an edge the simplified outline may put a point on the wrong side


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def outlines():
    """The districts as the page draws them: (records with province and names, their polygons)."""
    meta = {f['properties']['code']: f['properties'] for f in read(DATA / 'districts.geojson')['features']}
    feats, geoms = [], []
    for path in sorted((DATA / 'districts').glob('*.geojson')):
        for f in read(path)['features']:
            g = shape(f['geometry'])
            feats.append(meta[f['properties']['code']])
            geoms.append(g if g.is_valid else g.buffer(0))
    return feats, geoms


def edge_m(geom, lon, lat):
    p = Point(lon, lat)
    q = geom.boundary.interpolate(geom.boundary.project(p))
    return bd.haversine_m(lat, lon, q.y, q.x)


def tally(rows):
    """The counts of data/venues.json that the rows themselves give (scripts/build-data.py, `counts`)."""
    countable = [r for r in rows if r['countable']]
    supply = [r for r in countable if r['status'] == 'supply']
    placed = [r for r in supply if r['located'] and r.get('districtCode')]
    n = lambda key: dict(Counter(key))
    return {
        'qualified': len(rows), 'tiers': n(r['tier'] for r in rows), 'countable': len(countable), 'supply': len(supply),
        'planned': sum(r['status'] == 'planned' for r in countable), 'closed': sum(r['status'] == 'closed' for r in countable),
        'locatedSupply': len(placed), 'unlocatedSupply': sum(not r['located'] for r in supply),
        'provinces': len({r['provinceCode'] for r in placed}), 'districts': len({r['districtCode'] for r in placed}),
        'components': len(rows) - len(countable), 'holds': n(r.get('countHold') for r in rows if not r['countable']),
        'ownerRules': n(r['ownerRule'] for r in rows if r.get('ownerRule')), 'ownerRulesSupply': n(r['ownerRule'] for r in supply if r.get('ownerRule')),
        'storesConfirmed': sum((r.get('stores') or {}).get('confirmed') or 0 for r in countable),
        'storeVenues': sum(((r.get('stores') or {}).get('confirmed') or 0) > 0 for r in countable),
        'operatorKnown': sum(bool(r.get('operator')) for r in countable), 'websiteKnown': sum(bool(r.get('website')) for r in countable),
        'hoursKnown': sum(bool(r.get('hours')) for r in countable), 'groups': n(r['group'] for r in placed),
    }


def settle(on):
    """(0.29.0) The data round of this day counted what stands round the centres that were waiting: no row carries `later` any more."""
    core = read(DATA / 'venues.json')
    n_shards, names = core['meta']['detail']['shards'], []
    for r in core['rows']:
        if r.pop('later', None):
            names.append(r['id'])
    if not names:
        sys.exit('no centre was waiting')
    for i in sorted({bd.shard_of(x, n_shards) for x in names}):
        s = read(DATA / 'details' / f'{i:02d}.json')
        for x in names:
            if x in s['venues']:
                s['venues'][x].pop('later', None)
        bd.write_json(DATA / 'details' / f'{i:02d}.json', s)
    core['meta']['definitions']['later'] = 'a centre that joins between two data rounds carries the day it joined, until the round that counts what stands round every centre'
    core['meta'].setdefault('settled', []).append({'on': on, 'centres': len(names), 'step': 'scripts/add-venues.py --settle'})
    bd.write_json(DATA / 'venues.json', core)
    print(f'{len(names)} centres counted with everyone since {on}')


def finding(meta, rows, feats):
    """The first finding of the page, as a full build works it out."""
    prov_area = defaultdict(float)
    for d in feats:
        prov_area[d['province']] += d['areaKm2']
    placed = [r for r in rows if r['countable'] and r['status'] == 'supply' and r['located'] and r.get('districtCode')]
    aha, _, _ = bd.first_finding(placed, feats, prov_area)
    stations, smeta = bd.load_stations()
    first = bd.first_finding_d33(placed, feats, stations)
    if first and smeta:
        first['stations'] = {k: smeta.get(k) for k in ('commit', 'sha256', 'release', 'asOf')}
    meta['checks'].update({'aha': aha, 'firstView': first})


def checked():
    """(0.29.0) What was looked at place by place after the registry was read, until the registry says it too."""
    doc, core, report = read(ROOT / 'scripts/checked-venues.json'), read(DATA / 'venues.json'), read(DATA / 'build-report.json')
    meta, n_shards = core['meta'], core['meta']['detail']['shards']
    shards = [read(DATA / 'details' / f'{i:02d}.json') for i in range(n_shards)]
    full, by = {k: v for s in shards for k, v in s['venues'].items()}, {r['id']: r for r in core['rows']}
    was = tally(list(full.values()))
    feats, geoms = outlines()
    provinces = [{'nameTh': f['properties']['th'], 'abbrEn': f['properties']['code']} for f in read(DATA / 'provinces.geojson')['features']]
    where, touched = bd.Locator(feats, geoms, provinces), set()

    def put(i, **values):
        for row in (by[i], full[i]):
            row.update(values)
        touched.add(i)
    for c in doc['closed']:
        put(c['id'], status='closed', operationGroup='closed_source_evidence', closedOn=c['on'])
        full[c['id']]['operation'] = 'closed_by_notice_of_its_owner' if c['basis'] == 'notice' else 'closed_source_evidence'
        full[c['id']].setdefault('ev', {})['operation'] = {'status': f"closed_{c['basis']}", 'url': c['sources'][0], 'checkedOn': doc['on'], **({'also': c['sources'][1]} if len(c['sources']) > 1 else {})}
        if c.get('note'):
            full[c['id']]['closedNote'] = c['note']
    for c in doc['closing']:
        put(c['id'], closes=c['on'], closesBy=c['basis'])
        full[c['id']].setdefault('ev', {})['operation'] = {'status': f"closing_{c['basis']}", 'url': c['sources'][0], 'checkedOn': doc['on'], **({'also': c['sources'][1]} if len(c['sources']) > 1 else {})}
    for m in doc['moved']:
        lat, lon = m['to']
        area = where.locate(lon, lat)
        if not area or not by[m['id']]['located']:
            sys.exit(f"{m['id']} {m['name']}: no district holds the corrected point")
        put(m['id'], lat=lat, lon=lon, provinceCode=area['province'], districtCode=area['code'])
        full[m['id']].update(coordinateRole='osm_store_building_centre', coordinateStatus='osm_named_store_building_not_field_verified')
        full[m['id']].setdefault('ev', {})['coordinate'] = {'url': f"https://www.openstreetmap.org/{ {'w': 'way', 'n': 'node', 'r': 'relation'}[m['osm'][0]] }/{m['osm'][1:]}", 'checkedOn': doc['on']}
    now, counts = tally(list(full.values())), dict(meta['counts'])
    counts.update({k: v for k, v in now.items() if k != 'websiteKnown'})
    meta['counts'] = counts
    finding(meta, list(full.values()), feats)
    meta['coreFields'] = bd.CORE_KEYS + ['storeCount', 'hasBuilding']
    meta['definitions'].update(closedOn='the day (or month) a closed place stopped trading, as its evidence says', closes='the day a place still counted was announced to close; closesBy = owner, or news nobody has confirmed')
    meta['checked'] = {'on': doc['on'], 'closed': len(doc['closed']), 'closing': len(doc['closing']), 'moved': len(doc['moved']), 'step': 'scripts/add-venues.py --checked'}
    bd.write_json(DATA / 'venues.json', core)
    for i in sorted({bd.shard_of(x, n_shards) for x in touched}):
        bd.write_json(DATA / 'details' / f'{i:02d}.json', shards[i])
    report['checked'] = {**meta['checked'], 'ids': sorted(touched)}
    bd.write_json(DATA / 'build-report.json', report)
    print(json.dumps({'places': len(touched), 'supply': [was['supply'], now['supply']], 'closed': [was['closed'], now['closed']], 'first view': meta['checks']['firstView'] and [meta['checks']['firstView'][k] for k in ('province', 'districts', 'count', 'total')]}, ensure_ascii=False))


def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--settle':
        return settle(sys.argv[2])
    if sys.argv[1:] == ['--checked']:
        return checked()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--rows', required=True, type=Path)
    ap.add_argument('--first-row', required=True, type=int, help='the row of the registry tab the file starts at')
    ap.add_argument('--on', required=True, help='the day the batch joins the page')
    ap.add_argument('--accept', default='', help='ids whose district was looked at and is the one the point gives')
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    accept = {x for x in a.accept.split(',') if x}

    core, pend, report = read(DATA / 'venues.json'), read(DATA / 'pending.json'), read(DATA / 'build-report.json')
    meta, n_shards = core['meta'], core['meta']['detail']['shards']
    shards = [read(DATA / 'details' / f'{i:02d}.json') for i in range(n_shards)]
    old = [v for s in shards for v in s['venues'].values()]
    was = tally(old)
    # websites were counted before scripts/publication_filter.py took the ones that carry contact data: that count moves by the new rows alone
    wrong = {k: (meta['counts'][k], v) for k, v in was.items() if meta['counts'][k] != v and k != 'websiteKnown'}
    if wrong or len(old) != len(core['rows']):
        sys.exit(f'the published rows do not give the published counts: {wrong}')

    with open(a.rows, encoding='utf-8-sig', newline='') as f:
        rows_in = list(csv.DictReader(f))
    known = {r['id'] for r in core['rows']} | {r[0] for r in pend['rows']}
    again = [r['venue_id'] for r in rows_in if r['venue_id'] in known]
    if again or len({r['venue_id'] for r in rows_in}) != len(rows_in):
        sys.exit(f'already published, or twice in the file: {again}')

    feats, geoms = outlines()
    provinces = [{'nameTh': f['properties']['th'], 'abbrEn': f['properties']['code']} for f in read(DATA / 'provinces.geojson')['features']]
    where = bd.Locator(feats, geoms, provinces)
    new, waiting, looked, identity = [], [], [], {}
    vocab, coords, roles = Counter(), Counter(), Counter()
    for r in rows_in:
        tier, rule = bd.qualification_rule(r['venue_qualification_status'])
        vocab[(r['venue_qualification_status'] or '', tier, rule)] += 1
        group, basis = bd.display_group(r['venue_type'], r['legacy_venue_type'])
        if rule == 'fallback' or basis in ('evidence-keyword', 'none'):
            sys.exit(f"{r['venue_id']}: {r['venue_qualification_status']} / {r['venue_type']} is not in the tables of scripts/build-data.py")
        if r['parent_venue_id']:
            sys.exit(f"{r['venue_id']} names a parent: a hierarchy joins at a full round")
        if group == 'component':
            identity[r['venue_id']] = bd.retail_identity(r)
        located, lat, lon = bd.is_located(r), bd.coord(r['latitude']), bd.coord(r['longitude'])
        area = where.locate(lon, lat) if located else None
        if located and not area:
            area, said = where.locate_by_name(r['province'], r['district'], lon, lat)
            looked.append({'id': r['venue_id'], **said})
            if not area:
                sys.exit(f"{r['venue_id']}: {said}")
        if located:
            named, _ = where.locate_by_name(r['province'], r['district'], lon, lat)
            i = next(k for k, f in enumerate(feats) if f['code'] == area['code'])
            m = edge_m(geoms[i], lon, lat)
            if named and named['code'] != area['code']:
                j = next(k for k, f in enumerate(feats) if f['code'] == named['code'])
                away = edge_m(geoms[j], lon, lat)
                if away <= EDGE_M and m <= EDGE_M:          # the corner cut of the drawn outline: the registry's name decides
                    looked.append({'id': r['venue_id'], 'point': area['code'], 'named': named['code'], 'metres': round(away)})
                    area = named
                elif r['venue_id'] not in accept:
                    sys.exit(f"{r['venue_id']} {r['name_th']}: the point stands in {area['th']} ({area['code']}), the registry says {r['district']}, {round(away)} m away")
        name_th, name_en = bd.text(r['name_th']), bd.text(r['name_en'])
        name = name_th or name_en or bd.text(r['venue_name'])
        if tier == 'excluded':
            continue
        if tier in bd.CONTEXT_TIERS:
            if located:
                waiting.append([r['venue_id'], name, round(lon, 5), round(lat, 5), area['province'], area['code'], group] + (['reviewed'] if tier == 'unconfirmed' else []))
            continue
        coords[(r['coordinate_status'] or '', r['coordinate_role'] or '', located)] += 1
        countable, kind = bd.count_role_rule(r['count_role'])
        if kind == 'fallback':
            sys.exit(f"{r['venue_id']}: count role {r['count_role']} is not in the tables of scripts/build-data.py")
        roles[(r['count_role'] or '', kind)] += 1
        hold = None if countable else bd.HOLD_KIND.get(r['count_role'] or '', 'component')
        if countable and bd.STATUS_COUNT_HOLD.search(r['venue_qualification_status'] or ''):
            countable, hold = False, 'duplicate'
        new.append(bd.public_row(r, name=name, name_th=name_th, name_en=name_en, group=group, basis=basis, tier=tier, countable=countable, hold=hold, located=located, lat=lat, lon=lon, area=area))

    # D36 and D6, as in a full build: none of these rows has a parent
    regrouped, orphans = [], []
    for r in new:
        if r['id'] in identity and identity[r['id']][0] != 'component':
            regrouped.append({'id': r['id'], 'name': r['name'], 'group': identity[r['id']][0], 'reason': identity[r['id']][1], 'countedBefore': r['countable']})
            r['group'], r['groupBasis'] = identity[r['id']][0], 'retail-identity'
        if not r['countable']:
            hold, counted = r['countHold'], r['countHold'] == 'component' and r['group'] in bd.ORPHAN_COUNTED_GROUPS
            if counted:
                r['countable'], r['countBasis'], r['countHold'] = True, 'component-without-qualified-parent', None
            orphans.append({'id': r['id'], 'name': r['name'], 'countRole': r['countRole'], 'hold': hold, 'parentId': None, 'counted': counted, 'group': r['group']})
    for x in regrouped:
        x['counted'] = next(r['countable'] for r in new if r['id'] == x['id'])
    for r in new:
        if r['countable'] and r['status'] == 'supply' and r['group'] in LOCALE_GROUPS:
            r['later'] = a.on                          # what stands round it waits for the next round

    rows = old + new
    now, counts = tally(rows), dict(meta['counts'])
    counts.update({k: v for k, v in now.items() if k != 'websiteKnown'})
    counts['websiteKnown'] += now['websiteKnown'] - was['websiteKnown']
    counts['registry'] += len(rows_in)
    counts['componentsWithoutParent'] += sum(not o['counted'] for o in orphans)
    counts['componentsCountedAsVenue'] += sum(o['counted'] for o in orphans)
    counts['componentsRegrouped'] = dict(Counter(counts['componentsRegrouped']) + Counter(x['group'] for x in regrouped))
    tiers = Counter(t for (_, t, _), n in vocab.items() for _ in range(n))
    for key, tier in (('pendingRegistry', 'pending'), ('unconfirmedRegistry', 'unconfirmed'), ('excludedRegistry', 'excluded')):
        counts[key] += tiers[tier]
    counts['pendingMapped'] += len(waiting)
    counts['unconfirmedMapped'] += sum(len(p) > 7 for p in waiting)

    meta['counts'] = counts
    finding(meta, rows, feats)
    first = meta['checks']['firstView']
    meta['checks']['componentsWithoutParent'] += orphans
    meta['checks']['componentsRegrouped'] += regrouped
    meta['definitions']['later'] = 'a centre that joined between two data rounds: on the map and counted; what stands round it is counted at the next round (field later = the day it joined)'
    data = a.rows.read_bytes()
    meta['inputs'].setdefault('01_VENUES_added', []).append({'rows': f'{a.first_row}–{a.first_row + len(rows_in) - 1}', 'count': len(rows_in), 'sha256': hashlib.sha256(data).hexdigest(), 'on': a.on, 'step': 'scripts/add-venues.py'})
    if 'hosted_retail_component' not in meta['groupMapping']['evidence']['component']:
        meta['groupMapping']['evidence'] = {g: sorted(ts) for g, ts in bd.TYPE_GROUP.items()}
    meta['asOf'] = max([meta['asOf']] + [r['checkedOn'] for r in new if r['checkedOn']])
    meta['generatedAt'] = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    meta['coreFields'] = bd.CORE_KEYS + ['storeCount', 'hasBuilding']
    if bd.shard_count(len(rows)) != n_shards:
        sys.exit('the details need more shards: a full round')
    print(json.dumps({'rows in the file': len(rows_in), 'on the page': len(new), 'counted': sum(r['countable'] for r in new), 'with a point': sum(r['located'] for r in new), 'context only': len(waiting),
                      'groups': dict(Counter((r['group'] + (' counted' if r['countable'] else ' shown')) for r in new)), 'later': sum('later' in r for r in new),
                      'districts looked at': looked, 'supply': [was['supply'], now['supply']], 'located': [was['locatedSupply'], now['locatedSupply']],
                      'first view': [first['province'], first['districts'], first['count'], first['total']]}, ensure_ascii=False, indent=1))
    if a.dry:
        return

    for r in new:
        c = {k: r.get(k) for k in bd.CORE_KEYS}
        c['storeCount'], c['hasBuilding'] = r['stores']['confirmed'], False
        core['rows'].append(bd.compact(c))
        shards[bd.shard_of(r['id'], n_shards)]['venues'][r['id']] = bd.compact(r)
    core['rows'].sort(key=lambda r: r['id'])
    bd.write_json(DATA / 'venues.json', core)
    touched = {bd.shard_of(r['id'], n_shards) for r in new}
    for i, s in enumerate(shards):
        if i in touched:
            s['venues'] = dict(sorted(s['venues'].items()))
        s['asOf'] = meta['asOf']
        bd.write_json(DATA / 'details' / f'{i:02d}.json', s)
    pend['rows'] = sorted(pend['rows'] + waiting, key=lambda r: r[0])
    pend['meta'].update({'asOf': meta['asOf'], 'count': len(pend['rows']), 'reviewed': counts['unconfirmedMapped'], 'registryPending': counts['pendingRegistry'],
                         'registryUnconfirmed': counts['unconfirmedRegistry'], 'registryExcluded': counts['excludedRegistry']})
    (DATA / 'pending.json').write_text(json.dumps(pend, ensure_ascii=False, separators=(',', ':')))

    def add(table, extra, keys):
        by = {tuple(x[k] for k in keys): x for x in table}
        for key, n in extra.items():
            if key in by:
                by[key]['rows'] += n
            else:
                table.append({**dict(zip(keys, key)), 'rows': n})
    add(report['qualificationVocabulary'], vocab, ('status', 'tier', 'rule'))
    add(report['coordinateVocabulary'], coords, ('status', 'role', 'located'))
    add(report['countRoleVocabulary'], roles, ('role', 'kind'))
    report.update({'asOf': meta['asOf'], 'generatedAt': meta['generatedAt'], 'inputs': meta['inputs'], 'componentsWithoutParent': meta['checks']['componentsWithoutParent'],
                   'componentsRegrouped': meta['checks']['componentsRegrouped']})
    report.setdefault('addedRows', []).append({'on': a.on, 'ids': sorted(r['id'] for r in new), 'context': sorted(p[0] for p in waiting), 'districtsLookedAt': looked})
    bd.write_json(DATA / 'build-report.json', report)


if __name__ == '__main__':
    main()
