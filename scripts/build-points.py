#!/usr/bin/env python3
"""CityMETER · Shopping Center — the point sets «รอบศูนย์นี้» counts, every dataset in one form (0.15.0; 0.29.0: from the demos).

    python3 -I scripts/build-points.py --cd <montri-th/commercialdistrict checkout> --repos <folder with a checkout of every demo> \
        --commits <commits.json: repository → commit, committed> --registry-points <private folder> \
        --out <private folder outside the repository> [--built-on YYYY-MM-DD]

Every dataset is read the way Commercial District 0.25.0 reads it (montri-th/commercialdistrict, DATA_METHOD.md §3 and §34), so the
two pages count the same places:
  demos      the file of each demo at the commit --commits names, read by that repository's scripts/build-data.py#extract — the
             family's reader of every demo file. Since 0.29.0 the shops, the places to learn and the branches of restaurant
             chains come from demos of their own; the kinds of a shop are the kinds its demo sorts it into
  private    optical shops (their demo publishes its points packed, for its own map only) and the register of services, which has
             no demo; public parks (40 m squares, one ไร่ each) and places of worship from the OpenStreetMap extract of D70

Writes one JSON per dataset into --out (outside the repository: only counts reach the page): {meta, pts: [[lon, lat, kind,
measure, key], …]} — kind is the index of meta.subgroups, measure the record's own figure (rooms, pupils, workers, beds,
plots) or null, key the record's id in its source (a centre's own id for the shopping set, so a centre never counts
itself). Writes manifest.json beside them. Stops when a reader returns no point.
"""
import argparse, hashlib, importlib.util, json, math, os, sys
from datetime import date

TH_BOX = (97.0, 5.3, 106.0, 20.8)
# this page's ring id → Commercial District's dataset id
DEMOS = {
    'shopping': 'shoppingcenter', 'hotel': 'hotel', 'office': 'office', 'industrial_estates': 'industrialestate', 'camera': 'camera',
    'factory': 'factory', 'fitness': 'fitness', 'grocery': 'grocery', 'luxury': 'luxurybrands', 'pharmacy': 'pharmacy', 'restaurants': 'restaurant',
    'government_office': 'governmentoffice', 'hospital': 'hospital', 'school': 'school', 'transit': 'transit', 'university': 'university',
    'tourism': 'tourism', 'housingestate': 'housingestate',
    # (0.29.0) demos of their own since December 2026; registers read from a master's export before
    'beauty': 'beauty', 'gold': 'gold', 'car_service': 'car', 'hobby': 'hobby', 'pet': 'pet', 'nail': 'nail', 'bank': 'bank', 'salon': 'salon',
    'furniture': 'furniture', 'sport': 'sport', 'apparel': 'apparel', 'clinic': 'clinic', 'massage': 'massage', 'cinema': 'cinema', 'arts': 'arts',
    'playground': 'playground', 'chain': 'chain',
}
PRIVATE = {'optical': ('register', 'optical'), 'services': ('register', 'services'), 'park': ('osm', 'park'), 'temple': ('osm', 'temple')}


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
    ap.add_argument('--repos', required=True)
    ap.add_argument('--commits', required=True)
    ap.add_argument('--registry-points', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--built-on', default=date.today().isoformat())
    a = ap.parse_args()
    root = os.path.realpath(os.path.join(os.path.dirname(__file__), '..'))
    out = os.path.realpath(a.out)
    if out == root or out.startswith(root + os.sep):
        fail('--out must be outside the repository (the private points are not redistributed)')
    os.makedirs(out, exist_ok=True)
    spec = importlib.util.spec_from_file_location('cd_build', os.path.join(a.cd, 'scripts', 'build-data.py'))
    cd = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cd)
    cdsets = {d[0]: d for d in cd.DATASETS}
    commits = json.load(open(a.commits, encoding='utf-8'))
    manifest = {'builtOn': a.built_on, 'datasets': {}}

    def write(ds, meta, pts):
        meta['located'] = len(pts)
        with open(os.path.join(out, f'{ds}.json'), 'w', encoding='utf-8') as f:
            json.dump({'meta': meta, 'pts': pts}, f, ensure_ascii=False, separators=(',', ':'))
        manifest['datasets'][ds] = {k: meta.get(k) for k in ('kind', 'source', 'eligible', 'located', 'input')}
        print(f"{ds:<20} {meta['kind']:<9} eligible {meta.get('eligible')!s:>7} located {len(pts):>7}", flush=True)

    # ---- demos: the file of each at the commit of the round, read by the family's reader
    for ds, cid in DEMOS.items():
        _, _path, repo, rel, name_en, name_th, _group, unit_th, unit_en = cdsets[cid]
        c = commits.get(repo)
        if not c:
            fail(f'{ds}: {repo} is not in {a.commits}')
        fp = os.path.join(a.repos, repo, rel)
        if not os.path.exists(fp):
            fail(f'{ds}: {fp} missing')
        scope, subgroups, measure, dates, pts = cd.extract(cid, fp)
        nk = len(subgroups)
        rows = [[round(p[0], 6), round(p[1], 6), p[2] if isinstance(p[2], int) and 0 <= p[2] < nk else nk - 1,
                 p[3] if isinstance(p[3], (int, float)) else None, str(p[4])] for p in pts if ok(p[0], p[1])]
        if not rows:
            fail(f'{ds}: no point read from {fp}')
        unplaced, placed_by = scope.pop('unplaced', None), scope.pop('placedBy', None)
        write(ds, {'id': ds, 'cid': cid, 'kind': 'demo', 'source': f'montri-th/{repo}', 'nameTh': name_th, 'nameEn': name_en,
                   'unit': [unit_th, unit_en], 'scope': scope, 'rule': [scope.get('th'), scope.get('en')], 'eligible': scope.get('records'),
                   'subgroups': subgroups, 'measure': measure, 'dates': dates,
                   **({'unplaced': dict(unplaced), 'placedBy': placed_by} if unplaced is not None else {}),
                   'input': {'repo': f'montri-th/{repo}', 'commit': c['commit'], 'committed': c['committed'], 'file': rel, 'sha256': sha256_file(fp)}}, rows)

    # ---- private points: the sets without a record to open elsewhere, as Commercial District's builders wrote them
    for ds, (kind, fid) in PRIVATE.items():
        fp = os.path.join(a.registry_points, f'{fid}.json')
        if not os.path.exists(fp):
            fail(f'{ds}: {fp} missing')
        R = json.load(open(fp, encoding='utf-8'))
        m = R['meta']
        rows = [[round(p[0], 6), round(p[1], 6), p[2] if isinstance(p[2], int) else len(R['groups']) - 1, None, str(p[3])] for p in R['points'] if ok(p[0], p[1])]
        if not rows:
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
