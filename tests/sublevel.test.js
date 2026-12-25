/**
 * Province → district → subdistrict on Shopping Center (js/sublevel.js, js/venue-level.js, js/app.js, js/panel.js#renderDistrict).
 *
 * The page's own options (createSubLevel), its openLevel and its openDistrict are read from js/app.js and run here on the
 * published data. tests/fixtures/subdistricts-cut.json holds two districts of the outline files CityMETER · Administrative
 * Area publishes, their rows as published.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterVenues, prepareRows, hasPoint, summarize, provinceByCode, DEFAULT_GROUP} from '../js/model.js';
import {indexDistricts, summarizeDistricts, districtLabel} from '../js/areas.js';
import {buildVenueModel, buildSubProfile, subareasHtml, venueKey, densityRank} from '../js/venue-level.js';
import {renderDistrict, mapCardDistrict} from '../js/panel.js';
import {buildBreadcrumb, DATASET} from '../js/breadcrumb.js';
import {createSubLevel, districtOfCode, provinceOfCode} from '../js/sublevel.js';
import {buildMapStyle, DATA_FILL_BEFORE} from '../js/map-style.js';
import {createCodec, serialize} from '../js/shell/url.js';
import {SUBAREA_BASE, openedBy} from '../js/shell/subareas.js';
import {registerDictionary, registerNames, translate} from '../js/shell/i18n.js';
import SHOPPING_EN from '../js/lang-en.js';

const DISTRICTS = ['1007', '5001'], EVERY = '';
const read = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = read('tests/fixtures/subdistricts-cut.json'), districts = indexDistricts(read('data/districts.geojson'));
const all = prepareRows(read('data/venues.json').rows);
for (const r of all) r.area = r.districtCode || '';
const names = d => { const a = districts.get(d), p = provinceByCode(a.province); return {district: {th: districtLabel(a), en: a.en}, province: {th: p.th, en: p.en}}; };
/** The first view reads centres only; a reader can show every type, or one of them. */
const FILTERS = [{group: DEFAULT_GROUP}, {group: EVERY}, {group: 'market'}, {group: EVERY, status: 'planned'}];

function pageLevel({missing = false, lang = 'th'} = {}) {
  const made = /const subs = createSubLevel\((\{[\s\S]*?\n\})\);/.exec(app)?.[1];
  assert.ok(made, 'the page makes its level in js/app.js');
  const fetchJSON = async url => { const code = url.replace(SUBAREA_BASE, '').replace('.json', ''); if (missing || !cut[code]) throw Object.assign(new Error('not found'), {status: 404}); return cut[code]; };
  const scope = {fetchJSON, LANG: lang, DATASET, buildVenueModel, hasPoint, onOutlines() {}, partial() {}, console: {warn() {}}};
  return createSubLevel(new Function(...Object.keys(scope), `return (${made});`)(...Object.values(scope)));
}
const world = async options => { const subs = pageLevel(options); for (const d of DISTRICTS) await subs.ensure(d); return subs; };

test('the subdistricts and the venues without one are the figure of the district, under every filter', async () => {
  assert.match(app, /for \(const r of state\.all\) r\.area = r\.districtCode \|\| '';/, 'the page gives each venue its district as here');
  const subs = await world();
  for (const f of FILTERS) for (const d of DISTRICTS) {
    const rows = filterVenues(all, f), page = summarizeDistricts(rows, [districts.get(d)])[0].count, level = subs.open(d, rows, 'count'), at = level.areas.map(a => level.get(a.id));
    assert.equal(level.total, page, `${d} ${JSON.stringify(f)}: the figure the page shows`);
    assert.equal(at.reduce((n, a) => n + a.value, 0) + level.lost.value, page);
    for (const a of at) { if (a.state === 'zero') assert.equal(level.lost.count, 0); assert.equal(Boolean(a.fill), a.state === 'measured' || a.state === 'zero'); }
    // The colour is venues per km², the page's own reading of an area: the densest has the last of the 41 samples.
    const held = at.filter(a => a.value).sort((a, b) => b.density - a.density);
    if (held.length > 1 && held[0].density > held.at(-1).density) { assert.equal(held[0].fill, level.model.ramp.lut.at(-1)); assert.equal(held.at(-1).fill, level.model.ramp.lut[0]); }
    if (held.length) assert.deepEqual(densityRank(level, held[0].id), {rank: 1, of: held.length});
  }
});

test('the panel of a subdistrict is the panel of its district, one level down', async () => {
  const subs = await world();
  for (const d of DISTRICTS) {
    const rows = filterVenues(all, {group: EVERY}), level = subs.open(d, rows, 'count'), n = names(d), own = rows.filter(r => r.districtCode === d);
    const profiles = level.areas.map(a => buildSubProfile(level, a.id, {view: subs.view(level, a.id, {names: n}), names: n})), lost = own.filter(r => !subs.placeOf(r).code);
    assert.equal(profiles.reduce((s, p) => s + p.summary.venues, 0) + lost.length, summarize(own).venues);
    for (const g of summarize(own).groups) assert.equal(profiles.reduce((s, p) => s + (p.groups.find(x => x.id === g.id)?.count || 0), 0) + lost.filter(r => r.group === g.id).length, g.count, g.id);
    const top = [...profiles].sort((a, b) => b.density - a.density)[0], html = renderDistrict(top, {asOf: '2026-12-14'}), card = mapCardDistrict(top);
    assert.ok(html.includes(`<h2>${top.sub.word}${top.name}</h2>`) && html.includes(`data-action="select-district" data-id="${d}">${n.district.th}</button> · แน่นอันดับ 1 จาก`));
    assert.ok(html.includes(top.sub.boundary) && card.includes(top.label)); assert.equal((html.match(/class="hint panel-foot"/g) || []).length, 1, 'one provenance line');
    assert.doesNotMatch(html + card, /undefined|NaN|null|กรมแผนที่ทหาร/, 'the boundary is the one the subdistrict is counted in');
    // The district's own panel stays as it was, and gains the list.
    const list = subareasHtml(level, subs.store.unitsOf(d), {names: n});
    for (const a of level.areas) assert.equal(list.split(`data-action="select-sub" data-id="${a.id}"`).length - 1, 1, 'every subdistrict once');
    assert.match(list, /ตร\.กม\./); assert.equal(/ไม่ระบุ(แขวง|ตำบล)/.test(list), level.lost.count > 0);
  }
});

test('a subdistrict without a venue is not said to have none while the district holds one nobody can place', async () => {
  const subs = await world(), d = '1007', rows = filterVenues(all, {group: DEFAULT_GROUP}).filter(r => r.districtCode === d), code = subs.placeOf(rows[0]).code;
  const away = {...rows[0], lat: rows[0].lat + 3}, level = subs.open(d, [...rows.filter(r => subs.placeOf(r).code !== code), away], 'count'), x = level.get(code), n = names(d);
  assert.deepEqual([x.value, x.state, x.fill, level.lost.count], [0, 'unknown', null, 1]); assert.equal(level.total, rows.filter(r => subs.placeOf(r).code !== code).length + 1);
  const p = buildSubProfile(level, code, {view: subs.view(level, code, {names: n}), names: n}), html = renderDistrict(p, {asOf: '2026-12-14'});
  assert.match(html, /ยังไม่พบสถานที่ที่ระบุแขวงนี้ได้/); assert.doesNotMatch(html + mapCardDistrict(p), /0 แห่ง|>0</);
  assert.match(venueKey(level, {names: n}).hatch, /ยังไม่ทราบ/); assert.equal(venueKey(subs.open(d, rows, 'count'), {names: n}).hatch, '');
});

test('an address with a subdistrict opens it; one with a code no outline holds, or without the outlines, opens its district', async () => {
  const levels = /levels: (\[[^\]]*\]), place: (\{[^}]*\})/.exec(app);
  const codec = createCodec({dataset: 'x', levels: new Function(`return ${levels[1]}`)(), place: new Function(`return ${levels[2]}`)(), provinceOf: (code, kind) => (kind === 'S' ? provinceOfCode(code) : districts.get(code)?.province || '')});
  const text = /\nfunction openLevel\(\) \{[\s\S]*?\n\}\n/.exec(app)?.[0], at = /\nconst openDistrict = [^\n]*\n/.exec(app)?.[0];
  assert.ok(text && at, 'openLevel and openDistrict stand in js/app.js');
  const run = (state, subs) => new Function('state', 'subs', 'districtOfCode', `${at}${text} openLevel(); return state;`)(state, subs, districtOfCode);
  const subs = await world(), away = await world({missing: true}), rows = filterVenues(all, {group: DEFAULT_GROUP});
  const make = id => ({panel: {mode: 'sub', id}, get sub() { return this.panel.mode === 'sub' ? this.panel.id : ''; }, scopeRows: rows, subLevel: null});
  for (const d of DISTRICTS) {
    const province = provinceOfCode(d), code = subs.open(d, rows, 'count').areas[0].id;
    assert.equal(codec.decode(`?d=x&at=${province}/S/${code}`).own.get('sub'), code);
    assert.equal(serialize(codec.encode(new URLSearchParams({sub: code}))), `d=x&at=${province}/S/${code}`);
    const open = run(make(code), subs), unknown = run(make(`${d}99`), subs);
    assert.deepEqual([open.fell, open.sub, open.subLevel.district], [undefined, code, d]);
    assert.deepEqual([unknown.fell, unknown.panel, unknown.subLevel.district], [true, {mode: 'district', id: d}, d]);
    away.open(d, rows, 'count'); await new Promise(resolve => setTimeout(resolve, 0));
    const none = run(make(code), away); assert.deepEqual([none.panel, none.subLevel], [{mode: 'district', id: d}, null]);
    assert.deepEqual(openedBy({province, kind: 'S', code: `${d}99`}, subs.store), {province, district: d, sub: ''});
    const crumbs = buildBreadcrumb({province, district: districts.get(d), sub: subs.crumb(code), venue: {id: 'x', label: 'x'}});
    assert.deepEqual(crumbs.map(c => c.level).slice(0, 4), ['country', 'province', 'area', 'sub']); assert.match(crumbs[3].label, province === 'BKK' ? /^แขวง/ : /^ตำบล/);
  }
  assert.match(app, /^ {2}'subareas': \[/m, 'the page has words for the part that is missing');
});

test('an English page reads a subdistrict in English', async () => {
  registerDictionary(SHOPPING_EN);
  const subs = await world({lang: 'en'}), rows = filterVenues(all, {group: DEFAULT_GROUP});
  registerDictionary({exact: {'แขวง': 'Subdistrict', 'ตำบล': 'Subdistrict'}});      // js/sublevel.js registers them on an English page
  for (const d of DISTRICTS) {
    const n = names(d), level = subs.open(d, rows, 'count'), top = level.areas.map(a => ({a, x: level.get(a.id)})).sort((p, q) => q.x.value - p.x.value)[0].a;
    registerNames([[n.district.th, n.district.en], [n.province.th, n.province.en], [`${subs.word(level)}${top.name}`, top.nameEn]]);
    const p = buildSubProfile(level, top.id, {view: subs.view(level, top.id, {names: n}), names: n, lang: 'en'}), html = renderDistrict(p, {asOf: '2026-12-14'});
    // The head and the provenance line; the names of the venues are the business of tests/english.test.js.
    for (const part of [/<section class="detail-head">[\s\S]*?<\/section>/.exec(html)[0], /<p class="hint panel-foot">[\s\S]*$/.exec(html)[0], mapCardDistrict(p)]) {
      for (const text of part.replace(/<[^>]+>/g, '\n').split('\n').map(x => x.trim()).filter(x => /[ก-๎]/.test(x))) assert.ok(translate(text) && !/[ก-๎]/.test(translate(text)), `no English for “${text}”`);
    }
    assert.doesNotMatch(subareasHtml(level, subs.store.unitsOf(d), {lang: 'en', names: n}).replace(/<(\w+)[^>]* lang="th"[^>]*>[^<]*<\/\1>/g, '') + Object.values(venueKey(level, {lang: 'en', names: n})).join(), /[ก-๎]/);
  }
});

test('the colours lie over the flat footprints and under the water, in both themes', () => {
  assert.match(app, /subs\.install\(map, \{container: \$\('map'\), beforeId: dataFillBeforeId\(map\),/);
  for (const theme of ['light', 'dark']) {
    const ids = buildMapStyle(theme).layers.map(l => l.id), at = ids.indexOf(DATA_FILL_BEFORE);
    assert.ok(ids.includes('building') && ids.indexOf('building') < at, `${theme}: a footprint never stands over a data colour`);
    assert.ok(at <= ids.indexOf('water'), `${theme}: a river stays water`);
  }
});
