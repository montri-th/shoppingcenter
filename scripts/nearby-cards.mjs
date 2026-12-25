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
 * packs (data/market, `citymeter-market/1`).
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
      th: `แยกที่ กทม. นับรถช่วง 07.00–19.00 น. ได้ตั้งแต่ ${num(R.high)} คัน ${W.reach.junction.th}: {0}`, en: `Junctions where Bangkok counted ${num(R.high)} vehicles or more from 07:00 to 19:00, ${W.reach.junction.en}: {0}`,
      basis: {th: `สำนักการจราจรและขนส่ง กรุงเทพมหานคร สำรวจแยกละหนึ่งวัน ${dayTh(R.junctions.from)} ถึง ${dayTh(R.junctions.to)} ผ่าน CityMETER Road · รวมทุกทิศ ไม่นับจักรยานยนต์ · ${W.basis.th}`, en: `Traffic and Transportation Department, Bangkok, one survey day a junction, ${dayEn(R.junctions.from)} to ${dayEn(R.junctions.to)}, through CityMETER Road; every approach, motorcycles not counted; ${W.basis.en}`},
      when: {th: `ยอด 12 ชั่วโมงตั้งแต่ ${num(R.high)} คัน ${W.reach.junction.th} · มีข้อมูลเพียง ${num(R.junctions.located)} แยก การไม่พบจึงไม่ได้แปลว่ารถน้อย`, en: `a 12-hour count of ${num(R.high)} or more ${W.reach.junction.en}; only ${num(R.junctions.located)} junctions were surveyed, so finding none does not mean light traffic`},
      next: {th: 'เป็นยอดหนึ่งวันสำรวจของทั้งแยก ไม่ใช่ของถนนหน้าอาคาร ตรวจทิศที่ผ่านและช่วงเวลาที่รถหนาแน่น', en: 'One survey day of the whole junction, not of the road in front: check the direction and the hours'}},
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
    if (junctions.length) out.push(['junction-high', junctions.map(([i]) => { const j = doc.junctions[i]; return [withUnit(label(`jn:${j.n}`, `แยก${dash(j.n)}`, null), 'คัน', 'vehicles'), j.v]; })]);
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
    if (!area) return out;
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
/** Kinds of shop and place whose register reaches the whole country and stands in a district for 90 % of its records or more. */
const PEER_SETS = ['bank', 'grocery', 'pharmacy', 'opticalshops', 'shoppingcenter', 'hotel'];
const PEER_MIN = 10, FEWER = 0.8, MORE = 1.25, MAX_SETS = 3;
/**
 * `market` = {index, packOf(code), areaOf}: the index, a province's area pack and the reader of Administrative Area
 * (scripts/market/decode.mjs there). A count is filed when it stands well outside the middle half of the 20 districts most
 * alike in people and setting: under 0.8 of the 25th percentile, or over 1.25 of the 75th.
 */
export function peerRules({index, packOf, areaOf}, {label}) {
  if (index?.schema !== MARKET_SCHEMA) throw new Error('market packs: schema');
  const sets = Object.fromEntries(Object.entries(index.datasets).map(([id, d]) => [d.id || id, d]));
  for (const id of PEER_SETS) if (!sets[id]?.count?.compare?.includes('D') || !['A', 'B'].includes(sets[id].grade)) throw new Error(`market packs: ${id} cannot be compared by district`);
  const kinds = {th: PEER_SETS.map(id => sets[id].th).join(' · '), en: PEER_SETS.map(id => sets[id].en.toLowerCase()).join(' · ')};
  const basis = {
    th: `ชุดอ่านตลาดของ CityMETER Administrative Area (${dayTh(index.builtOn)}) นับจากทะเบียนของแต่ละเดโม · ช่วงปกติ = ครึ่งกลางของ ${index.similar.keep} อำเภอที่คล้ายที่สุดด้านคน ความหนาแน่น ที่ทำงาน ที่พัก และระดับราคา เช่น {2} · ขอบเขตอำเภอหรือเขตที่ตั้ง`,
    en: `CityMETER Administrative Area’s market packs (${dayEn(index.builtOn)}), counted from each demo’s register; the usual range is the middle half of the ${index.similar.keep} districts most alike in people, density, workplaces, lodging and prices, such as {2}; boundary: the district it stands in`};
  const args = ['label', 'list', 'label'];
  const when = more => ({
    th: `จำนวน${more ? `มากกว่า ${MORE} เท่าของเปอร์เซ็นไทล์ที่ 75` : `น้อยกว่า ${FEWER} เท่าของเปอร์เซ็นไทล์ที่ 25`} ของอำเภอที่คล้ายกัน และค่ากลางของกลุ่มตั้งแต่ ${PEER_MIN} · ดู ${PEER_SETS.length} ชุดที่ทะเบียนครอบคลุมทั้งประเทศ (${kinds.th}) ไม่เกิน ${MAX_SETS} ชุด`,
    en: `a count ${more ? `over ${MORE} times the 75th percentile` : `under ${FEWER} of the 25th percentile`} of the districts alike, where their median is ${PEER_MIN} or more; read from the ${PEER_SETS.length} registers that reach the whole country (${kinds.en}), ${MAX_SETS} at most`});
  const rules = {
    'peers-few': {id: 'peers-few', lens: 'opportunity', state: 'derived', args,
      th: '{0}มีน้อยกว่าอำเภอที่คล้ายกัน: {1}', en: '{0} has fewer than the districts most like it: {1}', basis, when: when(false),
      next: {th: 'มีน้อยอาจเพราะยังมีที่ว่าง เพราะความต้องการน้อย หรือทะเบียนยังไม่ครบ ตรวจร้านจริงในพื้นที่ก่อนสรุปว่าเป็นช่องว่าง', en: 'Fewer can mean room, little demand, or a register still being filled: check the real shops on site before calling it a gap'}},
    'peers-many': {id: 'peers-many', lens: 'obstacle', state: 'derived', args,
      th: '{0}มีมากกว่าอำเภอที่คล้ายกัน: {1}', en: '{0} has more than the districts most like it: {1}', basis, when: when(true),
      next: {th: 'สำหรับธุรกิจหมวดเดียวกันคือคู่แข่งที่หนาแน่น สำหรับหมวดอื่นคือแรงดึงคนเข้าพื้นที่ ดูว่าร้านเหล่านี้กระจุกอยู่ที่ไหน', en: 'For the same kind of business this is dense competition, for another it pulls people in: see where these shops cluster'}},
  };
  /** `at` is the district's address in the packs, `PTE/D/1303`; `name` the label of the district in the caller's words. */
  const cardsOf = (at, name) => {
    const area = areaOf(index, packOf(at.split('/')[0]), at), out = [];
    if (!area || area.sx || !area.sn) return out;
    const read = PEER_SETS.map(id => ({id, n: area.c[id], x: area.x[id]})).filter(r => r.n != null && r.x && r.x[1] >= PEER_MIN);
    const few = read.filter(r => r.n < FEWER * r.x[0]).sort((a, b) => a.n / a.x[0] - b.n / b.x[0]);
    const many = read.filter(r => r.n > MORE * r.x[2]).sort((a, b) => b.n / b.x[2] - a.n / a.x[2]);
    const like = label(`pa:${at}`, area.sn.map(n => n[0]).join(' '), area.sn.map(n => n[1]).join(', '));
    const items = rows => rows.slice(0, MAX_SETS).map(r => {
      const d = sets[r.id], key = label(`pk:${r.id}`, d.th, d.en);
      label.unit(key, d.unitTh, d.unitEn);
      return [key, r.n, Math.round(r.x[0]), Math.round(r.x[2])];
    });
    if (few.length) out.push(['peers-few', name, items(few), like]);
    if (many.length) out.push(['peers-many', name, items(many), like]);
    return out;
  };
  return {rules, cardsOf, source: {schema: index.schema, builtOn: index.builtOn}};
}
