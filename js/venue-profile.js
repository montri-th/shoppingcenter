/**
 * “รอบศูนย์นี้” 0.14.0 (0.15.0: parks and places of worship, every count under the river rule without ferries, as the
 * crossing bundle v3 measures it) — who stands out around a center, the price level nearby, the centers whose surroundings are most
 * alike, and the 15 datasets the section did not count before (data/profile, written only by scripts/build-profile.py;
 * DATA_METHOD.md §35). Pure: HTML strings and plain objects, no DOM, no map.
 *
 * Owner 2026-11-29 09:40, VERBATIM: “จาก https://citymeter.pages.dev/commercialdistrict/ และ https://github.com/montri-th/
 * commercialdistrict ที่มีการปรับปรุงเรื่องการนำเสนอ locale insight ด้วย visualization รวมทั้งการสั่ง ChatGPT ไปปรับปรุงข้อมูลใน
 * datasets ทั้ง 41 ชุด ทั้งชุดข้อมูลที่สร้าง web demo แล้ว และที่มีแต่ google sheet research master ก็นำมาใช้เป็นฐานใน logic ของ
 * dataviz ทั้งหมด / ช่วยนำแนวทางมาปรับใช้กับ https://citymeter.pages.dev/shoppingcenter/ จน publish ใหม่ / ให้สามารถสร้าง value แก่
 * user ได้ตาม product statement เอาชนะคู่แข่งหรือทางเลือกปัจจุบันของ user ในการแก้ปัญหาเดียวกันนี้ได้ดีกว่ามากๆอย่างขาดลอย”
 *
 * The method is Commercial District 0.9.1's (montri-th/commercialdistrict js/personas.js, DATA_METHOD.md §20 and §22 there)
 * read around the center's point at the radius the reader picks (1 · 3 · 5 km), under the crossing rule every other figure
 * of the section reads. Rules: a profile is an Inference (its rule holds on what is counted within the radius) and its week
 * a Hypothesis (no hour is measured); never people counts, customers, footfall or sales. The price level is an Inference
 * from recorded prices and shares, each reading ranked among the reference centers that have it; never a price, an income
 * or a spend. The three groups are never added. A pictogram always stands beside its words (owner 2026-11-29 00:41 on
 * Commercial District: “ส่วนลายมือย่านที่เป็น icon เยอะๆ คือผมดูไม่รู้เรื่องเลย … อย่าหวังว่า first-time user จะไม่งง”).
 */
import {shardOf} from './details.js';
import {provinceByCode, BANGKOK} from './model.js';
import {usSpelling} from './venue-locale-i18n.js';
import {aboutPeople, levelMeter, km, localeOptions} from './venue-locale.js';
import {TENANT_ROLE_LABELS} from './tenants.js';
import {ROLE_EN} from './lang-en.js';

export const PROFILE_PATH = 'data/profile';
export const PROFILE_SCHEMA = 'shoppingcenter-profile/1';
const RADII = [1000, 3000, 5000];
const RI = {1000: 0, 3000: 1, 5000: 2};

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const num = n => NUMBER.format(n);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const icon = role => `<i class="pictogram pic-${esc(role)}" aria-hidden="true"></i>`;
const enAttr = en => (en ? ` data-en="${esc(usSpelling(en))}"` : '');
/** Thai text with its English beside it (the shell's [data-en] context reads it on an English page). */
const say = (th, en) => (en ? `<span${enAttr(en)}>${esc(th)}</span>` : esc(th));
const THAI = /[ก-๛]/;
/** A name a source gives only in Thai is a name, not a sentence: it stays Thai on the English page. */
const sourceName = (th, en = '') => (en && en !== th && !THAI.test(en) ? say(th, en) : THAI.test(th) ? `<span lang="th" translate="no">${esc(th)}</span>` : esc(th));
const kmEn = r => `${num(r / 1000)} km`;
const hh = h => String(h).padStart(2, '0');
const openAttr = key => (localeOptions().open[key] ? ' open' : '');

/* ---------- loading (one meta, one shard of 64 by FNV-1a, as data/locale/facts) ---------- */

const cache = new Map(), resolved = new Map();
function fetchJSON(path, fetchImpl) {
  if (!cache.has(path)) {
    cache.set(path, fetchImpl(path, {cache: 'no-cache'}).then(r => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    }).then(json => { resolved.set(path, json); return json; }).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}
export const profileShardPath = (id, shards = 64) => `${PROFILE_PATH}/${String(shardOf(id, shards)).padStart(2, '0')}.json`;
export const loadProfileMeta = ({fetchImpl = (...a) => fetch(...a)} = {}) => fetchJSON(`${PROFILE_PATH}/meta.json`, fetchImpl).then(m => {
  if (m?.schema !== PROFILE_SCHEMA) throw new Error(`${PROFILE_PATH}/meta.json: schema ${m?.schema}`);
  return m;
});
export const cachedProfileMeta = () => (resolved.get(`${PROFILE_PATH}/meta.json`)?.schema === PROFILE_SCHEMA ? resolved.get(`${PROFILE_PATH}/meta.json`) : null);
/** The profile record of one located center (null when the release has none). */
export async function loadProfile(id, {shards = 64, fetchImpl = (...a) => fetch(...a)} = {}) {
  const shard = await fetchJSON(profileShardPath(id, shards), fetchImpl);
  return shard?.venues?.[id] || null;
}
export const cachedProfile = (id, shards = 64) => resolved.get(profileShardPath(id, shards))?.venues?.[id] || null;

/* ---------- the datasets the profile counts, read as every other ring ---------- */

/** A dataset with points for under 10 % of its records is listed with its province's records, never ranked in a ring. */
export const FEW_POINTS = 0.1;
const coverageOf = d => (d?.eligible ? (d.located ?? 0) / d.eligible : 1);

const metaMemo = new WeakMap();
/**
 * The locale meta with the profile's datasets in their ring groups (`group` of data/profile/meta.json), so the highlights,
 * the chart and the table read them as every other dataset; those with few points go to `fewPoints` instead. The registers
 * the profile now counts leave the lists of the uncounted (`unplaced`: no point in the base release; `notCounted`: catalogue
 * only in the base release, counted since the registers' exports of 29 Nov 2026 with their own count rule; parks and places
 * of worship since 0.15.0, from OpenStreetMap).
 */
export function profileMeta(meta, pm) {
  if (!meta?.ring || pm?.schema !== PROFILE_SCHEMA) return meta;
  let byP = metaMemo.get(meta);
  if (!byP) metaMemo.set(meta, byP = new WeakMap());
  if (byP.has(pm)) return byP.get(pm);
  const ring = {...meta.ring};
  const ringGroups = (meta.ringGroups || []).map(g => ({...g, datasets: [...g.datasets]}));
  const counted = new Set(), fewPoints = [];
  for (const id of pm.order || []) {
    const d = pm.datasets?.[id];
    if (!d) continue;
    ring[id] = {th: d.th, en: d.en, short: d.short, unit: d.unit, source: d.source, sourceRef: d.sourceRef, sourceKind: d.sourceKind, date: d.date,
      eligible: d.eligible, located: d.located, placed: d.located > 0, unlocatedByProvince: d.unlocatedByProvince || {}, subgroups: d.subgroups || [],
      measure: d.measure || null, rule: d.rule || null, profile: true};
    if (d.sourceKind === 'research_master' && d.sourceRef) counted.add(d.sourceRef);
    // (0.15.0) parks and places of worship are read from OpenStreetMap in place of their registers (no checked point yet):
    // the register leaves «ยังนับไม่ได้» since the dataset is counted
    if (d.sourceKind === 'osm' && d.registry) counted.add(d.registry);
    if (coverageOf(d) < FEW_POINTS) { fewPoints.push(id); continue; }
    const g = ringGroups.find(x => x.id === d.group);
    if (g) g.datasets.push(id);
  }
  const registryOf = id => String(meta.ring[id]?.sourceRef || `research.TH.${id}`).split(':')[0];
  const unplaced = (meta.unplaced || []).filter(id => !counted.has(registryOf(id)) && !pm.datasets?.[id]);
  const notCounted = (meta.notCounted || []).filter(x => !counted.has(x.id));
  const out = {...meta, ring, ringGroups, unplaced, notCounted, fewPoints, profile: pm};
  byP.set(pm, out);
  return out;
}

const factsMemo = new WeakMap();
/** A center's facts with the profile's rings added: counts, kinds, plots (housing estates), the nearest and the ranks. */
export function profileFacts(facts, rec, pm) {
  if (!facts?.ring || !rec?.r || pm?.schema !== PROFILE_SCHEMA) return facts;
  let byR = factsMemo.get(facts);
  if (!byR) factsMemo.set(facts, byR = new WeakMap());
  if (byR.has(rec)) return byR.get(rec);
  const ring = {...facts.ring};
  for (const id of pm.order || []) {
    const xs = RADII.map(r => rec.r[String(r)]?.x?.[id]);
    if (xs.some(x => !Array.isArray(x))) continue;
    ring[id] = {n: xs.map(x => x[0]), sub: xs.map(x => x[1]), p: rec.p?.[id] || null, ...(rec.near?.[id] != null ? {near: rec.near[id]} : {}),
      ...(xs[0].length > 2 ? {m: xs.map(x => x[2])} : {})};
  }
  const out = {...facts, ring};
  byR.set(rec, out);
  return out;
}

/* ---------- the price level (Inference) ---------- */

/** Price words of this page (owner D-3, 2026-11-25: “ราคาแถวนี้ สูง · กลาง · ต่ำ”), in five steps for the level of all readings. */
export const PRICE_WORDS = Object.freeze([['ต่ำ', 'Low'], ['ค่อนข้างต่ำ', 'Fairly low'], ['กลาง', 'Medium'], ['ค่อนข้างสูง', 'Fairly high'], ['สูง', 'High']]);
export const priceStep = lv => (lv == null ? -1 : Math.min(4, Math.max(0, Math.floor(lv / 20))));

/** One reading in words: [[label th, en], [value th, en], [records th, en]] — each in its own unit. */
export function readingWords(id, [v, n]) {
  const r = Math.round(v);
  switch (id) {
    case 'hotel': return [['ที่พัก', 'Lodging'], [`ราคาที่บันทึกกลาง ${num(r)} บาท/คืน`, `median recorded price ${num(r)} baht a night`], [`${num(n)} แห่งที่มีราคา`, `${num(n)} with a price`]];
    case 'condo': return [['ห้องชุด', 'Condominiums'], [`ราคาประเมินกลาง ${num(r)} บาท/ตร.ม.`, `median appraisal ${num(r)} baht/m²`], [`${num(n)} รายการ`, `${num(n)} records`]];
    case 'rest': return [['ร้านอาหาร', 'Restaurants'], [`ราคา 300 บาทขึ้นไป ${num(r)}%`, `${num(r)}% priced 300 baht or more`], [`จาก ${num(n)} ร้านที่มีระดับราคา`, `of ${num(n)} with a price band`]];
    case 'office': return [['สำนักงาน', 'Offices'], [`ค่าเช่ากลาง ${num(r)} บาท/ตร.ม./เดือน`, `median asking rent ${num(r)} baht/m² a month`], [`${num(n)} รายการที่มีค่าเช่า`, `${num(n)} with a rent`]];
    case 'school': return [['โรงเรียน', 'Schools'], [`เอกชนและนานาชาติ ${num(r)}%`, `${num(r)}% private or international`], [`จาก ${num(n)} แห่ง`, `of ${num(n)}`]];
    case 'grocery': return [['ซูเปอร์มาร์เก็ต', 'Supermarkets'], [`แบรนด์ระดับบน ${num(r)}%`, `${num(r)}% upmarket banners`], [`จาก ${num(n)} ร้านขนาดใหญ่`, `of ${num(n)} large stores`]];
    case 'lux': return [['แบรนด์หรู', 'Luxury brands'], [`${num(r)} จุดขาย`, `${num(r)} points of sale`], ['', '']];
    default: return [[id, id], [num(r), num(r)], ['', '']];
  }
}

/** The level at a radius: {lv, step, words, readings} or null when the record has none. */
export function priceAt(rec, radius) {
  const pr = rec?.r?.[String(radius)]?.pr;
  if (!pr) return null;
  const s = priceStep(pr.lv);
  return {lv: pr.lv, step: s, words: s >= 0 ? PRICE_WORDS[s] : null, readings: pr.c || {}};
}

/* ---------- who stands out (Inference; the weeks a Hypothesis) ---------- */

/** A day of 24 hours from runs [[from, to, value], …] over a floor. */
const day = (floor, runs) => { const d = Array(24).fill(floor); for (const [f, t, v] of runs) for (let h = f; h < t; h++) d[h % 24] = Math.max(d[h % 24], v); return d; };
/** [th, en] of a dataset count with its star (points for under 90 % of its records): “สำนักงาน 144 รายการ*”. */
const stars = (meta, id) => (coverageOf(meta?.ring?.[id]) < 0.9 ? '*' : '');

/**
 * The profiles (Commercial District 0.9.1's words and weeks, js/personas.js there): group, pictogram, words, the sentence of
 * their evidence (from the facts data/profile gives at the radius, each count in its unit) and the likely week
 * (weekday, weekend) — a Hypothesis written for each profile, levels relative to its own busiest hour.
 */
export const PERSONAS = Object.freeze({
  condo_upper: {g: 'res', icon: 'building', th: 'คนทำงานในเมืองที่อยู่คอนโดราคาสูง', en: 'City workers in high-priced condominiums',
    why: ([n, p]) => [`ห้องชุด ${num(n)} รายการ ราคาประเมินกลาง ${num(p)} บาท/ตร.ม.`, `${num(n)} condominium records, median appraisal ${num(p)} baht/m²`],
    week: [day(0.1, [[6, 8, 0.45], [18, 23, 1]]), day(0.2, [[9, 13, 0.6], [13, 18, 0.7], [18, 23, 0.9]])],
    do: ['เช้าออกไปทำงาน ค่ำกลับมากิน ซื้อของ ออกกำลังกาย', 'Out to work in the morning; back for dinner, shopping and exercise in the evening']},
  condo: {g: 'res', icon: 'building', th: 'คนทำงานที่อยู่คอนโด', en: 'Workers living in condominiums',
    why: ([n, p]) => [`ห้องชุด ${num(n)} รายการ ราคาประเมินกลาง ${num(p)} บาท/ตร.ม.`, `${num(n)} condominium records, median appraisal ${num(p)} baht/m²`],
    week: [day(0.1, [[6, 8, 0.5], [17, 22, 1]]), day(0.2, [[8, 12, 0.6], [12, 18, 0.7], [18, 22, 0.9]])],
    do: ['ซื้อของใช้ใกล้ที่พัก กินข้าวเย็น ซักผ้า ออกกำลังกาย', 'Everyday shopping near home, dinner, laundry and exercise']},
  estate: {g: 'res', icon: 'residents', th: 'ครอบครัวในหมู่บ้านจัดสรร', en: 'Families in housing estates',
    why: ([n, plots]) => [`ใบอนุญาตจัดสรรที่ดิน ${num(n)} ใบ รวม ${num(plots)} แปลง`, `${num(n)} land-allocation permits, ${num(plots)} plots`],
    week: [day(0.1, [[6, 8, 0.5], [16, 20, 0.9]]), day(0.15, [[9, 19, 1]])],
    do: ['จ่ายของเข้าบ้านครั้งใหญ่ พาลูกไปโรงเรียน เที่ยวห้างวันหยุด', 'Big household shops, school runs, malls at weekends']},
  family: {g: 'res', icon: 'students', th: 'ครอบครัวที่มีลูกวัยเรียน', en: 'Families with school-age children',
    why: ([n, stu], s) => [`โรงเรียน ${num(n)} แห่ง${s('school')} นักเรียน ${num(stu)} คน`, `${num(n)} schools${s('school')}, ${num(stu)} pupils`],
    week: [day(0.1, [[6, 8, 0.9], [15, 17, 1], [17, 20, 0.6]]), day(0.15, [[9, 18, 0.8]])],
    do: ['รับส่งลูก ซื้อของกิน พาลูกไปสวนและที่เล่น', 'School runs, food shopping, parks and play places with the children']},
  family_private: {g: 'res', icon: 'students', th: 'ครอบครัวที่ส่งลูกเรียนเอกชนหรือนานาชาติ', en: 'Families with children at private or international schools',
    why: ([n, stu, priv, intl], s) => [`โรงเรียน ${num(n)} แห่ง${s('school')} เป็นเอกชนและนานาชาติ ${num(priv)} แห่ง${intl ? ` (นานาชาติ ${num(intl)})` : ''} นักเรียน ${num(stu)} คน`,
      `${num(n)} schools${s('school')}, ${num(priv)} private or international${intl ? ` (${num(intl)} international)` : ''}, ${num(stu)} pupils`],
    week: [day(0.1, [[6, 8, 1], [15, 17, 1], [17, 20, 0.6]]), day(0.15, [[9, 18, 0.8]])],
    do: ['รับส่งลูกเช้า–เย็น เรียนพิเศษ ซื้อของในซูเปอร์มาร์เก็ตและห้าง', 'School runs, tutoring, supermarket and mall shopping']},
  student_rent: {g: 'res', icon: 'university', th: 'นักศึกษาที่เช่าหอใกล้มหาวิทยาลัย', en: 'Students renting near a university',
    why: ([n, apt]) => [`มหาวิทยาลัย ${num(n)} แห่ง อพาร์ตเมนต์และเซอร์วิสอพาร์ตเมนต์ ${num(apt)} แห่ง`, `${num(n)} university sites, ${num(apt)} apartments`],
    week: [day(0.15, [[7, 9, 0.5], [11, 13, 0.6], [17, 24, 1], [0, 1, 0.7]]), day(0.25, [[11, 24, 0.9], [0, 1, 0.7]])],
    do: ['กินร้านราคาย่อมเยา คาเฟ่ ร้านสะดวกซื้อดึก ร้านมือถือและเครื่องเขียน', 'Cheap meals, cafés, late convenience stores, phone and stationery shops']},
  local_community: {g: 'res', icon: 'residents', th: 'คนในชุมชนเดิม จ่ายตลาดใกล้บ้าน', en: 'Long-settled community shopping at local markets',
    why: ([m, t, v]) => [`ตลาด ${num(m)} แห่ง ศาสนสถาน ${num(t)} แห่ง${v ? ` ร้านถูกดีมีมาตรฐาน ${num(v)} ร้าน` : ''} ห้องชุดไม่ถึง 20 รายการ`, `${num(m)} markets, ${num(t)} places of worship${v ? `, ${num(v)} Tookdee community stores` : ''}, under 20 condominium records`],
    week: [day(0.15, [[5, 8, 1], [16, 19, 0.8]]), day(0.2, [[5, 9, 1], [9, 12, 0.6], [16, 19, 0.7]])],
    do: ['จ่ายตลาดเช้าตรู่และเย็น ทำบุญ ซื้อทอง ใช้ธนาคารใกล้บ้าน', 'Early and evening market runs, merit-making at temples, gold shops, local banks']},
  biz: {g: 'gst', icon: 'visitors', th: 'นักเดินทางธุรกิจและผู้มาประชุม', en: 'Business travelers and conference visitors',
    why: ([h, med, o, m], s) => [`ที่พัก ${num(h)} แห่ง${med != null ? ` ราคาที่บันทึกกลาง ${num(med)} บาท/คืน` : ''}${o ? ` สำนักงาน ${num(o)} รายการ${s('office')}` : ''}${m ? ` ที่พักมีห้องประชุม ${num(m)} แห่ง` : ''}`,
      `${num(h)} places to stay${med != null ? `, median recorded price ${num(med)} baht a night` : ''}${o ? `, ${num(o)} offices${s('office')}` : ''}${m ? `, ${num(m)} with meeting rooms` : ''}`],
    week: [day(0.2, [[7, 9, 0.6], [12, 14, 0.7], [18, 22, 1]]), day(0.15, [[10, 20, 0.4]])],
    do: ['ประชุมและงานแสดงสินค้ากลางวัน กินเลี้ยงค่ำ นวด เดินห้าง', 'Meetings and fairs by day, dinners, massages and malls in the evening']},
  upscale: {g: 'gst', icon: 'visitors', th: 'นักท่องเที่ยวกำลังซื้อสูง', en: 'High-spending visitors',
    why: ([p, r, lux]) => [`ที่พักราคา 2,500 บาทขึ้นไป ${num(p)} แห่ง ${num(r)} ห้อง${lux ? ` แบรนด์หรู ${num(lux)} จุดขาย` : ''}`, `${num(p)} places at 2,500 baht or more, ${num(r)} rooms${lux ? `, ${num(lux)} luxury points of sale` : ''}`],
    week: [day(0.15, [[10, 18, 0.7], [18, 23, 1]]), day(0.2, [[10, 18, 0.85], [18, 23, 1]])],
    do: ['ช้อปแบรนด์ดัง กินร้านอาหารนานาชาติ สปาและคลินิกความงาม', 'Designer shopping, international dining, spas and beauty clinics']},
  budget: {g: 'gst', icon: 'visitors', th: 'นักท่องเที่ยวงบประหยัด', en: 'Budget travelers',
    why: ([p, r]) => [`เกสต์เฮาส์ โฮมสเตย์ และที่พักราคาต่ำกว่า 800 บาท ${num(p)} แห่ง ${num(r)} ห้อง`, `${num(p)} guesthouses, homestays and rooms under 800 baht, ${num(r)} rooms`],
    week: [day(0.2, [[10, 17, 0.6], [18, 24, 1], [0, 2, 0.8]]), day(0.25, [[10, 17, 0.7], [18, 24, 1], [0, 2, 0.9]])],
    do: ['กินร้านไทยราคาย่อมเยา นวด เที่ยวกลางคืน เดินทางด้วยระบบราง', 'Cheap Thai food, massages, nightlife, getting around by rail']},
  resort: {g: 'gst', icon: 'visitors', th: 'นักท่องเที่ยวพักผ่อนแบบรีสอร์ท', en: 'Resort holidaymakers',
    why: ([n, r]) => [`รีสอร์ท ${num(n)} แห่ง ${num(r)} ห้อง`, `${num(n)} resorts, ${num(r)} rooms`],
    week: [day(0.2, [[8, 12, 0.6], [16, 21, 1]]), day(0.25, [[8, 12, 0.8], [16, 21, 1]])],
    do: ['เที่ยวธรรมชาติกลางวัน สปาและนวด อาหารเย็นริมทะเลหรือริมน้ำ', 'Nature by day, spas and massages, sunset dinners']},
  culture: {g: 'gst', icon: 'visitors', th: 'นักท่องเที่ยวสายวัดและวัฒนธรรม', en: 'Temple and culture visitors',
    why: ([a, t, x], s) => [`แหล่งท่องเที่ยว ${num(a)} แห่ง ศาสนสถาน ${num(t)} แห่ง${x ? ` พิพิธภัณฑ์และหอศิลป์ ${num(x)} แห่ง${s('arts')}` : ''}`, `${num(a)} attractions, ${num(t)} places of worship${x ? `, ${num(x)} museums and galleries${s('arts')}` : ''}`],
    week: [day(0.1, [[8, 12, 1], [12, 17, 0.8]]), day(0.15, [[8, 12, 1], [12, 17, 0.9]])],
    do: ['ไหว้พระ ชมพิพิธภัณฑ์ช่วงเช้าถึงบ่าย กินอาหารไทย ซื้อของฝาก', 'Temples and museums from morning to afternoon, Thai food, souvenirs']},
  shopper: {g: 'gst', icon: 'venue', th: 'คนมาช้อปและเดินตลาด (ไปกลับ)', en: 'Day visitors who come to shop and stroll',
    why: ([m, k, c]) => [`ศูนย์การค้าอื่น ${num(m)} แห่ง ตลาด ${num(k)} แห่ง${c ? ` คอมมูนิตี้มอลล์อื่น ${num(c)} แห่ง` : ''}`, `${num(m)} other malls, ${num(k)} markets${c ? `, ${num(c)} other community malls` : ''}`],
    week: [day(0.1, [[11, 17, 0.6], [17, 21, 0.85]]), day(0.15, [[11, 21, 1]])],
    do: ['ช้อปเสื้อผ้าและความงาม ดูหนัง กินคาเฟ่ เดินตลาดเย็น', 'Fashion and beauty shopping, cinema, cafés, evening markets']},
  patient: {g: 'gst', icon: 'hospital', th: 'ผู้ป่วยและญาติ', en: 'Patients and their families',
    why: ([h, beds], s) => [`สถานพยาบาล ${num(h)} แห่ง${s('hospital')} ${num(beds)} เตียง`, `${num(h)} health facilities${s('hospital')}, ${num(beds)} beds`],
    week: [day(0.1, [[7, 12, 1], [12, 16, 0.7], [16, 20, 0.5]]), day(0.1, [[8, 12, 0.6], [12, 18, 0.5]])],
    do: ['มาโรงพยาบาลช่วงเช้า ซื้อยา กินข้าวใกล้โรงพยาบาล ญาติพักค้าง', 'Morning appointments, pharmacies, meals nearby, relatives staying over']},
  office: {g: 'com', icon: 'office', th: 'พนักงานออฟฟิศ', en: 'Office workers',
    why: ([o, rent, lo, hi], s) => [`สำนักงาน ${num(o)} รายการ${s('office')}${rent ? ` ค่าเช่ากลาง ${num(rent)} บาท/ตร.ม./เดือน` : ''}${lo ? ` คนทำงานในสำนักงานราว ${num(lo)}–${num(hi)} คน (แบบจำลอง)` : ''}`,
      `${num(o)} offices${s('office')}${rent ? `, median rent ${num(rent)} baht/m² a month` : ''}${lo ? `, about ${num(lo)}–${num(hi)} office workers (modelled)` : ''}`],
    week: [day(0.05, [[7, 9, 0.6], [11, 14, 1], [17, 20, 0.75]]), day(0.05, [[10, 16, 0.15]])],
    do: ['กินกลางวัน คาเฟ่ ร้านสะดวกซื้อ ธนาคาร ฟิตเนสหลังเลิกงาน', 'Lunch, cafés, convenience stores, banks, the gym after work']},
  office_prime: {g: 'com', icon: 'office', th: 'พนักงานออฟฟิศในอาคารค่าเช่าสูง', en: 'Office workers in high-rent towers',
    why: ([o, rent, lo, hi], s) => [`สำนักงาน ${num(o)} รายการ${s('office')} ค่าเช่ากลาง ${num(rent)} บาท/ตร.ม./เดือน${lo ? ` คนทำงานในสำนักงานราว ${num(lo)}–${num(hi)} คน (แบบจำลอง)` : ''}`,
      `${num(o)} offices${s('office')}, median rent ${num(rent)} baht/m² a month${lo ? `, about ${num(lo)}–${num(hi)} office workers (modelled)` : ''}`],
    week: [day(0.05, [[7, 9, 0.6], [11, 14, 1], [17, 21, 0.8]]), day(0.05, [[10, 16, 0.15]])],
    do: ['กินกลางวันร้านญี่ปุ่นและนานาชาติ คาเฟ่ ฟิตเนส คลินิก', 'Japanese and international lunches, cafés, gyms, clinics']},
  gov: {g: 'com', icon: 'gov', th: 'ข้าราชการและเจ้าหน้าที่รัฐ', en: 'Civil servants and public staff',
    why: ([n, staff]) => [`หน่วยงานรัฐ ${num(n)} แห่ง${staff ? ` บุคลากรที่บันทึก ${num(staff)} คน` : ''}`, `${num(n)} government offices${staff ? `, ${num(staff)} recorded staff` : ''}`],
    week: [day(0.03, [[8, 9, 0.6], [12, 13, 1], [13, 16, 0.6], [16, 17, 0.7]]), day(0.03, [])],
    do: ['กินกลางวันร้านไทย ธนาคาร ติดต่อราชการ ร้านสะดวกซื้อ', 'Thai lunches, banks, errands, convenience stores']},
  factory: {g: 'com', icon: 'factory', th: 'พนักงานโรงงาน ทำงานเป็นกะ', en: 'Factory workers on shifts',
    why: ([f, w, e], s) => [`โรงงาน ${num(f)} ทะเบียน${s('factory')}${w ? ` คนงานตามทะเบียน ${num(w)} คน` : ''}${e ? ` นิคมอุตสาหกรรม ${num(e)} แห่ง${s('industrial_estates')}` : ''}`,
      `${num(f)} factory registrations${s('factory')}${w ? `, ${num(w)} registered workers` : ''}${e ? `, ${num(e)} industrial estates${s('industrial_estates')}` : ''}`],
    week: [day(0.1, [[6, 8, 0.9], [16, 18, 1], [20, 22, 0.6]]), day(0.1, [[10, 16, 0.5]])],
    do: ['เข้า–ออกกะ กินข้าวราคาย่อมเยา ร้านสะดวกซื้อ ธนาคารและร้านทองวันเงินออก', 'Shift changes, cheap meals, convenience stores, banks and gold shops on payday']},
  uni: {g: 'com', icon: 'university', th: 'นักศึกษามหาวิทยาลัย', en: 'University students',
    why: ([n]) => [`มหาวิทยาลัย ${num(n)} แห่ง`, `${num(n)} university sites`],
    week: [day(0.05, [[8, 12, 0.6], [12, 18, 1], [18, 21, 0.7]]), day(0.05, [[11, 18, 0.3]])],
    do: ['คาเฟ่ ร้านอาหาร ร้านไอทีและมือถือ ร้านหนังสือและเครื่องเขียน', 'Cafés, restaurants, phone and IT shops, books and stationery']},
  school: {g: 'com', icon: 'students', th: 'นักเรียนและผู้ปกครองที่รับส่ง', en: 'School pupils and parents on the school run',
    why: ([n, stu], s) => [`โรงเรียน ${num(n)} แห่ง${s('school')} นักเรียน ${num(stu)} คน`, `${num(n)} schools${s('school')}, ${num(stu)} pupils`],
    week: [day(0.03, [[6, 8, 0.9], [15, 17, 1]]), day(0.03, [[9, 16, 0.3]])],
    do: ['รับส่งลูกเช้า–เย็น ขนมและเครื่องเขียน เรียนพิเศษวันหยุด', 'Drop-off and pick-up, snacks and stationery, weekend tutoring']},
  medical: {g: 'com', icon: 'hospital', th: 'บุคลากรการแพทย์', en: 'Medical staff',
    why: ([h, beds], s) => [`สถานพยาบาล ${num(h)} แห่ง${s('hospital')} ${num(beds)} เตียง`, `${num(h)} health facilities${s('hospital')}, ${num(beds)} beds`],
    week: [day(0.2, [[7, 9, 0.9], [12, 13, 0.7], [15, 17, 1], [23, 24, 0.6]]), day(0.2, [[7, 9, 0.8], [15, 17, 0.8], [23, 24, 0.6]])],
    do: ['เข้าเวรเช้า บ่าย ดึก กินคาเฟ่และร้านใกล้โรงพยาบาล', 'Morning, afternoon and night shifts; cafés and meals near the hospital']},
  retail: {g: 'com', icon: 'store', th: 'พนักงานร้านค้า ห้าง และตลาด', en: 'Shop, mall and market staff',
    why: ([m, k, r]) => [`ศูนย์การค้าอื่น ${num(m)} แห่ง ตลาด ${num(k)} แห่ง ร้านอาหาร ${num(r)} ร้าน`, `${num(m)} other malls, ${num(k)} markets, ${num(r)} restaurants`],
    week: [day(0.1, [[9, 11, 0.7], [11, 22, 0.9]]), day(0.1, [[9, 11, 0.8], [11, 22, 1]])],
    do: ['เข้างานสายถึงค่ำ กินข้าวใกล้ที่ทำงาน ร้านสะดวกซื้อ', 'Late-morning to evening shifts, meals near work, convenience stores']},
});

/** How clear a profile is (its rank among the reference centers where its rule holds), never “เด่น” (the highlights' word). */
export const clearWords = score => (score >= 80 ? ['ชัดมาก', 'very clear'] : score >= 50 ? ['ชัด', 'clear'] : ['มีให้เห็น', 'present']);
/** The profiles shown for a group: the first always, the next two when at least ชัด (50). */
export const shownPersonas = list => (list || []).filter(x => PERSONAS[x[0]]).filter((x, k) => k === 0 || x[1] >= 50).slice(0, 3);
/** The profiles of a record at a radius, by group. */
export const personasAt = (rec, radius) => rec?.r?.[String(radius)]?.pe || null;

/** The week's cut points: a cell's share of the profile's own busiest hour → level 1–5 (the busy block's tones). */
export const WEEK_CUTS = Object.freeze([0.35, 0.55, 0.75, 0.9]);
export const WEEK_LEVELS = Object.freeze([null, ['เงียบ', 'Quiet'], ['ค่อนข้างเงียบ', 'Fairly quiet'], ['ปานกลาง', 'Moderate'], ['คึก', 'Busy'], ['ช่วงหลักของกลุ่มนี้', 'This group’s main hours']]);
export function weekLevels(week) {
  const top = Math.max(...week.flat().map(v => Math.max(0.02, v)));
  return week.map(d => d.map(v => 1 + WEEK_CUTS.filter(c => Math.max(0.02, v) / top >= c).length));
}
/** The busiest hours of a strip in words: “11:00–14:00, 17:00–20:00”. */
export function peakHours(levels) {
  const runs = [];
  for (let h = 0; h < 24; h++) {
    if (levels[h] < 5) continue;
    let e = h + 1;
    while (e < 24 && levels[e] === 5) e++;
    runs.push(`${hh(h)}:00–${hh(e)}:00`);
    h = e;
  }
  return runs.join(', ');
}
/** [th, en] of the main hours of a profile's week. */
export function peakWords(week) {
  const lv = weekLevels(week);
  const wd = peakHours(lv[0]), we = peakHours(lv[1]);
  return [[wd ? `จ.–ศ. ${wd} น.` : '', we ? `ส.–อา. ${we} น.` : ''].filter(Boolean).join(' · '),
    [wd ? `Mon–Fri ${wd}` : '', we ? `Sat–Sun ${we}` : ''].filter(Boolean).join(' · ')];
}
function strips(week) {
  const lv = weekLevels(week);
  const row = (d, k) => `<span class="ps-row"><span class="ps-day">${k ? say('ส.–อา.', 'Sat–Sun') : say('จ.–ศ.', 'Mon–Fri')}</span><span class="ps-cells">${d.map(c => `<i class="g${c}"></i>`).join('')}</span></span>`;
  const ticks = `<span class="ps-row ps-ticks"><span class="ps-day"></span><span class="ps-cells">${Array.from({length: 24}, (_, h) => `<b>${h % 6 === 0 ? hh(h) : ''}</b>`).join('')}</span></span>`;
  return `<div class="ps-week" aria-hidden="true">${row(lv[0], 0)}${row(lv[1], 1)}${ticks}</div>`;
}

/** Commercial District's dataset ids in data/profile `uses` → the ring ids of this section. */
const RING_OF = Object.freeze({restaurant: 'restaurants', shoppingcenter: 'shopping', luxurybrands: 'luxury', car: 'car_service', governmentoffice: 'government_office', industrialestate: 'industrial_estates'});
/** [th, en] of what a profile can use nearby: a dataset or one of its kinds with its count, one at a time, never added. */
export function useWords(meta, [ds, kind, n]) {
  const id = RING_OF[ds] || ds, m = meta?.ring?.[id];
  if (!m) return null;
  const sg = kind ? (m.subgroups || []).find(s => s[0] === kind) : null;
  if (kind && !sg) return null;
  const th = sg ? sg[1] : m.short?.[0] || m.th, en = sg ? sg[2] || '' : m.short?.[1] || m.en || '';
  const star = stars(meta, id);
  return [`${th}${star} ${num(n)} ${m.unit?.[0] || ''}`.trim(), en ? `${en}${star} ${num(n)} ${m.unit?.[1] || ''}`.trim() : ''];
}

/** A modelled count of people at least, to the nearest 10, 100 or 1,000 below by size; null under 10. */
export function atLeastPeople(x) {
  if (!(x >= 10)) return null;
  const step = x >= 10000 ? 1000 : x >= 1000 ? 100 : 10;
  return num(Math.floor(x / step) * step);
}
/** One profile as a card row: who, why (the evidence in numbers), when (two strips and the main hours), what nearby. */
function personaItem(entry, meta, radius) {
  const [pid, score, facts, uses] = entry;
  const P = PERSONAS[pid];
  const star = id => stars(meta, id);
  const [whyTh, whyEn] = P.why(facts, star);
  const [whenTh, whenEn] = peakWords(P.week);
  const cw = clearWords(score);
  const useList = (uses || []).map(u => useWords(meta, u)).filter(Boolean);
  return `<li class="ps-item" data-persona="${esc(pid)}">
    <p class="ps-name">${icon(P.icon)}<b>${say(P.th, P.en)}</b> <span class="ps-clear">${say(cw[0], cw[1])}</span></p>
    <p class="ps-why"><span class="ps-k">${say('ทำไม', 'Why')}</span> <span class="ps-v">${say(`${whyTh} ใน ${km(radius)}`, `${whyEn} within ${kmEn(radius)}`)}</span></p>
    <p class="ps-when"><span class="ps-k">${say('อยู่ช่วงไหน', 'When')}</span> <span class="ps-v">${say(whenTh, whenEn)}</span></p>
    ${strips(P.week)}
    <p class="ps-do"><span class="ps-k">${say('มาทำอะไร', 'What they do')}</span> <span class="ps-v">${say(P.do[0], P.do[1])}</span></p>
    ${useList.length ? `<p class="ps-uses"><span class="ps-k">${say('ใกล้ ๆ มี', 'Nearby')}</span> <span class="ps-v">${useList.map(([th, en]) => `<span class="ps-use">${say(th, en)}</span>`).join('<span class="ps-sep" aria-hidden="true"> · </span>')}</span></p>` : ''}
  </li>`;
}

/**
 * The four groups of «ใครน่าจะอยู่รอบศูนย์» (meta.priors.segments) and the profiles that belong to each: Commercial District's
 * three groups re-read in this block's own four (owner's tiles since 0.5.0; families and students have their own tile here).
 */
export const SEGMENT_OF = Object.freeze({
  condo_upper: 'residents', condo: 'residents', estate: 'residents', local_community: 'residents',
  family_private: 'students', family: 'students', student_rent: 'students', school: 'students', uni: 'students',
  office_prime: 'workers', office: 'workers', gov: 'workers', factory: 'workers', medical: 'workers', retail: 'workers',
  biz: 'visitors', upscale: 'visitors', budget: 'visitors', resort: 'visitors', culture: 'visitors', shopper: 'visitors', patient: 'visitors',
});
/**
 * The profiles of one of the four groups at a radius, most clear first: the build's order within its own group (the people
 * who come to work and study keep its lead rule: offices, government, health, factories and universities before shops and
 * schools within 5 points), students and families merged from two groups by clarity; then shownPersonas.
 */
export function segmentPersonas(rec, radius, seg) {
  const pe = personasAt(rec, radius);
  if (!pe) return [];
  const all = ['res', 'gst', 'com'].flatMap(g => pe[g] || []).filter(x => SEGMENT_OF[x[0]] === seg);
  const list = seg === 'students' ? [...all].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))) : all;
  return shownPersonas(list);
}

/**
 * The parts «ใครน่าจะอยู่รอบศูนย์» reads from data/profile at the radius: the price level of all readings with its readings
 * folded (`price`), and per group up to three profiles at the top of its card (`top`); the tiles stay as the owner set
 * them (0.5.0 · 0.10.1). Null without the center's record.
 */
export function whoExtras(meta, pm, rec, {radius = localeOptions().radius} = {}) {
  if (!rec?.r?.[String(radius)]) return null;
  const seg = {};
  for (const s of ['residents', 'students', 'workers', 'visitors']) {
    const list = segmentPersonas(rec, radius, s);
    if (!list.length) continue;
    seg[s] = {top: `<h6 class="persona-h">${say('ใครเด่นในกลุ่มนี้', 'Who stands out in this group')} <span class="prior-badge">${say('อนุมานจากข้อมูล', 'Inferred from the data')}</span></h6><ul class="ps-list">${list.map(x => personaItem(x, meta, radius)).join('')}</ul>`};
  }
  return {price: priceSummary(meta, pm, rec, radius), seg};
}

/** The price level of all readings in one line (five steps, neutral ink), the readings folded; '' without a reading. */
function priceSummary(meta, pm, rec, radius) {
  const price = priceAt(rec, radius);
  const n = Object.keys(price?.readings || {}).length;
  if (!n) return '';
  let line;
  if (price.lv == null) {
    line = `<p class="pl-line is-unknown">${icon('spend')}<span class="pl-label">${say(`ราคาแถวนี้ภาพรวมใน ${km(radius)}`, `Prices nearby overall, within ${kmEn(radius)}`)}</span> <span class="hint">${say(`ข้อมูลราคายังไม่พอบอก (มี ${num(n)} ด้าน ต้องมีอย่างน้อย 2)`, `not enough price data to say (${num(n)} reading; at least 2 needed)`)}</span></p>`;
  } else {
    const [wTh, wEn] = PRICE_WORDS[price.step];
    line = `<p class="pl-line">${icon('spend')}<span class="pl-label">${say(`ราคาแถวนี้ภาพรวมใน ${km(radius)}`, `Prices nearby overall, within ${kmEn(radius)}`)}</span> ${levelMeter(price.step + 1)}<b class="pl-word">${say(wTh, wEn)}</b> <span class="pl-num data-number">${num(Math.round(price.lv))}/100</span><span class="sr-only">${say(`ระดับ ${num(price.step + 1)} จาก 5 อ่านจาก ${num(n)} ด้าน`, `level ${num(price.step + 1)} of 5, from ${num(n)} readings`)}</span></p>`;
  }
  return `<div class="pl-head" id="locale-price">${line}${priceFold(meta, pm, price, radius)}</div>`;
}

/** The readings behind the level, folded: each with its value, its records and its rank among the centers that have it. */
function priceFold(meta, pm, price, radius) {
  const order = pm?.price?.order || Object.keys(price.readings);
  const pool = pm?.price?.pool?.[String(radius)] || {};
  const items = order.filter(id => price.readings[id]).map(id => {
    const x = price.readings[id];
    const [[lTh, lEn], [vTh, vEn], [rTh, rEn]] = readingWords(id, x);
    const p = Math.round(x[2]);
    const place = pool[id] ? say(`ระดับเทียบ ${num(p)}/100 ใน ${num(pool[id])} ศูนย์ที่มีด้านนี้`, `level ${num(p)}/100 among the ${num(pool[id])} centers with this reading`) : '';
    return `<li><span class="pd-label">${say(lTh, lEn)}</span> <span class="pd-value">${say(vTh, vEn)}</span>${rTh ? ` <span class="hint">${say(`(${rTh})`, `(${rEn})`)}</span>` : ''} <span class="pd-place">${place}</span></li>`;
  }).join('');
  return `<details class="locale-details pd-fold" data-locale-open="price"${openAttr('price')}><summary>${say('ราคาแถวนี้ภาพรวมมาจากอะไร', 'What the overall prices rest on')}</summary>
    <ul class="pd-list">${items}</ul>
    <p class="hint">${say(`ใน ${km(radius)} รอบศูนย์ · ภาพรวมของทุกด้าน ส่วน ฿ ในแต่ละกลุ่มอ่านเฉพาะราคาที่เกี่ยวกับกลุ่มนั้น · ระดับ = ค่าเฉลี่ยของระดับเทียบแต่ละด้าน เทียบศูนย์ชุดอ้างอิงที่มีด้านนั้น (ต้องมีอย่างน้อย 2 ด้าน) · ต่ำ ต่ำกว่า 20 · ค่อนข้างต่ำ · กลาง · ค่อนข้างสูง · สูง 80 ขึ้นไป · อนุมานจากราคาที่บันทึกและสัดส่วนประเภทร้าน ไม่ใช่ราคาวันนี้ รายได้ หรือการใช้จ่าย · ราคาห้องพักเป็นราคาที่แหล่งบันทึก ไม่ทราบช่วงเวลา · ราคาห้องชุดเป็นราคาประเมินในทะเบียนวิจัย ไม่ใช่ราคาซื้อขาย · ยังไม่มีราคาในชุดข้อมูล: บ้านจัดสรร (มีจำนวนแปลงและแบบบ้าน ไม่มีราคา)`,
      `Within ${kmEn(radius)} of the center · all readings together, while the ฿ of each group read only the prices that bear on that group · level = the mean of each reading’s rank among the reference centers that have it (at least 2 readings) · Low under 20 · Fairly low · Medium · Fairly high · High 80 or more · inferred from recorded prices and shares of kinds of store, not today’s prices, incomes or spending · lodging prices are the source’s recorded prices, period unknown · condominium prices are the research register’s appraisal, not sale prices · no price in the data yet: housing estates (plots and house types only)`)}</p></details>`;
}

/* ---------- the centers whose surroundings are most alike (Inference) ---------- */

const pct = v => (v == null ? null : `${num(Math.round(v * 100))}%`);
const likeBar = ([th, en], v) => `<span class="sm-part"><span class="sm-k">${say(th, en)}</span><span class="sm-track" aria-hidden="true"><span style="width:${v == null ? 0 : Math.max(3, Math.round(v * 100))}%"></span></span><span class="sm-v data-number">${v == null ? say('ไม่มีข้อมูล', 'no data') : pct(v)}</span></span>`;
/** [th, en] of the three people figures at a radius. */
export function scaleWords(sc) {
  const [res, gst, com] = sc || [];
  const th = [res != null ? `คนอยู่ราว ${aboutPeople(res) || 'ไม่ถึง 10'} คน` : '', gst != null ? `ผู้มาเยือนค้างคืนราว ${aboutPeople(gst) || 'ไม่ถึง 10'} คน/ปี` : '', com != null ? `คนมาทำงานและเรียนอย่างน้อย ${atLeastPeople(com) || 'ไม่ถึง 10'} คน` : ''].filter(Boolean).join(' · ');
  const en = [res != null ? `about ${aboutPeople(res) || 'fewer than 10'} residents` : '', gst != null ? `about ${aboutPeople(gst) || 'fewer than 10'} overnight guests a year` : '', com != null ? `at least ${atLeastPeople(com) || 'fewer than 10'} who come to work and study` : ''].filter(Boolean).join(' · ');
  return [th, en];
}
const priceShort = rec => {
  const lv = rec?.lv;
  if (lv == null) return ['', ''];
  const [th, en] = PRICE_WORDS[priceStep(lv)];
  return [` · ราคาแถวนี้ภาพรวม ${num(Math.round(lv))}/100 (${th})`, ` · prices overall ${num(Math.round(lv))}/100 (${en.toLowerCase()})`];
};
const provinceWords = code => (code === BANGKOK ? ['กรุงเทพฯ', 'Bangkok'] : [provinceByCode(code)?.th || code || '', provinceByCode(code)?.en || '']);

/** The ids of the alike centers of a record at a radius (most alike first). */
export const alikeIds = (rec, radius) => (rec?.r?.[String(radius)]?.sim || []).map(s => s[0]);

/**
 * «ศูนย์ที่รอบตัวคล้ายกัน»: the five centers most alike in the mix of places, the scale of people and the price level within
 * the radius, each with its three likenesses as bars and its figures in words beside this center's; then what their shop
 * lists have that this list does not (`gaps`, tenants.js#alikeGaps; null while the shop lists load). '' without a list.
 */
export function alikeBlockHTML(row, meta, pm, rec, {radius = localeOptions().radius, venueOf = () => null, gaps = null, gapsState = 'idle'} = {}) {
  const at = rec?.r?.[String(radius)];
  if (!at) return '';
  const head = `<h4 class="locale-sub" id="locale-alike-title" tabindex="-1">${icon('mix')}${say('ศูนย์ที่รอบตัวคล้ายกัน', 'Centers with alike surroundings')}<span class="prior-badge">${say('ทั่วประเทศ · อนุมาน', 'nationwide · inferred')}</span></h4>`;
  if (!at.sim?.length) {
    return `<div class="locale-block alike-block" id="locale-alike">${head}<p class="hint">${say(`ยังไม่มีศูนย์ที่รอบตัวคล้ายกันถึงครึ่งหนึ่งทั้งสามด้านใน ${km(radius)} (ส่วนผสมของสถานที่ ขนาดคน และระดับราคา)`, `No center has surroundings at least half alike on all three within ${kmEn(radius)} (the mix of places, the scale of people and the price level)`)}</p></div>`;
  }
  const items = at.sim.map(([id, all, mix, sc, pr, dkm, osc, olv]) => {
    const r = venueOf(id);
    if (!r) return '';
    const [pTh, pEn] = provinceWords(r.provinceCode);
    const [sTh, sEn] = osc ? scaleWords(osc) : ['', ''];
    const [prTh, prEn] = priceShort({lv: olv});
    const list = gaps?.lists?.get(id);
    const listWords = list ? [` · รายชื่อร้าน ${num(list)} ร้าน`, ` · ${num(list)} shops listed`] : ['', ''];
    return `<li class="sm-item"><p class="sm-head"><button type="button" class="link-button sm-name" data-action="select-venue" data-id="${esc(id)}">${sourceName(r.name, r.nameEn)}</button> <small>${say(pTh, pEn)} · ${say(`ห่าง ${num(dkm)} กม.`, `${num(dkm)} km away`)}</small> <span class="sm-all">${say('คล้าย', 'alike')} <b class="data-number">${pct(all)}</b></span></p>
      <p class="sm-parts">${likeBar(['ส่วนผสม', 'Mix'], mix)}${likeBar(['ขนาดคน', 'Scale'], sc)}${likeBar(['ระดับราคา', 'Prices'], pr)}</p>
      ${sTh || prTh || listWords[0] ? `<p class="sm-why hint">${say(`${sTh}${prTh}${listWords[0]}`.replace(/^ · /, ''), `${sEn}${prEn}${listWords[1]}`.replace(/^ · /, ''))}</p>` : ''}</li>`;
  }).filter(Boolean).join('');
  if (!items) return '';
  const [mTh, mEn] = scaleWords(at.sc);
  const [mpTh, mpEn] = priceShort(at.pr);
  const away = Math.max(pm?.sim?.awayM || 5000, 2 * radius);
  return `<div class="locale-block alike-block" id="locale-alike">
    ${head}
    <p class="hint">${say(`คล้ายกันทั้งสามด้านใน ${km(radius)} รอบศูนย์: ส่วนผสมของสถานที่ ขนาดคน และระดับราคา · ห่างจากที่นี่เกิน ${km(away)} และไม่ใช่โครงการเดียวกัน`, `Alike on all three within ${kmEn(radius)} of the center: the mix of places, the scale of people and the price level · farther than ${kmEn(away)} and not of the same complex`)}</p>
    <p class="hint sm-me">${say(`ที่นี่: ${mTh}${mpTh}`, `This center: ${mEn}${mpEn}`)}</p>
    <ol class="sm-list">${items}</ol>
    ${gapsHTML(gaps, gapsState)}
    <details class="locale-details" data-locale-open="alike"${openAttr('alike')}><summary>${say('คล้ายคิดอย่างไร', 'How likeness is read')}</summary><p class="hint">${say(
      `ส่วนผสม = จำนวนของแต่ละชุดข้อมูลใน ${km(radius)} ขึ้นลงไปทางเดียวกันแค่ไหน (โคไซน์ของ log จำนวนที่หักค่าเฉลี่ยของชุด) · ขนาดคน = คนอยู่ ผู้มาเยือนค้างคืน และคนมาทำงานและเรียนใน ${km(radius)} ห่างกันกี่เท่า (ต่างกัน 10 เท่า = 0) · ระดับราคา = ห่างกันกี่คะแนน (ห่าง 40 = 0) · คล้ายรวม = ค่าเฉลี่ยเรขาคณิตของทั้งสามด้าน ด้านใดห่างมากจะดึงลงมาก แสดงเฉพาะที่คล้ายตั้งแต่ 50% · ศูนย์ที่ใกล้กันไม่ถึงสองเท่าของรัศมีนับสถานที่ชุดเดียวกัน จึงไม่นำมาเทียบ (ดูศูนย์ใกล้ ๆ ที่ «เทียบศูนย์ใกล้เคียง») · เป็นจุดตั้งต้นสำหรับเทียบ ไม่ได้บอกว่าขายดีเท่ากัน`,
      `Mix = how alike the counts of the datasets within ${kmEn(radius)} rise and fall (cosine of centered log counts) · scale = how many times apart the residents, overnight guests and people who come to work and study within ${kmEn(radius)} are (10 times = 0) · prices = how many points apart the price levels are (40 = 0) · alike = the geometric mean of the three, so one far facet pulls it down; only 50% or more is shown · centers closer than twice the radius count the same places, so they are not compared (the nearby centers are under “Nearby centers”) · a starting point for a comparison, not a claim that two places sell alike`)}</p></details>
  </div>`;
}

const roleWords = role => [TENANT_ROLE_LABELS[role] || role, ROLE_EN[TENANT_ROLE_LABELS[role]] || ''];
const brandButton = b => `<button type="button" class="brand-pill" data-action="select-brand" data-id="${esc(b.key)}">${sourceName(b.name)}</button>`;
/** What the alike centers' shop lists have that this one does not (or, without a list here, what they share). */
function gapsHTML(g, state) {
  if (!g) return state === 'error' ? `<p class="hint">${say('โหลดรายชื่อร้านไม่สำเร็จ จึงยังเทียบร้านกับศูนย์เหล่านี้ไม่ได้', 'Could not load the shop lists, so the shops cannot be compared with these centers yet')}</p>`
    : state === 'loading' ? `<p class="hint" role="status">${say('กำลังโหลดรายชื่อร้าน…', 'Loading the shop lists…')}</p>` : '';
  if (g.peers < 2) return `<p class="hint">${say(`ศูนย์ที่คล้ายกันมีรายชื่อร้านให้เทียบ ${num(g.peers)} แห่ง ต้องมีอย่างน้อย 2 แห่งจึงเทียบร้าน`, `${num(g.peers)} of the alike centers ${g.peers === 1 ? 'has' : 'have'} a shop list; at least 2 are needed to compare shops`)}</p>`;
  const of = `${num(g.peers)}`;
  const roles = g.missingRoles.length ? `<p class="peer-label">${say(g.listed ? 'หมวดที่ศูนย์เหล่านี้มี แต่ยังไม่อยู่ในรายชื่อของที่นี่' : 'หมวดที่ศูนย์เหล่านี้มี', g.listed ? 'Categories these centers list and this list does not' : 'Categories these centers list')}</p>
    <p class="peer-roles">${g.missingRoles.slice(0, 10).map(m => { const [th, en] = roleWords(m.role); return `<span class="peer-role">${say(th, en)} ${say(`${num(m.peers)} จาก ${of} แห่ง`, `${num(m.peers)} of ${of}`)}</span>`; }).join('')}</p>` : '';
  const brands = g.missingBrands.length ? `<p class="peer-label">${say(g.listed ? `แบรนด์ที่อยู่ในรายชื่อของศูนย์เหล่านี้ตั้งแต่ ${num(g.need)} แห่ง แต่ยังไม่อยู่ในรายชื่อของที่นี่` : `แบรนด์ที่อยู่ในรายชื่อของศูนย์เหล่านี้ตั้งแต่ ${num(g.need)} แห่ง`,
    g.listed ? `Brands in the lists of ${num(g.need)} or more of these centers and not in this list` : `Brands in the lists of ${num(g.need)} or more of these centers`)} <span class="hint">${say(`${num(g.missingBrands.length)} แบรนด์`, `${num(g.missingBrands.length)} brands`)}</span></p>
    <p class="brand-pills">${g.missingBrands.slice(0, 16).map(m => brandButton(m.brand)).join('')}${g.missingBrands.length > 16 ? `<span class="hint">+${num(g.missingBrands.length - 16)}</span>` : ''}</p>` : '';
  const only = g.listed && g.onlyHere.length ? `<p class="peer-label">${say('มีที่นี่ และยังไม่อยู่ในรายชื่อของศูนย์เหล่านี้', 'Here, and not in these centers’ lists')} <span class="hint">${say(`${num(g.onlyHere.length)} แบรนด์`, `${num(g.onlyHere.length)} brands`)}</span></p>
    <p class="brand-pills">${g.onlyHere.slice(0, 12).map(brandButton).join('')}${g.onlyHere.length > 12 ? `<span class="hint">+${num(g.onlyHere.length - 12)}</span>` : ''}</p>` : '';
  const none = !roles && !brands && !only ? `<p class="hint">${say('รายชื่อร้านของศูนย์เหล่านี้ไม่มีหมวดหรือแบรนด์ที่ที่นี่ยังไม่มี', 'These centers’ lists have no category or brand this list lacks')}</p>` : '';
  const head = `<p class="locale-mini">${icon('store')}${say(`เทียบรายชื่อร้าน: ที่นี่ ${g.listed ? `${num(g.hereItems)} ร้าน` : 'ยังไม่มีรายชื่อร้าน'} · ศูนย์ที่คล้ายกันที่มีรายชื่อ ${of} แห่ง`, `Shop lists: here ${g.listed ? `${num(g.hereItems)} shops` : 'no list yet'} · ${of} of the alike centers have a list`)}</p>`;
  return `<div class="alike-gaps">${head}${roles}${brands}${only}${none}<p class="hint">${say('รายชื่อร้านคือรายการที่ศูนย์เผยแพร่ ณ วันที่ตรวจ ไม่ใช่การสำรวจครบทุกร้าน · แบรนด์ที่ยังไม่อยู่ในรายชื่ออาจมีอยู่จริงแต่รายชื่อยังไม่ครอบคลุม', 'A shop list is what a center published on the check date, not a census of every shop · a brand not in a list may still be there')}</p></div>`;
}

