// “รอบศูนย์นี้” 0.14.0 — the profile layer (data/profile, scripts/build-profile.py, js/venue-profile.js; DATA_METHOD.md §35):
// 13 more datasets under the crossing rule, the profiles of each group, the price level of all readings and the centers
// with alike surroundings, read inside the section's own blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {shardOf} from '../js/details.js';
import {translate} from '../js/shell/i18n.js';
import {registerLocaleDictionary, registerLocaleNames, registerLocaleSignalNames} from '../js/venue-locale-i18n.js';
import {renderLocale, renderLocalePriors, ringRows, highlightRows, inLocaleSet, setLocaleOption, localeShardPath, RADII, fewPointsHTML} from '../js/venue-locale.js';
import {PROFILE_SCHEMA, FEW_POINTS, PERSONAS, SEGMENT_OF, PRICE_WORDS, profileShardPath, profileMeta, profileFacts, whoExtras, alikeBlockHTML, alikeIds,
  segmentPersonas, shownPersonas, clearWords, priceStep, weekLevels, peakHours, useWords, readingWords} from '../js/venue-profile.js';
import {buildTenantIndex, alikeGaps} from '../js/tenants.js';

const ROOT = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'));
const base = read('data/locale/meta.json');
const pm = read('data/profile/meta.json');
const rows = read('data/venues.json').rows;
const byId = new Map(rows.map(r => [r.id, r]));
const set = rows.filter(inLocaleSet);
const located = set.filter(r => r.located);
const rec = id => read(profileShardPath(id, pm.shards)).venues[id] || null;
const shard = (kind, id) => read(localeShardPath(kind, id, base.shards)).venues[id] || null;
const index = buildTenantIndex(read('data/tenant-index.json'));
const CENTRALWORLD = 'SC-001245';
const THAI = /[ก-ฺเ-๎]/;
const reset = () => { setLocaleOption('radius', 3000); setLocaleOption('universe', 'all'); setLocaleOption('open', {price: false, alike: false, 'seg-residents': false, 'seg-students': false, 'seg-workers': false, 'seg-visitors': false}); };

test('profile: one record per located center of the set, keyed like the locale shards, tied to the base release', () => {
  assert.equal(pm.schema, PROFILE_SCHEMA);
  assert.equal(pm.shards, 64);
  assert.deepEqual(pm.radii, [...RADII]);
  assert.equal(pm.sources.locale, base.release.id, 'built on the published locale release');
  assert.equal(pm.reference.n, base.reference.n);
  assert.equal(pm.venues, located.length);
  const files = readdirSync(new URL('data/profile/', ROOT)).filter(f => f !== 'meta.json');
  assert.equal(files.length, pm.shards);
  let n = 0;
  for (const f of files) {
    const venues = read(`data/profile/${f}`).venues;
    for (const id of Object.keys(venues)) {
      n++;
      assert.equal(String(shardOf(id, pm.shards)).padStart(2, '0') + '.json', f, id);
      assert.ok(byId.get(id)?.located && inLocaleSet(byId.get(id)), id);
    }
  }
  assert.equal(n, located.length);
  for (const d of Object.values(pm.sources.demos)) assert.match(d.sha256, /^[0-9a-f]{64}$/);
  for (const d of Object.values(pm.sources.registers)) assert.match(d.exportSha256, /^[0-9a-f]{64}$/);
});

test('profile: counts grow with the radius, kinds add up, ranks are mid-ranks in 0–100', () => {
  for (const r of located.slice(0, 200)) {
    const x = rec(r.id);
    for (const id of pm.order) {
      const ns = RADII.map(R => x.r[String(R)].x[id][0]);
      assert.ok(ns[0] <= ns[1] && ns[1] <= ns[2], `${r.id} ${id} ${ns}`);
      for (const R of RADII) {
        const [n, sub] = x.r[String(R)].x[id];
        assert.equal(sub.reduce((a, b) => a + b, 0), n, `${r.id} ${id} ${R}`);
      }
      for (const u of x.p[id]) for (const p of u) assert.ok(p == null || (p >= 0 && p <= 100), `${r.id} ${id} ${p}`);
    }
  }
});

test('profile: the price level is the mean of at least two readings; never a reading below its minimum records', () => {
  let levels = 0;
  for (const r of located) {
    const x = rec(r.id);
    for (const R of RADII) {
      const {lv, c} = x.r[String(R)].pr;
      const ps = Object.values(c).map(v => v[2]);
      for (const [id, v] of Object.entries(c)) if (id !== 'lux') assert.ok(v[1] >= pm.price.min[id], `${r.id} ${id} ${v}`);
      if (ps.length < pm.price.levelMin) assert.equal(lv, null);
      else { levels++; assert.ok(Math.abs(lv - ps.reduce((a, b) => a + b, 0) / ps.length) < 0.06, `${r.id} ${R}`); }
    }
  }
  assert.ok(levels > located.length * 2, 'most centers have a level at most radii');
  assert.equal(priceStep(19.9), 0); assert.equal(priceStep(20), 1); assert.equal(priceStep(80), 4); assert.equal(priceStep(100), 4);
  assert.deepEqual(PRICE_WORDS.map(w => w[0]), ['ต่ำ', 'ค่อนข้างต่ำ', 'กลาง', 'ค่อนข้างสูง', 'สูง'], 'the page’s own price words (owner D-3)');
});

test('profile: alike centers are farther than 5 km and than twice the radius, never of the same complex, most alike first', () => {
  const fam = r => new Set([r.id, ...(r.children || []), ...(r.parentId ? [r.parentId] : [])]);
  for (const r of located) {
    const x = rec(r.id);
    for (const R of RADII) {
      const sim = x.r[String(R)].sim;
      assert.ok(sim.length <= pm.sim.keep);
      for (let k = 0; k < sim.length; k++) {
        const [id, all, mix, sc, pr, dkm, osc] = sim[k];
        assert.ok(byId.get(id)?.located && inLocaleSet(byId.get(id)), id);
        assert.ok(!fam(r).has(id) && !fam(byId.get(id)).has(r.id), `${r.id} ~ ${id}`);
        assert.ok(dkm >= Math.max(5, 2 * R / 1000) - 0.5, `${r.id} ~ ${id} ${dkm} km at ${R}`);
        assert.ok(all >= pm.sim.floor && all <= 1 && mix >= 0 && sc >= 0 && (pr == null || pr >= 0), `${r.id} ~ ${id}`);
        assert.equal(osc.length, 3);
        if (k) assert.ok(sim[k - 1][1] >= all);
      }
    }
  }
});

test('the section reads the 15 datasets as every other ring; few points are listed apart; the uncounted lists drop them', () => {
  const meta = profileMeta(base, pm);
  assert.equal(profileMeta(base, pm), meta, 'memoised');
  const few = pm.order.filter(id => pm.datasets[id].located / pm.datasets[id].eligible < FEW_POINTS);
  assert.deepEqual(meta.fewPoints, few);
  assert.ok(few.length < pm.order.length);
  assert.equal(pm.order.length, 15, 'ten kinds of shops and places with a demo of their own since December, the services register, tourism, housing estates, parks and places of worship; restaurant chains are a ring of data/locale since 0.29.0');
  const inGroups = meta.ringGroups.flatMap(g => g.datasets);
  for (const id of pm.order) assert.equal(inGroups.includes(id), !few.includes(id), id);
  for (const id of base.ringGroups.flatMap(g => g.datasets)) assert.ok(inGroups.includes(id), `${id} stays`);
  // registers the base release listed as uncounted are counted now
  const counted = new Set(Object.values(pm.datasets).flatMap(d => [d.sourceKind === 'research_master' ? d.sourceRef : null, d.registry]).filter(Boolean));
  assert.ok(counted.has('research.TH.bank') && counted.has('research.TH.massage_spa') && counted.has('research.TH.apparel'), 'a demo names the register whose place it took');
  for (const x of meta.notCounted) assert.ok(!counted.has(x.id), x.id);
  // (0.15.0) parks and places of worship are counted from OpenStreetMap: their registers leave the uncounted list
  assert.ok(base.notCounted.some(x => x.id === 'research.TH.park') && base.notCounted.some(x => x.id === 'research.TH.temple'));
  for (const id of ['research.TH.park', 'research.TH.temple']) assert.ok(!meta.notCounted.some(x => x.id === id), id);
  assert.equal(pm.datasets.park.sourceKind, 'osm');
  assert.equal(pm.datasets.temple.registry, 'research.TH.temple');
  for (const id of meta.unplaced) assert.ok(!counted.has(String(base.ring[id].sourceRef).split(':')[0]), id);
  const facts = profileFacts(shard('facts', CENTRALWORLD), rec(CENTRALWORLD), pm);
  const rr = ringRows(meta, facts, byId.get(CENTRALWORLD));
  assert.equal(rr.length, inGroups.length);
  const bank = rr.find(r => r.id === 'bank');
  assert.equal(bank.count, rec(CENTRALWORLD).r['3000'].x.bank[0]);
  assert.equal(bank.p, rec(CENTRALWORLD).p.bank[0][1]);
  assert.ok(!bank.partial, 'nine in ten branches have a point since January 2027');
  const chain = rr.find(r => r.id === 'chain');
  assert.equal(chain.count, shard('facts', CENTRALWORLD).ring.chain.n[1]);
  assert.ok(chain.partial, 'a set with points for under 90% keeps its star');
  // highlights still come only from complete datasets
  for (const r of highlightRows(rr)) assert.ok(!r.partial);
  const line = fewPointsHTML(meta, byId.get(CENTRALWORLD), 'Bangkok');
  if (few.length) assert.match(line, /มีพิกัดไม่ถึง 10%/);
  else assert.equal(line, '', 'no dataset under 10%: no line');
  // (0.15.0) every dataset has points for 10% or more since the masters were filled in; the line on a copy where one has few
  const pmFew = structuredClone(pm);
  pmFew.datasets.arts.located = Math.floor(pmFew.datasets.arts.eligible * FEW_POINTS) - 1;
  const metaFew = profileMeta(base, pmFew);
  assert.deepEqual(metaFew.fewPoints, [...few, 'arts'].filter((x, i, a) => a.indexOf(x) === i));
  assert.ok(!metaFew.ringGroups.flatMap(g => g.datasets).includes('arts'), 'a dataset with few points leaves the groups');
  assert.match(fewPointsHTML(metaFew, byId.get(CENTRALWORLD), 'Bangkok'), /มีพิกัดไม่ถึง 10%/);
});

test('profiles: every profile of the data has words and a week, belongs to one group, and the cards show at most three', () => {
  for (const id of Object.keys(pm.uses)) {
    assert.ok(PERSONAS[id], id);
    assert.ok(SEGMENT_OF[id], id);
    assert.equal(PERSONAS[id].week.length, 2);
    for (const d of PERSONAS[id].week) assert.equal(d.length, 24);
    const lv = weekLevels(PERSONAS[id].week);
    assert.ok(lv.flat().every(v => v >= 1 && v <= 5) && lv.flat().includes(5), id);
  }
  assert.equal(peakHours([...Array(11).fill(1), 5, 5, 5, ...Array(10).fill(1)]), '11:00–14:00');
  assert.deepEqual(clearWords(80), ['ชัดมาก', 'very clear']);
  assert.deepEqual(clearWords(50), ['ชัด', 'clear']);
  assert.deepEqual(shownPersonas([['office', 40, []], ['gov', 49, []], ['uni', 51, []]]).map(x => x[0]), ['office', 'uni']);
  for (const r of located.slice(0, 120)) {
    for (const R of RADII) for (const seg of ['residents', 'students', 'workers', 'visitors']) {
      const list = segmentPersonas(rec(r.id), R, seg);
      assert.ok(list.length <= 3);
      for (const x of list) assert.equal(SEGMENT_OF[x[0]], seg);
    }
  }
  // what a profile can use nearby reads the overlaid meta: every use resolves to words with its count
  const meta = profileMeta(base, pm);
  for (const r of located.slice(0, 60)) for (const g of Object.values(rec(r.id).r['3000'].pe)) for (const [, , , uses] of g) for (const u of uses) {
    const w = useWords(meta, u);
    assert.ok(w && w[0] && w[1], JSON.stringify(u));
  }
  for (const id of pm.price.order) assert.ok(readingWords(id, [1, 1])[1][1], id);
});

test('who block: the tiles stay as the owner set them; the cards gain the profiles; the price level of all readings sits under the heading', () => {
  reset();
  const meta = profileMeta(base, pm), row = byId.get(CENTRALWORLD), r = rec(CENTRALWORLD);
  const facts = profileFacts(shard('facts', CENTRALWORLD), r, pm);
  const extra = whoExtras(meta, pm, r, {radius: 3000});
  const plain = renderLocalePriors(row, {meta: base, facts: shard('facts', CENTRALWORLD), priors: shard('priors', CENTRALWORLD), signals: shard('signals', CENTRALWORLD), priorsState: 'ready'});
  const html = renderLocalePriors(row, {meta, facts, priors: shard('priors', CENTRALWORLD), signals: shard('signals', CENTRALWORLD), priorsState: 'ready', profile: {who: extra}});
  const tiles = h => [...h.matchAll(/<summary class="who-tile">([\s\S]*?)<\/summary>/g)].map(m => m[1]);
  assert.deepEqual(tiles(html), tiles(plain), 'tiles unchanged');
  assert.match(html, /id="locale-price"/);
  assert.match(html, /ราคาแถวนี้ภาพรวมใน 3 กม\./);
  assert.equal((html.match(/class="ps-item"/g) || []).length, Object.values(extra.seg).reduce((n, s) => n + (s.top.match(/class="ps-item"/g) || []).length, 0));
  assert.doesNotMatch(html, /กำลังซื้อจากราคา|ระดับราคารอบศูนย์/, 'words the owner rejected');
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /undefined|NaN/);
});

test('alike: five centers with three likenesses, their own figures, and the shop lists compared from two lists', () => {
  reset();
  const meta = profileMeta(base, pm);
  let shown = 0, gapsShown = 0;
  for (const row of located) {
    const r = rec(row.id);
    for (const R of RADII) {
      const gaps = alikeGaps(index, row, alikeIds(r, R), byId);
      const html = alikeBlockHTML(row, meta, pm, r, {radius: R, venueOf: id => byId.get(id) || null, gaps, gapsState: 'ready'});
      if (!r.r[String(R)].sim.length) { assert.match(html, /ยังไม่มีศูนย์ที่รอบตัวคล้ายกันถึงครึ่งหนึ่ง/); continue; }
      shown++;
      assert.equal((html.match(/class="sm-item"/g) || []).length, r.r[String(R)].sim.length);
      assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /undefined|NaN/, row.id);
      if (gaps.peers >= 2) { gapsShown++; assert.match(html, /เทียบรายชื่อร้าน/); for (const m of gaps.missingBrands) assert.ok(m.peers >= 2); }
      else assert.match(html, /ต้องมีอย่างน้อย 2 แห่ง/);
      assert.ok(!gaps.missingRoles.some(m => m.role === 'shop'));
    }
  }
  assert.ok(shown > located.length * 2.5);
  assert.ok(gapsShown > located.length, `${gapsShown} lists compared`);
  // without a list here the block still says what the alike lists share, never that this center lacks it
  const none = located.find(row => !index.venues.get(row.id) && (alikeGaps(index, row, alikeIds(rec(row.id), 3000), byId)?.peers || 0) >= 2);
  if (none) {
    const g = alikeGaps(index, none, alikeIds(rec(none.id), 3000), byId);
    assert.equal(g.listed, false);
    assert.equal(g.onlyHere.length, 0);
    const html = alikeBlockHTML(none, meta, pm, rec(none.id), {radius: 3000, venueOf: id => byId.get(id) || null, gaps: g, gapsState: 'ready'});
    assert.doesNotMatch(html, /ยังไม่อยู่ในรายชื่อของที่นี่/);
  }
});

test('English: every Thai text the profile layer adds has an English (names without an English source stay Thai)', () => {
  const meta = profileMeta(base, pm);
  registerLocaleDictionary(meta);
  const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const missing = new Set();
  const ids = [CENTRALWORLD, 'SC-000034', 'SC-C0221', 'SC-012204', located.find(r => r.provinceCode === 'CMI' && r.group === 'community')?.id, located.find(r => r.group === 'outlet')?.id].filter(Boolean);
  for (const id of ids) {
    const row = byId.get(id), r = rec(id);
    const facts = profileFacts(shard('facts', id), r, pm);
    registerLocaleNames(facts);
    registerLocaleSignalNames(shard('signals', id));
    for (const radius of RADII) {
      reset();
      setLocaleOption('radius', radius);
      setLocaleOption('open', {price: true, alike: true, 'seg-residents': true, 'seg-students': true, 'seg-workers': true, 'seg-visitors': true, table: true, method: true});
      const gaps = alikeGaps(index, row, alikeIds(r, radius), byId);
      const profile = {who: whoExtras(meta, pm, r, {radius}), alike: alikeBlockHTML(row, meta, pm, r, {radius, venueOf: x => byId.get(x) || null, gaps, gapsState: 'ready'})};
      const html = renderLocale(row, {meta, facts, priors: shard('priors', id), signals: shard('signals', id), metaState: 'ready', factsState: 'ready', priorsState: 'ready', profile})
        + alikeBlockHTML(row, meta, pm, r, {radius, venueOf: x => byId.get(x) || null, gaps: null, gapsState: 'loading'})
        + alikeBlockHTML(row, meta, pm, r, {radius, venueOf: x => byId.get(x) || null, gaps: null, gapsState: 'error'});
      const plain = renderLocale(row, {meta: base, facts: shard('facts', id), priors: shard('priors', id), signals: shard('signals', id), metaState: 'ready', factsState: 'ready', priorsState: 'ready'});
      const baseTexts = new Set([...plain.matchAll(/>([^<>]+)</g)].map(m => decode(m[1]).replace(/\s+/g, ' ').trim()));
      const withEn = html.replace(/<(\w+)[^>]*\sdata-en="([^"]+)"[^>]*>([^<>]*)<\/\1>/g, (all, tag, en) => { assert.doesNotMatch(en, THAI, en); return ''; })
        .replace(/<span lang="th" translate="no">[^<>]*<\/span>/g, '');
      const texts = [...withEn.matchAll(/>([^<>]+)</g)].map(m => m[1]).concat([...withEn.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1]));
      for (const raw of texts) {
        const s = decode(raw).replace(/\s+/g, ' ').trim();
        if (THAI.test(s) && translate(s) == null && !baseTexts.has(s)) missing.add(s);
      }
    }
  }
  reset();
  assert.deepEqual([...missing].slice(0, 20), []);
});

test('the page loads the layer with the facts, says when it is missing, and the method it links to exists', () => {
  const app = readFileSync(new URL('js/app.js', ROOT), 'utf8');
  assert.match(app, /'data\/profile': \[/, 'PARTIAL entry');
  assert.match(app, /partial\('data\/profile'\)/);
  assert.match(app, /loadLocaleFacts\(id, \{shards: meta\.shards\}\), crossing, profile\]/, 'the facts wait for the profile, so the chart is drawn once');
  assert.match(readFileSync(new URL('DATA_METHOD.md', ROOT), 'utf8'), /<a id="profile"><\/a>/);
  const css = readFileSync(new URL('styles.css', ROOT), 'utf8');
  const block = css.slice(css.indexOf('0.14.0: who stands out'));
  for (const m of block.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, `font-size ${m[1]}px`);
});
