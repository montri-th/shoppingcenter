/**
 * (0.25.0 · VP-07) «โอกาส อุปสรรค ความเสี่ยง»: data/lens-cards.json and js/lens-cards.js.
 * The file is rebuilt only by scripts/build-lens-cards.mjs; a card is one fact of one CityMETER dataset (this page's, or a
 * sibling demo's through data/nearby-proxies.json), filed by a fixed rule — no score, no gradient, no data colour
 * (Location Intelligence Profile for LDS 0.9.7, li.opportunity, li.threat).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {LENS_CARDS_SCHEMA, validLensCards, lensCardsHTML, lensCardsOf, lensCardText, levelText} from '../js/lens-cards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const doc = JSON.parse(read('data/lens-cards.json'));
const rules = Object.fromEntries(doc.rules.map(r => [r.id, r]));
const THAI = /[\u0E00-\u0E7F]/;
const ADMIN = path.resolve(ROOT, '../administrativearea');
const sideBySide = fs.existsSync(path.join(ADMIN, 'data/context/province-figures.json')) && fs.existsSync(path.join(ADMIN, 'data/lens-cards.json'));

test('the file is a fresh build of the data it reads', {skip: sideBySide ? false : 'Administrative Area is not checked out beside this repository'}, () => {
  const out = execFileSync('node', ['scripts/build-lens-cards.mjs', '--admin', ADMIN, '--check'], {cwd: ROOT, encoding: 'utf8'});
  assert.match(out, /same/);
});

test('the near-place file is a fresh build of the siblings’ files', {skip: fs.existsSync(path.resolve(ROOT, '../family/road/data/road.json')) && sideBySide ? false : 'the sibling demos are not checked out beside this repository'}, () => {
  const out = execFileSync('node', ['scripts/build-nearby-proxies.mjs', '--family', path.resolve(ROOT, '../family'), '--admin', ADMIN, '--check'], {cwd: ROOT, encoding: 'utf8'});
  assert.match(out, /same/);
});

test('contract: lenses, rules with both languages, and cards that fit their rule', () => {
  assert.equal(doc.schema, LENS_CARDS_SCHEMA);
  assert.ok(validLensCards(doc));
  assert.deepEqual(doc.lenses.map(l => l.id), ['opportunity', 'obstacle', 'risk']);
  // the Profile's lenses and cues: an opportunity is a diamond, a threat a triangle; nothing carries a scale
  assert.deepEqual(doc.lenses.map(l => [l.profile, l.cue, l.shape]), [['li.opportunity', 'OP', 'diamond'], ['li.threat', 'TH', 'triangle'], ['li.threat', 'TH', 'triangle']]);
  for (const r of doc.rules) {
    assert.ok(doc.lenses.some(l => l.id === r.lens), r.id);
    assert.ok(doc.states[r.state], `${r.id}: state`);
    for (const part of [r, r.basis, r.when, r.next]) {
      assert.ok(part?.th && part?.en, `${r.id}: both languages`);
      assert.ok(!THAI.test(part.en), `${r.id}: Thai in English`);
    }
    // every slot of the sentence is declared, and a level names its cohort
    const slots = [...`${r.th}${r.en}${r.basis.th}${r.basis.en}${r.when.th}${r.when.en}`.matchAll(/\{(\d+)\}/g)].map(m => Number(m[1]));
    assert.ok(slots.every(i => i < r.args.length), `${r.id}: slot beyond its values`);
    if (r.args.includes('level')) assert.ok(r.cohort?.th && r.cohort?.en, `${r.id}: cohort`);
  }
  let cards = 0;
  for (const [id, list] of Object.entries(doc.places)) {
    for (const c of list) {
      const r = rules[c[0]];
      assert.ok(r, `${id}: ${c[0]}`);
      assert.equal(c.length - 1, r.args.length, `${id}: ${c[0]}`);
      r.args.forEach((t, i) => {
        if (t === 'label') assert.ok(doc.labels[c[i + 1]]?.th, `${id}: label ${c[i + 1]}`);
        else if (t === 'list') assert.ok(c[i + 1].length && c[i + 1].every(([k, v]) => doc.labels[k]?.th && Boolean(doc.labels[k].unit) === Boolean(doc.labels[k].unitEn) && Number.isFinite(v)), `${id}: list of ${c[0]}`);
        else assert.ok(Number.isFinite(c[i + 1]), `${id}: ${c[0]} value ${i}`);
      });
      cards++;
    }
  }
  assert.equal(cards, doc.counts.cards);
  assert.equal(Object.keys(doc.places).length, doc.counts.centres);
  const text = read('data/lens-cards.json');
  assert.ok(!/docs\.google|drive\.google|spreadsheets\/d\//.test(text), 'no private link');
  assert.ok(!/score|คะแนนรวม|probab/i.test(JSON.stringify(doc.places)), 'cards carry no score');
});

test('every located centre «รอบศูนย์นี้» reads has an entry, and none else', () => {
  const venues = JSON.parse(read('data/venues.json')).rows;
  const set = venues.filter(r => r.countable && (r.status === 'supply' || r.closedOn) && ['mall', 'community', 'outlet'].includes(r.group) && r.located && !r.later).map(r => r.id).sort();   // later (0.28.0): joined between two rounds, counted round at the next
  assert.deepEqual(Object.keys(doc.places).sort(), set);
});

test('the fixed rule holds on every card', () => {
  for (const [id, list] of Object.entries(doc.places)) {
    const has = k => list.some(c => c[0] === k);
    assert.ok(!(has('res-high') && has('res-low')), `${id}: residents both high and low`);
    assert.ok(!(has('dist-pop-up') && has('dist-pop-down')), `${id}: district both up and down`);
    for (const c of list) {
      const [k, a, b, , d] = c;
      if (['res-high', 'work-high', 'vis-high', 'comp-high'].includes(k)) assert.ok(b >= 80, `${id}: ${k} ${b}`);
      if (['res-low', 'work-low'].includes(k)) assert.ok(b < 20, `${id}: ${k} ${b}`);
      if (k === 'set-high') assert.ok(d >= 90 && c[1] !== 'ds:transit', `${id}: ${k}`);
      if (k === 'alloc-new') assert.ok(a > 0 && c[3] >= 80, `${id}: ${k}`);
      if (k === 'river') assert.ok(a >= 20 && a <= 100, `${id}: ${k} ${a}`);
      if (k === 'rail-near' || k === 'new-centres' || k === 'planned') assert.ok(a >= 1, `${id}: ${k}`);
      if (k === 'price-high') assert.ok(a >= 80, `${id}: ${k} ${a}`);
      if (k === 'price-low') assert.ok(a < 20, `${id}: ${k} ${a}`);
      if (k === 'road-high' || k === 'junction-high') assert.ok(a.length <= 3 && a.every(([, v]) => v >= 30000), `${id}: ${k}`);
      if (k === 'road-up' || k === 'biz-up' || k === 'biz-closed') assert.ok(b > 2 && c[4] > c[3], `${id}: ${k}`);
      if (k === 'road-down' || k === 'biz-down') assert.ok(b > 2 && c[4] < c[3], `${id}: ${k}`);
      if (k === 'biz-dense') assert.ok(c[4] >= 80, `${id}: ${k}`);
      if (k === 'biz-thin') assert.ok(c[4] < 20, `${id}: ${k}`);
      if (k === 'peers-few') assert.ok(c[2].length <= 3 && c[2].every(([, n, low, high]) => n < low && low <= high), `${id}: ${k}`);
      if (k === 'peers-many') assert.ok(c[2].length <= 3 && c[2].every(([, n, low, high]) => n > high && low <= high), `${id}: ${k}`);
      if (k.startsWith('ahead-')) { const [, , pct, now, mid, low, high] = c; assert.ok(pct > 2 && low <= mid && mid <= high && (/-up$/.test(k) ? low > now * 0.995 : high < now * 1.005), `${id}: ${k}`); }
      if (k === 'lao-high') assert.ok(c[3] >= 90, `${id}: ${k}`);
      if (k === 'flood-seen') assert.ok((b >= 5 || c[4] >= 25) && b <= 14, `${id}: ${k}`);
      if (k === 'inc-up') assert.ok(c[5] > c[3] && c[5] > 1.02 * c[4], `${id}: ${k}`);
      if (k === 'inc-down') assert.ok(c[5] < 0.98 * c[3] && c[5] < 0.98 * c[4], `${id}: ${k}`);
      if (k === 'tight') assert.ok(c[2] === Math.round(100 * c[3] / c[4]) && c[5] >= 1 && c[5] <= 7, `${id}: ${k}`);
      if (k === 'drive-high' || k === 'drive-low') assert.ok(c[2] > 0 && c[2] <= 100, `${id}: ${k}`);
      if (k === 'one-way') assert.ok(c[3] - c[2] >= 10 && c[3] <= 100, `${id}: ${k}`);
      if (k.startsWith('hist-') || k.startsWith('dist-')) {
        assert.ok(b > 2, `${id}: ${k} within the flat band`);
        const [from, to] = k.startsWith('hist-') ? [c[4], c[5]] : [c[4], c[5]];
        assert.ok(/-up$/.test(k) ? to > from : to < from, `${id}: ${k} direction`);
      }
    }
    // the order is the lenses': opportunities, then obstacles, then risks
    const order = list.map(c => doc.lenses.findIndex(l => l.id === rules[c[0]].lens));
    assert.deepEqual(order, [...order].sort((x, y) => x - y), `${id}: order`);
  }
});

test('a card equals the published record: ICONSIAM across the river', () => {
  const id = 'SC-000229';
  const list = doc.places[id];
  const shard = fs.readdirSync(path.join(ROOT, 'data/crossing')).filter(f => /^\d+\.json$/.test(f))
    .map(f => JSON.parse(read(`data/crossing/${f}`)).venues?.[id]).find(Boolean);
  assert.ok(shard?.res && shard?.x, 'the crossing record');
  const river = list.find(c => c[0] === 'river');
  assert.equal(river[1], Math.round(shard.x.a[1]));
  const res = list.find(c => c[0] === 'res-high');
  const n = shard.res.n[1], step = n >= 10000 ? 1000 : n >= 1000 ? 100 : 10;
  assert.equal(res[1], Math.round(n / step) * step);
  assert.equal(res[2], Math.round(shard.p.res[0][1] * 10) / 10);
  assert.match(lensCardText(doc, river, 'th'), /^คนอยู่ใกล้ในวง 3 กม\. แบบเส้นตรง \d+% อยู่ฝั่งตรงข้ามแม่น้ำ/);
});

test('what the sibling demos say near a centre: named commits, real joins, and only counted traffic', () => {
  const near = JSON.parse(read('data/nearby-proxies.json'));
  assert.equal(near.schema, 'citymeter-nearby-proxies/1');
  assert.equal(near.target, 'venue');
  for (const [k, s] of Object.entries(near.sources)) {
    assert.match(s.commit, /^[0-9a-f]{40}$/, k);
    assert.match(s.sha256, /^[0-9a-f]{64}$/, k);
    assert.match(s.repo, /^montri-th\/(road|transit|landexpropriation|company|roadaccessibility)$/, k);
  }
  const venues = Object.fromEntries(JSON.parse(read('data/venues.json')).rows.map(r => [r.id, r]));
  // a count names its road by record id: Future Park stands on Phahonyothin (Highway 1), Mega Bangna on Bang Na–Trat (34)
  const roadsAt = id => (near.places[id]?.r || []).map(([i, m]) => ({...near.roads[i], m}));
  assert.ok(roadsAt('SC-007290').some(x => x.a === 'doh' && Number(x.r) === 1 && x.v > 100000 && x.m <= 500), 'Highway 1 at Rangsit');
  assert.ok(roadsAt('SC-012204').some(x => x.a === 'doh' && Number(x.r) === 34), 'Highway 34 at Bang Na');
  for (const [id, p] of Object.entries(near.places)) {
    assert.ok(venues[id], id);
    for (const [, m] of p.r || []) assert.ok(m <= near.reach.road, `${id}: a road out of reach`);
    for (const [, n, m] of p.t || []) assert.ok(n >= 1 && m <= near.reach.rail, `${id}: a station out of reach`);
    for (const [decree, verdict, m] of p.z || []) assert.ok(near.zones[decree]?.end >= near.builtOn && (verdict === 'in' || m <= near.reach.zone), `${id}: ${decree}`);
  }
  // never an estimate, and never one agency ranked against the other in words
  const words = rules['road-high'].basis.th + rules['road-high'].when.th;
  assert.match(words, /เทียบกันไม่ได้/);
  assert.match(words, /ไม่ใช้ค่าประมาณ/);
  assert.match(rules.zone.basis.th, /ไม่ใช่แนวเขตตามกฎหมาย/);
  assert.equal(doc.states.projected.th, 'ประมาณการ');
  assert.match(rules['peers-few'].next.th, /ทะเบียนยังไม่ครบ/);
  assert.ok(!/ร้านอาหาร/.test(rules['peers-few'].when.th), 'a register without most provinces is never compared');
  for (const k of ['ahead-up', 'ahead-down', 'ahead-work-up', 'ahead-work-down']) assert.match(rules[k].basis.th, /8 ใน 10 ครั้งเมื่อทดสอบกับอดีต/);
  assert.match(rules['price-high'].next.th, /ไม่ใช่รายได้ของคน/);
  assert.match(rules['flood-seen'].next.th, /ไม่ใช่ระดับความเสี่ยงของทางการ/);
  assert.match(rules['peers-few'].when.th, /ทั้งเมื่อนับเป็นจำนวนและเมื่อหารด้วยคนในทะเบียน/);
  // spending close to income is an obstacle, never spending power
  assert.equal(rules.tight.lens, 'obstacle');
  assert.match(rules.tight.next.th, /ไม่ใช่เงินออมหรือหนี้ของลูกค้าร้านใด/);
});

test('flooding, household income and spending are Administrative Area’s own figures of the area that holds the center', {skip: sideBySide ? false : 'Administrative Area is not checked out beside this repository'}, () => {
  const flood = JSON.parse(fs.readFileSync(path.join(ADMIN, 'data/context/flood.json'), 'utf8')), income = JSON.parse(fs.readFileSync(path.join(ADMIN, 'data/trend/household-income.json'), 'utf8')).areas, spending = JSON.parse(fs.readFileSync(path.join(ADMIN, 'data/trend/household-spending.json'), 'utf8')).areas;
  // spending against income of the latest round, the provinces that spend the largest share first
  const share = c => spending[c].at(-1)[1] / income[c].at(-1)[1], tightest = Object.keys(income).filter(c => c !== 'TH').sort((a, b) => share(b) - share(a)).slice(0, 7);
  const admin = JSON.parse(read('data/admin-units.json')), rows = Object.fromEntries(JSON.parse(read('data/venues.json')).rows.map(r => [r.id, r]));
  const reads = at => { const v = flood.areas[at]; if (!v) return null; const n = v.filter(x => x != null && x >= 100).length, worst = Math.max(...v.map(x => x ?? -1)); return n >= 5 || worst >= 2500 ? [n, Math.round(worst / 100)] : null; };
  let wet = 0, own = 0;
  for (const [id, list] of Object.entries(doc.places)) {
    const row = rows[id], areas = [admin.units[admin.venues[id]]?.[0], row.districtCode ? `${row.provinceCode}/D/${row.districtCode}` : null, row.provinceCode].filter(Boolean);
    const first = areas.map(reads).find(Boolean), card = list.find(c => c[0] === 'flood-seen');
    assert.equal(Boolean(card), Boolean(first), id);
    if (card) { assert.deepEqual([card[2], card[4]], first, id); wet++; if (reads(areas[0])) own++; }
    const inc = list.find(c => c[0].startsWith('inc-'));
    if (inc) assert.deepEqual(inc.slice(3), ['2017', '2023', '2025'].map(y => income[row.provinceCode].find(p => p[0] === y)[1]), id);
    const tight = list.find(c => c[0] === 'tight');
    assert.equal(Boolean(tight), tightest.includes(row.provinceCode), `${id}: spending against income`);
    if (tight) assert.deepEqual(tight.slice(3), [spending[row.provinceCode].at(-1)[1], income[row.provinceCode].at(-1)[1], 1 + tightest.indexOf(row.provinceCode)], id);
  }
  assert.ok(wet > 60 && own > 20, `${wet} centers, ${own} from the unit itself`);
  assert.match(lensCardText(doc, doc.places['SC-007290'].find(c => c[0] === 'flood-seen'), 'th'), /จังหวัดปทุมธานี 4 ปี จาก 14 ปี \(2554–2567\) · มากสุดปี 2554 ราว 31% ของพื้นที่/);
});

/** How much of the 3 km circle can drive to the place: CityMETER Road Accessibility's own reading, the same words in the three demos. */
test('access by road: the top and the bottom fifth of the set, with the source and its terms on the card', () => {
  const near = JSON.parse(read('data/nearby-proxies.json')), v = Object.entries(near.places).filter(([, p]) => p.a).map(([id, p]) => [id, p.a]);
  assert.ok(v.length > 490, `${v.length} places read`);
  assert.equal(near.access.license, 'ODbL-1.0');
  for (const k of ['drive-high', 'drive-low', 'one-way']) {
    assert.equal(rules[k].state, 'modelled');
    assert.match(rules[k].basis.th, /OpenStreetMap contributors, ODbL/);
    assert.match(rules[k].basis.th, /ไม่ใช่เวลาเดินทาง/);
  }
  assert.equal(rules['drive-low'].lens, 'obstacle');
  const shares = v.map(([, a]) => a[0]).filter(x => x > 0).sort((a, b) => a - b);
  const level = x => (100 * (shares.filter(y => y < x).length + shares.filter(y => y === x).length / 2)) / shares.length;
  for (const [id, a] of v) {
    const has = k => (doc.places[id] || []).some(c => c[0] === k);
    // 0 says the source has no way for cars to come: a sentence of the demo, never a card
    assert.equal(has('drive-high'), a[0] > 0 && Math.round(level(a[0]) * 10) / 10 >= 80, id);
    assert.equal(has('drive-low'), a[0] > 0 && Math.round(level(a[0]) * 10) / 10 < 20, id);
  }
  // Future Park stands beside the main lines of Phahonyothin: few of the places round it reach it without a detour
  assert.match(lensCardText(doc, doc.places['SC-007290'].find(c => c[0] === 'one-way'), 'th'), /^ถนนเดินรถทางเดียวและเกาะกลางทำให้รถอ้อม: ขับมาถึงศูนย์ได้ \d+% ของวง 3 กม\. ถ้ารถสวนได้ทุกเส้นจะเป็น \d+%/);
});

/** The three demos say one thing of one area: a center's card and the page of the unit that holds it (Administrative Area) read alike. */
test('flooding, household income and spending read the same here and on Administrative Area’s page of the unit', {skip: sideBySide ? false : 'Administrative Area is not checked out beside this repository'}, async () => {
  const {areaCards} = await import(pathToFileURL(path.join(ADMIN, 'js/area-cards.js')).href);
  const theirs = JSON.parse(fs.readFileSync(path.join(ADMIN, 'data/lens-cards.json'), 'utf8')), units = JSON.parse(read('data/admin-units.json'));
  const pick = (list, id) => list.find(c => c[0] === id);
  let read_ = 0;
  for (const [id, list] of Object.entries(doc.places)) {
    const unit = units.units[units.venues[id]]?.[0];
    if (!unit) continue;
    const there = areaCards(theirs, unit);
    for (const k of ['flood-seen', 'inc-up', 'inc-down', 'tight']) {
      const a = pick(list, k), b = pick(there, k);
      assert.equal(Boolean(a), Boolean(b), `${id}: ${k}`);
      if (a) { assert.deepEqual(a.slice(2), b.slice(2), `${id}: ${k}`); read_++; }
    }
  }
  assert.ok(read_ > 100, `${read_} cards compared`);
});

test('level words', () => {
  const cohort = {th: ' 477 ศูนย์ชุดอ้างอิง', en: 'the 477 reference centers'};
  assert.equal(levelText(95.4, cohort, 'th'), 'ระดับเทียบ 95/100 ใน 477 ศูนย์ชุดอ้างอิง');
  assert.equal(levelText(99.7, cohort, 'th'), 'อยู่ในกลุ่มสูงสุด 1% ของ 477 ศูนย์ชุดอ้างอิง');
  assert.equal(levelText(0.2, cohort, 'en'), 'in the bottom 1% of the 477 reference centers');
  assert.equal(levelText(12, cohort, 'en'), 'level 12/100 among the 477 reference centers');
});

test('the block: three lenses, facts on the face, the basis under each card, no colour and no score', () => {
  const busy = Object.entries(doc.places).sort((a, b) => b[1].length - a[1].length)[0][0];
  for (const id of ['SC-000229', 'SC-007290', busy]) {
    for (const lang of ['th', 'en']) {
      const html = lensCardsHTML(doc, id, {lang});
      assert.match(html, /^<section class="panel-section lens-block" id="lens-block">/);
      assert.equal((html.match(/class="lens-list"/g) || []).length, 3, `${id} ${lang}`);
      assert.equal((html.match(/<details class="lens-card"/g) || []).length, doc.places[id].length, `${id} ${lang}`);
      assert.ok(!/undefined|NaN|\{\d+\}/.test(html), `${id} ${lang}: an empty slot`);
      assert.ok(!/style=|#[0-9a-f]{6}|gradient/i.test(html), `${id} ${lang}: a colour in the block`);
      for (const group of lensCardsOf(doc, id)) {
        const part = html.split(`data-lens="${group.lens.id}"`)[1].split('class="lens-list"')[0];
        const face = part.split('<details class="lens-more"')[0];
        assert.ok((face.match(/<details class="lens-card"/g) || []).length <= 3, `${id} ${lang}: more than three on the face`);
        if (!group.cards.length) assert.match(part, lang === 'en' ? /none met the rule/ : /ยังไม่พบข้อที่เข้าเกณฑ์/);
      }
      if (lang === 'en') {
        const bare = html.replace(/<span lang="th" translate="no">[^<]*<\/span>/g, '');
        assert.ok(!THAI.test(bare), `${id}: Thai outside lang="th" — ${(bare.match(/[^<>]*[\u0E00-\u0E7F][^<>]*/) || [''])[0].slice(0, 60)}`);
      }
    }
  }
  assert.equal(lensCardsHTML(doc, 'no-such-place', {lang: 'th'}), '');
  assert.equal(lensCardsHTML({schema: 'x'}, 'SC-000229'), '');
});

test('the page: the block stands between «รอบศูนย์นี้» and the places around, and its file is optional', () => {
  const app = read('js/app.js');
  assert.match(app, /import \{LENS_CARDS_FILE, validLensCards, lensCardsHTML\} from '\.\/lens-cards\.js';/);
  assert.match(app, /glance: localeGlanceHead\(v\)\}\) \+ lensBlock\(v\) \+ placesHTML\(v\)/);
  assert.match(app, /'data\/lens-cards': \[/);
  assert.match(app, /partial\('data\/lens-cards'\)/);
  assert.match(read('styles.css'), /\.lens-card > summary \{ min-height: 44px;/);
});

test('a big shop close by that went, and a province that lives on visitors: each from its own file (0.29.0)', {skip: fs.existsSync(path.join(ADMIN, 'data/market/coming.json')) ? false : 'Administrative Area is not checked out beside this repository'}, () => {
  const admin = f => JSON.parse(fs.readFileSync(path.join(ADMIN, f), 'utf8')), rows = JSON.parse(read('data/venues.json')).rows, coming = admin('data/market/coming.json').rows, figures = admin('data/context/province-figures.json');
  const visits = Object.fromEntries(Object.entries(admin('data/trend/visitors-year.json').areas).map(([c, v]) => [c, Object.fromEntries(v.map(p => [p[0], p[1]]))]));
  const swings = (cs, name) => cs.filter(c => c[0] === 'visit-swing').map(c => { const v = figures.provinces[name].visPc, y = visits[name], low = ['2020', '2021', '2022'].sort((a, b) => y[a] - y[b])[0]; assert.ok(v[1] >= 80 && y[low] < y['2019'] / 2, name); assert.deepEqual([c[3], c[4], doc.labels[c[5]].en, c[6], doc.labels[c[2]].en], [v[2], y['2019'], low, y[low], v[0].toFixed(1)], name); return name; });
  let went = 0;
  for (const row of rows) {
    const cards = doc.places[row.id] || [];
    for (const c of cards.filter(x => x[0] === 'rival-went')) for (const part of c[1].slice(3).split('+')) { const [id, tens] = part.split('/'), r = coming.find(x => x.id === id), m = Number(tens) * 10; went++; assert.ok(r && r.kind === 'centre' && ['closed', 'closing'].includes(r.state) && r.open >= '2025', id); assert.ok(m > 55 && m <= 3000, 'another shop, within 3 km'); }
    swings(cards, row.provinceCode);
  }
  assert.ok(went >= 10, `${went}`);
});

test('one module in both demos', {skip: fs.existsSync(path.resolve(ROOT, '../commercialdistrict/js/lens-cards.js')) ? false : 'Commercial District does not carry the module beside this repository'}, () => {
  for (const f of ['js/lens-cards.js', 'scripts/nearby-cards.mjs', 'scripts/build-nearby-proxies.mjs']) assert.equal(read(f), fs.readFileSync(path.resolve(ROOT, '../commercialdistrict', f), 'utf8'), f);
});
