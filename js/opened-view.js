/**
 * Shopping Center · centres by the year they opened (time-series plan TS-29, series kind S2), read with the shared trend
 * module (citymeter-shell, js/shell/trend.js) the way every demo reads a series. A history put together from the year
 * each operating centre of the register carries (`row.yearOpened`, from the research sheet), never a count of what
 * stood in a year: a centre that closed is no longer an operating row, and one without a year is in neither chart.
 * Built here from the rows the page already holds; no file, no production call. Same shape as Office TS-22.
 *
 * Counted: shopping centres, community malls and outlets the register counts (`countable`) that operate today
 * (`status` supply). Two readings, each its own chart:
 *   bars  centres by year opened, from the place's first known year to the register's last one (a year without one is a
 *         measured 0 among the centres with a year)
 *   line  the same centres added up year by year: those open by then and still operating
 * Above them the place's coverage — “รู้ปีที่เปิด N จาก M แห่ง” with a meter — and the label that names the history
 * (RECONSTRUCTED); under the bars the count by decade. No direction word: opening years do not say that supply grew.
 */
import {summaryText, chartHtml, tableHtml, chipsOf, dateLabel, isMeasured, TREND_SCHEMA} from './shell/trend.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const NUM = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const NUM_EN = new Intl.NumberFormat('en-GB', {maximumFractionDigits: 0});

/** The groups the history counts: shopping centres, community malls and outlets. */
export const OPENED_GROUPS = Object.freeze(['mall', 'community', 'outlet']);
/** A row the history counts: one of those groups, counted by the register, operating today. */
export const countsInHistory = r => Boolean(r?.countable) && OPENED_GROUPS.includes(r.group) && r.status === 'supply';

const MEASURES = Object.freeze({
  bars: {id: 'shopping-opened-by-year', th: 'ศูนย์การค้าตามปีที่เปิด', en: 'Centres by year opened', unit: 'แห่ง', unitEn: 'centres', denominator: null, kind: 'S2', additive: true, stock: false},
  line: {id: 'shopping-opened-cumulative', th: 'ศูนย์การค้าที่เปิดแล้ว สะสม', en: 'Centres open by then', unit: 'แห่ง', unitEn: 'centres', denominator: null, kind: 'S2', additive: true, stock: true},
});
const DISPLAY = Object.freeze({
  bars: {chart: 'bars', transform: 'none', question: 'ศูนย์การค้าในพื้นที่นี้เปิดปีไหน', questionEn: 'In which years did the centres here open'},
  line: {chart: 'line', transform: 'none', question: 'ศูนย์การค้าที่รู้ปีที่เปิดสะสมมาอย่างไร', questionEn: 'How the centres with a known year add up'},
});

/** The places a row counts in: the country, its province and its district. */
export const placesOf = (r, province = r?.provinceCode || '') =>
  ['TH', province, province && r?.districtCode ? `${province}/D/${r.districtCode}` : ''].filter(Boolean);

/** The two readings and the coverage of every place: {bars, line, coverage: Map(at → {known, total})}. */
export function openedDocs(rows, {asOf = '', provinceOf = r => r.provinceCode || ''} = {}) {
  const coverage = new Map(), years = new Map();
  let first = Infinity, last = -Infinity;
  for (const r of rows || []) {
    if (!countsInHistory(r)) continue;
    const year = Number.isInteger(r.yearOpened) ? r.yearOpened : null;
    for (const at of placesOf(r, provinceOf(r))) {
      const c = coverage.get(at) || {known: 0, total: 0};
      c.total++;
      if (year !== null) {
        c.known++;
        if (!years.has(at)) years.set(at, new Map());
        years.get(at).set(year, (years.get(at).get(year) || 0) + 1);
      }
      coverage.set(at, c);
    }
    if (year !== null) { first = Math.min(first, year); last = Math.max(last, year); }
  }
  const make = key => ({
    schema: TREND_SCHEMA,
    measure: {...MEASURES[key]},
    source: {name: 'CityMETER Shopping Center · ปีที่เปิดในทะเบียนศูนย์ (ชีตวิจัย)', url: '', file: 'data/venues.json', retrievedAt: asOf, sha256: null, release: ''},
    time: {mode: 'YEAR', grain: 'year', start: String(first), end: String(last), preliminaryFrom: null, calendar: 'gregorian'},
    boundary: {level: 'D', version: 'RTSD district polygons 2019', crosswalk: ''},
    segments: [{id: 'records', from: String(first), to: String(last), definition: 'ศูนย์การค้า คอมมูนิตี้มอลล์ และเอาท์เล็ตที่เปิดอยู่ในทะเบียนวันนี้และรู้ปีที่เปิด', definitionEn: 'centres, community malls and outlets operating on the register today with a known year opened'}],
    areas: {},
    display: {...DISPLAY[key], scale: 'landometer-series-10-v8', table: true},
    direction: {rule: 'none', flatPct: 2},
    notes: [],
  });
  const bars = make('bars'), line = make('line');
  if (!Number.isFinite(first)) return {bars, line, coverage};
  for (const [at, byYear] of years) {
    const start = Math.min(...byYear.keys());
    let sum = 0;
    bars.areas[at] = [];
    line.areas[at] = [];
    for (let y = start; y <= last; y++) {
      const n = byYear.get(y) || 0;
      sum += n;
      bars.areas[at].push([String(y), n, n ? 'measured' : 'measured_zero']);
      line.areas[at].push([String(y), sum, 'measured']);
    }
  }
  return {bars, line, coverage};
}

/** The count by Buddhist-era decade, oldest first: [{from, n}]. */
export function decades(doc, at) {
  const out = new Map();
  for (const [period, n] of doc?.areas?.[at] || []) {
    if (!n) continue;
    const from = Math.floor((Number(period) + 543) / 10) * 10;
    out.set(from, (out.get(from) || 0) + n);
  }
  return [...out].sort((a, b) => a[0] - b[0]).map(([from, n]) => ({from, n}));
}

/** The coverage line: the meter, the counts and the label of a reconstructed history. */
export function coverageHtml(c, {lang = 'th'} = {}) {
  if (!c?.total) return '';
  const e = lang === 'en', fmt = e ? NUM_EN : NUM;
  const pct = Math.round((c.known / c.total) * 100);
  const words = e ? `Year opened known for ${fmt.format(c.known)} of ${fmt.format(c.total)} centres` : `รู้ปีที่เปิด ${fmt.format(c.known)} จาก ${fmt.format(c.total)} แห่ง`;
  const label = e ? 'Put together from the year opened of the centres operating on the register today (RECONSTRUCTED)' : 'ประกอบจากปีที่เปิดของศูนย์ที่ยังเปิดอยู่ในทะเบียนวันนี้ (RECONSTRUCTED)';
  return `<p class="trend-coverage"><meter min="0" max="${c.total}" value="${c.known}" aria-label="${esc(words)}">${pct}%</meter><span class="data-number">${esc(words)} (${pct}%)</span></p>`
    + `<p class="trend-reconstructed"><span class="trend-label">${esc(label)}</span></p>`;
}

/** The decade line under the bars: “2530–2539: 4 · 2540–2549: 31 …” in the page's language. */
export function decadeText(doc, at, {lang = 'th'} = {}) {
  const list = decades(doc, at);
  if (!list.length) return '';
  const e = lang === 'en', fmt = e ? NUM_EN : NUM;
  return (e ? 'By decade: ' : 'รายทศวรรษ: ') + list.map(({from, n}) => `${e ? `${from - 543}s` : `${from}–${from + 9}`} ${fmt.format(n)}`).join(' · ');
}

function block(doc, at, {t, nameOf, lang, extra = ''}) {
  const e = lang === 'en';
  const chip = chipsOf(doc, at).includes('all') ? 'all' : '';
  const question = e ? doc.display?.questionEn : doc.display?.question;
  return `<div class="trend" data-schema="${TREND_SCHEMA}" data-measure="${esc(doc.measure.id)}" data-scale="${esc(doc.display.scale)}">`
    + (question ? `<p class="trend-question">${esc(question)}</p>` : '')
    + `<p class="trend-summary">${esc(summaryText(doc, at, {chip, lang, nameOf}))}</p>`
    + chartHtml(doc, at, {chip, lang, nameOf, t})
    + extra
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${tableHtml(doc, at, {chip, lang, nameOf})}</details>`
    + '</div>';
}

/** The readings of one place: the coverage, the bars with the decade line, then the line; '' when no centre has a year. */
export function openedBlocks(docs, at, {t = '', nameOf = a => a, lang = 'th'} = {}) {
  const series = docs?.bars?.areas?.[at] || [];
  if (!series.some(p => isMeasured(p[2]) && p[1] > 0)) return '';
  const decade = decadeText(docs.bars, at, {lang});
  return coverageHtml(docs.coverage.get(at), {lang})
    + block(docs.bars, at, {t, nameOf, lang, extra: decade ? `<p class="hint trend-decades">${esc(decade)}</p>` : ''})
    + block(docs.line, at, {t, nameOf, lang});
}

/** The section of a place: heading, the readings and where the years come from; '' when there is nothing to show. */
export function openedSection(docs, at, {t = '', nameOf = a => a, lang = 'th'} = {}) {
  const html = openedBlocks(docs, at, {t, nameOf, lang});
  if (!html) return '';
  const e = lang === 'en';
  const read = docs?.bars?.source?.retrievedAt ? dateLabel(docs.bars.source.retrievedAt, lang) : '';
  const source = e ? `Year opened as the register gives it${read ? `, as of ${read}` : ''}` : `ปีที่เปิดตามทะเบียนศูนย์${read ? ` ข้อมูล ณ ${read}` : ''}`;
  return `<section class="panel-section trend-section opened-section"><div class="section-heading"><h3>${e ? 'Centres by year opened' : 'ศูนย์การค้าตามปีที่เปิด'}</h3>`
    + `<span class="hint">${e ? 'centres · community malls · outlets operating today' : 'ศูนย์การค้า คอมมูนิตี้มอลล์ เอาท์เล็ต ที่เปิดอยู่วันนี้'}</span></div>`
    + html + `<p class="hint panel-foot">${esc(source)}</p></section>`;
}
