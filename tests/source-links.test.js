/**
 * Where a field's evidence is, on the page: a link when there is one; the site's name when the page's own address carries
 * a contact detail (`…Site`, `…Withheld`); the words for a CityMETER record, which has no public page of its own. The
 * venue and the shop never disappear, and the panel shows no telephone number (scripts/publication_filter.py).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {evidenceSource, CITYMETER_SOURCES} from '../js/evidence.js';
import {prepareRows} from '../js/model.js';
import {indexDistricts} from '../js/areas.js';
import {buildVenueProfile} from '../js/profile-model.js';
import {renderVenue, renderTenantList} from '../js/panel.js';
import dictionary from '../js/lang-en.js';

const read = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rows = prepareRows(read('data/venues.json').rows), byId = new Map(rows.map(r => [r.id, r]));
const districts = indexDistricts(read('data/districts.geojson'));
const details = new Map(readdirSync(new URL('../data/details/', import.meta.url)).flatMap(f => Object.entries(read(`data/details/${f}`).venues)));
const panel = id => renderVenue(buildVenueProfile({row: byId.get(id), detail: details.get(id), byId, districts}), {asOf: '2026-12-14'});
const WHY = 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ';

test('evidence is a link, a CityMETER record in words, or a site by its name', () => {
  assert.deepEqual(evidenceSource({url: 'https://example.org/a'}), {url: 'https://example.org/a'});
  assert.deepEqual(evidenceSource('CityMETER shopping centre record'), {words: 'ระเบียนศูนย์การค้าของ CityMETER'});
  assert.deepEqual(evidenceSource({url: '', urlSite: 'example.org', urlWithheld: 'line_id'}), {site: 'example.org'});
  assert.deepEqual(evidenceSource({url: ''}), {});
  const english = text => dictionary.exact?.[text] ?? dictionary[text];
  for (const words of [...Object.values(CITYMETER_SOURCES), 'ไม่แสดงลิงก์', WHY]) assert.ok(english(words), `${words} has English words`);
});

test('every source word of the data has a name on the page', () => {
  const seen = new Set();
  (function walk(o) {
    if (typeof o === 'string') { if (/^CityMETER .*(?:record|layer)$/.test(o)) seen.add(o); } else if (o && typeof o === 'object') Object.values(o).forEach(walk);
  })([...details.values()]);
  assert.ok(seen.size >= 4);
  for (const words of seen) assert.ok(CITYMETER_SOURCES[words], words);
});

test('a venue with withheld evidence keeps its panel and names the site once per reading; no telephone number, no second id', () => {
  const held = [...details].filter(([, d]) => Object.values(d.ev || {}).some(e => e?.urlWithheld));
  assert.ok(held.length > 20);
  for (const [id, d] of held.filter(([id]) => byId.has(id)).slice(0, 40)) {
    const html = panel(id), sites = Object.values(d.ev).filter(e => e?.urlWithheld).map(e => e.urlSite);
    for (const site of new Set(sites)) assert.ok(html.includes(`<span class="source-site" translate="no">${site}</span>`), `${id} names ${site}`);
    assert.ok(html.includes(WHY) && !html.includes('href="tel:'), id);
  }
  for (const d of details.values()) assert.ok(!('phone' in d) && !('citymeterId' in d));
});

test('a withheld website is named in the row of links; a shop with a withheld page keeps its place in the list', () => {
  const id = [...details].find(([key, d]) => d.websiteWithheld && byId.has(key))[0];
  assert.match(panel(id), new RegExp(`<span class="chip-link is-text"><span class="source-held"[^>]*><span class="source-site" translate="no">${details.get(id).websiteSite}`));
  const roster = readdirSync(new URL('../data/tenants/', import.meta.url)).filter(f => /^\d\d\.json$/.test(f)).flatMap(f => Object.values(read(`data/tenants/${f}`).venues)).flatMap(v => v.items);
  const item = roster.find(x => x.sourceWithheld);
  assert.ok(item && !item.sourceUrl && item.sourceSite);
  const html = renderTenantList({id: 'x', name: 'x'}, {roster: {items: [item], meta: {}}, role: 'all', query: '', limit: 10});
  assert.ok(html.includes(`>${item.sourceSite}</span>`) && html.includes('ไม่แสดงลิงก์') && html.includes(`data-tenant-id="${item.id}"`));
});
