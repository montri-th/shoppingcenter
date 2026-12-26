#!/usr/bin/env python3
"""The figures of data/place-history that depend on the point of a health facility, added up again from corrected points:
staff, outpatient visits and inpatient cases.

  python3 -I scripts/refresh-health-places.py --staff <staff per facility.csv> --hospital <clone of montri-th/hospital>
      --venues <data/venues.json the rings were built on> --read-on YYYY-MM-DD [--check]

The full build (scripts/build-place-history.py) needs every
input of every series; a correction of the Hospital demo's points touches three of them. This step reads the clone twice:
at the commit meta.json names, where every stored figure of the three must come out again exactly, and at its
present state, whose figures it writes. The other series keep their bytes. meta.json then names the commit, the size and
the SHA-256 of the files read. The adding up and the distances are those of the full build, imported from it.
"""
import argparse
import collections
import csv
import gzip
import importlib.util
import io
import json
import math
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('place_history', os.path.join(HERE, 'build-place-history.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
FILES = {'hospitals': 'data/hospitals.json', 'opd': 'data/trend/opd-visits-facilities.json', 'ipd': 'data/trend/ipd-cases-facilities.json'}
KEYS = ('opd-visits', 'ipd-cases', 'health')


def members_of(staff, files):
    """The health points of the full build, from the bytes of the three files."""
    hc = json.loads(files['hospitals'])['cols']
    pos = {hc['key'][i][4:]: (hc['lat'][i], hc['lon'][i]) for i in range(len(hc['key'])) if hc['src'][i] == 0 and hc['lat'][i] is not None and hc['lon'][i] is not None}
    out = []
    placed = {}
    rows = list(csv.DictReader(io.StringIO(staff.decode('utf-8'))))
    for r in rows:
        if r['main_code'] in pos:
            snap = (r['personnel_snap_date'] or '')[:7] or None
            out.append((*pos[r['main_code']], 'facility', {'d': B.num(r['doctors_full_time']), 'r': B.num(r['registered_nurses']), 'snap': snap}))
    placed['facilities'] = {'rows': len(rows), 'placed': len(out)}
    fac = collections.defaultdict(dict)
    for key, tag in (('opd', 'o'), ('ipd', 'i')):
        for area, cells in json.loads(files[key])['areas'].items():
            if '/H/' in area:
                vals = {p: (v if s in ('measured', 'measured_zero') and v is not None else None) for p, v, s in cells}
                fac[area.rsplit('/H/', 1)[1]][tag] = [vals.get(y) for y in B.PATIENT_YEARS]
    more = [(*pos[code], 'patients', {'o': d.get('o'), 'i': d.get('i')}) for code, d in sorted(fac.items()) if code in pos]
    placed['patients'] = {'rows': len(fac), 'placed': len(more)}
    return out + more, placed


def part(members):
    e = {}
    for view, tag in (('opd-visits', 'o'), ('ipd-cases', 'i')):
        x = B.patients(members, tag)
        if x:
            e[view] = x
    h = B.health(members)
    if h:
        e['health'] = h
    return e


def ring_scopes(pts, venues):
    grid = collections.defaultdict(list)
    for p in pts:
        grid[(math.floor(p[0] / 0.1), math.floor(p[1] / 0.1))].append(p)
    out = {}
    for r in venues:
        cy, cx = math.floor(r['lat'] / 0.1), math.floor(r['lon'] / 0.1)
        near = [(B.km(r['lat'], r['lon'], p[0], p[1]), p) for dy in (-1, 0, 1) for dx in (-1, 0, 1) for p in grid.get((cy + dy, cx + dx), ())]
        out[r['id']] = {str(m): part([p for d, p in near if d <= m / 1000]) for m in B.RADII}
    return out


def put(entry, new):
    """The entry with its three health series replaced, every key in the order of the full build."""
    merged = {**{k: v for k, v in entry.items() if k not in KEYS}, **new}
    order = ('rail-riders', 'students-obec', 'students-all', 'uni-students', 'hotel-rooms', 'opd-visits', 'ipd-cases', 'centres-opened', 'allocations', 'health', 'bkk')
    left = [k for k in merged if k not in order]
    if left:
        sys.exit(f'a series this step does not know: {left}')
    return {k: merged[k] for k in order if k in merged}


def git(repo, *a):
    return subprocess.run(['git', '-C', repo, *a], capture_output=True, check=True).stdout


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--staff', required=True)
    ap.add_argument('--hospital', required=True)
    ap.add_argument('--venues', required=True)
    ap.add_argument('--read-on', required=True)
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    root = B.ROOT
    staff = open(a.staff, 'rb').read()
    meta_path = 'data/place-history/meta.json'
    meta = json.loads(open(os.path.join(root, meta_path), encoding='utf-8').read())
    src = {s['key']: s for s in meta['sources']}
    if B.sha(staff) != src['staff']['sha256']:
        sys.exit('STOP: not the staff file the figures were added up from')
    new = {k: open(os.path.join(a.hospital, f), 'rb').read() for k, f in FILES.items()}
    if all(B.sha(new[k]) == src[k]['sha256'] for k in FILES):
        print('nothing to do: the figures already read these files')
        return
    old = {}
    for k, f in FILES.items():
        old[k] = git(a.hospital, 'show', f"{src[k]['from'].split('@')[1].split()[0]}:{f}")
        if B.sha(old[k]) != src[k]['sha256']:
            sys.exit(f'STOP: {f} at the commit of meta.json is not the file it names')
    before, _ = members_of(staff, old)
    after, placed = members_of(staff, new)
    changed = 0
    out = {}
    rows = json.loads(open(a.venues, 'rb').read())
    if B.sha(open(a.venues, 'rb').read()) != src['venues']['sha256']:
        sys.exit('STOP: --venues is not the register the rings were built on')
    venues = [r for r in rows['rows'] if r.get('countable') and r.get('group') in B.CENTRE_GROUPS and r.get('status') == 'supply' and r.get('lat') is not None and r.get('lon') is not None and r.get('located')]
    was, now = ring_scopes(before, venues), ring_scopes(after, venues)
    for s in range(B.SHARDS):
        p = os.path.join(root, 'data/place-history', f'{s:02d}.json')
        doc = json.loads(open(p, encoding='utf-8').read())
        hit = False
        for vid, v in doc['venues'].items():
            for m, e in v['rings'].items():
                if {k: e[k] for k in KEYS if k in e} != was[vid][m]:
                    sys.exit(f'STOP: {vid} {m} m: the stored figures do not come out again from their own files')
                if was[vid][m] != now[vid][m]:
                    changed += 1
                    hit = True
                    v['rings'][m] = put(e, now[vid][m])
        if hit:
            out[p] = B.text(doc)
    head = git(a.hospital, 'rev-parse', '--short=7', 'HEAD').decode().strip()
    for k, f in FILES.items():
        n = B.rows_of(k, new[k])
        src[k].update({'from': f'montri-th/hospital@{head} {f}', 'rows': n, 'bytes': len(new[k]), 'sha256': B.sha(new[k]), 'readOn': a.read_on})
    meta['placed'].update(placed)
    meta['builtOn'] = max(s['readOn'] for s in meta['sources'])
    out[os.path.join(root, meta_path)] = B.text(meta)
    print(json.dumps({'rings proved': 3 * len(was), 'changed': changed, 'placed': placed}, ensure_ascii=False))
    if a.check:
        return
    for p, body in out.items():
        with open(p, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(body)


if __name__ == '__main__':
    main()
