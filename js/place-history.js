/**
 * Place histories added up inside a neighbourhood outline (Commercial District) or within a ring round a centre
 * (Shopping Center) — time-series plan TS-101, at the owner's request. The same bytes in both demos.
 *
 * scripts/build-place-history.py writes them from place-level rows first put in the research sheets (students per
 * school and year, staff per health facility at its latest round, the year each operating centre opened, patients per
 * facility and fiscal year, land allocation permits per DOL record), placed by the coordinates the School, Hospital,
 * Transit, Shopping Center and Housing Estate demos carry and matched by id. This module reads one scope's entry with its
 * meta and draws it with the shared trend module (js/shell/trend.js):
 *
 *   students-obec · students-all   yearly lines, the sum over the schools with a figure that year
 *   uni-students · hotel-rooms     yearly lines over the units or hotels a matching table places (first semester; Uthai Thani)
 *   rail-riders                    a monthly line, entries and exits at the Airport Rail Link stations here
 *   opd-visits · ipd-cases         yearly lines by fiscal year, the facilities with a figure in every year only
 *   centres-opened                 bars by the year centres opened (those operating today; not how many stood then)
 *   allocations                    bars by the year of each land allocation record's request
 *   health                         one line for the latest round each facility reported (not a series)
 *
 * Every reading says how many places it adds up; a place without a figure is left out, never read as 0; nothing is
 * summed across outlines, rings or series. A scope that reaches into Bangkok says the school source has none there.
 */
import {
  TREND_SCHEMA, chartHtml, chipsHtml, chipsOf, windowOf, seriesOf, summaryText, numberText, periodLabel, spanLabel,
  dateLabel, cellText,
} from './shell/trend.js';

export const PLACES_SCHEMA = 'citymeter-place-history/1';
export const PLACE_VIEWS = Object.freeze(['students-obec', 'students-all', 'uni-students', 'rail-riders', 'opd-visits', 'ipd-cases', 'hotel-rooms', 'centres-opened', 'allocations']);
const isBars = kind => kind === 'opened' || kind === 'events';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const isCount = v => Number.isSafeInteger(v) && v >= 0;
const one = (n, plural) => (n === 1 ? plural.replace(/ies$/, 'y').replace(/s$/, '') : plural);
const years = (a, b) => Array.from({length: Number(b) - Number(a) + 1}, (_, i) => String(Number(a) + i));
const months = (a, b) => {
  const out = [];
  for (let y = Number(a.slice(0, 4)), m = Number(a.slice(5)); y * 12 + m <= Number(b.slice(0, 4)) * 12 + Number(b.slice(5)); m === 12 ? (y += 1, m = 1) : (m += 1)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return out;
};
const periodsOf = s => (s.kind === 'monthly' ? months(s.start, s.end) : years(s.start, s.end));

/** The meta written beside the data: series labels, sources, boundary words. */
export function validPlacesMeta(meta) {
  if (meta?.schema !== PLACES_SCHEMA + '#meta' || !Array.isArray(meta.sources) || !meta.builtOn) return false;
  if (!Array.isArray(meta.boundary) || !Array.isArray(meta.method) || !meta.latest?.doctors) return false;
  return PLACE_VIEWS.every(v => {
    const s = meta.series?.[v];
    return s?.th && s.en && s.unit && s.unitEn && Array.isArray(s.define) && meta.sources.some(x => x.key === s.input) &&
      (s.points === undefined || Array.isArray(s.points)) &&
      (s.kind === 'opened' ? /^\d{4}$/.test(s.end) : s.kind === 'events' ? /^\d{4}$/.test(s.start) && /^\d{4}$/.test(s.end) : s.kind === 'monthly' ? /^\d{4}-\d{2}$/.test(s.start) && /^\d{4}-\d{2}$/.test(s.end)
        : /^\d{4}$/.test(s.start) && /^\d{4}$/.test(s.end));
  });
}

/** One scope's figures (a neighbourhood, or one ring of a centre). */
export function validPlaceEntry(entry, meta) {
  if (!entry || typeof entry !== 'object' || !['none', 'part', 'all'].includes(entry.bkk)) return false;
  for (const v of PLACE_VIEWS) {
    const e = entry[v];
    if (e === undefined) continue;
    if (!isCount(e?.of) || e.of < 1) return false;
    if (isBars(meta.series[v].kind)) {
      if (!e.y || !isCount(e.known) || e.known > e.of || Object.values(e.y).reduce((a, b) => a + b, 0) !== e.known) return false;
      continue;
    }
    const n = periodsOf(meta.series[v]).length;
    if (e.short !== undefined && !(Array.isArray(e.short) && e.short.every(m => /^\d{4}-\d{2}$/.test(m)))) return false;
    if (!Array.isArray(e.v) || !Array.isArray(e.n) || e.v.length !== n || e.n.length !== n) return false;
    if (!e.n.every((k, i) => isCount(k) && k <= e.of && (k ? isCount(e.v[i]) : e.v[i] === null))) return false;
  }
  const h = entry.health;
  if (h !== undefined) {
    if (!isCount(h?.of) || h.of < 1) return false;
    for (const k of ['doctors', 'nurses']) {
      if (h[k] !== null && !(Array.isArray(h[k]) && isCount(h[k][0]) && isCount(h[k][1]) && h[k][1] >= 1 && h[k][1] <= h.of)) return false;
    }
  }
  return true;
}

/** The views this scope has a figure for, in the fixed order. */
export const placeViewsOf = entry => PLACE_VIEWS.filter(v => entry?.[v]);

/** The trend document of one view of one scope (citymeter-trend/1, read by the shared module). */
export function placeDoc(entry, meta, view, at) {
  const s = meta.series[view];
  const e = entry?.[view];
  if (!s || !e) return null;
  const measure = {id: view, th: s.th, en: s.en, unit: s.unit, unitEn: s.unitEn, denominator: null, kind: isBars(s.kind) ? 'S2' : 'S1', additive: true};
  if (isBars(s.kind)) {
    const known = Object.keys(e.y).sort();
    if (!known.length) return null;
    const span = years(known[0], s.end);
    return {
      schema: TREND_SCHEMA, measure,
      time: {mode: 'YEAR', grain: 'year', start: span[0], end: span[span.length - 1], preliminaryFrom: null, calendar: 'gregorian'},
      segments: [{id: s.kind, from: span[0], to: span[span.length - 1], definition: s.th, definitionEn: s.en}],
      areas: {[at]: span.map(y => [y, e.y[y] ?? 0, e.y[y] ? 'measured' : 'measured_zero'])},
      display: {chart: 'bars', transform: 'none', scale: 'landometer-series-10-v8', table: true},
      direction: {rule: 'none'},
    };
  }
  const monthly = s.kind === 'monthly';
  const span = periodsOf(s);
  return {
    schema: TREND_SCHEMA, measure,
    time: monthly ? {mode: 'MONTH', grain: 'month', start: s.start, end: s.end, preliminaryFrom: null, calendar: 'gregorian'}
      : {mode: 'YEAR', grain: 'year', start: s.start, end: s.end, preliminaryFrom: null, calendar: 'gregorian'},
    segments: [{id: view, from: s.start, to: s.end, definition: s.th, definitionEn: s.en}],
    areas: {[at]: span.map((y, i) => [y, e.n[i] ? e.v[i] : null, !e.n[i] ? 'no_data' : e.v[i] === 0 ? 'measured_zero' : 'measured'])},
    display: {chart: 'line', transform: 'none', scale: 'landometer-series-10-v8', table: true},
    direction: monthly ? {rule: 'monthly-12v12', flatPct: 2} : {rule: 'yearly-first-last', flatPct: 2, consistency: [80, 60]},
  };
}

const sourceOf = (meta, key) => meta.sources.find(x => x.key === key);
const BKK_FACT = ['แหล่งยังไม่มีโรงเรียนในกรุงเทพฯ', 'the source has no school in Bangkok'];

function coverLine(entry, meta, view, w, lang) {
  const e = lang === 'en';
  const s = meta.series[view];
  const x = entry[view];
  const place = e ? s.place[1] : s.place[0];
  if (isBars(s.kind)) {
    const known = Object.keys(x.y).sort();
    const first = known[0], last = known[known.length - 1];
    const span = first === last ? periodLabel(first, lang) : `${periodLabel(first, lang)} – ${periodLabel(last, lang)}`;
    if (s.kind === 'events') {
      return e ? `Year known for ${numberText(x.known, lang)} of ${numberText(x.of, lang)} ${one(x.of, place)} here · ${span}`
        : `รู้ปีของ${place} ${numberText(x.known, lang)} จาก ${numberText(x.of, lang)} ${s.unit}ในขอบนี้ · ช่วง ${span}`;
    }
    return e ? `Year opened known for ${numberText(x.known, lang)} of ${numberText(x.of, lang)} ${one(x.of, place)} · opened ${span}`
      : `รู้ปีที่เปิด ${numberText(x.known, lang)} จาก ${numberText(x.of, lang)} ${place} · เปิดในช่วง ${span}`;
  }
  if (s.complete) {
    const k = x.n[0];
    const span = `${periodLabel(s.start, lang)}–${periodLabel(s.end, lang)}`;
    return e ? `Adds up the ${numberText(k, lang)} ${one(k, place)} with a figure in every ${s.fiscal ? 'fiscal ' : ''}year ${span}, of ${numberText(x.of, lang)} with a figure in at least one year here`
      : `รวมจาก${place} ${numberText(k, lang)} แห่งที่มีตัวเลขครบทุกปี${s.fiscal ? 'งบประมาณ' : ''} ${span} จาก ${numberText(x.of, lang)} แห่งที่มีตัวเลขอย่างน้อยหนึ่งปีในขอบนี้`;
  }
  const list = periodsOf(s);
  const at = y => x.n[list.indexOf(y)];
  const ends = w.start === w.end ? [w.end] : [w.start, w.end];
  const parts = ends.map(y => (e ? `${numberText(at(y), lang)} in ${periodLabel(y, lang)}` : `${periodLabel(y, lang)} ${numberText(at(y), lang)} แห่ง`));
  const bkk = entry.bkk === 'part' && s.input === 'students' ? ` · ${e ? BKK_FACT[1] : BKK_FACT[0]}` : '';
  const short = x.short?.length ? (e ? ` · ${x.short.map(m => periodLabel(m, lang)).join(' and ')}: data on part of the month`
    : ` · ${x.short.map(m => periodLabel(m, lang)).join(' และ ')} มีข้อมูลไม่ครบทุกวัน`) : '';
  return e ? `Adds up the ${place} with a figure: ${parts.join(' · ')}, of ${numberText(x.of, lang)} ${one(x.of, place)} here${bkk}${short}`
    : `รวมจาก${place}ที่มีตัวเลข: ${parts.join(' · ')} จาก ${numberText(x.of, lang)} แห่งในขอบนี้${bkk}${short}`;
}

function healthLine(entry, meta, lang) {
  const h = entry.health;
  if (!h) return '';
  const e = lang === 'en';
  const L = meta.latest;
  const part = key => (h[key]
    ? `${e ? L[key][1] : L[key][0]} ${numberText(h[key][0], lang)}${e ? '' : ' คน'} (${numberText(h[key][1], lang)} ${e ? one(h[key][1], 'facilities') : 'แห่ง'})`
    : `${e ? L[key][1] : L[key][0]} ${e ? 'no figure' : 'ไม่มีตัวเลข'}`);
  const round = h.from ? (h.from === h.to ? periodLabel(h.from, lang) : spanLabel(h.from, h.to, lang)) : '';
  const src = sourceOf(meta, L.input);
  const line = e
    ? `Latest reports from health facilities: ${part('doctors')} · ${part('nurses')}, of ${numberText(h.of, lang)} health ${one(h.of, 'facilities')} here${round ? ` · reporting ${h.from === h.to ? 'month' : 'months'} ${round}${h.from === h.to ? '' : ', varying by facility'}` : ''}${src ? ` · ${src.shortEn}, read ${dateLabel(src.readOn, lang)}` : ''}`
    : `รอบล่าสุดที่หน่วยบริการรายงาน: ${part('doctors')} · ${part('nurses')} จากสถานพยาบาล ${numberText(h.of, lang)} แห่งในขอบนี้${round ? ` · รอบ ${round}${h.from === h.to ? '' : ' ต่างกันตามแห่ง'}` : ''}${src ? ` · ${src.short} อ่าน ${dateLabel(src.readOn, lang)}` : ''}`;
  return `<p class="hint place-history-health">${esc(line)}</p>`;
}

/** Dataset · source · date · boundary, nothing else (the method and the long names are in the fold). */
function sourceLine(meta, view, scopeWords, lang) {
  const e = lang === 'en';
  const s = view ? meta.series[view] : null;
  const src = s ? sourceOf(meta, s.input) : null;
  const dataset = s ? (e ? s.en : s.th) : (e ? 'Places here' : 'สถานที่ในขอบนี้');
  const source = src ? (e ? src.shortEn : src.short) : meta.sources.map(x => (e ? x.shortEn : x.short)).join(' · ');
  const asOf = s?.asOf;
  const date = dateLabel(asOf || (src ? src.readOn : meta.builtOn), lang);
  const when = asOf ? (e ? 'As of' : 'ข้อมูล ณ') : (e ? 'Read' : 'อ่าน');
  const line = e ? `Dataset · ${dataset} · Source · ${source} · ${when} ${date} · Boundary · ${scopeWords}`
    : `ชุดข้อมูล · ${dataset} · ที่มา · ${source} · ${when} ${date} · ขอบเขต · ${scopeWords}`;
  return `<p class="hint panel-foot place-history-source">${esc(line)}</p>`;
}

/** How it is counted, folded: the definitions, the rule, the boundary words, the points placed and every source. */
function methodFold(entry, meta, view, lang) {
  const e = lang === 'en';
  const i = e ? 1 : 0;
  const s = view ? meta.series[view] : null;
  const lines = [];
  if (s) lines.push(s.define[i]);
  lines.push(meta.method[i], meta.boundary[i]);
  const placed = s?.placed ? meta.placed?.[s.placed] : null;
  if (placed) {
    lines.push(e ? `Counts the ${numberText(placed.placed, lang)} of ${numberText(placed.rows, lang)} ${s.kind === 'events' ? 'records' : 'places'} nationwide that have a point`
      : `นับเฉพาะ ${numberText(placed.placed, lang)} จาก ${numberText(placed.rows, lang)} ${s.kind === 'events' ? 'ระเบียน' : 'แห่ง'}ทั่วประเทศที่มีพิกัด`);
  }
  if (entry?.bkk && entry.bkk !== 'none') lines.push(meta.bangkok[i]);
  const used = s ? [s.input, ...(s.points || [])] : meta.sources.map(x => x.key);
  if (entry?.health) used.push(meta.latest.input, 'hospitals');
  const srcs = meta.sources.filter(x => used.includes(x.key)).map(x =>
    `${e ? x.nameEn : x.name} · ${x.from} · ${e ? 'read' : 'อ่าน'} ${dateLabel(x.readOn, lang)}`);
  return `<details class="trend-table-fold place-history-method"><summary>${e ? 'How it is counted and sources' : 'วิธีนับและที่มา'}</summary>${
    lines.concat(srcs).map(t => `<p class="hint">${esc(t)}</p>`).join('')}</details>`;
}

/**
 * The section. opts: title {th, en} · scope {th, en} (the words of the boundary of this scope) · view · chip · lang ·
 * loading · failed · unplaced (a centre without a point) · radius {value, options: [metres]} (Shopping Center).
 */
export function placesSection(entry, meta, {title, scope, view, chip, lang = 'th', loading = false, failed = false, unplaced = false, radius = null} = {}) {
  const e = lang === 'en';
  const heading = e ? title.en : title.th;
  const start = `<section class="trend place-history" id="place-history" aria-labelledby="place-history-title"><h4 id="place-history-title" tabindex="-1">${esc(heading)}</h4>`;
  if (unplaced) {
    return `${start}<p class="hint" data-state="no_data">${e ? 'This centre has no point yet, so the places around it cannot be counted' : 'ศูนย์นี้ยังไม่มีพิกัด จึงยังนับสถานที่รอบศูนย์ไม่ได้'}</p></section>`;
  }
  if (!entry || !meta) {
    const status = failed ? (e ? 'The place histories did not load' : 'โหลดประวัติสถานที่ไม่สำเร็จ')
      : (e ? 'Loading the place histories…' : 'กำลังโหลดประวัติสถานที่…');
    const retry = failed ? ` <button type="button" class="btn" data-action="places-retry">${e ? 'Try again' : 'ลองอีกครั้ง'}</button>` : '';
    return `${start}<p class="hint" role="status">${status}</p>${retry}</section>`;
  }
  const scopeWords = e ? scope.en : scope.th;
  const rings = radius?.options?.length
    ? `<div class="trend-chips place-radius" role="group" aria-label="${e ? 'Distance from the centre' : 'ระยะจากศูนย์'}">${radius.options.map(m =>
      `<button type="button" class="trend-chip" data-place-radius="${m}" aria-pressed="${m === radius.value}">${numberText(m / 1000, lang)} ${e ? 'km' : 'กม.'}</button>`).join('')}</div>`
    : '';
  const views = placeViewsOf(entry);
  const bkk = entry.bkk === 'all' ? `<p class="hint place-history-bkk">${esc(`${e ? 'School students' : 'นักเรียน'}: ${e ? BKK_FACT[1] : BKK_FACT[0]}`)}</p>` : '';
  if (!views.length) {
    const none = e ? 'No place with a point is counted here' : 'ไม่มีสถานที่ที่มีพิกัดในขอบนี้';
    return `${start}${rings}<p class="hint" data-state="no_data">${none}</p>${bkk}${healthLine(entry, meta, lang)}${methodFold(entry, meta, '', lang)}${sourceLine(meta, '', scopeWords, lang)}</section>`;
  }
  const selected = views.includes(view) ? view : views[0];
  const at = 'scope';
  const doc = placeDoc(entry, meta, selected, at);
  const s = meta.series[selected];
  const switches = `<div class="trend-chips place-views" role="group" aria-label="${e ? 'Show' : 'แสดง'}">${views.map(v =>
    `<button type="button" class="trend-chip" data-place-view="${v}" aria-pressed="${v === selected}">${esc(e ? meta.series[v].en : meta.series[v].th)}</button>`).join('')}</div>`;
  const nameOf = () => scopeWords;
  const chips = doc ? chipsOf(doc, at) : [];
  const range = chips.includes(chip) ? chip : isBars(s.kind) || s.kind === 'monthly' ? 'all' : chips.includes('10y') ? '10y' : 'all';
  const w = doc && windowOf(doc, at, range);
  if (!w) {
    const none = s.kind === 'opened' ? (e ? 'No centre here has a known year opened' : 'ไม่รู้ปีที่เปิดของศูนย์ในขอบนี้')
      : s.kind === 'events' ? (e ? `No ${s.place[1]} here have a known year` : `ไม่รู้ปีของ${s.place[0]}ในขอบนี้`)
      : (e ? `No ${s.place[1]} here have a figure in this period` : `ไม่มี${s.place[0]}ในขอบนี้ที่มีตัวเลขในช่วงนี้`);
    return `${start}${rings}${switches}<p class="hint" data-state="no_data">${none}</p>${bkk}${healthLine(entry, meta, lang)}${methodFold(entry, meta, selected, lang)}${sourceLine(meta, selected, scopeWords, lang)}</section>`;
  }
  const summary = isBars(s.kind) ? coverLine(entry, meta, selected, w, lang) : summaryText(doc, at, {chip: range, lang, nameOf});
  const inRange = seriesOf(doc, at).filter(p => p.period >= w.start && p.period <= w.end);
  const chart = chartHtml(doc, at, {chip: range, lang, nameOf});
  const unit = e ? s.unitEn : s.unit;
  const rows = inRange.slice().reverse().map(p =>
    `<tr><th scope="row">${esc(periodLabel(p.period, lang))}</th><td data-state="${p.state}">${esc(p.value === null ? cellText(p, lang) : numberText(p.value, lang))}</td></tr>`).join('');
  const table = `<details class="trend-table-fold place-history-table"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>
    <table class="trend-table"><caption>${esc(e ? s.en : s.th)} · ${esc(scopeWords)}</caption>
      <thead><tr><th scope="col">${s.kind === 'monthly' ? (e ? 'Month' : 'เดือน') : s.fiscal ? (e ? 'Fiscal year' : 'ปีงบประมาณ') : (e ? 'Year' : 'ปี')}</th><th scope="col">${esc(unit)}</th></tr></thead>
      <tbody>${rows}</tbody></table></details>`;
  const cover = isBars(s.kind) ? '' : `<p class="hint place-history-cover">${esc(coverLine(entry, meta, selected, w, lang))}</p>`;
  return `${start}${rings}${switches}${bkk}<p class="trend-summary">${esc(summary)}</p>${chart}${chipsHtml(doc, at, {chip: range, lang})}${table}${cover}${healthLine(entry, meta, lang)}${methodFold(entry, meta, selected, lang)}${sourceLine(meta, selected, scopeWords, lang)}</section>`;
}
