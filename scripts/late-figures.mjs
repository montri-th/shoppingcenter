/**
 * The evidence cards are written once a round and read for weeks. So no card ranks a province by a source that will be
 * two rounds late before the next monthly round is out: such a figure keeps its value on the page and loses its rank,
 * as js/shell/fresh-line.js does on the day itself. The words of one card can name several figures, and a page cannot
 * take one of them out again, so it is left out here.
 *
 *   withoutLate(figures, freshness, builtOn) → {figures, leftOut}
 *     figures    data/context/province-figures.json of CityMETER · Administrative Area
 *     freshness  data/freshness.json of the same demo: which figure (`pf:<id>`) comes from which source, and its round
 */
import {stateOf} from '../js/shell/freshness.js';

export const AHEAD_DAYS = 35;      // a month and a few days: the next round

export function withoutLate(figures, freshness, builtOn, ahead = AHEAD_DAYS) {
  const day = new Date(Date.parse(`${builtOn}T00:00:00Z`) + ahead * 864e5);
  const late = freshness.sources.filter(s => stateOf(s, day).state === 'late2').map(s => ({source: s.id, newest: s.newest, figures: (s.uses || []).filter(u => u.startsWith('pf:')).map(u => u.slice(3))})).filter(s => s.figures.length);
  const ids = new Set(late.flatMap(s => s.figures));
  const row = r => Object.fromEntries(Object.entries(r).map(([id, v]) => [id, ids.has(id) && Array.isArray(v) ? v.slice(0, 1) : v]));
  return {figures: {...figures, provinces: Object.fromEntries(Object.entries(figures.provinces).map(([code, r]) => [code, row(r)]))}, leftOut: late};
}
