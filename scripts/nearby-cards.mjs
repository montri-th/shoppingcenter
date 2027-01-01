/**
 * The evidence cards both demos read the same way. `nearbyRules`: from data/nearby-proxies.json — roads and their traffic, rail and roads being built, land still
 * under an expropriation decree, and the firms of the district (Shopping Center 0.25.0 and Commercial District 0.19.0 ·
 * plan VP-07; this file is the same bytes in both). Only the two builders (scripts/build-lens-cards.mjs) import it: they
 * place these rules among their own and add the cards of each place in the lenses' order.
 *
 * `words` are the demo's: `th`/`en` the place's noun, `reach` the distance phrases, `basis` how a distance is measured,
 * `inZone` the words for a drafted zone that holds the place, `districts` the cohort of its districts. `aheadRules`: the
 * district's registered people five Decembers ahead, from Administrative Area's published projection and its tested band.
 * `peerRules`: what the district holds fewer or more of than the districts most like it, from Administrative Area's market
 * packs (data/market, `citymeter-market/1`). `incomeRules`: where the province's average household income has gone since the
 * first survey round it holds. `floodRules`: the years satellites saw flooding over an area (both read from Administrative
 * Area's files; since Shopping Center 0.26.0, Commercial District 0.20.0 and Administrative Area 0.15.0). Since Shopping Center
 * 0.27.0, Commercial District 0.21.0 and Administrative Area 0.17.0: `tightRules`, household spending against income;
 * `accessRules`, how much of the 3 km circle can drive to the place (CityMETER Road Accessibility); `livingRules`, how close
 * together the people of an area live (CityMETER Resident, Administrative Area only). Since Shopping Center 0.29.0, Commercial
 * District 0.25.0 and Administrative Area 0.19.0: `swingRules`, a province that lives on people who come and how far that fell once;
 * `wentRules`, the big shops close by that closed or gave a day of closing (Administrative Area's data/market/coming.json).
 */
export const NEARBY_SCHEMA = 'citymeter-nearby-proxies/1';
const MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** “30 พ.ย. 2569” · “พ.ย. 2569” · “2569” from an ISO date, month or year. */
export const dayTh = iso => { const [y, m, d] = String(iso || '').split('-'); return [d && Number(d), m && MONTHS_TH[m - 1], y && Number(y) + 543].filter(Boolean).join(' '); };
export const dayEn = iso => { const [y, m, d] = String(iso || '').split('-'); return [d && Number(d), m && MONTHS_EN[m - 1], y].filter(Boolean).join(' '); };
const round1 = x => Math.round(x * 10) / 10;
const HIGH = 80, LOW = 20;            // the top and the bottom fifth of the cohort
const MAX_ROADS = 3, MAX_SOON = 2;
/** Two counts that differ by more than counts of this size swing on their own (1.96 × the square root of their sum). */
export const beyondNoise = (a, b) => Math.abs(a - b) > 1.96 * Math.sqrt(a + b);

export function nearbyRules(doc, {label, words}) {
  if (doc?.schema !== NEARBY_SCHEMA || !Number.isFinite(doc.road?.junctions?.located) || !doc.firms?.vatOn) throw new Error('nearby proxies: schema, or a file of an earlier build');
  const W = words, R = doc.road, F = doc.firms;
  const num = v => Number(v).toLocaleString('en-US');
  const years = ([a, b], th) => (th ? `${a + 543}–${b + 543}` : `${a}–${b}`);
  const pct1 = x => `${(Math.round(Math.abs(x) * 1000) / 10).toFixed(1)}%`;
  const roadOn = {th: dayTh(R.asOf), en: dayEn(R.asOf)}, landOn = {th: dayTh(doc.land.asOf), en: dayEn(doc.land.asOf)};
  const districtWords = {th: 'ขอบเขตอำเภอหรือเขตที่ตั้ง', en: 'boundary: the district it stands in'};
  const newTh = `12 เดือนถึง ${dayTh(F.windows.new.latest[1])} เทียบ 12 เดือนก่อนหน้า`, newEn = `the 12 months to ${dayEn(F.windows.new.latest[1])} against the 12 before`;
  const outTh = `12 เดือนถึง ${dayTh(F.windows.dissolved.latest[1])} เทียบ 12 เดือนก่อนหน้า`, outEn = `the 12 months to ${dayEn(F.windows.dissolved.latest[1])} against the 12 before`;
  const firmBasis = {th: `ทะเบียนนิติบุคคล กรมพัฒนาธุรกิจการค้า ผ่าน CityMETER Company (${dayTh(F.built)}) · นับตามที่ตั้งสำนักงานใหญ่ · ${districtWords.th}`, en: `juristic person register, Department of Business Development, through CityMETER Company (${dayEn(F.built)}); counted where the head office is; ${districtWords.en}`};
  const firmWhen = {th: `เปลี่ยนเกิน ${F.flatPct}% และต่างกันเกินความแกว่งตามปกติของจำนวนนับขนาดนี้ (เกิน 1.96 เท่าของรากที่สองของผลรวมสองช่วง)`, en: `a change of more than ${F.flatPct}%, and larger than counts of this size swing on their own (over 1.96 times the square root of the two periods’ sum)`};
  const levels = Object.values(doc.districts).map(d => d.e?.[1]).filter(Number.isFinite);
  const midRank = v => { const below = levels.filter(x => x < v).length, same = levels.filter(x => x === v).length; return round1((100 * (below + same / 2)) / levels.length); };
  const cohort = {th: ` ${num(levels.length)} ${W.districts.th}`, en: `the ${num(levels.length)} ${W.districts.en}`};
  const vatBasis = {th: `ทะเบียนผู้ประกอบการภาษีมูลค่าเพิ่ม กรมสรรพากร ณ ${dayTh(F.vatOn)} ผ่าน CityMETER Company ÷ ทะเบียนราษฎร กรมการปกครอง ${dayTh(F.peopleMonth)} · สำนักงานใหญ่และสาขานับแยกแห่ง · ${districtWords.th}`, en: `VAT register, Revenue Department, on ${dayEn(F.vatOn)} through CityMETER Company ÷ civil register, Department of Provincial Administration, ${dayEn(F.peopleMonth)}; head offices and branches each count; ${districtWords.en}`};
  const vatText = {th: 'สถานประกอบการในทะเบียน VAT ของ{0} {1} แห่ง หรือ {2} แห่งต่อคนในทะเบียนพันคน · {3}', en: 'Establishments in the VAT register in {0}: {1}, or {2} per 1,000 registered people · {3}'};
  const vatWhen = (top) => ({th: `จำนวนต่อคนพันคนอยู่ในหนึ่งในห้า${top ? 'บนสุด' : 'ล่างสุด'}ของ ${num(levels.length)} ${W.districts.th}`, en: `the number per 1,000 people is in the ${top ? 'top' : 'bottom'} fifth of the ${num(levels.length)} ${W.districts.en}`});
  const trafficBasis = {th: `ช่วงที่นับ {4} · ยอดนับของกรมทางหลวงที่จุดเดิมของช่วงนั้น ปี 2560–2568 ผ่าน CityMETER Land Expropriation (${landOn.th}) · ไม่รวมจักรยานยนต์ · ${W.basis.th}`, en: `counted on {4}: Department of Highways counts at the same point of the section, 2017–2025, through CityMETER Land Expropriation (${landOn.en}); motorcycles not included; ${W.basis.en}`};
  const trafficText = up => ({th: `รถบน {0} ${W.reach.road.th} ${up ? 'เพิ่มขึ้น' : 'ลดลง'} {1} (เฉลี่ยปี ${years(R.doh.base, true)}: {2} → เฉลี่ยปี ${years(R.doh.last, true)}: {3} คันต่อวัน)`, en: `Traffic on {0}, ${W.reach.road.en}: ${up ? 'up' : 'down'} {1} (mean of ${years(R.doh.base)}: {2} → mean of ${years(R.doh.last)}: {3} vehicles a day)`});
  const trafficWhen = up => { const x = up ? R.doh.topFifth - 1 : 1 - R.doh.bottomFifth; return {
    th: `ค่าเฉลี่ยสองปีล่าสุดเทียบสองปีก่อนโควิดอยู่ในหนึ่งในห้า${up ? 'บนสุด' : 'ล่างสุด'}ของ ${num(R.doh.sections)} ช่วงที่นับครบทั้งสี่ปี (${up ? 'เพิ่ม' : 'ลด'}ตั้งแต่ ${pct1(x)}) และปีล่าสุดนับได้ตั้งแต่ ${num(R.busy)} คันต่อวัน · อ่านจากถนนที่รถมากที่สุดในระยะ`,
    en: `the mean of the latest two years against the two before Covid is in the ${up ? 'top' : 'bottom'} fifth of the ${num(R.doh.sections)} sections counted in all four (${up ? 'up' : 'down'} by ${pct1(x)} or more), and the latest year counts ${num(R.busy)} vehicles a day or more; read from the busiest road in reach`}; };

  const rules = {
    'rail-soon': {id: 'rail-soon', lens: 'opportunity', state: 'observed', args: ['label', 'int', 'label', 'label'],
      th: `สถานีของ{0}ที่กำลังสร้าง ${W.reach.rail.th} {1} สถานี ใกล้สุด{2} · {3}`, en: `Stations of the {0} being built ${W.reach.rail.en}: {1}, the nearest {2} away · {3}`,
      basis: {th: `CityMETER Transit ${dayTh(doc.rail.asOf)} จากรายงานความคืบหน้าของโครงการ · ${W.basis.th}`, en: `CityMETER Transit, ${dayEn(doc.rail.asOf)}, from the project’s own progress reports; ${W.basis.en}`},
      when: {th: `มีสถานีของสายที่กำลังก่อสร้าง ${W.reach.rail.th}`, en: `a station of a line under construction ${W.reach.rail.en}`},
      next: {th: `เป้าหมายคือกำหนดของโครงการ ไม่ใช่วันเปิดให้บริการ ตรวจตำแหน่งทางขึ้นลง และผลของงานก่อสร้างต่อทางเข้า${W.th}ระหว่างนี้`, en: `The target is the project’s, not an opening date: check where the entrances will be, and what the works do to access until then`}},
    'road-high': {id: 'road-high', lens: 'opportunity', state: 'observed', args: ['list', 'label'],
      th: `ถนนที่นับรถได้ตั้งแต่ ${num(R.high)} คันต่อวัน ${W.reach.road.th}: {0}`, en: `Roads counted at ${num(R.high)} vehicles a day or more, ${W.reach.road.en}: {0}`,
      basis: {th: `ช่วงที่นับ {1} · ยอดนับของหน่วยงาน ผ่าน CityMETER Road ${roadOn.th} · กรมทางหลวง (ทล.) ปี ${R.doh.year + 543} ที่จุดนับของช่วงถนนนั้น ไม่รวมจักรยานยนต์ · กรมทางหลวงชนบท (ทช.) ตารางปีงบ ${R.drr.fiscalYear + 543} ยอดรายสาย รวมจักรยานยนต์ · สองหน่วยงานเทียบกันไม่ได้ · ${W.basis.th}`,
        en: `counted on {1}: the agencies’ counts through CityMETER Road, ${roadOn.en}: Department of Highways, ${R.doh.year}, at the section’s counting point, motorcycles not included; Department of Rural Roads, fiscal ${R.drr.fiscalYear} table, one count a road, motorcycles included; the two are not comparable; ${W.basis.en}`},
      when: {th: `ยอดนับตั้งแต่ ${num(R.high)} คันต่อวัน (ชั้นสูงสุดของ CityMETER Road) ${W.reach.road.th} · ไม่เกิน ${MAX_ROADS} สาย · ไม่ใช้ค่าประมาณ`, en: `a count of ${num(R.high)} vehicles a day or more (CityMETER Road’s top level) ${W.reach.road.en}; ${MAX_ROADS} roads at most; estimates are never used`},
      next: {th: 'รถที่ผ่านไม่ใช่ลูกค้า ตรวจฝั่งขาเข้าและขาออก จุดกลับรถ ทางเข้า และรถที่ใช้ทางหลักหรือทางยกระดับโดยไม่แวะ', en: 'Passing vehicles are not customers: check the inbound and outbound sides, the U-turns, the access, and the traffic that stays on a main or elevated carriageway'}},
    'junction-high': {id: 'junction-high', lens: 'opportunity', state: 'observed', args: ['list'],
      th: `จุดที่ กทม. นับรถช่วง 07.00–19.00 น. ได้ตั้งแต่ ${num(R.high)} คัน ${W.reach.junction.th}: {0}`, en: `Places where Bangkok counted ${num(R.high)} vehicles or more from 07:00 to 19:00, ${W.reach.junction.en}: {0}`,
      basis: {th: `สำนักการจราจรและขนส่ง กรุงเทพมหานคร สำรวจจุดละหนึ่งวัน ใช้ครั้งล่าสุดของแต่ละจุด ${dayTh(R.junctions.from)} ถึง ${dayTh(R.junctions.to)} ผ่าน CityMETER Road ${dayTh(R.junctions.built)} · รวมทุกทิศที่เข้าจุดนับ ไม่นับจักรยานยนต์ · ${W.basis.th}`, en: `Traffic and Transportation Department, Bangkok, one survey day a place, the latest of each, ${dayEn(R.junctions.from)} to ${dayEn(R.junctions.to)}, through CityMETER Road, ${dayEn(R.junctions.built)}; every approach added, motorcycles not counted; ${W.basis.en}`},
      when: {th: `ยอด 12 ชั่วโมงตั้งแต่ ${num(R.high)} คัน ${W.reach.junction.th} · มี ${num(R.junctions.located)} จุดในกรุงเทพมหานครที่สำรวจตั้งแต่ปี 2566 การไม่พบจึงไม่ได้แปลว่ารถน้อย`, en: `a 12-hour count of ${num(R.high)} or more ${W.reach.junction.en}; ${num(R.junctions.located)} places in Bangkok were surveyed since 2023, so finding none does not mean little traffic`},
      next: {th: 'เป็นยอดหนึ่งวันสำรวจของทั้งจุด ไม่ใช่ของถนนหน้าอาคาร ตรวจทิศที่ผ่านและช่วงเวลาที่รถหนาแน่น', en: 'One survey day of the whole place, not of the road in front: check the direction and the hours'}},
    'road-up': {id: 'road-up', lens: 'opportunity', state: 'derived', args: ['label', 'pct', 'int', 'int', 'label'], ...trafficText(true), basis: trafficBasis, when: trafficWhen(true),
      next: {th: 'ตรวจว่ารถเพิ่มเพราะพื้นที่โตหรือเพราะรถย้ายมาจากถนนอื่น', en: 'Check whether the area grew or traffic moved here from another road'}},
    'road-soon': {id: 'road-soon', lens: 'opportunity', state: 'observed', args: ['label', 'label', 'label'],
      th: `ถนนใหม่ที่กำลังสร้าง ห่าง${W.th}{1}: {0} · {2}`, en: `A new road being built, {1} from the ${W.en}: {0} · {2}`,
      basis: {th: `CityMETER Land Expropriation ${landOn.th} · แนวตามพระราชกฤษฎีกาในราชกิจจานุเบกษา (เส้นร่าง) และความคืบหน้าที่หน่วยงานหรือสื่อเผยแพร่ · ${W.basis.th}`, en: `CityMETER Land Expropriation, ${landOn.en}: the drafted line of the decree in the Royal Gazette, and the progress an agency or the press published; ${W.basis.en}`},
      when: {th: `ถนนตามพระราชกฤษฎีกาที่มีรายงานว่ากำลังสร้างหรือแผนที่เห็นงานก่อสร้าง ${W.reach.coming.th} · ไม่เกิน ${MAX_SOON} สาย · กำหนดที่ควรเผื่อคิดจากสัญญาของกรมทางหลวงที่คืบหน้าระดับเดียวกันในอดีต หรือกำหนดของหน่วยงาน`, en: `a road under a decree that is reported or mapped as being built ${W.reach.coming.en}; ${MAX_SOON} at most; the time to allow comes from earlier highway contracts this far along, or from the agency’s own date`},
      next: {th: `ทางใหม่อาจพาคนเข้ามาหรือพารถเลี่ยงถนนหน้า${W.th} ตรวจจุดเชื่อมต่อและทิศที่รถจะเปลี่ยนไป`, en: `A new road can bring people in or take traffic off the road in front: check where it connects and which way the traffic will turn`}},
    'biz-dense': {id: 'biz-dense', lens: 'opportunity', state: 'derived', cohort, args: ['label', 'int', 'int', 'level'], ...vatText, basis: vatBasis, when: vatWhen(true),
      next: {th: 'ธุรกิจในพื้นที่เป็นทั้งที่ทำงาน ลูกค้า และคู่แข่ง ดูประเภทธุรกิจใน CityMETER Company', en: 'Firms are workplaces, customers and competitors at once: see their kinds in CityMETER Company'}},
    'biz-up': {id: 'biz-up', lens: 'opportunity', state: 'observed', args: ['label', 'pct', 'int', 'int'],
      th: `นิติบุคคลจดใหม่ใน{0}เพิ่มขึ้น {1} (${newTh}: {2} → {3} ราย)`, en: `New companies registered in {0}: up {1} (${newEn}: {2} → {3})`, basis: firmBasis, when: firmWhen,
      next: {th: 'การจดทะเบียนไม่เท่ากับเปิดร้าน ตรวจประเภทธุรกิจและที่ตั้งจริง', en: 'A registration is not an opening: check the kinds of business and where they really are'}},
    'biz-thin': {id: 'biz-thin', lens: 'obstacle', state: 'derived', cohort, args: ['label', 'int', 'int', 'level'], ...vatText, basis: vatBasis, when: vatWhen(false),
      next: {th: 'ทะเบียน VAT ไม่เห็นร้านเล็กที่ไม่ได้จด ตรวจร้านและที่ทำงานจริงในพื้นที่', en: 'The VAT register misses small unregistered shops: check the real shops and workplaces on site'}},
    'zone': {id: 'zone', lens: 'risk', state: 'derived', args: ['label', 'label', 'label'],
      th: 'เขตที่ดินที่จะเวนคืนซึ่งยังมีผลถึง {2}: {1} · {0}', en: 'Land under an expropriation decree in term until {2}: {1} · {0}',
      basis: {th: `พระราชกฤษฎีกาในราชกิจจานุเบกษา ผ่าน CityMETER Land Expropriation ${landOn.th} · เส้นเป็นร่างเพื่อการตรวจ ไม่ใช่แนวเขตตามกฎหมาย และเขตสำรวจไม่ใช่ที่ดินที่ถูกเวนคืนจริง · ${W.basis.th}`, en: `decrees in the Royal Gazette through CityMETER Land Expropriation, ${landOn.en}; the line is a draft for checking, not the legal boundary, and a survey zone is not the land finally taken; ${W.basis.en}`},
      when: {th: `พระราชกฤษฎีกาที่ยังไม่หมดอายุ (${num(doc.land.inTerm)} ฉบับทั่วประเทศ) และเส้นร่าง${W.reach.zone.th}`, en: `a decree whose term has not run out (${num(doc.land.inTerm)} in the country) with a drafted line ${W.reach.zone.en}`},
      next: {th: 'ตรวจแผนที่ท้ายพระราชกฤษฎีกากับหน่วยงานเจ้าของโครงการ ดูผลต่อทางเข้า ที่จอดรถ และช่วงก่อสร้าง · โครงการเดียวกันอาจเพิ่มการเข้าถึงภายหลัง', en: 'Check the decree’s map with the agency, and what it means for access, parking and the years of works; the same project may improve access later'}},
    'road-down': {id: 'road-down', lens: 'risk', state: 'derived', args: ['label', 'pct', 'int', 'int', 'label'], ...trafficText(false), basis: trafficBasis, when: trafficWhen(false),
      next: {th: 'ตรวจว่ามีทางใหม่ ทางเลี่ยงเมือง หรือรถไฟฟ้าแบ่งรถไปหรือไม่ รถที่ลดไม่ได้แปลว่าลูกค้าลดเท่ากัน', en: 'Check whether a new road, a bypass or a rail line took the traffic; fewer vehicles does not mean as many fewer customers'}},
    'biz-down': {id: 'biz-down', lens: 'risk', state: 'observed', args: ['label', 'pct', 'int', 'int'],
      th: `นิติบุคคลจดใหม่ใน{0}ลดลง {1} (${newTh}: {2} → {3} ราย)`, en: `New companies registered in {0}: down {1} (${newEn}: {2} → {3})`, basis: firmBasis, when: firmWhen,
      next: {th: 'ดูว่าลดทั้งจังหวัดหรือเฉพาะอำเภอนี้ และประเภทธุรกิจที่ลดใน CityMETER Company', en: 'See whether the whole province fell or only this district, and which kinds of business, in CityMETER Company'}},
    'biz-closed': {id: 'biz-closed', lens: 'risk', state: 'observed', args: ['label', 'pct', 'int', 'int'],
      th: `นิติบุคคลเลิกกิจการใน{0}เพิ่มขึ้น {1} (${outTh}: {2} → {3} ราย)`, en: `Companies dissolved in {0}: up {1} (${outEn}: {2} → {3})`, basis: firmBasis, when: firmWhen,
      next: {th: 'การจดทะเบียนเลิกอาจตามหลังการปิดจริงหลายเดือน ตรวจพื้นที่ว่างและร้านที่ปิดในย่าน', en: 'A dissolution can follow the real closing by months: check the vacancies and closed shops around'}},
  };

  /* ---------- the cards of one place ---------- */
  const dash = s => String(s || '').replace(/\s*-\s*/g, '–').trim();
  const far = m => {
    if (m < 50) return label('dm:0', 'ไม่ถึง 50 ม.', 'under 50 m');
    if (m < 995) { const r = Math.round(m / 10) * 10; return label(`dm:${r}`, `ราว ${r} ม.`, `about ${r} m`); }
    const k = (Math.round(m / 100) / 10).toFixed(1);
    return label(`dk:${k}`, `ราว ${k} กม.`, `about ${k} km`);
  };
  // the face of a card says the road, its basis the section the count stands for
  const roadWords = i => { const x = doc.roads[i]; return x.a === 'doh' ? [`ทล.${Number(x.r)}`, `Highway ${Number(x.r)}`] : [`ทช. ${x.r}`, `rural road ${String(x.r).replace(/^\D+/, '')}`]; };
  const roadName = i => label(`rd:${doc.roads[i].r}`, ...roadWords(i));
  // a survey's own name: “แยกปทุมวัน”, but “หน้าตลาด…”, “ปากซอย…” and “สะพาน…” stay as the city writes them
  const pointName = n => { const t = dash(String(n).replace(/\s+/g, ' ')); return /^(ปาก|หน้า|ถนน|ซอย|จุด|วงเวียน|สะพาน|อนุสาวรีย์|แยก|สามแยก|ห้าแยก|อุโมงค์|ทาง)/.test(t) ? t : `แยก${t}`; };
  const sectionWords = i => { const x = doc.roads[i], [th, en] = roadWords(i); return x.a === 'doh' ? [`${th} ${dash(x.n)}`, `${en} section ${x.s}`] : [`${th} ทั้งสาย`, `${en}, the whole road`]; };
  const sectionsOf = is => { const w = is.map(sectionWords); return label(`rx:${is.map(i => `${doc.roads[i].r}/${doc.roads[i].s}`).join('+')}`, w.map(x => x[0]).join(' · '), w.map(x => x[1]).join(' · ')); };
  const withUnit = (key, th, en) => { label.unit(key, th, en); return key; };
  const cardsAt = id => {
    const p = doc.places[id], out = [];
    if (!p) return out;
    for (const [line, n, m] of (p.t || []).slice(0, MAX_SOON)) {
      const w = doc.works[line];
      const th = [w.done != null ? `งานทั้งโครงการคืบหน้า ${round1(w.done)}% ณ ${dayTh(w.doneOn)}` : '', w.said].filter(Boolean).join(' · ');
      const en = [w.done != null ? `the whole project ${round1(w.done)}% built on ${dayEn(w.doneOn)}` : '', w.saidEn].filter(Boolean).join(' · ');
      out.push(['rail-soon', label(`rl:${line}`, w.th, w.en), n, far(m), label(`rs:${line}`, th || 'ยังไม่มีตัวเลขความคืบหน้า', en || 'no progress figure yet')]);
    }
    const high = (p.r || []).filter(([i]) => doc.roads[i].v >= R.high).slice(0, MAX_ROADS);
    if (high.length) out.push(['road-high', high.map(([i]) => [roadName(i), doc.roads[i].v]), sectionsOf(high.map(([i]) => i))]);
    const junctions = (p.j || []).filter(([i]) => doc.junctions[i].v >= R.high);
    if (junctions.length) out.push(['junction-high', junctions.map(([i]) => { const j = doc.junctions[i]; return [withUnit(label(`jn:${j.n}/${j.d.slice(0, 7)}`, `${pointName(j.n)} (${dayTh(j.d.slice(0, 7))})`, null), 'คัน', 'vehicles'), j.v]; })]);
    const moved = (p.r || []).map(([i]) => ({i, x: doc.roads[i]})).find(({x}) => x.a === 'doh' && x.b && x.v >= R.busy);
    if (moved) {
      const [from, to] = moved.x.b, ratio = to / from;
      if (ratio >= R.doh.topFifth) out.push(['road-up', roadName(moved.i), round1(100 * (ratio - 1)), from, to, sectionsOf([moved.i])]);
      if (ratio <= R.doh.bottomFifth) out.push(['road-down', roadName(moved.i), round1(100 * (1 - ratio)), from, to, sectionsOf([moved.i])]);
    }
    for (const [decree, m] of (p.w || []).slice(0, MAX_SOON)) {
      const w = doc.ways[decree];
      const th = [w.th ? `${w.th}${w.asOf ? ` (ณ ${dayTh(w.asOf)})` : ''}` : 'แผนที่เห็นงานก่อสร้างตามแนว', w.count ? `ควรเผื่อถึง ${dayTh(w.count.slice(0, 7))}` : ''].filter(Boolean).join(' · ');
      const en = [w.en ? `${w.en}${w.asOf ? ` (as of ${dayEn(w.asOf)})` : ''}` : 'the map shows building along the line', w.count ? `allow until ${dayEn(w.count.slice(0, 7))}` : ''].filter(Boolean).join(' · ');
      out.push(['road-soon', label(`wy:${decree}`, w.name, null), far(m), label(`ws:${decree}`, th, en)]);
    }
    if (p.z) {
      const [decree, verdict, m] = p.z[0], z = doc.zones[decree];
      const where = verdict === 'in' ? label('zn:in', W.inZone.th, W.inZone.en) : verdict === 'edge' ? label('zn:edge', 'อยู่ริมเส้นร่าง ยังตัดสินจากเส้นนี้ไม่ได้', 'at the edge of the drafted line, which cannot settle it')
        : label(`zn:${Math.round(m / 10) * 10}`, `ห่างเส้นร่างราว ${Math.round(m / 10) * 10} ม.`, `about ${Math.round(m / 10) * 10} m from the drafted line`);
      out.push(['zone', where, label(`zd:${decree}`, z.name, null), label(`ze:${z.end}`, dayTh(z.end), dayEn(z.end))]);
    }
    return out;
  };
  /** The firms of a district: `name` is the label of the district in the caller's words. */
  const cardsOf = (code, name) => {
    const d = doc.districts[code], out = [];
    if (!d) return out;
    if (d.e) {
      const p = midRank(d.e[1]);
      if (p >= HIGH || p < LOW) out.push([p >= HIGH ? 'biz-dense' : 'biz-thin', name, d.e[0], Math.round(d.e[1]), p]);
    }
    if (d.f) {
      const [n1, n0, state, x1, x0, closed] = d.f;
      if ((state === 0 || state === 2) && n0 > 0 && beyondNoise(n1, n0)) out.push([state === 0 ? 'biz-up' : 'biz-down', name, round1((100 * Math.abs(n1 - n0)) / n0), n0, n1]);
      if (closed === 0 && x0 > 0 && beyondNoise(x1, x0)) out.push(['biz-closed', name, round1((100 * (x1 - x0)) / x0), x0, x1]);
    }
    return out;
  };
  return {rules, cardsAt, cardsOf};
}

/** Three significant figures, as Administrative Area prints a projected number. */
export const sig3 = x => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(x) || 1)) - 2); return Math.round(x / k) * k; };
export const PROJECTION_SCHEMA = 'citymeter-projection/1';
/**
 * `docs(code)` gives data/trend/population-projection/<PROVINCE>.json of Administrative Area. A change is filed only when the
 * whole 80 % band lies on one side of the last measured December and its middle is more than 2 % away: what the projection
 * itself, tested on past years, can tell from no change. The working ages get a card only when everyone together does not
 * already go the same way.
 */
/**
 * A district whose register moved 3 % or more in one of the three base years: the projection misses such districts by about 5 %
 * (21 tests) against 0.6 % for the others, so no page shows it (CityMETER Population, DATA_METHOD § what is not shown).
 */
export const heldDistrict = (at, area) => {
  const h = at.includes('/D/') ? (area?.tot?.history || []).slice(-4) : [];
  return h.slice(1).some((v, i) => Math.abs(v / h[i] - 1) >= 0.03);
};
export function aheadRules(docs, {label, sample}) {
  const d0 = docs(sample);
  if (d0?.schema !== PROJECTION_SCHEMA) throw new Error('population projection: schema');
  const from = d0.time.history.at(-1), to = d0.time.projection.at(-1), years = d0.time.projection.length;
  const basis = {
    th: `ประมาณการของ CityMETER Administrative Area จากทะเบียนราษฎรรายเดือน กรมการปกครอง (อ่าน ${dayTh(d0.source.retrievedAt.slice(0, 10))}) · วิธีกลุ่มรุ่นอายุ ฐาน ${dayTh(d0.method.base)} · ช่วงคือช่วงที่ค่าจริงตก 8 ใน 10 ครั้งเมื่อทดสอบกับอดีต · ขอบเขตอำเภอหรือเขตที่ตั้ง · คนที่มีอายุในทะเบียน ไม่ใช่คนที่อยู่จริง`,
    en: `CityMETER Administrative Area’s projection from the monthly civil register, Department of Provincial Administration (read ${dayEn(d0.source.retrievedAt.slice(0, 10))}); cohort-change method, base ${dayEn(d0.method.base)}; the range is where the actual value fell 8 times in 10 when tested on past years; boundary: the district it stands in; people with an age in the register, not people living there`};
  const text = (th, en, up) => ({th: `${th}ของ{0} (นับที่ระบุอายุ) คาดว่า${up ? 'เพิ่ม' : 'ลด'}ราว {1} ใน ${years} ปี (${dayTh(from)} วัดได้ {2} → ${dayTh(to)} ราว {3} คน · ช่วง {4}–{5})`, en: `${en} in {0}: ${up ? 'up' : 'down'} about {1} in ${years} years, projected (${dayEn(from)} measured {2} → ${dayEn(to)} about {3}; range {4}–{5})`});
  const when = (up, work) => ({th: `ช่วงประมาณการ 80% ทั้งช่วงอยู่${up ? 'เหนือ' : 'ใต้'}ค่าที่วัดได้ใน ${dayTh(from)} และค่ากลางเปลี่ยนเกิน 2%${work ? ' · แสดงเมื่อคนทุกวัยรวมกันไม่ได้ไปทางเดียวกัน' : ''}`,
    en: `the whole 80% range lies ${up ? 'above' : 'below'} the figure measured in ${dayEn(from)}, and its middle is more than 2% away${work ? '; shown when all ages together do not go the same way' : ''}`});
  const args = ['label', 'pct', 'int', 'int', 'int', 'int'];
  const nextUp = {th: 'เป็นประมาณการ ไม่ใช่เป้าหมาย ดูรายอายุใน Administrative Area และใช้ค่าล่างของช่วงเมื่อวางแผนสัญญาหลายปี', en: 'A projection, not a target: see the ages in Administrative Area, and use the low end of the range when planning a lease of several years'};
  const nextDown = {th: 'เป็นประมาณการ ไม่ใช่เหตุการณ์ที่เกิดแล้ว ดูรายอายุใน Administrative Area และตรวจว่าลูกค้าหลักเป็นคนในทะเบียนหรือคนที่มาจากนอกอำเภอ', en: 'A projection, not something that has happened: see the ages in Administrative Area, and check whether the main customers are registered here or come from outside the district'};
  const rules = {
    'ahead-up': {id: 'ahead-up', lens: 'opportunity', state: 'projected', args, ...text('คนในทะเบียน', 'Registered people', true), basis, when: when(true), next: nextUp},
    'ahead-work-up': {id: 'ahead-work-up', lens: 'opportunity', state: 'projected', args, ...text('คนวัย 15–59 ปีในทะเบียน', 'Registered people aged 15–59', true), basis, when: when(true, true), next: nextUp},
    'ahead-down': {id: 'ahead-down', lens: 'risk', state: 'projected', args, ...text('คนในทะเบียน', 'Registered people', false), basis, when: when(false), next: nextDown},
    'ahead-work-down': {id: 'ahead-work-down', lens: 'risk', state: 'projected', args, ...text('คนวัย 15–59 ปีในทะเบียน', 'Registered people aged 15–59', false), basis, when: when(false, true), next: nextDown},
  };
  /** `at` is the district's address in the packs, `PTE/D/1303`; `name` the label of the district in the caller's words. */
  const cardsOf = (at, name) => {
    const area = docs(at.split('/')[0])?.areas?.[at], out = [];
    if (!area || heldDistrict(at, area)) return out;
    for (const [part, up, down] of [['tot', 'ahead-up', 'ahead-down'], ['g15_59', 'ahead-work-up', 'ahead-work-down']]) {
      const now = area[part]?.history?.at(-1), end = area[part]?.projection?.at(-1);
      if (!(now > 0) || !end) continue;
      const [mid, low, high] = end, change = (100 * (mid - now)) / now, side = low > now ? up : high < now ? down : null;
      if (!side || round1(Math.abs(change)) <= 2) continue;
      if (part !== 'tot' && out.some(c => /-up$/.test(c[0]) === /-up$/.test(side))) continue;   // the working ages speak when they go another way
      out.push([side, name, round1(Math.abs(change)), now, sig3(mid), sig3(low), sig3(high)]);
    }
    return out;
  };
  return {rules, cardsOf, projected: {th: 'ประมาณการ', en: 'projection'}, source: {assumptions: d0.assumption_set_id, retrievedAt: d0.source.retrievedAt.slice(0, 10)}};
}

export const MARKET_SCHEMA = 'citymeter-market/1';
/**
 * What an area is compared on: registers that reach the whole country (grade A or B in the packs) and stand in an area of the
 * level for 90 % of their records or more. A province can be compared on more of them than a district.
 */
const PEER_SETS = {
  D: ['bank', 'grocery', 'pharmacy', 'opticalshops', 'shoppingcenter', 'hotel'],
  P: ['bank', 'grocery', 'pharmacy', 'opticalshops', 'shoppingcenter', 'hotel', 'beautystores', 'apparel', 'carservice', 'furniture', 'goldshops', 'hobbystores', 'cinematheatre'],
};
const PEER_MIN = 10, FEWER = 0.8, MORE = 1.25, MAX_SETS = {D: 3, P: 4};
const PEER_WORDS = {
  D: {th: 'อำเภอ', en: 'districts', ids: ['peers-few', 'peers-many'], boundary: {th: 'ขอบเขตอำเภอหรือเขตที่ตั้ง', en: 'boundary: the district it stands in'}},
  P: {th: 'จังหวัด', en: 'provinces', ids: ['p-few', 'p-many'], boundary: {th: 'ขอบเขต: ทั้งจังหวัด', en: 'boundary: the whole province'}},
};
const quartile = (values, q) => { const s = [...values].sort((a, b) => a - b), k = (s.length - 1) * q, i = Math.floor(k); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (k - i); };
/**
 * `market` = {index, packOf(code), areaOf}: the index, a province's area pack and the reader of Administrative Area
 * (scripts/market/decode.mjs there); `level` is `D` (a district, the default) or `P` (a province). A count is filed when it
 * stands well outside the middle half of the 20 areas most alike in people and setting — under 0.8 of the 25th percentile,
 * or over 1.25 of the 75th — both as a number and per registered person (since Shopping Center 0.26.0: an area with twice
 * the people of its likes holds more of everything, which says nothing about its shops).
 */
export function peerRules({index, packOf, areaOf}, {label, level = 'D'}) {
  if (index?.schema !== MARKET_SCHEMA) throw new Error('market packs: schema');
  const W = PEER_WORDS[level], SETS = PEER_SETS[level], [fewId, manyId] = W.ids;
  const sets = Object.fromEntries(Object.entries(index.datasets).map(([id, d]) => [d.id || id, d]));
  for (const id of SETS) if (!sets[id]?.count?.compare?.includes(level) || !['A', 'B'].includes(sets[id].grade)) throw new Error(`market packs: ${id} cannot be compared by ${W.en}`);
  const kinds = {th: SETS.map(id => sets[id].th).join(' · '), en: SETS.map(id => sets[id].en.toLowerCase()).join(' · ')};
  const basis = {
    th: `ชุดอ่านตลาดของ CityMETER Administrative Area (${dayTh(index.builtOn)}) นับจากทะเบียนของแต่ละเดโม · ช่วงปกติ = ครึ่งกลางของ ${index.similar.keep} ${W.th}ที่คล้ายที่สุดด้านคน ความหนาแน่น ที่ทำงาน ที่พัก และระดับราคา เช่น {2} · ${W.boundary.th}`,
    en: `CityMETER Administrative Area’s market packs (${dayEn(index.builtOn)}), counted from each demo’s register; the usual range is the middle half of the ${index.similar.keep} ${W.en} most alike in people, density, workplaces, lodging and prices, such as {2}; ${W.boundary.en}`};
  const args = ['label', 'list', 'label'];
  const when = more => ({
    th: `จำนวน${more ? `มากกว่า ${MORE} เท่าของเปอร์เซ็นไทล์ที่ 75` : `น้อยกว่า ${FEWER} เท่าของเปอร์เซ็นไทล์ที่ 25`} ของ${W.th}ที่คล้ายกัน ทั้งเมื่อนับเป็นจำนวนและเมื่อหารด้วยคนในทะเบียน และค่ากลางของกลุ่มตั้งแต่ ${PEER_MIN} · ดู ${SETS.length} ชุดที่ทะเบียนครอบคลุมทั้งประเทศ (${kinds.th}) ไม่เกิน ${MAX_SETS[level]} ชุด`,
    en: `a count ${more ? `over ${MORE} times the 75th percentile` : `under ${FEWER} of the 25th percentile`} of the ${W.en} alike, both as a number and per registered person, where their median is ${PEER_MIN} or more; read from the ${SETS.length} registers that reach the whole country (${kinds.en}), ${MAX_SETS[level]} at most`});
  const rules = {
    [fewId]: {id: fewId, lens: 'opportunity', state: 'derived', args,
      th: `{0}มีน้อยกว่า${W.th}ที่คล้ายกัน: {1}`, en: `{0} has fewer than the ${W.en} most like it: {1}`, basis, when: when(false),
      next: {th: 'มีน้อยอาจเพราะยังมีที่ว่าง เพราะความต้องการน้อย หรือทะเบียนยังไม่ครบ ตรวจร้านจริงในพื้นที่ก่อนสรุปว่าเป็นช่องว่าง', en: 'Fewer can mean room, little demand, or a register still being filled: check the real shops on site before calling it a gap'}},
    [manyId]: {id: manyId, lens: 'obstacle', state: 'derived', args,
      th: `{0}มีมากกว่า${W.th}ที่คล้ายกัน: {1}`, en: `{0} has more than the ${W.en} most like it: {1}`, basis, when: when(true),
      next: {th: 'สำหรับธุรกิจหมวดเดียวกันคือคู่แข่งที่หนาแน่น สำหรับหมวดอื่นคือแรงดึงคนเข้าพื้นที่ ดูว่าร้านเหล่านี้กระจุกอยู่ที่ไหน', en: 'For the same kind of business this is dense competition, for another it pulls people in: see where these shops cluster'}},
  };
  /** `at` is the area's address in the packs, `PTE/D/1303` or `PTE`; `name` its label in the caller's words. */
  const cardsOf = (at, name) => {
    const area = areaOf(index, packOf(at.split('/')[0]), at), out = [];
    if (!area || area.sx || !area.sn || !(area.p?.[0] > 0)) return out;
    const alike = area.s.map(x => areaOf(index, packOf(x.split('/')[0]), x)).filter(x => x?.p?.[0] > 0);
    if (alike.length < index.similar.keep) throw new Error(`${at}: ${alike.length} areas alike`);
    const read = SETS.map(id => ({id, n: area.c[id], x: area.x[id]})).filter(r => r.n != null && r.x && r.x[1] >= PEER_MIN).map(r => {
      const per = alike.filter(x => x.c[r.id] != null).map(x => x.c[r.id] / x.p[0]), own = r.n / area.p[0];
      return {...r, few: r.n < FEWER * r.x[0] && own < FEWER * quartile(per, 0.25), many: r.n > MORE * r.x[2] && own > MORE * quartile(per, 0.75)};
    });
    const few = read.filter(r => r.few).sort((a, b) => a.n / a.x[0] - b.n / b.x[0]);
    const many = read.filter(r => r.many).sort((a, b) => b.n / b.x[2] - a.n / a.x[2]);
    const like = label(`pa:${at}`, area.sn.map(n => n[0]).join(' '), area.sn.map(n => n[1]).join(', '));
    const items = rows => rows.slice(0, MAX_SETS[level]).map(r => {
      const d = sets[r.id], key = label(`pk:${r.id}`, d.th, d.en);
      label.unit(key, d.unitTh, d.unitEn);
      return [key, r.n, Math.round(r.x[0]), Math.round(r.x[2])];
    });
    if (few.length) out.push([fewId, name, items(few), like]);
    if (many.length) out.push([manyId, name, items(many), like]);
    return out;
  };
  return {rules, cardsOf, source: {schema: index.schema, builtOn: index.builtOn}};
}

/**
 * `doc` is Administrative Area's data/trend/household-income.json: the National Statistical Office's survey, every second year,
 * in the baht of each year. A single round swings where the sample is small, so a card needs the latest round on one side of
 * both the first round and the one before: below both by more than 2 %, or above the one before by more than 2 % with a rise
 * since the first in the top fifth of the provinces (prices rose too, so a small rise says nothing).
 */
export function incomeRules(doc, {label}) {
  if (doc?.schema !== 'citymeter-trend/1' || doc.measure?.id !== 'household-income') throw new Error('household income: schema');
  const rounds = doc.areas.TH.map(p => p[0]), first = rounds[0], prior = rounds.at(-2), last = rounds.at(-1);
  const at = code => { const m = new Map((doc.areas[code] || []).map(p => [p[0], p[1]])); return [first, prior, last].map(y => m.get(y)); };
  const rise = v => v[2] / v[0] - 1;
  const all = Object.keys(doc.areas).filter(c => c !== 'TH').map(at).filter(v => v.every(x => x > 0)).map(rise).sort((a, b) => a - b);
  const top = all[Math.floor(0.8 * all.length)], country = rise(at('TH'));
  const [fT, pT, lT] = [first, prior, last].map(y => Number(y) + 543);
  const basis = {
    th: `การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน สำนักงานสถิติแห่งชาติ ปี ${fT}–${lT} สำรวจรายได้ทุกสองปี ผ่าน CityMETER Administrative Area (อ่าน ${dayTh(doc.source.retrievedAt.slice(0, 10))}) · ค่าประมาณจากการสำรวจ ราคาของปีที่สำรวจ ไม่ปรับเงินเฟ้อ · ขอบเขต: ทั้งจังหวัด`,
    en: `Household Socio-Economic Survey, National Statistical Office, ${first}–${last}, income every second year, through CityMETER Administrative Area (read ${dayEn(doc.source.retrievedAt.slice(0, 10))}); survey estimates in the baht of each year, not adjusted for prices; boundary: the whole province`};
  const args = ['label', 'pct', 'int', 'int', 'int'];
  const text = up => ({
    th: `รายได้เฉลี่ยของครัวเรือนใน{0}${up ? 'เพิ่มขึ้น' : 'ลดลง'} {1} จากปี ${fT} และ${up ? 'สูงกว่า' : 'ต่ำกว่า'}รอบก่อน (${fT}: {2} · ${pT}: {3} · ${lT}: {4} บาทต่อเดือน)`,
    en: `Average household income in {0}: ${up ? 'up' : 'down'} {1} since ${first} and ${up ? 'above' : 'below'} the round before (${first}: {2} · ${prior}: {3} · ${last}: {4} baht a month)`});
  const rules = {
    'inc-up': {id: 'inc-up', lens: 'opportunity', state: 'derived', args, ...text(true), basis,
      when: {th: `เพิ่มจากปี ${fT} อยู่ในหนึ่งในห้าบนสุดของ ${all.length} จังหวัด (ตั้งแต่ ${(100 * top).toFixed(1)}% ทั้งประเทศ ${(100 * country).toFixed(1)}%) และรอบล่าสุดสูงกว่ารอบก่อนเกิน 2%`, en: `the rise since ${first} is in the top fifth of the ${all.length} provinces (${(100 * top).toFixed(1)}% or more; the country ${(100 * country).toFixed(1)}%), and the latest round is above the one before by more than 2%`},
      next: {th: 'เป็นค่าเฉลี่ยของทุกครัวเรือนและไม่ปรับเงินเฟ้อ จังหวัดที่มีตัวอย่างน้อยแกว่งได้ระหว่างรอบ อ่านคู่กับไฟฟ้าบ้านต่อคนและผู้มีงานทำ', en: 'An average of every household, not adjusted for prices, and a small sample swings between rounds: read it with home electricity per person and employment'}},
    'inc-down': {id: 'inc-down', lens: 'risk', state: 'derived', args, ...text(false), basis,
      when: {th: `รอบล่าสุดต่ำกว่าทั้งปี ${fT} และรอบก่อนเกิน 2%`, en: `the latest round is below both ${first} and the round before by more than 2%`},
      next: {th: 'จังหวัดที่มีตัวอย่างน้อยแกว่งได้ระหว่างรอบ อ่านคู่กับไฟฟ้าบ้านต่อคน ผู้มีงานทำ และราคาที่ลูกค้าเป้าหมายจ่ายจริง ก่อนสรุปว่ากำลังซื้อลดลง', en: 'A small sample swings between rounds: read it with home electricity per person, employment and what the target customers really pay before concluding that spending power fell'}},
  };
  const cardsOf = (code, name) => {
    const v = at(code);
    if (!v.every(x => x > 0)) return [];
    const r = rise(v), against = v[2] / v[1] - 1;
    if (r >= top && against > 0.02) return [['inc-up', name, round1(100 * r), ...v]];
    if (r < -0.02 && against < -0.02) return [['inc-down', name, round1(-100 * r), ...v]];
    return [];
  };
  return {rules, cardsOf, source: {retrievedAt: doc.source.retrievedAt, sha256: doc.source.sha256}};
}

/**
 * `income` and `spending` are Administrative Area's data/trend/household-income.json and household-spending.json: the same survey,
 * the same rounds. A province whose households spend the largest share of what they earn (the first tenth of the provinces, latest
 * round) has little left for what people can do without: an obstacle, never a sign of spending power.
 */
export function tightRules(income, spending) {
  for (const [doc, id] of [[income, 'household-income'], [spending, 'household-spending']]) if (doc?.schema !== 'citymeter-trend/1' || doc.measure?.id !== id) throw new Error(`${id}: schema`);
  const last = doc => code => doc.areas[code]?.at(-1), inc = last(income), out = last(spending), round = inc('TH')[0];
  if (out('TH')[0] !== round) throw new Error('household spending: another round than income');
  const share = code => 100 * out(code)[1] / inc(code)[1], codes = Object.keys(income.areas).filter(c => c !== 'TH'), nation = Math.round(share('TH')), read = income.source.retrievedAt.slice(0, 10);
  const rankOf = code => 1 + codes.filter(c => share(c) > share(code)).length;
  const rules = {
    tight: {id: 'tight', lens: 'obstacle', state: 'derived', args: ['label', 'pct0', 'int', 'int', 'int'],
      th: `ครัวเรือนใน{0}ใช้จ่าย {1} ของรายได้ ({2} จาก {3} บาทต่อเดือน) สูงเป็นอันดับ {4} จาก ${codes.length} จังหวัด`, en: `Households in {0} spend {1} of their income ({2} of {3} baht a month), rank {4} of the ${codes.length} provinces`,
      basis: {th: `การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน สำนักงานสถิติแห่งชาติ ปี ${Number(round) + 543} (อ่าน ${dayTh(read)}) · รายจ่ายเฉลี่ยเทียบรายได้เฉลี่ยของครัวเรือน ค่าประมาณจากการสำรวจ · ขอบเขต: {0}`,
        en: `Household Socio-Economic Survey, National Statistical Office, ${round} (read ${dayEn(read)}): average spending against average income, survey estimates; boundary: {0}`},
      when: {th: `รายจ่ายเทียบรายได้อยู่ใน 10% แรกของ ${codes.length} จังหวัด (ทั้งประเทศ ${nation}%)`, en: `spending against income in the first tenth of the ${codes.length} provinces (${nation}% in the whole country)`},
      next: {th: 'ครัวเรือนเหลือเงินน้อย สินค้าที่ไม่จำเป็นอาจอ่อนไหวต่อราคา ตรวจขนาดแพ็ก ราคาเริ่มต้น และเงื่อนไขผ่อนของคู่แข่ง · เป็นค่าเฉลี่ยของจังหวัด ไม่ใช่เงินออมหรือหนี้ของลูกค้าร้านใด', en: 'Households have little left, so what they can do without may be sensitive to price: check pack sizes, entry prices and the instalments competitors offer; an average of the province, not the savings or debts of a shop’s customers'}},
  };
  const cardsOf = (code, name) => (inc(code) && out(code) && rankOf(code) / codes.length <= 0.1 ? [['tight', name, Math.round(share(code)), out(code)[1], inc(code)[1], rankOf(code)]] : []);
  return {rules, cardsOf, source: {retrievedAt: spending.source.retrievedAt, sha256: spending.source.sha256}};
}

/**
 * How much a province lives on people who come, and how far that has fallen before. `visits` is Administrative Area's
 * data/trend/visitors-year.json (visits by province and calendar year, Ministry of Tourism and Sports), `figures` its province figures, whose
 * `visPc` is visits per registered person over twelve months. Filed for the top fifth of the provinces where the visits once fell by half or
 * more: from 2019 to the lowest of 2020–2022, a measured past and no forecast. `gate`: what a page asks of the place besides, in words.
 */
export function swingRules(visits, figures, {label, gate = {th: '', en: ''}}) {
  const m = figures.measures.find(x => x.id === 'visPc');
  if (visits?.schema !== 'citymeter-trend/1' || visits.measure?.id !== 'visitors-year' || !m) throw new Error('visits by year: schema');
  const [BASE, ...AFTER] = ['2019', '2020', '2021', '2022'], be = y => Number(y) + 543, read = (visits.source.retrievedAt || '').slice(0, 10);
  const rules = {
    'visit-swing': {id: 'visit-swing', lens: 'risk', state: 'derived', args: ['label', 'label', 'int', 'int', 'label', 'int'],
      th: `{0}พึ่งคนมาเยือนมาก: {1} คน-ครั้งต่อคนในทะเบียนหนึ่งคนใน 12 เดือน (อันดับ {2} จาก ${m.n} จังหวัด) และเคยลดจาก {3} คน-ครั้งในปี ${be(BASE)} เหลือ {5} ในปี {4}`,
      en: `{0} lives on people who come: {1} visits per registered person in 12 months (rank {2} of ${m.n} provinces), and they once fell from {3} in ${BASE} to {5} in {4}`,
      basis: {th: `ผู้เยี่ยมเยือนไทยและต่างชาติ กระทรวงการท่องเที่ยวและกีฬา ${m.period} ÷ ${m.den.th} · รายปี ${be(BASE)}–${be(AFTER.at(-1))}${read ? ` (อ่าน ${dayTh(read)})` : ''} ผ่าน CityMETER Administrative Area · นับคน-ครั้ง คนเดียวเที่ยวหลายจังหวัดนับซ้ำ · ขอบเขต: {0}`,
        en: `Thai and foreign visits, Ministry of Tourism and Sports, ${m.periodEn}, over ${m.den.en}; by year ${BASE}–${AFTER.at(-1)}${read ? ` (read ${dayEn(read)})` : ''}, through CityMETER Administrative Area; visits, so a person in several provinces counts in each; boundary: {0}`},
      when: {th: `ผู้เยี่ยมเยือนต่อคนในทะเบียนอยู่ในหนึ่งในห้าบนสุดของ ${m.n} จังหวัด และปีที่น้อยที่สุดของ ${be(AFTER[0])}–${be(AFTER.at(-1))} ไม่ถึงครึ่งของปี ${be(BASE)}${gate.th}`, en: `visits per registered person in the top fifth of the ${m.n} provinces, and the lowest year of ${AFTER[0]}–${AFTER.at(-1)} under half of ${BASE}${gate.en}`},
      next: {th: 'เป็นเหตุการณ์ที่เคยเกิดจริง ไม่ใช่การคาดการณ์ ลองคิดว่ากิจการอยู่ได้ไหมถ้าคนมาเยือนหายไปครึ่งหนึ่ง และลูกค้าที่อยู่ในพื้นที่รองรับได้แค่ไหน', en: 'This happened once and is no forecast: ask whether the business lives if half the visits go, and how far people who live here would carry it'}},
  };
  const cardsOf = (code, name) => {
    const v = figures.provinces[code]?.visPc, y = Object.fromEntries((visits.areas[code] || []).map(p => [p[0], p[1]])), low = AFTER.filter(k => y[k] > 0).sort((a, b) => y[a] - y[b])[0];
    if (!Array.isArray(v) || v[1] < HIGH || !(y[BASE] > 0) || !low || y[low] >= y[BASE] / 2) return [];
    const per = v[0].toFixed(1);
    return [['visit-swing', name, label(`vp:${per}`, per, per), v[2], y[BASE], label(`vy:${low}`, String(be(low)), low), y[low]]];
  };
  return {rules, cardsOf, source: {builtOn: visits.builtOn || read}};
}

export const COMING_SCHEMA = 'citymeter-coming/1';
/** Metres from a point to an area given as rings of [lon, lat]: 0 inside it. */
export function metresToArea(lon, lat, rings) {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110574;
  let inside = false, best = Infinity;
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = [(ring[j][0] - lon) * kx, (ring[j][1] - lat) * ky], [bx, by] = [(ring[i][0] - lon) * kx, (ring[i][1] - lat) * ky], dx = bx - ax, dy = by - ay;
    if ((ay > 0) !== (by > 0) && 0 < ((bx - ax) * (0 - ay)) / (by - ay) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return inside ? 0 : best;
}
/**
 * The big shops close to a place that have closed since 2025 or gave a day of closing (department stores, shopping centres and
 * hypermarkets; Administrative Area's data/market/coming.json, each with its source). `words`: `id` and `lens` of the rule, `reach` the
 * distance phrase, `basis` how it is measured, `next` what to check.
 */
export function wentRules(coming, {label, words}) {
  if (coming?.schema !== COMING_SCHEMA) throw new Error('what is coming: schema');
  const gone = coming.rows.filter(r => r.kind === 'centre' && ['closed', 'closing'].includes(r.state) && r.lon != null), {id, lens, reach, basis, next} = words, read = coming.readOn;
  const rules = {
    [id]: {id, lens, state: 'observed', args: ['label'],
      th: `ห้างหรือไฮเปอร์มาร์เก็ต${reach.th}ที่ปิดแล้วหรือบอกวันปิดตั้งแต่ปี 2568: {0}`, en: `Department stores, centres or hypermarkets ${reach.en} that closed since 2025 or gave a day of closing: {0}`,
      basis: {th: `ประกาศของเจ้าของและข่าวที่อ่านเมื่อ ${dayTh(read)} ผ่านรายการ “สิ่งที่จะเปิด ขยาย หรือปิด” ของ CityMETER Administrative Area ซึ่งมีลิงก์แหล่งของแต่ละแห่ง · ${basis.th}`, en: `owners’ notices and the press, read ${dayEn(read)}, through CityMETER Administrative Area’s list of what opens, grows or closes, which links the source of each; ${basis.en}`},
      when: {th: `มีวันปิดตั้งแต่ 1 ม.ค. 2568 ${reach.th.trim()} · มี ${gone.length} แห่งทั่วประเทศในรายการนี้ ซึ่งไม่ครบทุกแห่งที่ปิด`, en: `a day of closing on or after 1 Jan 2025 ${reach.en}; ${gone.length} in the country are on this list, which does not hold every closing`}, next},
  };
  /** `near(row)`: metres from the place, or null when it is out of reach. */
  const cardsAt = near => {
    const list = gone.map(r => [r, near(r)]).filter(([, m]) => m != null).sort((a, b) => a[1] - b[1]);
    if (!list.length) return [];
    const far = (m, th) => (m < 50 ? (th ? 'ที่นี่' : 'here') : m < 995 ? `${th ? 'ราว' : 'about'} ${Math.round(m / 10) * 10} ${th ? 'ม.' : 'm'}` : `${th ? 'ราว' : 'about'} ${(Math.round(m / 100) / 10).toFixed(1)} ${th ? 'กม.' : 'km'}`);
    return [[id, label(`wn:${list.map(([r, m]) => `${r.id}/${Math.round(m / 10)}`).join('+')}`, list.map(([r, m]) => `${r.th} (${r.state === 'closed' ? 'ปิด' : 'บอกวันปิด'} ${dayTh(r.open)} · ${far(m, true)})`).join(' · '), list.map(([r, m]) => `${r.en} (${r.state === 'closed' ? 'closed' : 'closing given as'} ${dayEn(r.open)}, ${far(m, false)})`).join(' · '))]];
  };
  return {rules, cardsAt, source: {readOn: read, builtOn: coming.builtOn}};
}

/** Mid-rank percentile of `v` in a sorted list, one decimal. */
const levelIn = (v, list) => round1((100 * (list.filter(x => x < v).length + list.filter(x => x === v).length / 2)) / list.length);
const ONEWAY_POINTS = 10, MIN_GROUP = 20;
/**
 * How much of the 3 km circle round a place can drive to it in 3 km or less (CityMETER Road Accessibility, a model of distance
 * on OpenStreetMap roads). A circle drawn on a map is wider than what cars reach: a perfect grid of streets gives about 64 %.
 *   head      {release, asOf, attribution} of data/nearby-proxies.json#access
 *   rows      [[id, [share, share if every street were two-way or null]], …] of the places compared
 *   groupOf   id → the key of the group a place is compared in (its own kind); groups: key → {th, en} its noun, with a number
 *   words     {point: true} for a place read at one point (a centre), false for the middle of an area's places with a road;
 *             boundary {th, en} of the basis
 * A share of 0 says the source has no way for cars to come (an island, a walking street): a sentence of the demo, never a card.
 */
export function accessRules(head, rows, {label, groupOf = () => '', groups, words}) {
  if (!head?.release || !/OpenStreetMap/.test(head.attribution || '')) throw new Error('road accessibility: no release, or no attribution');
  const by = new Map(), value = new Map(rows);
  for (const [id, v] of rows) { if (!(v?.[0] > 0)) continue; const g = groupOf(id); if (!by.has(g)) by.set(g, {share: [], cut: []}); by.get(g).share.push(v[0]); if (v[1] != null) by.get(g).cut.push(v[1] - v[0]); }
  const num = n => Number(n).toLocaleString('en-US'), {point} = words;
  const basis = {
    th: `CityMETER Road Accessibility รุ่น ${head.release} · ถนนจาก OpenStreetMap ณ ${dayTh(head.asOf)} (${head.attribution}, ODbL) · แบบจำลองระยะขับตามทิศเดินรถ ไม่ใช่เวลาเดินทาง ถนนที่ตัดเป็นตารางสมบูรณ์ได้ราว 64% · ${words.boundary.th}`,
    en: `CityMETER Road Accessibility, release ${head.release}; roads of OpenStreetMap on ${dayEn(head.asOf)} (${head.attribution}, ODbL); a model of driving distance in the directions the source states, not of travel time; a perfect grid of streets gives about 64%; ${words.boundary.en}`};
  const how = point
    ? {th: '{1} ของจุดที่มีถนนที่ขับมาถึง{0}ได้โดยไม่เกิน 3 กม.', en: '{1} of the places with a road within 3 km can drive to {0} in 3 km or less'}
    : {th: '{1} ของจุดที่มีถนนที่ขับมาถึงได้โดยไม่เกิน 3 กม.', en: 'a typical place in {0} can be driven to in 3 km or less from {1} of the places with a road within 3 km'};
  const round = point ? 'ในวง 3 กม.' : 'ในวง 3 กม. รอบจุดทั่วไปใน{0}';
  const when = {
    th: top => `สัดส่วนอยู่ในหนึ่งในห้า${top ? 'บนสุด' : 'ล่างสุด'}ของ {2}`, en: top => `the share is in the ${top ? 'top' : 'bottom'} fifth of the {2}`};
  const args = ['label', 'pct0', 'label'];
  const rules = {
    'drive-high': {id: 'drive-high', lens: 'opportunity', state: 'modelled', args,
      th: `รถเข้าถึงได้จากรอบด้าน: ${round} มี ${how.th} · อยู่ในหนึ่งในห้าบนสุดของ {2}`, en: `Cars can come from all round: ${how.en} · in the top fifth of the {2}`, basis, when: {th: when.th(true), en: when.en(true)},
      next: {th: 'ระยะขับสั้นไม่ได้แปลว่าถึงเร็ว ตรวจรถติด ที่จอดรถ และทางเข้าออกจริง', en: 'A short drive is not a quick one: check the traffic, the parking and the real ways in and out'}},
    'drive-low': {id: 'drive-low', lens: 'obstacle', state: 'modelled', args,
      th: `รถต้องอ้อมกว่าจะมาถึง: ${round} มีเพียง ${how.th} · อยู่ในหนึ่งในห้าล่างสุดของ {2}`, en: `Cars have to go round: ${point ? 'only ' : ''}${how.en} · in the bottom fifth of the {2}`, basis, when: {th: when.th(false), en: when.en(false)},
      next: {th: 'วงกลมบนแผนที่กว้างกว่าพื้นที่ที่รถมาถึงได้จริง ตรวจสะพาน จุดกลับรถ ทางเข้าจากถนนรอง และทางลัดที่แผนที่ยังไม่มี ก่อนใช้รัศมีนับลูกค้า', en: 'The circle on the map is wider than what cars reach: check the bridges, the U-turns, the ways in from side streets and short cuts the map does not have, before counting customers by radius'}},
    'one-way': {id: 'one-way', lens: 'obstacle', state: 'modelled', args: ['label', 'pct0', 'pct0', 'label'],
      th: `ถนนเดินรถทางเดียวและเกาะกลางทำให้รถอ้อม: ${point ? 'ขับมาถึง{0}ได้' : 'จุดทั่วไปใน{0}มีรถขับมาถึงได้จาก'} {1} ของวง 3 กม. ถ้ารถสวนได้ทุกเส้นจะเป็น {2} · ผลอยู่ในหนึ่งในห้าบนสุดของ {3}`,
      en: `One-way streets and medians send cars round: {1} of the 3 km circle can drive to ${point ? '{0}' : 'a typical place in {0}'}; with every street two-way it would be {2} · an effect in the top fifth of the {3}`, basis,
      when: {th: `ส่วนที่หายไปอยู่ในหนึ่งในห้าบนสุดของ {3} และตั้งแต่ ${ONEWAY_POINTS} จุดร้อยละ`, en: `the share lost is in the top fifth of the {3} and ${ONEWAY_POINTS} points or more`},
      next: {th: 'ตรวจจุดกลับรถที่ใกล้ที่สุดของแต่ละฝั่ง ลูกค้าขาเข้าและขาออกอยู่คนละฝั่งของถนน และป้ายบอกทางล่วงหน้า', en: 'Check the nearest U-turn on each side, which side the inbound and outbound customers drive on, and signs that tell them early'}},
  };
  const cohort = (g, n) => label(`dg:${g || 'all'}`, `${num(n)} ${groups(g).th}`, `${num(n)} ${groups(g).en}`);
  const cardsAt = (id, name) => {
    const v = value.get(id), g = groupOf(id), set = by.get(g), out = [];
    if (!(v?.[0] > 0) || !set || set.share.length < MIN_GROUP) return out;
    const p = levelIn(v[0], set.share), all = cohort(g, set.share.length);
    if (p >= HIGH) out.push(['drive-high', name, v[0], all]);
    if (p < LOW) out.push(['drive-low', name, v[0], all]);
    if (v[1] != null && v[1] - v[0] >= ONEWAY_POINTS && levelIn(v[1] - v[0], set.cut) >= HIGH) out.push(['one-way', name, v[0], v[1], all]);
    return out;
  };
  return {rules, cardsAt, source: {release: head.release, asOf: head.asOf}};
}

/**
 * How close together the registered people of an area live: half of them on the least land that holds half (CityMETER Resident,
 * data/areas.json and data/subdistricts.json: people counted by the register, their places inside a subdistrict modelled).
 *   rows  [[at, {people, halfKm2}], …]; groupOf and groups as in `accessRules`.
 */
export function livingRules(head, rows, {label, groupOf, groups}) {
  const dense = r => r.people / 2 / r.halfKm2, by = new Map(), value = new Map(rows.filter(([, r]) => r.people > 0 && r.halfKm2 > 0));
  for (const [at, r] of value) { const g = groupOf(at); if (!by.has(g)) by.set(g, []); by.get(g).push(dense(r)); }
  const num = n => Number(n).toLocaleString('en-US');
  const basis = {
    th: `CityMETER Resident รุ่น ${head.release} · คนในทะเบียนราษฎร กรมการปกครอง ${dayTh(head.asOf)} แบ่งลงอาคารที่น่าจะเป็นบ้าน (แบบจำลอง) · ขอบเขต: {0} · คนในทะเบียน ไม่ใช่คนที่อยู่จริงทุกคน`,
    en: `CityMETER Resident, release ${head.release}; people of the civil register, Department of Provincial Administration, ${dayEn(head.asOf)}, shared over the buildings that should be homes (a model); boundary: {0}; registered people, not everyone living there`};
  const args = ['label', 'int', 'label', 'label'];
  const rules = {
    'live-tight': {id: 'live-tight', lens: 'opportunity', state: 'modelled', args,
      th: 'คนอยู่ใกล้กัน: ครึ่งหนึ่งของคนในทะเบียนของ{0} ({1} คน) อยู่บนพื้นที่ราว {2} ตร.กม. · หนาแน่นในหนึ่งในห้าบนสุดของ {3}', en: 'People live close together: half of the registered people of {0} ({1}) live on about {2} km² · density in the top fifth of the {3}', basis,
      when: {th: 'คนต่อตารางกิโลเมตรบนพื้นที่เล็กที่สุดที่มีคนครึ่งหนึ่ง อยู่ในหนึ่งในห้าบนสุดของ {3}', en: 'people per square kilometre on the least land that holds half of them, in the top fifth of the {3}'},
      next: {th: 'สาขาเดียวหรือรัศมีส่งสั้น ๆ อาจครอบคลุมคนจำนวนมาก ดูตำแหน่งที่คนรวมอยู่ใน CityMETER Resident', en: 'One branch or a short delivery radius may cover many people: see where they live in CityMETER Resident'}},
    'live-spread': {id: 'live-spread', lens: 'obstacle', state: 'modelled', args,
      th: 'คนอยู่กระจาย: ครึ่งหนึ่งของคนในทะเบียนของ{0} ({1} คน) อยู่บนพื้นที่ราว {2} ตร.กม. · หนาแน่นในหนึ่งในห้าล่างสุดของ {3}', en: 'People live spread out: half of the registered people of {0} ({1}) live on about {2} km² · density in the bottom fifth of the {3}', basis,
      when: {th: 'คนต่อตารางกิโลเมตรบนพื้นที่เล็กที่สุดที่มีคนครึ่งหนึ่ง อยู่ในหนึ่งในห้าล่างสุดของ {3}', en: 'people per square kilometre on the least land that holds half of them, in the bottom fifth of the {3}'},
      next: {th: 'สาขาเดียวเข้าถึงคนส่วนใหญ่ได้ยาก ดูจุดที่คนมารวมกันอยู่แล้ว เช่น ตลาด ที่ว่าการอำเภอ และถนนสายหลัก', en: 'One branch reaches few of them: look at where people already meet, such as markets, the district office and the main road'}},
  };
  const km2 = v => { const s = v >= 100 ? num(Math.round(v)) : round1(v).toFixed(1); return label(`km:${s}`, s, s); };
  const cardsOf = (at, name) => {
    const r = value.get(at), g = groupOf(at), set = by.get(g);
    if (!r || set.length < MIN_GROUP) return [];
    const p = levelIn(dense(r), set);
    if (p < HIGH && p >= LOW) return [];
    const k = 10 ** Math.max(0, Math.floor(Math.log10(r.people / 2)) - 2);
    return [[p >= HIGH ? 'live-tight' : 'live-spread', name, Math.round(r.people / 2 / k) * k, km2(r.halfKm2), label(`lg:${g}`, `${num(set.length)} ${groups(g).th}`, `${num(set.length)} ${groups(g).en}`)]];
  };
  return {rules, cardsOf};
}

export const FLOOD_SCHEMA = 'citymeter-flood-history/1';
const FLOOD_SEEN = 100, FLOOD_YEARS = 5, FLOOD_WORST = 2500;   // hundredths of a percent: 1 % of the area counts as a year, 25 % in one year is enough
/** `doc` is Administrative Area's data/context/flood.json; `at` an address in it: `PTE`, `PTE/D/1303`, `PTE/M/03130301`, `BKK/S/100703`. */
export function floodRules(doc, {label}) {
  if (doc?.schema !== FLOOD_SCHEMA || doc.years?.length !== 14 || doc.measure?.per !== 10000) throw new Error('flood history: schema');
  const Y = doc.years, of = Y.length, a = Y[0], b = Y.at(-1);
  const rules = {
    'flood-seen': {id: 'flood-seen', lens: 'risk', state: 'observed', args: ['label', 'int', 'label', 'pct0'],
      th: `ดาวเทียมพบน้ำท่วมตั้งแต่ 1% ของ{0} {1} ปี จาก ${of} ปี (${a + 543}–${b + 543}) · มากสุดปี {2} ราว {3} ของพื้นที่`, en: `Satellites saw flooding over 1% or more of {0} in {1} of ${of} years (${a}–${b}) · the most in {2}, about {3} of its area`,
      basis: {th: `${doc.source.th} (อ่าน ${dayTh(doc.source.retrievedAt.slice(0, 10))}) · รวมทุกครั้งในปีเดียวกัน · ขอบเขต: {0}`, en: `${doc.source.en} (read ${dayEn(doc.source.retrievedAt.slice(0, 10))}); every flood of a year together; boundary: {0}`},
      when: {th: `พบตั้งแต่ 1% ของพื้นที่อย่างน้อย ${FLOOD_YEARS} ปีจาก ${of} ปี หรือปีที่มากสุดพบตั้งแต่ ${FLOOD_WORST / 100}% ของพื้นที่`, en: `1% of the area or more in at least ${FLOOD_YEARS} of ${of} years, or ${FLOOD_WORST / 100}% or more in the worst year`},
      next: {th: 'พบที่ใดที่หนึ่งของพื้นที่ ไม่ได้แปลว่าท่วมที่จุดที่สนใจ และดาวเทียมเห็นน้ำในเมืองได้น้อย การไม่พบจึงไม่ได้แปลว่าไม่เคยท่วม ตรวจระดับพื้น ทางเข้า และประวัติของที่ตั้ง · ไม่ใช่ระดับความเสี่ยงของทางการ', en: 'Found somewhere in the area, not at a given spot, and satellites see little water between buildings, so finding none does not mean it never flooded: check the floor level, the access and the site’s own history; not an official risk rating'}},
  };
  const cardsOf = (at, name) => {
    const v = doc.areas[at];
    if (!v) return [];
    const n = v.filter(x => x != null && x >= FLOOD_SEEN).length, worst = Math.max(...v.map(x => x ?? -1));
    if (n < FLOOD_YEARS && worst < FLOOD_WORST) return [];
    const y = Y[v.lastIndexOf(worst)];
    return [['flood-seen', name, n, label(`fy:${y}`, String(y + 543), String(y)), Math.round(worst / 100)]];
  };
  /** Of a place: the smallest area around it that has the card speaks. `areas` = [[address, () => its label], …], nearest first. */
  const cardsOfPlace = areas => { for (const [at, name] of areas) { const c = at ? cardsOf(at, '') : []; if (c.length) return [[c[0][0], name(), ...c[0].slice(2)]]; } return []; };
  return {rules, cardsOf, cardsOfPlace, source: {builtOn: doc.builtOn, sha256: doc.source.sha256}};
}
