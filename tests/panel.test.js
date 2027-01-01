// Panel models and HTML: what the reading panel says at each level, with the rules that
// matter most — no counting components, missing never shown as zero, legacy size only in
// the venue detail with its method (decision D3), provenance line on every numeric panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {filterVenues, prepareRows, applyShopLists, summarize, tierReading, hasPoint, rowProvince, DEFAULT_GROUP, groupLabel} from '../js/model.js';
import {parseStations, attachNearestStations, nearRail} from '../js/stations.js';
import {buildTenantIndex, buildAmenities, roleVenueCounts} from '../js/tenants.js';
import {hierarchyReading} from '../js/evidence.js';
import {indexDistricts, summarizeDistricts, districtsInScope} from '../js/areas.js';
import {summarizeAreaInsight} from '../js/area-insight.js';
import {buildDistrictModel} from '../js/map-layers.js';
import {buildOverviewModel, buildDistrictProfile, buildVenueProfile, buildPendingCard, searchAll, indexPending} from '../js/profile-model.js';
import {statusPill, renderOverview, renderDistrict, renderVenue, renderPending, renderSearch, dataLine, buildingReading, densityRatio, railReading, thaiDate, hoursShort, mapCardAha, mapCardVenue, mapCardDistrict, mapCardSearch, PRODUCT_TITLE} from '../js/panel.js';
import {configureVenueLogos, getVenueLogo} from '../js/venue-logos.js';
import {rankAreas, groupMatrix} from '../js/chart-model.js';

const read = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const venues = read('data/venues.json');
const rows = prepareRows(venues.rows.map(r => ({...r})));
// D22: shop counts and what is inside come from the published shop-list index and the centre facilities.
const shopIndex = buildTenantIndex(read('data/tenant-index.json'));
applyShopLists(rows, shopIndex, buildAmenities(read('data/venue-amenities.json')));
const byId = new Map(rows.map(r => [r.id, r]));
const districts = indexDistricts(read('data/districts.geojson'));
const pending = indexPending(read('data/pending.json'));
const details = new Map();
for (const f of readdirSync(new URL('../data/details/', import.meta.url))) for (const [id, d] of Object.entries(read(`data/details/${f}`).venues)) details.set(id, d);
const supply = filterVenues(rows, {});
const asOf = venues.meta.asOf;

test('overview: Aha numbers, metrics and provenance come from the rows', () => {
  const insight = summarizeAreaInsight(supply, districts);
  const model = buildDistrictModel(summarizeDistricts(supply, districtsInScope(districts, insight.province)));
  const focusRows = supply.filter(r => insight.districtIds.includes(r.districtCode));
  const overview = buildOverviewModel({rows: focusRows, scopeRows: supply, areas: model.areas, readCode: insight.province, planned: filterVenues(rows, {status: 'planned'}), closed: filterVenues(rows, {status: 'closed'})});
  const html = renderOverview({insight, model: overview, focusMode: 'auto', readCode: insight.province, asOf});
  assert.ok(html.includes(`${Math.round(insight.share)}%`));
  assert.ok(html.includes(`>${insight.count}<`) && html.includes(`จาก ${insight.total.toLocaleString('th-TH')} แห่ง`));
  for (const d of insight.districts) assert.ok(html.includes(`data-id="${d.code}"`));
  assert.ok(html.includes(dataLine(asOf)), 'dataset · source · date · boundary line');
  for (const part of [PRODUCT_TITLE, 'CityMETER research', 'ตรวจถึง', 'กรมแผนที่ทหาร (RTSD)']) assert.ok(dataLine(asOf).includes(part), part);
  assert.ok(!/caveat|ข้อจำกัด|ไม่ใช่|ไม่นับในจำนวน/.test(html), 'no caveat on the first view');
  const ratio = densityRatio(insight);
  assert.ok(Math.abs(ratio - (insight.count / insight.areaKm2) / (insight.total / insight.provinceAreaKm2)) < 1e-9, 'share ÷ area share = density ratio');
  // D33: the area share stays; the density ratio left the first view (fewer numbers, at the owner's request of 2026-11-07).
  assert.ok(html.includes(`>${insight.areaShare.toLocaleString('th-TH', {maximumFractionDigits: 1})}%<`));
  assert.ok(!html.includes('แน่นกว่าค่าเฉลี่ยของ'));
  assert.ok(!html.includes('aha-rail'), 'no rail line without stations');
  assert.equal(overview.summary.venues, focusRows.length);
});

test('D33 first view: centres by count, the rail line and its source (CityMETER · Transit)', () => {
  const stations = parseStations(read('data/stations.json'));
  const located = prepareRows(venues.rows.map(r => ({...r})));
  attachNearestStations(located, stations);
  const centres = filterVenues(located, {group: DEFAULT_GROUP});
  const insight = summarizeAreaInsight(centres, districts, {rank: 'count', near: r => nearRail(r)});
  const model = buildDistrictModel(summarizeDistricts(centres, districtsInScope(districts, insight.province)));
  const focusRows = centres.filter(r => insight.districtIds.includes(r.districtCode));
  const overview = buildOverviewModel({rows: focusRows, scopeRows: centres, areas: model.areas, readCode: insight.province});
  const transit = read('data/stations.json').meta;
  const html = renderOverview({insight, model: overview, focusMode: 'auto', readCode: insight.province, asOf, subject: groupLabel(DEFAULT_GROUP), transit});
  const rail = railReading(insight);
  assert.ok(rail && rail.focusCount === insight.count);
  assert.ok(html.includes(`>${rail.focus}%<`) && html.includes(`ของ ${insight.count.toLocaleString('th-TH')} แห่งนี้อยู่ในระยะ 500 ม. จากสถานีรถไฟฟ้า`));
  if (rail.rest !== null) assert.ok(html.includes(`>${rail.rest}%<`));
  assert.ok(html.includes('CityMETER · Transit') && html.includes(dataLine(asOf, null, transit)), 'the rail figures name their dataset, source and date');
  assert.ok(html.includes(`ของ${groupLabel(DEFAULT_GROUP)}ใน`), 'the headline says what is counted');
  assert.ok(!/caveat|ข้อจำกัด|ไม่ใช่|ไม่นับในจำนวน/.test(html), 'no caveat on the first view');
  const card = mapCardAha(insight, {mode: 'auto', subject: groupLabel(DEFAULT_GROUP)});
  assert.ok(card.includes(`${rail.focus}% อยู่ในระยะ 500 ม. จากสถานีรถไฟฟ้า`), 'the phone card carries the rail line');
  // a province without rail: no rail line, the district names instead
  const cmi = summarizeAreaInsight(filterVenues(located, {}), districts, {province: 'CMI', rank: 'count', near: r => nearRail(r)});
  assert.equal(railReading(cmi), null);
  assert.ok(!renderOverview({insight: cmi, model: buildOverviewModel({rows: [], scopeRows: [], areas: []}), focusMode: 'auto', readCode: 'CMI', asOf, transit}).includes('CityMETER · Transit'));
});

test('overview: the venues in districts and the ones no district holds add up to the whole scope', () => {
  // Country: every row is either inside a district (what the charts and the map fills count) or named
  // in the "ยังระบุเขต/อำเภอไม่ได้" line — no point, or a point outside every boundary line.
  const country = buildOverviewModel({rows: supply, scopeRows: supply, areas: []});
  const inDistricts = supply.filter(r => hasPoint(r) && r.districtCode).length;
  assert.equal(inDistricts + country.unlocated.length, supply.length);
  // Since the export of 27 Nov 2026 a point inside no boundary line takes the district its registry row names
  // (owner 2026-11-27, meta.checks.districtFromRegistryNames), so the line counts rows without a point; a model
  // row with a point outside every line still lands in it.
  assert.ok(country.unlocated.length > 0, 'fixture: rows without a point are in this snapshot');
  const stray = {...supply.find(r => hasPoint(r) && r.districtCode), id: 'TEST-OUTSIDE'};
  delete stray.districtCode;
  delete stray.provinceCode;
  assert.ok(buildOverviewModel({rows: [...supply, stray], scopeRows: [...supply, stray], areas: []}).unlocated.some(r => r.id === 'TEST-OUTSIDE'),
    'a point outside every boundary line is named in the not-placed line');
  const html = renderOverview({insight: summarizeAreaInsight(supply, districts), model: country, focusMode: 'none', asOf});
  assert.ok(html.includes(`อีก ${country.unlocated.length.toLocaleString('th-TH')} แห่งยังระบุเขต/อำเภอไม่ได้`));
  // Bangkok: the panel's denominator and the not-placed line cover the province's rows.
  const insight = summarizeAreaInsight(supply, districts, {province: 'BKK'});
  const bkk = buildOverviewModel({rows: supply, scopeRows: supply, areas: [], readCode: 'BKK'});
  const bkkRows = supply.filter(r => rowProvince(r) === 'BKK');
  assert.equal(insight.total + bkk.unlocated.length, bkkRows.length);
});

test('district profile: rank among districts with venues, venue list, measured zero is “0 แห่ง”', () => {
  const model = buildDistrictModel(summarizeDistricts(supply, districtsInScope(districts, 'BKK')));
  const ranked = rankAreas(model.areas, {kind: 'district'}).filter(a => a.count > 0);
  const top = ranked[0];
  const profile = buildDistrictProfile({area: top, rows: supply.filter(r => r.districtCode === top.id), rank: 1, of: ranked.length});
  assert.equal(profile.summary.venues, top.count);
  const html = renderDistrict(profile, {asOf});
  assert.ok(html.includes(`อันดับ 1 จาก ${ranked.length}`));
  const empty = model.areas.find(a => a.count === 0);
  if (empty) {
    const zero = renderDistrict(buildDistrictProfile({area: empty, rows: [], rank: 0, of: ranked.length}), {asOf});
    assert.ok(zero.includes('(0 แห่ง)'));
  }
  const m = groupMatrix(ranked, {areaLimit: 5});
  assert.ok(m.areas.length <= 5 && m.cells.length === m.areas.length * m.groups.length);
});

test('venue panel: field evidence, legacy size only with its method, missing is “ยังไม่มีข้อมูล”, components not counted', () => {
  const withLegacy = rows.find(r => details.get(r.id)?.size?.legacy?.gla);
  const p = buildVenueProfile({row: withLegacy, detail: details.get(withLegacy.id), byId, districts});
  const html = renderVenue(p, {asOf});
  assert.ok(html.includes('ค่าประมาณจากทะเบียนเดิม ไม่ใช่ GLA ทางการ'));
  assert.ok(html.includes('วิธี:'));
  assert.ok(html.includes('หลักฐานรายช่อง'));
  // Method, basis and limits sit in the collapsed evidence list, never on the visible panel.
  const visible = html.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, ' ');
  assert.ok(!/ไม่ใช่|ยังไม่ตรวจภาคสนาม|ค่าประมาณจาก|วิธี:/.test(visible), 'no caveat outside the evidence list');
  assert.ok(visible.includes('ราว'), 'an estimate reads as an estimate');
  const noOperator = rows.find(r => !r.operatorLabel && details.get(r.id));
  const h2 = renderVenue(buildVenueProfile({row: noOperator, detail: details.get(noOperator.id), byId, districts}), {asOf});
  assert.ok(h2.includes('ยังไม่มีข้อมูล'));
  const child = rows.find(r => !r.countable && r.parentId && byId.has(r.parentId));
  if (child) {
    const hc = renderVenue(buildVenueProfile({row: child, detail: details.get(child.id), byId, districts}), {asOf});
    assert.ok(hc.includes('ไม่นับแยก') && hc.includes(`data-id="${child.parentId}"`));
    const parent = byId.get(child.parentId);
    assert.ok((parent.children || []).includes(child.id));
  }
  const loading = renderVenue(buildVenueProfile({row: withLegacy, detail: null, byId, districts}), {asOf});
  assert.ok(loading.includes('กำลังโหลดรายละเอียด'));
  assert.ok(!loading.includes('ค่าประมาณจากทะเบียนเดิม'), 'no size before the detail loads');
});

test('legacy size never leaves the venue panel: no aggregate, ranking or overview mentions it', () => {
  const insight = summarizeAreaInsight(supply, districts);
  const model = buildDistrictModel(summarizeDistricts(supply, districtsInScope(districts, insight.province)));
  const overview = renderOverview({insight, model: buildOverviewModel({rows: supply, scopeRows: supply, areas: model.areas, readCode: insight.province}), focusMode: 'none', readCode: insight.province, asOf});
  assert.ok(!/GLA|ตร\.ม\./.test(overview));
  assert.ok(!('size' in supply[0]), 'core rows carry no size');
});

test('luxury link appears only for venues the Luxury Brands page can open', () => {
  const linked = rows.find(r => details.get(r.id)?.luxuryPlace);
  assert.ok(linked);
  const html = renderVenue(buildVenueProfile({row: linked, detail: details.get(linked.id), byId, districts}), {asOf});
  assert.ok(html.includes(`https://montri-th.github.io/luxurybrands/?place=${details.get(linked.id).luxuryPlace}`));
});

test('fitness link appears only when the venue roster lists CityMETER Fitness branches, by the same registry id', () => {
  const row = byId.get('SC-001278');
  assert.ok(row, 'Erawan Bangkok');
  const profile = buildVenueProfile({row, detail: details.get(row.id), byId, districts});
  const fitness = {id: 'research.TH.fitness:02_STORES:POS-FIT-8b70023548ef', name: 'Physique 57 Bangkok · Erawan', brand: 'Physique 57 Bangkok',
    dataset: 'research.TH.fitness', branch: 'Erawan', status: 'source_listed', sourceUrl: 'https://physique57bangkok.com/find-us'};
  const withFitness = renderVenue(profile, {asOf, tenants: {roster: {items: [fitness], meta: {asOf: '2026-10-26'}}, limit: 10}});
  assert.ok(withFitness.includes('href="https://montri-th.github.io/fitness/?venue=SC-001278"'));
  assert.ok(withFitness.includes('ดูฟิตเนสที่นี่ใน CityMETER Fitness'));
  assert.ok(withFitness.includes('ฟิตเนสและสตูดิโอ'), 'role label and dataset label');
  const without = renderVenue(profile, {asOf, tenants: {roster: {items: [{...fitness, id: 'x', dataset: 'research.TH.restaurants'}], meta: {}}, limit: 10}});
  assert.ok(!without.includes('montri-th.github.io/fitness'));
});

test('search finds qualified venues, components and pending records without fuzzy matching', () => {
  const r = searchAll('central', {rows, pending});
  assert.ok(r.qualifiedTotal > 0);
  assert.ok(r.qualified.every(x => x.countable));
  assert.equal(searchAll('', {rows, pending}).qualified.length, 0);
  const somePending = pending.rows[0];
  const p = searchAll(somePending[0], {rows, pending});
  assert.ok(p.pending.includes(0));
  const html = renderSearch(p, {pending, districts, asOf});
  assert.ok(html.includes('ยังยืนยันไม่ได้') && html.includes('ไม่นับ'));
  assert.ok(html.includes(somePending[7] === 'reviewed' ? 'ยังยืนยันไม่ได้' : 'รอตรวจ'));
  assert.equal(searchAll('zzzz-not-a-venue', {rows, pending}).qualifiedTotal, 0);
});

test('context card says the record is not counted, and whether it awaits review or closed unconfirmed', () => {
  const reviewed = pending.rows.findIndex(r => r[7] === 'reviewed');
  assert.ok(reviewed >= 0, 'this snapshot has reviewed records');
  // The 2026-10-25 16:39 export closed every review; an awaiting record is built from a reviewed one.
  let awaiting = pending.rows.findIndex(r => r[7] !== 'reviewed');
  let source = pending;
  if (awaiting < 0) { source = {...pending, rows: [pending.rows[reviewed].slice(0, 7), ...pending.rows]}; awaiting = 0; }
  const a = buildPendingCard(source, awaiting, districts);
  assert.equal(a.id, source.rows[awaiting][0]);
  assert.equal(a.reviewed, false);
  const ha = renderPending(a, {asOf});
  assert.ok(ha.includes('รอตรวจ · ไม่นับ'));
  const b = buildPendingCard(pending, reviewed, districts);
  assert.equal(b.reviewed, true);
  const hb = renderPending(b, {asOf});
  assert.ok(hb.includes('ยังยืนยันไม่ได้ · ไม่นับ'));
  assert.ok(!hb.includes('รอตรวจ ·'));
  assert.equal(buildPendingCard(pending, -1, districts), null);
});

test('the venue panel says how a venue passed: source evidence or an owner category rule', () => {
  const owner = rows.find(r => r.tier === 'owner' && r.ownerRule === 'market');
  const supported = rows.find(r => r.tier === 'supported');
  assert.ok(owner && supported);
  assert.equal(tierReading(owner), 'ผ่านนิยามตามกฎที่เจ้าของข้อมูลยอมรับ · ตลาด');
  assert.equal(tierReading(supported), 'ผ่านนิยามด้วยหลักฐานปัจจุบัน');
  assert.equal(tierReading({tier: 'owner', ownerRule: 'confirmed_managed_retail_component'}), 'เจ้าของข้อมูลยืนยันรายสถานที่ · พื้นที่ค้าปลีกที่บริหารร่วม');
  assert.equal(tierReading({tier: 'owner', ownerRule: 'new_rule'}), 'ผ่านนิยามตามกฎที่เจ้าของข้อมูลยอมรับ · กฎรายประเภท');
  const html = renderVenue(buildVenueProfile({row: owner, detail: details.get(owner.id), byId, districts}), {asOf});
  assert.ok(html.includes('ผ่านนิยามตามกฎที่เจ้าของข้อมูลยอมรับ · ตลาด'));
  const held = rows.find(r => r.countHold === 'count-review');
  if (held) assert.equal(hierarchyReading(held), 'รอตรวจการนับ · ยังไม่นับ');
  const dup = rows.find(r => r.countHold === 'duplicate');
  if (dup) assert.equal(hierarchyReading(dup), 'อาจซ้ำ · ไม่นับแยก');
  assert.equal(hierarchyReading({countable: true, countBasis: 'component-without-qualified-parent'}), '', 'a counted venue carries no caveat pill');
});

test('summaries in panels never count components', () => {
  const all = summarize(rows.filter(r => r.countable));
  assert.equal(all.venues, venues.meta.counts.countable);
});

test('the venue panel names the building it draws: validated host, the building the pin stands in, or none found', () => {
  const host = rows.find(r => r.hasBuilding && r.countable);
  const plain = rows.find(r => !r.hasBuilding && r.countable && hasPoint(r));
  assert.match(buildingReading(host, [], undefined).text, /อาคารของสถานที่/);
  const pinFeature = {properties: {geometry_role: 'pin_building_basemap', height_status: 'basemap_render_height'}};
  assert.match(buildingReading(plain, [pinFeature], 'inside').text, /อาคารที่หมุดตั้งอยู่/);
  assert.match(buildingReading(plain, [pinFeature], 'edge').note, /ไม่เกิน 3 ม\./);
  assert.equal(buildingReading(plain, [], null).text, 'ยังไม่พบอาคารที่ตำแหน่งหมุด');
  assert.equal(buildingReading(plain, [], undefined).text, '', 'not read yet → nothing said');
  const html = renderVenue(buildVenueProfile({row: plain, detail: details.get(plain.id), byId, districts}), {asOf, buildings: [pinFeature], pinState: 'inside'});
  assert.ok(html.includes('อาคารที่หมุดตั้งอยู่') && html.includes('OpenStreetMap'));
});

test('opening: the exact date once when the source gives it, else the year', () => {
  const dated = rows.find(r => details.get(r.id)?.openedDate && r.countable);
  const d = details.get(dated.id);
  const html = renderVenue(buildVenueProfile({row: dated, detail: d, byId, districts}), {asOf});
  const date = thaiDate(d.openedDate);
  assert.ok(html.includes(date), date);
  assert.ok(!html.includes(`${d.yearOpened + 543} · ${date}`), 'the year is not repeated before the date');
  const yearOnly = rows.find(r => { const x = details.get(r.id); return x?.yearOpened && !x.openedDate && r.countable; });
  if (yearOnly) assert.ok(renderVenue(buildVenueProfile({row: yearOnly, detail: details.get(yearOnly.id), byId, districts}), {asOf}).includes(String(details.get(yearOnly.id).yearOpened + 543)));
});

test('venue panel: name and logo first, key figures from reported values, contact chips, qualifiers in the evidence list', () => {
  configureVenueLogos(read('data/venue-logos.json'));
  const branded = rows.find(r => r.countable && getVenueLogo(r.id, r.name) && r.shopCount && details.get(r.id));
  assert.ok(branded, 'fixture: a counted venue with a logo and a shop list');
  const d = details.get(branded.id);
  const html = renderVenue(buildVenueProfile({row: branded, detail: d, byId, districts}), {asOf});
  const at = needle => html.indexOf(needle);
  assert.ok(at('detail-venue-logo') > -1 && at('detail-venue-logo') < at('<h2>'), 'logo before the name');
  assert.ok(at('<h2>') < at('venue-metrics') && at('venue-metrics') < at('<dl class="facts">'), 'name → key figures → facts');
  // owner 2026-11-25 01:10 (D-1): the four figures around the center follow the key figures, before the contact chips
  const withGlance = renderVenue(buildVenueProfile({row: branded, detail: d, byId, districts}), {asOf, glance: '<div class="locale-glance in-head" id="locale-glance-head"></div>'});
  const pos = needle => { const i = withGlance.indexOf(needle); assert.ok(i >= 0, needle); return i; };
  assert.ok(pos('venue-metrics') < pos('id="locale-glance-head"') && pos('id="locale-glance-head"') < pos('<dl class="facts">'), 'key figures → around the center → facts');
  if (withGlance.includes('class="venue-links"')) assert.ok(pos('id="locale-glance-head"') < pos('class="venue-links"'), 'before the contact chips');
  assert.ok(!html.includes('data-action="back"'), 'the back button lives in the panel top row, not in the view');
  assert.ok(html.includes(`>${branded.shopCount.toLocaleString('th-TH')}<`) && html.includes('ร้านข้างใน'), 'D22: the shop-list count, not the older link count');
  // A legacy estimate is never a key figure: tiles carry reported values only.
  const legacyOnly = rows.find(r => { const x = details.get(r.id); return r.countable && x?.size?.legacy?.gla && !x.size.glaReported; });
  if (legacyOnly) {
    const h = renderVenue(buildVenueProfile({row: legacyOnly, detail: details.get(legacyOnly.id), byId, districts}), {asOf});
    const tiles = (h.match(/<div class="metrics compact venue-metrics">([\s\S]*?)<\/div><\/div>/) || [''])[0];
    assert.ok(!/ตร\.ม\./.test(tiles), 'no estimated area in the figures');
    assert.ok(h.includes('พื้นที่เช่าราว'), 'the estimate stays a fact line that reads ราว');
  }
  // Coordinates, the full opening-hours note and the building source sit in the collapsed evidence list.
  const visible = html.replace(/<details[\s\S]*?<\/details>/g, '');
  assert.ok(!/\d+\.\d{6}, \d+\.\d{6}/.test(visible), 'no raw coordinates on the visible panel');
  assert.ok(/\d+\.\d{6}, \d+\.\d{6}/.test(html), 'coordinates in the evidence list');
});

test('opening hours: the source note in brackets moves to the evidence list, the times stay', () => {
  assert.equal(hoursShort('10:00–20:00 (Gaysorn Village property account; operating days not specified)'), '10:00–20:00');
  assert.equal(hoursShort('Daily 10:00–22:00'), 'Daily 10:00–22:00');
  assert.equal(hoursShort('(ตามประกาศ)'), '(ตามประกาศ)', 'nothing but a note: kept as is');
  const noted = rows.find(r => /\)\s*$/.test(details.get(r.id)?.hours || '') && /\d/.test(hoursShort(details.get(r.id).hours)));
  if (noted) {
    const d = details.get(noted.id);
    const html = renderVenue(buildVenueProfile({row: noted, detail: d, byId, districts}), {asOf});
    const visible = html.replace(/<details[\s\S]*?<\/details>/g, '');
    assert.ok(visible.includes(hoursShort(d.hours).replace(/&/g, '&amp;')) && !visible.includes(d.hours.replace(/&/g, '&amp;')));
    assert.ok(html.includes(d.hours.replace(/&/g, '&amp;')), 'the full text is kept in the evidence list');
  }
});

test('phone map cards: the reading of each level with one primary button that opens the panel', () => {
  configureVenueLogos(read('data/venue-logos.json'));
  const insight = summarizeAreaInsight(supply, districts);
  const aha = mapCardAha(insight, {mode: 'auto'});
  assert.ok(aha.includes(`${Math.round(insight.share)}%`) && aha.includes('data-action="open-panel"') && aha.includes('data-action="all-districts"'));
  const branded = rows.find(r => r.countable && getVenueLogo(r.id, r.name) && r.shopCount);
  const venue = mapCardVenue(buildVenueProfile({row: branded, detail: null, byId, districts}));
  assert.ok(venue.includes(branded.name.replace(/&/g, '&amp;')) && venue.includes('venue-logo') && venue.includes(`ร้านข้างใน ${branded.shopCount.toLocaleString('th-TH')} ร้าน`));
  assert.equal((venue.match(/class="btn primary"/g) || []).length, 1, 'one emphasised button');
  assert.ok(venue.includes('data-action="open-panel"') && venue.includes('data-action="back"'));
  const model = buildDistrictModel(summarizeDistricts(supply, districtsInScope(districts, 'BKK')));
  const top = rankAreas(model.areas, {kind: 'district'}).filter(a => a.count > 0)[0];
  const district = mapCardDistrict(buildDistrictProfile({area: top, rows: supply.filter(r => r.districtCode === top.id), rank: 1, of: 50}));
  assert.ok(district.includes('แน่นอันดับ 1 จาก 50') && district.includes(`${top.count.toLocaleString('th-TH')} แห่ง`));
  const search = mapCardSearch(searchAll('เซ็นทรัล', {rows, pending}));
  assert.ok(search.includes('ดูรายการ') && search.includes('data-id="search"'));
});

test('D22: shop figures from the shop list everywhere; missing is not zero; “ข้างในมี” filters by role or facility', () => {
  const listed = supply.filter(r => r.shopCount > 0);
  const sum = summarize(supply);
  assert.equal(sum.stores, listed.reduce((n, r) => n + r.shopCount, 0));
  assert.equal(sum.storeVenues, listed.length);
  assert.equal(sum.stores, [...shopIndex.venues].filter(([id]) => supply.some(r => r.id === id)).reduce((n, [, e]) => n + e.items, 0), 'the index items of the counted venues');
  const none = supply.filter(r => !r.shopCount).slice(0, 5);
  assert.equal(summarize(none).stores, null, 'no list at all reads “—”, never 0');
  const html = renderOverview({insight: summarizeAreaInsight(none, districts), model: buildOverviewModel({rows: none, scopeRows: none, areas: [], readCode: ''}), focusMode: 'none', asOf, shops: shopIndex.meta});
  assert.ok(html.includes('>—<') && !/>0<\/strong><span>ร้านข้างใน/.test(html));
  assert.ok(html.includes('ร้านข้างในจากรายชื่อร้าน') && html.includes('ชุดข้อมูล'), 'the shop source joins the one provenance line');
  // Role filter: the venues whose list has the role; a venue without a list never matches.
  const roles = roleVenueCounts(shopIndex, rows);
  assert.ok(roles.length > 5 && roles[0].venues >= roles.at(-1).venues);
  const fitness = filterVenues(rows, {role: 'fitness'});
  assert.ok(fitness.length > 0 && fitness.every(r => shopIndex.venues.get(r.id)?.roles.has('fitness')));
  assert.equal(fitness.length, roles.find(r => r.role === 'fitness').venues - rows.filter(r => r.countable && r.status !== 'supply' && shopIndex.venues.get(r.id)?.roles.has('fitness')).length);
  for (const role of ['beauty', 'clinic', 'family', 'car', 'hobby', 'gold', 'bank', 'entertainment']) assert.ok(roles.some(r => r.role === role), `${role}: the research datasets have their own role`);
  // Centre facilities: the five pet areas with an official host page (or the owner's report), dated.
  const pets = filterVenues(rows, {role: 'pet-area'});
  assert.equal(pets.length, 5);
  const megabangna = pets.find(r => r.id === 'SC-012204');
  assert.ok(megabangna, 'Mega Park at Mega Bangna');
  const page = renderVenue(buildVenueProfile({row: megabangna, detail: details.get(megabangna.id), byId, districts}), {asOf, shops: shopIndex.meta});
  assert.ok(page.includes('มีพื้นที่สำหรับสัตว์เลี้ยง · Mega Park'));
  assert.ok(/สิ่งอำนวยความสะดวก<\/span><span class="ev-text">พื้นที่สำหรับสัตว์เลี้ยง · หน้าเว็บของศูนย์/.test(page), 'source and basis in the evidence list');
});

test('a place that closed says the day and where that was read; one with a closing day is still counted and says it (0.29.0)', () => {
  const checked = JSON.parse(readFileSync(new URL('../scripts/checked-venues.json', import.meta.url), 'utf8'));
  const all = JSON.parse(readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8')), by = new Map(all.rows.map(r => [r.id, r]));
  const shard = id => { for (let i = 0; i < all.meta.detail.shards; i++) { const s = JSON.parse(readFileSync(new URL(`../data/details/${String(i).padStart(2, '0')}.json`, import.meta.url), 'utf8')); if (s.venues[id]) return s.venues[id]; } return null; };
  assert.equal(all.rows.filter(r => r.closedOn).length, checked.closed.length);
  for (const c of checked.closed) {
    const r = by.get(c.id), d = shard(c.id); assert.equal(r.name, c.name);
    assert.deepEqual([r.status, r.operationGroup, r.closedOn, d.ev.operation.url], ['closed', 'closed_source_evidence', c.on, c.sources[0]], c.name);
    assert.ok(c.sources.every(u => u.startsWith('https://')) && c.on < checked.on, c.name);
    assert.match(statusPill(r), /tone-closed.*ปิดแล้ว<\/span> <span class="hint">\d{1,2} /);
  }
  for (const c of checked.closing) {
    const r = by.get(c.id); assert.deepEqual([r.status, r.countable, r.closes, r.closesBy], ['supply', true, c.on, c.basis], c.name);
    assert.match(statusPill({...r, closes: '2999-01-01'}), /ประกาศวันปิดแล้ว/);
    assert.match(statusPill({...r, closes: '2000-01-01'}), c.basis === 'owner' ? /ถึงวันปิดที่ประกาศแล้ว/ : /มีข่าวว่าปิดแล้ว รอยืนยัน/);
  }
  for (const m of checked.moved) { const r = by.get(m.id), d = shard(m.id); assert.deepEqual([r.lat, r.lon], m.to, m.name); assert.match(d.ev.coordinate.url, /^https:\/\/www\.openstreetmap\.org\/(way|node|relation)\/\d+$/); }
});
