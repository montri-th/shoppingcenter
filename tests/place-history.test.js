// Place histories within 1 · 3 · 5 km of a centre (0.19.0 · time-series plan TS-101): data/place-history/meta.json and
// its shards, read by js/place-history.js (the same file in Commercial District).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {PLACE_VIEWS, placeDoc, placesSection, placeViewsOf, validPlaceEntry, validPlacesMeta, PLACES_SCHEMA} from '../js/place-history.js';
import {shardOf} from '../js/details.js';

const read = p => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const meta = read('data/place-history/meta.json');
const shards = Array.from({length: meta.shards}, (_, i) => read(`data/place-history/${String(i).padStart(2, '0')}.json`));
const venues = new Map(shards.flatMap(s => Object.entries(s.venues)));
const rows = read('data/venues.json').rows.filter(r => r.countable && ['mall', 'community', 'outlet'].includes(r.group) && (r.status === 'supply' || r.closedOn));
const later = new Set(meta.later?.ids || []);   // counted with everyone since 0.29.0, their histories at the next read of them
const joined = new Set((read('data/build-report.json').addedRows || []).flatMap(a => a.ids));
const CAVEAT = /caveat|ข้อจำกัด|ไม่ใช่|ไม่นับในจำนวน|ช่องว่างตลาด|ทำเลทอง/;
const visible = html => html.replace(/<details[\s\S]*?<\/details>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const title = {th: 'สถานที่รอบศูนย์นี้เปลี่ยนไปอย่างไร', en: 'How the places around this center have changed'};

test('the meta names every series, its sources, the rings and the shard hash', () => {
  assert.ok(validPlacesMeta(meta));
  assert.equal(meta.target, 'venue');
  assert.deepEqual(meta.radii, [1000, 3000, 5000]);
  const settled = rows.filter(r => !later.has(r.id));
  assert.equal(meta.scopes, settled.filter(r => r.located && r.lat != null && r.lon != null).length);
  assert.equal(meta.placed.check.scopes, settled.filter(r => !joined.has(r.id)).length);
  assert.ok(!JSON.stringify(meta).match(/docs\.google\.com|drive\.google\.com|landometer\.com\/api/), 'no private or production address');
});

test('every located centre has its three rings in the shard its id hashes to; none other', () => {
  const located = rows.filter(r => r.located && r.lat != null && r.lon != null && !later.has(r.id));
  assert.equal(venues.size, located.length);
  // (0.29.0) the centers that joined since the last read wait by name: the page says «not counted yet», never «no point»
  for (const id of later) assert.ok(!venues.has(id) && rows.find(r => r.id === id)?.located, id);
  for (const r of located) {
    const shard = shards[shardOf(r.id, meta.shards)];
    assert.ok(shard.schema === PLACES_SCHEMA && shard.venues[r.id], r.id);
    for (const m of meta.radii) assert.ok(validPlaceEntry(shard.venues[r.id].rings[String(m)], meta), `${r.id} ${m}`);
  }
});

test('a wider ring never holds fewer places; missing is never 0', () => {
  for (const [id, v] of venues) {
    const [a, b, c] = meta.radii.map(m => v.rings[String(m)]);
    for (const k of [...PLACE_VIEWS, 'health']) {
      const of = e => e[k]?.of ?? 0;
      assert.ok(of(a) <= of(b) && of(b) <= of(c), `${id} ${k}`);
    }
    for (const e of [a, b, c]) {
      for (const k of PLACE_VIEWS) {
        if (!e[k] || ['opened', 'events'].includes(meta.series[k].kind)) continue;
        e[k].n.forEach((n, i) => assert.equal(n === 0, e[k].v[i] === null, `${id} ${k} ${i}`));
      }
    }
  }
});

test('the section reads in Thai and English, with no caveat words and one short provenance line', () => {
  const id = [...venues.keys()].find(i => placeViewsOf(venues.get(i).rings['3000']).length >= 3);
  const e = venues.get(id).rings['3000'];
  for (const lang of ['th', 'en']) {
    for (const view of placeViewsOf(e)) {
      const html = placesSection(e, meta, {title, scope: {th: 'ภายใน 3 กม. จากจุดของศูนย์', en: "within 3 km of the center's point"}, view, lang,
        radius: {value: 3000, options: meta.radii}});
      const text = visible(html);
      assert.ok(!CAVEAT.test(text), `${lang} ${view}: ${text.match(CAVEAT)?.[0]}`);
      if (lang === 'en') assert.ok(!/[\u0E00-\u0E7F]/.test(text), `${view}: Thai left on the English page`);
      assert.equal((html.match(/place-history-source/g) || []).length, 1);
      assert.equal((html.match(/data-place-radius=/g) || []).length, 3);
    }
  }
  assert.match(visible(placesSection(null, null, {title, lang: 'th', unplaced: true})), /ยังไม่มีพิกัด/);
});

test('ridership is monthly and says the months with part of their days', () => {
  const id = [...venues.keys()].find(i => venues.get(i).rings['1000']['rail-riders']);
  const e = venues.get(id).rings['1000'];
  const doc = placeDoc(e, meta, 'rail-riders', 'scope');
  assert.equal(doc.time.grain, 'month');
  assert.equal(doc.areas.scope.length, 51);
  assert.match(visible(placesSection(e, meta, {title, scope: {th: 'ภายใน 1 กม.', en: 'within 1 km'}, view: 'rail-riders', lang: 'th'})), /มีข้อมูลไม่ครบทุกวัน/);
});
