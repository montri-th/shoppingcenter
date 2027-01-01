#!/usr/bin/env node
/**
 * (0.25.0 · VP-07) data/lens-cards.json — the evidence a centre's panel files under opportunities, obstacles and risks.
 *
 *   node scripts/build-lens-cards.mjs --admin ../administrativearea [--check] [--built-on YYYY-MM-DD]
 *
 * At the owner's request of 25 Dec 2026 (09:27: point out opportunities, obstacles and risks; 11:40: use proxies from
 * every dataset we hold to the full; 13:55 the same again). The lenses are the Location Intelligence Profile's (LDS
 * 0.9.7): categorical evidence, no score, no gradient, no probability. A card is one measured or modelled fact of one
 * CityMETER dataset — this page's, or a sibling demo's read by scripts/build-nearby-proxies.mjs — filed under a lens by
 * a fixed rule written in this file's `rules` (and DATA_METHOD §48).
 *
 * Every number is read through the page's own modules, so a card equals the panel: the rings and the four readings
 * under the crossing rule (js/venue-locale.js), the place history and its direction (js/place-history.js and the
 * shared trend module's rule: flat within ±2 %), the overall price level (js/venue-profile.js), the district's registered
 * population (Administrative Area's packs, the same trend rule) and the province among the 77 provinces (Administrative
 * Area's province-figures.json). Roads, rail and roads being built, expropriation decrees and the district's firms come
 * from data/nearby-proxies.json through scripts/nearby-cards.mjs, the same in Commercial District.
 *
 * The file is its own dictionary: `rules` carry the sentence of each card in Thai and English with numbered slots,
 * the evidence state, the basis (dataset · source · date · boundary), the rule in words and what to check next;
 * `labels` the names the slots point at; `places` one list of [rule, …values] per centre. js/lens-cards.js only fills
 * the slots. Rebuild in the same release as any change of the files read here (`--check` in tests/lens-cards.test.js).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = k => args.includes(k);
const opt = (k, d = '') => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ADMIN = path.resolve(ROOT, opt('--admin', '../administrativearea'));
const OUT = path.join(ROOT, 'data/lens-cards.json');
const CHECK = flag('--check');
process.chdir(ROOT);

const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const prior = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
const builtOn = opt('--built-on') || (prior ? JSON.parse(prior).builtOn : new Date().toISOString().slice(0, 10));
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const fetchImpl = async p => { try { const t = fs.readFileSync(path.join(ROOT, p), 'utf8'); return {ok: true, status: 200, json: async () => JSON.parse(t)}; } catch { return {ok: false, status: 404}; } };

const L = await import('../js/venue-locale.js');
const {placeDoc, validPlacesMeta} = await import('../js/place-history.js');
const {direction, trendFromPack, periodLabel} = await import('../js/shell/trend.js');
const {shardOf} = await import('../js/details.js');
const {provinceLeads, validProvinceFigures} = await import('../js/province-context.js');
const {withoutLate} = await import('./late-figures.mjs');
const {PRICE_WORDS, priceAt, readingWords} = await import('../js/venue-profile.js');
const {nearbyRules, aheadRules, peerRules, incomeRules, tightRules, swingRules, wentRules, accessRules, floodRules} = await import('./nearby-cards.mjs');

/* ---------- the fixed rule (DATA_METHOD §48) ---------- */
const RADIUS = 3000, RI = 1;                  // the page's default radius; index in [1, 3, 5 km]
const WIDE = 5000, WI = 2;                    // supply that is coming or new is read at 5 km
const HIGH = 5, LOW = 1;                      // the page's five levels: 5 = the top fifth, 1 = the bottom fifth
const STAY_HIGH = 80;                         // places to stay around a centre: the top fifth (the province's visitors matter here)
const SET_HIGH = 90;                          // a single dataset leads at 90 or more (the page's highlight rule)
const RIVER_SHARE = 20;                       // % of the straight-line residents who live across a river
const ALLOC_YEARS = 5, NEW_YEARS = 3;         // request years of land allocation; opening years of new centres
const TENTH = 0.1;                            // the first or the last tenth of the provinces with a value
const PRICE_TOP = 4, PRICE_BOTTOM = 0;        // the page's five price steps: High (80 or more) and Low (under 20)
const LAO_HIGH = 90;                          // local revenue a head, among the local governments that hold centres
const DEMAND_GROUPS = ['live', 'visit', 'work'];
const HISTORY = ['students-obec', 'uni-students', 'rail-riders'];   // outpatient visits stay in the chart only: fiscal 2022 opens inside the Covid years
const YEAR_WORD = {'students-obec': ['ปีการศึกษา', 'academic year'], 'uni-students': ['ปีการศึกษา', 'academic year']};

/* ---------- inputs ---------- */
const venues = readJSON('data/venues.json');
const meta = await L.loadLocaleMeta({fetchImpl});
const rmeta = await L.loadResidentsMeta({fetchImpl}), vmeta = await L.loadVisitorsMeta({fetchImpl}), wmeta = await L.loadWorkMeta({fetchImpl});
const cmeta = await L.loadCrossingMeta({fetchImpl});
const pmeta = readJSON('data/place-history/meta.json');
if (!validPlacesMeta(pmeta)) throw new Error('place-history meta');
const pshards = new Map();
const placeEntry = (id, radius) => {
  const n = shardOf(id, pmeta.shards);
  if (!pshards.has(n)) pshards.set(n, readJSON(`data/place-history/${String(n).padStart(2, '0')}.json`).venues || {});
  return pshards.get(n)[id]?.rings?.[String(radius)] || null;
};
const prmeta = readJSON('data/profile/meta.json');
const prshards = new Map();
const profileOf = id => {
  const n = shardOf(id, prmeta.shards);
  if (!prshards.has(n)) { const j = readJSON(`data/profile/${String(n).padStart(2, '0')}.json`); prshards.set(n, j.venues || j); }
  return prshards.get(n)[id] || null;
};
const nearby = readJSON('data/nearby-proxies.json');
const figuresFile = path.join(ADMIN, 'data/context/province-figures.json');
const allFigures = readJSON(figuresFile);
if (!validProvinceFigures(allFigures)) throw new Error('province figures: schema');
// a source two rounds late before the next round ranks no province: its figure is in no card
const {figures, leftOut} = withoutLate(allFigures, readJSON(path.join(ADMIN, 'data/freshness.json')), builtOn);
const packs = new Map();
const packOf = code => {
  if (!packs.has(code)) {
    const f = path.join(ADMIN, `data/trend/population-pack/${code}.json`);
    packs.set(code, fs.existsSync(f) ? readJSON(f) : null);
  }
  return packs.get(code);
};

const projections = new Map();
const projectionOf = code => {
  if (!projections.has(code)) { const f = path.join(ADMIN, `data/trend/population-projection/${code}.json`); projections.set(code, fs.existsSync(f) ? readJSON(f) : null); }
  return projections.get(code);
};

// the market packs of Administrative Area, read with its own decoder
const marketPacks = new Map();
const market = {index: readJSON(path.join(ADMIN, 'data/market/index.json')), areaOf: (await import(pathToFileURL(path.join(ADMIN, 'scripts/market/decode.mjs')).href)).areaOf,
  packOf: code => { if (!marketPacks.has(code)) marketPacks.set(code, readJSON(path.join(ADMIN, `data/market/areas/${code}.json`))); return marketPacks.get(code); }};

/* ---------- words ---------- */
const labels = {};
const label = (key, th, en) => { labels[key] ??= en == null ? {th} : {th, en}; return key; };
label.unit = (key, unit, unitEn) => Object.assign(labels[key], {unit, unitEn});
const thDay = iso => L.thaiDay(iso), enDay = iso => L.englishDay(iso);
const span = (a, b, [th, en] = ['ปี', '']) => label(`sp:${en}:${a}:${b}`, `${th} ${periodLabel(a, 'th')} → ${periodLabel(b, 'th')}`, `${en ? `${en} ` : ''}${periodLabel(a, 'en')} → ${periodLabel(b, 'en')}`);
const months12 = d => label(`m12:${d.latest.end}`, `เฉลี่ย 12 เดือนถึง ${periodLabel(d.latest.end, 'th')} เทียบ 12 เดือนก่อนหน้า`, `the mean of the 12 months to ${periodLabel(d.latest.end, 'en')} against the 12 before`);
const sum12 = d => label(`s12:${d.latest.end}`, `รวม 12 เดือนถึง ${periodLabel(d.latest.end, 'th')} เทียบ 12 เดือนก่อนหน้า`, `the 12 months to ${periodLabel(d.latest.end, 'en')} against the 12 before`);
const round1 = x => Math.round(x * 10) / 10;
const about = x => { const s = x >= 10000 ? 1000 : x >= 1000 ? 100 : 10; return Math.round(x / s) * s; };
const km = (a, b) => {
  const R = 6371008.8, r = Math.PI / 180, dφ = (b[1] - a[1]) * r, dλ = (b[0] - a[0]) * r;
  const h = Math.sin(dφ / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dλ / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const ref = meta.universes.all.n;
const radTh = 'รัศมี 3 กม. จากจุดของศูนย์ ข้ามแม่น้ำนับผ่านทางข้าม ระยะเส้นตรง ไม่ใช่ระยะเดินหรือขับรถ';
const radEn = 'within 3 km of the center’s point, across a river through the nearest crossing; straight lines, not walking or driving distance';
const cohortTh = `เทียบกับศูนย์ชุดอ้างอิง ${ref} แห่งที่มีพิกัด (รุ่น ${thDay(meta.reference.asOf)})`;
const cohortEn = `against the ${ref} located reference centers (release of ${enDay(meta.reference.asOf)})`;
const COHORT = {th: ` ${ref} ศูนย์ชุดอ้างอิง`, en: `the ${ref} reference centers`};
const popMonth = periodLabel(rmeta.populationMonth, 'th'), popMonthEn = periodLabel(rmeta.populationMonth, 'en');
const histTh = `รวมจากข้อมูลรายสถานที่ในรัศมี 3 กม. เส้นตรงจากจุดของศูนย์ (ไฟล์ ${thDay(pmeta.builtOn)}) · แห่งที่ไม่มีตัวเลขไม่นับเป็นศูนย์`;
const histEn = `added up from per-place records within 3 km of the center’s point in a straight line (file of ${enDay(pmeta.builtOn)}); a place without a figure is not counted as zero`;
const fmeta = Object.fromEntries(figures.measures.map(m => [m.id, m]));

/* ---------- the rules: sentence, evidence state, basis, rule in words, next check ---------- */
const LENSES = [
  {id: 'opportunity', th: 'โอกาส', en: 'Opportunities', cue: 'OP', shape: 'diamond', profile: 'li.opportunity',
    hint: {th: 'หลักฐานด้านบวกจากภายนอก: คน สถานที่ และราคารอบศูนย์ที่อยู่ระดับสูง การเข้าถึง และทิศทางที่เพิ่มขึ้น', en: 'External evidence in favor: people, places and prices around the center at a high level, access, and what is rising'}},
  {id: 'obstacle', th: 'อุปสรรค', en: 'Obstacles', cue: 'TH', shape: 'triangle', profile: 'li.threat',
    hint: {th: 'สภาพวันนี้ที่ขวางอยู่: คู่แข่งหนาแน่น คนรอบศูนย์น้อย มีแม่น้ำกั้น หรือราคาและธุรกิจเบาบาง', en: 'What stands in the way today: dense competition, few people around, a river between, or thin prices and business'}},
  {id: 'risk', th: 'ความเสี่ยง', en: 'Risks', cue: 'TH', shape: 'triangle', profile: 'li.threat',
    hint: {th: 'สิ่งที่อาจกระทบภายหลัง: เขตที่จะเวนคืน น้ำท่วมในอดีต ตัวเลขที่ลดลง และศูนย์ใหม่หรือโครงการที่กำลังมา', en: 'What may weigh later: land under an expropriation decree, past floods, figures that are falling, and centers that are new or planned'}},
];
const STATES = {
  observed: {th: 'วัดได้จากแหล่ง', en: 'observed'},
  derived: {th: 'คำนวณจากค่าที่วัดได้', en: 'derived from observed'},
  modelled: {th: 'แบบจำลอง', en: 'modelled'},
};
const levelRule = (n, th, en) => ({th: `${th}อยู่ระดับ ${n} จาก 5 (${n === HIGH ? 'หนึ่งในห้าบนสุด' : 'หนึ่งในห้าล่างสุด'}) ${cohortTh}`, en: `${en} at level ${n} of 5 (the ${n === HIGH ? 'top' : 'bottom'} fifth) ${cohortEn}`});
const trendRule = dir => ({
  th: `${dir > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}เกิน 2% ตามกติกาแนวโน้มของเว็บ: ข้อมูลรายปีเทียบปีล่าสุดกับปีแรกของช่วง 5 ปี (หรือทั้งช่วงถ้าสั้นกว่า) · ข้อมูลรายเดือนเทียบ 12 เดือนล่าสุดกับ 12 เดือนก่อนหน้า`,
  en: `${dir > 0 ? 'up' : 'down'} by more than 2% under the site’s trend rule: a yearly series reads its latest year against the first of five years (or its whole span when shorter), a monthly one the latest 12 months against the 12 before`});
const residentsBasis = {
  th: `คนในทะเบียนราษฎร ${popMonth} กรมการปกครอง กระจายลงอาคารของ CityMETER (แบบจำลอง) · ${radTh}`,
  en: `registered population of ${popMonthEn}, Department of Provincial Administration, spread over CityMETER’s buildings (modelled); ${radEn}`};
const placesBasis = (th, en) => ({th: `${th} · ${radTh}`, en: `${en}; ${radEn}`});
const districtBasis = {th: 'ทะเบียนราษฎรรายเดือน กรมการปกครอง ผ่าน CityMETER · ขอบเขตอำเภอหรือเขตที่จุดของศูนย์ตั้งอยู่ · นับตามทะเบียนบ้าน ไม่ใช่คนที่อยู่จริง',
  en: 'monthly civil registration, Department of Provincial Administration, through CityMETER; the district the center’s point stands in; people registered there, not people living there'};
const provinceBasis = {th: `ไฟล์ตัวเลขจังหวัดของ CityMETER Administrative Area (${thDay(figures.builtOn)}) · ช่วงเวลาและแหล่งของแต่ละตัวเลขอยู่ใน «จังหวัดนี้เทียบ 77 จังหวัด» · ขอบเขต: ทั้งจังหวัด`,
  en: `CityMETER Administrative Area’s province figures (${enDay(figures.builtOn)}); each figure’s period and source are in “This province among the 77 provinces”; boundary: the whole province`};

const N = nearbyRules(nearby, {label, words: {
  th: 'ศูนย์', en: 'center',
  reach: {road: {th: 'ห่างไม่เกิน 500 ม.', en: 'within 500 m'}, junction: {th: 'ห่างไม่เกิน 500 ม.', en: 'within 500 m'}, rail: {th: 'ภายใน 1 กม.', en: 'within 1 km'},
    coming: {th: 'ห่างไม่เกิน 5 กม.', en: 'within 5 km'}, zone: {th: 'ครอบจุดของศูนย์หรือห่างไม่เกิน 200 ม.', en: 'that holds the center’s point or lies within 200 m of it'}},
  basis: {th: 'ระยะเส้นตรงจากจุดของศูนย์', en: 'straight-line distance from the center’s point'},
  inZone: {th: 'จุดของศูนย์อยู่ในเส้นร่าง', en: 'the center’s point is inside the drafted line'},
  districts: {th: 'อำเภอและเขตที่มีศูนย์ในชุดนี้', en: 'districts that hold centers of this set'},
}});
const AHEAD = aheadRules(projectionOf, {label, sample: 'BKK'});
STATES.projected = AHEAD.projected;
const PEERS = peerRules(market, {label});
// Administrative Area's own files: household income and spending of the province, flooding of the unit that holds the center, else of its district or its province
const householdIncome = readJSON(path.join(ADMIN, 'data/trend/household-income.json')), INCOME = incomeRules(householdIncome, {label}), TIGHT = tightRules(householdIncome, readJSON(path.join(ADMIN, 'data/trend/household-spending.json')));
const FLOOD = floodRules(readJSON(path.join(ADMIN, 'data/context/flood.json')), {label});
// (0.29.0) a province that lives on visitors, for a centre with many places to stay around it; a big shop close by that went, and its customers with it
const SWING = swingRules(readJSON(path.join(ADMIN, 'data/trend/visitors-year.json')), figures, {label, gate: {th: ` และจำนวนที่พักในรัศมี ${RADIUS / 1000} กม. อยู่ในหนึ่งในห้าบนสุดของศูนย์ชุดอ้างอิง`, en: `, and the places to stay within ${RADIUS / 1000} km are in the top fifth of the reference centers`}});
const WENT = wentRules(readJSON(path.join(ADMIN, 'data/market/coming.json')), {label, words: {id: 'rival-went', lens: 'opportunity', reach: {th: `ในรัศมี ${RADIUS / 1000} กม. `, en: `within ${RADIUS / 1000} km`}, basis: {th: 'ระยะเส้นตรงจากจุดของศูนย์', en: 'straight-line distance from the center’s point'},
  next: {th: 'ลูกค้าเดิมของที่นั่นกำลังหาที่ใหม่ ตรวจว่าเขาไปที่ไหนแล้ว ที่เดิมจะกลายเป็นอะไร และคนที่เคยผ่านแถวนี้เพราะที่นั่นหายไปด้วยไหม', en: 'Its customers are looking for another place: check where they went, what its site will become, and whether people who passed here because of it have gone too'}}});
// CityMETER Road Accessibility: how much of the 3 km circle can drive to the center's point, among the centers of this set
const ACCESS = accessRules(nearby.access, Object.entries(nearby.places).filter(([, x]) => x.a).map(([id, x]) => [id, x.a]), {label, groups: () => ({th: 'ศูนย์ในชุดนี้', en: 'centers of this set'}), words: {point: true, boundary: {th: 'ขอบเขต: วงรัศมี 3 กม. รอบจุดของศูนย์', en: 'boundary: the circle of 3 km round the center’s point'}}});
const thisCentre = label('this:center', 'ศูนย์', 'the center');
const admin = readJSON('data/admin-units.json');
if (admin.schema !== L.ADMIN_UNITS_SCHEMA) throw new Error('admin units: schema');
const unitLabel = ([at, th, en, kind]) => label(`u:${at}`, kind === 'S' ? `แขวง${th}` : th.replace(/\s+/, ''), kind === 'S' ? `${en} Subdistrict` : en || null);
const priceDays = [['hotel', 'ที่พัก', 'lodging'], ['restaurants', 'ร้านอาหาร', 'restaurants'], ['office', 'สำนักงาน', 'offices'], ['school', 'โรงเรียน', 'schools'], ['grocery', 'ซูเปอร์มาร์เก็ต', 'supermarkets'], ['luxury', 'แบรนด์หรู', 'luxury brands']].filter(([id]) => meta.ring[id]?.date);
const priceBasis = {
  th: `ราคาที่บันทึกและสัดส่วนชนิดของสถานที่ในชุดข้อมูล CityMETER: ห้องชุด ${meta.context.condoPeriod[0]} · ${priceDays.map(([id, th]) => `${th} ${thDay(meta.ring[id].date)}`).join(' · ')} · ราคาห้องพักไม่ทราบช่วงเวลา · ${radTh}`,
  en: `prices on record and shares of kinds of place in CityMETER datasets: condominiums ${meta.context.condoPeriod[1]} · ${priceDays.map(([id, , en]) => `${en} ${enDay(meta.ring[id].date)}`).join(' · ')}; the lodging prices carry no period; ${radEn}`};
const priceText = step => ({th: `ราคาแถวนี้ภาพรวมใน 3 กม. อยู่ขั้น «${PRICE_WORDS[step][0]}» {0}/100: {1}`, en: `Prices nearby overall, within 3 km, read “${PRICE_WORDS[step][1]}”, {0}/100: {1}`});
const laoN = new Set();

const RULES = [
  /* --- opportunities --- */
  {id: 'res-high', lens: 'opportunity', state: 'modelled', cohort: COHORT, args: ['int', 'level'],
    th: 'คนอยู่ใกล้ในรัศมี 3 กม. ราว {0} คน · {1}', en: 'About {0} people live within 3 km · {1}',
    basis: residentsBasis, when: levelRule(HIGH, 'คนอยู่ใกล้', 'people living near'),
    next: {th: 'คนในทะเบียนไม่ใช่คนที่อยู่จริงทั้งหมด ตรวจกลุ่มอายุ ที่อยู่อาศัย และกำลังซื้อของลูกค้าเป้าหมายในพื้นที่จริง', en: 'Registered people are not all the people who live here: check the ages, housing and spending power of the target customers on site'}},
  {id: 'work-high', lens: 'opportunity', state: 'observed', cohort: COHORT, args: ['int', 'level'],
    th: 'ที่ทำงานและที่เรียนในรัศมี 3 กม. {0} แห่ง · {1}', en: '{0} places of work and study within 3 km · {1}',
    basis: placesBasis(`ชุดข้อมูล CityMETER หมวดที่ทำงาน สถานศึกษา และสถานพยาบาล ${thDay(wmeta.asOf || meta.asOf)}`, `CityMETER work, education and health datasets, ${enDay(wmeta.asOf || meta.asOf)}`),
    when: levelRule(HIGH, 'ที่ทำงานและที่เรียน', 'places of work and study'),
    next: {th: 'เป็นจำนวนสถานที่ ไม่ใช่จำนวนคน ตรวจจำนวนพนักงาน นักเรียน และเวลาเข้าออกของแต่ละแห่ง', en: 'These are places, not people: check the staff, students and hours of each'}},
  {id: 'vis-high', lens: 'opportunity', state: 'observed', cohort: COHORT, args: ['int', 'level'],
    th: 'สถานที่ที่ผู้มาเยือนใช้ในรัศมี 3 กม. {0} แห่ง · {1}', en: '{0} places visitors use within 3 km · {1}',
    basis: placesBasis(`ชุดข้อมูล CityMETER หมวดที่พัก ค้าปลีก และบริการ ${thDay(vmeta.asOf || meta.asOf)}`, `CityMETER stay, retail and service datasets, ${enDay(vmeta.asOf || meta.asOf)}`),
    when: levelRule(HIGH, 'สถานที่ที่ผู้มาเยือนใช้', 'places visitors use'),
    next: {th: 'เป็นจำนวนสถานที่ ไม่ใช่จำนวนผู้มาเยือน และรวมร้านค้าที่อาจเป็นคู่แข่ง ตรวจฤดูกาลและประเภทผู้มาเยือน', en: 'These are places, not visitors, and include shops that may compete: check the seasons and the kinds of visitors'}},
  {id: 'set-high', lens: 'opportunity', state: 'observed', cohort: COHORT, args: ['label', 'int', 'label', 'level', 'label'],
    th: '{0}ในรัศมี 3 กม. {1} {2} · {3}', en: '{0} within 3 km: {1} {2} · {3}',
    basis: {th: `{4} · ${radTh}`, en: `{4}; ${radEn}`},
    when: {th: `ชุดข้อมูลหมวดที่อยู่อาศัย ผู้มาเยือน หรือที่ทำงานและการเดินทาง ที่มีพิกัดตั้งแต่ 90% ของระเบียน และระดับเทียบตั้งแต่ ${SET_HIGH} ${cohortTh} · ไม่เกิน 3 ชุด หนึ่งชุดต่อหมวดก่อน · สถานีรางมีข้อของตัวเอง`, en: `a dataset of the living, visiting or work-and-travel groups with points for 90% or more of its records, at level ${SET_HIGH} or more ${cohortEn}; three at most, one per group first; rail stations have a card of their own`},
    next: {th: 'เป็นจำนวนรายการในแหล่ง ตรวจขนาดและคนที่ใช้สถานที่เหล่านี้จริง', en: 'These are records in the source: check their size and who really uses them'}},
  {id: 'price-high', lens: 'opportunity', state: 'derived', args: ['int', 'label'], ...priceText(PRICE_TOP), basis: priceBasis,
    when: {th: 'ระดับราคารวมตั้งแต่ 80 จาก 100 (ขั้นบนสุดของ 5 ขั้น) จากราคาอย่างน้อย 2 ด้าน', en: 'an overall price level of 80 or more of 100 (the top of five steps) from two kinds of price or more'},
    next: {th: 'เป็นราคาของสถานที่ ไม่ใช่รายได้ของคน และมักมาพร้อมค่าเช่าพื้นที่สูง ตรวจกับยอดซื้อต่อบิลของร้านระดับเดียวกันในย่าน', en: 'These are prices of places, not incomes, and they tend to come with high rents: check them against the bill size of shops at the same level nearby'}},
  {id: 'rail-near', lens: 'opportunity', state: 'observed', args: ['int', 'int'],
    th: 'มีสถานีรางภายใน 1 กม. {0} รายการ (สถานี–สาย) · ใกล้สุดราว {1} ม.', en: '{0} rail station–line records within 1 km · the nearest about {1} m away',
    basis: {th: `CityMETER Transit ${thDay(meta.ring.transit.date)} · รัศมี 1 กม. จากจุดของศูนย์ ระยะเส้นตรง · สถานีเปลี่ยนสายนับตามจำนวนสาย`, en: `CityMETER Transit, ${enDay(meta.ring.transit.date)}; within 1 km of the center’s point, straight line; an interchange counts once per line`},
    when: {th: 'มีสถานีรางอย่างน้อย 1 รายการภายใน 1 กม.', en: 'at least one rail station record within 1 km'},
    next: {th: 'ตรวจทางเดินจากสถานีถึงศูนย์ และจำนวนผู้โดยสารของสถานี', en: 'Check the walk from the station to the center, and the station’s ridership'}},
  N.rules['rail-soon'],
  ACCESS.rules['drive-high'],
  N.rules['road-high'],
  N.rules['junction-high'],
  N.rules['road-up'],
  {id: 'hist-up', lens: 'opportunity', state: 'derived', args: ['label', 'pct', 'label', 'int', 'int', 'label'],
    th: '{0} ในรัศมี 3 กม. เพิ่มขึ้น {1} ({2}: {3} → {4} {5})', en: '{0} within 3 km: up {1} ({2}: {3} → {4} {5})',
    basis: {th: histTh, en: histEn}, when: trendRule(1),
    next: {th: 'ดูกราฟใน «สถานที่รอบศูนย์นี้เปลี่ยนไปอย่างไร» ว่าเพิ่มต่อเนื่องหรือเฉพาะปีล่าสุด', en: 'See the chart in “How the places around this center have changed”: steady, or the latest year only'}},
  {id: 'alloc-new', lens: 'opportunity', state: 'observed', cohort: null, args: ['int', 'label', 'level'],
    th: 'ระเบียนจัดสรรที่ดินในรัศมี 3 กม. ที่ยื่นคำขอ {1}: {0} ระเบียน · {2}', en: 'Land allocation records within 3 km requested {1}: {0} · {2}',
    basis: {th: `ทะเบียนจัดสรรที่ดินใน CityMETER ตามปีของคำขอ (ไฟล์ ${thDay(pmeta.builtOn)}) · รัศมี 3 กม. เส้นตรงจากจุดของศูนย์`, en: `land allocation records in CityMETER by year of request (file of ${enDay(pmeta.builtOn)}); within 3 km of the center’s point, straight line`},
    when: {th: `จำนวนระเบียนใน ${ALLOC_YEARS} ปีล่าสุดอยู่ระดับ 5 จาก 5 (หนึ่งในห้าบนสุด) เทียบกับศูนย์ที่มีข้อมูลนี้`, en: `the count of the latest ${ALLOC_YEARS} years at level 5 of 5 (the top fifth) among the centers with this data`},
    next: {th: 'ระเบียนคือคำขอจัดสรร ไม่ใช่บ้านที่สร้างเสร็จหรือมีคนอยู่ ตรวจโครงการที่เปิดขายและเข้าอยู่จริง', en: 'A record is a request to subdivide, not homes built or lived in: check which projects sell and fill'}},
  N.rules['road-soon'],
  WENT.rules['rival-went'],
  {id: 'lao-high', lens: 'opportunity', state: 'observed', cohort: null, args: ['label', 'int', 'level'],
    th: 'รายได้ต่อหัวของ{0} {1} บาท ปีงบ 2567 · {2}', en: 'Local government revenue a head in {0}: {1} baht in fiscal 2024 · {2}',
    basis: {th: `รายได้ อปท. ปีงบ 2567 กรมส่งเสริมการปกครองท้องถิ่น ผ่าน production ของ CityMETER (อ่าน ${thDay(meta.asOf)}) · ขอบเขต อปท. ที่ศูนย์ตั้งอยู่`, en: `local government revenue, fiscal 2024, Department of Local Administration, through CityMETER production (read ${enDay(meta.asOf)}); boundary: the local government the center stands in`},
    when: {th: `ระดับเทียบตั้งแต่ ${LAO_HIGH} ใน อปท. ที่มีศูนย์ชุดอ้างอิง`, en: `level ${LAO_HIGH} or more among the local governments that hold reference centers`},
    next: {th: 'เป็นฐานรายได้ของท้องถิ่น ไม่ใช่รายได้ของคน ดูว่ามาจากภาษีที่จัดเก็บเองหรือเงินอุดหนุน', en: 'The local government’s revenue, not people’s income: see how much is its own taxes and how much is grants'}},
  {id: 'dist-pop-up', lens: 'opportunity', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'],
    th: 'คนในทะเบียนของ{0}เพิ่มขึ้น {1} ({2}: {3} → {4} คน)', en: 'Registered population of {0}: up {1} ({2}: {3} → {4})',
    basis: districtBasis, when: trendRule(1),
    next: {th: 'ดูกราฟใน «พื้นที่นี้เปลี่ยนไปอย่างไร» และกลุ่มอายุที่เพิ่ม', en: 'See the chart in “How this area has changed”, and which ages grew'}},
  AHEAD.rules['ahead-up'],
  AHEAD.rules['ahead-work-up'],
  PEERS.rules['peers-few'],
  N.rules['biz-dense'],
  N.rules['biz-up'],
  {id: 'prov-lead', lens: 'opportunity', state: 'derived', args: ['label', 'label'],
    th: '{0}อยู่ใน 10% แรกของ 77 จังหวัด: {1}', en: '{0} is in the first tenth of the 77 provinces: {1}',
    basis: provinceBasis,
    when: {th: 'ตัวเลขที่ไฟล์จังหวัดตั้งให้เป็นตัวนำได้ และอันดับอยู่ใน 10% แรกของจังหวัดที่มีค่า ไม่เกิน 4 ตัว', en: 'figures the province file allows to lead, ranked in the first tenth of the provinces with a value; four at most'},
    next: {th: 'เป็นตัวเลขของทั้งจังหวัด ไม่ใช่ของศูนย์หรือรอบศูนย์ รายได้ครัวเรือนเป็นค่าประมาณจากการสำรวจ สัญญาณกำลังซื้ออื่นเป็นตัวชี้วัดแทน ไม่ใช่รายได้ของลูกค้าหรือยอดขาย', en: 'These describe the whole province, not the center or its surroundings; household income is a survey estimate, the other spending-power signals are proxies, not customers’ income or sales'}},
  INCOME.rules['inc-up'],
  {id: 'prov-up', lens: 'opportunity', state: 'derived', args: ['label', 'label'],
    th: 'ทิศทางของ{0}เทียบปีก่อนอยู่ใน 10% แรกของจังหวัด: {1}', en: 'The direction of {0} against the year before is in the first tenth of the provinces: {1}',
    basis: provinceBasis,
    when: {th: 'ตัวเลขกลุ่ม «ทิศทางเทียบปีก่อน» ที่เป็นร้อยละ มีค่าบวก และอันดับอยู่ใน 10% แรกของจังหวัดที่มีค่า', en: 'percentage figures of “The direction against the year before” that are positive and rank in the first tenth of the provinces with a value'},
    next: {th: 'เป็นการเปลี่ยนแปลงหนึ่งปีของทั้งจังหวัด ดูหลายปีใน Administrative Area ก่อนสรุป', en: 'A one-year change of the whole province: read several years in Administrative Area before concluding'}},
  /* --- obstacles --- */
  {id: 'comp-high', lens: 'obstacle', state: 'observed', cohort: COHORT, args: ['int', 'level'],
    th: 'ศูนย์การค้าและตลาดอื่นในรัศมี 3 กม. {0} แห่ง · {1}', en: '{0} other shopping centers and markets within 3 km · {1}',
    basis: placesBasis(`ทะเบียนศูนย์การค้าของ CityMETER ${thDay(meta.ring.shopping.date)} · สถานที่ค้าปลีกที่นับได้และแหล่งยังระบุว่าเปิด ไม่นับศูนย์นี้เอง`, `CityMETER’s shopping center register, ${enDay(meta.ring.shopping.date)}: countable retail places the source still lists as open, this center aside`),
    when: levelRule(HIGH, 'ศูนย์การค้าและตลาดอื่น', 'other centers and markets'),
    next: {th: 'แยกคู่แข่งโดยตรงออกจากตัวหนุนที่ทำให้ย่านเป็นจุดหมาย ตามประเภท ขนาด และกลุ่มลูกค้าของแต่ละแห่ง', en: 'Tell direct competitors from the places that make the area a destination, by each one’s type, size and customers'}},
  {id: 'res-low', lens: 'obstacle', state: 'modelled', cohort: COHORT, args: ['int', 'level'],
    th: 'คนอยู่ใกล้ในรัศมี 3 กม. ราว {0} คน · {1}', en: 'About {0} people live within 3 km · {1}',
    basis: residentsBasis, when: levelRule(LOW, 'คนอยู่ใกล้', 'people living near'),
    next: {th: 'ตรวจว่าลูกค้าหลักมาจากไหน: คนทำงาน ผู้มาเยือน หรือคนขับรถผ่าน ซึ่งตัวเลขนี้ไม่นับ', en: 'Check where the main customers come from: workers, visitors or passing drivers, whom this figure does not count'}},
  {id: 'work-low', lens: 'obstacle', state: 'observed', cohort: COHORT, args: ['int', 'level'],
    th: 'ที่ทำงานและที่เรียนในรัศมี 3 กม. {0} แห่ง · {1}', en: '{0} places of work and study within 3 km · {1}',
    basis: placesBasis(`ชุดข้อมูล CityMETER หมวดที่ทำงาน สถานศึกษา และสถานพยาบาล ${thDay(wmeta.asOf || meta.asOf)}`, `CityMETER work, education and health datasets, ${enDay(wmeta.asOf || meta.asOf)}`),
    when: levelRule(LOW, 'ที่ทำงานและที่เรียน', 'places of work and study'),
    next: {th: 'ตรวจช่วงกลางวันของวันทำงานในพื้นที่จริง', en: 'Check weekday daytime on site'}},
  {id: 'river', lens: 'obstacle', state: 'derived', args: ['pct0'],
    th: 'คนอยู่ใกล้ในวง 3 กม. แบบเส้นตรง {0} อยู่ฝั่งตรงข้ามแม่น้ำ ต้องมาทางข้าม', en: '{0} of the people within 3 km in a straight line live across a river and come by a crossing',
    basis: {th: `คนในทะเบียนราษฎร ${popMonth} (แบบจำลอง) · แม่น้ำและทางข้ามจาก OpenStreetMap · ไม่นับเรือข้ามฟาก`, en: `registered population of ${popMonthEn} (modelled); rivers and crossings from OpenStreetMap; ferries not counted`},
    when: {th: `คนฝั่งตรงข้ามแม่น้ำตั้งแต่ ${RIVER_SHARE}% ของคนในวง 3 กม. แบบเส้นตรง`, en: `${RIVER_SHARE}% or more of the straight-line residents within 3 km live across a river`},
    next: {th: 'ตรวจสะพานและเวลาเดินทางจริงจากฝั่งตรงข้าม ดูแผนที่ใน «รอบศูนย์นี้»', en: 'Check the bridges and real travel time from the far bank; see the map in “Around this center”'}},
  ACCESS.rules['drive-low'],
  ACCESS.rules['one-way'],
  {id: 'price-low', lens: 'obstacle', state: 'derived', args: ['int', 'label'], ...priceText(PRICE_BOTTOM), basis: priceBasis,
    when: {th: 'ระดับราคารวมต่ำกว่า 20 จาก 100 (ขั้นล่างสุดของ 5 ขั้น) จากราคาอย่างน้อย 2 ด้าน', en: 'an overall price level under 20 of 100 (the bottom of five steps) from two kinds of price or more'},
    next: {th: 'ราคาต่ำอาจแปลว่าต้นทุนพื้นที่ต่ำด้วย ตรวจราคาขายที่ลูกค้าเป้าหมายจ่ายจริง และรูปแบบร้านที่ใช้ปริมาณแทนราคา', en: 'Low prices can also mean low site costs: check what the target customers really pay, and formats that work on volume'}},
  PEERS.rules['peers-many'],
  N.rules['biz-thin'],
  TIGHT.rules.tight,
  /* --- risks --- */
  N.rules.zone,
  SWING.rules['visit-swing'],
  FLOOD.rules['flood-seen'],
  {id: 'hatyai-flood', lens: 'risk', state: 'observed', args: ['label', 'int'],
    th: 'รายงานเหตุน้ำท่วมหาดใหญ่ 24–27 พ.ย. 2568 ใน{0} {1} รายการ', en: 'Reports from the Hat Yai flood of 24–27 Nov 2025 in {0}: {1}',
    basis: {th: `รายงานเหตุของประชาชน Thai PBS / ThaiHelp ผ่าน production ของ CityMETER (อ่าน ${thDay(meta.asOf)}) · ขอบเขตทั้งตำบลที่ศูนย์ตั้งอยู่`, en: `case reports of Thai PBS / ThaiHelp through CityMETER production (read ${enDay(meta.asOf)}); boundary: the whole subdistrict the center stands in`},
    when: {th: 'มีรายงานในตำบลที่ศูนย์ตั้งอยู่', en: 'at least one report in the subdistrict the center stands in'},
    next: {th: 'จำนวนรายงานไม่ใช่จำนวนอาคารที่ท่วม ตรวจระดับน้ำที่ศูนย์ ระบบป้องกัน และประกันภัย', en: 'Reports are not flooded buildings: check the water level at the center, its defences and its insurance'}},
  {id: 'hist-down', lens: 'risk', state: 'derived', args: ['label', 'pct', 'label', 'int', 'int', 'label'],
    th: '{0} ในรัศมี 3 กม. ลดลง {1} ({2}: {3} → {4} {5})', en: '{0} within 3 km: down {1} ({2}: {3} → {4} {5})',
    basis: {th: histTh, en: histEn}, when: trendRule(-1),
    next: {th: 'ดูกราฟใน «สถานที่รอบศูนย์นี้เปลี่ยนไปอย่างไร» ว่าลดต่อเนื่องหรือเฉพาะปีล่าสุด', en: 'See the chart in “How the places around this center have changed”: steady, or the latest year only'}},
  N.rules['road-down'],
  {id: 'dist-pop-down', lens: 'risk', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'],
    th: 'คนในทะเบียนของ{0}ลดลง {1} ({2}: {3} → {4} คน)', en: 'Registered population of {0}: down {1} ({2}: {3} → {4})',
    basis: districtBasis, when: trendRule(-1),
    next: {th: 'ดูกราฟใน «พื้นที่นี้เปลี่ยนไปอย่างไร» และกลุ่มอายุที่ลด', en: 'See the chart in “How this area has changed”, and which ages fell'}},
  {id: 'dist-work-down', lens: 'risk', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'],
    th: 'คนวัย 15–59 ปีในทะเบียนของ{0}ลดลง {1} ({2}: {3} → {4} คน)', en: 'Registered people aged 15–59 in {0}: down {1} ({2}: {3} → {4})',
    basis: districtBasis, when: trendRule(-1),
    next: {th: 'คนวัยทำงานในทะเบียนลดไม่ได้แปลว่าคนทำงานในพื้นที่ลด ตรวจกับจำนวนผู้มีงานทำและที่ทำงานรอบศูนย์', en: 'Fewer registered working-age people does not mean fewer workers here: check against employment and the workplaces around'}},
  AHEAD.rules['ahead-down'],
  AHEAD.rules['ahead-work-down'],
  N.rules['biz-down'],
  N.rules['biz-closed'],
  {id: 'new-centres', lens: 'risk', state: 'observed', args: ['int', 'label', 'int', 'int'],
    th: 'ศูนย์การค้าในรัศมี 5 กม. ที่เปิดตั้งแต่{1}: {0} แห่ง (รู้ปีที่เปิด {2} จาก {3} แห่งในรัศมี)', en: 'Centers within 5 km opened since {1}: {0} (year of opening known for {2} of {3} in the radius)',
    basis: {th: `ทะเบียนศูนย์การค้าของ CityMETER ปีที่เปิด ณ ${thDay(venues.meta.yearOpenedAsOf)} · รัศมี 5 กม. เส้นตรงจากจุดของศูนย์ ไม่นับศูนย์นี้เอง`, en: `CityMETER’s shopping center register, year opened as of ${enDay(venues.meta.yearOpenedAsOf)}; within 5 km of the center’s point, straight line, this center aside`},
    when: {th: `มีศูนย์ที่เปิดใน ${NEW_YEARS} ปีล่าสุดอย่างน้อย 1 แห่งในรัศมี 5 กม.`, en: `at least one center opened in the latest ${NEW_YEARS} years within 5 km`},
    next: {th: 'ทะเบียนยังไม่รู้ปีที่เปิดของทุกแห่ง จำนวนจริงอาจมากกว่านี้ ตรวจขนาดและกลุ่มลูกค้าของศูนย์ใหม่', en: 'The register does not know every opening year, so there may be more: check the size and customers of the new centers'}},
  {id: 'planned', lens: 'risk', state: 'observed', args: ['int', 'label'],
    th: 'มีโครงการศูนย์การค้าที่ทะเบียนระบุว่ากำลังจะเปิดในรัศมี 5 กม. {0} แห่ง: {1}', en: '{0} planned shopping center project(s) in the register within 5 km: {1}',
    basis: {th: `ทะเบียนศูนย์การค้าของ CityMETER ${thDay(venues.meta.asOf)} สถานะกำลังจะเปิด · รัศมี 5 กม. เส้นตรงจากจุดของศูนย์`, en: `CityMETER’s shopping center register, ${enDay(venues.meta.asOf)}, status planned; within 5 km of the center’s point, straight line`},
    when: {th: 'มีสถานที่สถานะกำลังจะเปิดที่มีพิกัดอย่างน้อย 1 แห่งในรัศมี 5 กม.', en: 'at least one located place with the status planned within 5 km'},
    next: {th: 'แผนโครงการไม่เท่ากับเปิดจริง ตรวจสถานะก่อสร้าง กำหนดเปิด และขนาดของโครงการ · ทะเบียนมีโครงการที่กำลังจะเปิดเพียงไม่กี่แห่ง การไม่พบจึงไม่ได้แปลว่าไม่มี', en: 'A plan is not an opening: check construction, the opening date and the size; the register holds only a few planned projects, so finding none does not mean there are none'}},
  INCOME.rules['inc-down'],
  {id: 'prov-down', lens: 'risk', state: 'derived', args: ['label', 'label'],
    th: 'ทิศทางของ{0}เทียบปีก่อนอยู่ใน 10% ท้ายของจังหวัด: {1}', en: 'The direction of {0} against the year before is in the last tenth of the provinces: {1}',
    basis: provinceBasis,
    when: {th: 'ตัวเลขกลุ่ม «ทิศทางเทียบปีก่อน» ที่เป็นร้อยละ มีค่าลบ และอันดับอยู่ใน 10% ท้ายของจังหวัดที่มีค่า', en: 'percentage figures of “The direction against the year before” that are negative and rank in the last tenth of the provinces with a value'},
    next: {th: 'เป็นการเปลี่ยนแปลงหนึ่งปีของทั้งจังหวัด ดูหลายปีใน Administrative Area ก่อนสรุป', en: 'A one-year change of the whole province: read several years in Administrative Area before concluding'}},
];
const RULE = Object.fromEntries(RULES.map(r => [r.id, r]));

/* ---------- province lists (one per province) ---------- */
const figText = (m, v, lang) => {
  const k = {int: 0, d1: 1, d2: 2, pct: 1, spct: 1, spct2: 2, sd1: 1}[m.fmt] ?? 0;
  const body = Math.abs(v).toLocaleString(lang === 'en' ? 'en-US' : 'th-TH', {minimumFractionDigits: k, maximumFractionDigits: k});
  return `${v < 0 ? '−' : ['spct', 'spct2', 'sd1'].includes(m.fmt) ? '+' : ''}${body}${(lang === 'en' ? m.unitEn : m.unit) === '%' ? '%' : ''}`;
};
const provinceCards = new Map();
const provinceLabel = (code, names) => label(`p:${code}`, code === 'BKK' ? names.th : `จังหวัด${names.th}`, code === 'BKK' ? names.en : `${names.en} Province`);
function provinceOf(code, names) {
  if (provinceCards.has(code)) return provinceCards.get(code);
  const out = [];
  const row = figures.provinces[code], name = provinceLabel(code, names);
  if (row) {
    const leads = provinceLeads(figures, code, {max: 4});
    if (leads.length) {
      out.push(['prov-lead', name, label(`pl:${code}`,
        leads.map(({m, v}) => `${m.short?.th || m.th} อันดับ ${v[2]}`).join(' · '),
        leads.map(({m, v}) => `${m.short?.en || m.en} rank ${v[2]}`).join(' · '))]);
    }
    const trend = figures.measures.filter(m => m.group === 'trend' && m.unit === '%').map(m => ({m, v: row[m.id]})).filter(x => Array.isArray(x.v));
    const up = trend.filter(({v}) => v[0] > 0 && v[2] / v[3] <= TENTH).sort((a, b) => a.v[2] / a.v[3] - b.v[2] / b.v[3]);
    const down = trend.filter(({v}) => v[0] < 0 && (v[3] - v[2] + 1) / v[3] <= TENTH).sort((a, b) => b.v[2] / b.v[3] - a.v[2] / a.v[3]);
    const list = (xs, lang) => xs.map(({m, v}) => `${lang === 'en' ? m.en : m.th} ${figText(m, v[0], lang)} (${lang === 'en' ? m.periodEn : m.period} · ${lang === 'en' ? `rank ${v[2]} of ${v[3]}` : `อันดับ ${v[2]} จาก ${v[3]}`})`).join(' · ');
    if (up.length) out.push(['prov-up', name, label(`pu:${code}`, list(up, 'th'), list(up, 'en'))]);
    if (down.length) out.push(['prov-down', name, label(`pd:${code}`, list(down, 'th'), list(down, 'en'))]);
  }
  out.push(...INCOME.cardsOf(code, name), ...TIGHT.cardsOf(code, name), ...SWING.cardsOf(code, name));
  provinceCards.set(code, out);
  return out;
}

/* ---------- district direction (one per district) ---------- */
const districtCards = new Map();
const districtLabel = (code, dcode, names) => label(`d:${code}/D/${dcode}`, `${code === 'BKK' ? 'เขต' : 'อำเภอ'}${names.th}`, names.en ? `${names.en} District` : null);
function districtOf(code, dcode, names) {
  const at = `${code}/D/${dcode}`;
  if (districtCards.has(at)) return districtCards.get(at);
  const out = [];
  const pack = packOf(code);
  const name = districtLabel(code, dcode, names);
  for (const [measure, upRule, downRule] of [['population', 'dist-pop-up', 'dist-pop-down'], ['population-age-15-59', null, 'dist-work-down']]) {
    const doc = pack ? trendFromPack(pack, measure) : null;
    if (!doc?.areas?.[at]) continue;
    const d = direction(doc, at);
    if (!Number.isFinite(d.pct) || (d.state !== 'up' && d.state !== 'down')) continue;
    const rule = d.state === 'up' ? upRule : downRule;
    if (rule) out.push([rule, name, round1(Math.abs(d.pct)), months12(d), Math.round(d.base.value), Math.round(d.latest.value)]);
  }
  districtCards.set(at, out);
  return out;
}

/* ---------- one centre ---------- */
const rows = venues.rows.filter(r => L.inLocaleSet(r) && r.located);
const planned = venues.rows.filter(r => r.status === 'planned' && r.located && Number.isFinite(r.lat) && Number.isFinite(r.lon));
const thisYear = Number(String(venues.meta.yearOpenedAsOf).slice(0, 4));

// land allocation: the count of the latest years, ranked among the centres with the series (mid-rank, as the page's levels)
const allocEnd = Number(pmeta.series.allocations.end || thisYear - 1);
const allocYears = Array.from({length: ALLOC_YEARS}, (_, k) => String(allocEnd - ALLOC_YEARS + 1 + k));
const allocOf = id => { const e = placeEntry(id, RADIUS)?.allocations; return e ? allocYears.reduce((s, y) => s + (e.y?.[y] || 0), 0) : null; };
const allocAll = rows.map(r => allocOf(r.id)).filter(v => v != null);
const midRank = v => { const below = allocAll.filter(x => x < v).length, same = allocAll.filter(x => x === v).length; return 100 * (below + same / 2) / allocAll.length; };
const allocSpan = label('ay', `ปี ${Number(allocYears[0]) + 543}–${Number(allocYears.at(-1)) + 543}`, `${allocYears[0]}–${allocYears.at(-1)}`);
RULES.find(r => r.id === 'alloc-new').cohort = {th: ` ${allocAll.length} ศูนย์ที่มีข้อมูลนี้`, en: `the ${allocAll.length} centers with this data`};
const newFrom = thisYear - NEW_YEARS + 1;
const newSince = label('ny', `ปี ${newFrom + 543}`, String(newFrom));

const places = {};
const count = {};
for (const row of rows) {
  const id = row.id;
  await L.loadLocaleFacts(id, {shards: meta.shards, fetchImpl}).catch(() => null);
  const facts = L.cachedLocaleFacts(id, meta.shards);
  if (!facts?.ring) continue;
  await Promise.all([L.loadResidents(id, {fetchImpl}), L.loadVisitors(id, {fetchImpl}), L.loadWork(id, {fetchImpl}), L.loadCrossing(id, {fetchImpl})].map(p => p.catch(() => null)));
  const res = L.cachedResidents(id), vis = L.cachedVisitors(id), wk = L.cachedWork(id);
  const cards = [];
  const glance = Object.fromEntries(L.glanceModel(meta, row, facts, {residents: res, residentsMeta: rmeta, visitors: vis, visitorsMeta: vmeta, work: wk, workMeta: wmeta}).map(g => [g.key, g]));
  const lv = g => (g && g.p != null && g.count > 0 ? L.levelOf(g.p, g.count) : 0);
  const p1 = g => round1(g.p);

  // opportunities
  if (lv(glance.residents) === HIGH) cards.push(['res-high', about(glance.residents.count), p1(glance.residents)]);
  if (lv(glance.work) === HIGH) cards.push(['work-high', glance.work.count, p1(glance.work)]);
  if (lv(glance.visitors) === HIGH) cards.push(['vis-high', glance.visitors.count, p1(glance.visitors)]);
  const ring = L.ringRows(meta, facts, row);
  for (const r of L.ahaRows(ring.filter(x => DEMAND_GROUPS.includes(x.group) && x.id !== 'transit' && x.p >= SET_HIGH), {limit: 3})) {
    cards.push(['set-high', label(`ds:${r.id}`, r.name, r.nameEn), r.count, label(`du:${r.id}`, r.unit, r.unitEn), round1(r.p),
      label(`db:${r.id}`, `${r.source} ${thDay(r.date)}`, `${meta.ring[r.id].source?.[1] || r.source}, ${enDay(r.date)}`)]);
  }
  const price = priceAt(profileOf(id), RADIUS);
  const readings = price?.lv != null && (price.step === PRICE_TOP || price.step === PRICE_BOTTOM)
    ? Object.entries(price.readings).sort((a, b) => (price.step === PRICE_TOP ? b[1][2] - a[1][2] : a[1][2] - b[1][2])).slice(0, 3).map(([k, x]) => readingWords(k, x)) : [];
  const priceCard = rule => [rule, Math.round(price.lv), label(`pr:${id}`, readings.map(([l, v]) => `${l[0]} ${v[0]}`).join(' · '), readings.map(([l, v]) => `${l[1].toLowerCase()} ${v[1]}`).join(' · '))];
  if (readings.length && price.step === PRICE_TOP) cards.push(priceCard('price-high'));
  const around = N.cardsAt(id), pick = (...ids) => around.filter(c => ids.includes(c[0]));
  const rail = facts.ring.transit;
  if (rail?.n?.[0] > 0) cards.push(['rail-near', rail.n[0], Math.round((rail.near ?? 0) / 10) * 10]);
  const access = ACCESS.cardsAt(id, thisCentre);
  cards.push(...pick('rail-soon'), ...access.filter(c => c[0] === 'drive-high'), ...pick('road-high'), ...pick('junction-high'), ...pick('road-up'));
  const entry = placeEntry(id, RADIUS);
  const history = [];
  if (entry) {
    for (const view of HISTORY) {
      if (view.startsWith('students') && entry.bkk && entry.bkk !== 'none') continue;   // the student source has no Bangkok school
      const doc = placeDoc(entry, pmeta, view, id);
      if (!doc) continue;
      let d = direction(doc, id, {chip: '5y'});
      if (d.state === 'insufficient' && d.reason === 'window') d = direction(doc, id, {chip: 'all'});
      if (!Number.isFinite(d.pct) || (d.state !== 'up' && d.state !== 'down')) continue;
      if (Math.round(d.base.value) === Math.round(d.latest.value)) continue;   // too small to say in whole numbers
      const s = pmeta.series[view];
      if (d.grain === 'year') {   // the same number of places report at both ends, or the change may be the coverage's
        const n = y => entry[view].n?.[Number(y) - Number(s.start)];
        if (!(n(d.base.start) > 0) || n(d.base.start) !== n(d.latest.end)) continue;
      }
      history.push([d.state === 'up' ? 'hist-up' : 'hist-down', label(`hs:${view}`, s.th, s.en), round1(Math.abs(d.pct)),
        d.grain === 'month' ? (d.stock ? months12(d) : sum12(d)) : span(d.base.start, d.latest.end, YEAR_WORD[view]), Math.round(d.base.value), Math.round(d.latest.value), label(`hu:${view}`, s.unit, s.unitEn)]);
    }
  }
  cards.push(...history.filter(c => c[0] === 'hist-up'));
  const alloc = allocOf(id);
  if (alloc > 0 && L.levelOf(midRank(alloc), alloc) === HIGH) cards.push(['alloc-new', alloc, allocSpan, round1(midRank(alloc))]);
  const units = facts.units || {};
  cards.push(...pick('road-soon'), ...WENT.cardsAt(r => { const m = km([row.lon, row.lat], [r.lon, r.lat]); return m > 60 && m <= RADIUS ? m : null; }));
  const lao = facts.area?.municipality?.municipality?.medianPerCapita;
  if (lao && units.municipality && lao[4]) {
    laoN.add(lao[4]);
    if (lao[3] >= LAO_HIGH) cards.push(['lao-high', label(`mu:${units.municipality[1]}`, units.municipality[2], units.municipality[3] || null), Math.round(lao[0]), lao[3]]);
  }
  const district = row.districtCode && units.district ? districtOf(row.provinceCode, row.districtCode, {th: units.district[2], en: units.district[3]}) : [];
  const ahead = row.districtCode && units.district ? AHEAD.cardsOf(`${row.provinceCode}/D/${row.districtCode}`, districtLabel(row.provinceCode, row.districtCode, {th: units.district[2], en: units.district[3]})) : [];
  const peers = row.districtCode && units.district ? PEERS.cardsOf(`${row.provinceCode}/D/${row.districtCode}`, districtLabel(row.provinceCode, row.districtCode, {th: units.district[2], en: units.district[3]})) : [];
  const firms = row.districtCode && units.district ? N.cardsOf(row.districtCode, districtLabel(row.provinceCode, row.districtCode, {th: units.district[2], en: units.district[3]})) : [];
  cards.push(...district.filter(c => c[0] === 'dist-pop-up'), ...ahead.filter(c => c[0].endsWith('-up')), ...peers.filter(c => c[0] === 'peers-few'), ...firms.filter(c => c[0] === 'biz-dense' || c[0] === 'biz-up'));
  const province = units.province ? provinceOf(row.provinceCode, {th: units.province[2], en: units.province[3]}) : [];
  cards.push(...province.filter(c => c[0] === 'prov-lead'), ...province.filter(c => c[0] === 'inc-up'), ...province.filter(c => c[0] === 'prov-up'));

  // obstacles
  if (lv(glance.shopping) === HIGH) cards.push(['comp-high', glance.shopping.count, p1(glance.shopping)]);
  if (lv(glance.residents) === LOW) cards.push(['res-low', about(glance.residents.count), p1(glance.residents)]);
  if (lv(glance.work) === LOW) cards.push(['work-low', glance.work.count, p1(glance.work)]);
  const across = res?.cross?.a?.[RI];
  if (across >= RIVER_SHARE) cards.push(['river', Math.round(across)]);
  cards.push(...access.filter(c => c[0] !== 'drive-high'));
  if (readings.length && price.step === PRICE_BOTTOM && Math.round(price.lv) < 20) cards.push(priceCard('price-low'));   // the number on the card stays under its own bound
  cards.push(...peers.filter(c => c[0] === 'peers-many'), ...firms.filter(c => c[0] === 'biz-thin'), ...province.filter(c => c[0] === 'tight'));

  // risks
  cards.push(...pick('zone'), ...((ring.find(x => x.id === 'hotel')?.p ?? 0) >= STAY_HIGH ? province.filter(c => c[0] === 'visit-swing') : []));
  const sub = units.subdistrict ? label(`s:${units.subdistrict[1]}`, `${row.provinceCode === 'BKK' ? 'แขวง' : 'ตำบล'}${units.subdistrict[2]}`, units.subdistrict[3] ? `${units.subdistrict[3]} Subdistrict` : null) : null;
  const reports = facts.area?.hatyaiflood?.subdistrict?.caseCount?.[0], unit = admin.units[admin.venues[id]];
  cards.push(...FLOOD.cardsOfPlace([[unit?.[0], () => unitLabel(unit)],
    [row.districtCode && units.district ? `${row.provinceCode}/D/${row.districtCode}` : '', () => districtLabel(row.provinceCode, row.districtCode, {th: units.district[2], en: units.district[3]})],
    [units.province ? row.provinceCode : '', () => provinceLabel(row.provinceCode, {th: units.province[2], en: units.province[3]})]]));
  if (sub && reports > 0) cards.push(['hatyai-flood', sub, reports]);
  cards.push(...history.filter(c => c[0] === 'hist-down'), ...pick('road-down'));
  cards.push(...district.filter(c => c[0] !== 'dist-pop-up'), ...ahead.filter(c => c[0].endsWith('-down')), ...firms.filter(c => c[0] === 'biz-down' || c[0] === 'biz-closed'));
  const wide = placeEntry(id, WIDE)?.['centres-opened'];
  if (wide) {
    const n = Object.entries(wide.y || {}).reduce((s, [y, k]) => s + (Number(y) >= newFrom ? k : 0), 0);
    if (n > 0) cards.push(['new-centres', n, newSince, wide.known, wide.of]);
  }
  const near = planned.filter(p => p.id !== id && km([row.lon, row.lat], [p.lon, p.lat]) <= WIDE);
  if (near.length) cards.push(['planned', near.length, label(`pc:${near.map(p => p.id).join('+')}`, near.map(p => p.name).join(' · '), near.map(p => p.nameEn || p.name).join(' · '))]);
  cards.push(...province.filter(c => c[0] === 'inc-down'), ...province.filter(c => c[0] === 'prov-down'));

  places[id] = cards;
  for (const c of cards) count[c[0]] = (count[c[0]] || 0) + 1;
}

if (laoN.size !== 1) throw new Error(`local revenue: ${[...laoN].join(', ')} cohorts`);
RULE['lao-high'].cohort = {th: ` ${[...laoN][0]} อปท. ที่มีศูนย์ชุดอ้างอิง`, en: `the ${[...laoN][0]} local governments that hold reference centers`};

/* ---------- write ---------- */
const packFiles = fs.readdirSync(path.join(ADMIN, 'data/trend/population-pack')).filter(f => f.endsWith('.json')).sort();
const doc = {
  schema: 'citymeter-lens-cards/1',
  builtOn,
  target: 'venue',
  reader: {
    th: 'อ่านจากมุมของกิจการค้าปลีกและบริการที่ตั้งอยู่หรือจะตั้งในศูนย์นี้ และผู้บริหารศูนย์ ซึ่งพึ่งคนที่อยู่ ทำงาน เรียน และมาเยือนรอบศูนย์ · ธุรกิจต่างประเภทอาจอ่านหลักฐานเดียวกันต่างกัน',
    en: 'Read for retail and service businesses in or coming to this center, and for the center’s management, who depend on the people who live, work, study and visit around it; another kind of business may read the same evidence differently'},
  rule: {
    th: 'แต่ละข้อคือข้อเท็จจริงหนึ่งข้อจากชุดข้อมูลหนึ่งของ CityMETER (ของหน้านี้หรือเดโมอื่น) จัดเข้ามุมมองด้วยเกณฑ์คงที่ที่เขียนไว้ใต้ข้อ · ไม่มีคะแนน ไม่มีน้ำหนัก ไม่ใช่ความน่าจะเป็น และไม่นำข้อมาบวกกัน · การจัดเข้ามุมมองเป็นข้อสรุปของ CityMETER (Inference) ไม่ใช่คำตัดสินของแหล่งข้อมูล · ข้อมูลที่ไม่มีไม่ถูกนับเป็นอุปสรรคหรือความเสี่ยง · ไม่พบข้อในมุมมองใดไม่ได้แปลว่าไม่มี',
    en: 'Each card is one fact of one CityMETER dataset (this page’s or another demo’s), filed under a lens by the fixed rule written under it. No score, no weight, no probability, and cards are never added up. Filing a fact under a lens is CityMETER’s inference, not the source’s verdict. Missing data is never counted as an obstacle or a risk; a lens without cards does not mean there are none'},
  line: {
    th: `CityMETER Shopping Center · «รอบศูนย์นี้» สถานที่รอบศูนย์ ถนนและการเข้าถึงทางถนน รถไฟฟ้า เขตเวนคืน ธุรกิจ ทะเบียนราษฎรและประมาณการของอำเภอ น้ำท่วมจากดาวเทียม รายได้และรายจ่ายครัวเรือน และตัวเลขจังหวัด · ไฟล์ ${thDay(builtOn)} · แหล่ง วันที่ และขอบเขตของแต่ละข้ออยู่ในข้อนั้น`,
    en: `CityMETER Shopping Center · “Around this center”, the places around, roads and access by road, rail, expropriation, the district’s firms, civil registration and projection, flooding seen by satellite, household income and spending, and the province figures · file of ${enDay(builtOn)} · each card carries its own source, date and boundary`},
  lenses: LENSES,
  states: STATES,
  rules: RULES,
  labels: Object.fromEntries(Object.keys(labels).sort().map(k => [k, labels[k]])),
  places: Object.fromEntries(Object.keys(places).sort().map(k => [k, places[k]])),
  counts: {centres: Object.keys(places).length, withCards: Object.values(places).filter(c => c.length).length, cards: Object.values(places).reduce((s, c) => s + c.length, 0), byRule: Object.fromEntries(RULES.map(r => [r.id, count[r.id] || 0]))},
  source: {
    leftOut,                         // sources two rounds late before the next round, and the figures no card ranks by
    locale: meta.release?.id || null, reference: meta.reference?.release || null, residents: rmeta.release, crossing: cmeta.release,
    placeHistory: pmeta.builtOn, venuesAsOf: venues.meta.asOf, yearOpenedAsOf: venues.meta.yearOpenedAsOf,
    provinceFigures: {builtOn: figures.builtOn, sha256: sha(figuresFile)},
    visitsByYear: SWING.source, coming: WENT.source,
    projection: AHEAD.source, market: PEERS.source, householdIncome: INCOME.source, householdSpending: TIGHT.source, floodHistory: FLOOD.source, adminUnits: sha('data/admin-units.json'),
    profile: prmeta.builtOn, nearby: {builtOn: nearby.builtOn, sha256: sha('data/nearby-proxies.json')}, access: {...ACCESS.source, attribution: nearby.access.attribution, license: nearby.access.license},
    populationPacks: {files: packFiles.length, sha256: crypto.createHash('sha256').update(packFiles.map(f => `${f}:${sha(path.join(ADMIN, 'data/trend/population-pack', f))}`).join('\n')).digest('hex')},
  },
};
for (const cards of Object.values(doc.places)) for (const c of cards) if (!RULE[c[0]] || c.length - 1 !== RULE[c[0]].args.length) throw new Error(`card ${c[0]}: ${c.length - 1} values`);
const text = `${JSON.stringify(doc)}\n`;
if (CHECK) {
  if (text !== prior) { console.error('data/lens-cards.json: differs from a fresh build'); process.exit(1); }
  console.log('data/lens-cards.json: same');
} else {
  fs.writeFileSync(OUT, text);
  console.log(`data/lens-cards.json: ${doc.counts.centres} centres, ${doc.counts.withCards} with cards, ${doc.counts.cards} cards, ${text.length} bytes`);
  console.log(JSON.stringify(doc.counts.byRule));
}
