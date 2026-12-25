/**
 * (VP-02) «จังหวัดนี้เทียบ 77 จังหวัด» (js/province-context.js, the same file and test in Shopping Center and Commercial
 * District): every province figure Administrative Area holds, in four groups, each on its row with its unit, period and
 * source, a rank and a neutral level track; a figure outside its source's scope or without a value says so in words,
 * never 0; the lead names only figures in the first tenth of the provinces.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PROVINCE_FIGURES_FILE, PROVINCE_FIGURES_SCHEMA, validProvinceFigures, provinceFiguresHTML, provinceLeads, figureText} from '../js/province-context.js';

const M = (id, group, more = {}) => ({id, group, th: `ไทย ${id}`, en: `English ${id}`, period: 'ปี 2568', periodEn: '2025', unit: 'คน', unitEn: 'people', fmt: 'int', n: 77,
  by: {th: 'กรมการปกครอง', en: 'DOPA'}, sources: ['แหล่ง ก'], ...more});
const doc = {
  schema: PROVINCE_FIGURES_SCHEMA, builtOn: '2026-12-25', source: {sheetBuiltOn: '2026-12-02'},
  rule: {th: 'ตัวเลขต่อหัวหารด้วยคนในทะเบียน', en: 'A per-head figure divides by the registered people'},
  fields: ['value', 'level', 'rank', 'of', 'ties'],
  groups: [
    {id: 'size', th: 'ขนาดของตลาด', en: 'The size of the market', hint: {th: 'ยอดรวมของจังหวัด', en: 'totals of the province'}},
    {id: 'power', th: 'สัญญาณกำลังซื้อ', en: 'Spending-power signals', hint: {th: 'ตัวชี้วัดแทน ต่อหัว', en: 'proxies, per head'}},
    {id: 'people', th: 'คนในจังหวัดเป็นใคร', en: 'Who lives in the province', hint: {th: 'สัดส่วนและอัตรา', en: 'shares and rates'}},
    {id: 'trend', th: 'ทิศทางเทียบปีก่อน', en: 'The direction against the year before', hint: {th: 'การเปลี่ยนแปลง', en: 'change'}},
  ],
  measures: [
    M('pop', 'size', {th: 'คนในทะเบียนราษฎร', en: 'Registered population', lead: true, short: {th: 'คนในทะเบียน', en: 'Registered people'}}),
    M('cars', 'size', {th: 'รถใหม่ที่จดทะเบียนในจังหวัดนี้ รย.1–3', en: 'New vehicles registered in this province, types 1–3', unit: 'คัน', unitEn: 'vehicles',
      basis: {th: 'นับตามจังหวัดที่จดทะเบียน', en: 'by province of registration'}, note: {th: 'ไม่ใช่จำนวนรถที่คนในจังหวัดซื้อ', en: 'not the vehicles the province’s people buy'}}),
    M('inc', 'size', {unit: 'ล้านบาท', unitEn: 'million baht'}),
    M('elecResPc', 'power', {th: 'ไฟฟ้าบ้านอยู่อาศัยต่อคน', en: 'Electricity sold to homes, per person', unit: 'หน่วยต่อคนต่อปี', unitEn: 'kWh per person a year', lead: true,
      short: {th: 'ไฟฟ้าบ้านต่อคน', en: 'Home electricity per person'}, den: {th: 'คนในทะเบียนเฉลี่ย ปี 2566', en: 'registered people, mean of 2023'}}),
    M('age60', 'people', {th: 'ผู้สูงอายุ 60 ปีขึ้นไป', en: 'People aged 60 and over', unit: '%', unitEn: '%', fmt: 'pct'}),
    M('popYoy', 'trend', {th: 'คนในทะเบียน', en: 'Registered population', unit: '%', unitEn: '%', fmt: 'spct2'}),
    M('condo5y', 'trend', {unit: 'แห่ง', unitEn: 'condominiums'}),
  ],
  provinces: {
    PTE: {pop: [1254142, 78.6, 17, 77, 1], cars: [496, 4.5, 74, 77, 1], inc: [12532.56, 87.5, 10, 76, 1], elecResPc: [1751.33, 95.5, 4, 77, 1], age60: [19.74, 17.5, 64, 77, 1], popYoy: [0.73, 98.1, 2, 77, 1], condo5y: [37, 91.6, 7, 77, 1]},
    BKK: {pop: [5396889, 99.4, 1, 77, 1], cars: [347832, 99.4, 1, 77, 1], inc: 'outside', elecResPc: [2178.24, 99.4, 1, 77, 1], age60: [25.48, 78.6, 17, 77, 1], popYoy: [-0.57, 26.6, 57, 77, 1], condo5y: [394, 99.4, 1, 77, 1]},
    MSN: {pop: [288772, 9.7, 70, 77, 1], cars: null, inc: [2145.28, 5.9, 72, 76, 1], elecResPc: [257.58, 0.6, 77, 77, 1], age60: [17.57, 9.7, 70, 77, 1], popYoy: [0, 50, 39, 77, 1], condo5y: [0, 27.9, 35, 77, 43]},
  },
};

test('the file is Administrative Area’s, read by URL on the same site', () => {
  assert.equal(PROVINCE_FIGURES_FILE, '../administrativearea/data/context/province-figures.json');
  assert.equal(PROVINCE_FIGURES_SCHEMA, 'citymeter-province-figures/2');
  assert.ok(validProvinceFigures(doc));
  assert.ok(!validProvinceFigures({...doc, schema: 'citymeter-province-figures/1'}));
  assert.ok(!validProvinceFigures({...doc, groups: undefined}));
});

test('four groups; each figure keeps its unit, period and source, a rank and a level track; size and spending power open first', () => {
  const html = provinceFiguresHTML(doc, 'PTE', {lang: 'th', name: 'จังหวัดปทุมธานี', href: 'https://montri-th.github.io/administrativearea/?at=PTE'});
  assert.match(html, /จังหวัดนี้เทียบ 3 จังหวัด/);
  assert.equal(html.match(/<details class="pf-group"/g).length, 4);
  assert.match(html, /data-group="size" open>/);
  assert.match(html, /data-group="power" open>/);
  assert.match(html, /data-group="people">/);
  assert.match(html, /data-group="trend">/);
  assert.match(html, /สัญญาณกำลังซื้อ<\/span> <span class="hint">ตัวชี้วัดแทน ต่อหัว · 1 ตัวเลข/);
  assert.match(html, /<b class="data-number">1,254,142<\/b> คน/);
  assert.match(html, /ปี 2568 · กรมการปกครอง/);
  assert.match(html, /อันดับ 17 จาก 77/);
  assert.match(html, /left:clamp\(5px, 78\.6%, calc\(100% - 5px\)\)/, 'the mark stays inside its track');
  assert.match(html, /<b class="data-number">19\.7<\/b>%/, 'a share reads with one decimal and its sign attached');
  assert.match(html, /<b class="data-number">\+0\.73<\/b>%/, 'a change carries its sign');
  assert.match(html, /นับตามจังหวัดที่จดทะเบียน/, 'the basis of a figure is on its row');
  assert.match(html, /หารด้วยคนในทะเบียนเฉลี่ย ปี 2566/, 'a per-head figure names its denominator in the fold');
  assert.match(html, /href="https:\/\/montri-th\.github\.io\/administrativearea\/\?at=PTE"/);
  assert.ok(!/<details class="pf-method" open/.test(html), 'the method is folded');
});

test('the lead names only figures in the first tenth of the provinces, best rank first', () => {
  assert.deepEqual(provinceLeads(doc, 'PTE').map(x => x.m.id), ['elecResPc']);
  assert.deepEqual(provinceLeads(doc, 'BKK').map(x => x.m.id), ['pop', 'elecResPc']);
  assert.deepEqual(provinceLeads(doc, 'MSN'), []);
  assert.match(provinceFiguresHTML(doc, 'PTE'), /อยู่ใน 10% แรกของ 3 จังหวัด<\/span><span class="pf-chip">ไฟฟ้าบ้านต่อคน · อันดับ 4<\/span>/);
  assert.ok(!provinceFiguresHTML(doc, 'MSN').includes('pf-lead'), 'no lead when nothing is in the first tenth');
});

test('outside the source’s scope and no figure are words; a measured zero is a value with the provinces that share its rank', () => {
  const bkk = provinceFiguresHTML(doc, 'BKK');
  assert.match(bkk, /นอกขอบเขตของแหล่ง/);
  assert.match(bkk, /<b class="data-number">−0\.57<\/b>%/);
  const msn = provinceFiguresHTML(doc, 'MSN');
  assert.match(msn, /ยังไม่มีข้อมูล/);
  assert.match(msn, /<b class="data-number">0<\/b> แห่ง/);
  assert.match(msn, /อันดับ 35 จาก 77 · ร่วม 43 จังหวัด/);
  assert.match(msn, /<b class="data-number">0\.00<\/b>%/, 'no sign on a change of zero');
  assert.equal(provinceFiguresHTML(doc, 'XXX'), '');
  assert.equal(provinceFiguresHTML(null, 'PTE'), '');
  assert.equal(figureText({fmt: 'sd1'}, -5.99), '−6.0');
  assert.equal(figureText({fmt: 'd2'}, 3.363), '3.36');
});

test('English pages read English words and numbers', () => {
  const html = provinceFiguresHTML(doc, 'PTE', {lang: 'en', name: 'Pathum Thani'});
  assert.match(html, /This province among the 3 provinces/);
  assert.match(html, /rank 74 of 77/);
  assert.match(html, /Spending-power signals<\/span> <span class="hint">proxies, per head · 1 figures/);
  assert.match(html, /by province of registration/);
  assert.match(html, /divided by registered people, mean of 2023/);
  assert.match(html, /source: <span lang="th" translate="no">แหล่ง ก<\/span>/, 'a source keeps its own words, marked as Thai');
  assert.ok(!/[ก-๙]/.test(html.replace(/<span lang="th" translate="no">[^<]*<\/span>/g, '')), 'no Thai but the sources’ own names');
});

test('the module is byte for byte the one in the sister demo when both are checked out side by side', () => {
  const mine = readFileSync(new URL('../js/province-context.js', import.meta.url));
  for (const sister of ['shoppingcenter', 'commercialdistrict']) {
    let other;
    try { other = readFileSync(new URL(`../../${sister}/js/province-context.js`, import.meta.url)); } catch { continue; }
    assert.ok(mine.equals(other), `${sister}/js/province-context.js differs`);
  }
});
