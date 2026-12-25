#!/usr/bin/env bash
# Rebuild every public data file from a new export of the Research Master, then run the tests.
#
#   scripts/refresh-data.sh <csv-export-dir> <geometry-bundle-dir> [<logo-files-dir> ...]
#
#   <csv-export-dir>      CSV exports of the sheet tabs 01_VENUES, 09_RELATIONSHIPS, 10_VENUE_LOGOS
#                         and (optional) 13_BUILDING_LINKS — file names ending in "<tab>.csv"
#   <geometry-bundle-dir> the unzipped CityMETER-retail-venue-host-geometry bundle
#   <logo-files-dir>      folders holding logo files; a file is used only when its SHA-256 equals the
#                         sheet's logo_sha256. The logos already in assets/venue-logos/ are always kept.
#
# Reference inputs (boundary polygons and codes at pinned versions, production province/district codes, the published
# Luxury Brands data) are fetched once into .cache/ and reused. Delete .cache/reference to refetch (the address of the
# CityMETER service is read from CITYMETER_SERVICE; it stands in no file of the repository).
# Nothing here commits or publishes: read data/build-report.json, then commit and push yourself.
set -euo pipefail
cd "$(dirname "$0")/.."

EXPORT=${1:?usage: scripts/refresh-data.sh <csv-export-dir> <geometry-bundle-dir> [<logo-files-dir> ...]}
GEOMETRY=${2:?usage: scripts/refresh-data.sh <csv-export-dir> <geometry-bundle-dir> [<logo-files-dir> ...]}
shift 2

CACHE=.cache
REF=$CACHE/reference
MAPSHAPER=$CACHE/tools/node_modules/.bin/mapshaper
LUXURY=$CACHE/luxurybrands-luxury.json

[ -f "$REF/rtsd/build/districts.geojson" ] || python3 scripts/fetch-reference.py --out "$REF"
[ -x "$MAPSHAPER" ] || npm install --silent --no-save --prefix "$CACHE/tools" mapshaper@0.6.102
curl -sS --fail --max-time 120 -o "$LUXURY" https://montri-th.github.io/luxurybrands/data/luxury.json

python3 scripts/build-data.py --master "$EXPORT" --geometry "$GEOMETRY" \
  --boundaries "$REF/rtsd/build" --production "$REF/production" --mapshaper "$MAPSHAPER" --luxury "$LUXURY"

LOGOS_CSV=$(ls "$EXPORT"/*10_VENUE_LOGOS.csv | tail -1)
python3 scripts/build-venue-logos.py "$LOGOS_CSV" assets/venue-logos "$@" --sources data/venue-logos.json
python3 scripts/build-static.py

# Summary and review lists first, so a failing vocabulary gate below still shows what to classify.
python3 - <<'PY'
import json
m = json.load(open('data/venues.json'))['meta']
r = json.load(open('data/build-report.json'))
c = m['counts']
print(f"\nsnapshot {m['asOf']}: registry {c['registry']:,} · qualified {c['qualified']:,} {c['tiers']} · "
      f"countable {c['countable']:,} · supply {c['supply']:,} (located {c['locatedSupply']:,}) · "
      f"pending {c['pendingRegistry']:,} · reviewed-unconfirmed {c.get('unconfirmedRegistry', 0):,} · excluded {c['excludedRegistry']:,}")
print(f"owner rules (qualified): {c.get('ownerRules', {})}")
a = m['checks']['aha']
print(f"first finding: {a['province']} {a['districts']} {a['count']}/{a['total']}")
named = r.get('districtFromRegistryNames', [])
print(f"district from registry names (pin inside no district): {sum('refused' not in x for x in named)} placed, "
      f"{sum('refused' in x for x in named)} refused")
fallback = [v for v in r['qualificationVocabulary'] if v['rule'] == 'fallback']
roles = [v for v in r.get('countRoleVocabulary', []) if v['kind'] == 'fallback']
keyword = [t for t in r['keywordMappedTypes'] if t['qualified']]
for title, items in (('status values read by the fallback rule', fallback),
                     ('count roles of qualified rows not classified (not counted)', roles),
                     ('qualified venue types placed by keyword', keyword),
                     ('pins inside no district whose registry names gave no district', [x for x in named if 'refused' in x])):
    if items:
        print(f"REVIEW {title}:")
        for i in items:
            print('  ', i)
PY

# The shops of the research sheets (DATA_METHOD.md §45): a refresh of the published roster from their exports, then the index
# and the centres' directories fitted to it: ROSTER_EXPORTS=<dir with <dataset>/02_STORES.csv …> ROSTER_EXPORTED_ON=<date>.
# With the export of 18_OFFICIAL_TENANTS at hand, run scripts/build-directory-listings.py instead of the last line.
if [ -n "${ROSTER_EXPORTS:-}" ]; then
  BEFORE=$(mktemp -d) && cp data/tenants/[0-9][0-9].json "$BEFORE"/
  python3 -I scripts/link-research-tenants.py --exports "$ROSTER_EXPORTS" --exported-on "${ROSTER_EXPORTED_ON:?the date of the exports}" \
    ${ROSTER_CROSSWALK:+--crosswalk "$ROSTER_CROSSWALK"}
  python3 -I scripts/build-tenant-index.py
  python3 -I scripts/refresh-directory-roster.py --previous "$BEFORE" --brands "$ROSTER_EXPORTS" \
    --reason "The brand roster was refreshed from the research sheets exported on $ROSTER_EXPORTED_ON"
fi

# D66: brand logos from the research masters' logo libraries (scripts/add-library-logos.py), after
# scripts/collect-research-logos.py and before the family links:
# LIBRARY_ARGS="--master optical=<xlsx> … --files <dir> --exported-on <date> --svg-renders <dir>".
if [ -n "${LIBRARY_ARGS:-}" ]; then
  # shellcheck disable=SC2086
  python3 -I scripts/add-library-logos.py $LIBRARY_ARGS
fi

# D64 / D65: shop and centre logos the CityMETER demo family already verified (scripts/attach-family-logos.py,
# scripts/attach-family-venue-logos.py). They read the demo checkouts
# side by side: FAMILY_DIR=<folder holding shoppingcenter/, restaurant/, fitness/, …>, and the marks of the research-dataset
# demos from RESEARCH_DEMOS_DIR=<folder holding sportstores/, apparel/, bank/, …>. Without FAMILY_DIR the logo links stay as
# built, and tests/logo-links.test.js fails once data/tenants/ or data/directory/ changed.
if [ -n "${FAMILY_DIR:-}" ]; then
  python3 -I scripts/attach-family-logos.py --family "$FAMILY_DIR" ${RESEARCH_DEMOS_DIR:+--research "$RESEARCH_DEMOS_DIR"} \
    --checked-on "$(TZ=Asia/Bangkok date +%F)"
  python3 -I scripts/attach-family-venue-logos.py --family "$FAMILY_DIR" --checked-on "$(TZ=Asia/Bangkok date +%F)"
fi

# The last step (DATA_METHOD.md, contact data): nothing published carries contact data or the address of a service. The
# builders above already write through the same rule; this reads every file once more and rebinds the receipts.
python3 -I scripts/publication_filter.py

npm test
