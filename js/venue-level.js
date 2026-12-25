/**
 * Shopping Center · venues by แขวง/ตำบล (js/sublevel.js says who stands where). Pure: no DOM, no map.
 *
 * A subdistrict is read as its district is, one level down: the countable venues under the filters, their number on the
 * map and in the list, venues per km² in the colour (js/map-layers.js#buildDistrictModel: the page's own 41-sample scale,
 * here over the subdistricts of the open district). The denominator is the area inside the outline CityMETER ·
 * Administrative Area publishes. The panel is the district's (js/panel.js#renderDistrict); `sub` says what differs.
 */
import {buildDistrictModel} from './map-layers.js';
import {buildDistrictProfile} from './profile-model.js';
import {subareaListHtml, levelWord, boundaryText} from './shell/subareas.js';
import {hatchKey} from './sublevel.js';

const say = (lang, th, en) => (lang === 'en' ? en : th);

/** Venues per subdistrict in the page's own colours: the model js/sublevel.js, the map and its key read. */
export function buildVenueModel(rows, index) {
  const n = new Map(index.areas.map(a => [a.id, 0]));
  for (const r of rows) if (n.has(r.area)) n.set(r.area, n.get(r.area) + 1);
  const model = buildDistrictModel(index.areas.map(a => ({id: a.id, name: a.name, areaKm2: a.km2, count: n.get(a.id), density: a.km2 > 0 ? n.get(a.id) / a.km2 : 0})));
  return {...model, areas: model.areas.map(a => ({...a, value: a.count}))};
}

/** The rank of a subdistrict by venues per km² among those of its district that hold one: {rank, of}. */
export function densityRank(level, code) {
  const held = level.areas.map(a => level.get(a.id)).filter(a => a.value > 0), own = level.get(code);
  return {rank: own?.value > 0 ? held.filter(a => a.density > own.density).length + 1 : 0, of: held.length};
}

/**
 * An open subdistrict in the shape the district's panel and card read, with what differs one level down (`sub`).
 *   view: js/sublevel.js#view (the words, the district above, the note of a subdistrict that shows no venue while the
 *   district holds some nobody can place) · names: {district: {th, en}, province: {th, en}} · planned, closed: its venues of those states
 */
export function buildSubProfile(level, code, {view, names, planned = [], closed = [], lang = 'th'}) {
  const a = level.index.byId.get(code);
  const p = buildDistrictProfile({area: {...level.get(code), code, th: a.name, en: a.nameEn, province: level.province, areaKm2: a.km2}, rows: level.rowsOf(code), ...densityRank(level, code), planned, closed});
  return {...p, label: `${view.word}${a.name}`, sub: {word: view.word, district: view.district, over: view.over, note: view.note,
    boundary: boundaryText({level: 'S', name: a.name, nameEn: a.nameEn, province: level.province}, {provinceName: say(lang, `${names.district.th} ${names.province.th}`, `${names.district.en}, ${names.province.en}`), lang})}};
}

/** The subdistricts in the panel of their district, in the words of every CityMETER demo; '' while the district shows no venue. */
export function subareasHtml(level, units, {lang = 'th', names} = {}) {
  if (!level?.count) return '';
  const {noPoint, outside, conflict} = level.lost;
  return `<div class="panel-section">${subareaListHtml({areas: units, countOf: code => level.get(code).value, total: level.total, unplaced: {noPoint, outside, conflict}, colorOf: code => level.get(code).fill || '',
    unit: say(lang, 'สถานที่', 'venues'), lang, action: 'select-sub', id: 'subdistricts', title: say(lang, `${levelWord('S', level.province)}ใน${names.district.th}`, `Subdistricts of ${names.district.en}`)})}</div>`;
}

/** The map's key while the subdistricts carry its colours: the word, the hatch where nothing is known, and what is divided by what. */
export function venueKey(level, {lang = 'th', names}) {
  const word = levelWord('S', level.province);
  return {name: say(lang, `${word} · แห่ง/ตร.กม.`, 'Subdistrict · venues/km²'), hatch: hatchKey(level, lang),
    title: say(lang, `สถานที่ต่อตารางกิโลเมตรของ${word}ใน${names.district.th} (ตัวหาร = พื้นที่${word}ตามขอบเขตของ CityMETER · Administrative Area) · สีไล่ 41 ระดับของ LDS ตามลำดับค่า · สีเดียวกันทั้งสองธีม`,
      `Venues per km² of each subdistrict of ${names.district.en} (denominator = its area within the outline of CityMETER · Administrative Area) · 41 LDS colour steps by rank · the same colours in both themes`)};
}
