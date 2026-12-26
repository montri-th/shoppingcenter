/**
 * No card speaks of the projection of a district whose register moved 3 % or more in one of the three base years: the
 * projection misses such districts by about 5 % (scripts/nearby-cards.mjs#heldDistrict, CityMETER Population).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {aheadRules, heldDistrict} from '../scripts/nearby-cards.mjs';

const area = history => ({tot: {history, projection: [[1200, 1190, 1210]]}, g15_59: {history, projection: [[1200, 1190, 1210]]}});

test('a district is held by its last three yearly changes, and only a district', () => {
  assert.equal(heldDistrict('RYG/D/2108', area([1000, 1010, 1020, 1052])), true, '3.1 % in the last year');
  assert.equal(heldDistrict('RYG/D/2108', area([1100, 1060, 1050, 1045])), true, 'a fall counts as well');
  assert.equal(heldDistrict('RYG/D/2108', area([900, 1000, 1020, 1030, 1040])), false, 'an earlier jump is no base year');
  assert.equal(heldDistrict('RYG', area([1000, 1100, 1200, 1300])), false, 'a province has a test of its own');
});

test('a held district gets no projection card', () => {
  const doc = {schema: 'citymeter-projection/1', assumption_set_id: 'x', time: {history: ['2022-12', '2023-12', '2024-12', '2025-12'], projection: ['2030-12']}, method: {base: '2025-12'}, source: {retrievedAt: '2026-12-25'},
    areas: {'RYG/D/1': area([990, 995, 1000, 1000]), 'RYG/D/2': area([900, 950, 1000, 1000])}};
  const {cardsOf} = aheadRules(() => doc, {label: () => ({}), sample: 'BKK'});
  assert.deepEqual([cardsOf('RYG/D/1', 'a').map(c => c[0]), cardsOf('RYG/D/2', 'b')], [['ahead-up'], []]);
});

test('the published files hold nine such districts', ctx => {
  const dir = fileURLToPath(new URL('../../administrativearea/data/trend/population-projection/', import.meta.url));
  if (!existsSync(dir)) return ctx.skip('CityMETER Administrative Area is not beside this repository');
  const held = readdirSync(dir).filter(f => f !== 'TH.json').flatMap(f => Object.entries(JSON.parse(readFileSync(dir + f, 'utf8')).areas).filter(([at, a]) => heldDistrict(at, a)).map(([at]) => at)).sort();
  assert.deepEqual(held, ['BKK/D/1001', 'BKK/D/1002', 'BKK/D/1013', 'CBI/D/2005', 'CMI/D/5020', 'KRI/D/7108', 'RYG/D/2106', 'RYG/D/2108', 'TRT/D/2306']);
});
