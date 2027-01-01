#!/usr/bin/env python3
"""Registered residents (modelled) round the centers that joined or moved after the last national read (release 0.29.0).

  python3 -I scripts/add-residents.py --table <private folder> --register <montri-th/population data/subdistricts> \\
      --bundle <crossing bundle> --osm <its OpenStreetMap cache> --month YYYY-MM --on YYYY-MM-DD \\
      [--outlines <montri-th/administrativearea data/subdistricts>] [--moved id,id] [--via <residents_via.json to write>] [--sample N]

The records of data/residents come from production's vector tiles (scripts/build-residents.py). A center placed between two reads is
counted here by the same model on the national table of CityMETER Building V4 — every building once, the table CityMETER · Resident is
built from: residents of a building = the register of its subdistrict in the month × its floor area ÷ the floor area of the subdistrict
that production keeps. Distances, the 250 m cells and the ranks are those of scripts/build-residents.py; the reference set of the ranks
does not change. Across a river the distance goes through the crossings (scripts/barrier/regions.py of the bundle): what the rule takes out
is written to --via in the form scripts/build-crossing.py reads.

--sample N recounts N centers that already have a record, straight line, and prints how far the two reads are apart.
Ages take the register's latest pyramid (five-year bands). The thin lines of the subdistricts are drawn as in scripts/build-residents.py, from the
outlines CityMETER · Administrative Area publishes (--outlines <its data/subdistricts>).
"""
import argparse, hashlib, importlib.util, json, math, sys
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'residents'
RADII = (1000, 3000, 5000)
RINGS = ((0, 1000), (1000, 3000), (3000, 5000))
GROUPS = ('mall', 'community', 'outlet')
HALF, CELL = 20, 250


def fail(msg):
    sys.exit(f'add-residents: {msg}')


def shard_of(vid, n=128):
    h = 0x811C9DC5
    for b in str(vid).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h % n


def mid_pct(x, values):
    return round(100 * (sum(1 for v in values if v < x) + 0.5 * sum(1 for v in values if v == x)) / len(values), 4)


class Table:
    """Every building that carries people: where its centre is, its residents and its subdistrict."""

    def __init__(self, folder, register, month):
        tb = json.loads((folder / 'tables.json').read_text(encoding='utf-8'))
        digest = hashlib.sha256((folder / 'tables.json').read_bytes())
        order = defaultdict(list)
        for s in tb['subdistricts']:
            order[s['prov']].append(s)
        lon, lat, people, sd, self.code, self.age, self.without = [], [], [], [], [], [], []
        for prov in sorted(order):
            raw = (register / f'{prov}.json').read_bytes()
            z_path = folder / 'b' / f'{prov}.npz'
            if not z_path.exists():          # a province no center of this run is near
                self.without.append(prov)
                continue
            digest.update(raw); digest.update(z_path.read_bytes())
            doc = json.loads(raw)
            end = doc['segments'][-1]['to']
            back = (int(end[:4]) - int(month[:4])) * 12 + int(end[5:7]) - int(month[5:7])
            z = np.load(z_path)
            gfa = z['area'].astype('f8') * np.maximum(z['floor'], 0)
            per, base = [], len(self.code)
            for s in order[prov]:
                v = doc['areas'].get(f"{prov}/S/{s['code']}")
                pop = v['tot'][-1 - back] if v else None
                per.append(pop / s['gfa'] if pop is not None and s['gfa'] else np.nan)
                self.code.append(s['code'])
                self.age.append(self.ages(v))
            share = np.array(per)[z['sd']]
            keep = (gfa > 0) & ~np.isnan(share)
            lon.append(z['lon'][keep]); lat.append(z['lat'][keep]); people.append((gfa * np.nan_to_num(share))[keep]); sd.append(z['sd'][keep].astype('i8') + base)
        self.lon, self.lat, self.people, self.sd = map(np.concatenate, (lon, lat, people, sd))
        self.age = np.array(self.age, dtype=float)
        self.digest = digest.hexdigest()

    @staticmethod
    def ages(v):
        """Shares of 0–14, 15–59 and 60 and over in the latest pyramid of the register (five-year bands, men then women)."""
        if not v or not v.get('pyr'):
            return [np.nan] * 3
        p = v['pyr'][-1]
        n = len(p) // 2
        both = [a + b for a, b in zip(p[:n], p[n:])]
        total = sum(both)
        return [sum(both[:3]) / total, sum(both[3:12]) / total, sum(both[12:]) / total] if total else [np.nan] * 3


def outlines(folder):
    """(west, south, east, north, GeoJSON geometry) of every published subdistrict; the file holds steps in 1e-5 degree."""
    from shapely.geometry import mapping, shape
    out = []
    for f in sorted(folder.glob('[A-Z]*.json')):
        for u in json.loads(f.read_text(encoding='utf-8'))['units']:
            polys = []
            for p in u[6]:
                rings = []
                for r in p:
                    xy = np.cumsum(np.array(r, dtype='i8').reshape(-1, 2), axis=0) / 1e5
                    rings.append(xy.tolist() if xy[0].tolist() == xy[-1].tolist() else [*xy.tolist(), xy[0].tolist()])
                polys.append(rings)
            xy = np.array([q for p in polys for q in p[0]])
            whole = shape({'type': 'MultiPolygon', 'coordinates': polys}).buffer(0)     # a ring that touches itself after rounding
            out.append((*xy.min(axis=0), *xy.max(axis=0), mapping(whole)))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    for k in ('table', 'register', 'bundle', 'osm'):
        ap.add_argument(f'--{k}', required=True, type=Path)
    ap.add_argument('--month', required=True)
    ap.add_argument('--on', required=True)
    ap.add_argument('--moved', default='')
    ap.add_argument('--via', type=Path)
    ap.add_argument('--outlines', type=Path)
    ap.add_argument('--sample', type=int, default=0)
    a = ap.parse_args()
    spec = importlib.util.spec_from_file_location('regions', a.bundle / 'scripts' / 'barrier' / 'regions.py')
    regions = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(regions)
    world = regions.World(str(a.osm / 'ways_water_rail_ferry.pkl'), str(a.osm / 'crossings.pkl'), max_ferry_m=-1)
    T = Table(a.table, a.register, a.month)
    rows = {r['id']: r for r in json.loads((ROOT / 'data' / 'venues.json').read_text(encoding='utf-8'))['rows']}
    shards = {int(f.stem): json.loads(f.read_text(encoding='utf-8')) for f in OUT.glob('[0-9]*.json')}
    recs = {vid: rec for d in shards.values() for vid, rec in d['venues'].items()}
    meta = json.loads((OUT / 'meta.json').read_text(encoding='utf-8'))
    located = {i for i, r in rows.items() if r.get('countable') and (r.get('status') == 'supply' or r.get('closedOn')) and r.get('group') in GROUPS and r.get('located')}
    moved = [x for x in a.moved.split(',') if x]
    want = sorted((located - set(recs)) | set(moved))
    cross = {}

    def count(vid, rule=True):
        v = rows[vid]
        dy = 5100 / 111320
        dx = dy / math.cos(math.radians(v['lat']))
        idx = np.nonzero((np.abs(T.lon - v['lon']) <= dx) & (np.abs(T.lat - v['lat']) <= dy))[0]
        x, y = regions.aeqd(v['lon'], v['lat'], T.lon[idx], T.lat[idx])
        d = np.hypot(x, y)
        near = d <= 5000
        idx, x, y, d = idx[near], x[near], y[near], d[near]
        people, sd = T.people[idx], T.sd[idx]
        ages = np.nan_to_num(T.age[sd])
        inside = [d <= r for r in RADII]
        rec = {'n': [round(float(people[w].sum()), 3) for w in inside], 'b': [int(w.sum()) for w in inside], 'sd': [len(set(sd[w].tolist())) for w in inside]}
        rec['age'] = [[round(float((people[w] * ages[w][:, k]).sum() / people[w].sum()), 6) for k in range(3)] for w in inside]
        ring = []
        for lo, hi in RINGS:
            w = (d <= hi) & (d > lo) if lo else d <= hi
            p = float(people[w].sum())
            ring.append([round(p, 3), round(p / (math.pi * (hi ** 2 - lo ** 2) / 1e6), 3)])
        rec['ring'] = ring
        cx, cy = np.floor(x / CELL).astype(int), np.floor(y / CELL).astype(int)
        cells = {}
        for a_, b_, p in zip(cx, cy, people):
            k = (HALF - 1 - b_) * 2 * HALF + (a_ + HALF)
            cells[k] = cells.get(k, 0.0) + float(p)
        g = [None] * (4 * HALF * HALF)
        for k, p in cells.items():
            q = round(p, 1)
            g[k] = int(q) if q == int(q) else q
        rec['g'] = g
        if v['provinceCode'] in T.without:
            fail(f"{vid}: the table of {v['provinceCode']} is not in {a.table}")
        if rule:
            c = regions.Centre(world, v['lon'], v['lat'])
            if c.active:
                lab, via, last = c.via(x, y)
                other = lab != c.c_lab
                eff = np.where(other, np.maximum(via, d), d)
                out = {'check': {}, 'drop': {}, 'across': {}, 'via': {}, 'rings': [], 'source': 'table'}
                for r, w in zip(RADII, inside):
                    gone = w & (eff > r)
                    left = set(sd[w & ~gone].tolist())
                    out['check'][str(r)] = {'residents': [float(people[w].sum()), rec['n'][RADII.index(r)]], 'buildings': [int(w.sum())] * 2, 'subdistricts': [len(set(sd[w].tolist()))] * 2}
                    out['drop'][str(r)] = {'residents': float(people[gone].sum()), 'buildings': int(gone.sum()),
                                           'age': [float((people[gone] * ages[gone][:, k]).sum()) for k in range(3)], 'subdistrictsLost': len(set(sd[w].tolist()) - left)}
                    out['across'][str(r)] = float(people[w & other].sum())
                    through = defaultdict(float)
                    for li, p in zip(last[w & other & ~gone], people[w & other & ~gone]):
                        if li >= 0:
                            through[int(li)] += float(p)
                    if through:
                        top = max(through, key=through.get)
                        q = c.portals[top]
                        out['via'][str(r)] = {'portal': [q['id'], q['kind'], q['tags'].get('name:th') or q['tags'].get('name') or '', q['tags'].get('name:en') or '', int(round(q['D']))],
                                              'share': through[top] / sum(through.values())}
                for lo, hi in RINGS:
                    w = (eff <= hi) & (eff > lo) if lo else eff <= hi
                    out['rings'].append(float(people[w].sum()))
                cross[vid] = out
        return rec

    if a.sample:
        have = sorted(i for i in set(recs) & located if rows[i]['provinceCode'] not in T.without)
        far = []
        for vid in have[::max(1, len(have) // a.sample)][:a.sample]:
            new, was = count(vid, rule=False), recs[vid]
            far.append([round(100 * (x / y - 1), 2) for x, y in zip(new['n'], was['n'])])
        far = np.array(far)
        print(f'{len(far)} centers counted both ways: difference in % at 1 · 3 · 5 km — median {np.median(far, axis=0).round(2).tolist()}, largest {np.abs(far).max(axis=0).round(2).tolist()}')
    ref = [i for i in recs if i in located and i not in set(meta['reference']['added'])]
    if len(ref) != meta['universes']['all']:
        fail(f"{len(ref)} centers of the reference set, {meta['universes']['all']} in meta.json")
    base = [sorted(recs[i]['n'][k] for i in ref) for k in range(3)]
    kind = {g: [sorted(recs[i]['n'][k] for i in ref if rows[i]['group'] == g) for k in range(3)] for g in GROUPS}
    frames, draw = [], None
    if a.outlines and want:
        frames = outlines(a.outlines)
        bs = importlib.util.spec_from_file_location('build_residents', ROOT / 'scripts' / 'build-residents.py')
        draw = importlib.util.module_from_spec(bs)
        bs.loader.exec_module(draw)
    for vid in want:
        rec = count(vid)
        if draw:
            v, dy = rows[vid], 5400 / 111320
            dx = dy / math.cos(math.radians(v['lat']))
            rec['o'] = draw.outline_path(vid, v, [g for w, s_, e, n_, g in frames if w <= v['lon'] + dx and e >= v['lon'] - dx and s_ <= v['lat'] + dy and n_ >= v['lat'] - dy])
        rec['p'] = [[mid_pct(rec['n'][k], base[k]) for k in range(3)], [mid_pct(rec['n'][k], kind[rows[vid]['group']][k]) for k in range(3)]]
        n = shard_of(vid, meta['shards'])
        shards.setdefault(n, {'venues': {}})['venues'][vid] = {k: rec[k] for k in sorted(rec)}
        print(vid, rows[vid].get('name'), rec['n'], rec['p'][0], 'river' if vid in cross else '')
    came = [x for x in want if x not in recs]
    for n, d in shards.items():
        d['venues'] = dict(sorted(d['venues'].items()))
        (OUT / f'{n:03d}.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n', encoding='utf-8')
    added = meta['reference']
    added['added'] = sorted(set(added['added']) | set(came))
    added.setdefault('addedOn', {})[a.on] = came
    meta['venues'] = len(set(recs) | set(came))
    meta['release'] = f"venue-locale-residents-{meta['venues']}-{a.on.replace('-', '')}-v6"
    meta['addedFromTable'] = {'on': a.on, 'centers': came, 'moved': moved, 'populationMonth': a.month, 'inputsSha256': T.digest,
                              'source': 'CityMETER Building V4, every building once (the table CityMETER · Resident is built from, read from production on 2026-12-30), and the register of every subdistrict as CityMETER · Population publishes it',
                              'note': 'the same model as the other centers, on the national table instead of the tiles of production' + ('; the lines of the subdistricts from the outlines CityMETER · Administrative Area publishes' if draw else '; without the outlines of the subdistricts')}
    (OUT / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n', encoding='utf-8')
    if a.via:
        a.via.write_text(json.dumps(cross, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(came)} centers joined, {len(moved)} counted at their new point, {len(cross)} with a river within 5 km')


if __name__ == '__main__':
    main()
