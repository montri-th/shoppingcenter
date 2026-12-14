#!/usr/bin/env python3
"""CityMETER · Shopping Center — the rings of data/locale counted again from the newest point sets (release 0.15.0).

    python3 -I scripts/refresh-locale-rings.py --places <crossing bundle v3>/results/places_all.json \
        --points <private folder of scripts/build-points.py> --provinces <montri-th/commercialdistrict data/provinces.geojson> \
        --exported-on YYYY-MM-DD [--built-on YYYY-MM-DD]

Owner 2026-11-29 11:13, VERBATIM: “3. update เลยใช้ทุก dataset ทั้ง demo web และ google sheet จะใช้ข้อมูลจาก CityMETER บน
production ด้วยก็ยังได้” — the seven registers the base release counted (beauty, optical, gold, car services, hobby,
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
import argparse, bisect, glob, hashlib, json, os, re, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOC = ROOT / 'data' / 'locale'
RADII = (1000, 3000, 5000)
GROUPS = ('mall', 'community', 'outlet')
# 0.15.0: venue-locale-rings-505-20261129-v1 on venue-locale-shopping-20261127-v0.2.5-rc1; 0.16.0: the same six registers' rings
# applied to venue-locale-shopping-20261214-v0.2.6-rc1 (Thyme Bangna placed; the shopping set re-read in the release itself)
REFRESH_ID = 'venue-locale-rings-506-20261214-v2'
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


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--places', required=True)
    ap.add_argument('--points', required=True)
    ap.add_argument('--provinces', required=True)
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
    located = [vid for vid, rec in facts.items() if rec.get('ring')]
    if sorted(located) != sorted(P):
        fail('the bundle and data/locale hold different located centres')
    rows = json.loads((ROOT / 'data' / 'venues.json').read_text(encoding='utf-8'))['rows']
    group = {r['id']: r['group'] for r in rows if r['id'] in facts}
    added = set(meta['reference']['added'])
    ref = sorted(vid for vid in located if vid not in added)
    if len(ref) != meta['reference']['n']:
        fail(f'reference {len(ref)} ≠ meta.reference.n {meta["reference"]["n"]}')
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
        for i in range(3):
            allv = sorted(new[x]['n'][i] for x in ref)
            by_type = {g: sorted(new[x]['n'][i] for x in ref if group[x] == g) for g in GROUPS}
            for vid in located:
                new[vid].setdefault('p', [[], []])
                new[vid]['p'][0].append(ring_pct(allv, new[vid]['n'][i]))
                new[vid]['p'][1].append(ring_pct(by_type[group[vid]], new[vid]['n'][i]))
        same = all({k: facts[vid]['ring'][ds].get(k) for k in ('n', 'sub', 'm', 'near', 'p')} ==
                   {k: new[vid].get(k) for k in ('n', 'sub', 'm', 'near', 'p')} for vid in located)
        src_kind = pm['kind']
        moved = sum(1 for vid in located if facts[vid]['ring'][ds]['n'] != new[vid]['n'])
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
            r = new[vid]
            facts[vid]['ring'][ds] = {k: r[k] for k in ('n', 'p', 'near', 'sub', 'm') if k in r}
        assert all(facts[vid]['ring'][ds]['n'] == P[vid]['ring'][ds]['s']['n'] for vid in located)
        entry = dict(rm)
        entry['eligible'] = pm['eligible']
        entry['located'] = pm['located']
        entry['placed'] = pm['located'] > 0
        entry['subgroups'] = [[g['id'], g['th'], g['en']] for g in pm.get('subgroups') or []] if with_sub else []
        if src_kind == 'demo':
            inp = pm['input']
            entry['sourceRef'] = f"{inp['repo']}@{inp['commit']}:{inp['file']}"
            entry['date'] = (pm.get('dates') or {}).get('checkedOn') or entry['date']
            entry['unlocatedByProvince'] = rm.get('unlocatedByProvince', {})
        else:
            entry['date'] = a.exported_on
            entry['scope'] = list(pm.get('rule') or rm.get('scope') or ['', ''])
            un = {}
            for label, n in (pm.get('unplaced') or {}).items():
                c = province_code(label)
                key = c or '-'
                un[key] = un.get(key, 0) + n
            entry['unlocatedByProvince'] = dict(sorted(un.items()))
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
