/**
 * What the search box of CityMETER · Shopping Center knows by name: the entries js/shell/fuzzy.js matches and
 * js/shell/search.js lists (js/shell/finder.js lists them).
 *
 * The page reads where retail places are, who runs them and what is inside. So a name typed here opens the level
 * that shows it: a province or a เขต/อำเภอ (its places), a rail station (the places round it), a type or an
 * operator (its filter), a brand of the shop lists (where it is listed), or one place (its page). The order below
 * is the order among equal matches: areas first, then the filters, then the places — the counted ones before their
 * sub-areas and before the records the dataset has not confirmed.
 *
 * Enter with nothing chosen keeps the page's own search view (js/profile-model.js#searchAll): every place, brand
 * and record whose name holds the words.
 *
 * Pure: entries from the loaded files; no DOM, no numbers shown (a row names what it is and where).
 */
import {indexDistricts} from './areas.js';
import {GROUPS, PROVINCES, STATUS_FILTERS, provinceByCode, districtWord, groupById, contextState, rowProvince, prepareRows} from './model.js';
import {TENANT_ROLE_LABELS, buildTenantIndex, rollUpSubAreas} from './tenants.js';
import {parseStations} from './stations.js';

export const SEARCH_KINDS = Object.freeze([
  {id: 'station', level: 'station', auto: true},
  {id: 'group', auto: true}, {id: 'operator', auto: true}, {id: 'brand', auto: true}, {id: 'venue'}, {id: 'part'}, {id: 'pending'},
]);
/** Words a name may begin with, or carry, that people add or leave out; an array is one word said several ways. */
export const SEARCH_HEADS = Object.freeze([
  ['ศูนย์การค้า', 'ห้างสรรพสินค้า', 'ห้าง'], 'ตลาดนัด', 'ตลาด', ['สถานีบริการน้ำมัน', 'สถานีบริการ', 'ปั๊มน้ำมัน', 'ปั๊ม'], 'โครงการ', 'the',
]);
/** What to try when nothing is found: the kinds of name this demo knows. */
export const SEARCH_HINT = 'ลองชื่อสถานที่ แบรนด์ ผู้บริหาร สถานี เขต/อำเภอ หรือจังหวัด';

const placeOf = (districts, province, district) => {
  const p = provinceByCode(province), d = district ? districts?.get(district) : null;
  return [d?.th, d?.en, p?.th, p?.en];
};

/** The areas, the stations, the filters, then the places: counted ones and their sub-areas. */
export function* searchEntries({rows = [], districts = null, stations = [], operators = [], tenants = null, pending = null}) {
  const inProvince = new Map();
  for (const d of districts?.values() || []) {
    if (!inProvince.has(d.province)) { const p = provinceByCode(d.province); inProvince.set(d.province, [p?.th, p?.en]); }
  }
  for (const s of stations) yield {id: s.id, kind: 'station', name: s.name, nameEn: s.nameEn, codes: s.codes ? s.codes.split(/[\s,·/]+/).filter(Boolean) : undefined, station: s};
  // A type some place is of; an operator the dataset groups places under.
  const used = new Set(rows.map(r => r.group));
  for (const g of GROUPS) if (used.has(g.id)) yield {id: g.id, kind: 'group', name: g.th, aka: [g.short]};
  for (const o of operators) if (o?.id && o.label) yield {id: o.id, kind: 'operator', name: o.label};
  const places = new Map();
  for (const r of rows) {
    const province = rowProvince(r), key = `${province}|${r.districtCode || ''}`;
    if (!places.has(key)) places.set(key, placeOf(districts, province, r.districtCode));
    // Among equal names the place with more listed shops comes first; the count is never shown here.
    yield {id: r.id, kind: r.countable ? 'venue' : 'part', name: r.name, nameEn: r.nameEn, aka: r.aliases, codes: [r.id, r.scId],
      within: places.get(key), province, area: r.districtCode || '', weight: r.storeCount || 0, row: r};
  }
  yield* brandEntries(tenants);
  yield* pendingEntries(pending, {districts});
}

/** The records the dataset has not confirmed (data/pending.json), as the page's own search lists them. */
export function* pendingEntries(pending, {districts = null} = {}) {
  const places = new Map();
  for (const [index, r] of (pending?.rows || []).entries()) {
    const [, name, , , province, district, group, state] = r, key = `${province}|${district || ''}`;
    if (!places.has(key)) places.set(key, placeOf(districts, province, district));
    yield {id: `pending:${index}`, kind: 'pending', name, within: places.get(key), province: province || '', area: district || '', index, record: r[0], group, reviewed: state === 'reviewed'};
  }
}

/** The brands of the shop lists (js/tenants.js index): where each is listed. */
export function* brandEntries(index) {
  for (const b of index?.list || []) yield {id: b.key, kind: 'brand', name: b.name, role: b.role, weight: b.venues?.size || 0};
}

/** The line under a name in the list: what it is and where. */
export function searchNote(entry, {districts = null, byId = null} = {}) {
  const province = code => provinceByCode(code)?.th || '';
  const district = code => (code ? districts?.get(code)?.th || '' : '');
  if (entry.kind === 'station') return ['สถานีรถไฟฟ้า', entry.station.lines].filter(Boolean).join(' · ');
  if (entry.kind === 'group') return 'ประเภท';
  if (entry.kind === 'operator') return 'ผู้บริหาร';
  if (entry.kind === 'brand') return ['แบรนด์', TENANT_ROLE_LABELS[entry.role]].filter(Boolean).join(' · ');
  if (entry.kind === 'pending') return [contextState(entry.reviewed), groupById(entry.group).short, district(entry.area), province(entry.province)].filter(Boolean).join(' · ');
  // A place reads with its type; one that is not open yet or has closed says so; a sub-area names the place it is in.
  const r = entry.row, status = r.status && r.status !== 'supply' ? STATUS_FILTERS[r.status] || '' : '';
  const parent = entry.kind === 'part' && r.parentId ? byId?.get(r.parentId)?.name : '';
  return [groupById(r.group).short, status, parent || district(r.districtCode), province(entry.province)].filter(Boolean).join(' · ');
}

/** The address a name opens, in the shared grammar (js/shell/url.js). */
export function searchAddress(entry) {
  const id = encodeURIComponent(entry.id);
  if (entry.kind === 'station') return `e=station:${id}`;
  if (entry.kind === 'group') return `f.group=${id}`;
  if (entry.kind === 'operator') return `f.operator=${id}`;
  if (entry.kind === 'brand') return `n=brand:${id}`;
  if (entry.kind === 'venue') return `e=venue:${id}`;
  if (entry.kind === 'part') return `e=venue:${id}`;
  if (entry.kind === 'pending') return `e=record:${encodeURIComponent(entry.record)}`;
  return '';
}

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({venues: 'data/venues.json', districts: 'data/districts.geojson', stations: 'data/stations.json', tenants: 'data/tenant-index.json'});
export function searchContext(f) {
  const rows = prepareRows(f.venues.rows || []), byId = new Map(rows.map(r => [r.id, r]));
  return {rows, byId, districts: indexDistricts(f.districts), stations: parseStations(f.stations), operators: f.venues.meta?.operatorGroups || [], tenants: rollUpSubAreas(buildTenantIndex(f.tenants), rows, byId)};
}
