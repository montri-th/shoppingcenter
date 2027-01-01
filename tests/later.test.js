/** Centres that joined between two data rounds (scripts/add-venues.py, DATA_METHOD.md §50). */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {inLocaleSet, laterHTML, LOCALE_GROUPS, beyondHTML, ringRows} from '../js/venue-locale.js';

const read = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const core = read('data/venues.json'), report = read('data/build-report.json'), rows = core.rows, byId = new Map(rows.map(r => [r.id, r]));
const shardOf = (id, n) => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return String(h % n).padStart(2, '0'); };
const added = report.addedRows?.[0], shard = id => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return String(h % core.meta.detail.shards).padStart(2, '0'); };

test('0.28.0: the 79 rows are on the page once, each with its record, and the ones not confirmed stay quiet context', () => {
  assert.equal(added.ids.length + added.context.length, core.meta.inputs['01_VENUES_added'][0].count);
  for (const id of added.ids) { assert.ok(byId.has(id), id); assert.equal(read(`data/details/${shard(id)}.json`).venues[id].id, id); }
  const pending = new Map(read('data/pending.json').rows.map(r => [r[0], r]));
  for (const id of added.context) { assert.ok(!byId.has(id), id); assert.equal(pending.get(id)[7], 'reviewed', id); }
  assert.equal(core.meta.counts.registry, 11765);
  assert.equal(added.ids.filter(id => byId.get(id).countable).length, 53);
});

test('0.29.0: the 24 centres that waited are counted with everyone: no row says «not counted yet», and nothing unknown of them reads as zero', () => {
  assert.equal(rows.filter(r => r.later).length, 0);
  const came = rows.filter(r => added.ids.includes(r.id) && inLocaleSet(r)), placed = came.filter(r => r.located);
  assert.deepEqual([came.length, placed.length], [24, 17]);
  const meta = read('data/locale/meta.json'), cmp = read('data/compare/residents-workers.json'), history = read('data/place-history/meta.json');
  assert.deepEqual(cmp.waiting, placed.map(r => r.id).sort(), 'the workers prior is not made up for them');
  assert.deepEqual(history.later.ids, placed.map(r => r.id).sort(), 'their histories wait, by name');
  const facts = id => read(`data/locale/facts/${shardOf(id, meta.shards)}.json`).venues[id], priors = id => read(`data/locale/priors/${shardOf(id, meta.shards)}.json`).venues[id];
  for (const r of placed) { const f = facts(r.id); assert.ok(f.ring.hotel.n.every(Number.isInteger) && f.units.province, r.id); assert.ok(!priors(r.id), r.id); }
  for (const r of came) if (!r.located) assert.equal(facts(r.id).located, false, `${r.id}: no point, no ring`);
  for (const r of rows) if (r.countable && r.status === 'supply' && LOCALE_GROUPS.includes(r.group)) assert.ok(inLocaleSet(r), r.id);
});

test('a place that joins between two rounds says that what stands around it is not counted yet', () => {
  const r = {...rows.find(x => inLocaleSet(x) && x.located), later: '2027-02-01'}, html = laterHTML(r);
  assert.equal(inLocaleSet(r), false, 'outside every layer of «รอบศูนย์นี้» until the next round');
  assert.match(html, /ยังไม่ได้นับ/); assert.match(html, /not counted yet/); assert.ok(!/ไม่มีข้อมูล|>0</.test(html));
  assert.equal(laterHTML(rows.find(x => inLocaleSet(x))), '');
});

test('0.28.0: a retail area hosted by a place people visit for something else is shown, never counted as a centre', () => {
  const hosted = added.ids.map(id => read(`data/details/${shard(id)}.json`).venues[id]).filter(v => v.venueType === 'hosted_retail_component');
  assert.equal(hosted.length, 4);
  for (const v of hosted) { assert.equal(v.group, 'component', v.name); assert.equal(v.countable, false, v.name); assert.equal(v.countHold, 'component'); }
  assert.ok(existsSync(new URL('../scripts/add-venues.py', import.meta.url)));
});

test('0.29.0: a centre the restaurant map does not reach has no figure and no rank, and the page says why; where the edge cuts a circle the count is “at least”', () => {
  const meta = read('data/locale/meta.json'), m = meta.ring.restaurants, [w, s, e, n] = m.sheet.box;
  const facts = id => read(`data/locale/facts/${shardOf(id, meta.shards)}.json`).venues[id];
  const placed = rows.filter(r => inLocaleSet(r) && r.located), on = r => w <= r.lon && r.lon <= e && s <= r.lat && r.lat <= n;
  const off = placed.filter(r => !on(r));
  assert.equal(placed.length - off.length, m.sheet.centres);
  assert.ok(off.length > 200, 'more than two in five centres stand beyond the sheet');
  for (const r of off) { const f = facts(r.id); assert.equal(f.ring.restaurants, undefined, r.id); assert.ok(f.ring.chain.n.every(Number.isInteger), `${r.id}: the branches of chains are counted in every province`); }
  const far = off[0], html = beyondHTML(meta, facts(far.id), 3000);
  assert.match(html, /ร้านอาหาร: แผนที่ยังไปไม่ถึงที่นี่ จึงไม่มีตัวเลข/); assert.match(html, /the map does not reach here yet/); assert.ok(!/\b0\b/.test(html.replace(/<[^>]+>/g, '')));
  assert.ok(!ringRows(meta, facts(far.id), far, {radius: 3000}).some(x => x.id === 'restaurants'), 'no row, so no 0 and no rank');
  const edge = placed.filter(r => facts(r.id).ring.restaurants?.cut), near = edge.find(r => facts(r.id).ring.restaurants.cut[1]);
  assert.ok(edge.length >= 10 && near);
  assert.match(beyondHTML(meta, facts(near.id), 3000), /จึงเป็นอย่างน้อย/);
  assert.ok(ringRows(meta, facts(near.id), near, {radius: 3000}).find(x => x.id === 'restaurants').partial, 'the star of a count that is “at least”');
  const inside = placed.find(r => on(r) && !facts(r.id).ring.restaurants.cut);
  assert.match(beyondHTML(meta, facts(inside.id), 3000), new RegExp(`เทียบเฉพาะ ${m.sheet.reference.all} ศูนย์`));
});
