#!/usr/bin/env python3
"""Logos for every shop whose brand already has a verified logo in the CityMETER demo family (D64, owner 2026-11-24).

  python3 -I scripts/attach-family-logos.py --family <dir holding the demo checkouts> --checked-on YYYY-MM-DD \
      [--research <dir holding the checkouts of the research-dataset demos>] [--research-files N]

At the owner's request of 2026-11-24.

Why logos were missing: a shop got a logo only when its own dataset id was in this repository's
assets/tenant-logos-manifest.json, which held 22 of the 563 restaurant files of CityMETER · Restaurants, none of Hobby,
Optical or Pharmacy, and a centre-directory entry got one only when the Research Master had linked its row to a brand id.
After You, Auntie Anne's, BreadTalk, Mister Donut and Starbucks at Terminal 21 Asok had verified logos in the family and
showed the shop symbol.

What this writes, beside the bound lists and never inside them (data/tenants/, data/directory/, the logo manifest and their
receipts stay byte-identical):
  data/logo-links/NN.json            32 shards, the FNV-1a shard of the venue id (as data/tenants/): per venue the shop item
                                     id → [logo key, basis], and the logo records the shard uses
  data/logo-links/build-report.json  the pool (demo, commit, files), the bound inputs, counts by basis and dataset, what is
                                     still without a logo and why
  assets/tenant-logos/<sha20>.<ext>  the files the links use, bytes as the source demo shipped them (SHA-256 checked)
The rule is the kit's (scripts/logo-kit/citymeter_logos.py): own id → the same id in another dataset → a name the research
sheets confirmed → one fixed rewrite (bilingual pair, legal suffix, store or food word, bank word); two different files =
no logo; a retailer marked suppressManufacturerLogo never takes the brand's logo. A shop that already has a logo keeps it.
Run it after every rebuild of data/tenants/ or data/directory/ — tests/logo-links.test.js fails while the bound hashes
differ.

--research (0.22.0, at the owner's request of 2026-12-25): the fifteen demos of single research datasets (Apparel, Bank, …
RESEARCH_DEMOS) each ship the marks of their own brand register as one sprite. A shop the family pool leaves without a logo
asks them next, by the same rule of the kit. Used are the brand's own marks only (role `brand`: never a shared chain banner, a
parent's or a historical mark), the embedded bytes as the demo shipped them, when their SHA-256 equals the record's
renditionSHA256 — the demo scaled the register's file to at most 160 px, nothing else. Every file counts twice in the portal
that serves the demos, so at most --research-files of them are used: those that serve the most shop entries first, brand
listings before directory entries. The rest show their name, and the report says how many (notAttached.fileBudget).
"""
import argparse
import collections
import base64
import hashlib
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts' / 'logo-kit'))
import citymeter_logos as kit  # noqa: E402

SHARDS = 32
DIRECTORY = 'research.TH.shopping_directory'
EXT = {'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif'}
BASIS_ORDER = ('own', 'same-id', 'label', 'bilingual', 'legal', 'descriptor', 'bank')
RESEARCH_DEMOS = {
    'sportstores': 'research.TH.sport', 'apparel': 'research.TH.apparel', 'furniture': 'research.TH.furniture', 'pet': 'research.TH.pet',
    'massagespa': 'research.TH.massage_spa', 'salonbarber': 'research.TH.salon_barber', 'nail': 'research.TH.nail', 'beautystores': 'research.TH.beauty',
    'beautyclinic': 'research.TH.beauty_clinic', 'playground': 'research.TH.playground', 'carservice': 'research.TH.car_service',
    'cinematheatre': 'research.TH.cinema_theatre', 'hobbystores': 'research.TH.hobby', 'goldshops': 'research.TH.gold', 'bank': 'research.TH.bank',
}


def shard_bytes(folder):
    return [(ROOT / 'data' / folder / f'{n:02d}.json').read_bytes() for n in range(SHARDS)]


def research_pool(root):
    """The brands' own marks in the sprites of the research-dataset demos, as a pool of the same kit."""
    pool = kit.Pool()
    for repo, dataset in RESEARCH_DEMOS.items():
        record = kit._json(root, repo, 'data/brand-logos.json')
        if not record:
            sys.exit(f'--research has no {repo}/data/brand-logos.json')
        symbols = {}
        for sprite in record['meta']['sprites']:
            path = os.path.join(root, repo, sprite['url'])
            if kit.sha256_file(path) != sprite['sha256']:
                sys.exit(f'{repo}: {sprite["url"]} is not the sprite its record names')
            symbols.update(re.findall(r'<symbol id="([^"]+)"[^>]*>(.*?)</symbol>', Path(path).read_text(encoding='utf-8'), re.S))
        for brand in record['brands']:
            if brand.get('role') != 'brand':
                continue
            images = re.findall(r'<image[^>]*href="data:([^;"]+);base64,([^"]+)"', symbols.get(brand['spriteId'], ''))
            if len(images) != 1:
                pool.issues.append({'repo': repo, 'path': brand['spriteId'], 'reason': 'symbol without one embedded image'})
                continue
            pool.add(repo, root, dataset, brand['id'], brand.get('name'), data=base64.b64decode(images[0][1], validate=True),
                     expect=brand['renditionSHA256'], meta={**brand, 'mime': images[0][0]}, derived=f'{brand["file"]}#{brand["spriteId"]}')
    return pool


def withhold(pool):
    """Take the pictures that show contact data (scripts/withheld-logos.json) out of a pool; the shop shows its name."""
    record = json.loads(Path(__file__).with_name('withheld-logos.json').read_text(encoding='utf-8'))
    out = {h for f in record['files'] for h in f['sha256']} & set(pool.files)
    for digest in out:
        del pool.files[digest]
    for table in (pool.keys, pool.ids):
        for key, digests in table.items():
            table[key] = [d for d in digests if d not in out]
    for name, digests in pool.names.items():
        pool.names[name] = digests - out
    return len(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--family', required=True, help='directory holding the demo checkouts (restaurant, fitness, hotel, …)')
    ap.add_argument('--checked-on', required=True)
    ap.add_argument('--research', help='directory holding the checkouts of the research-dataset demos (apparel, bank, …)')
    ap.add_argument('--research-files', type=int, default=140, help='at most this many files from them (each counts twice in the portal)')
    a = ap.parse_args()

    family = os.path.abspath(a.family)
    if Path(family, 'shoppingcenter').resolve() != ROOT:
        sys.exit(f'--family must hold this checkout as shoppingcenter/ ({ROOT})')
    pool = kit.build_pool(family)
    research = research_pool(os.path.abspath(a.research)) if a.research else kit.Pool()
    if pool.issues or research.issues:
        sys.exit(f'pool issues: {[*pool.issues, *research.issues][:5]}')
    withheld = withhold(pool) + withhold(research)

    # Names of a brand's directory entries that stand behind a roster item: the kit reads only the entries still listed.
    for brand, labels in json.loads((ROOT / 'data/directory/build-report.json').read_text()).get('linkedNames', {}).items():
        dataset, _, entity = brand.partition(':')
        digest = (pool.keys.get(f'{dataset}|{entity}') or pool.ids.get(entity) or [None])[0]
        for label in labels if digest else ():
            pool.name(f'{dataset}|{entity}', label, digest)

    roster_raw, directory_raw = shard_bytes('tenants'), shard_bytes('directory')
    links = [collections.defaultdict(dict) for _ in range(SHARDS)]
    used = [dict() for _ in range(SHARDS)]
    counts = collections.Counter()
    by_dataset = collections.defaultdict(collections.Counter)
    missing = collections.defaultdict(collections.Counter)      # dataset -> name -> items (no file anywhere)
    ambiguous = collections.Counter()
    copied, files, found = 0, {}, []

    # What each shop without a logo of its own resolves to: the family pool first, then the research-dataset demos.
    for n in range(SHARDS):
        for folder, raw in (('tenants', roster_raw[n]), ('directory', directory_raw[n])):
            for venue, body in json.loads(raw).get('venues', {}).items():
                for item in body.get('items', []):
                    dataset = item.get('dataset')
                    if item.get('logo'):
                        counts['already'] += 1
                        by_dataset[dataset]['already'] += 1
                        continue
                    if dataset == DIRECTORY:
                        ds, _, entity = (item.get('brandId') or '').partition(':')
                        names, group = [item.get('name')], ds or DIRECTORY
                    else:
                        ds, entity, group = dataset, item.get('brandId'), dataset
                        names = [item.get('brand'), item.get('displayBrand')]
                    names, suppress = [x for x in names if x], bool(item.get('suppressManufacturerLogo'))
                    digest, basis = pool.resolve(ds or None, entity or None, names, suppress=suppress)
                    source = pool
                    if basis == 'none':
                        digest, basis = research.resolve(ds or None, entity or None, names, suppress=suppress)
                        source = research
                    found.append((n, folder, venue, item['id'], names, group, source, digest, basis))

    # The marks of the research-dataset demos that fit the file budget: most shop entries first.
    serves = collections.defaultdict(lambda: [0, 0])
    for _, folder, _, _, _, _, source, digest, _ in found:
        if digest and source is research:
            serves[digest][folder != 'tenants'] += 1
    ranked = sorted(serves, key=lambda d: (-sum(serves[d]), -serves[d][0], research.files[d]['source']['repo'], d))
    fits = set(ranked[:a.research_files])

    for n, _, venue, item_id, names, group, source, digest, basis in found:
        if digest and source is research and digest not in fits:
            digest, basis = None, 'fileBudget'
        if not digest:
            counts[basis] += 1
            by_dataset[group][basis] += 1
            if basis == 'ambiguous':
                ambiguous[names[0] if names else item_id] += 1
            elif basis == 'none':
                missing[group][names[0] if names else item_id] += 1
            continue
        rec = source.files[digest]
        key = digest[:20]
        file = f'assets/tenant-logos/{key}.{EXT[rec["mime"]]}'
        if key not in files:
            target = ROOT / file
            if target.exists():
                if kit.sha256_file(target) != digest:
                    sys.exit(f'{file} exists with other bytes')
            else:
                target.write_bytes(source.read(digest))
                copied += 1
            files[key] = {'file': file, 'sha256': digest, 'mime': rec['mime'],
                          'width': rec['width'], 'height': rec['height'], 'background': rec['background'], 'source': rec['source']}
        if key not in used[n]:
            used[n][key] = {k: files[key][k] for k in ('file', 'sha256', 'mime', 'width', 'height', 'background')}
        if item_id in links[n][venue]:
            sys.exit(f'{venue}: item id {item_id} twice')
        links[n][venue][item_id] = [key, basis]
        counts[basis] += 1
        by_dataset[group][basis] += 1

    out = ROOT / 'data' / 'logo-links'
    out.mkdir(exist_ok=True)
    meta = {'schemaVersion': '1', 'kit': f'{kit.KIT} {kit.VERSION}', 'checkedOn': a.checked_on, 'shards': SHARDS,
            'rule': 'D64: own id → same id in another dataset → a name the research sheets confirmed → one fixed rewrite; '
                    'two different files give none; a shop that has a logo keeps it'}
    for n in range(SHARDS):
        body = {'meta': meta, 'logos': dict(sorted(used[n].items())),
                'venues': {v: dict(sorted(items.items())) for v, items in sorted(links[n].items())}}
        (out / f'{n:02d}.json').write_text(json.dumps(body, ensure_ascii=False, separators=(',', ':')) + '\n')

    added = sum(counts[b] for b in BASIS_ORDER)
    report = {
        'meta': meta,
        'inputs': {
            'rosterSha256': hashlib.sha256(b''.join(roster_raw)).hexdigest(),
            'directorySha256': hashlib.sha256(b''.join(directory_raw)).hexdigest(),
            'logoManifestSha256': kit.sha256_file(ROOT / 'assets' / 'tenant-logos-manifest.json'),
        },
        'pool': pool.summary() | {'files': len(pool.files)},
        **({'researchDemos': {**research.summary(), 'fileLimit': a.research_files, 'filesUsed': len(fits),
                              'entriesServed': sum(sum(serves[d]) for d in fits), 'filesLeftOut': len(serves) - len(fits),
                              'use': 'the brand\'s own mark as the demo of its dataset ships it (scaled to at most 160 px there), '
                                     'for a shop the family pool leaves without one'}} if a.research else {}),
        'items': sum(counts.values()),
        'withLogoBefore': counts['already'],
        'added': added,
        'withLogoAfter': counts['already'] + added,
        'byBasis': {b: counts[b] for b in BASIS_ORDER},
        'notAttached': {k: counts[k] for k in ('suppressed', 'ambiguous', 'none', *(['fileBudget'] if a.research else []))},
        'byDataset': {d: dict(sorted(c.items())) for d, c in sorted(by_dataset.items())},
        'files': len(files), 'picturesWithheld': withheld,
        'ambiguousNames': [[k, v] for k, v in ambiguous.most_common()],
        'withoutLogoTop': {d: [[k, v] for k, v in c.most_common(25)] for d, c in sorted(missing.items())},
    }
    (out / 'build-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1) + '\n')
    print(json.dumps({k: report[k] for k in ('items', 'withLogoBefore', 'added', 'withLogoAfter', 'byBasis', 'notAttached', 'files')} | {'filesCopied': copied}, ensure_ascii=False))


if __name__ == '__main__':
    main()
