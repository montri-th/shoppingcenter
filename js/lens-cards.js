/**
 * «โอกาส อุปสรรค ความเสี่ยง» — the evidence a place's panel files under opportunities, obstacles and risks
 * (Shopping Center 0.25.0, Commercial District 0.19.0 and Administrative Area 0.15.0 · plan VP-07; the same bytes in all three).
 *
 * At the owner's request of 25 Dec 2026 (09:27: point out opportunities, obstacles and risks; 11:40: use proxies from
 * every dataset we hold to the full). The lenses are the Location Intelligence Profile's (LDS 0.9.7, li.opportunity and
 * li.threat): categorical evidence only — no score, no gradient, no probability, no data colour. A card is one fact of
 * one CityMETER dataset — this page's or a sibling demo's; the demo's own builder (scripts/build-lens-cards.mjs) files it
 * under a lens by a fixed rule and writes data/lens-cards.json, which is its own dictionary: `rules` carry each card's sentence in Thai
 * and English with numbered slots, the evidence state, the basis (dataset · source · date · boundary), the rule in
 * words and what to check next; `labels` the names the slots point at; `places` one list of [rule, …values] per place.
 * A slot is a whole number, a share, a level, a label or a `list` of [label, number] whose label carries the unit; an item
 * [label, number, low, high] also says the usual range, an item [label, number, whole] says “52 of 79”.
 * This module only fills the slots. A card's face is the fact and its evidence state; the basis, the rule and the next
 * check open under it. A lens without a card says that none met the rule, never that there is none.
 */

export const LENS_CARDS_FILE = 'data/lens-cards.json';
export const LENS_CARDS_SCHEMA = 'citymeter-lens-cards/1';

export function validLensCards(doc) {
  return Boolean(doc && doc.schema === LENS_CARDS_SCHEMA && Array.isArray(doc.lenses) && Array.isArray(doc.rules)
    && doc.labels && doc.places && doc.states && doc.rule && doc.reader);
}

/** The cards the reader has open, kept across redraws of the panel: `<place>|<rule>|<index>`, and `<place>|more|<lens>`. */
const OPEN = new Set();
let watching = false;
function watchFolds() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  document.addEventListener('toggle', e => {
    const key = e.target?.dataset?.lensKey;
    if (!key) return;
    if (e.target.open) OPEN.add(key); else OPEN.delete(key);
  }, true);
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pick = (o, lang) => (o ? (lang === 'en' ? o.en ?? o.th : o.th) : '');
const number = (v, lang, digits = 0) => Number(v).toLocaleString(lang === 'en' ? 'en-US' : 'th-TH', {minimumFractionDigits: digits, maximumFractionDigits: digits});

/** “ระดับเทียบ 96/100 ใน 477 ศูนย์ชุดอ้างอิง”; the top and the bottom percent say so (a mid-rank never reaches 0 or 100). */
export function levelText(p, cohort, lang = 'th') {
  const en = lang === 'en', group = pick(cohort, lang);
  if (p >= 99.5) return en ? `in the top 1% of ${group}` : `อยู่ในกลุ่มสูงสุด 1% ของ${group}`;
  if (p < 0.5) return en ? `in the bottom 1% of ${group}` : `อยู่ในกลุ่มต่ำสุด 1% ของ${group}`;
  return en ? `level ${Math.round(p)}/100 among ${group}` : `ระดับเทียบ ${Math.round(p)}/100 ใน${group}`;
}

/** An English unit beside a count of one: “1 station”, “1 branch”, “1 pharmacy”, “1 point of sale”. */
const single = unit => String(unit || '').replace(/^(\w+?)(ies|ches|shes|s)\b/, (m, stem, end) => (end === 'ies' ? `${stem}y` : end === 's' ? stem : `${stem}${end.slice(0, 2)}`));
/** One value in its slot, as HTML: a name the source gives only in Thai stays Thai on an English page. */
function slot(doc, rule, type, v, lang) {
  if (type === 'label') {
    const l = doc.labels[v];
    if (!l) return '';
    return lang === 'en' && l.en == null ? `<span lang="th" translate="no">${esc(l.th)}</span>` : esc(pick(l, lang));
  }
  if (type === 'level') return esc(levelText(v, rule.cohort, lang));
  if (type === 'pct') return `${esc(number(v, lang, 1))}%`;
  if (type === 'pct0') return `${esc(number(v, lang))}%`;
  if (type === 'list') {
    return v.map(([key, n, low, high]) => {
      const l = doc.labels[key] || {}, of = low != null && high == null ? ` ${lang === 'en' ? 'of' : 'จาก'} ${esc(number(low, lang))}` : '', unit = lang === 'en' ? (n === 1 && !of ? single(l.unitEn ?? l.unit) : l.unitEn ?? l.unit) : l.unit;
      const range = high == null ? '' : ` (${lang === 'en' ? 'usual range' : 'ช่วงปกติ'} ${esc(number(low, lang))}–${esc(number(high, lang))})`;
      return `${slot(doc, rule, 'label', key, lang)}${lang === 'en' ? ':' : ''} <b class="data-number">${esc(number(n, lang))}</b>${of}${unit ? `\u00A0${esc(unit)}` : ''}${range}`;
    }).join(' · ');
  }
  return `<b class="data-number">${esc(number(v, lang))}</b>`;
}
/** A template with its slots filled; a number and the unit after it never split across lines (a no-break space). */
function fill(doc, rule, template, card, lang) {
  let glue = false;
  return String(template || '').split(/(\{\d+\})/).map(part => {
    const m = /^\{(\d+)\}$/.exec(part);
    if (m) {
      const type = rule.args[m[1]];
      glue = type === 'int';
      return slot(doc, rule, type, card[Number(m[1]) + 1], lang);
    }
    const text = glue ? part.replace(/^ /, '\u00A0') : part;
    glue = false;
    return esc(text);
  }).join('');
}

/** The cards of a place by lens: [{lens, cards: [{rule, card, index}]}], in the file's order of lenses and rules. */
export function lensCardsOf(doc, id) {
  const list = doc?.places?.[id];
  if (!Array.isArray(list)) return null;
  const rules = Object.fromEntries(doc.rules.map(r => [r.id, r]));
  return doc.lenses.map(lens => ({lens, cards: list.map((card, index) => ({rule: rules[card[0]], card, index})).filter(x => x.rule?.lens === lens.id)}));
}

/** The plain sentence of a card (no markup): tests and other readers. */
export function lensCardText(doc, card, lang = 'th') {
  const rule = doc.rules.find(r => r.id === card[0]);
  if (!rule) return '';
  return fill(doc, rule, pick(rule, lang), card, lang).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\u00A0/g, ' ');
}

// LI Profile cues: an opportunity is a diamond, a threat a triangle; the full label always stands beside the shape
const SHAPES = {
  diamond: '<path d="M8 1.5 14.5 8 8 14.5 1.5 8Z"/>',
  triangle: '<path d="M8 2.2 14.6 13.6H1.4Z"/>',
};
const cue = lens => `<svg class="lens-cue" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${SHAPES[lens.shape] || SHAPES.diamond}</svg>`;

function cardHTML(doc, place, {rule, card, index}, lang) {
  const en = lang === 'en';
  const key = `${place}|${rule.id}|${index}`;
  const state = doc.states[rule.state];
  const row = (th, e, html) => (html ? `<div class="lens-why-row"><dt>${esc(en ? e : th)}</dt><dd>${html}</dd></div>` : '');
  return `<li class="lens-item"><details class="lens-card" data-lens-key="${esc(key)}" data-rule="${esc(rule.id)}"${OPEN.has(key) ? ' open' : ''}>
    <summary><span class="lens-fact">${fill(doc, rule, pick(rule, lang), card, lang)}</span> <span class="lens-state">${esc(pick(state, lang))}</span></summary>
    <dl class="lens-why">${row('ข้อมูล', 'Data', fill(doc, rule, pick(rule.basis, lang), card, lang))}${row('เกณฑ์ที่จัดเข้ามุมมองนี้', 'Why it is filed here', fill(doc, rule, pick(rule.when, lang), card, lang))}${row('ควรตรวจต่อ', 'Check next', fill(doc, rule, pick(rule.next, lang), card, lang))}</dl>
  </details></li>`;
}

/**
 * The block for one place ('' when the file is invalid or the place has no entry). `title` and `hint` are the heading
 * in the page's language, `id` the element id the page uses to redraw the block alone, `max` the cards a lens shows
 * before the rest folds.
 */
export function lensCardsHTML(doc, place, {lang = 'th', title = '', hint = '', id = 'lens-block', max = 3} = {}) {
  if (!validLensCards(doc)) return '';
  const groups = lensCardsOf(doc, place);
  if (!groups) return '';
  watchFolds();
  const en = lang === 'en';
  const lists = groups.map(({lens, cards}) => {
    const n = cards.length;
    const head = `<h4 class="lens-head">${cue(lens)}<span class="lens-name">${esc(pick(lens, lang))}</span> <span class="hint">${esc(n ? (en ? `${n} ${n === 1 ? 'card' : 'cards'}` : `${n} ข้อ`) : (en ? 'none met the rule' : 'ยังไม่พบข้อที่เข้าเกณฑ์'))}</span></h4>`;
    if (!n) return `<div class="lens-list" data-lens="${esc(lens.id)}">${head}</div>`;
    const first = cards.slice(0, max), rest = cards.slice(max);
    const moreKey = `${place}|more|${lens.id}`;
    const more = rest.length
      ? `<details class="lens-more" data-lens-key="${esc(moreKey)}"${OPEN.has(moreKey) ? ' open' : ''}><summary>${esc(en ? `${rest.length} more` : `อีก ${rest.length} ข้อ`)}</summary><ul class="lens-cards">${rest.map(c => cardHTML(doc, place, c, lang)).join('')}</ul></details>`
      : '';
    return `<div class="lens-list" data-lens="${esc(lens.id)}">${head}<ul class="lens-cards">${first.map(c => cardHTML(doc, place, c, lang)).join('')}</ul>${more}</div>`;
  }).join('');
  const methodKey = `${place}|method`;
  const lensNotes = doc.lenses.map(l => `<li><b>${esc(pick(l, lang))}</b> — ${esc(pick(l.hint, lang))}</li>`).join('');
  return `<section class="panel-section lens-block" id="${esc(id)}"><div class="section-heading"><h3>${esc(title || (en ? 'Opportunities, obstacles and risks' : 'โอกาส อุปสรรค ความเสี่ยง'))}</h3>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>
    ${lists}
    <details class="lens-method" data-lens-key="${esc(methodKey)}"${OPEN.has(methodKey) ? ' open' : ''}><summary>${esc(en ? 'How to read these cards' : 'วิธีอ่านข้อเหล่านี้')}</summary><p>${esc(pick(doc.reader, lang))}</p><p>${esc(pick(doc.rule, lang))}</p><ul>${lensNotes}</ul></details>
    <p class="lens-foot">${esc(pick(doc.line, lang))}</p></section>`;
}
