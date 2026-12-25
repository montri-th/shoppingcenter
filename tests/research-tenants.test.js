// The refresh of the research datasets (scripts/link-research-tenants.py) on a small fixture. What is published is read
// again from its rows: it stays, moves with the sheet, or leaves for a reason the report names; the other steps' items stay
// byte for byte. New rows enter through the gate: current, official, one confirmed registry id, never a name; the review that
// this repository wrote back to the sheets counts only when it holds again. One item per BRANCH (D23, at the owner's request
// of 4 Nov 2026), and one item per shop across datasets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const script = new URL('../scripts/link-research-tenants.py', import.meta.url).pathname;
const reviewModule = new URL('../scripts/review-candidate-hosts.py', import.meta.url).pathname;
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'));
const FOLDERS = ['sport', 'apparel', 'furniture', 'pet', 'massage_spa', 'salon_barber', 'nail', 'beauty', 'beauty_clinic', 'playground', 'car_service',
  'cinema_theatre', 'hobby', 'gold', 'bank'];
const csv = rows => {
  const columns = [...new Set(['outlet_id', ...rows.flatMap(r => Object.keys(r))])];
  return [columns.join(','), ...rows.map(r => columns.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n') + '\n';
};
const REVIEWED = 'candidate_confirmed_by_citymeter_review';
const NAMED = 'dataset_source_named_host_listing';
const PARADE = 'VN-88dbfd6362e923', ONE_BANGKOK = 'SC-C0015';

const sport = (over = {}) => ({brand_name: 'Sport Brand', store_name: 'Sport Brand Centre One', segment: 'running', scope_group: 'core_extended',
  store_format: 'mono_brand_store', evidence_status: 'primary_listed', source_type: 'official_publisher_locator', source_url: 'https://brand.example/stores',
  checked_on: '2026-12-20 00:00:00', unit_floor: 'Floor 2', latitude: '13.7001', longitude: '100.5001', outlet_id: 'OUT-1', brand_id: 'BR-1',
  operating_status: 'source_listed_not_field_verified', common_retail_venue_ids: 'V1', common_retail_venue_link_status: 'named_host_evidence_not_field_verified',
  host_join_method: 'source_named_host_unique_registry_match', record_role: 'retail_banner', record_count_status: 'active_source_candidate', count_level: 'R3', ...over});
const apparel = (over = {}) => ({brand_name: 'Shop A', store_name: 'Shop A Centre Two', segment: 'womenswear', scope_group: 'core_extended', store_format: 'brand_shop',
  evidence_status: 'official_brand_locator', source_url: 'https://shop-a.example/stores', checked_on: '2026-12-20', unit_floor: `1st Floor · ${['02', '1234567'].join('-')}`,
  outlet_id: 'OUT-A1', brand_id: 'BR-A', operating_status: 'source_listed', common_retail_venue_ids: 'V2', common_retail_venue_link_status: 'source_named_host_not_field_verified',
  host_join_method: 'source_exact_named_host_registry_alias', record_role: 'retail_banner', count_level: 'R4', ...over});
const furniture = (over = {}) => ({brand_name: 'Chair Shop', store_name: 'Chair Shop Centre One', segment: 'furniture', store_format: 'department_counter', counting_status: 'brand_counter',
  operating_status: 'source_listed', evidence_status: 'primary_listed', source_type: 'official_retailer_locator', source_url: 'https://chair.example/stores', checked_on: '2026-12-20',
  outlet_id: 'POS-1', brand_id: 'FB-1', common_retail_venue_ids: 'V1', common_retail_venue_link_status: 'named_host_exact_or_curated_alias', ...over});
const hobby = (over = {}) => ({brand_name: 'หนังสือดี / Good Books', store_name: 'Good Books Centre One', segment: 'หนังสือ / มังงะ', store_format: 'fixed_retail_source_listed', count_role: 'source_pos_candidate',
  operating_status: 'source_listed', evidence_status: 'primary_listed', source_type: 'official_retailer_locator', source_url: 'https://goodbooks.example/branches?y_source=1_MTA4&nonce=ab12&page=2',
  checked_on: '2026-12-20', unit_floor: '2 | 237 ชั้น 2 ที่อยู่เลขที่ 99 ถนนพระราม 1', outlet_id: 'HOB-1', brand_id: 'HB-1', common_retail_venue_ids: 'V1',
  common_retail_venue_link_status: 'source_qualified_named_host_identity', ...over});
const carService = (over = {}) => ({brand_name: 'Quick Oil', store_name: 'Quick Oil (Centre One)', scope_group: 'owner_approved', evidence_status: 'source_listed',
  source_url: 'https://quickoil.example/branches', checked_on: '2026-12-20', outlet_id: 'C-1', brand_id: 'CB-1', operating_status: 'source_listed_not_field_verified',
  source_listing_role: 'service_branch', common_retail_venue_link_status: 'source_qualified_named_host_identity', common_retail_venue_ids: 'V1', ...over});
const bank = (over = {}) => ({brand_name: 'ธนาคารหนึ่ง', venue_name: 'สาขาเซ็นเตอร์ ทู', venue_type: 'branch', category_th: 'ธนาคาร', host_venue: 'เซ็นเตอร์ ทู', operating_status: 'listed_on_official_locator_not_field_verified',
  registry_status: 'active', evidence_status: 'official_locator', source_url: 'https://bank.example/branches', checked_on: '2026-12-19', unit_floor: 'ชั้น 3; ห้องเลขที่',
  venue_id: 'VEN-1', brand_id: 'B-1', common_retail_venue_ids: 'V2', common_retail_venue_link_status: 'linked_primary_located_in_evidence', ...over});
const cinema = (over = {}) => ({brand_name: 'Big Screen', store_name: 'Big Screen Centre Two', segment: 'commercial_cinema_chain', count_role: 'source_distinct_site_candidate', scope_group: 'owner_scope_approved',
  evidence_status: 'source_evidenced_research_record', operating_status: 'official_current_listing', source_type: 'official_cinema_detail', source_url: 'https://bigscreen.example/centre-two',
  checked_on: '2026-12-13', outlet_id: 'CIN-1', brand_id: 'CI-1', common_retail_venue_ids: 'V2', common_retail_venue_link_status: 'host_venue_linked', ...over});

/** An item as this step published it before (the fields the refresh reads). */
const item = (dataset, id, name, over = {}) => ({id: `research.TH.${dataset}:02_STORES:${id}`, name, brand: name.split(' · ')[0], brandId: 'BR-1', dataset: `research.TH.${dataset}`, branch: name.split(' · ')[1] || '',
  checkedOn: '2026-11-03', status: 'source_listed_not_field_verified', sourceRole: NAMED, sourceSha256: 'a'.repeat(64), sourceGate: 'source_named_host_unique_registry_match',
  hostIdentityStatus: 'named_host_evidence_not_field_verified', sourceArtifactKey: 'before', sourceRowKey: id, sourceUrl: 'https://brand.example/stores', sourceUrls: ['https://brand.example/stores'], ...over});
const shardOf = value => { let h = 0x811c9dc5; for (const b of Buffer.from(value)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h % 32; };   // the FNV-1a hash of build-tenant-data.py

function fixture({published = {}, rows = {}} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'shopping-research-tenants-'));
  const exports = join(dir, 'exports'), tenants = join(dir, 'tenants');
  mkdirSync(tenants);
  for (const f of FOLDERS) mkdirSync(join(exports, f), {recursive: true});
  writeFileSync(join(dir, 'venues.json'), JSON.stringify({meta: {coreFields: ['id', 'name', 'nameEn', 'lat', 'lon', 'storeCount']}, rows: [
    {id: 'V1', name: 'เซ็นเตอร์ วัน', nameEn: 'Centre One', lat: 13.7, lon: 100.5, storeCount: 1},
    {id: 'V2', name: 'เซ็นเตอร์ ทู', nameEn: 'Centre Two', lat: 13.8, lon: 100.6, storeCount: 0},
    {id: ONE_BANGKOK, name: 'วัน แบงค็อก', nameEn: 'One Bangkok', lat: 13.726, lon: 100.547, storeCount: 0},
    {id: PARADE, name: 'พาเหรด', nameEn: 'Parade', lat: 13.7262, lon: 100.5472, storeCount: 0}]}));
  const meta = {schemaVersion: '1', asOf: '2026-11-07', shards: 32};
  for (let n = 0; n < 32; n++) {
    const venues = Object.fromEntries(Object.entries(published).filter(([id]) => shardOf(id) === n).map(([id, items]) => [id, {observations: items.length, sourceObservationCount: items.length, items}]));
    writeFileSync(join(tenants, `${String(n).padStart(2, '0')}.json`), JSON.stringify({meta, venues}));
  }
  writeFileSync(join(tenants, 'build-report.json'), JSON.stringify({asOf: '2026-11-07', limits: ['Venue core rows and aggregate store counts are not rewritten by this build.'],
    linkedDatasets: {'research.TH.fitness': {kind: 'accepted_host_link'}, 'research.TH.sport': {kind: 'named_host_listing', exportedOn: '2026-11-04'}}}));
  for (const f of FOLDERS) writeFileSync(join(exports, f, f === 'bank' ? '02_VENUES.csv' : '02_STORES.csv'), csv(rows[f] || []));
  writeFileSync(join(exports, 'apparel', '17_CROSS_DATASET_LINKS.csv'), 'apparel_entity_id,entity_type,source_dataset_id,source_entity_id\nOUT-A2,outlet_candidate,research.TH.sport,OUT-1\nOUT-A9,outlet_candidate,research.TH.luxury,L-404\n');
  const run = () => execFileSync('python3', ['-I', script, '--exports', exports, '--exported-on', '2026-12-25', '--tenants', tenants,
    '--venues', join(dir, 'venues.json'), '--details', join(dir, 'none'), '--buildings', join(dir, 'none'), '--manifest', join(dir, 'none'), '--review-log', join(dir, 'review-log.csv')],
    {stdio: ['ignore', 'pipe', 'pipe']});
  const files = () => Object.fromEntries([...Array.from({length: 32}, (_, n) => `${String(n).padStart(2, '0')}.json`), 'build-report.json'].map(f => [f, readFileSync(join(tenants, f), 'utf8')]));
  const read = () => ({report: readJSON(join(tenants, 'build-report.json')), log: readFileSync(join(dir, 'review-log.csv'), 'utf8'),
    items: Array.from({length: 32}, (_, n) => readJSON(join(tenants, `${String(n).padStart(2, '0')}.json`))).flatMap(s => Object.entries(s.venues).flatMap(([venue, v]) => v.items.map(i => ({...i, venue}))))});
  return {dir, run, read, files, done: () => rmSync(dir, {recursive: true, force: true})};
}
const by = (items, row) => items.find(i => i.sourceRowKey === row);
const strip = ({venue, ...rest}) => rest;

test('refresh: a published item stays, moves with its sheet or leaves for a reason; the other steps’ items stay byte for byte', () => {
  const luxury = {id: 'research.TH.luxury:02_STORES:L1', name: 'Existing Brand · Centre One', brand: 'Existing Brand', dataset: 'research.TH.luxury',
    sourceRole: 'registry_accepted_primary', sourceUrl: 'https://existing.example/'};
  const network = {id: 'research.TH.nail:02_STORES:N-1', name: 'Nail Bar', brand: 'Nail Bar', dataset: 'research.TH.nail', sourceRole: 'official_venue_directory_reconciled_consumer_listing',
    sourceObservationIds: ['venue-observation:1'], sourceUrl: 'https://centre-one.example/directory', unitFloor: '3'};
  const camera = {id: 'research.TH.camera:02_STORES:C1', name: 'Camera Shop', brand: 'Camera Shop', dataset: 'research.TH.camera',
    sourceRole: 'registry_accepted_primary', sourceUrl: 'https://camera.example/', unitFloor: 'ชั้น 2 / ห้อง 233 หมู่ที่ 4'};
  const proof = {id: 'research.TH.sport:02_STORES:OUT-1', dataset: 'research.TH.sport', brand: 'Sport Brand', sourceRowKey: 'x', sourceRole: 'official_venue_directory_reconciled_consumer_listing',
    dedupeDisposition: 'corroborate_existing_outlet_do_not_append'};
  const f = fixture({
    published: {V1: [luxury, network, camera,
      item('sport', 'OUT-1', 'Sport Brand · Centre One', {unitFloor: 'Floor 2', corroboratingMembershipEvidence: [proof]}),
      item('sport', 'OUT-20', 'Closed Brand · Centre One', {brandId: 'BR-20'}), item('sport', 'OUT-21', 'Held Brand · Centre One', {brandId: 'BR-21'}),
      item('sport', 'OUT-22', 'Alias Brand · Centre One', {brandId: 'BR-22', sourceObservationIds: ['OUT-22', 'OUT-23'], sourceObservationCount: 2}),
      item('sport', 'OUT-24', 'Moving Brand · Centre Two', {brandId: 'BR-24'}), item('sport', 'OUT-25', 'Wrong Brand · Centre Two', {brandId: 'BR-25'}),
      item('sport', 'OUT-26', 'Open Link · Centre One', {brandId: 'BR-26'}),
      item('furniture', 'POS-1', 'Chair Shop · Centre One', {brandId: 'FB-1', displayQualifier: 'เคาน์เตอร์'})]},
    rows: {
      sport: [sport(),
        sport({outlet_id: 'OUT-20', brand_id: 'BR-20', brand_name: 'Closed Brand', operating_status: 'permanently_closed'}),
        sport({outlet_id: 'OUT-21', brand_id: 'BR-21', brand_name: 'Held Brand', count_level: 'R1'}),
        // the first row became an alias of the second one: the item is keyed to the live row
        sport({outlet_id: 'OUT-22', brand_id: 'BR-22', brand_name: 'Alias Brand', store_name: 'Alias Brand Centre One', record_count_status: 'x', operating_status: 'historical_listing'}),
        sport({outlet_id: 'OUT-23', brand_id: 'BR-22', brand_name: 'Alias Brand', store_name: 'Alias Brand Centre One'}),
        // the sheet corrected the venue
        sport({outlet_id: 'OUT-24', brand_id: 'BR-24', brand_name: 'Moving Brand', store_name: 'Moving Brand Centre Two', common_retail_venue_ids: 'V2', latitude: '', longitude: ''}),
        // the sheet still says V1, its own label names the other centre
        sport({outlet_id: 'OUT-25', brand_id: 'BR-25', brand_name: 'Wrong Brand', store_name: 'Wrong Brand Centre Two', latitude: '', longitude: ''}),
        // the sheet took its confirmation back: the item stays and the report says so
        sport({outlet_id: 'OUT-26', brand_id: 'BR-26', brand_name: 'Open Link', store_name: 'Open Link Centre One', common_retail_venue_link_status: 'candidate_requires_confirmation'})],
      furniture: [furniture()],
      // the shop the network step lists from the centre's directory: one item, the sheet's row beside it
      nail: [{outlet_id: 'NAIL-9', brand_name: 'Nail Bar', store_name: 'Nail Bar Centre One', segment: 'nail', source_observation_role: 'eligible_source_listing', operating_status: 'source_listed', scope_status: 'approved',
        evidence_status: 'official_brand', source_url: 'https://nailbar.example/branches', checked_on: '2026-12-20', unit_floor: '3', brand_id: 'NB-1', host_venue_id: 'V1', host_join_status: 'source_named_host_unique_canonical_alias'}],
    },
  });
  try {
    f.run();
    const {items, report, log} = f.read();
    const change = report.linkedDatasets['research.TH.sport'].refresh;
    assert.deepEqual(change.removed.map(r => [r.id.split(':').pop(), r.venueId, r.reason]), [['OUT-20', 'V1', 'closed'], ['OUT-21', 'V1', 'held'], ['OUT-25', 'V1', 'link_contradicted']]);
    assert.equal(change.removed[2].labelNames, 'V2', 'the label names the other centre');
    assert.deepEqual(change.moved, [{id: 'research.TH.sport:02_STORES:OUT-24', name: 'Moving Brand · Centre Two', from: 'V1', to: 'V2', why: 'venue_corrected_in_the_sheet'}]);
    assert.deepEqual(change.rekeyed, [{from: 'research.TH.sport:02_STORES:OUT-22', to: 'research.TH.sport:02_STORES:OUT-23', venueId: 'V1'}]);
    assert.deepEqual([change.before, change.kept, change.added, change.previousExportedOn], [7, 4, 0, '2026-11-04']);
    assert.deepEqual(items.filter(i => i.dataset === 'research.TH.sport').map(i => [i.sourceRowKey, i.venue]).sort(), [['OUT-1', 'V1'], ['OUT-23', 'V1'], ['OUT-24', 'V2'], ['OUT-26', 'V1']]);
    assert.deepEqual(by(items, 'OUT-23').sourceObservationIds, ['OUT-23', 'OUT-22'], 'every outlet id stays on the item');
    assert.deepEqual(by(items, 'OUT-1').corroboratingMembershipEvidence, [proof], 'evidence another step wrote stays');
    assert.deepEqual(report.linkedDatasets['research.TH.sport'].keptLinkNotConfirmed.map(x => x.id), ['research.TH.sport:02_STORES:OUT-26']);
    assert.deepEqual(report.linkedDatasets['research.TH.furniture'].keptOutsideCountRule.map(x => [x.id.split(':').pop(), x.count]), [['POS-1', 'brand_counter']]);
    assert.match(log, /OUT-25.*taken_off,link_contradicted,V2/);
    // the other steps' items: byte for byte, but for the evidence of the sheets
    assert.deepEqual(strip(items.find(i => i.id === luxury.id)), luxury);
    // … and but for the village number of the centre's address behind a unit
    assert.deepEqual(strip(items.find(i => i.id === camera.id)), {...camera, unitFloor: 'ชั้น 2 / ห้อง 233'});
    const {corroboratingMembershipEvidence: [row], ...rest} = strip(items.find(i => i.id === network.id));
    assert.deepEqual(rest, network);
    assert.deepEqual([row.sourceRowKey, row.sourceRole, row.dedupeDisposition], ['NAIL-9', NAMED, 'corroborate_existing_outlet_do_not_append']);
    assert.equal(items.filter(i => i.dataset === 'research.TH.nail').length, 1, 'one shop, one item');
    assert.deepEqual(report.linkedDatasets['research.TH.fitness'], {kind: 'accepted_host_link'});
    assert.deepEqual([report.publishedItems, report.publishedVenueHosts, report.sheetsReadOn, report.sheetDatasets, report.asOf], [items.length, 2, '2026-12-25', 15, '2026-11-07']);
    // running it again on the same exports gives the same files, receipts included
    const once = f.files();
    f.run();
    assert.deepEqual(f.files(), once);
  } finally { f.done(); }
});

test('refresh: a published row that is missing from the export stops the build', () => {
  const f = fixture({published: {V1: [item('sport', 'OUT-1', 'Sport Brand · Centre One')]}, rows: {sport: [sport({outlet_id: 'OUT-2'})]}});
  try {
    const before = f.files();
    assert.throws(f.run, e => /published row OUT-1 is not in the export of 2026-12-25/.test(String(e.stderr)));
    assert.deepEqual(f.files(), before, 'nothing is written');
  } finally { f.done(); }
});

test('gate for new rows: a current official listing with one confirmed registry id; one item per branch and per shop', () => {
  const line = 'https://line' + '.me/R/ti/p/x';                                  // built from parts: no such link in a public file
  const docs = ['https://docs', 'google', 'com/spreadsheets/d/x'].join('.');
  const f = fixture({rows: {
    sport: [sport(),
      // D23: the publisher's own second entry on another floor is a second branch
      sport({outlet_id: 'OUT-2', store_name: 'Sport Brand Centre One Floor 3', unit_floor: 'Floor 3'}),
      // D23: the same branch from the mall's directory (same floor, other publisher) is the same item
      sport({outlet_id: 'OUT-10', source_url: 'https://centre-one.example/directory', store_name: 'Sport Brand', unit_floor: 'Floor 2'}),
      sport({outlet_id: 'OUT-3', scope_group: 'candidate'}),
      sport({outlet_id: 'OUT-4', record_role: 'authorized_stockist', brand_id: 'BR-4', brand_name: 'Product Brand'}),
      sport({outlet_id: 'OUT-5', brand_id: 'BR-5', brand_name: 'Far Brand', latitude: '13.75', longitude: '100.55'}),
      sport({outlet_id: 'OUT-6', brand_id: 'BR-6', brand_name: 'Conflict Brand', closure_source_conflict: 'card links to another venue'}),
      sport({outlet_id: 'OUT-8', brand_id: 'BR-8', brand_name: 'Candidate Host', common_retail_venue_link_status: 'candidate_requires_confirmation'}),
      sport({outlet_id: 'OUT-9', brand_id: 'BR-9', brand_name: 'Held Brand', operating_status: 'held_not_field_verified'}),
      sport({outlet_id: 'OUT-11', brand_id: 'BR-11', brand_name: 'Other Label', store_name: 'Other Label Centre Two', latitude: '', longitude: ''}),
      sport({outlet_id: 'OUT-12', brand_id: 'BR-12', brand_name: 'Zone Shop', store_name: 'Zone Shop Parade', common_retail_venue_ids: PARADE, latitude: '', longitude: '', unit_floor: 'B1'})],
    apparel: [apparel(),
      // D23: a counter of the same brand, listed by the brand as its own entry on another floor, is a second branch
      apparel({outlet_id: 'OUT-A7', store_name: 'Shop A Counter Centre Two', unit_floor: '3rd Floor', record_role: 'host_counter_banner'}),
      // the sheet says it is a Sport outlet; a cited outlet that is not listed here stays with its own sheet
      apparel({outlet_id: 'OUT-A2', brand_id: 'BR-A2', brand_name: 'Cited Shop', store_name: 'Cited Shop Centre One', common_retail_venue_ids: 'V1'}),
      apparel({outlet_id: 'OUT-A9', brand_id: 'BR-A9', brand_name: 'Luxury Shop'}),
      // no floor to tell it from the Sport Brand branches already listed at V1: the same shop
      apparel({outlet_id: 'OUT-A3', brand_id: 'BR-A3', brand_name: 'Sport Brand', store_name: 'Sport Brand Centre One', common_retail_venue_ids: 'V1', unit_floor: ''}),
      apparel({outlet_id: 'OUT-A4', brand_id: 'BR-A4', brand_name: 'Outside', common_retail_venue_ids: 'V9'}),
      apparel({outlet_id: 'OUT-A5', brand_id: 'BR-A5', brand_name: 'Pickup', store_format: 'publisher_pomelo_store_pickup_listing'}),
      apparel({outlet_id: 'OUT-A6', brand_id: 'BR-A6', brand_name: 'Docs Link', source_url: docs}),
      // this repository's own review, written back to the sheet: it counts when it holds again
      apparel({outlet_id: 'OUT-A10', brand_id: 'BR-A10', brand_name: 'Reviewed', store_name: 'Reviewed Centre Two', common_retail_venue_link_status: REVIEWED}),
      apparel({outlet_id: 'OUT-A11', brand_id: 'BR-A11', brand_name: 'Nameless', store_name: 'Nameless Riverside', common_retail_venue_link_status: REVIEWED}),
      apparel({outlet_id: 'OUT-A12', brand_id: 'BR-A12', brand_name: 'By Point', store_name: 'By Point Riverside', common_retail_venue_link_status: REVIEWED, latitude: '13.8003', longitude: '100.6'})],
    hobby: [hobby(), hobby({outlet_id: 'HOB-2', brand_id: 'HB-2', brand_name: 'ของเล่นหนึ่ง — เครือที่มีรายชื่อสาขาบนเว็บของแบรนด์', store_name: 'ของเล่นหนึ่ง , เซ็นเตอร์ วัน', source_url: 'https://toys.example/', unit_floor: 'GF | unit not stated'}),
      hobby({outlet_id: 'HOB-3', brand_id: 'HB-3', brand_name: 'Line Shop', store_name: 'Line Shop Centre One', source_url: line})],
    // the book shop's cousin in another sheet writes only one of the two names: the same shop
    furniture: [furniture({outlet_id: 'POS-7', brand_id: 'FB-7', brand_name: 'Good Books', store_name: 'Good Books Centre One', counting_status: 'source_listed_outlet', store_format: 'shop'}),
      furniture({outlet_id: 'POS-8'})],
    car_service: [carService(), carService({outlet_id: 'C-2', brand_id: 'CB-2', brand_name: 'Tyre Plus', store_name: 'Tyre Plus Centre One', source_url: 'https://www.wongnai.com/x'})],
    bank: [bank(), bank({venue_id: 'VEN-2', registry_status: 'closed'})],
    cinema_theatre: [cinema(), cinema({outlet_id: 'CIN-2', brand_id: 'CI-2', brand_name: 'Past Show', operating_status: 'dated_past_event'})],
  }});
  try {
    f.run();
    const {items, report, log} = f.read();
    const omitted = id => report.linkedDatasets[`research.TH.${id}`].omitted;
    const rowsOf = id => items.filter(i => i.dataset === `research.TH.${id}`).map(i => i.sourceRowKey).sort();
    // Sport: two branches of one brand in V1; the mall directory's entry for the floor-2 branch is the same item.
    assert.deepEqual(rowsOf('sport'), ['OUT-1', 'OUT-12', 'OUT-2']);
    const floor2 = by(items, 'OUT-1');
    assert.deepEqual([floor2.sourceObservationIds, floor2.sourceObservationCount, floor2.unitFloor, floor2.branch], [['OUT-1', 'OUT-10'], 2, 'Floor 2', 'Centre One']);
    assert.deepEqual(floor2.sourceUrls, ['https://brand.example/stores', 'https://centre-one.example/directory']);
    assert.deepEqual(omitted('sport'), {closure_source_conflict_recorded: 1, held: 1, host_link_not_confirmed: 1, link_contradicted: 1, named_far_point_conflict: 1, not_record_role: 1, not_scope_group: 1});
    assert.match(log, /OUT-11.*not_added,link_contradicted,V2/);
    // a shop in a component of One Bangkok shows at the counted parent and keeps the component
    const zone = by(items, 'OUT-12');
    assert.deepEqual([zone.venue, zone.registeredChildVenueId, zone.unitFloor], [ONE_BANGKOK, PARADE, 'Parade | B1']);
    // Apparel: a shop and a counter are two branches; the cited outlet and the shop with no floor to tell stay on the Sport item.
    assert.deepEqual(rowsOf('apparel'), ['OUT-A1', 'OUT-A10', 'OUT-A12', 'OUT-A7']);
    assert.equal(by(items, 'OUT-A7').displayQualifier, 'เคาน์เตอร์');
    assert.equal(by(items, 'OUT-A1').unitFloor, undefined, 'a unit with a phone number is dropped');
    assert.deepEqual(floor2.corroboratingMembershipEvidence.map(e => [e.sourceRowKey, e.brandCrosswalkBasis]), [['OUT-A2', 'cross_dataset_link'], ['OUT-A3', 'same_brand_no_floor_to_tell']]);
    assert.deepEqual(omitted('apparel'), {cross_dataset_outlet_reference: 1, host_outside_public_qualified_population: 1, no_official_public_source_url: 1, review_not_reproduced: 1, store_format_out_of_scope: 1});
    assert.deepEqual([by(items, 'OUT-A10').hostIdentityStatus, by(items, 'OUT-A10').sourceGate], [REVIEWED, 'official_label_unique_registry_name']);
    assert.match(by(items, 'OUT-A10').identityNote, /label “centretwo”/);
    assert.match(by(items, 'OUT-A12').identityNote, /^own point \d+ m from the venue · label not a registry name$/);
    assert.match(log, /OUT-A11.*not_added,no_registry_host_name_in_label/);
    // Hobby: the source link without tracking words, the unit without the street address, the brand without the sheet's remark.
    assert.deepEqual(rowsOf('hobby'), ['HOB-2'], 'Good Books is one shop in two sheets');
    const books = by(items, 'POS-7');
    assert.deepEqual(books.corroboratingMembershipEvidence.map(e => [e.sourceRowKey, e.sourceUrl, e.brandCrosswalkBasis]), [['HOB-1', 'https://goodbooks.example/branches?page=2', 'same_brand_no_floor_to_tell']]);
    const toys = by(items, 'HOB-2');
    assert.deepEqual([toys.brand, toys.branch, toys.unitFloor, toys.sourceGate], ['ของเล่นหนึ่ง', 'เซ็นเตอร์ วัน', 'GF', 'registry_id_confirmed_in_the_sheet']);
    assert.deepEqual(omitted('hobby'), {source_is_an_account_page: 1});
    assert.deepEqual([rowsOf('car_service'), omitted('car_service')], [['C-1'], {source_not_official: 1}]);
    assert.deepEqual([rowsOf('furniture'), omitted('furniture')], [['POS-7'], {not_counting_status: 1}]);
    // Bank reads its own tab and columns; a cinema is a tenant like the others.
    const branch = by(items, 'VEN-1');
    assert.deepEqual([branch.id, branch.name, branch.category, branch.unitFloor, branch.venue], ['research.TH.bank:02_VENUES:VEN-1', 'ธนาคารหนึ่ง · สาขาเซ็นเตอร์ ทู', 'ธนาคาร', 'ชั้น 3', 'V2']);
    assert.deepEqual([omitted('bank'), report.linkedDatasets['research.TH.bank'].tab], [{closed: 1}, '02_VENUES']);
    assert.deepEqual([rowsOf('cinema_theatre'), omitted('cinema_theatre')], [['CIN-1'], {not_operating_status: 1}]);
    for (const i of items) {
      assert.equal(i.sourceRole, NAMED);
      assert.match(i.sourceSha256, /^[0-9a-f]{64}$/);
      assert.ok(!/docs\.google|line\.me|02-1234567|nonce=|y_source|ถนน/.test(JSON.stringify(i)), i.name);
    }
    assert.deepEqual(report.excludedDatasets, {});
    const once = f.files();
    f.run();
    assert.deepEqual(f.files(), once);
  } finally { f.done(); }
});

test('a unit text keeps the floor and the unit and loses every part of an address, a note or a telephone number', () => {
  const code = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('l', ${JSON.stringify(script)}); l = importlib.util.module_from_spec(spec); spec.loader.exec_module(l)
print(json.dumps([l.clean_unit(x) for x in json.loads(${JSON.stringify(JSON.stringify([
    'G Floor; Floor 979', 'G Floor; Floor 14', 'floor 26', 'ชั้น 2 / ห้อง 233 หมู่ที่ 4', '2 | 237 ชั้น 2 ที่อยู่เลขที่ 99 ถนนพระราม 1',
    'ชั้น3 ห้องเลขที่ 101', 'ชั้น 3; ห้องเลขที่', 'GF', `ชั้น 1 โทร ${['02', '123', '4567'].join('-')}`]))})]))
`;
  assert.deepEqual(JSON.parse(execFileSync('python3', ['-I', '-c', code], {encoding: 'utf8'})),
    ['G Floor', 'G Floor; Floor 14', 'floor 26', 'ชั้น 2 / ห้อง 233', '2 | 237 ชั้น 2', 'ชั้น3 ห้องเลขที่ 101', 'ชั้น 3', 'GF', '']);
});

test('host review: fixed normalisation, documented renamings, chain words, landmarks and curated names', () => {
  const code = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('h', ${JSON.stringify(reviewModule)}); h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
venues = {
  'V1': {'name': 'เซ็นทรัล เวสต์เกต', 'nameEn': 'Central Westgate', 'lat': 13.87, 'lon': 100.41},
  'V2': {'name': 'เซ็นทรัล บางนา', 'nameEn': 'Central Bangna', 'lat': 13.66, 'lon': 100.63},
  'V3': {'name': 'เดอะมอลล์ไลฟ์สโตร์ บางกะปิ', 'nameEn': 'The Mall Lifestore Bangkapi', 'lat': 13.76, 'lon': 100.64},
  'V4': {'name': 'เซ็นทรัล พัทยา', 'nameEn': 'Central Pattaya', 'lat': 12.93, 'lon': 100.88},
  'V5': {'name': 'เซ็นทรัล เชียงใหม่', 'nameEn': 'Central Chiangmai', 'lat': 18.8, 'lon': 99.0},
  'V6': {'name': 'เซ็นทรัล เชียงใหม่ แอร์พอร์ต', 'nameEn': 'Central Chiangmai Airport', 'lat': 18.77, 'lon': 98.97},
  'SC-007290': {'name': 'ฟิวเจอร์พาร์ค และ สเปลล์', 'nameEn': 'Future Park & Zpell', 'lat': 13.99, 'lon': 100.62},
}
i = h.HostIndex(venues)
out = {
  'silent': [i.resolve('สาขาเซ็นทรัลเวสท์เกต ชั้น 2', 'V1'), i.resolve('เซ็นทรัลเวสเกต', 'V1')],
  'lifestore': i.resolve('สาขาเดอะมอลล์บางกะปิ ชั้น M', 'V3'),
  'festival': i.resolve('เซ็นทรัลเฟสติวัล พัทยา บีช ชั้น 4', 'V4'),
  'maximal': [i.resolve('Central Plaza Chiangmai Airport', 'V6'), i.resolve('Central Plaza Chiangmai Airport', 'V5')],
  'chain': i.resolve('Central', 'V2'),
  'landmark': [i.resolve('สาขา บางจาก บางนา กม.3 (ก่อนถึงเซ็นทรัลบางนา)', 'V2'), i.resolve('Car Care near Central Bangna', 'V2')],
  'inside': i.resolve('ออโต้วัน เซ็นทรัล บางนา (ชั้นจอดใต้ดิน B2)', 'V2'),
  'curated': i.resolve('สาขาฟิวเจอร์พาร์ค รังสิต (ชั้น 1)', 'SC-007290'),
  'curatedSourced': all(name and vid and src for name, vid, src in h.CURATED_ALIASES),
}
print(json.dumps(out, ensure_ascii=False))`;
  const r = JSON.parse(execFileSync('python3', ['-I', '-c', code], {encoding: 'utf8'}));
  assert.deepEqual(r.silent.map(x => x[0]), ['named', 'named'], 'เวสต์เกต · เวสท์เกต · เวสเกต are one name');
  assert.equal(r.lifestore[0], 'named', 'The Mall was renamed The Mall Life Store');
  assert.equal(r.festival[0], 'named', 'CentralFestival Pattaya Beach is Central Pattaya');
  assert.deepEqual(r.maximal.map(x => x[0]), ['named', 'label_also_names_another_venue'], 'the longest name wins; the shorter one is not the host');
  assert.equal(r.chain[0], 'no_registry_host_name_in_label', 'a chain word alone never names a host');
  assert.deepEqual(r.landmark.map(x => x[0]), ['label_places_shop_beside_host', 'label_places_shop_beside_host']);
  assert.equal(r.inside[0], 'named');
  assert.equal(r.curated[0], 'named');
  assert.equal(r.curatedSourced, true, 'every curated name carries its source');
});

// The links that were wrong on the page or in an order of 25 Dec 2026, one test per cause. Every name, province and point is
// the published one of the registry (data/venues.json) or the label the brand's own locator shows.
test('host review: a short name inside a longer one, a word or a number never links a shop (seven Chatuchak shops stood in Krabi)', () => {
  const code = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('h', ${JSON.stringify(reviewModule)}); h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
M = ${JSON.stringify(new URL('../js/model.js', import.meta.url).pathname)}
core = {r['id']: r for r in json.load(open(${JSON.stringify(new URL('../data/venues.json', import.meta.url).pathname)}))['rows']}
KRABI, CHATUCHAK = 'SC-C3135', 'VN-f09755b5dbf43a'
now = h.HostIndex(core)
now.add('Little Walk', 'SC-C0590', 'crosswalk')                             # the crosswalk's short name of one of the chain's centres
before = h.HostIndex({k: v for k, v in core.items() if k != CHATUCHAK})   # the registry of 4 Nov 2026 did not have the market yet
def review(index, venue, store, province='', venueLabel='', brand='Brand', point=('', '')):
    row = {'brand_name': brand, 'store_name': store, 'venue': venueLabel, 'province': province, 'latitude': point[0], 'longitude': point[1],
           'source_url': 'https://brand.example/stores'}
    return h.review(row, venue, index, {}, M, official_by_type=True)[:2]
def against(venue, store, province='', venueLabel='', point=('', '')):
    return now.contradiction({'store_name': store, 'venue': venueLabel, 'province': province, 'latitude': point[0], 'longitude': point[1]}, venue, M)
SHOPS = ['Chatuchak Weekend Market – ' + x for x in ('Section25soi2/4', 'Section24soi34/2', 'Section14soi22/1', 'Section4soi48/2', 'Section10soi20/3', 'MRTZone', 'Section19soi6/3')]
out = {
  'names': [core[KRABI]['nameEn'], core[CHATUCHAK]['nameEn'], core[KRABI]['provinceCode'], core[CHATUCHAK]['provinceCode']],
  # the market the label really names is in the registry: the longer name decides, whatever the province cell says
  'now': [[review(now, KRABI, s, p)[1] for p in ('', 'กรุงเทพมหานคร')] for s in SHOPS],
  'right': [review(now, CHATUCHAK, s, 'กรุงเทพมหานคร', brand='PHUTAWAN')[0] for s in SHOPS],
  # the registry does not know the longer name yet: the word before “Weekend Market” still speaks against it
  'before': [[review(before, KRABI, s, p)[1] for p in ('', 'กรุงเทพมหานคร', 'กทม.', 'Bangkok', 'Bkk metro')] for s in SHOPS[:1]],
  # …and the short name alone settles nothing until a province or a point agrees
  'alone': [review(before, KRABI, 'Weekend Market', p) for p in ('', 'กระบี่', 'Krabi')],
  # a link that stands is read again: the seven published shops, by the label alone
  'standing': [against(KRABI, s) for s in SHOPS], 'standingRight': [against(CHATUCHAK, s, 'กรุงเทพมหานคร') for s in SHOPS],
  'nana': [review(now, 'SC-C0253', 'Nana Square', 'กรุงเทพมหานคร'), review(now, 'SC-C0253', 'A Square', 'กรุงเทพมหานคร')],
  'gunpla': review(now, 'SC-001395', 'PLAMO Village (GUNPLA Village)', 'กรุงเทพมหานคร'),
  'rama': [review(now, 'SC-SM-04372', "Lotus's Rama III", 'กรุงเทพมหานคร'), review(now, 'SC-SM-04356', "Lotus's Rama III", 'กรุงเทพมหานคร'),
           review(now, 'SC-SM-04372', "Lotus's Rama II", 'กรุงเทพมหานคร'), against('SC-SM-04372', "Lotus's Rama III"), against('SC-SM-04372', "Lotus's Rama II")],
  'third': [against('SC-C1965', 'Yves Rocher 101 The Third Place'), against('SC-C1965', 'สาขา 101 เดอะเทิร์ดเพลส สมาร์ท'), against('SC-C1965', 'The Third Place'),
            review(now, 'SC-001440', 'Yves Rocher 101 The Third Place', 'กรุงเทพมหานคร')],
  # a chain's first words need the shop's own point; the province is not enough where the chain has several centres
  'chain': [review(now, 'SC-C0590', 'Rada Beauty Salon', 'กรุงเทพมหานคร', 'Littlewalk')[1], review(now, 'SC-C0590', 'Kvik กรุงเทพกรีฑา', 'กรุงเทพมหานคร', 'Little Walk', point=('13.7533', '100.6862'))[0]],
  # a shortened province is the same place once the province agrees
  'udon': [review(now, 'SC-014484', 'LYN CENTRAL UDONTHANI', p)[1] for p in ('อุดรธานี', 'Udon Thani', '')],
  # names of common words inside another name are no evidence against a right link
  'fine': [against('SC-001283', 'THE CENTRAL EMBASSY'), against('SC-005792', 'Sahathai Plaza Thung Song (สหไทยพลาซ่า ทุ่งสง จ. นครศรีธรรมราช)'),
           against('SC-006510', 'Robinson Srisaman'), against('SC-001469', 'ซีคอนสแควร์ บางแค (ASBK1)'), against('SC-012204', 'Skechers Mega Bangna', 'กรุงเทพมหานคร')],
  'wrongHost': against('SC-000799', 'สยามสเคป', '', 'SiamScape'),
  'ownPoint': against('SC-SM-04292', 'เมเจอร์ โลตัส ขอนแก่น', 'ขอนแก่น', point=(core['SC-SM-04292']['lat'], core['SC-SM-04292']['lon'])),
  'provinces': [h.province_code(x, M) for x in ('กรุงเทพฯ', 'กทม.', 'Bangkok', 'Samutprakarn', 'Chon Buri', 'จังหวัดเชียงใหม่', 'Chiangmai', '', 'somewhere')],
  'sources': all(vid in core and src for _, vid, src in h.CURATED_ALIASES),
}
print(json.dumps(out, ensure_ascii=False))`;
  const r = JSON.parse(execFileSync('python3', ['-I', '-c', code], {encoding: 'utf8', maxBuffer: 1 << 24}));
  assert.deepEqual(r.names, ['Weekend Market', 'Chatuchak Weekend Market', 'KBI', 'BKK']);
  for (const [none, bangkok] of r.now) assert.deepEqual([none, bangkok], ['label_also_names_another_venue', 'label_also_names_another_venue']);
  assert.deepEqual(new Set(r.right), new Set(['accepted']), 'the same shops are accepted at Chatuchak');
  assert.deepEqual(r.before[0], ['part_of_a_longer_name', 'province_differs', 'province_differs', 'province_differs', 'province_not_readable'],
    'an empty province and one that cannot be read let nothing through any more');
  assert.deepEqual(r.alone.map(x => x.join(':')), ['kept_candidate:shared_name_without_province_or_point', 'accepted:official_label_unique_registry_name', 'accepted:official_label_unique_registry_name']);
  assert.deepEqual(new Set(r.standing), new Set(['VN-f09755b5dbf43a']), 'a published link is read again against the registry as it is now');
  assert.deepEqual(new Set(r.standingRight), new Set(['']));
  assert.deepEqual(r.nana.map(x => x[0]), ['kept_candidate', 'accepted'], '“A Square” is not in “Nana Square”');
  assert.equal(r.gunpla[0], 'kept_candidate', '“La Villa” is not in “Gunpla Village”');
  assert.deepEqual([r.rama[0][1], r.rama[1][0], r.rama[2][0], r.rama[3], r.rama[4]], ['label_names_another_venue', 'accepted', 'accepted', 'SC-SM-04356', ''], 'Rama II is not in Rama III');
  assert.deepEqual([...r.third.slice(0, 3), r.third[3][0]], ['SC-001440', 'SC-001440', '', 'accepted']);
  assert.deepEqual(r.chain, ['chain_name_only', 'accepted']);
  assert.deepEqual(r.udon, ['official_label_unique_registry_name', 'official_label_unique_registry_name', 'name_ends_inside_a_word_without_province_or_point']);
  assert.deepEqual(r.fine, ['', '', '', '', '']);
  assert.equal(r.wrongHost, 'SC-001222');
  assert.equal(r.ownPoint, '', 'the shop\'s own point at the venue settles it');
  assert.deepEqual(r.provinces, ['BKK', 'BKK', 'BKK', 'SPK', 'CBI', 'CMI', 'CMI', null, null]);
  assert.equal(r.sources, true, 'every curated name carries its source');
});

// The same check without the sheets, for the two moments when a published link can turn wrong unseen: a new venue core
// (scripts/refresh-tenant-receipt.py) and a roster that was built before a name entered the registry.
test('a new core that knows a published label by another place stops until the roster is refreshed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shopping-core-refresh-'));
  try {
    const data = join(dir, 'data'), tenants = join(data, 'tenants');
    mkdirSync(tenants, {recursive: true});
    const krabi = {id: 'V1', name: 'วีคเอนด์ มาร์เก็ต', nameEn: 'Weekend Market', lat: 8.06, lon: 98.92, provinceCode: 'KBI', storeCount: 0};
    const market = {id: 'V2', name: 'ตลาดนัดจตุจักร', nameEn: 'Chatuchak Weekend Market', lat: 13.8, lon: 100.55, provinceCode: 'BKK', storeCount: 0};
    const core = rows => JSON.stringify({meta: {asOf: '2026-12-25'}, rows});
    const shop = item('beauty', 'BEOU-1', 'PHUTAWAN · Chatuchak Weekend Market – Section25soi2/4', {sourceStoreName: 'Chatuchak Weekend Market – Section25soi2/4'});
    const write = items => { for (let n = 0; n < 32; n++) writeFileSync(join(tenants, `${String(n).padStart(2, '0')}.json`), JSON.stringify({venues: n === shardOf('V1') ? {V1: {items}} : {}})); };
    writeFileSync(join(dir, 'previous.json'), core([krabi]));
    const sha = execFileSync('sha256sum', [join(dir, 'previous.json')], {encoding: 'utf8'}).slice(0, 64);
    const receipt = JSON.stringify({shards: 32, venueCoreSha256: sha});
    writeFileSync(join(tenants, 'build-report.json'), receipt);
    writeFileSync(join(data, 'venues.json'), core([krabi, market]));
    const refresh = () => execFileSync('python3', ['-I', new URL('../scripts/refresh-tenant-receipt.py', import.meta.url).pathname, '--previous', join(dir, 'previous.json'), '--data', data], {stdio: ['ignore', 'pipe', 'pipe']});
    write([shop]);
    assert.throws(refresh, e => /BEOU-1 at V1 .*names V2/.test(String(e.stderr)));
    assert.equal(readFileSync(join(tenants, 'build-report.json'), 'utf8'), receipt, 'the receipt still names the core the roster was read with');
    write([{...shop, identityNote: 'own point 12 m from the venue · label also names V2'}]);
    refresh();
    assert.notEqual(readJSON(join(tenants, 'build-report.json')).venueCoreSha256, sha, 'a shop whose own point settled the venue stands');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('no published shop of a research sheet stands at a venue its own label speaks against', () => {
  const code = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('h', ${JSON.stringify(reviewModule)}); h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
root = ${JSON.stringify(new URL('../', import.meta.url).pathname)}
core = {r['id']: r for r in json.load(open(root + 'data/venues.json'))['rows']}
index, read, against = h.HostIndex(core), 0, []
for n in range(32):
    for vid, roster in json.load(open(f'{root}data/tenants/{n:02d}.json'))['venues'].items():
        for i in roster['items']:
            if i['sourceRole'] == ${JSON.stringify(NAMED)}:
                read += 1
                other = index.published_contradiction(i, vid, root + 'js/model.js')
                if other: against.append(f"{i['id']} at {vid}: names {other}")
print(json.dumps({'read': read, 'against': against}, ensure_ascii=False))`;
  const r = JSON.parse(execFileSync('python3', ['-I', '-c', code], {encoding: 'utf8', maxBuffer: 1 << 24}));
  assert.ok(r.read > 6000);
  assert.deepEqual(r.against, []);
});
