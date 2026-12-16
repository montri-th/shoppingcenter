/** (0.17.0 · TS-29) Centres by year opened: the history the page puts together from the register's rows. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openedDocs, openedSection, decades, countsInHistory, placesOf} from '../js/opened-view.js';

const venues = JSON.parse(readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'));
const rows = venues.rows;
const docs = openedDocs(rows, {asOf: venues.meta.asOf});
const counted = rows.filter(countsInHistory);
const known = counted.filter(r => Number.isInteger(r.yearOpened));

test('the history counts operating centres, community malls and outlets of the register, with their coverage', () => {
  assert.ok(counted.length > 0 && counted.every(r => r.status === 'supply' && r.countable));
  assert.deepEqual(docs.coverage.get('TH'), {known: known.length, total: counted.length});
  assert.ok(!counted.some(r => !['mall', 'community', 'outlet'].includes(r.group)));
  assert.equal(countsInHistory({countable: true, group: 'mall', status: 'closed'}), false);
  assert.equal(countsInHistory({countable: false, group: 'mall', status: 'supply'}), false);
  assert.equal(countsInHistory({countable: true, group: 'market', status: 'supply'}), false);
});

test('the bars add up to the centres with a known year, the line ends there, and the decades agree', () => {
  const bars = docs.bars.areas.TH, line = docs.line.areas.TH;
  assert.equal(bars.reduce((n, p) => n + p[1], 0), known.length);
  assert.equal(line.at(-1)[1], known.length);
  assert.equal(decades(docs.bars, 'TH').reduce((n, d) => n + d.n, 0), known.length);
  for (const p of bars) assert.equal(p[2], p[1] ? 'measured' : 'measured_zero');
  assert.equal(docs.bars.direction.rule, 'none');
  // every province's coverage adds up to the country's
  const provinces = [...docs.coverage.keys()].filter(a => a !== 'TH' && !a.includes('/'));
  assert.equal(provinces.reduce((n, a) => n + docs.coverage.get(a).total, 0), counted.filter(r => r.provinceCode).length);
});

test('a row counts in the country, its province and its district', () => {
  assert.deepEqual(placesOf({provinceCode: 'BKK', districtCode: '1001'}), ['TH', 'BKK', 'BKK/D/1001']);
  assert.deepEqual(placesOf({provinceCode: '', districtCode: '1001'}), ['TH']);
});

test('the section names the history as reconstructed, in both languages, and is empty where no centre has a year', () => {
  const th = openedSection(docs, 'TH', {lang: 'th'});
  assert.match(th, /ศูนย์การค้าตามปีที่เปิด/);
  assert.match(th, /RECONSTRUCTED/);
  assert.match(th, /รู้ปีที่เปิด [\d,]+ จาก [\d,]+ แห่ง/);
  assert.match(openedSection(docs, 'TH', {lang: 'en'}), /Centres by year opened/);
  assert.equal(openedSection(docs, 'ZZZ'), '');
});
