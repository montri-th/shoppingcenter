/** (0.23.0 · VP-04, VP-05) A centre's unit in Administrative Area and its district's trends in the centre panel. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ADMIN_UNITS_SCHEMA, setAdminUnits, adminUnitOf, adminURL} from '../js/venue-locale.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const doc = read('data/admin-units.json');

test('the unit file keeps its contract and names the run that made it', () => {
  assert.equal(doc.schema, ADMIN_UNITS_SCHEMA);
  assert.equal(doc.source.repo, 'montri-th/administrativearea');
  assert.match(doc.source.commit, /^[0-9a-f]{40}$/);
  assert.match(doc.source.indexSha256, /^[0-9a-f]{64}$/);
  for (const [id, unit] of Object.entries(doc.venues)) assert.ok(doc.units[unit], `${id} → ${unit}`);
  for (const [, [at, name, , kind]] of Object.entries(doc.units)) {
    assert.match(at, /^[A-Z]{3}\/[MS]\/\d{6,8}$/);
    assert.ok(name);
    assert.ok(['M', 'S'].includes(kind));
  }
});

test('every located centre with area facts sits in the unit its own facts name (one membership, two pages)', () => {
  const facts = {};
  for (const f of readdirSync(join(ROOT, 'data/locale/facts')).filter(x => x.endsWith('.json'))) Object.assign(facts, read(`data/locale/facts/${f}`).venues);
  let checked = 0;
  for (const [id, f] of Object.entries(facts)) {
    const unit = doc.venues[id];
    if (!unit) continue;
    const at = doc.units[unit][0];
    const u = f.units || {};
    const code = at.startsWith('BKK/S/') ? u.subdistrict?.[1] : u.municipality?.[1];
    assert.ok(code && at.endsWith(`/${code}`), `${id}: ${at} against ${code}`);
    checked++;
  }
  assert.ok(checked >= 500, `checked ${checked}`);
});

test('Future Park & Zpell links to Rangsit City Municipality, and a centre without a unit has none', () => {
  setAdminUnits(doc);
  const u = adminUnitOf('SC-007290');
  assert.equal(u.at, 'PTE/M/03130301');
  assert.equal(u.name, 'เทศบาลนคร รังสิต');
  assert.equal(adminUnitOf('no-such-id'), null);
  assert.equal(adminURL(u.at), 'https://montri-th.github.io/administrativearea/?at=PTE/M/03130301');
  assert.equal(adminURL('PTE"><x'), 'https://montri-th.github.io/administrativearea/?at=PTEx');
  setAdminUnits({schema: 'other'});
  assert.equal(adminUnitOf('SC-007290'), null);
  setAdminUnits(doc);
});

test('the area block carries the link and the centre panel ends with its district trends', () => {
  const src = readFileSync(join(ROOT, 'js/venue-locale.js'), 'utf8');
  assert.match(src, /\$\{adminLine\(row, facts\)\}/);
  assert.match(src, /const name = u\.kind === 'S' \? `แขวง\$\{u\.name\}` : u\.name;/, 'a khwaeng reads with its word');
  assert.match(src, /extLink\(adminURL\(u\.at\), name, 'area-link', u\.nameEn, true\)/, 'a name without English stays Thai (lang="th") on an English page');
  const app = readFileSync(join(ROOT, 'js/app.js'), 'utf8');
  assert.match(app, /\+ placesHTML\(v\) \+ \(v\?\.located \? provinceBlock\(v\.provinceCode\) : ''\) \+ venueContextHTML\(v\);/);
  assert.match(app, /function venueAt\(v\) \{ return v\?\.located && v\.provinceCode && v\.districtCode/);
  assert.match(app, /fetchJSON\('data\/admin-units\.json'/);
});
