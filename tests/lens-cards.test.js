/**
 * (0.25.0 · VP-07) «โอกาส อุปสรรค ความเสี่ยง»: data/lens-cards.json and js/lens-cards.js.
 * The file is rebuilt only by scripts/build-lens-cards.mjs; a card is a fact the panel already shows, filed by a fixed
 * rule — no score, no gradient, no data colour (Location Intelligence Profile for LDS 0.9.7, li.opportunity, li.threat).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {LENS_CARDS_SCHEMA, validLensCards, lensCardsHTML, lensCardsOf, lensCardText, levelText} from '../js/lens-cards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const doc = JSON.parse(read('data/lens-cards.json'));
const rules = Object.fromEntries(doc.rules.map(r => [r.id, r]));
const THAI = /[\u0E00-\u0E7F]/;
const ADMIN = path.resolve(ROOT, '../administrativearea');
const sideBySide = fs.existsSync(path.join(ADMIN, 'data/context/province-figures.json'));

test('the file is a fresh build of the data it reads', {skip: sideBySide ? false : 'Administrative Area is not checked out beside this repository'}, () => {
  const out = execFileSync('node', ['scripts/build-lens-cards.mjs', '--admin', ADMIN, '--check'], {cwd: ROOT, encoding: 'utf8'});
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
  const set = venues.filter(r => r.countable && r.status === 'supply' && ['mall', 'community', 'outlet'].includes(r.group) && r.located).map(r => r.id).sort();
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

test('one module in both demos', {skip: fs.existsSync(path.resolve(ROOT, '../commercialdistrict/js/lens-cards.js')) ? false : 'Commercial District does not carry the module beside this repository'}, () => {
  assert.equal(read('js/lens-cards.js'), fs.readFileSync(path.resolve(ROOT, '../commercialdistrict/js/lens-cards.js'), 'utf8'));
});
