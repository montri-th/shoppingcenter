/**
 * (Shopping Center 0.24.0 · Commercial District 0.18.0 · plan VP-02) «จังหวัดนี้เทียบ 77 จังหวัด»: every province figure
 * CityMETER · Administrative Area holds, against the 77 provinces (data/context/province-figures.json, schema
 * citymeter-province-figures/2, written by that demo's scripts/build-province-figures.mjs and read by URL on the same
 * Pages site, as the area trends are). The owner, 2026-12-25: data kept by province, such as registered vehicles, is the
 * context of the smaller areas (3 > 2 > 1) when compared with the other provinces (09:27), and proxies from every
 * dataset we hold are to be used to the full (11:40). The same file in Shopping Center and Commercial District: change
 * it in both.
 *
 * Four groups — the size of the market (totals), spending-power signals (per head: proxies, never income, spending or
 * sales), who lives in the province (shares and rates) and the direction against the year before. Each figure keeps its
 * own unit, period and source on its row; none is added to another. A rank counts from the largest value; the track
 * marks the level (mid-rank percentile among the provinces with a value) in neutral ink, never a data colour; a figure
 * outside its source's scope or without a value says so in words, never 0. The lead names only figures in the first
 * tenth of the provinces, never a low rank as a finding.
 */
export const PROVINCE_FIGURES_FILE = '../administrativearea/data/context/province-figures.json';
export const PROVINCE_FIGURES_SCHEMA = 'citymeter-province-figures/2';
export const validProvinceFigures = doc => Boolean(doc && doc.schema === PROVINCE_FIGURES_SCHEMA && doc.provinces && Array.isArray(doc.measures) && Array.isArray(doc.groups));

/** The groups the reader has open (the first two to begin with), kept across redraws of the panel. */
const OPEN = new Set(['size', 'power']);
let watching = false;
function watchFolds() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  document.addEventListener('toggle', e => {
    const d = e.target;
    if (!d?.classList?.contains('pf-group')) return;
    if (d.open) OPEN.add(d.dataset.group); else OPEN.delete(d.dataset.group);
  }, true);
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const DIGITS = {int: 0, d1: 1, d2: 2, pct: 1, spct: 1, spct2: 2, sd1: 1};
const SIGNED = new Set(['spct', 'spct2', 'sd1']);
/** A value in its measure's digits; a change carries its sign. */
export function figureText(m, v, lang = 'th') {
  const k = DIGITS[m.fmt] ?? 0;
  const body = Math.abs(v).toLocaleString(lang === 'en' ? 'en-US' : 'th-TH', {minimumFractionDigits: k, maximumFractionDigits: k});
  const zero = Number(Math.abs(v).toFixed(k)) === 0;
  const sign = zero ? '' : v < 0 ? '−' : SIGNED.has(m.fmt) ? '+' : '';
  return `${sign}${body}`;
}
const MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso, lang) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  return lang === 'en' ? `${Number(m[3])} ${MONTHS_EN[m[2] - 1]} ${m[1]}` : `${Number(m[3])} ${MONTHS_TH[m[2] - 1]} ${Number(m[1]) + 543}`;
};
const pick = (o, lang) => (o ? (lang === 'en' ? o.en : o.th) : '');
const unitText = (m, lang) => { const u = lang === 'en' ? m.unitEn : m.unit; return u === '%' ? '%' : ` ${u}`; };
const rankText = (v, lang) => {
  const [, , rank, of, ties] = v;
  const shared = ties > 1 ? (lang === 'en' ? ` · shared by ${ties}` : ` · ร่วม ${ties} จังหวัด`) : '';
  return (lang === 'en' ? `rank ${rank} of ${of}` : `อันดับ ${rank} จาก ${of}`) + shared;
};

/** One figure: its words, period and source, the value with its unit (never split), its rank and a neutral level track. */
function rowHTML(m, v, lang) {
  const en = lang === 'en';
  const small = [en ? m.periodEn : m.period, pick(m.by, lang), pick(m.basis, lang)].filter(Boolean).join(' · ');
  const label = `<span class="pf-label">${esc(en ? m.en : m.th)} <small class="pf-period">${esc(small)}</small></span>`;
  if (!Array.isArray(v)) {
    const word = v === 'outside' ? (en ? 'outside the source’s scope' : 'นอกขอบเขตของแหล่ง') : (en ? 'no figure yet' : 'ยังไม่มีข้อมูล');
    return `<li class="pf-row is-empty">${label}<span class="pf-value">${esc(word)}</span></li>`;
  }
  const level = Math.max(0, Math.min(100, Number(v[1]) || 0));
  return `<li class="pf-row">${label}<span class="pf-value"><span class="pf-num"><b class="data-number">${esc(figureText(m, v[0], lang))}</b>${esc(unitText(m, lang))}</span></span>`
    + (v[2] === undefined ? '' : `<span class="pf-rank">${esc(rankText(v, lang))}</span><span class="pf-track" role="img" aria-label="${esc(en ? `level ${Math.round(level)} of 100` : `ระดับ ${Math.round(level)} จาก 100`)}"><i style="left:clamp(5px, ${level.toFixed(1)}%, calc(100% - 5px))"></i></span>`) + '</li>';
}

/** The lead figures in the first tenth of the provinces with a value, best rank first (at most four). */
export function provinceLeads(doc, code, {max = 4} = {}) {
  const p = doc?.provinces?.[code];
  if (!p) return [];
  return doc.measures.filter(m => m.lead && Array.isArray(p[m.id]) && p[m.id][2] / p[m.id][3] <= 0.1)
    .map(m => ({m, v: p[m.id]})).sort((a, b) => a.v[2] - b.v[2]).slice(0, max);
}

/**
 * The block for a province ('' when the file or the province is missing). `name` is the province in the page's language,
 * `href` the province in Administrative Area, `id` the element id the page uses to redraw the block alone.
 */
export function provinceFiguresHTML(doc, code, {lang = 'th', name = '', href = '', id = 'pf-block'} = {}) {
  if (!validProvinceFigures(doc)) return '';
  const p = doc.provinces[code];
  if (!p) return '';
  watchFolds();
  const en = lang === 'en';
  const n = Object.keys(doc.provinces).length;
  const leads = provinceLeads(doc, code);
  const lead = leads.length
    ? `<p class="pf-lead"><span class="pf-lead-label">${esc(en ? `In the first tenth of the ${n} provinces` : `อยู่ใน 10% แรกของ ${n} จังหวัด`)}</span>${leads.map(({m, v}) => `<span class="pf-chip">${esc(pick(m.short, lang) || (en ? m.en : m.th))} · ${esc(en ? `rank ${v[2]}` : `อันดับ ${v[2]}`)}</span>`).join('')}</p>`
    : '';
  const groups = doc.groups.map(g => {
    const ms = doc.measures.filter(m => m.group === g.id);
    if (!ms.length) return '';
    return `<details class="pf-group" data-group="${esc(g.id)}"${OPEN.has(g.id) ? ' open' : ''}><summary><span class="pf-group-name">${esc(en ? g.en : g.th)}</span> <span class="hint">${esc(pick(g.hint, lang))} · ${esc(en ? `${ms.length} figures` : `${ms.length} ตัวเลข`)}</span></summary>
      <ul class="pf-list">${ms.map(m => rowHTML(m, p[m.id], lang)).join('')}</ul></details>`;
  }).join('');
  const notes = doc.measures.map(m => {
    const bits = [m.den ? (en ? `divided by ${m.den.en}` : `หารด้วย${m.den.th}`) : '', pick(m.note, lang)].filter(Boolean).join(' · ');
    // a source is named in its own words: Thai stays Thai on an English page
    const sources = (m.sources || []).map(x => `<span${en ? ' lang="th" translate="no"' : ''}>${esc(x)}</span>`).join(' + ');
    return `<li><b>${esc(en ? m.en : m.th)}</b> — ${bits ? `${esc(bits)} · ` : ''}${en ? 'source' : 'แหล่ง'}: ${sources}</li>`;
  }).join('');
  const title = en ? `This province among the ${n} provinces` : `จังหวัดนี้เทียบ ${n} จังหวัด`;
  const link = href ? ` · <a class="source-link" href="${esc(href)}">${esc(en ? 'See the province in Administrative Area' : 'ดูจังหวัดนี้ใน Administrative Area')}</a>` : '';
  return `<section class="panel-section pf-block" id="${esc(id)}"><div class="section-heading"><h3>${esc(title)}</h3>${name ? `<span class="hint">${esc(name)}</span>` : ''}</div>
    ${lead}${groups}
    <details class="pf-method"><summary>${esc(en ? 'How to read, and the sources' : 'วิธีอ่านและแหล่ง')}</summary><p>${esc(en ? doc.rule.en : doc.rule.th)}</p><ul>${notes}</ul></details>
    <p class="pf-foot">${esc(en ? `CityMETER Administrative Area · each figure names its own period and source · file of ${day(doc.builtOn, lang)} · outline: province` : `CityMETER Administrative Area · แต่ละตัวเลขบอกช่วงเวลาและแหล่งของตัวเอง · ไฟล์วันที่ ${day(doc.builtOn, lang)} · ขอบเขต: จังหวัด`)}${link}</p></section>`;
}
