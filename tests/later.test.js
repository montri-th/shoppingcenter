/** Centres that joined between two data rounds (scripts/add-venues.py, DATA_METHOD.md §50). */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {inLocaleSet, laterHTML, LOCALE_GROUPS} from '../js/venue-locale.js';

const read = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const core = read('data/venues.json'), report = read('data/build-report.json'), rows = core.rows, byId = new Map(rows.map(r => [r.id, r]));
const added = report.addedRows?.[0], shard = id => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return String(h % core.meta.detail.shards).padStart(2, '0'); };

test('0.28.0: the 79 rows are on the page once, each with its record, and the ones not confirmed stay quiet context', () => {
  assert.equal(added.ids.length + added.context.length, core.meta.inputs['01_VENUES_added'][0].count);
  for (const id of added.ids) { assert.ok(byId.has(id), id); assert.equal(read(`data/details/${shard(id)}.json`).venues[id].id, id); }
  const pending = new Map(read('data/pending.json').rows.map(r => [r[0], r]));
  for (const id of added.context) { assert.ok(!byId.has(id), id); assert.equal(pending.get(id)[7], 'reviewed', id); }
  assert.equal(core.meta.counts.registry, 11765);
  assert.equal(added.ids.filter(id => byId.get(id).countable).length, 53);
});

test('0.28.0: a new centre is on the map and counted, and says that what stands around it is not counted yet', () => {
  const later = rows.filter(r => r.later);
  assert.equal(later.length, 24);
  for (const r of later) {
    assert.ok(added.ids.includes(r.id) && r.countable && r.status === 'supply' && LOCALE_GROUPS.includes(r.group), r.id);
    assert.equal(inLocaleSet(r), false, `${r.id}: outside every layer of «รอบศูนย์นี้» until the next round`);
    const html = laterHTML(r); assert.match(html, /ยังไม่ได้นับ/); assert.match(html, /not counted yet/); assert.match(html, /มกราคม 2570/); assert.ok(!/ไม่มีข้อมูล|>0</.test(html));
  }
  const settled = rows.find(r => inLocaleSet(r)); assert.equal(laterHTML(settled), '');
  for (const r of rows) if (!r.later && r.countable && r.status === 'supply' && LOCALE_GROUPS.includes(r.group)) assert.ok(inLocaleSet(r), r.id);
});

test('0.28.0: a retail area hosted by a place people visit for something else is shown, never counted as a centre', () => {
  const hosted = added.ids.map(id => read(`data/details/${shard(id)}.json`).venues[id]).filter(v => v.venueType === 'hosted_retail_component');
  assert.equal(hosted.length, 4);
  for (const v of hosted) { assert.equal(v.group, 'component', v.name); assert.equal(v.countable, false, v.name); assert.equal(v.countHold, 'component'); }
  assert.ok(existsSync(new URL('../scripts/add-venues.py', import.meta.url)));
});
