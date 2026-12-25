/** No evidence card ranks by a source that will be two rounds late before the next monthly round (scripts/late-figures.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withoutLate, AHEAD_DAYS} from '../scripts/late-figures.mjs';

const freshness = {sources: [
  {id: 'electricity', cycle: 'yearly', newest: '2023', uses: ['electricity-residential', 'pf:elecBiz']},
  {id: 'gpp', cycle: 'yearly', newest: '2024', uses: ['pf:gpp']},
  {id: 'survey', cycle: 'unknown', newest: null, uses: ['pf:hhInc']},
]};
const figures = {schema: 'x', measures: [{id: 'elecBiz'}, {id: 'gpp'}, {id: 'hhInc'}], provinces: {KKN: {elecBiz: [1200, 90, 5, 77, 1], gpp: [250, 80, 9, 77, 1], hhInc: null}, BKN: {elecBiz: 'outside', gpp: [30, 5, 70, 77, 1], hhInc: [9, 1, 77, 77, 1]}}};

test('a source late by the next round loses its rank and keeps its value; the others stay as they are', () => {
  const {figures: out, leftOut} = withoutLate(figures, freshness, '2026-12-26');
  assert.deepEqual(leftOut, [{source: 'electricity', newest: '2023', figures: ['elecBiz']}]);
  assert.deepEqual(out.provinces.KKN, {elecBiz: [1200], gpp: [250, 80, 9, 77, 1], hhInc: null});
  assert.equal(out.provinces.BKN.elecBiz, 'outside', 'a word is not a figure');
  assert.deepEqual(figures.provinces.KKN.elecBiz, [1200, 90, 5, 77, 1], 'the file as read is not changed');
});
test('it looks one monthly round ahead, not further', () => {
  assert.equal(AHEAD_DAYS, 35);
  assert.deepEqual(withoutLate(figures, freshness, '2026-11-20').leftOut, [], 'two rounds late on 5 January 2027, more than 35 days away');
  assert.equal(withoutLate(figures, freshness, '2026-12-05').leftOut.length, 1);
});
test('the published cards say which sources were left out, and none of their figures is ranked in a card', () => {
  const doc = JSON.parse(readFileSync(new URL('../data/lens-cards.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(doc.source.leftOut));
  for (const s of doc.source.leftOut) assert.ok(s.source && s.figures.length, JSON.stringify(s));
  if (doc.source.leftOut.some(s => s.source === 'electricity')) assert.ok(!Object.values(doc.labels).some(l => /ไฟฟ้า(บ้าน|ที่บ้าน|ที่กิจการ)|[Ee]lectricity/.test(`${l.th} ${l.en}`)), 'a card still names the electricity');
});
