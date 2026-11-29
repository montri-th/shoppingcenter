#!/usr/bin/env python3
"""CityMETER · Shopping Center — the point sets «รอบศูนย์นี้» counts, every dataset in one form (release 0.15.0).

    python3 -I scripts/build-points.py --cd <montri-th/commercialdistrict checkout> --demos <folder of demo files> \
        --registry-points <private folder of the registers' points> --osm-points <private folder of parks and worship> \
        --out <private folder outside the repository> [--built-on YYYY-MM-DD]

Owner 2026-11-29 11:13, VERBATIM, his answers to the open items of 0.14.0: “1. add folder downloads ให้แล้ว / 2. ทำกติกา
เดียวกันทุก demo web ทุก dataset ใช้เหมือน commercial district / 3. update เลยใช้ทุก dataset ทั้ง demo web และ google sheet จะใช้
ข้อมูลจาก CityMETER บน production ด้วยก็ยังได้ / 4. OK”.

So every dataset is read the way Commercial District 0.9.1 reads it (montri-th/commercialdistrict, DATA_METHOD.md §2 and
§20 there), from the newest files:
  demos      the 18 demo files at the newest commit of each demo (--demos/commits.json: commit, date, SHA-256 of every
             file), read by that repository's scripts/build-data.py#extract — the family's reader of every demo file
  registers  the 18 research registers by their own count rule, placed by scripts/build-registry-points.py there (own
             point, a host's point, or a centre's point by registry id; never by a name), from the masters' exports
  osm        public parks (40 m squares, one ไร่ each) and places of worship, from the OpenStreetMap extract of D70
             (scripts/build-parks.py and scripts/build-worship.py there)

Writes one JSON per dataset into --out (outside the repository: the registers' rights gate keeps their geometry from being
redistributed; only counts reach the page): {meta, pts: [[lon, lat, kind, measure, key], …]} — kind is the index of
meta.subgroups, measure the record's own figure (rooms, pupils, workers, beds, plots) or null, key the record's id in its
source (a centre's own id for the shopping set, so a centre never counts itself). Writes manifest.json beside them.
Stops when a file differs from the SHA-256 commits.json records, or a reader returns no point.
"""
import argparse, hashlib, importlib.util, json, math, os, sys
from datetime import date

TH_BOX = (97.0, 5.3, 106.0, 20.8)
# this page's ring id → (Commercial District's dataset id, repository)
DEMOS = {
    'shopping': ('shoppingcenter', 'shoppingcenter'), 'hotel': ('hotel', 'hotel'), 'office': ('office', 'office'),
    'industrial_estates': ('industrialestate', 'factory'), 'camera': ('camera', 'camera'), 'factory': ('factory', 'factory'),
    'fitness': ('fitness', 'fitness'), 'grocery': ('grocery', 'grocery'), 'luxury': ('luxurybrands', 'luxurybrands'),
    'pharmacy': ('pharmacy', 'pharmacy'), 'restaurants': ('restaurant', 'restaurant'), 'government_office': ('governmentoffice', 'governmentoffice'),
    'hospital': ('hospital', 'hospital'), 'school': ('school', 'school'), 'transit': ('transit', 'transit'),
    'university': ('university', 'university'), 'tourism': ('tourism', 'tourism'), 'housingestate': ('housingestate', 'housingestate'),
}
# this page's ring id → the file of scripts/build-registry-points.py (Commercial District's id)
REGISTERS = {
    'beauty': 'beauty', 'optical': 'optical', 'gold': 'gold', 'car_service': 'car', 'hobby': 'hobby', 'pet': 'pet', 'nail': 'nail',
    'bank': 'bank', 'salon': 'salon', 'furniture': 'furniture', 'sport': 'sport', 'apparel': 'apparel', 'clinic': 'clinic',
    'services': 'services', 'massage': 'massage', 'cinema': 'cinema', 'arts': 'arts', 'playground': 'playground',
}
OSM = {'park': 'park', 'temple': 'temple'}
# The four registers whose kinds this page has split its own way since 0.9.3 (owner 2026-11-20 17:37: every brand the
# source lists): the kinds of the locale build's points_brands.py on the segment of the record's first row, so the rings
# keep their kinds while the records and their points are Commercial District's reading of the master.
def _has(text, *words):
    t = (text or '').lower()
    return any(w.lower() in t for w in words)


def car_kind(seg):
    if _has(seg, 'ล้างรถ', 'detailing', 'เคลือบ', 'dry ice'): return 'wash'
    if _has(seg, 'ฟิล์ม', 'ppf', 'wrap', 'film', 'กระจก', 'glass'): return 'film'
    if _has(seg, 'ยาง', 'fast-fit', 'tyre', 'ล้อ'): return 'tyres'
    if _has(seg, 'น้ำมันเครื่อง', 'ซ่อม', 'maintenance', 'repair', 'diesel', 'air-conditioning', 'battery', 'แบตเตอรี่', 'บำรุง', 'เช็ก'): return 'service'
    return 'other'


def hobby_kind(seg):
    if _has(seg, 'ไลฟ์สไตล์', 'วาไรตี้', 'lifestyle'): return 'variety'
    if _has(seg, 'หนังสือ', 'มังงะ'): return 'books'
    if _has(seg, 'เครื่องเขียน', 'งานฝีมือ', 'art_crafts'): return 'stationery'
    return 'toys'


def pet_kind(seg):
    code = (seg or '')[:2]
    if code == '01': return 'shops'
    if code in ('03', '06'): return 'vets'
    if code in ('02', '04', '05'): return 'care'
    return 'places'


def nail_kind(seg):
    if _has(seg, 'ในห้าง'): return 'mall'
    if _has(seg, 'ซาลอน', 'salon', 'mixed', 'spa', 'hair', 'กรูมมิ่ง', 'ขนตา', 'lash', 'beauty', 'self-care', 'lifestyle'): return 'salon'
    return 'other'


PAGE_KINDS = {'car_service': ('car', car_kind), 'hobby': ('hobby', hobby_kind), 'pet': ('pet', pet_kind), 'nail': ('nail', nail_kind)}
PAGE_GROUPS = {   # the page's subgroups since 0.9.3, in its order (DATA_METHOD §23)
    'car_service': [('tyres', 'ยางและ fast-fit', 'Tyres and fast-fit'), ('service', 'ซ่อมบำรุงและน้ำมันเครื่อง', 'Maintenance and oil change'),
                    ('film', 'ฟิล์ม กระจก และ PPF', 'Film, glass and PPF'), ('wash', 'ล้างรถและเคลือบสี', 'Car wash and detailing'),
                    ('other', 'เครือข่ายผู้ติดตั้งผลิตภัณฑ์อื่น ๆ', 'Other product installer networks')],
    'hobby': [('variety', 'ของขวัญ ไลฟ์สไตล์ และร้านวาไรตี้', 'Gifts, lifestyle and variety'), ('books', 'หนังสือและมังงะ', 'Books and manga'),
              ('stationery', 'เครื่องเขียน ศิลปะ และงานฝีมือ', 'Stationery, art and crafts'), ('toys', 'ของเล่น ของสะสม และเกม', 'Toys, collectibles and games')],
    'pet': [('shops', 'ร้านอาหาร อุปกรณ์ และร้านยา', 'Food, supplies and pharmacies'), ('vets', 'โรงพยาบาลและคลินิกสัตว์', 'Animal hospitals and clinics'),
            ('care', 'อาบน้ำ ตัดขน ฝากเลี้ยง และฝึก', 'Grooming, boarding and training'), ('places', 'สวนและพื้นที่สำหรับสัตว์เลี้ยง', 'Parks and pet areas')],
    'nail': [('mall', 'ร้านทำเล็บในห้างและเครือร้าน', 'Mall and chain nail salons'), ('salon', 'ซาลอนที่มีบริการทำเล็บ', 'Salons with nail services'),
             ('other', 'ร้านทำเล็บอิสระและอื่น ๆ', 'Independent and other nail salons')],
}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def ok(lon, lat):
    return (isinstance(lon, (int, float)) and isinstance(lat, (int, float)) and math.isfinite(lon) and math.isfinite(lat)
            and TH_BOX[0] <= lon <= TH_BOX[2] and TH_BOX[1] <= lat <= TH_BOX[3])


def fail(msg):
    sys.exit(f'build-points: {msg}')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--cd', required=True)
    ap.add_argument('--demos', required=True)
    ap.add_argument('--registry-points', required=True)
    ap.add_argument('--osm-points', required=True)
    ap.add_argument('--masters', required=True, help='the masters\' exports the register points were built from (<id>.xlsx), for the page\'s own kinds')
    ap.add_argument('--out', required=True)
    ap.add_argument('--built-on', default=date.today().isoformat())
    a = ap.parse_args()
    root = os.path.realpath(os.path.join(os.path.dirname(__file__), '..'))
    out = os.path.realpath(a.out)
    if out == root or out.startswith(root + os.sep):
        fail('--out must be outside the repository (the registers\' points are not redistributed)')
    os.makedirs(out, exist_ok=True)
    spec = importlib.util.spec_from_file_location('cd_build', os.path.join(a.cd, 'scripts', 'build-data.py'))
    cd = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cd)
    cdsets = {d[0]: d for d in cd.DATASETS}
    commits = json.load(open(os.path.join(a.demos, 'commits.json'), encoding='utf-8'))
    manifest = {'builtOn': a.built_on, 'datasets': {}}

    def write(ds, meta, pts):
        meta['located'] = len(pts)
        with open(os.path.join(out, f'{ds}.json'), 'w', encoding='utf-8') as f:
            json.dump({'meta': meta, 'pts': pts}, f, ensure_ascii=False, separators=(',', ':'))
        manifest['datasets'][ds] = {k: meta.get(k) for k in ('kind', 'source', 'eligible', 'located', 'input')}
        print(f"{ds:<20} {meta['kind']:<9} eligible {meta.get('eligible')!s:>7} located {len(pts):>7}", flush=True)

    # ---- demos: the newest file of each, read by the family's reader
    for ds, (cid, repo) in DEMOS.items():
        _, _path, _repo, rel, name_en, name_th, group, unit_th, unit_en = cdsets[cid]
        c = commits.get(repo)
        if not c:
            fail(f'{ds}: {repo} is not in commits.json')
        fp = os.path.join(a.demos, f"{repo}-{c['commit'][:7]}", rel)
        if not os.path.exists(fp):
            fail(f'{ds}: {fp} missing')
        got = sha256_file(fp)
        if got != c['files'].get(rel):
            fail(f'{ds}: {fp} SHA-256 {got[:12]}… differs from commits.json')
        scope, subgroups, measure, dates, pts = cd.extract(cid, fp)
        nk = len(subgroups)
        rows = [[round(p[0], 6), round(p[1], 6), p[2] if isinstance(p[2], int) and 0 <= p[2] < nk else nk - 1,
                 p[3] if isinstance(p[3], (int, float)) else None, str(p[4])] for p in pts if ok(p[0], p[1])]
        if not rows:
            fail(f'{ds}: no point read from {fp}')
        write(ds, {'id': ds, 'cid': cid, 'kind': 'demo', 'source': f'montri-th/{repo}', 'nameTh': name_th, 'nameEn': name_en,
                   'unit': [unit_th, unit_en], 'scope': scope, 'eligible': scope.get('records'), 'subgroups': subgroups,
                   'measure': measure, 'dates': dates,
                   'input': {'repo': f'montri-th/{repo}', 'commit': c['commit'], 'committed': c['committed'], 'file': rel, 'sha256': got}}, rows)

    # ---- registers and OpenStreetMap: the private points of Commercial District's builders, as they wrote them
    spec_r = importlib.util.spec_from_file_location('cd_registry', os.path.join(a.cd, 'scripts', 'build-registry-points.py'))
    reg = importlib.util.module_from_spec(spec_r)
    spec_r.loader.exec_module(reg)
    for kind, table, folder in (('register', REGISTERS, a.registry_points), ('osm', OSM, a.osm_points)):
        for ds, fid in table.items():
            fp = os.path.join(folder, f'{fid}.json')
            if not os.path.exists(fp):
                fail(f'{ds}: {fp} missing')
            R = json.load(open(fp, encoding='utf-8'))
            m = R['meta']
            kind_of = None
            if ds in PAGE_KINDS:   # the page's own kinds, by the record's key (the builder's hash of it)
                cid, fn = PAGE_KINDS[ds]
                spec = reg.DATASETS[cid]
                import openpyxl
                xp = os.path.join(a.masters, f'{cid}.xlsx')
                if sha256_file(xp) != m.get('exportSha256'):
                    fail(f'{ds}: {xp} is not the export the points were built from')
                wb = openpyxl.load_workbook(xp, read_only=True, data_only=True)
                _h, trows = reg.table(wb, spec['tab'])
                by = {}
                for r in trows:
                    if not spec['rule'](r):
                        continue
                    k = next((r[c] for c in spec['key'] if r.get(c)), '') or f'row{len(by)}'
                    by.setdefault(k, r)
                kinds = [g[0] for g in PAGE_GROUPS[ds]]
                kind_of = {hashlib.sha256(f'{cid}:{k}'.encode()).hexdigest()[:16]: kinds.index(fn(r.get('segment', ''))) for k, r in by.items()}
                R['groups'] = [{'id': x, 'th': th, 'en': en} for x, th, en in PAGE_GROUPS[ds]]
            rows = [[round(p[0], 6), round(p[1], 6), (kind_of[p[3]] if kind_of is not None else p[2] if isinstance(p[2], int) else len(R['groups']) - 1),
                     None, str(p[3])] for p in R['points'] if ok(p[0], p[1])]
            if kind_of is not None and any(p[3] not in kind_of for p in R['points']):
                fail(f'{ds}: a point whose key is not a countable record of the master')
            if not rows and m.get('records'):
                fail(f'{ds}: no point in {fp}')
            write(ds, {'id': ds, 'cid': fid, 'kind': kind, 'source': m.get('registry') or m.get('source'), 'nameTh': m.get('th'),
                       'nameEn': m.get('en'), 'unit': m.get('unit'), 'rule': [m.get('ruleTh'), m.get('ruleEn')], 'eligible': m.get('records'),
                       'subgroups': R['groups'], 'measure': None, 'placedBy': m.get('placedBy'), 'unplaced': R.get('unplaced') or {},
                       'policy': m.get('policy'), 'builtOn': m.get('builtOn'),
                       'input': {'file': f'{fid}.json', 'sha256': sha256_file(fp), 'exportSha256': m.get('exportSha256') or m.get('osmSha256'),
                                 'registryTab': m.get('registryTab')}}, rows)
    with open(os.path.join(out, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f"{len(manifest['datasets'])} point sets → {out}")


if __name__ == '__main__':
    main()
