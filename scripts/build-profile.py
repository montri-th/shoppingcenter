#!/usr/bin/env python3
"""CityMETER · Shopping Center — who stands out around a centre, the price level nearby, the centres most alike, and the
datasets «รอบศูนย์นี้» did not count before (release 0.14.0; 0.15.0: every dataset, parks and places of worship, the
river rule without ferries; 0.29.0: every set from the demo of the round; DATA_METHOD.md §35, §36 and §51).

    python3 -I scripts/build-profile.py --repos <folder with a checkout of every demo> --commits <commits.json> \
        --cd <montri-th/commercialdistrict checkout> --registry-points <private points: optical, services, park, temple> \
        --bundle <crossing bundle> --osm <its OpenStreetMap cache: ways_water_rail_ferry.pkl, crossings.pkl> \
        [--out data/profile] [--built-on YYYY-MM-DD]

(0.29.0) The shops, the places to learn and the branches of restaurant chains come from demos of their own (scripts/build-points.py reads
the same files). Chain restaurants are a ring of data/locale; where the map of restaurants does not reach (it is one sheet round Bangkok) they
stand for the places to eat a profile reads.

At the owner's request of 2026-11-29 (release 0.15.0): parks (OpenStreetMap leisure=park, in ไร่) and places of worship (amenity=place_of_worship)
join the profile's datasets, read as Commercial District reads them; every count — the profile's datasets, the attributes
of the price readings and the profiles' rules — is measured under the river rule without ferries, exactly as the crossing
bundle v3 measures it (its scripts/barrier/regions.py, one distance per record: no 250 m cell reading any more); the
profiles take Commercial District's rules where they need places of worship (a local community, culture) and its lists
of what each profile uses nearby, parks and places of worship included.

At the owner's request of 2026-11-29

The method is Commercial District 0.9.1's (montri-th/commercialdistrict scripts/build-profile.py, DATA_METHOD.md §20 and
§22) read around a centre's point instead of a neighbourhood's outline: "near" is the radius the reader picks (1 · 3 ·
5 km), the same radius every figure of «รอบศูนย์นี้» reads.

Inputs (all pinned; the private ones stay outside the repository):
  data/venues.json · data/locale (meta, facts) · data/crossing · data/residents · data/work-study-map  — this repository
  --repos, --commits the file of every demo at the commit of the round; the SHA-256 of each file is written to meta.json
  --cd               montri-th/commercialdistrict at the commit it reads from (scripts/build-data.py#extract, the
                     family's reader of every demo file; data/condo, the condominium research master's display points;
                     scripts/people/mots-t17.1-2567.tsv, the guests a year by province; data/provinces.geojson)
  --registry-points  the private points of the sets without a record to open: the services register, parks and places of
                     worship (Commercial District scripts/build-registry-points.py, build-parks.py, build-worship.py): counts only
                     reach this repository, never a record, a key or a point

What it writes (data/profile, 64 shards by FNV-1a as data/locale/facts, and meta.json):
  per located centre and radius r (1 000 · 3 000 · 5 000 m):
    x   the 13 datasets «รอบศูนย์นี้» did not count before: n within r, the nearest, the kinds; plots of the housing
        estates; under the crossing rule of data/crossing (below)
    p   their ranks: mid-rank percentiles among the reference centres (477) [all, type]
    pr  the price level: up to seven readings, each against every reference centre that has it (mid-rank); the level
        is their mean with at least two (an Inference: never a price, an income or a spend)
    sc  the three groups' figures at r: residents (modelled, data/residents under the rule), overnight guests a year
        (modelled: recorded rooms × the province's guests ÷ its recorded rooms), people who come to work and study
        (at least: pupils + registered factory workers + recorded government staff + the low end of the office model)
    pe  who stands out (an Inference): per group up to three profiles whose rule holds on what is counted within r,
        each ranked among the reference centres where it holds; why (counts), what each likely uses nearby
  sim  per radius, the five located centres most alike in mix, scale and price (geometric mean), farther than 5 km and
       than twice the radius (two circles that overlap count the same places), not of the same family, and alike at
       least half (SIM_FLOOR):
       [id, alike, mix, scale, price, km apart, its sc, its price level]

The crossing rule (D70, owner 2026-11-26; without ferries since 0.15.0, Commercial District D-19): on the centre's bank
the straight line; across a river through the crossings, never less than the straight line — the bundle's own World and
Centre (regions.py) on its OpenStreetMap cache, so every record has the distance the bundle gives it. The counts of the
profile's datasets are the bundle's (results/places_all.json); meta.crossing recounts four demo datasets record by
record with this script's own reading of the rule and must equal them at every river centre and radius.

Never: a total across datasets, footfall, customers, sales, spending, income or willingness to pay.
"""
import argparse, glob, hashlib, importlib.util, json, math, os, re, sys
from collections import Counter, defaultdict
from datetime import date

import numpy as np
import pyproj

SCHEMA = 'shoppingcenter-profile/1'
RELEASE = 'venue-locale-profile-523-20270101-v4'
RADII = (1000, 3000, 5000)
SHARDS = 64
R_EARTH = 6371008.8
CELL_M, HALF = 250, 20
REFTOL = 40.0                   # a crossing is on a cell's way when its distance + the straight leg is within 40 m of it
ALIKE_AWAY_M = 5000             # «เทียบศูนย์ใกล้เคียง» already reads the centres within 5 km; two circles that overlap
                                # (closer than twice the radius) count the same places, so neither is the other's likeness
LOCALE_GROUPS = ('mall', 'community', 'outlet')

# ---- the datasets «รอบศูนย์นี้» did not count before (0.14.0): 11 registers by their own count rule, two demos
# group: the ring group of data/locale/meta.json they read with (live · visit · work · retail)
NEW = {
    'bank': {'group': 'retail', 'short': ['ธนาคาร', 'Banks'], 'icon': 'bank'},
    'salon': {'group': 'retail', 'short': ['ร้านทำผม', 'Hair salons'], 'icon': 'store'},
    'furniture': {'group': 'retail', 'short': ['บ้านและเฟอร์นิเจอร์', 'Home and DIY'], 'icon': 'store'},
    'sport': {'group': 'retail', 'short': ['ร้านกีฬา', 'Sport shops'], 'icon': 'store'},
    'apparel': {'group': 'retail', 'short': ['ร้านเสื้อผ้า', 'Apparel'], 'icon': 'store'},
    'clinic': {'group': 'retail', 'short': ['คลินิกความงาม', 'Beauty clinics'], 'icon': 'store'},
    'services': {'group': 'retail', 'short': ['ไอทีและบริการ', 'IT and services'], 'icon': 'store'},
    'massage': {'group': 'visit', 'short': ['นวดและสปา', 'Massage and spa'], 'icon': 'store'},
    'cinema': {'group': 'visit', 'short': ['โรงหนังและโรงละคร', 'Cinemas and theatres'], 'icon': 'store'},
    'arts': {'group': 'visit', 'short': ['พิพิธภัณฑ์และหอศิลป์', 'Museums and galleries'], 'icon': 'store'},
    'playground': {'group': 'live', 'short': ['ที่เล่นของเด็ก', 'Play places'], 'icon': 'store'},
    'tourism': {'group': 'visit', 'short': ['แหล่งท่องเที่ยว', 'Attractions'], 'icon': 'visitors'},
    'housingestate': {'group': 'live', 'short': ['บ้านจัดสรร', 'Housing estates'], 'icon': 'residents'},
    # (0.15.0) OpenStreetMap, as Commercial District reads it (its scripts/build-parks.py and build-worship.py)
    'park': {'group': 'live', 'short': ['สวนสาธารณะ', 'Parks'], 'icon': 'land'},
    'temple': {'group': 'live', 'short': ['ศาสนสถาน', 'Places of worship'], 'icon': 'venue'},
}
OSM_SETS = ('park', 'temple')
# (0.29.0) the page a set opens on, as the menu of the family writes it
PAGE_NAME = {'bank': 'Bank', 'salon': 'Salon and Barber', 'furniture': 'Furniture and DIY', 'sport': 'Sport Stores', 'apparel': 'Apparel', 'clinic': 'Beauty Clinic',
             'massage': 'Massage and Spa', 'cinema': 'Cinema and Theatre', 'arts': 'Arts and Edutainment', 'playground': 'Playground'}
# (0.29.0) the one register without a demo; the others are read from their demos (Commercial District's DATASETS name repository and file)
REGISTERS = ('services',)
REGISTRY_NAME = {'services': 'research.TH.miscellaneous'}
# the registers whose place a demo has taken since (0.29.0): they leave the page's list of what is not counted
STANDS_FOR = {'bank': 'bank', 'salon': 'salon_barber', 'furniture': 'furniture', 'sport': 'sport', 'apparel': 'apparel', 'clinic': 'beauty_clinic',
              'massage': 'massage_spa', 'cinema': 'cinema_theatre', 'arts': 'arts_edutainment', 'playground': 'playground'}
# data/locale ring ids → the ids the profile rules read (Commercial District's)
RING_AS = {'shopping': 'shoppingcenter', 'restaurants': 'restaurant', 'luxury': 'luxurybrands', 'government_office': 'governmentoffice',
           'industrial_estates': 'industrialestate', 'car_service': 'car', 'school': 'school', 'hotel': 'hotel', 'office': 'office',
           'factory': 'factory', 'university': 'university', 'hospital': 'hospital', 'transit': 'transit', 'grocery': 'grocery',
           'pharmacy': 'pharmacy', 'fitness': 'fitness', 'beauty': 'beauty', 'optical': 'optical', 'gold': 'gold', 'camera': 'camera',
           'hobby': 'hobby', 'pet': 'pet', 'nail': 'nail', 'chain': 'chain'}

# ---- the price readings (Commercial District 0.9.0, DATA_METHOD.md §22 there)
PRICE_MIN = {'hotel': 3, 'condo': 3, 'rest': 10, 'office': 2, 'school': 3, 'grocery': 3, 'lux': 1}
PRICE_ORDER = ('hotel', 'condo', 'rest', 'office', 'school', 'grocery', 'lux')
PRICE_LEVEL_MIN = 2
# Commercial District's list (0.25.0 there: with Lemon Farm, LOPIA and Dear Tummy)
UPMARKET = {'Tops', 'Villa Market', 'Gourmet Market', 'Foodland', 'MaxValu', 'Don Don Donki', 'UFM Fuji Super', 'Rimping', 'เลมอนฟาร์ม', 'LOPIA', 'เดียร์ ทัมมี่'}
TIERS = (800, 2500, 5000)
CONDO_UPPER = 60000
OFFICE_PRIME = 700
COMMUNITY_CONDO_MAX = 20

# what each profile likely uses nearby: (dataset, kind or None) — Commercial District's lists (0.15.0: parks and places
# of worship are counted, so its lists hold as they are)
USES = {
    'condo_upper': [('grocery', 'SUPERMARKET'), ('restaurant', None), ('fitness', None), ('services', 'laundry'), ('park', None), ('pet', None), ('clinic', None)],
    'condo': [('grocery', 'C_STORE'), ('grocery', 'SUPERMARKET'), ('restaurant', None), ('services', 'laundry'), ('fitness', None), ('park', None), ('salon', None)],
    'estate': [('grocery', 'HYPERMARKET'), ('shoppingcenter', 'community'), ('school', None), ('park', None), ('car', None), ('hospital', None)],
    'family': [('school', None), ('park', None), ('playground', None), ('hospital', None), ('grocery', 'SUPERMARKET'), ('shoppingcenter', 'mall')],
    'family_private': [('school', 'private'), ('school', 'international'), ('park', None), ('playground', None), ('grocery', 'SUPERMARKET'), ('shoppingcenter', 'mall')],
    'student_rent': [('grocery', 'C_STORE'), ('restaurant', None), ('services', 'telecom'), ('services', 'laundry'), ('hobby', 'books'), ('salon', None)],
    'local_community': [('shoppingcenter', 'market'), ('temple', None), ('grocery', 'C_STORE'), ('pharmacy', None), ('gold', None), ('bank', None)],
    'biz': [('hotel', 'hotel'), ('restaurant', 'western'), ('restaurant', 'japanese'), ('restaurant', 'cafe'), ('massage', None), ('transit', None), ('shoppingcenter', 'mall')],
    'upscale': [('hotel', 'hotel'), ('luxurybrands', None), ('shoppingcenter', 'mall'), ('restaurant', 'western'), ('massage', None), ('clinic', None)],
    'budget': [('hotel', 'guesthouse'), ('restaurant', 'thai'), ('massage', None), ('tourism', None), ('grocery', 'C_STORE'), ('transit', None)],
    'resort': [('hotel', 'resort'), ('tourism', 'nature'), ('massage', None), ('restaurant', None), ('park', None)],
    'culture': [('tourism', 'culture'), ('temple', None), ('arts', None), ('restaurant', 'thai'), ('hobby', 'gift')],
    'shopper': [('shoppingcenter', 'mall'), ('shoppingcenter', 'market'), ('apparel', None), ('beauty', None), ('luxurybrands', None), ('cinema', None), ('restaurant', 'cafe')],
    'patient': [('hospital', None), ('pharmacy', None), ('restaurant', None), ('grocery', 'C_STORE'), ('hotel', None)],
    'office': [('restaurant', 'fastfood'), ('restaurant', 'thai'), ('restaurant', 'cafe'), ('grocery', 'C_STORE'), ('bank', None), ('fitness', None), ('services', 'telecom')],
    'office_prime': [('restaurant', 'japanese'), ('restaurant', 'western'), ('restaurant', 'cafe'), ('fitness', None), ('bank', None), ('clinic', None), ('optical', None)],
    'gov': [('restaurant', 'thai'), ('bank', None), ('grocery', 'C_STORE'), ('pharmacy', None), ('restaurant', 'cafe')],
    'factory': [('restaurant', 'thai'), ('grocery', 'C_STORE'), ('bank', None), ('gold', None), ('car', None), ('pharmacy', None)],
    'uni': [('restaurant', 'cafe'), ('restaurant', None), ('services', 'electronics'), ('hobby', 'books'), ('grocery', 'C_STORE'), ('fitness', None)],
    'school': [('grocery', 'C_STORE'), ('hobby', 'books'), ('restaurant', None), ('park', None), ('playground', None)],
    'medical': [('restaurant', 'cafe'), ('pharmacy', None), ('grocery', 'C_STORE'), ('bank', None)],
    'retail': [('restaurant', 'thai'), ('grocery', 'C_STORE'), ('bank', None), ('pharmacy', None), ('transit', None)],
}
USES_SHOWN = 6
PERSONAS_KEPT = 8               # the page shows three per group (Commercial District's rule) and folds the rest
POOL = {'condo_upper': 'condo', 'family_private': 'family', 'office_prime': 'office'}
LEAD_TIE = 5.0
LEAD_ORDER = {'com': ('office_prime', 'office', 'gov', 'medical', 'factory', 'uni', 'retail', 'school')}
SIM_KEEP, SIM_MIN_SHARED, SIM_MIN_BOTH = 5, 8, 3
SIM_FLOOR = 0.5                 # alike at least half on the geometric mean, else not listed (the page says none is)
SCALE_SPAN, PRICE_SPAN = 1.0, 40.0


def fail(msg):
    sys.exit(f'build-profile: {msg}')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def shard_of(vid, shards=SHARDS):
    """FNV-1a of the UTF-8 bytes, as js/details.js shardOf."""
    h = 0x811C9DC5
    for b in str(vid).encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h % shards


def hav(lo0, la0, lo1, la1):
    lo0, la0, lo1, la1 = map(np.radians, (lo0, la0, lo1, la1))
    a = np.sin((la1 - la0) / 2) ** 2 + np.cos(la0) * np.cos(la1) * np.sin((lo1 - lo0) / 2) ** 2
    return 2 * R_EARTH * np.arcsin(np.sqrt(np.minimum(a, 1)))


def mid_pct(x, values):
    below = sum(1 for v in values if v < x)
    equal = sum(1 for v in values if v == x)
    return 100 * (below + 0.5 * equal) / len(values)


def median(v):
    v = sorted(v)
    n = len(v)
    return None if not n else (v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2)


def ok(lon, lat):
    return isinstance(lon, (int, float)) and isinstance(lat, (int, float)) and math.isfinite(lon) and math.isfinite(lat) \
        and 97.0 <= lon <= 106.0 and 5.3 <= lat <= 20.8


def pos(v):
    return v if isinstance(v, (int, float)) and math.isfinite(v) and v > 0 else None


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def shards(folder, pattern='[0-9]*.json'):
    out = {}
    for f in sorted(glob.glob(os.path.join(folder, pattern))):
        out.update(json.load(open(f, encoding='utf-8'))['venues'])
    return out


# ------------------------------------------------------------------------------------------------------ point sets
class Points:
    """lon, lat (arrays), sub (kind index, -1 unknown), meas (per record or None), extra attributes (lists)."""

    def __init__(self, lon, lat, sub, meas=None, extra=None, kinds=None):
        self.lon, self.lat = np.asarray(lon, dtype=float), np.asarray(lat, dtype=float)
        self.sub = np.asarray(sub, dtype=int)
        self.meas = meas
        self.extra = extra or {}
        self.kinds = kinds or []


def demo_points(bd, repos, commits, cid):
    repo, rel = next((d[2], d[3]) for d in bd.DATASETS if d[0] == cid)
    path = os.path.join(repos, repo, rel)
    if not os.path.exists(path):
        fail(f'{cid}: {path} missing')
    if repo not in commits:
        fail(f'{cid}: {repo} is not in commits.json')
    got = sha256_file(path)
    _scope, subgroups, measure, dates, pts = bd.extract(cid, path)
    kinds = [s['id'] for s in subgroups]
    lon = [round(p[0], 6) for p in pts]   # as the point sets of the release and of scripts/build-points.py
    lat = [round(p[1], 6) for p in pts]
    sub = [p[2] if isinstance(p[2], int) else len(kinds) - 1 for p in pts]
    meas = [p[3] for p in pts]
    extra = {}
    raw = json.load(open(path, encoding='utf-8'))
    if cid == 'hotel':
        c = raw['cols']
        idx = [i for i in range(len(c['key'])) if ok(c['lon'][i], c['lat'][i])]
        extra['price'] = [pos(c['pavg'][i]) for i in idx]
        extra['meet'] = [1 if isinstance(c['meet'][i], int) and c['meet'][i] > 0 else 0 for i in idx]
    elif cid == 'restaurant':
        c = raw['cols']
        grid = 4194304
        idx, moved = [], {r[0] if isinstance(r, list) else r for r in raw.get('register') or []}   # (0.29.0) the branches of chains are a set of their own
        for i in range(len(c['key'])):
            if i in moved:
                continue
            lo = c['gx'][i] / grid * 360 - 180
            la = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * c['gy'][i] / grid))))
            if ok(lo, la):
                idx.append(i)
        extra['bucket'] = [c['price'][i] if isinstance(c['price'][i], int) else 5 for i in idx]
    elif cid == 'office':
        c = raw['cols']
        idx = [i for i in range(len(c['key'])) if ok(c['lon'][i], c['lat'][i])]

        def rent(i):
            lo, hi = c['rmin'][i], c['rmax'][i]
            lo = lo if isinstance(lo, (int, float)) and lo > 0 else None
            hi = hi if isinstance(hi, (int, float)) and hi > 0 else None
            if lo is None and hi is None:
                lp = (raw.get('legacyPrice') or {}).get(str(i))
                if lp:
                    lo, hi = lp[0], lp[1]
            return None if lo is None and hi is None else ((lo or hi) + (hi or lo)) / 2
        extra['rent'] = [rent(i) for i in idx]
    elif cid == 'grocery':
        # (0.29.0) the shops as the grocery page builds them: the map's rows with its two reviews (Commercial District scripts/build-data.py)
        names = {b['id']: b.get('name') or '' for b in raw['brands']}
        for extra_file in ('retail-refresh.json', 'register-refresh.json'):
            p_ = os.path.join(os.path.dirname(path), extra_file)
            if os.path.exists(p_):
                names.update({b['id']: b.get('name') or '' for b in json.load(open(p_, encoding='utf-8')).get('brands') or []})
        idx = [r for r in bd.grocery_rows(raw, path)[0] if ok(r['lon'], r['lat'])]
        extra['tier'] = ['up' if names.get(r['brand']) in UPMARKET else 'value' if names.get(r['brand']) == 'ถูกดี มีมาตรฐาน' else 'mass' for r in idx]
        extra['type'] = [r['type'] for r in idx]
    for k, v in extra.items():
        if len(v) != len(pts):
            fail(f'{cid}: the profile reader holds {len(v)} records for {k}, the family reader {len(pts)}')
    return Points(lon, lat, sub, meas, extra, kinds), {'file': f"montri-th/{repo}@{commits[repo]['commit']}:{rel}", 'sha256': got, 'records': len(pts), 'scope': _scope,
                                                       'subgroups': subgroups, 'measure': measure, 'dates': dates, 'path': next(d[1] for d in bd.DATASETS if d[0] == cid),
                                                       'names': next((d[5], d[4], d[7], d[8]) for d in bd.DATASETS if d[0] == cid)}


def register_points(folder, ds_id):
    path = os.path.join(folder, f'{ds_id}.json')
    if not os.path.exists(path):
        fail(f'{ds_id}: {path} missing (montri-th/commercialdistrict scripts/build-registry-points.py)')
    R = json.load(open(path, encoding='utf-8'))
    pts = R['points']
    kinds = [g['id'] for g in R['groups']]
    return Points([x[0] for x in pts], [x[1] for x in pts], [x[2] for x in pts], kinds=kinds), R


def condo_points(cd):
    lon, lat, p50 = [], [], []
    folder = os.path.join(cd, 'data', 'condo')
    for f in sorted(os.listdir(folder)):
        if not f.endswith('.json') or f == 'index.json':
            continue
        j = json.load(open(os.path.join(folder, f), encoding='utf-8'))
        F = {k: i for i, k in enumerate(j['fields'])}
        for r in j['rows']:
            lon.append(r[F['lon']]); lat.append(r[F['lat']]); p50.append(r[F['p50']])
    return Points(lon, lat, [0] * len(lon), extra={'p50': p50})


# ------------------------------------------------------------------------------------------------------ the rule
class Reach:
    """Distances from one centre under the rule, as the crossing bundle v3 measures them (its regions.World and Centre on
    the OpenStreetMap cache, ferries left out): the straight line on the centre's bank, across a river through the
    crossings, never less than the straight line; the release's distance (chord of unit vectors → arc, R = 6,371,008.8 m)."""

    def __init__(self, v, world, regions):
        self.lon, self.lat = v['lon'], v['lat']
        self.regions = regions
        self.c = regions.Centre(world, self.lon, self.lat)
        self.v = xyz1(self.lon, self.lat)

    def measure(self, P, cap=5000.0):
        """(indices, distances) of the records of P within cap in a straight line, each at its distance under the rule."""
        dla = (cap + 300) / 111320.0
        dlo = dla / max(0.2, math.cos(math.radians(self.lat)))
        m = (np.abs(P.lon - self.lon) <= dlo) & (np.abs(P.lat - self.lat) <= dla)
        idx = np.nonzero(m)[0]
        if not len(idx):
            return idx, np.array([])
        d = arcs(np.linalg.norm(xyzn(P.lon[idx], P.lat[idx]) - self.v, axis=1))
        keep = d <= cap
        idx, d = idx[keep], d[keep]
        if self.c.active and len(idx):
            x, y = self.regions.aeqd(self.lon, self.lat, P.lon[idx], P.lat[idx])
            lab, via, _last = self.c.via(x, y)
            d = np.where(lab == self.c.c_lab, d, np.maximum(via, d))
        return idx, d


def xyzn(lon, lat):
    lon, lat = np.radians(np.asarray(lon, dtype=float)), np.radians(np.asarray(lat, dtype=float))
    return np.column_stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)])


def xyz1(lon, lat):
    return xyzn(np.array([lon]), np.array([lat]))[0]


def arcs(c):
    return 2 * R_EARTH * np.arcsin(np.minimum(1.0, c / 2))


# ------------------------------------------------------------------------------------------------------ personas
def personas(k, kb, km, n, peo):
    """k(ds): count within r · kb(ds, kind): of a kind · km(ds): the dataset's measure within r · n: the attributes within r
    (hotel, office, rest, grocery, condo) · peo: the people parts within r. → {group: [(id, strength, facts)]}"""
    out = defaultdict(list)
    H = n['hotel']
    # ---- residents
    if n['condo']['n'] >= 3 and n['condo']['p50'] is not None:
        pid = 'condo_upper' if n['condo']['p50'] >= CONDO_UPPER else 'condo'
        out['res'].append((pid, n['condo']['n'], [n['condo']['n'], round(n['condo']['p50'])]))
    he_plots = km('housingestate')
    if k('housingestate') >= 2 and he_plots >= 100:
        out['res'].append(('estate', he_plots, [k('housingestate'), round(he_plots)]))
    formal = sum(kb('school', s) for s in ('public', 'local', 'private', 'international'))
    priv = kb('school', 'private') + kb('school', 'international')
    stu = km('school')
    if formal >= 2 and stu >= 1500:
        pid = 'family_private' if priv / formal >= 0.5 else 'family'
        out['res'].append((pid, stu, [formal, round(stu), priv, kb('school', 'international')]))
    apt = kb('hotel', 'apartment')
    if k('university') >= 1 and apt >= 3:
        out['res'].append(('student_rent', apt, [k('university'), apt]))
    markets = kb('shoppingcenter', 'market')
    temples = k('temple')   # (0.15.0) Commercial District's rule: a market and a place of worship
    if markets >= 1 and temples >= 1 and n['condo']['n'] < COMMUNITY_CONDO_MAX:
        out['res'].append(('local_community', markets + temples / 2 + n['grocery']['value'] / 4, [markets, temples, n['grocery']['value']]))
    # ---- visitors
    rooms_mid = H['rooms_by_tier'][1] + H['rooms_by_tier'][2] + H['rooms_by_tier'][3]
    if k('hotel') >= 3 and (H['meet'] >= 1 or (k('office') >= 3 and H['median'] is not None and H['median'] >= 1000)):
        out['gst'].append(('biz', rooms_mid + 50 * H['meet'], [k('hotel'), round(H['median']) if H['median'] else None, k('office'), H['meet']]))
    up_rooms = H['rooms_by_tier'][2] + H['rooms_by_tier'][3]
    lux = k('luxurybrands')
    if up_rooms >= 100 or lux >= 3:
        out['gst'].append(('upscale', up_rooms + 20 * lux, [H['places_by_tier'][2] + H['places_by_tier'][3], up_rooms, lux]))
    if H['rooms_budget'] >= 30:
        out['gst'].append(('budget', H['rooms_budget'], [H['places_budget'], H['rooms_budget'], round(H['median']) if H['median'] else None]))
    resort = H['rooms_by_group'].get('resort', 0)
    if resort >= 30:
        out['gst'].append(('resort', resort, [kb('hotel', 'resort'), resort, round(H['median']) if H['median'] else None]))
    attr, arts = k('tourism'), k('arts')   # (0.15.0) Commercial District's rule: attractions with places of worship or museums
    if attr >= 2 and (temples >= 2 or arts >= 1):
        out['gst'].append(('culture', attr + temples / 2 + 2 * arts, [attr, temples, arts]))
    malls, community = kb('shoppingcenter', 'mall'), kb('shoppingcenter', 'community')
    if malls >= 1 or markets >= 2:
        out['gst'].append(('shopper', 3 * malls + markets + community, [malls, markets, community]))
    beds = km('hospital')
    if beds >= 100:
        out['gst'].append(('patient', beds, [k('hospital'), round(beds)]))
    # ---- people who come to work and study
    off = peo['off']
    if k('office') >= 2 or off[0] >= 500:
        pid = 'office_prime' if n['office']['rent'] is not None and n['office']['rent'] >= OFFICE_PRIME else 'office'
        out['com'].append((pid, off[0] or k('office') * 100, [k('office'), round(n['office']['rent']) if n['office']['rent'] else None, off[0], off[1]]))
    gov = peo['gov']
    if k('governmentoffice') >= 3 or gov >= 300:
        out['com'].append(('gov', max(gov, k('governmentoffice') * 20), [k('governmentoffice'), gov]))
    fac = peo['fac']
    if fac >= 300 or k('industrialestate') >= 1:
        out['com'].append(('factory', fac, [k('factory'), fac, k('industrialestate')]))
    if k('university') >= 1:
        out['com'].append(('uni', k('university') * 1000, [k('university'), 0]))
    stu1 = peo['stu']
    if stu1 >= 1000:
        out['com'].append(('school', stu1, [peo['stuN'], stu1]))
    if beds >= 200:
        out['com'].append(('medical', beds, [k('hospital'), round(beds)]))
    eat = k('restaurant') or k('chain')   # (0.29.0) the map of restaurants is one sheet round Bangkok (no ring where it does not reach); the chains stand in every province
    shops = eat + k('grocery')
    if malls >= 1 or shops >= 50:
        out['com'].append(('retail', shops + 20 * malls + 5 * markets, [malls, markets, eat]))
    return out


# ------------------------------------------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--repo', default='.')
    ap.add_argument('--repos', required=True)
    ap.add_argument('--commits', required=True)
    ap.add_argument('--cd', required=True)
    ap.add_argument('--registry-points', required=True)
    ap.add_argument('--bundle', required=True, help='(0.15.0) the crossing bundle v3: results/places_all.json and scripts/barrier/regions.py, checked against its SHA256SUMS')
    ap.add_argument('--osm', required=True, help='(0.15.0) the bundle\'s OpenStreetMap cache (ways_water_rail_ferry.pkl, crossings.pkl), outside the repository')
    ap.add_argument('--out', default=None)
    ap.add_argument('--built-on', default=date.today().isoformat())
    a = ap.parse_args()
    repo = os.path.abspath(a.repo)
    out_dir = os.path.abspath(a.out or os.path.join(repo, 'data', 'profile'))
    bd = load_module('cd_build_data', os.path.join(a.cd, 'scripts', 'build-data.py'))
    cd_commit = None
    try:
        cd_commit = open(os.path.join(a.cd, '.git', 'HEAD')).read().strip()
        if cd_commit.startswith('ref:'):
            cd_commit = open(os.path.join(a.cd, '.git', cd_commit.split(' ', 1)[1])).read().strip()
    except OSError:
        pass

    lmeta = json.load(open(os.path.join(repo, 'data', 'locale', 'meta.json'), encoding='utf-8'))
    facts = shards(os.path.join(repo, 'data', 'locale', 'facts'))
    cross = shards(os.path.join(repo, 'data', 'crossing'))
    resid = shards(os.path.join(repo, 'data', 'residents'))
    work = shards(os.path.join(repo, 'data', 'work-study-map'))
    venues = json.load(open(os.path.join(repo, 'data', 'venues.json'), encoding='utf-8'))
    vrows = {r['id']: r for r in venues['rows']}
    ids = sorted(i for i, f in facts.items() if f.get('ring') and vrows.get(i, {}).get('located'))
    if len(ids) != lmeta['located']:
        fail(f'{len(ids)} located centres with rings, data/locale/meta.json says {lmeta["located"]}')
    added = set(lmeta['reference'].get('added') or [])
    ref = [i for i in ids if i not in added]
    if len(ref) != lmeta['reference']['n']:
        fail(f'reference: {len(ref)} centres, data/locale/meta.json says {lmeta["reference"]["n"]}')
    group = {i: vrows[i]['group'] for i in ids}
    for g in LOCALE_GROUPS:
        n_g = sum(1 for i in ref if group[i] == g)
        if n_g != lmeta['universes'][g]['n']:
            fail(f'universe {g}: {n_g}, data/locale/meta.json says {lmeta["universes"][g]["n"]}')

    # ---- the published rings under the rule (as js/venue-locale.js#factsUnderRule reads them)
    def ring_of(vid, ds):
        r = facts[vid]['ring'].get(ds)
        if r is None:
            return None
        x = (cross.get(vid) or {}).get('ring', {}).get(ds)
        return {**r, **x} if x else r
    sub_ids = {ds: [s[0] for s in (m.get('subgroups') or [])] for ds, m in lmeta['ring'].items()}

    # ---- the crossing bundle v3: its counts of every dataset, and its reading of the rule (no ferries)
    sums = {}
    for line in open(os.path.join(a.bundle, 'SHA256SUMS'), encoding='utf-8'):
        if line.strip():
            h_, name_ = line.split(None, 1)
            sums[name_.strip()] = h_
    for name_ in ('results/places_all.json', 'scripts/barrier/regions.py'):
        if sha256_file(os.path.join(a.bundle, name_)) != sums.get(name_):
            fail(f'{name_}: SHA-256 differs from the bundle\'s SHA256SUMS')
    places = json.load(open(os.path.join(a.bundle, 'results', 'places_all.json'), encoding='utf-8'))
    if places['meta'].get('crossingKinds') != 'no-ferry':
        fail('the bundle does not read the rule without ferries')
    PA = places['venues']
    regions = load_module('bundle_regions', os.path.join(a.bundle, 'scripts', 'barrier', 'regions.py'))
    world = regions.World(os.path.join(a.osm, 'ways_water_rail_ferry.pkl'), os.path.join(a.osm, 'crossings.pkl'), max_ferry_m=-1)
    if len(world.cross) != places['meta'].get('crossings'):
        fail(f'{len(world.cross)} crossings in the cache, the bundle counted {places["meta"].get("crossings")}')

    def bundle_ring(vid, ds):
        r = PA[vid]['ring'][ds]
        return r['v'] if 'v' in r else r['s']

    # ---- point sets
    pts, src = {}, {}
    commits = json.load(open(a.commits, encoding='utf-8'))
    for cid in ('hotel', 'office', 'restaurant', 'grocery', *(ds for ds in NEW if ds not in REGISTERS and ds not in OSM_SETS)):
        pts[cid], src[cid] = demo_points(bd, a.repos, commits, cid)
    reg_meta = {}
    for ds in REGISTERS:
        pts[ds], reg_meta[ds] = register_points(a.registry_points, ds)
    for ds in OSM_SETS:
        pts[ds], reg_meta[ds] = register_points(a.registry_points, ds)
    condo = condo_points(a.cd)

    # guests a year (Commercial District scripts/build-people.py): the province's guests ÷ its recorded rooms
    import shapely
    from shapely.geometry import shape
    provf = json.load(open(os.path.join(repo, 'data', 'provinces.geojson'), encoding='utf-8'))['features']
    pgeo = [shape(f['geometry']) for f in provf]
    ptree = shapely.STRtree(pgeo)
    pth = [f['properties']['th'] for f in provf]
    pcode = [f['properties']['code'] for f in provf]
    code_of_th = {t: c for t, c in zip(pth, pcode)}
    pmod = load_module('cd_people', os.path.join(a.cd, 'scripts', 'build-people.py'))
    mots = pmod.read_mots(os.path.join(a.cd, pmod.MOTS_FILE))
    H = pts['hotel']
    rooms = np.array([m or 0 for m in H.meas], dtype=float)
    hp = np.full(len(H.lon), -1)
    for t, (lo, la) in enumerate(zip(H.lon, H.lat)):
        q = ptree.query(shapely.Point(lo, la), predicate='intersects')
        if len(q):
            hp[t] = int(q[0])
    rooms_p = np.zeros(len(provf))
    for t in range(len(hp)):
        if hp[t] >= 0:
            rooms_p[hp[t]] += rooms[t]
    alias = getattr(pmod, 'MOTS_ALIAS', {})
    gpr = np.array([mots[alias.get(pth[hp[t]], pth[hp[t]])] / rooms_p[hp[t]] if hp[t] >= 0 and rooms_p[hp[t]] > 0 else 0.0 for t in range(len(hp))])

    # ---- per centre and radius
    rec = {}
    newv = {ds: {r: {} for r in RADII} for ds in NEW}
    near_all = {}
    for vid in ids:
        v = vrows[vid]
        reach = Reach(v, world, regions)
        mh = reach.measure(pts['hotel']); mo = reach.measure(pts['office']); mr = reach.measure(pts['restaurant'])
        mg = reach.measure(pts['grocery']); mc = reach.measure(condo)
        out_r = {}
        for ri, R in enumerate(RADII):
            # the new datasets
            X = {}
            for ds in NEW:   # the bundle's counts under the rule (results/places_all.json)
                b = bundle_ring(vid, ds)
                e = [int(b['n'][ri]), [int(x) for x in b['sub'][ri][:len(pts[ds].kinds)]]]
                if len(e[1]) != len(pts[ds].kinds):
                    fail(f'{vid} {ds}: {len(e[1])} kinds in the bundle, {len(pts[ds].kinds)} in the point set')
                if ds == 'housingestate':
                    e.append(int(b['m'][ri]))
                X[ds] = e
                newv[ds][R][vid] = e[0]
            # attributes
            hotel = {'rooms_by_tier': [0, 0, 0, 0], 'places_by_tier': [0, 0, 0, 0], 'rooms_by_group': Counter(), 'meet': 0,
                     'median': None, 'n_priced': 0, 'rooms_budget': 0, 'places_budget': 0, 'gst': 0.0}
            idx, d = mh
            sel = idx[d <= R]
            prices = []
            for j in sel:
                pr, rm = H.extra['price'][j], H.meas[j] or 0
                grp = H.kinds[int(H.sub[j])] if 0 <= int(H.sub[j]) < len(H.kinds) else 'other'
                hotel['rooms_by_group'][grp] += rm
                hotel['meet'] += H.extra['meet'][j]
                hotel['gst'] += rm * gpr[j]
                if pr is None:
                    continue
                prices.append(pr)
                t = sum(1 for c in TIERS if pr >= c)
                hotel['rooms_by_tier'][t] += rm
                hotel['places_by_tier'][t] += 1
                if t == 0 or grp in ('guesthouse', 'homestay'):
                    hotel['rooms_budget'] += rm
                    hotel['places_budget'] += 1
            hotel['n_priced'] = len(prices)
            hotel['median'] = median(prices)
            idx, d = mo
            rents = [pts['office'].extra['rent'][j] for j in idx[d <= R] if pts['office'].extra['rent'][j]]
            office = {'rent': median(rents), 'n_rent': len(rents)}
            idx, d = mr
            rest = {'priced': 0, 'over300': 0}
            for j in idx[d <= R]:
                b = pts['restaurant'].extra['bucket'][j]
                if b < 5:
                    rest['priced'] += 1
                    rest['over300'] += b >= 2
            idx, d = mg
            grocery = {'up': 0, 'mass': 0, 'value': 0, 'big': 0, 'up_big': 0}
            for j in idx[d <= R]:
                grocery[pts['grocery'].extra['tier'][j]] += 1
                if pts['grocery'].extra['type'][j] in ('SUPERMARKET', 'HYPERMARKET', 'WHOLESALE'):
                    grocery['big'] += 1
                    grocery['up_big'] += pts['grocery'].extra['tier'][j] == 'up'
            idx, d = mc
            ci = idx[d <= R]
            cp = [condo.extra['p50'][j] for j in ci if condo.extra['p50'][j]]
            near = {'hotel': hotel, 'office': office, 'rest': rest, 'grocery': grocery, 'condo': {'n': int(len(ci)), 'p50': median(cp)}}

            # counts the rules read: the published rings (under the rule), else the new datasets
            def k(ds, _ri=ri, _X=X):
                for lid, cid in RING_AS.items():
                    if cid == ds:
                        r = ring_of(vid, lid)
                        return int(r['n'][_ri]) if r else 0
                if ds in _X:
                    return _X[ds][0]
                return 0

            def kb(ds, kind, _ri=ri, _X=X):
                for lid, cid in RING_AS.items():
                    if cid == ds:
                        r = ring_of(vid, lid)
                        if not r or not r.get('sub'):
                            return 0
                        ks = sub_ids.get(lid, [])
                        return int(r['sub'][_ri][ks.index(kind)]) if kind in ks else 0
                if ds in _X:
                    ks = pts[ds].kinds
                    return _X[ds][1][ks.index(kind)] if kind in ks else 0
                return 0

            def km(ds, _ri=ri, _X=X):
                for lid, cid in RING_AS.items():
                    if cid == ds:
                        r = ring_of(vid, lid)
                        return float(r['m'][_ri]) if r and r.get('m') else 0.0
                if ds == 'housingestate':
                    return float(_X[ds][2])
                return 0.0

            w = work.get(vid) or {}
            wx = (cross.get(vid) or {}).get('work') or {}
            wv = (wx.get('w') or w.get('w') or [[None, None]] * 3)[ri]
            off = [int(wv[0] or 0), int(wv[1] or 0)]
            stu_n = 0
            sch = ring_of(vid, 'school')
            peo = {'off': off, 'gov': int(km('governmentoffice')), 'fac': int(km('factory')), 'stu': int(km('school')), 'stuN': int(sch['n'][ri]) if sch else stu_n}
            rx = (cross.get(vid) or {}).get('res') or {}
            res_n = (rx.get('n') or (resid.get(vid) or {}).get('n') or [None] * 3)[ri]
            com = peo['stu'] + peo['fac'] + peo['gov'] + off[0]
            sc = [None if res_n is None else int(round(res_n)), int(round(hotel['gst'])) if k('hotel') else 0, int(com)]
            out_r[R] = {'X': X, 'near': near, 'pe': personas(k, kb, km, near, peo), 'sc': sc,
                        'K': {'k': k, 'kb': kb}, 'lux': k('luxurybrands'), 'school': {s: kb('school', s) for s in ('public', 'local', 'private', 'international')}}
        rec[vid] = out_r
        # nearest record of each new dataset (as data/locale facts' near): the bundle's, under the rule
        near_all[vid] = {ds: bundle_ring(vid, ds).get('near') for ds in NEW}

    # ---- ranks of the new datasets: mid-rank among the reference [all, type], whole percentiles as data/locale
    pct = {}
    for ds in NEW:
        for R in RADII:
            allv = [newv[ds][R][i] for i in ref]
            byg = {g: [newv[ds][R][i] for i in ref if group[i] == g] for g in LOCALE_GROUPS}
            for vid in ids:
                x = newv[ds][R][vid]
                pa = round(mid_pct(x, allv))
                pg = round(mid_pct(x, byg[group[vid]])) if byg[group[vid]] else None
                pct.setdefault(vid, {}).setdefault(ds, [[None] * 3, [None] * 3])
                pct[vid][ds][0][RADII.index(R)] = pa
                pct[vid][ds][1][RADII.index(R)] = pg

    # ---- price readings and level
    def reading(vid, R):
        n = rec[vid][R]['near']
        out = {}
        if n['hotel']['n_priced'] >= PRICE_MIN['hotel']:
            out['hotel'] = (n['hotel']['median'], n['hotel']['n_priced'])
        if n['condo']['n'] >= PRICE_MIN['condo'] and n['condo']['p50'] is not None:
            out['condo'] = (n['condo']['p50'], n['condo']['n'])
        if n['rest']['priced'] >= PRICE_MIN['rest']:
            out['rest'] = (round(100 * n['rest']['over300'] / n['rest']['priced'], 1), n['rest']['priced'])
        if n['office']['n_rent'] >= PRICE_MIN['office']:
            out['office'] = (n['office']['rent'], n['office']['n_rent'])
        s = rec[vid][R]['school']
        formal = sum(s.values())
        if formal >= PRICE_MIN['school']:
            out['school'] = (round(100 * (s['private'] + s['international']) / formal, 1), formal)
        if n['grocery']['big'] >= PRICE_MIN['grocery']:
            out['grocery'] = (round(100 * n['grocery']['up_big'] / n['grocery']['big'], 1), n['grocery']['big'])
        out['lux'] = (rec[vid][R]['lux'], rec[vid][R]['lux'])
        return out

    price = {vid: {} for vid in ids}
    price_pool = {}
    for R in RADII:
        rd = {vid: reading(vid, R) for vid in ids}
        pool = {c: [rd[i][c][0] for i in ref if c in rd[i]] for c in PRICE_ORDER}
        price_pool[R] = {c: len(pool[c]) for c in PRICE_ORDER}
        for vid in ids:
            comp = {}
            for c, (val, cnt) in rd[vid].items():
                if c == 'lux' and val == 0:
                    continue   # luxury points read only where a centre has some (a zero says nothing of price)
                comp[c] = [round(val, 1) if isinstance(val, float) else val, cnt, round(mid_pct(val, pool[c]), 1)]
            known = [x[2] for x in comp.values()]
            lv = round(sum(known) / len(known), 1) if len(known) >= PRICE_LEVEL_MIN else None
            price[vid][R] = {'lv': lv, 'c': {c: comp[c] for c in PRICE_ORDER if c in comp}}

    # ---- who stands out: each profile ranked among the reference centres where its rule holds (per radius)
    picks = {vid: {} for vid in ids}
    held = {}
    for R in RADII:
        strength, cnt = defaultdict(list), Counter()
        for i in ref:
            for grp, lst in rec[i][R]['pe'].items():
                for pid, st, _f in lst:
                    strength[POOL.get(pid, pid)].append(st)
                    cnt[pid] += 1
        held[R] = dict(sorted(cnt.items()))
        for vid in ids:
            g_out = {}
            K = rec[vid][R]['K']
            for grp in ('res', 'gst', 'com'):
                lst = []
                for pid, st, fx in rec[vid][R]['pe'].get(grp, []):
                    pool_ = strength.get(POOL.get(pid, pid)) or [st]
                    uses = []
                    for ds_, kind in USES.get(pid, []):
                        if ds_ == 'restaurant' and not K['k']('restaurant'):
                            ds_ = 'chain'      # (0.29.0) where the map of restaurants does not reach
                        val = K['k'](ds_) if kind is None else K['kb'](ds_, kind)
                        if val:
                            uses.append([ds_, kind, int(val)])
                    lst.append([pid, round(mid_pct(st, pool_), 1), fx, uses[:USES_SHOWN]])
                lst.sort(key=lambda x: (-x[1], x[0]))
                if len(lst) > 1 and grp in LEAD_ORDER:
                    near_top = [x for x in lst if x[1] >= lst[0][1] - LEAD_TIE]
                    lead = min(near_top, key=lambda x: LEAD_ORDER[grp].index(x[0]))
                    lst = [lead] + [x for x in lst if x is not lead]
                if lst:
                    g_out[grp] = lst[:PERSONAS_KEPT]
            picks[vid][R] = g_out

    # ---- likeness: mix (every counted dataset), scale (three groups), price level; centres more than 5 km away and
    # not of the same family
    ring_ids = [ds for g in lmeta['ringGroups'] for ds in g['datasets']]
    fam = {}
    for vid in ids:
        r = vrows[vid]
        fam[vid] = {vid, *(r.get('children') or []), *([r['parentId']] if r.get('parentId') else [])}
    lon = np.array([vrows[i]['lon'] for i in ids]); lat = np.array([vrows[i]['lat'] for i in ids])
    sim = {vid: {} for vid in ids}
    for R in RADII:
        ri = RADII.index(R)
        cnt = {vid: {} for vid in ids}
        for vid in ids:
            for ds in ring_ids:
                r = ring_of(vid, ds)
                if r is not None:
                    cnt[vid][ds] = r['n'][ri]
            for ds in NEW:
                cnt[vid][ds] = rec[vid][R]['X'][ds][0]
        allds = sorted({d for c in cnt.values() for d in c})
        mean = {d: sum(math.log1p(cnt[i][d]) for i in ids if d in cnt[i]) / max(1, sum(1 for i in ids if d in cnt[i])) for d in allds}
        vec = {i: {d: math.log1p(c) - mean[d] for d, c in cnt[i].items()} for i in ids}

        def mix(a_, b_):
            A, B = vec[a_], vec[b_]
            shared = [d for d in A if d in B]
            if len(shared) < SIM_MIN_SHARED:
                return None
            both = sum(1 for d in shared if cnt[a_][d] > 0 and cnt[b_][d] > 0)
            dot = sum(A[d] * B[d] for d in shared)
            na, nb_ = math.sqrt(sum(A[d] ** 2 for d in shared)), math.sqrt(sum(B[d] ** 2 for d in shared))
            if not na or not nb_ or both < SIM_MIN_BOTH:
                return None
            return dot / (na * nb_)

        def scale_like(a_, b_):
            dd = [abs(math.log10(1 + x) - math.log10(1 + y)) for x, y in zip(rec[a_][R]['sc'], rec[b_][R]['sc']) if x is not None and y is not None]
            return None if not dd else max(0.0, 1 - (sum(dd) / len(dd)) / SCALE_SPAN)

        def price_like(a_, b_):
            x, y = price[a_][R]['lv'], price[b_][R]['lv']
            return None if x is None or y is None else max(0.0, 1 - abs(x - y) / PRICE_SPAN)

        for t, vid in enumerate(ids):
            dist = hav(lon[t], lat[t], lon, lat)
            cand = []
            for u, j in enumerate(ids):
                if j in fam[vid] or vid in fam[j] or dist[u] <= max(ALIKE_AWAY_M, 2 * R):
                    continue
                if vrows[j].get('status') != 'supply':
                    continue      # a centre that closed is nobody's likeness
                m = mix(vid, j)
                if m is None or m <= 0:
                    continue
                s_ = scale_like(vid, j)
                if s_ is None:
                    continue
                p_ = price_like(vid, j)
                parts = [m, s_] + ([p_] if p_ is not None else [])
                if min(parts) <= 0:
                    continue
                allv = math.exp(sum(math.log(x) for x in parts) / len(parts))
                if allv < SIM_FLOOR:
                    continue
                cand.append((allv, j, m, s_, p_, float(dist[u])))
            cand.sort(key=lambda x: (-x[0], x[1]))
            # each with the other's own figures at the radius (people, price level), so the page needs no other shard
            sim[vid][R] = [[j, round(av, 3), round(m, 3), round(s_, 3), None if p_ is None else round(p_, 3), int(round(dd / 1000)), rec[j][R]['sc'], price[j][R]['lv']]
                           for av, j, m, s_, p_, dd in cand[:SIM_KEEP]]

    # ---- write
    out_rows = {}
    for vid in ids:
        rr = {}
        for R in RADII:
            X = rec[vid][R]['X']
            rr[str(R)] = {'x': {ds: X[ds] for ds in NEW}, 'pr': price[vid][R], 'pe': picks[vid][R], 'sc': rec[vid][R]['sc'], 'sim': sim[vid][R]}
        out_rows[vid] = {'r': rr, 'p': pct[vid], 'near': near_all[vid]}

    def ds_meta(ds):
        P = pts[ds]
        if ds in OSM_SETS:   # (0.15.0) OpenStreetMap as Commercial District reads it: never a register's own point
            m = reg_meta[ds]['meta']
            return {'th': m['th'], 'en': m['en'], 'short': NEW[ds]['short'], 'unit': m['unit'], 'group': NEW[ds]['group'], 'icon': NEW[ds]['icon'],
                    'source': ['OpenStreetMap', 'OpenStreetMap'], 'sourceRef': m.get('source') or m.get('tab'), 'sourceKind': 'osm',
                    'rule': [m['ruleTh'], m['ruleEn']], 'eligible': m['records'], 'located': m['placed'],
                    'unlocatedByProvince': {}, 'subgroups': [[g['id'], g['th'], g['en']] for g in reg_meta[ds]['groups']],
                    'date': '2026-11-24', 'osmSha256': m.get('osmSha256'), 'license': 'ODbL 1.0, © OpenStreetMap contributors',
                    'registry': m.get('registry'), 'registryMatched': m.get('registryMatched'),
                    **({'parks': m.get('parks')} if ds == 'park' else {})}
        if ds in REGISTERS:
            R = reg_meta[ds]
            m = R['meta']
            unp = Counter()
            for th, nn in (R.get('unplaced') or {}).items():
                t = re.sub(r'^(จังหวัด|จ\.)\s*', '', (th or '').strip())
                if t in ('กรุงเทพฯ', 'กทม.', 'กทม', 'กรุงเทพ'):
                    t = 'กรุงเทพมหานคร'
                unp[code_of_th.get(t, '-')] += nn
            return {'th': m['th'], 'en': m['en'], 'short': NEW[ds]['short'], 'unit': m['unit'], 'group': NEW[ds]['group'], 'icon': NEW[ds]['icon'],
                    'source': ['ทะเบียนวิจัย CityMETER', 'CityMETER research register'], 'sourceRef': REGISTRY_NAME[ds], 'sourceKind': 'research_master',
                    'rule': [m['ruleTh'], m['ruleEn']], 'eligible': m['records'], 'located': m['placed'], 'placedBy': m['placedBy'],
                    'unlocatedByProvince': dict(sorted((k_, v_) for k_, v_ in unp.items() if k_ != '-')),
                    'subgroups': [[g['id'], g['th'], g['en']] for g in R['groups']], 'date': m['builtOn'], 'exportSha256': m['exportSha256']}
        s = src[ds]
        sg = s['subgroups']
        if ds not in ('tourism', 'housingestate'):   # (0.29.0) a shop demo, the places to learn or the chains: its own words, count rule and page
            th_, en_, uth, uen = s['names']
            sc_ = s['scope']
            unp = Counter()
            for th, nn in (sc_.get('unplaced') or {}).items():
                t = re.sub(r'^(จังหวัด|จ\.)\s*', '', (th or '').strip())
                t = 'กรุงเทพมหานคร' if t in ('กรุงเทพฯ', 'กทม.', 'กทม', 'กรุงเทพ') else t
                unp[t if t in pcode else code_of_th.get(t, '-')] += nn
            dd = s['dates'] or {}
            name_ = PAGE_NAME[ds]
            return {'th': th_, 'en': en_, 'short': NEW[ds]['short'], 'unit': [uth, uen], 'group': NEW[ds]['group'], 'icon': NEW[ds]['icon'],
                    'source': [f'CityMETER {name_}', f'CityMETER {name_}'], 'sourceRef': s['file'], 'sourceKind': 'demo', 'link': f"https://citymeter.pages.dev/{s['path']}/",
                    **({'registry': f'research.TH.{STANDS_FOR[ds]}'} if ds in STANDS_FOR else {}),
                    'rule': [sc_['th'], sc_['en']], 'eligible': sc_['records'], 'located': len(P.lon), 'placedBy': sc_.get('placedBy'),
                    'unlocatedByProvince': dict(sorted((k_, v_) for k_, v_ in unp.items() if k_ != '-')),
                    'subgroups': [[g['id'], g['th'], g['en']] for g in sg], 'date': dd.get('checkedOn') or dd.get('readOn') or dd.get('asOf'), 'fileSha256': s['sha256']}
        unit = {'tourism': ['แห่ง', 'attractions'], 'housingestate': ['ใบอนุญาต', 'permits']}[ds]
        name = {'tourism': ['แหล่งท่องเที่ยว', 'Attractions'], 'housingestate': ['บ้านจัดสรร (ใบอนุญาตจัดสรรที่ดิน)', 'Housing estates (land-allocation permits)']}[ds]
        demo = {'tourism': 'CityMETER Tourist Destination', 'housingestate': 'CityMETER Housing Estate'}[ds]
        dd = s['dates'] or {}
        mm = s['measure']
        return {'th': name[0], 'en': name[1], 'short': NEW[ds]['short'], 'unit': unit, 'group': NEW[ds]['group'], 'icon': NEW[ds]['icon'],
                'source': [demo, demo], 'sourceRef': s['file'], 'sourceKind': 'demo', 'eligible': s['records'], 'located': len(P.lon),
                'subgroups': [[g['id'], g['th'], g['en']] for g in sg], 'date': dd.get('checkedOn') or dd.get('readOn'), 'fileSha256': s['sha256'],
                'measure': [mm['id'], mm['th'], mm['en'], mm.get('noteTh', ''), mm.get('noteEn', '')] if mm else None}

    meta = {
        'schema': SCHEMA, 'release': RELEASE, 'builtOn': a.built_on, 'radii': list(RADII), 'defaultRadius': 3000, 'shards': SHARDS,
        'hash': 'FNV-1a 32-bit of the UTF-8 venue id modulo shards, two digits (same function as data/locale/facts)',
        'venues': len(ids), 'reference': {'n': len(ref), 'release': lmeta['reference'].get('release'), 'note': 'the reference set of data/locale (meta.reference)'},
        'universes': {g: lmeta['universes'][g]['n'] for g in ('all', *LOCALE_GROUPS)},
        'rule': {'th': 'ฝั่งเดียวกับศูนย์วัดเส้นตรง อีกฝั่งแม่น้ำวัดผ่านทางข้าม (ไม่นับเรือข้ามฟาก) ทีละรายการ ตามชุดไฟล์ข้ามแม่น้ำ v3',
                 'en': 'on the centre’s bank a straight line; across a river through the crossings (ferries not counted), record by record, as the crossing bundle measures it'},
        'datasets': {ds: ds_meta(ds) for ds in NEW},
        'order': list(NEW),
        'price': {'order': list(PRICE_ORDER), 'min': PRICE_MIN, 'levelMin': PRICE_LEVEL_MIN, 'pool': {str(R): price_pool[R] for R in RADII},
                  'upmarket': sorted(UPMARKET), 'tiers': list(TIERS)},
        'personas': {str(R): held[R] for R in RADII}, 'pools': POOL, 'lead': {'tie': LEAD_TIE, 'order': {g: list(v) for g, v in LEAD_ORDER.items()}},
        'communityCondoMax': COMMUNITY_CONDO_MAX, 'condoUpper': CONDO_UPPER, 'officePrime': OFFICE_PRIME,
        'uses': {k_: [list(x) for x in v] for k_, v in USES.items()},
        'sim': {'keep': SIM_KEEP, 'minShared': SIM_MIN_SHARED, 'minBoth': SIM_MIN_BOTH, 'scaleSpan': SCALE_SPAN, 'priceSpan': PRICE_SPAN, 'awayM': ALIKE_AWAY_M, 'floor': SIM_FLOOR,
                'rule': 'geometric mean of mix (cosine of centred log1p counts of every counted dataset at the radius), scale (residents, guests a year, people who come to work and study at the radius, log10) and price level; centres more than 5 km away, not of the same family'},
        'scale': {'res': 'data/residents (under the crossing rule of data/crossing)',
                  'gst': {'th': 'ผู้เข้าพักต่อปี (แบบจำลอง) = ห้องที่บันทึก × ผู้เข้าพักของจังหวัด ÷ ห้องที่บันทึกของจังหวัด', 'en': 'guests a year (model) = recorded rooms × the province’s guests ÷ the province’s recorded rooms',
                          'source': getattr(pmod, 'MOTS_SOURCE', None), 'sha256': sha256_file(os.path.join(a.cd, pmod.MOTS_FILE))},
                  'com': {'th': 'คนมาทำงานและเรียน อย่างน้อย = นักเรียน + คนงานโรงงานตามทะเบียน + บุคลากรรัฐที่บันทึก + ค่าต่ำของคนทำงานในสำนักงาน (แบบจำลอง)',
                          'en': 'people who come to work and study, at least = pupils + registered factory workers + recorded government staff + the low end of the office model'}},
        'sources': {'locale': lmeta['release']['id'], 'crossing': json.load(open(os.path.join(repo, 'data', 'crossing', 'meta.json'), encoding='utf-8')).get('release'),
                    'commercialdistrict': cd_commit, 'condo': json.load(open(os.path.join(a.cd, 'data', 'condo', 'index.json'), encoding='utf-8')).get('checkedOn'),
                    'demos': {ds: {'file': src[ds]['file'], 'sha256': src[ds]['sha256']} for ds in src},
                    'registers': {ds: {'registry': REGISTRY_NAME[ds], 'exportSha256': reg_meta[ds]['meta']['exportSha256'], 'builtOn': reg_meta[ds]['meta']['builtOn']} for ds in REGISTERS},
                    'osm': {ds: {'osmSha256': reg_meta[ds]['meta'].get('osmSha256'), 'records': reg_meta[ds]['meta'].get('records')} for ds in OSM_SETS},
                    'bundle': {'name': os.path.basename(os.path.normpath(a.bundle)), 'placesAll': sums.get('results/places_all.json'),
                               'regions': sums.get('scripts/barrier/regions.py'), 'crossings': len(world.cross), 'kinds': 'no-ferry'}},
    }
    # the rule recounted record by record on four demo datasets: this script's reading must equal the bundle's
    meta['crossing'] = crossing_check(ids, vrows, PA, pts, src, world, regions)

    os.makedirs(out_dir, exist_ok=True)
    for f in glob.glob(os.path.join(out_dir, '*.json')):
        os.remove(f)
    by = defaultdict(dict)
    for vid in ids:
        by[shard_of(vid)][vid] = out_rows[vid]
    for s in range(SHARDS):
        with open(os.path.join(out_dir, f'{s:02d}.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'venues': dict(sorted(by.get(s, {}).items()))}, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
    with open(os.path.join(out_dir, 'meta.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    lv = sum(1 for vid in ids if price[vid][3000]['lv'] is not None)
    print(f'data/profile: {len(ids)} centres · price level at 3 km for {lv} · personas at 3 km {held[3000]}', file=sys.stderr)


def crossing_check(ids, vrows, PA, pts, src, world, regions):
    """Recount hotel, restaurants, grocery and office under the rule with this script's Reach and compare with the bundle's
    counts at every river centre and radius: they must be equal (the same distances), else the build stops."""
    checks = {'hotel': 'hotel', 'restaurants': 'restaurant', 'grocery': 'grocery', 'office': 'office'}
    out = {}
    river = [vid for vid in ids if 'cells' in PA[vid]]
    for lid, cid in checks.items():
        P = pts[cid]
        same = 0
        for vid in river:
            _idx, d = Reach(vrows[vid], world, regions).measure(P)
            got = [int((d <= R).sum()) for R in RADII]
            want = PA[vid]['ring'][lid]['v']['n']
            if got != list(want):
                fail(f'{vid} {lid}: {got} under the rule here, the bundle says {want}')
            same += 1
        out[lid] = {'centres': len(river), 'equal': same, 'file': src[cid]['file']}
    return out


if __name__ == '__main__':
    main()
