#!/usr/bin/env python3
"""Fit the published directory entries to a refreshed brand roster, without the private export.

  python3 -I scripts/refresh-directory-roster.py --previous <folder with the 32 shards the directory report names> \
      --reason "…" [--brands <folder of the research masters' exports: <name>/01_BRANDS.csv>]

scripts/build-directory-listings.py shows an entry of a centre's own directory only where the brand roster does not
already show that shop, and binds the result to the 32 roster shards (rosterSha256). When the roster gains shops
(scripts/link-research-tenants.py) and the export of 18_OFFICIAL_TENANTS is not at hand, a new roster item and its
directory entry would show one shop twice. This step applies the builder's own rule (RosterNames) to the entries as
published, for the roster items the directory has not met yet, and names the new roster. A full build from the export
stays the better answer whenever the export is there.

  · An item is new to the directory when its id was not at that venue in the previous roster. An item that was there had
    its turn in the build, so it hides nothing more here.
  · A hidden entry's floor and unit are not lost: where the roster item names none, the shard keeps them for it
    (`floors`), as the builder does.
  · A hidden entry that the research sheet had linked to a brand id leaves its name in the report (`linkedNames`): the logo
    step (scripts/attach-family-logos.py) reads it, so other centres' entries of that name keep their mark.
  · An entry published as “shop” takes the role the builder has gained since (gifts, books and hobbies): by the centre's
    own category, or by a name that only a brand of the hobby dataset bears. No other role changes.
  · What this step cannot do stands in the report (`rosterRefresh`): an entry the build had hidden behind a roster item
    that has since left or moved is not in the published files, so it returns only with the next build from the export
    (`itemsGone` names those items at venues with a directory); a roster item with the same name on another floor hides
    nothing, exactly as in the build (`sameNameOnAnotherFloor` counts them).

Checks: --previous hashes to the rosterSha256 of the report · the venue core is the one the report names · shards, counts
and report agree with each other before anything is written. A second run finds nothing to do.
"""
import argparse
import collections
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from publication_filter import clean  # noqa: E402  (the last step: no contact data, no service address)

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('directory_builder', Path(__file__).with_name('build-directory-listings.py'))
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
SHARDS = builder.SHARDS


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def shards_of(folder):
    """(the 32 raw files, {venue: items}) of a roster folder."""
    raw = [(Path(folder) / f'{n:02d}.json').read_bytes() for n in range(SHARDS)]
    return raw, {vid: v['items'] for r in raw for vid, v in json.loads(r)['venues'].items()}


def entry_floor_key(entry):
    """The floor of a published entry as the build compared it: 'ชั้น L3 · ยูนิต 348' → 'l3'; a unit alone names none."""
    first = str(entry.get('unitFloor') or '').split(' · ')[0]
    return builder.floor_key(builder.floor_code(first)) if first.startswith('ชั้น ') else ''


def fit(entries, fresh, aliases):
    """(entries still shown, [(entry, roster item, how)], items that hid nothing) of one venue, for the roster items new to
    its directory."""
    names = builder.RosterNames(fresh, aliases)
    met, hidden = [names.identity(set(e['sourceObservationIds'])) for e in entries], {}
    for n, hit in enumerate(met):
        if hit:
            names.used.update(hit)
            hidden[n] = (hit[0], 'shown_by_roster_identity')
    for n, e in enumerate(entries):
        if n in hidden:
            continue
        idx = names.take(e['name'], entry_floor_key(e), {e['brandId']} if e.get('brandId') else ())
        if idx is not None:
            hidden[n] = (idx, 'shown_by_roster_name_floor')
    left = [i for k, i in enumerate(fresh) if k not in names.used]
    return ([e for n, e in enumerate(entries) if n not in hidden],
            [(entries[n], fresh[idx], how) for n, (idx, how) in sorted(hidden.items())], left)


def same_name(entries, item):
    """Whether an entry still shown has the item's name (it stands on another floor)."""
    names = builder.RosterNames([item]).slots
    return any(key in names for e in entries for key in (builder.norm(e['name']), '~' + (builder.loose(e['name']) or '~')))


def role_now(entry, datasets):
    """The builder's reading today of an entry it published as “shop”; only the role added since counts (hobby)."""
    if entry['directoryRole'] != 'shop':
        return entry['directoryRole']
    named = '|'.join(sorted(datasets.get(builder.norm(entry['name']), ())))
    return 'hobby' if builder.entry_role(entry['category'], entry['name'], [{'candidate_dataset_ids': named}]) == 'hobby' else 'shop'


def refresh(data, previous, reason, brands=None):
    folder = data / 'directory'
    report = json.loads((folder / 'build-report.json').read_text(encoding='utf-8'))
    counts = json.loads((folder / 'counts.json').read_text(encoding='utf-8'))
    published = [json.loads((folder / f'{n:02d}.json').read_text(encoding='utf-8')) for n in range(SHARDS)]
    raw_before, before = shards_of(previous)
    raw_now, now = shards_of(data / 'tenants')
    was, new = sha256(b''.join(raw_before)), sha256(b''.join(raw_now))
    if new == report['rosterSha256']:
        return None
    if was != report['rosterSha256']:
        raise SystemExit(f'--previous is not the roster the directory report names ({was[:12]} != {report["rosterSha256"][:12]})')
    if sha256((data / 'venues.json').read_bytes()) != report['venueCoreSha256']:
        raise SystemExit('the venue core changed: rebuild data/directory (scripts/build-directory-listings.py) or rebind it first')
    shown = sum(len(v['items']) for s in published for v in s['venues'].values())
    if not shown == counts['meta']['items'] == report['entries']['directoryItems']:
        raise SystemExit('shards, counts and report of data/directory disagree: rebuild it')

    # every dataset of the roster that knows a brand by exactly this name (each side of an “A / B” name)
    datasets = collections.defaultdict(set)
    for items in now.values():
        for i in items:
            for name in {i.get('displayBrand') or i.get('brand') or '', *(i.get('brand') or '').split(' / ')}:
                if builder.norm(name):
                    datasets[builder.norm(name)].add(i['dataset'])

    coverage = {c['venueId']: c for c in report['coverage']}
    how_many, rows_moved, floors_kept, other_floor, fresh_items = collections.Counter(), collections.Counter(), 0, 0, 0
    gone, roles_read = [], 0
    linked = collections.defaultdict(set, {k: set(v) for k, v in report.get('linkedNames', {}).items()})
    aliases, brand_files = builder.register_names(brands, builder.DATASET_ROLE) if brands else (collections.defaultdict(set), {})
    for brand, names in linked.items():
        aliases[brand] |= names
    for shard in published:
        for body in shard['venues'].values():
            for entry in body['items']:
                if entry.get('brandLinked'):
                    aliases[entry['brandId']].add(entry['name'])
    for shard in published:
        for vid, body in list(shard['venues'].items()):
            items = now.get(vid, [])
            known = {i['id'] for i in before.get(vid, [])}
            fresh = [i for i in items if i['id'] not in known]
            fresh_items += len(fresh)
            gone += [{'venueId': vid, 'id': i['id']} for i in before.get(vid, []) if i['id'] not in {x['id'] for x in items}]
            entries, hidden, left = fit(body['items'], fresh, aliases)
            other_floor += sum(same_name(entries, i) for i in left)
            floors = {k: v for k, v in body.get('floors', {}).items() if any(i['id'] == k and not i.get('unitFloor') for i in items)}
            for entry, item, how in hidden:
                how_many[how] += 1
                rows_moved[how] += entry['sourceObservationCount']
                if entry.get('brandLinked'):
                    linked[entry['brandId']].add(entry['name'])
                builder.keep_floor(floors, item, entry.get('unitFloor'), entry.get('sourceUrl', ''), entry['checkedOn'])
            floors_kept += len(floors)
            for entry in entries:
                role = role_now(entry, datasets)
                roles_read += role != entry['directoryRole']
                entry['directoryRole'] = role
            if vid in coverage:
                c = coverage[vid]
                c.update(shownByRoster=c['shownByRoster'] + len(hidden), directoryItems=len(entries), rosterItems=len(items),
                         shownTotal=len(items) + len(entries))
            body.update(items=entries, entries=len(entries))
            body.pop('floors', None)
            if floors:
                body['floors'] = dict(sorted(floors.items()))
            if not entries and not floors and not body.get('counters'):
                del shard['venues'][vid]
            count = {'items': len(entries), 'roles': dict(sorted(collections.Counter(e['directoryRole'] for e in entries).items()))}
            if 'counterBrands' in counts['venues'].get(vid, {}):
                count['counterBrands'] = counts['venues'][vid]['counterBrands']
            if entries or 'counterBrands' in count:
                counts['venues'][vid] = count
            else:
                counts['venues'].pop(vid, None)

    left = [e for s in published for v in s['venues'].values() for e in v['items']]
    checked = sorted(e['checkedOn'] for e in left if e['checkedOn'])
    meta = {**counts['meta'], 'items': len(left), 'venues': sum(1 for c in counts['venues'].values() if c['items']),
            'rosterFloors': floors_kept, 'checkedFrom': checked[0], 'checkedTo': checked[-1]}
    counts['meta'] = meta
    for shard in published:
        shard['meta'] = meta
    by = report['rows']['byReason']
    moved = sum(rows_moved.values())
    by['directory_item'] -= moved
    for how, n in rows_moved.items():
        by[how] = by.get(how, 0) + n
    report['rows'].update(shownAsDirectoryItems=report['rows']['shownAsDirectoryItems'] - moved,
                          alreadyShownByRoster=report['rows']['alreadyShownByRoster'] + moved)
    report['entries'].update(shownByRoster=report['entries']['shownByRoster'] + sum(how_many.values()), directoryItems=len(left))
    report['venues'] = meta['venues']
    report['rosterSha256'] = new
    report['linkedNames'] = {k: sorted(v) for k, v in sorted(linked.items())}
    report['rosterRefresh'] = {
        'on': json.loads((data / 'tenants' / 'build-report.json').read_text(encoding='utf-8')).get('sheetsReadOn', ''),
        'by': 'scripts/refresh-directory-roster.py',
        'reason': reason,
        'previousRosterSha256': was,
        **({'brandRegisters': brand_files} if brand_files else {}),
        'rosterItemsNewToTheDirectory': fresh_items,
        'entriesNowShownByRoster': dict(sorted(how_many.items())),
        'floorsKeptForRosterItems': floors_kept,
        'entriesReadAsGiftsBooksAndHobbies': roles_read,
        'sameNameOnAnotherFloor': other_floor,
        'itemsGone': sorted(gone, key=lambda g: (g['venueId'], g['id'])),
        'limits': ['Not a build from the export: the entries are the published ones, the input receipt above is unchanged.',
                   'An entry the build had hidden behind an item that is gone returns with the next build from the export.'],
    }
    return published, counts, report


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--previous', required=True, help='folder with the 32 roster shards the directory report names')
    ap.add_argument('--reason', required=True, help='why the roster changed')
    ap.add_argument('--brands', help='exports of the research masters: the other names their registers give a brand (matching only)')
    ap.add_argument('--data', default=str(ROOT / 'data'))
    a = ap.parse_args()
    data = Path(a.data)
    result = refresh(data, a.previous, a.reason, a.brands)
    if result is None:
        print('the directory report already names this roster: nothing to do')
        return
    published, counts, report = result
    folder = data / 'directory'
    for n, shard in enumerate(published):
        body = clean(shard, f'data/directory/{n:02d}.json')
        (folder / f'{n:02d}.json').write_text(json.dumps(body, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    (folder / 'counts.json').write_text(json.dumps(counts, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    (folder / 'build-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'directoryItems': report['entries']['directoryItems'], **{k: v for k, v in report['rosterRefresh'].items()
                      if k not in ('on', 'by', 'reason', 'previousRosterSha256', 'brandRegisters', 'itemsGone', 'limits')}}))


if __name__ == '__main__':
    main()
