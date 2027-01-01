#!/usr/bin/env python3
"""CityMETER · Shopping Center — the rings of data/locale counted again from the newest point sets (0.15.0; 0.29.0: every centre).

    python3 -I scripts/refresh-locale-rings.py --places <crossing bundle>/results/places_all.json \
        --points <private folder of scripts/build-points.py> --provinces <montri-th/commercialdistrict data/provinces.geojson> \
        --neighbourhoods <montri-th/commercialdistrict checkout> --exported-on YYYY-MM-DD [--built-on YYYY-MM-DD]

(0.29.0) The centres that joined the registry between two data rounds (`later` in data/venues.json) are counted with every other one:
they take a record here, ranked against the same reference set, and the figures of the district and the province they stand in from a
centre of the same unit. What the canonical release alone works out (the locale of a centre, its priors and signals) they do not have
yet. The neighbourhoods a centre stands in are read again for every centre from the outlines Commercial District draws today.

At the owner's request of 2026-11-29 — the seven registers the base release counted (beauty, optical, gold, car services, hobby,
pet, nail) and every demo file are read again; this answers the 0.14.0 limit “ทะเบียนเดิม 7 ชุดยังเป็นค่าของรุ่นฐาน”.

data/locale is the serving derivative of the canonical release (venue-locale-shopping-20261214-v0.2.6-rc1 since 0.16.0). This script
replaces only the ring records (n, sub, m, near and the ranks p) of the datasets whose newest point set counts differently,
and their entries in meta.ring (eligible, located, unlocated by province, kinds, date, source, rule); every other table
(areas, units, neighbourhoods, priors, signals, context) is the canonical release's, byte for byte. The counts come from
the crossing bundle v3 (scripts/barrier/pipeline_places_v3.py: the release's own distance, which reproduces every
unchanged point set record by record — the bundle stops otherwise); the ranks with the release's formula (mid-rank among
the 477 reference centres, one decimal, served as a whole number). meta.ringsRefresh says what changed and from what;
serving_bundle_manifest.json and checksums.sha256 list the new bytes. Writing the same inputs again gives the same bytes.
"""
import argparse, bisect, glob, hashlib, json, math, os, re, subprocess, sys
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOC = ROOT / 'data' / 'locale'
RADII = (1000, 3000, 5000)
GROUPS = ('mall', 'community', 'outlet')
# 0.15.0: venue-locale-rings-505-20261129-v1 on venue-locale-shopping-20261127-v0.2.5-rc1; 0.16.0: the same six registers' rings
# applied to venue-locale-shopping-20261214-v0.2.6-rc1 (Thyme Bangna placed; the shopping set re-read in the release itself)
# 0.29.0: every set counted again, the shops from demos of their own, and the 17 centres with a point that joined on 31 December 2026
REFRESH_ID = 'venue-locale-rings-523-20270101-v3'
# ring id → the demo's page and its name there (the sets that came from a master's export until 0.28)
PAGES = {'chain': ('restaurant', 'Restaurants'), 'beauty': ('beautystores', 'Beauty Stores'), 'gold': ('goldshops', 'Gold Shops'), 'car_service': ('carservice', 'Car Service'),
         'hobby': ('hobbystores', 'Hobby Stores'), 'pet': ('pet', 'Pet'), 'nail': ('nail', 'Nail Salon')}
BANGKOK = ('กรุงเทพฯ', 'กทม.', 'กทม', 'กรุงเทพ')


def fail(msg):
    sys.exit(f'refresh-locale-rings: {msg}')


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def ring_pct(sorted_values, x):
    lo = bisect.bisect_left(sorted_values, x)
    hi = bisect.bisect_right(sorted_values, x)
    return int(round(round(100 * (lo + (hi - lo) / 2) / len(sorted_values), 1)))


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))


def by_province(unplaced, province_code):
    un = {}
    for label, n in unplaced.items():
        key = province_code(label) or '-'
        un[key] = un.get(key, 0) + n
    return dict(sorted(un.items()))


def shard_of(vid, n=64):
    """FNV-1a of the UTF-8 bytes, as js/details.js shardOf."""
    h = 0x811C9DC5
    for b in str(vid).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h % n


def join_centres(facts, shards, by_id, P, a):
    """(0.29.0) A record for every centre of the set that data/locale does not hold: its units and their figures from a centre that stands in
    the same district and province (and subdistrict, where one does); no locale, priors or signals. Returns the ids with a point."""
    want = [r for r in by_id.values() if r.get('countable') and r.get('status') == 'supply' and r.get('group') in GROUPS and r['id'] not in facts]
    known = json.loads(Path(a.subdistricts).read_text(encoding='utf-8')) if a.subdistricts else {}
    # the local authority the page already gives the centre (data/admin-units.json, the outlines of Administrative Area)
    members = json.loads((ROOT / 'data' / 'admin-units.json').read_text(encoding='utf-8')) if a.admin else None
    nation = json.loads((Path(a.admin) / 'data' / 'index.json').read_text(encoding='utf-8'))['units'] if a.admin else None
    lao = {c: i for i, (c, k) in enumerate(zip(nation['code'], nation['kind'])) if k == 'M'} if nation else {}
    sig3 = lambda sqm: float(f'{sqm / 1e6:.3g}')
    peers = defaultdict(list)
    for vid, rec in facts.items():
        for level, u in (rec.get('units') or {}).items():
            if level in ('subdistrict', 'municipality', 'district', 'province'):
                peers[level, str(u[1])].append(vid)
    files = {f.name: f for f in shards}
    out = []
    for r in sorted(want, key=lambda x: x['id']):
        vid = r['id']
        rec = {'located': False}
        if r.get('located'):
            if vid not in P:
                fail(f'{vid}: a located centre the bundle did not count')
            units, area = {}, {}
            at = members['units'].get(members['venues'].get(vid), ['', '', '', ''])[0] if members else ''
            for level, code in (('subdistrict', known.get(vid)), ('municipality', at.rsplit('/', 1)[-1] if '/M/' in at else None),
                                ('district', r.get('districtCode')), ('province', r.get('provinceCode'))):
                near = peers.get((level, str(code))) or []
                if not near:
                    if level == 'subdistrict' and code and a.admin:   # its name and area; no figures of it are published here
                        doc = json.loads((Path(a.admin) / 'data' / 'subdistricts' / f"{r['provinceCode']}.json").read_text(encoding='utf-8'))
                        u = next((x for x in doc['units'] if x[0] == code), None)
                        if u:
                            units[level] = [None, code, u[1], u[2], sig3(u[3])]
                    elif level == 'municipality' and code in lao:
                        i = lao[code]
                        units[level] = [None, code, nation['name'][i], nation['nameEn'][i] or None, sig3(nation['areaSqm'][i])]
                    continue
                units[level] = facts[near[0]]['units'][level]
                for p in near:
                    for ds, levels in (facts[p].get('area') or {}).items():
                        if level in levels:
                            area.setdefault(ds, {}).setdefault(level, levels[level])
            rec = {'units': units, 'nb': [], 'ring': {}, 'area': area}
            out.append(vid)
        facts[vid] = rec
        f = files[f'{shard_of(vid):02d}.json']
        shards[f]['venues'][vid] = rec
    return out


def read_neighbourhoods(meta, facts, by_id, located, a):
    """(0.29.0) The neighbourhoods whose outline holds the centre's point, as Commercial District draws them today."""
    import shapely
    from shapely.geometry import shape
    cd = Path(a.neighbourhoods)
    geo = json.loads((cd / 'data' / 'boundaries.geojson').read_text(encoding='utf-8'))['features']
    names = {r['id']: r['name'] for r in json.loads((cd / 'data' / 'neighborhoods.json').read_text(encoding='utf-8'))['rows']}
    ids = [f.get('id') or f['properties'].get('id') for f in geo]
    tree = shapely.STRtree([shape(f['geometry']) for f in geo])
    for vid in located:
        pt = shapely.Point(by_id[vid]['lon'], by_id[vid]['lat'])
        facts[vid]['nb'] = [ids[k] for k in sorted(tree.query(pt, predicate='intersects'))]
    used = sorted({i for vid in located for i in facts[vid]['nb']}, key=ids.index)
    missing = [i for i in used if i not in names]
    if missing:
        fail(f'outlines without a name: {missing[:3]}')
    head = subprocess.run(['git', '-C', str(cd), 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    meta['neighbourhoods'] = {i: names[i] for i in used}
    meta['neighbourhoodSource'] = f'montri-th/commercialdistrict@{head[:7]} data/neighborhoods.json (draft names pending local validation)'


# (0.29.0) a set drawn on one sheet of a map, [west, south, east, north], not in whole provinces (Commercial District SHEETS)
SHEETS = {'restaurants': (100.333, 13.482, 100.932, 13.959)}
# (0.29.0) a set the release did not ring: restaurant chains stand in all 77 provinces
NEW_SETS = {'chain': {'th': 'ร้านอาหารเครือ', 'en': 'Chain restaurants', 'short': ['ร้านอาหารเครือ', 'Chain restaurants'], 'unit': ['สาขา', 'branches'], 'group': 'retail', 'after': 'restaurants'}}


def on_sheet(box, lon, lat, metres):
    """Whether the whole circle of `metres` round a point lies on the sheet."""
    dy = metres / 110574.0
    dx = metres / (111320.0 * math.cos(math.radians(lat)))
    return box[0] <= lon - dx and lon + dx <= box[2] and box[1] <= lat - dy and lat + dy <= box[3]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--places', required=True)
    ap.add_argument('--points', required=True)
    ap.add_argument('--provinces', required=True)
    ap.add_argument('--neighbourhoods', required=True, help='montri-th/commercialdistrict checkout: data/boundaries.geojson and data/neighborhoods.json')
    ap.add_argument('--subdistricts', help='JSON: centre id → code of the subdistrict it stands in, for the centres new to data/locale')
    ap.add_argument('--admin', help='montri-th/administrativearea checkout: the name and the area of a subdistrict no other centre stands in')
    ap.add_argument('--exported-on', required=True, help='the day the registers were exported (their date on the page)')
    ap.add_argument('--built-on', default=date.today().isoformat())
    a = ap.parse_args()
    meta_path = LOC / 'meta.json'
    meta = json.loads(meta_path.read_text(encoding='utf-8'))
    places = json.loads(Path(a.places).read_text(encoding='utf-8'))
    P = places['venues']
    shard_files = sorted((LOC / 'facts').glob('*.json'))
    shards = {f: json.loads(f.read_text(encoding='utf-8')) for f in shard_files}
    facts = {vid: rec for d in shards.values() for vid, rec in d['venues'].items()}
    rows = json.loads((ROOT / 'data' / 'venues.json').read_text(encoding='utf-8'))['rows']
    by_id = {r['id']: r for r in rows}
    joined = join_centres(facts, shards, by_id, P, a)
    located = [vid for vid, rec in facts.items() if 'ring' in rec]
    if sorted(located) != sorted(P):
        fail('the bundle and data/locale hold different located centres')
    group = {r['id']: r['group'] for r in rows if r['id'] in facts}
    if joined:
        on = meta['reference'].setdefault('addedOn', {})
        on[a.built_on] = sorted(set(on.get(a.built_on, [])) | set(joined))
        meta['reference']['added'] = sorted(set(meta['reference']['added']) | set(joined))
        meta['venues'], meta['located'] = len(facts), len(located)
    read_neighbourhoods(meta, facts, by_id, located, a)
    added = set(meta['reference']['added'])
    ref = sorted(vid for vid in located if vid not in added)
    if len(ref) != meta['reference']['n']:
        fail(f'reference {len(ref)} ≠ meta.reference.n {meta["reference"]["n"]}')
    for ds, x in NEW_SETS.items():           # a set the release did not ring: its words here, its counts below
        if ds not in meta['ring']:
            meta['ring'][ds] = {k: x[k] for k in ('th', 'en', 'short', 'unit')} | {'source': ['', ''], 'sourceRef': '', 'sourceKind': 'demo', 'link': '', 'date': '',
                                'scope': ['', ''], 'brands': None, 'eligible': 0, 'located': 0, 'unlocatedByProvince': {}, 'subgroups': [], 'measure': None, 'placed': True}
            group_sets = next(g for g in meta['ringGroups'] if g['id'] == x['group'])['datasets']
            group_sets.insert(group_sets.index(x['after']) + 1, ds)
    datasets = [ds for g in meta['ringGroups'] for ds in g['datasets']]
    prov = json.loads(Path(a.provinces).read_text(encoding='utf-8'))['features']
    code_of = {}
    for f in prov:
        p = f['properties']
        code_of[p['name']] = p['id']
        code_of[p['nameEn'].lower()] = p['id']
        code_of[p['id']] = p['id']
    for b in BANGKOK:
        code_of[b] = 'BKK'

    def province_code(label):
        n = re.sub(r'^(จังหวัด|จ\.)\s*', '', (label or '').strip())
        return code_of.get(n) or code_of.get(n.lower())

    changed, summary = [], {}
    for ds in datasets:
        pf = Path(a.points) / f'{ds}.json'
        if not pf.exists():
            fail(f'{ds}: no point set {pf}')
        pm = json.loads(pf.read_text(encoding='utf-8'))['meta']
        rm = meta['ring'][ds]
        nsub = len(pm.get('subgroups') or [])
        with_sub, with_m = nsub > 1, rm.get('measure') is not None or bool(pm.get('measure'))
        new = {}
        for vid in located:
            s = P[vid]['ring'][ds]['s']
            rec = {'n': s['n']}
            if with_sub:
                rec['sub'] = s['sub']
            if with_m:
                rec['m'] = s['m']
            if s.get('near') is not None:
                rec['near'] = s['near']
            new[vid] = rec
        # (0.29.0) a set drawn on one sheet of a map: no figure for a centre the sheet does not reach, `cut` for a radius its edge cuts
        sheet = SHEETS.get(ds)
        if sheet:
            for vid in list(new):
                v, inside = by_id[vid], [on_sheet(sheet, by_id[vid]['lon'], by_id[vid]['lat'], r) for r in (0, 1000, 3000, 5000)]
                if not inside[0]:
                    del new[vid]
                elif not all(inside):
                    new[vid]['cut'] = [not x for x in inside[1:]]
        here, peers = [vid for vid in located if vid in new], [x for x in ref if x in new]
        for i in range(3):
            allv = sorted(new[x]['n'][i] for x in peers)
            by_type = {g: sorted(new[x]['n'][i] for x in peers if group[x] == g) for g in GROUPS}
            for vid in here:
                new[vid].setdefault('p', [[], []])
                new[vid]['p'][0].append(ring_pct(allv, new[vid]['n'][i]))
                new[vid]['p'][1].append(ring_pct(by_type[group[vid]], new[vid]['n'][i]))
        same = all({k: (facts[vid]['ring'].get(ds) or {}).get(k) for k in ('n', 'sub', 'm', 'near', 'p', 'cut')} ==
                   {k: (new.get(vid) or {}).get(k) for k in ('n', 'sub', 'm', 'near', 'p', 'cut')} for vid in located)
        src_kind = pm['kind']
        moved = sum(1 for vid in located if (facts[vid]['ring'].get(ds) or {}).get('n') != (new.get(vid) or {}).get('n'))
        if same and src_kind == 'demo':
            inp = pm['input']
            ref_new = f"{inp['repo']}@{inp['commit']}:{inp['file']}"
            if rm.get('sourceRef') != ref_new:   # the newest file counts the same: it is the source now
                meta['ring'][ds] = {**rm, 'sourceRef': ref_new, 'date': (pm.get('dates') or {}).get('checkedOn') or rm.get('date')}
            summary[ds] = {'changed': False, 'source': inp, 'sourceRef': [rm.get('sourceRef'), ref_new]}
            continue
        if same and src_kind == 'register' and rm.get('located') == pm['located'] and rm.get('eligible') == pm['eligible']:
            summary[ds] = {'changed': False, 'source': pm['input']}
            continue
        # the order of keys as the release writes them: n, p, near, sub, m
        for vid in located:
            r = new.get(vid)
            if r is None:
                facts[vid]['ring'].pop(ds, None)
            else:
                facts[vid]['ring'][ds] = {k: r[k] for k in ('n', 'p', 'near', 'sub', 'm', 'cut') if k in r}
        assert all(facts[vid]['ring'][ds]['n'] == P[vid]['ring'][ds]['s']['n'] for vid in here)
        entry = dict(rm)
        if sheet:
            entry['sheet'] = {'box': list(sheet), 'centres': len(here), 'reference': {'all': len(peers), **{g: sum(1 for x in peers if group[x] == g) for g in GROUPS}},
                              'th': 'แผนที่ร้านอาหารเป็นแผ่นเดียวรอบกรุงเทพฯ ศูนย์ที่แผนที่ไปไม่ถึงไม่มีตัวเลขนี้ และไม่ใช่ศูนย์ร้าน',
                              'en': 'the map of restaurants is one sheet round Bangkok: a center it does not reach has no figure here, which is not zero'}
        entry['eligible'] = pm['eligible']
        entry['located'] = pm['located']
        entry['placed'] = pm['located'] > 0
        entry['subgroups'] = [[g['id'], g['th'], g['en']] for g in pm.get('subgroups') or []] if with_sub else []
        if src_kind == 'demo':
            inp = pm['input']
            entry['sourceRef'] = f"{inp['repo']}@{inp['commit']}:{inp['file']}"
            dates = pm.get('dates') or {}
            entry['date'] = dates.get('checkedOn') or dates.get('readOn') or dates.get('asOf') or entry['date']
            entry['scope'] = list(pm.get('rule') or rm.get('scope') or ['', ''])
            if ds in PAGES:
                path, name = PAGES[ds]
                entry.update(source=[f'CityMETER {name}', f'CityMETER {name}'], sourceKind='demo', link=f'https://citymeter.pages.dev/{path}/', brands=None)
            left = pm['eligible'] - pm['located']
            entry['unlocatedByProvince'] = by_province(pm['unplaced'], province_code) if pm.get('unplaced') else {'-': left} if left else {}
        else:
            entry['date'] = a.exported_on
            entry['scope'] = list(pm.get('rule') or rm.get('scope') or ['', ''])
            entry['unlocatedByProvince'] = by_province(pm.get('unplaced') or {}, province_code)
        meta['ring'][ds] = entry
        changed.append(ds)
        summary[ds] = {'changed': True, 'source': pm['input'], 'eligible': [rm.get('eligible'), pm['eligible']],
                       'located': [rm.get('located'), pm['located']],
                       'centresWhoseCountMoved': moved}
    if not changed:
        print('no ring changed')
    # ---- write the shards that changed, the meta, the manifest and the checksums
    base_bundle = meta['bundleId'].split('+')[0]
    new_bundle = f'{base_bundle}+{REFRESH_ID}'
    written = []
    for f, d in shards.items():
        d['bundle'] = new_bundle
        body = (dumps(d) + '\n').encode('utf-8')
        if body != f.read_bytes():
            f.write_bytes(body)
            written.append(f.name)
    meta['bundleId'] = new_bundle
    meta['ringsRefresh'] = {'id': REFRESH_ID, 'builtOn': a.built_on, 'datasets': changed, 'why':
                            {'th': 'นับวงรอบศูนย์ใหม่จากไฟล์ล่าสุดของทุกชุด (เดโมทุกชุด และทะเบียนวิจัยจากไฟล์ส่งออกล่าสุด ตามกติกานับของชีตแต่ละชุด)',
                             'en': 'the rings counted again from the newest file of every dataset (each demo, and the research registers from their newest export by each sheet’s own count rule)'},
                            'places': {'file': 'results/places_all.json', 'sha256': sha256_bytes(Path(a.places).read_bytes()), 'meta': places['meta']},
                            'points': json.loads((Path(a.points) / 'manifest.json').read_text(encoding='utf-8')),
                            'summary': summary, 'carried': 'every other table of the canonical release, byte for byte'}
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    man_path = LOC / 'serving_bundle_manifest.json'
    man = json.loads(man_path.read_text(encoding='utf-8'))
    for e in man['files']:
        p = LOC / e['path']
        if p.exists():
            b = p.read_bytes()
            e['sha256'], e['size_bytes'] = sha256_bytes(b), len(b)
    man['bundle_id'] = meta['bundleId']
    man.setdefault('notes', '')
    note = f' · {REFRESH_ID}: rings of {", ".join(changed)} counted again from the newest point sets (meta.ringsRefresh); every other file as the canonical release.'
    if REFRESH_ID not in man['notes']:
        man['notes'] = (man['notes'] or '') + note
    man_path.write_text(json.dumps(man, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    lines = []
    for p in sorted(LOC.rglob('*')):
        if p.is_file() and p.name not in ('checksums.sha256',):
            lines.append(f'{sha256_bytes(p.read_bytes())}  {p.relative_to(LOC).as_posix()}')
    old = (LOC / 'checksums.sha256').read_text(encoding='utf-8').splitlines()
    listed = {ln.split(None, 1)[1].strip() for ln in old if ln.strip()}
    lines = sorted((ln for ln in lines if ln.split('  ', 1)[1] in listed), key=lambda ln: ln.split('  ', 1)[0])
    (LOC / 'checksums.sha256').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'changed {changed} · shards written {len(written)}')
    for ds in changed:
        print(f'  {ds}: {summary[ds]}')


if __name__ == '__main__':
    main()
