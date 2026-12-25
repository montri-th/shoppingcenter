/**
 * Pictures that show contact data (a telephone number, the name of a LINE or social account) are published nowhere
 * (scripts/withheld-logos.json): the shop keeps its place in the list and shows its name. A later logo step cannot bring
 * one back: every step reads the list and compares SHA-256. What a new picture shows is seen only by looking at it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const ROOT = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'));
const withheld = read('scripts/withheld-logos.json').files;
const hashes = new Set(withheld.flatMap(f => f.sha256));
const tree = dir => readdirSync(new URL(dir, ROOT), {recursive: true, withFileTypes: true})
  .filter(e => e.isFile()).map(e => `${e.parentPath ?? e.path}/${e.name}`);

test('the list names every picture by the SHA-256 of its original and of its renditions', () => {
  assert.equal(hashes.size, 16);
  for (const f of withheld) {
    assert.ok(f.brand && /^research\.TH\.[a-z_]+$/.test(f.dataset) && ['telephone number', 'account names'].includes(f.shows), JSON.stringify(f));
    for (const h of f.sha256) assert.match(h, /^[a-f0-9]{64}$/);
  }
});

test('no delivered file is one of the pictures and no published file refers to one', () => {
  for (const file of tree('assets')) {
    assert.ok(!hashes.has(createHash('sha256').update(readFileSync(file)).digest('hex')), file);
  }
  const names = [...hashes].map(h => h.slice(0, 20));
  for (const file of [...tree('data'), ...tree('assets')].filter(f => /\.(json|geojson)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    for (const name of names) assert.ok(!text.includes(name), `${file} refers to ${name}`);
  }
});

test('the three shops whose published mark left are still listed by name, and the build report says why', () => {
  const items = readdirSync(new URL('data/tenants/', ROOT)).filter(n => /^\d\d\.json$/.test(n))
    .flatMap(n => Object.values(read(`data/tenants/${n}`).venues).flatMap(v => v.items));
  const report = read('data/tenants/build-report.json').linkedDatasets, manifest = read('assets/tenant-logos-manifest.json');
  for (const [dataset, brands] of [['research.TH.salon_barber', ['SALON-TH-C018', 'SALON-TH-C040']], ['research.TH.nail', ['NLB-5a4a4e4e158e']]]) {
    const shops = brands.flatMap(brand => {
      const found = items.filter(i => i.dataset === dataset && i.brandId === brand);
      assert.ok(found.length >= 1 && !manifest[`${dataset}|${brand}`], brand);
      return found;
    });
    for (const shop of shops) assert.ok(shop.name && !shop.logo, shop.id);
    assert.deepEqual(report[dataset].refresh.logosWithheld.map(x => [x.id, x.reason]).sort(), shops.map(x => [x.id, 'logo_picture_shows_contact_data']).sort());
  }
});

test('every logo step refuses a withheld picture, whatever the register or a pool offers', () => {
  const out = execFileSync('python3', ['-I', '-c', `
import collections, importlib.util, json, sys, types
from pathlib import Path
root = Path(sys.argv[1])
def load(name, file):
    spec = importlib.util.spec_from_file_location(name, root / 'scripts' / file)
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(root / 'scripts'))
    spec.loader.exec_module(module)
    return module
sha = json.loads((root / 'scripts/withheld-logos.json').read_text())['files'][0]['sha256']
builder = load('builder', 'build-tenant-data.py')
assert builder.verified_logo({'file': f'assets/tenant-logos/{sha[0][:20]}.jpg', 'sha256': sha[0]}, root) is None
family = load('family', 'attach-family-logos.py')
pool = types.SimpleNamespace(files={sha[1]: 'a', 'other': 'b'}, keys={'k': [sha[1], 'other']}, ids={'i': [sha[1]]},
                             names=collections.defaultdict(set, {'som beauty studio': {sha[1]}}))
assert family.withhold(pool) == 1
assert pool.files == {'other': 'b'} and pool.keys == {'k': ['other']} and pool.ids == {'i': []} and pool.names == {'som beauty studio': set()}
for file in ('collect-research-logos.py', 'add-library-logos.py'):
    assert 'WITHHELD_LOGOS' in (root / 'scripts' / file).read_text(), file
print('ok')
`, fileURLToPath(ROOT)], {encoding: 'utf8'});
  assert.equal(out.trim(), 'ok');
  assert.ok(existsSync(new URL('scripts/withheld-logos.json', ROOT)));
});
