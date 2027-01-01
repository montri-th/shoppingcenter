# CityMETER: ศูนย์การค้า (Shopping centers)

**Live demo: [montri-th.github.io/shoppingcenter](https://montri-th.github.io/shoppingcenter/)** · [Source repository](https://github.com/montri-th/shoppingcenter) · [Product statement](PRODUCT_STATEMENT.md) · [วิธีจัดทำข้อมูล](DATA_METHOD.md)

ย่านนี้มีพื้นที่ค้าปลีกแบบไหนอยู่แล้ว ของใคร มีร้านอะไรอยู่ข้างใน และอะไรกำลังจะเปิด: แผนที่เมือง 3 มิติของศูนย์การค้า ตลาด และสถานที่ค้าปลีกในไทย ที่นับเฉพาะสถานที่ที่ผ่านนิยาม แยกประเภทก่อนเทียบ และเปิดดูที่มาได้ทุกช่อง หน้าตาและพฤติกรรมเดียวกับ [CityMETER: Luxury Brands](https://montri-th.github.io/luxurybrands/) แต่หน่วยของข้อมูลคือ **สถานที่ค้าปลีก** และหน่วยพื้นที่คือ **เขต/อำเภอตามขอบเขตทางการ**

ชื่อบนหน้าจอ (เจ้าของสั่ง 25 ต.ค. 2569): ไทย **ศูนย์การค้า** · อังกฤษ **Shopping centers** — ความหมายของชุดข้อมูลยังเป็นศูนย์การค้าและสถานที่ค้าปลีกตามนิยามเดิม

**Release 0.16.3 · Research snapshot: export 14 ธ.ค. 2569 · แท็บไซต์ 16 ธ.ค. 2569 (ข้อมูลตรวจถึง 14 ธ.ค. 2569) · Grain: หนึ่งสถานที่ (site / parent complex / retail component แยกแถว) · สถานะ: public research demo ไม่ใช่ production release**

## ตัวเลขของ snapshot นี้

ที่มา: CityMETER Shopping Centers & Retail Venues Research Master แท็บ 01_VENUES (export ทั้งชีต 14 ธ.ค. 2569 รุ่น 0.16.0 และ 79 แถวที่เพิ่ม 31 ธ.ค. 2569 รุ่น 0.28.0 · 11,765 รายการ · คิวตรวจนิยามยังเป็น 0) · ขอบเขต: รูปเขตกรมแผนที่ทหาร (RTSD 2562) ชุดเดียวกับ CityMETER production ใช้รหัสเขตของ OpenGISData-Thailand (commit `fafcea1`) และรหัสจังหวัดของ CityMETER production · ค่าล่าสุดอ่านจาก `meta.counts` ใน [data/venues.json](data/venues.json) เสมอ ตารางนี้เป็นภาพ ณ วันที่ข้างต้น

| สิ่งที่นับ | จำนวน | ความหมาย |
|---|---:|---|
| ทะเบียนทั้งหมด | 11,765 รายการ | ทุกอย่างที่เคยถูกเรียกว่าพื้นที่ค้าปลีก ไม่ใช่จำนวนศูนย์การค้าที่เปิดจริง |
| ผ่านนิยาม retail venue | 6,777 รายการ | ด้วยหลักฐานปัจจุบัน 920 · ตามกฎรายประเภทที่เจ้าของข้อมูลยอมรับ 5,627 (ตลาด 4,219 · สถานีบริการน้ำมันที่มีร้านค้า 1,173 · ร้านหลักกับกิจการที่สอง 120 · มีหลายกิจการอยู่ภายใน 65 · อื่น ๆ 50 รวมศูนย์อาหาร 1) · หลักฐานย้อนหลัง 225 · โครงการอนาคต 5 |
| นับได้ (หักที่ไม่นับแยก 180: พื้นที่ย่อย 138 · อาจซ้ำ 29 · รอตรวจการนับ 12 · บริบทหลายสถานที่ 1) | 6,597 แห่ง | เปิดอยู่หรือรอยืนยันสถานะ 6,582 · กำลังจะเปิด 4 · ปิดแล้ว 11 · รวมพื้นที่ค้าปลีกที่เป็นศูนย์การค้าหรือคอมมูนิตี้มอลล์แต่โครงการแม่ไม่อยู่ในชุดที่ผ่านนิยาม 23 แห่ง (D6; รอบ 0.28.0 เพิ่ม 5 แห่งในอาคารสำนักงาน; 11 แห่งนับเพราะ D36 อ่านชื่อว่าเป็นศูนย์) · รอบ 0.1.28 สยามสแควร์วัน สยามสเคป และเซ็นเตอร์พอยต์เป็นพื้นที่ย่อยของสยามสแควร์ ทั้งบล็อกนับครั้งเดียว (D41) · รอบ 0.13.0 ทะเบียนพัก 13 แถวที่อาจซ้ำกับโครงการเดียวกัน ทุกแถวมีศูนย์ที่ยังนับอยู่ห่างไม่เกิน 165 ม. |
| มีพิกัดในเขต/อำเภอ (จาก 6,582) | 6,290 แห่ง | 77 จังหวัด 741 เขต/อำเภอ · 292 แห่งไม่มีพิกัดที่ผ่านเกณฑ์ (รอบ 0.28.0 เพิ่ม 43 แห่งที่มีพิกัดและ 10 แห่งที่ยังไม่มี; รอบ 0.16.0 ไธม์ บางนา และตลาดสดเทศบาลตำบลศรีสงครามได้พิกัด ตลาดใหม่อีก 13 แห่งยังไม่มี; รอบ 0.13.0 ศูนย์ 14 แห่งที่ทะเบียนพักไว้ออกจากชุดที่นับ และสถานที่ 4 แห่งในชลบุรีที่พิกัดอยู่นอกรูปเขตใช้อำเภอตามชื่อในทะเบียน (D72); รอบ 0.11.0 แถวใหม่ของรอบวิจัย VR-2026-11-24 ส่วนใหญ่ยังไม่มีพิกัด และจุดจาก OpenStreetMap แบบ site area และ POI node อ่านเป็นมีพิกัดตามคำตัดสินของเจ้าของ 25 พ.ย. 2569; รอบ 0.9.1 ตลาดนัดจตุจักรเข้ามาพร้อมพิกัดจากชีต; รอบ 0.9.0 เพิ่มจุดที่เจ้าของอนุญาต 4 แห่ง: มาร์เก็ตวิลเลจ รังสิต · มาร์เก็ตวิลเลจ ภูเก็ต · BALM · ท็อปส์ พลาซ่า พิจิตร; รอบ 0.1.27 เพิ่มจุดที่เจ้าของระบุ 29 แห่ง เช่น สยามสแควร์ เดอะ ปาร์ค ไลฟ์ อินเด็กซ์ มอลล์ 5 สาขา และโฮมโปร 7 สาขา; รอบนี้เพิ่มจุดในอาคารที่ OpenStreetMap ตั้งชื่อตามสถานที่ 21 แห่ง และย้าย 2 หมุดเข้าอาคาร; รอบก่อนตรวจจุดค้าปลีก 31 แห่ง: เลือกจุดอ้างอิง 23 แห่ง อีก 8 แห่งรอหลักฐาน) · ตั้งแต่ 0.13.0 ไม่มีสถานที่ที่นับได้ซึ่งอยู่นอกทุกเขต |
| ตรวจแล้ว ยังยืนยันไม่ได้ | 4,980 รายการ | `reviewed_definition_unconfirmed` · บนแผนที่เป็นจุดเทาเงียบ 4,928 จุด ซ่อนได้ ค้นหาได้ ไม่นับในตัวเลขใด ๆ (D4) · รอตรวจ 0 |
| ทะเบียนสรุปว่าไม่ใช่สถานที่แยก | 8 รายการ | รวมโครงการแม่ที่เป็นบริบท ดุสิต เซ็นทรัล พาร์ค (ห้างที่นับคือ เซ็นทรัล พาร์ค) · ไม่แสดงและไม่นับ |
| อาคารของสถานที่ที่มีรูปทรงผ่านเกณฑ์ | 77 สถานที่ (75 อยู่ในชุดที่นับได้) | 130 รูปทรง: parts 10 สถานที่ · footprint อย่างเดียว 67 สถานที่ · สถานที่อื่นแสดงอาคารที่หมุดตั้งอยู่จากแผนที่ฐานเมื่อหาได้ |
| ไซต์หลายอาคาร (แท็บไซต์ของชีตวิจัย อ่านกลับ 8 พ.ย. 2569 หลังแยกสถานที่ D42 เพิ่ม One Bangkok D43 และบล็อกสยามสแควร์ D44 · ฟิวเจอร์พาร์ค และ สเปลล์ 16 ธ.ค. 2569 D76) | 394 สถานที่ · 5,764 อาคาร | 60 จังหวัด · ตลาด 262 · ศูนย์การค้า 85 · คอมมูนิตี้มอลล์ 41 · เอาท์เล็ต 4 · ไฮเปอร์มาร์เก็ตที่มีร้านเช่า 2 · ขอบเขตจาก OpenStreetMap ตรวจด้วยกฎอัตโนมัติ 387 · ผังของผู้ดำเนินการ 3 · ตามคำตอบเจ้าของ 2 (เมกาบางนา · One Bangkok) · บล็อกตามที่เจ้าของกำหนด 1 (สยามสแควร์ 45 จุด · บนแผนที่ 38 อาคาร) · ไม่ใช่โฉนดหรือกรรมสิทธิ์ |
| ร้านที่ชุดข้อมูลร้านค้ายืนยันว่าอยู่ข้างใน (ความสัมพันธ์แบบ primary ในทะเบียน) | 1,630 รายการใน 426 สถานที่ที่นับได้ | ประวัติ — หน้าเว็บรุ่น 0.1.8 ไม่ใช้ตัวเลขนี้แล้ว (D22) · 74 รายการของ 43 สถานที่ที่เพิ่มหลัง 26 ต.ค. ยังไม่อยู่ในรายชื่อร้าน |
| รายชื่อร้านข้างใน (ทุกตัวเลข “ร้านข้างใน” ของหน้าเว็บ · 25 ธ.ค. 2569 รุ่น 0.22.0) | 28,715 รายการ ใน 839 สถานที่ | รายชื่อจาก 26 ชุดข้อมูลแบรนด์ 10,224 รายการใน 794 สถานที่ (15 ชุดอ่านใหม่จากชีตวิจัย export 25 ธ.ค. 2569 ชุดอื่นตรวจถึง 7 พ.ย.) และรายการตามไดเรกทอรีทางการของศูนย์ 18,491 รายการใน 236 ศูนย์ (806 รายการของไดเรกทอรีตรงกับร้านที่เพิ่มในรายชื่อแบรนด์ จึงไม่นับซ้ำ) · รุ่น 0.16.0–0.21.5: 26,515 รายการใน 705 สถานที่ = แบรนด์ 7,218 รายการ + ไดเรกทอรี 19,297 รายการใน 243 ศูนย์ (export 14 ธ.ค. 2569 รุ่น 0.16.0: ไธม์ บางนา 17 ร้าน · รุ่น 0.11.0: 185 รายการที่ตอนนี้ตรงกับร้านในรายชื่อแบรนด์ตามชื่อและชั้นไม่นับซ้ำ · รอบ 0.9.1 19,465 รายการ · รอบก่อน 14,958 รายการใน 65 ศูนย์ · D38, 0.1.27: แสดงได้ทันทีโดยไม่ต้องรอผูกแบรนด์ · ไม่รวมเคาน์เตอร์ในห้างสรรพสินค้า จุดบริการ และร้านที่ยังไม่เปิด · รายการที่รายชื่อแบรนด์แสดงอยู่แล้วไม่นับซ้ำ) · แบรนด์ในห้างสรรพสินค้า 7,268 แบรนด์ใน 18 ศูนย์ แสดงเป็นหมวดแยก ไม่นับเป็นร้าน (D40, 0.1.28) · สถานที่ที่มีพื้นที่ย่อยแสดงร้านของพื้นที่ย่อยด้วย (D41: สยามสแควร์ 42 · เกษรวิลเลจ 22) · ชุดแบรนด์: คงรหัสและข้อเท็จจริงเดิมทั้ง 7,108 รายการ · เพิ่ม 110 รายการและเสริมหลักฐานเดิม 16 รายการ · รวมการแสดงผล 6 รายการของโซน One Bangkok ไว้ที่ retail parent พร้อมคง child IDs · True Digital Park 122 รายการจาก 17 ชุด · รายการรอยืนยันยังมีคิวแยก |

ข้อค้นพบแรก (คำนวณใหม่ทุกครั้งจากข้อมูล ไม่ใช่ค่าคงที่ · D33 ตั้งแต่ 0.1.19): หน้าแรกนับศูนย์การค้า คอมมูนิตี้มอลล์ และเอาท์เล็ต แล้วเรียงเขตตามจำนวน — **61 จาก 253 แห่งของกรุงเทพฯ (24%) อยู่ใน ปทุมวัน 25 · วัฒนา 23 · คลองเตย 13 บนพื้นที่ 34.5 จาก 1,571.4 ตร.กม. (2.2%) · 38 จาก 61 แห่ง (62%) อยู่ในระยะ 500 ม. จากสถานีรถไฟฟ้าที่เปิดให้บริการ เทียบกับ 76 จาก 192 แห่ง (40%) ในเขตอื่นของกรุงเทพฯ** (ระยะเส้นตรงระหว่างจุดอ้างอิง · สถานีจาก CityMETER · Transit release `transit-data-2026-10-31-r1` · เป็นจำนวนสถานที่ ไม่ใช่ยอดขาย footfall ค่าเช่า หรืออัตราว่าง) · ใต้ตัวเลขมีบรรทัดบอกว่ากรุงเทพฯ ยังมีสถานที่ประเภทอื่นอีก 728 แห่ง (นับแห่งที่ยังไม่มีพิกัดด้วย ตัวเลขเดิมในเอกสารนี้ 690 นับเฉพาะแห่งที่มีพิกัด) พร้อมปุ่ม “ดูทุกประเภท” (D39) · ก่อน 0.1.19 (D1, ทุกประเภท เรียงตามความหนาแน่น): **51 จาก 908 แห่งของกรุงเทพฯ (6%) อยู่ใน 3 เขตที่แน่นที่สุด — สัมพันธวงศ์ พระนคร บางรัก — บนพื้นที่ 10.8 จาก 1,571.4 ตร.กม. (0.7%) หรือแน่นกว่าค่าเฉลี่ยของกรุงเทพฯ ราว 8 เท่า** ตัวหารคือสถานที่ที่นับได้และมีพิกัดในกรุงเทพฯ (เป็นจำนวนสถานที่ ไม่ใช่ยอดขาย footfall ค่าเช่า หรืออัตราว่าง) · อำเภอที่มีมากที่สุดในประเทศ: เมืองเชียงใหม่ 107 แห่ง

ตลาดเป็นกลุ่มใหญ่ที่สุดของชุดนี้ (4,083 จาก 6,290 แห่งที่มีพิกัด) รองลงมาคือสถานีบริการน้ำมันและจุดพักรถ (1,336) ไฮเปอร์/ซูเปอร์มาร์เก็ตที่มีร้านเช่า 337 · ศูนย์การค้า 306 · คอมมูนิตี้มอลล์ 205 · เอาท์เล็ต 11 · อื่น ๆ 7 (รวมศูนย์อาหาร 1) · พื้นที่ค้าปลีกในโครงการ 5 ตลาดส่วนใหญ่ยังมีสถานะปัจจุบันแบบรอยืนยัน — นับใน “เปิดอยู่หรือรอยืนยันสถานะ” ตามกฎเดิม และแผงสถานที่บอกสถานะของแต่ละแห่ง

## ใช้งาน

```sh
npm start        # http://127.0.0.1:4173/
npm test         # Node ≥ 20
```

ไม่มี build step และไม่มี framework: HTML/CSS + ES modules ไลบรารีภายนอกสองตัว: MapLibre GL 5.6.2 (pin ไว้ใน `js/vendors.js`) และ amCharts 5.20.8 สำหรับกราฟ (bundle ไว้ใน `vendor/amcharts5/` พร้อม LICENSE — free linkware licence คงโลโก้ amCharts ทุกกราฟ; ถ้าโหลดไม่ได้ใช้กราฟ HTML แทน) basemap และมวลอาคารจาก [OpenFreeMap](https://openfreemap.org/) (OpenMapTiles schema, ข้อมูล OpenStreetMap) ชุดทดสอบตรวจสัญญาข้อมูล (ตัวเลขตรงกับ meta, รหัสจังหวัด/เขตตรง production, ไม่มีลิงก์หรือรหัสไฟล์ภายใน, ทุกสถานะและบทบาทการนับถูกจัดกฎ), การนับ, ข้อค้นพบแรก, สเกลสี LDS 41 ระดับ, แผงข้อมูล, โลโก้, หมุด, อาคารของหมุด, มวลอาคาร, กราฟ, breadcrumb และ import map ของ cache tag ส่วนหน้าจอจริงตรวจในเบราว์เซอร์แยกต่างหาก ([handoff/VERIFICATION.md](handoff/VERIFICATION.md))

## สิ่งที่สำรวจได้

- **ข้อค้นพบก่อน (Aha first):** หน้าแรกเป็นเมือง 3 มิติที่โฟกัส 3 เขตที่มีสถานที่ต่อ ตร.กม. สูงสุดของจังหวัดที่มีเขตหนาแน่นที่สุด พร้อมตัวตั้ง ตัวหาร บริบทพื้นที่ และความแน่นเทียบค่าเฉลี่ย คำสั่งถัดไป: ดูทุกเขต (`?areas=all`) · ทั้งประเทศ · เทียบพื้นที่ · ไม่มี caveat บนหน้าจอ — วิธีและข้อจำกัดอยู่ในรายการ “หลักฐานรายช่อง” (พับไว้) วิธีใช้ และเอกสาร
- **นับเฉพาะที่ผ่านนิยาม:** ผ่านด้วยหลักฐาน หรือด้วยกฎรายประเภทที่เจ้าของข้อมูลยอมรับ (Owner-stated: ตลาด สถานีบริการน้ำมันที่มีร้านค้า และอื่น ๆ — หลักฐานรายช่องบอกว่าผ่านทางใด) · โครงการแม่ไม่บวกกับพื้นที่ย่อย · พื้นที่ค้าปลีกที่เป็นศูนย์การค้าแต่โครงการแม่ไม่อยู่ในชุดที่ผ่านนิยามนับเป็นสถานที่ของตัวเอง (D6) · รายการที่อาจซ้ำหรือการนับแยกยังรอตรวจไม่นับ · กำลังจะเปิดและปิดแล้วแยกไว้ · รายการที่ยังยืนยันไม่ได้เป็นจุดเทาเงียบที่ zoom ≥ 11 ไม่อยู่ใน tab order ซ่อนได้ (`?pending=0`)
- **8 กลุ่มประเภทพร้อมรูปทรงกำกับ:** ศูนย์การค้า · คอมมูนิตี้มอลล์ · ตลาด · ไฮเปอร์มาร์เก็ตและซูเปอร์มาร์เก็ตที่มีร้านเช่า · พื้นที่ค้าปลีกในโครงการ · เอาท์เล็ต · สถานีบริการน้ำมันและจุดพักรถ · อื่น ๆ (สี `landometer-series-10-v8` + รูปทรง ไม่พึ่งสีอย่างเดียว)
- **พื้นที่:** ทั้งประเทศ = กรอบจังหวัดระบายจำนวนสถานที่ (LDS `count`) · จังหวัด = เขต/อำเภอระบายสถานที่ต่อ ตร.กม. (LDS `density.area`) · ใช้ครบ 41 สีของ LUT ตามลำดับค่าของพื้นที่ที่อ่าน (D8) คำอธิบายแผนที่แสดงทั้ง 41 สีพร้อมค่า · ศูนย์ที่วัดได้มีเส้นขอบศูนย์ แยกจากไม่มีข้อมูล · HEX เดียวกันทั้งสองธีม
- **ลงถึงแขวงและตำบล:** เปิดเขตหรืออำเภอแล้วเห็นแต่ละแขวงหรือตำบลในสเกลสีเดียวกัน พร้อมจำนวนแห่งและความหนาแน่น กดที่แผนที่ ป้ายชื่อ หรือรายการในแผงเพื่อเปิด แล้วเห็นสถานที่ในแขวงนั้น แห่งที่ยังระบุแขวงหรือตำบลไม่ได้แสดงจำนวนแยกไว้
- **สถานที่:** กดหมุดหรืออาคาร = อาคาร 3 มิติมองเฉียงมุมแบบ 2 จุดลับตา เต็มพื้นที่แผนที่ที่ว่างทุกครั้ง (D16) · แผงขึ้นด้วยโลโก้และชื่อ แล้วตัวเลขหลัก (ร้านข้างใน ค่าที่รายงาน ปีที่เปิด) ลิงก์ของศูนย์ (เว็บไซต์ · รายชื่อร้าน ไม่แสดงเบอร์โทรตั้งแต่ 0.21.5) ผู้บริหาร เวลาเปิด ขนาด (ค่าประมาณเดิมขึ้นต้นด้วย “ราว” เฉพาะแผงนี้ ไม่รวม ไม่จัดอันดับ — D3) ที่อยู่ (D18) · ร้านข้างในพร้อมลิงก์ไป Luxury Brands เมื่อเปิดสถานที่เดียวกันได้ · พื้นที่ย่อยและโครงการแม่ · หลักฐานรายช่องพร้อมวิธี วันที่ตรวจ และพิกัด · รหัส `venue_id` / Shopping Center id
- **รอบศูนย์นี้ (0.4.0):** แผงของศูนย์การค้า คอมมูนิตี้มอลล์ และเอาท์เล็ต 499 แห่ง บอกว่าในรัศมีเส้นตรง 1 · 3 · 5 กม. มีที่อยู่อาศัย ที่พัก ที่ทำงาน การเดินทาง และร้านกลุ่มไหนมากหรือน้อยกว่าศูนย์อื่น (อันดับเทียบ 488 ศูนย์ที่มีพิกัด หรือศูนย์ประเภทเดียวกัน · กราฟ amCharts · ตารางทุกรัศมี) ค่าของพื้นที่ที่ศูนย์ตั้งอยู่จาก CityMETER production ลิงก์ข้อมูลรายวัน และสมมติฐานจากกฎว่าใครน่าจะอยู่รอบศูนย์และช่วงไหนน่าจะคึก (พับไว้ ไม่ใช่ข้อมูลวัดจริง) — วิธีใน `DATA_METHOD.md` §15
- **มือถือ:** แผนที่มาก่อนเสมอ แผงล่างซ่อนไว้ · การ์ดเหนือแผนที่บอกข้อค้นพบ หรือชื่อ/โลโก้ของสถานที่ เขต หรือผลค้นหา พร้อมปุ่ม “ดูรายละเอียด” (D17)
- **อาคาร 3 มิติ:** สีน้ำเงิน = อาคารของสถานที่ (รูปทรงที่ตรวจแล้ว) หรือ **อาคารที่หมุดตั้งอยู่** สำหรับทุกหมุดที่นับได้ทั้ง 8 ประเภท (เจ้าของสั่ง 25 ต.ค. 2569: หมุดอยู่ในรูปทรงอาคารของแผนที่ฐาน OpenStreetMap หรือห่างขอบไม่เกิน 3 ม. — ไม่ใช้ชื่อหรืออาคารที่ใกล้ที่สุด) · มวลอาคารของเมืองอ่านได้รอบจุดที่ผู้ใช้กำลังดูทั่วประเทศ (จางลงตามระยะจากหมุดในโฟกัสและจากกลางภาพ) · “มุมสถาปนิก” จัดภาพอาคารใหม่
- **breadcrumb:** ประเทศไทย › จังหวัด › เขต/อำเภอ › แขวง/ตำบล › สถานที่ ด้วยรหัสของ CityMETER production (`?province=BKK&district=1007&venue=<venue_id>`)
- **กราฟ (amCharts):** เขตที่แน่นที่สุด (สลับเรียงตามแห่ง/ตร.กม. หรือจำนวน สีเดียวกับแผนที่) · ประเภทในแต่ละพื้นที่ (สัดส่วนหรือจำนวน ซ่อน/แสดงประเภทจากปุ่มคำอธิบาย) · ผู้บริหาร (สัดส่วนจำนวนสถานที่ ไม่ใช่ market share) · ชี้เพื่อดูตัวเลข กดหรือ Enter เพื่อเจาะลง · ตารางสถานที่ทีละ 25 แถว
- **ไอคอน LDS:** Material Symbols Rounded (FILL 0 / wght 300) คู่กับคำสั้น ๆ บนปุ่ม แท็บ และหัวข้อ ไม่ใช้แทนคำหรือหลักฐาน
- **ค้นหา:** ชื่อไทย/อังกฤษ ชื่อเรียกอื่น ผู้บริหาร รหัส และ**แบรนด์ในรายชื่อร้าน** (substring หลัง normalize ไม่ fuzzy) รายการที่ยังยืนยันไม่ได้ติดป้ายสถานะและว่าไม่นับ
- **ร้านข้างใน (0.1.6):** ชิปส่วนผสมร้านตามหมวด กดเพื่อดูเฉพาะหมวด · “เทียบศูนย์ใกล้เคียง” ในรัศมี 5 กม. บอกหมวดและแบรนด์ที่ศูนย์ใกล้เคียงมีแต่ยังไม่อยู่ในรายชื่อของที่นี่ และแบรนด์ที่มีที่นี่ที่เดียว · หน้าแบรนด์ `?brand=<key>` บอกสถานที่ที่มีแบรนด์ในรายชื่อ จังหวัด และแบรนด์ที่มักอยู่ร่วมกัน โดยแผนที่ระดับประเทศระบายจังหวัดด้วยจำนวนสถานที่ที่มีแบรนด์นั้น
- ไม่มีลิงก์เอกสารภายในในหน้าเว็บหรือไฟล์ข้อมูล · missing ไม่แสดงเป็น 0

## อัปเดตข้อมูล

เว็บรองรับทะเบียนที่โตขึ้นโดยไม่ต้องแก้โค้ด: จุดทั้งหมดวาดด้วย GPU layer, หมุด DOM เฉพาะส่วนที่โฟกัส (≤ 600 ไม่เช่นนั้นเป็นสัญลักษณ์ GPU), รายละเอียดสถานที่แยกเป็น shard ที่เพิ่มจำนวนเองตามขนาดทะเบียน, อาคารของหมุดคำนวณเฉพาะหมุดในภาพ และตัวเลข ข้อค้นพบแรก สเกลสี และตารางสรุปคำนวณใหม่จากข้อมูลทุกครั้ง

1. Export แท็บของ Research Master เป็น CSV ลงโฟลเดอร์เดียว: `01_VENUES`, `09_RELATIONSHIPS`, `10_VENUE_LOGOS` และ `13_BUILDING_LINKS` (ชื่อไฟล์ลงท้ายด้วย `<แท็บ>.csv`) พร้อมโฟลเดอร์ geometry bundle ที่แตก zip แล้ว และโฟลเดอร์ไฟล์โลโก้ใหม่ (ถ้ามี)
2. รันคำสั่งเดียว:
   ```sh
   npm run data:refresh -- <csv-export-dir> <geometry-bundle-dir> [<logo-files-dir> ...]
   ```
   สคริปต์ดึงขอบเขต (commit ที่ pin ไว้) และรหัสจังหวัด/เขตของ production ไว้ใน `.cache/` ครั้งแรก แล้วสร้าง `data/*`, ทะเบียนโลโก้ (ใช้ไฟล์ที่ SHA-256 ตรงกับชีตเท่านั้น และเก็บไฟล์เดิมไว้), ตาราง noscript และ JSON-LD จากนั้นรัน `npm test` และพิมพ์ตัวเลขสรุป
3. อ่าน [data/build-report.json](data/build-report.json) (สคริปต์พิมพ์รายการ REVIEW ก่อนรัน test): ค่า `venue_qualification_status` ใหม่ที่อ่านด้วยกฎ `fallback` (ถือเป็นรอตรวจ ไม่นับ และทำให้ test ไม่ผ่านจนกว่าจะจัดเข้ากฎใน `qualification_rule()` ของ `scripts/build-data.py`; สถานะ `owner_<กฎ>_definition_accepted_*` อ่านเป็นกฎของเจ้าของโดยอัตโนมัติ และควรเพิ่มชื่อไทยของกฎใน `OWNER_RULES` ของ `js/model.js`) · `count_role` ใหม่ของแถวที่ผ่านนิยาม (ไม่นับและทำให้ test ไม่ผ่านจนกว่าจะจัดเข้า `COUNTED_ROLES` / `COMPONENT_ROLES` / `HELD_ROLES`) · `venue_type` ที่ผ่านนิยามแต่จัดกลุ่มด้วย keyword (เพิ่มเข้า `TYPE_GROUP`) · คำของ `coordinate_status` ที่อ่านเป็นจุดที่เลือกแล้ว · พื้นที่ย่อยที่ไม่มีโครงการแม่
4. ตรวจหน้าจอใน `npm start` ทั้งจอแคบและ desktop สองธีม เปลี่ยน cache tag `?v=` ของ entry ใน `index.html` แล้วรัน `python3 scripts/build-static.py` (import map พาทุก module ไปที่ tag ใหม่) จากนั้น commit, push `main`, รอ Pages แล้ว `npm run handoff:manifest` และ `npm run verify:live` ผล local ไม่ใช่หลักฐานแทน live URL และอาคาร 3 มิติต้องตรวจในเบราว์เซอร์ที่โหลด tile ของ OpenFreeMap ได้จริง
5. ตัวเลขในเอกสาร (ตารางข้างบน, Product Statement §2.2, `docs/BUILD_CARD.md`) เป็นภาพของ snapshot ให้แก้พร้อมกันในรอบเดียวกัน

## Data and method

อ่าน [Product statement](PRODUCT_STATEMENT.md) และ [DATA_METHOD.md](DATA_METHOD.md) ก่อนตีความผล: นิยามและการนับ ตารางจับคู่กลุ่มประเภทและผู้บริหาร วิธีระบุพื้นที่ อาคารของหมุด สเกลสี ข้อจำกัด และความต่างของหลักฐานที่รอเจ้าของตัดสิน

- Research Master ใน Google Sheets และ CityMETER Dataset Registry (internal working reference; public demo data: [data/venues.json](data/venues.json))
- [CityMETER Shopping Center production](https://landometer.com/v3/citymeter?d=shoppingCenter) — รหัสจังหวัด/เขตและ CityMETER id
- รูปเขตกรมแผนที่ทหาร (RTSD 2562) ผ่าน [geoBoundaries](https://www.geoboundaries.org/) / OCHA HDX — ขอบเขตจังหวัดและเขต/อำเภอ (CC BY 3.0 IGO) ชุดเดียวกับ CityMETER production
- [OpenGISData-Thailand](https://github.com/chingchai/OpenGISData-Thailand) — รหัสและชื่อเขต/อำเภอที่ใช้จับคู่ (CC BY 4.0)
- [OpenStreetMap](https://www.openstreetmap.org/copyright) ผ่านไฟล์ประเทศไทยของ [Geofabrik](https://download.geofabrik.de/asia/thailand.html) — ถนน ราง และแม่น้ำบนแผนที่คนรอบศูนย์ (`data/residents-map/`, ODbL 1.0)

## Assets, สิทธิ์ และการตรวจ

ใช้ LDS **0.9.7 / v0.9.7-owner.1** (`standalone-0.9.7-r1`, `color-srgb-10`, SHA-256 `d3085cbc…d432d96`) เฉพาะค่าที่หน้านี้ใช้: tokens ใน [assets/theme.css](assets/theme.css), LUT 41 ค่าของ `count` และ `density.area` ใน [js/scales.js](js/scales.js) (ใช้ครบทั้ง 41 ค่าบนแผนที่ คำอธิบายแผนที่ และกราฟ), categorical series 1–10, fonts ใน `assets/lds/build-kit/` (OFL) และไอคอน Material Symbols Rounded: ชุด nav-7 ที่อนุมัติ (ไม่แก้ไบต์) กับชุด pictogram/UI 40 ตัว (`assets/icons/material-pictogram-300.*`, test exception ที่เจ้าของอนุมัติ 22 ต.ค. และสั่งเพิ่ม 25 ต.ค. 2569 — ยังไม่ขึ้นทะเบียนใน LDS) ไม่แนบคลัง LDS ทั้งชุด ไฟล์ asset บันทึกขนาดและ SHA-256 ใน [assets/manifest.json](assets/manifest.json) และทุกไฟล์ของ repository ใน `handoff/handoff-manifest.json` (สร้างด้วย `npm run handoff:manifest`) ผล hash ตรงไม่ใช่การรับรองว่าหน้าจอผ่านการตรวจหรือเป็น production

คง attribution ของ OpenFreeMap / OpenMapTiles / OpenStreetMap, กรมแผนที่ทหาร (RTSD) ผ่าน geoBoundaries / OCHA (CC BY 3.0 IGO) และ amCharts — เครดิตแผนที่เป็นบรรทัดเล็กใต้แผนที่ในแถบล่าง และรายการเต็มอยู่ในวิธีใช้ “ที่มาของแผนที่” ไม่วางบนแผนที่ (r28) (โลโก้บนกราฟตาม free licence; [vendor/amcharts5/LICENSE](vendor/amcharts5/LICENSE)) รูปทรงอาคารของสถานที่มาจาก OpenStreetMap (ODbL) ผ่าน geometry bundle ของ CityMETER — README ของ bundle ระบุว่าการที่ production ใช้ได้ไม่ได้พิสูจน์สิทธิ์เผยแพร่ต่อแบบเปิดโดยลำพัง จึงคง field สิทธิ์ของแต่ละรูปทรงไว้ · อาคารที่หมุดตั้งอยู่เป็นรูปทรงจาก tile ของแผนที่ฐาน (© OpenStreetMap contributors) วาดบนเครื่องผู้ใช้ ไม่ได้เก็บเป็นไฟล์ข้อมูล

โลโก้สถานที่มาจากทะเบียน `10_VENUE_LOGOS` ของ Research Master: ครบ 113 ไฟล์ที่ตรวจ SHA-256 ตรงกับทะเบียนแล้ว ผูกกับ 108 สถานที่ที่นับได้ ([data/venue-logos.json](data/venue-logos.json)) สถานที่ที่ไม่มีโลโก้ในทะเบียนแสดงชื่อแทน ใช้ไฟล์ต้นฉบับไม่แก้สีหรือสัดส่วน ค้นด้วย `venue_id` เท่านั้น การรวบรวมไฟล์ไม่ใช่ใบอนุญาตเครื่องหมายการค้า สิทธิ์ยังเป็นของเจ้าของ

ทุกแถวในทะเบียนยังมี `release_status` แบบ hold (ตัวตน รูปทรง สิทธิ์ และฟิลด์ที่เหลือ) หน้านี้จึงเป็น research demo ที่เจ้าของให้เผยแพร่ ยังต้องมีกระบวนการอัปเดต สิทธิ์ข้อมูล และ field validation ก่อนยกระดับเป็น production dataset

## รายชื่อร้านในแผงสถานที่ — รุ่น 0.1.1 (`20261025-r9a`)

ปรับเฉพาะ “ร้านข้างใน”: แสดงชื่อร้านและโลโก้เมื่อมี เริ่ม 10 รายการ กดดูเพิ่มครั้งละไม่เกิน 10 จนครบ การโหลดรายชื่อเป็นส่วนเสริมหลังเลือกสถานที่ ไม่ขวางแผนที่ และการดูเพิ่มไม่ขยับกล้อง

เทียบ registry และ stable outlet IDs ล่าสุด 25 ต.ค. 2569: แสดง 2,230 รายการใน 461 สถานที่ จาก 2,232 source observations; 1,609 รายการมีโลโก้จากไฟล์เดิมที่ตรวจ SHA-256 แล้ว 178 ไฟล์ รายชื่อประกอบด้วย primary links เดิม 1,579 รายการที่อยู่ในชุดเผยแพร่ บวก official chain named-host 644 รายการ และ Grocery parent/tenant locatives 7 รายการ รวม Big C Foodplace ที่ PARC Bangna ไม่รวม candidate, ร้านใกล้เคียง หรือ venue ที่ยังไม่ผ่านนิยาม รายชื่อยังไม่ใช่ tenant census ทุกศูนย์หรือคำยืนยันการเปิดวันนี้

ลำดับเป็นการประเมินบทบาทต่อศูนย์จากร้านหลัก รูปแบบศูนย์และ positioning ทางการที่มีหลักฐาน (11 ศูนย์) ไม่ใช่อันดับยอดเข้าชมหรือยอดขาย บทบาทเท่ากันเรียงชื่ออย่างคงที่ วิธีและขอบเขตอยู่ในหลักฐานรายช่องและ [DATA_METHOD.md](DATA_METHOD.md) §9 จำนวนในแผงใช้ roster ล่าสุด; ตัวเลขรวมของแผนที่/การ์ด/ย่าน/กราฟยังใช้ snapshot เดิมเพื่อคงพฤติกรรมเดิมตามขอบเขตงาน

ไฟล์ที่เกี่ยวข้อง: `js/tenants.js`, `data/tenants/`, `data/tenant-profiles.json`, `assets/tenant-logos-manifest.json`, `scripts/build-tenant-data.py` และ tests ของ tenant build/interaction ผลการสร้างอยู่ใน `data/tenants/build-report.json` สร้างซ้ำจาก reviewed interchange ด้วย `python3 scripts/build-tenant-data.py --observations <reviewed-tenant-observations.json> --logos assets/tenant-logos-manifest.json` โดยเก็บไฟล์วิจัยต้นทางไว้ภายใน

## MLA PARC enrichment — 26 October 2026

PARC Bangna and15 competitors now reconcile to the same venue registry. Three distinct hosts were added: Dadfa Lasalle, The JAS Urban Srinakarin and planned PADDIO Bangna. The canonical registry has11,012 records;22 existing selected fields were updated with field-scoped provenance. Date-qualified records do not establish current opening or the latest operator appointment.

The tenant panel adds78 displayed listings from80 dated public membership observations;2 exact existing outlets receive corroborating evidence only. The additional evidence covers PARC, Little Walk Bangna, Lasalle’s Avenue, Central Bangna, Design Village Bangna and JAS Urban. It is partial historical/source coverage, not a complete current tenant census for every competitor. Nineteen reviewed cases remain held in the canonical ledger. Public rosters now contain2,308 display items at463 hosts, including1,621 items with verified local logos. Original9-dataset primary joins and BO/BP counts remain unchanged.

The source pipeline reads the canonical dated-observation ledger, verifies public branch-specific provenance and exact host identity, retains current operation as unconfirmed, and suppresses candidates/events and unresolved cases. Original brand files are reused only after exact brand or explicitly approved alias matching. No commercial terms, sales, rents, raw reviews or reviewer identities are exported. Map layout, road placement, camera and building geometry remain as release0.1.2.


## 0.1.4 - scoped owner tenant refresh and selected-building road labels

The current shop list follows the canonical owner decisions from 26 October 2026: explicit closed and planned/hidden entries are excluded, Grill & Ground is added separately at Dadfa, host/name corrections are applied without duplicate outlets, and owner assertions remain distinct from public-source checks in field evidence. LOPIA stays hidden until explicitly released.

Only the selected venue x-ray solid moves above road-name symbols, letting its walls and roof cover road text. Nearby roads, ordinary buildings, camera, palette, layouts and primary venue/area counts stay unchanged. Cache tag 20261026-r12 loads the coordinated release.

## 0.1.5 - CityMETER Fitness branches in the tenant list

Owner request 30 October 2026: map the CityMETER Fitness branches to the venues of this registry. The Fitness research sheet links each branch to a registry venue by id only (`accepted_identity_and_located_in`); its public release at commit `6775063` now feeds the tenant list as a linked dataset. 139 branches whose official source still lists them appear at 124 venues with verified brand logos (27 files); 8 announced or unclear rows stay out. Every existing tenant entry, venue core, map count and area figure is unchanged. A venue with Fitness branches links to the same venue in CityMETER Fitness, which links back by the same registry id. Cache tag 20261030-r13.

## 0.1.6 - new research datasets in the tenant list, shop mix, nearby centres and brand view

Owner request 4 November 2026 19:43: review the depth and breadth of the new datasets in the CityMETER Dataset Registry, compare them with the Product Statement and improve the demo for the ICP. The review is in `PRODUCT_STATEMENT.md` §9.

- **Seven more datasets in the tenant list** (`scripts/link-research-tenants.py`, gate `build-tenant-data.py#named_gate`): rows whose official source names the host and whose own research sheet matched it to one registry venue by exact or reviewed unique alias — the standard of the canonical `official_chain_exact_named_host_listing` — current, in approved scope, the brand's own shop or counter, within 300 m, one brand once per venue. Sport 315 · Apparel 667 · Furniture, DIY & Kitchenware 107 · Pet 58 · Massage & Spa 21 · Salon & Barber 61 · Nail 23. The list is now 3,713 entries at 529 venues from 17 datasets; every earlier entry is byte-identical. Beauty, Beauty Clinic, Playground and Car Service record their host links as candidates, so they stay out (`build-report.json#excludedDatasets`).
- **Reading aids for the ICP** (`data/tenant-index.json`, `scripts/build-tenant-index.py`): shop-mix chips in the venue panel; “เทียบศูนย์ใกล้เคียง” — centres with a shop list within 5 km, the roles and brands their lists have that this list does not, and what only this list has; brand search and the brand view with venues, provinces and brands that share venues.
- Venue cores, primary counts and the map/area/table totals are unchanged (D19). Cache tag `20261104-r14`.

## 0.1.7 - district polygons that follow the river

Owner 4 November 2026 21:56: the Samphanthawong outline crossed the Chao Phraya into Thonburi. The OpenGISData-Thailand polygon had 12 vertices (5 on screen), and the district fill was drawn over water.

- **Polygons of CityMETER production** (D24): RTSD 2019 district polygons via OCHA / geoBoundaries (CC BY 3.0 IGO). Production's district extents and areas match these polygons exactly. `scripts/build-boundaries.py` gives each polygon its OpenGISData code by overlap; areas come from production.
- **Membership recomputed** with the build's own point-in-polygon (`scripts/relocate-districts.py`): 80 venues and 47 context rows moved. 65 of the 80 now sit in the district their own address names (10 did before). First finding: สัมพันธวงศ์ · พระนคร · บางรัก, 50 of 861.
- **Smooth at every zoom:** the national file stays coarse. Each province's detailed polygons (`data/districts/<province>.geojson`, Bangkok 59 KB gzipped) load only when that province is read or in view from zoom 9 (`js/district-detail.js`). Data fills now sit under the basemap water, so rivers stay water. Cache tag `20261104-r15`.

## 0.1.8 - shop counts from the list, branches, reviewed host links and “ข้างในมี”

At the owner's request of 4 November 2026: do D22, research the candidate host links carefully (tie each shop to the right centre, never guess), fix the registry sync, add a pet-friendly filter and brand logos; count branches, not brands (one centre can hold several branches of a brand).

- **Branches (D23):** one entry is one shop or counter the official source lists as its own entry; distinct entries of one brand at one venue stay separate; the same branch from another publisher or dataset is one entry with every outlet id.
- **Reviewed host links:** `scripts/review-candidate-hosts.py` accepts a candidate host of Beauty, Beauty Clinic, Playground or Car Service only when the source is the brand's or the host's own, the published branch label names the candidate and no other venue (not “before/near” it), the province agrees and the row's own point is near the venue or inside its footprint. Names are compared after one fixed normalisation (case, spacing, Thai silent letters, the operators' documented renamings) plus one sourced official name — nothing fuzzy. 1,769 of 2,789 candidate rows pass; 1,761 branches enter. The other 1,020 rows, with a reason each, are in an internal review sheet for the research team.
- **Shop counts everywhere from the list (D22):** overview, area, venue lists, table, cards and the venue panel read the same list — 5,493 branches at 619 venues from 21 datasets. A venue without a list reads “—”, never 0.
- **Filter “ข้างในมี” (`?role=`):** venues whose list has a shop role (roles of the new datasets included), or a centre pet area from the Pet dataset (`data/venue-amenities.json`, 5 venues, the centre's own page or the owner's report).
- Brand logos: the research masters hold verified logo files for 13 Apparel brands only, so none were added. The registry sync was repaired outside this repository. Cache tag `20261105-r16`.

## 0.1.9 - 3D buildings with terrain as in CityMETER · Hotel, CityMETER Building V4 and research-dataset logos

At the owner's request of 5 November 2026

- **Building source per area (D25):** the hotel rule (owner 1 November 2026): per อปท. (Bangkok: เขต), CityMETER Building V4 when its building count is at least 1.15 × OpenStreetMap's, else OpenStreetMap. `data/building-units/` holds 2,175 units with a venue in 77 provinces: CityMETER 2,153 · OpenStreetMap 22 · gap 2. 1,643 units reuse the hotel's decisions; 532 were decided from production counts and ohsome (OSM 27 July 2026) counts (`scripts/build-building-units.py`). Inside a CityMETER unit the focus massing draws CityMETER buildings (production tiles, `height_m` model estimates), OSM buildings mapped in parts stay, and the city layer redraws the rest of any OpenFreeMap piece it hides. Pin buildings use the same source; the map credit names “CityMETER Building V4” while its buildings are on screen.
- **Terrain:** Terrain Tiles on AWS (SRTM), 1.5 × relief, on by itself in 3D from zoom 12.5 where the ground in view varies by 30 m or more (with a venue open: ±1 km of its pin). Hillshade sits under the data fills; district fills stop at zoom 12.5; buildings and the venue x-ray stand on the ground; the venue camera frames on the real ground. Legend item “ภูมิประเทศ ×1.5”.
- **Multi-building sites:** `data/venue-sites.json` (one interior point per building, count, source, public layout link, date) gives a venue all its buildings in blue and “ทั้งโครงการ N อาคาร”; `scripts/build-venue-sites.py --sites <CSV>` writes it from a site tab in the columns of the hotel’s `49_SITE_BOUNDARY_CHECK`. The research has no checked shopping-centre sites yet, so none are shown; drafts from OpenStreetMap outlines wait for the team's review (`scripts/site-candidates.mjs draft`, below).
- **Logos (D26):** from the 5 November 01_BRANDS exports, files whose bytes equal the sheet's SHA-256, `brand_primary` only (`scripts/collect-research-logos.py`): Apparel 90 brands (681 branches) and Sport 2 brands (17 branches). 201 more brands have a hash in the sheets but their files sit in the research team's Drive logo packs, not yet in this build. Cache tag `20261105-r17`.

## 0.1.10 - every research-dataset logo the sheets hold

At the owner's request of 5 November 2026: download the research team's logo packs from Drive. Nine packs (six ZIP files and three folders zipped by Drive, about 127 MB, kept outside the repository) hold the bytes of all 293 `brand_primary` logos the 5 November 01_BRANDS exports name for the published brands; only files whose SHA-256 equals the sheet's are used.

- **Logos:** 2,506 of the 3,032 items of the eleven research datasets now carry their brand's logo (Apparel, Beauty and Salon & Barber all; Beauty Clinic none — its sheet has no logo yet). Shared chain banners and context logos stay out. Roster, counts and branches are unchanged.
- **Plates:** a transparent logo sits on the dark plate when a fifth of its outline would nearly vanish on the soft surface (under 2:1) and almost none of it on the dark one; a surface the sheet states wins unless the image shows the mark would vanish on it (one conflict, counted in `build-report.json#researchLogos` for the research team). Cache tag `20261105-r18`.

## 0.1.11 - dataset names in the shop list's source line

The source line under a venue's shop list printed the registry ids of the four reviewed datasets (`research.TH.beauty`, `research.TH.beauty_clinic`, `research.TH.playground`, `research.TH.car_service`) since 0.1.8; they now read ร้านความงาม · คลินิกความงาม · เครื่องเล่นและครอบครัว · บริการรถยนต์, and `tests/dataset-labels.test.js` fails if a published dataset has no name. Cache tag `20261105-r19`.

## 0.1.12 - the phone first view shows the three districts

At the owner's request of 5 November 2026, on a phone: the first view must show what there is to look at. It zoomed in to 13.1 (the city-massing zoom) even when the three focus districts needed a lower zoom, and centred them on the canvas, not in the free map box, so on a phone they sat under the card.

- **Camera:** the zoom-in to 13.1 now applies only when the whole-district fit is within 0.4 zoom of it, around the middle of the free box (desktop unchanged). A portrait phone frames the three districts whole, north up at pitch 40° (`cityPortrait` in `js/camera.js`): every district vertex inside the free box at 390 and 430 px.
- **Map credit:** the vendor stylesheet placed the credit at the bottom of the map, behind the bottom bar; it now sits above the bar. On a phone the legend and card stay above its live height while it is open (as CityMETER · Hotel) and drop back once it folds to its (i) button; on wider screens it wraps on the right of the legend. Cache tag `20261105-r20`.

## 0.29.0 - นับรอบศูนย์ใหม่ทุกชุดข้อมูล ทุกศูนย์

ตามที่เจ้าของขอ 31 ธ.ค. 2569 ให้นำข้อมูลที่ปรับปรุงมาทั้งหมดมาปรับเนื้อหาเชิงลึก

- **39 ชุดข้อมูลจากไฟล์ของเดโมแต่ละชุดเอง** ชุดเดียวกับที่ Commercial District นับ · ร้านค้าและบริการ 15 ชนิดกับที่เรียนรู้อ่านจากเดโมที่เปิดตั้งแต่ธันวาคม · เพิ่มร้านอาหารเครือ 28,433 สาขาครบ 77 จังหวัด
- **แก้เลข 0 ที่ไม่จริง:** แผนที่ร้านอาหารเป็นแผ่นเดียวรอบกรุงเทพฯ ศูนย์ที่แผนที่ไปไม่ถึงเคยขึ้นว่ามีร้านอาหาร 0 ร้าน รุ่นนี้บอกว่าแผนที่ไปไม่ถึง และ “สถานที่ที่ผู้มาเยือนใช้” นับร้านอาหารเครือซึ่งมีครบทุกจังหวัดแทน
- **24 ศูนย์ที่ยังไม่ได้นับในรุ่นก่อน นับพร้อมทุกศูนย์แล้ว** 523 ศูนย์มีตัวเลขรอบตัว (เดิม 506) อีก 27 ศูนย์ยังไม่มีจุด · สมมติฐานกลุ่มคนและช่วงเวลาของศูนย์ใหม่ยังไม่ได้ประเมิน และหน้าเว็บบอกไว้
- **สถานีราง:** ชื่ออังกฤษและสถานะงานก่อสร้าง ณ 31 ต.ค. 2569
- **ศูนย์ที่ปิดแล้ว 9 แห่งไม่นับว่าเปิด** หน้าของแต่ละแห่งบอกวันที่ปิดและแหล่ง · เดอะมอลล์ โคราช บอกวันปิด 19 ม.ค. 2570 · จุด 8 แห่งย้ายเข้าอาคารของตัวเอง
- **เห็นอนาคตและความเสี่ยงมากขึ้น:** ส่วนตลาดรอบจุดมี “สิ่งที่จะเปิด ขยาย หรือปิด” ใน 5 กม. พร้อมปีและแหล่ง (323 รายการทั่วประเทศ) · ความเสี่ยงและโอกาสใหม่สองข้อ: ห้างใกล้กันที่ปิด และจังหวัดที่พึ่งคนมาเยือน
- การ์ดโอกาส อุปสรรค ความเสี่ยง 4,710 ข้อใน 523 ศูนย์ · วิธีและตัวเลขก่อนหลัง: DATA_METHOD §51

## 0.27.0 - รถเข้าถึงศูนย์ได้แค่ไหน และครัวเรือนใช้จ่ายเท่าไรของรายได้ (`20261225-r33`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 (11:40 และ 13:55 ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่) · แผน VP-01 และ VP-07

- **รถเข้าถึงได้แค่ไหน (CityMETER Road Accessibility):** ในวง 3 กม. มีกี่ส่วนของจุดที่มีถนนที่ขับมาถึงศูนย์ได้โดยไม่เกิน 3 กม. · 102 ศูนย์อยู่ในหนึ่งในห้าบนสุด (โอกาส) 105 ศูนย์ในหนึ่งในห้าล่างสุด (อุปสรรค) และ 97 ศูนย์เสียส่วนนี้ไปมากเพราะถนนเดินรถทางเดียวและเกาะกลาง · ตัวอย่างฟิวเจอร์พาร์ค 15% ถ้ารถสวนได้ทุกเส้นจะเป็น 46% · แบบจำลองระยะบนถนนของ OpenStreetMap ไม่ใช่เวลาเดินทาง
- **จุดสำรวจรถของ กทม. (CityMETER Road 0.9.4):** ใช้ 822 จุดที่สำรวจตั้งแต่ปี 2566 เดิม 43 แยก · ศูนย์ที่มีข้อนี้เพิ่มจาก 9 เป็น 151 แห่ง
- **อุปสรรคจากรายจ่ายครัวเรือน:** ครัวเรือนในจังหวัดใช้จ่ายเป็นสัดส่วนของรายได้สูงใน 10% แรกของ 77 จังหวัด จึงเหลือเงินน้อย · 76 ศูนย์ใน 6 จังหวัด (การสำรวจของสำนักงานสถิติแห่งชาติ ปี 2568 ค่าประมาณทั้งจังหวัด)
- **จังหวัดนี้เทียบ 77 จังหวัด:** อ่านไฟล์ของ Administrative Area 0.17.0 จึงมี 65 ตัวเลขในหกกลุ่ม เพิ่มรายจ่ายเฉลี่ยของครัวเรือน รายจ่ายรวมของครัวเรือนทั้งจังหวัดต่อปี รายจ่ายเทียบรายได้ คนต่อที่ดินที่มีบ้าน การเข้าถึงทางถนน รถยนต์นั่งในทะเบียน สัดส่วนรถไฟฟ้า สาขาร้านอาหารและเครื่องดื่มเครือ ร้านยา ร้านหนังสือ ของเล่น และของขวัญ และสถานประกอบการในทะเบียน VAT · จำนวนร้านต่อประชากรนับจากทะเบียนล่าสุดของแต่ละเดโม จึงตรงกับหน้าเดโมของชุดนั้น
- รวม 506 ศูนย์ 4,691 ข้อ · วิธี: DATA_METHOD §48

## 0.26.0 - น้ำท่วมและรายได้ครัวเรือนในโอกาส อุปสรรค ความเสี่ยง (`20261225-r9`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 (11:40 และ 13:55 ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่) · แผน VP-07

- **น้ำท่วมที่ดาวเทียมพบ (GISTDA 2554–2567):** อ่านจากไฟล์เดียวกับ Administrative Area เป็นสัดส่วนของพื้นที่ ของ อปท. หรือแขวงที่ครอบจุดของศูนย์ ถ้าไม่เข้าเกณฑ์อ่านอำเภอ แล้วจังหวัด · 116 ศูนย์มีข้อนี้ (เดิมนับปีที่พบในตำบลโดยไม่ดูขนาด 63 ศูนย์)
- **รายได้เฉลี่ยของครัวเรือนในจังหวัด:** 40 ศูนย์อยู่ในจังหวัดที่เพิ่มมาก 63 ศูนย์อยู่ในจังหวัดที่ต่ำกว่าทั้งปี 2560 และรอบก่อน
- **แก้ข้อเทียบอำเภอที่คล้ายกัน:** ต้องน้อยหรือมากกว่าทั้งเมื่อนับเป็นจำนวนและเมื่อหารด้วยคนในทะเบียน ข้อที่เกิดเพราะอำเภอมีคนมากกว่ากลุ่มจึงหายไป (น้อยกว่า 70 → 48 · มากกว่า 112 → 69)
- **จังหวัดนี้เทียบ 77 จังหวัด:** อ่านไฟล์ของ Administrative Area 0.15.0 จึงมี 55 ตัวเลขในหกกลุ่ม (เพิ่มความหนาแน่น น้ำท่วม และรายได้ครัวเรือนเทียบปี 2560)
- **ข้อประมาณการคนในทะเบียน (0.26.2 · `20261225-r30`):** อ่านจาก Administrative Area 0.16.0 ซึ่งนับทุกเดือนธันวาคมตามพื้นที่วันนี้ ศรีราชาจึงเป็นโอกาส (+5.8%) แทนความเสี่ยง (−2.6%) และบางละมุงเหลือ +7.3% (เดิม +16.2%)
- รวม 506 ศูนย์ 4,169 ข้อ (0.26.0: 4,164) · วิธี: DATA_METHOD §48

## 0.25.0 - โอกาส อุปสรรค ความเสี่ยง (`20261225-r7`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 (09:27 ชี้โอกาส อุปสรรค ความเสี่ยง · 11:40 และ 13:55 ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่) · แผน VP-07 และ VP-09

- **บล็อกใหม่ในแผงศูนย์ ต่อจากภาพสรุป «รอบศูนย์นี้»:** ข้อเท็จจริงของศูนย์นั้นจัดเข้าสามมุมมองของ Location Intelligence Profile · 506 ศูนย์ 4,073 ข้อ (โอกาส 2,288 · อุปสรรค 472 · ความเสี่ยง 1,313) · มุมมองละ 3 ข้อแรก ที่เหลือพับไว้
- **หนึ่งข้อ = ข้อเท็จจริงหนึ่งข้อ** พร้อมป้ายหลักฐาน (วัดได้ · คำนวณ · แบบจำลอง · ประมาณการ) · กดเปิดดูข้อมูล (ชุด แหล่ง วันที่ ขอบเขต) เกณฑ์ที่จัดเข้า และสิ่งที่ควรตรวจต่อ · ไม่มีคะแนน ไม่มีสีข้อมูล ไม่ใช่ความน่าจะเป็น
- **ตัวชี้วัดแทนที่เพิ่งใช้:** ระดับราคารอบศูนย์ · รถบนถนนใหญ่และการเปลี่ยนแปลงตั้งแต่ก่อนโควิด · แยกที่ กทม. นับรถ · สถานีและถนนที่กำลังสร้าง · เขตที่จะเวนคืนซึ่งยังมีผล · ธุรกิจในทะเบียน VAT ต่อประชากร · นิติบุคคลจดใหม่และเลิก · รายได้ อปท. ต่อหัว · ปีที่ดาวเทียมพบน้ำท่วม · ประมาณการคนของอำเภอถึง ธ.ค. 2573 พร้อมช่วงคลาดเคลื่อนที่ทดสอบแล้ว · ร้านที่อำเภอนี้มีน้อยหรือมากกว่าอำเภอที่คล้ายกัน 20 แห่ง
- **ไฟล์ใหม่:** `data/lens-cards.json` (หน้าเว็บอ่าน) · `data/nearby-proxies.json` (วัตถุดิบจากเดโม Road, Transit, Land Expropriation และ Company ที่ commit ที่ระบุ)
- **จังหวัดนี้เทียบ 77 จังหวัด:** อ่านไฟล์ของ Administrative Area 0.13.1 จึงมี 51 ตัวเลขในห้ากลุ่ม (เพิ่มรายได้เฉลี่ยของครัวเรือน และร้านกับบริการต่อประชากร)
- **โค้ด:** `js/lens-cards.js` `scripts/nearby-cards.mjs` `scripts/build-nearby-proxies.mjs` เหมือน Commercial District ทุกไบต์
- **วิธี:** DATA_METHOD §48

## 0.24.0 - จังหวัดนี้เทียบ 77 จังหวัด (`20261225-r5`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 (ข้อมูลรายจังหวัดเป็นบริบทของพื้นที่ที่เล็กกว่า 3 > 2 > 1 · ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่) · แผน VP-02

- **บล็อกใหม่ «จังหวัดนี้เทียบ 77 จังหวัด»:** ในแผงศูนย์ (ก่อน «พื้นที่นี้เปลี่ยนไปอย่างไร») แผงเขต/อำเภอ และภาพรวมของจังหวัด · 29 ตัวเลขในสี่กลุ่ม: ขนาดของตลาด (ยอดรวม) · สัญญาณกำลังซื้อ (ต่อหัว) · คนในจังหวัดเป็นใคร (สัดส่วนและอัตรา) · ทิศทางเทียบปีก่อน
- **แต่ละตัวเลข:** ค่าพร้อมหน่วย ช่วงเวลา หน่วยงานของแหล่ง อันดับใน 77 จังหวัด และแถบระดับสีกลาง · สองกลุ่มแรกเปิดไว้ อีกสองกลุ่มพับ · บรรทัดนำบอกเฉพาะตัวเลขที่อยู่ใน 10% แรก
- **ข้อมูล:** อ่านไฟล์ของ Administrative Area บนเว็บเดียวกัน (`../administrativearea/data/context/province-figures.json`) ไม่มีไฟล์ข้อมูลใหม่ใน repo นี้ · เว็บที่ไม่มี Administrative Area ไม่แสดงบล็อก
- **คำที่ใช้:** สัญญาณกำลังซื้อเป็นตัวชี้วัดแทน ไม่ใช่รายได้ รายจ่าย หรือยอดขาย · ค่าว่างและนอกขอบเขตของแหล่งเขียนเป็นคำ ไม่ใช่ 0 · รถใหม่บอกบนบรรทัดว่านับตามจังหวัดที่จดทะเบียน
- **โค้ด:** `js/province-context.js` ไฟล์เดียวกับ Commercial District ทุกไบต์
- **วิธี:** DATA_METHOD §47

## 0.23.0 - ศูนย์อยู่ใน อปท. ไหน และอำเภอเปลี่ยนไปอย่างไร (`20261225-r4`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 09:27 (พื้นที่เล็กเป็นสมาชิกของพื้นที่ใหญ่ 1 > 2 > 3 และข้อมูลของพื้นที่ใหญ่เป็นบริบทของพื้นที่เล็ก 3 > 2 > 1) · แผน VP-04 และ VP-05

- **ลิงก์ไป Administrative Area:** กล่อง “พื้นที่ที่ศูนย์ตั้งอยู่” มีบรรทัด “ดูใน Administrative Area:” ไปยัง อปท. หรือแขวงที่จุดของศูนย์ตั้งอยู่ และจังหวัด (เปิดแท็บใหม่) · 831 สถานที่ ใน 429 หน่วย
- **สมาชิกชุดเดียวกันสองหน้า:** `data/admin-units.json` เขียนโดย `scripts/build-members.py --write-demos` ของ Administrative Area รอบเดียวกับที่หน่วยนั้นแสดงรายชื่อศูนย์ · จุดของศูนย์อยู่ในขอบหน่วย ไม่ผูกด้วยชื่อ · ศูนย์ที่มีข้อมูลพื้นที่ของรอบศูนย์นี้ 506 แห่ง อยู่ในหน่วยเดียวกับรหัสใน `data/locale/facts` ครบ 506 แห่ง
- **พื้นที่นี้เปลี่ยนไปอย่างไร:** แผงศูนย์จบด้วยแนวโน้มของอำเภอหรือเขตที่ศูนย์ตั้งอยู่ แบบเดียวกับแผงอำเภอ (`js/context-trends.js` ไฟล์เดิม)
- **ภาษาอังกฤษ:** ชื่อ อปท. ที่ Administrative Area ไม่มีชื่ออังกฤษคงเป็นไทย (`lang="th"`) เหมือนหน้า Administrative Area
- **ไฟล์เสริม:** โหลดไม่ได้ = บอกครั้งเดียว (`PARTIAL['data/admin-units']`) แผงทำงานต่อโดยไม่มีลิงก์
- **วิธี:** DATA_METHOD §46

## 0.22.0 - ร้านข้างในอ่านใหม่จาก 15 ชีตวิจัย (`20261225-r3`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569

- **ร้านข้างใน:** 26,515 → 28,715 รายการ · 705 → 839 สถานที่ · รายชื่อจากชุดข้อมูลแบรนด์ 7,218 → 10,224 รายการ ใน 639 → 794 สถานที่
- **ชุดที่อ่านใหม่ (export 25 ธ.ค. 2569):** กีฬา · เสื้อผ้า · เฟอร์นิเจอร์ · สัตว์เลี้ยง · นวดและสปา · ผมและบาร์เบอร์ · เล็บ · ความงาม · คลินิกความงาม · สนามเด็กเล่น · บริการรถยนต์ · โรงภาพยนตร์และโรงละคร · งานอดิเรก · ทอง · ธนาคาร (โรงภาพยนตร์ งานอดิเรก ทอง และธนาคารผูกกับศูนย์ด้วยวิธีนี้เป็นครั้งแรก)
- **กติกาไม่เปลี่ยน:** ร้านเข้ามาด้วยรหัสศูนย์ที่ชีตยืนยันแล้วเท่านั้น ไม่ผูกด้วยชื่อ · ร้านที่ป้ายของร้านเองชี้ไปศูนย์อื่น หรือพิกัดห่างจากศูนย์เกิน 300 ม. ไม่แสดง
- **ร้านเดิม 7,218 รายการ:** ไม่มีร้านหายไปโดยไม่มีเหตุผล · ออก 3 รายการ (ชีตพักไว้) · ย้ายศูนย์ 12 รายการตามชีตที่แก้แล้ว (หนึ่งในนั้นรวมกับรายการที่ศูนย์ใหม่มีอยู่แล้ว) เช่น ร้าน PHUTAWAN 7 ร้านของตลาดนัดจตุจักร ซึ่งเคยขึ้นที่ตลาดชื่อคล้ายกันในกระบี่ กลับไปอยู่ที่จตุจักร · ทุกข้ออยู่ใน `data/tenants/build-report.json` (`linkedDatasets.*.refresh`)
- **หมวดใหม่:** ของขวัญ หนังสือ และงานอดิเรก
- **คำบนหน้า:** หมวดที่ศูนย์ใกล้เคียงมีแต่ที่นี่ยังไม่มีร้านในรายชื่อ อ่านว่า “ยังไม่พบในรายชื่อนี้” ไม่ใช่ศูนย์
- **ไดเรกทอรีของศูนย์:** 19,297 → 18,491 รายการ เพราะ 806 รายการตรงกับร้านที่เพิ่มเข้ามา · ร้านที่ชุดข้อมูลไม่ได้บอกชั้นใช้ชั้นจากไดเรกทอรีของศูนย์ 475 ร้าน
- **โลโก้:** 10,708 → 13,361 รายการมีโลโก้ จากเครื่องหมายที่เดโมอื่นตรวจแล้ว เทียบ SHA-256 ทุกไฟล์ (ไฟล์ใหม่ 140) · รูปที่มีเบอร์โทรหรือชื่อบัญชีอยู่ในภาพไม่ใช้ (`scripts/withheld-logos.json`) 3 ร้านที่เคยแสดงรูปแบบนี้แสดงชื่อแทน
- **วิธี:** DATA_METHOD §45

## 0.21.5 - ไม่มีข้อมูลติดต่อและที่อยู่ของบริการข้อมูลในไฟล์ที่เผยแพร่ (`20261225-r2`)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569

- **แผงศูนย์:** ไม่แสดงเบอร์โทร · แหล่งที่เป็นระเบียนของ CityMETER บอกเป็นคำ · แหล่งที่ที่อยู่ของหน้าเว็บมีข้อมูลติดต่อบอกชื่อเว็บไซต์โดยไม่มีลิงก์ แถว สถานะ และวันที่ตรวจยังอยู่ครบ
- **ไฟล์:** ไม่มีเบอร์โทร อีเมล บัญชี LINE หรือบัญชีผู้ใช้ และไม่มีที่อยู่ของบริการข้อมูล · จำนวนศูนย์ พิกัด ร้านข้างใน อันดับ และรอบศูนย์นี้ไม่เปลี่ยน
- **วิธี:** DATA_METHOD §44 · `scripts/publication_filter.py` เป็นขั้นสุดท้ายของ `scripts/refresh-data.sh`

## 0.16.3 - ฟิวเจอร์พาร์ค และ สเปลล์ ไฮไลต์อาคารห้าง ไม่ใช่อาคารจอดรถ (`20261216-r1`)

ตามคำขอของเจ้าของ 16 ธ.ค. 2569

- **ไซต์:** แถวแท็บไซต์ของ `SC-007290` (ChatGPT เขียน Claude อ่านกลับ) · 18 จุดในอาคารหลักฟิวเจอร์พาร์ค รังสิต ZPELL บิ๊กซี และอาคารจอดรถ (OpenStreetMap ไฟล์ Geofabrik 24 พ.ย. 2569) · ตัดโรงภาพยนตร์ โรงแรม โรงพยาบาลสัตว์ และร้านค้าแยกอาคารตาม D28 · `data/venue-sites.json` 394 ไซต์ ไซต์อื่นเท่าเดิม
- **หมุด:** บนเว็บยังเป็นค่าที่เผยแพร่ หมุดใหม่ในชีตรอเจ้าของอนุมัติการคิดรอบศูนย์นี้ใหม่ (DATA_METHOD §39)

## 0.16.1 - โลโก้และข้อมูลร้านในไธม์ บางนา (`20261214-r2`)

- แสดงโลโก้ 16 จาก 17 ร้านที่อยู่ในไดเรกทอรีของเดโม และโลโก้เครือของโลตัส บางนา–ตราด สาขา 5032
- ผูกสี่สาขาเข้าทะเบียนร้านอาหารและเครื่องดื่ม กับแบรนด์ LOTUSS ของ Lotus Go Fresh

## 0.16.0 - ไธม์ บางนา บนแผนที่ และรอบศูนย์นี้ครบ (`20261214-r1`)

ตามคำขอของเจ้าของ 14 ธ.ค. 2569 (D75)

- **ข้อมูล:** export ทะเบียน 14 ธ.ค. 2569 หลัง ChatGPT เพิ่มไธม์ บางนา (`VN-1a47ea13ca5321` คอมมูนิตี้มอลล์ แขวงดอกไม้ เขตประเวศ เปิด 1 ม.ค. 2569) · นับได้ 6,529 → 6,544 (ไธม์ บางนา และตลาด 14 แห่งที่ทะเบียนเพิ่ม มีพิกัด 1 แห่ง) · ชื่ออังกฤษ 8 ศูนย์ และปีที่เปิด 226 แถวที่เคยว่าง · ไดเรกทอรีของไธม์ บางนา 17 ร้าน
- **รอบศูนย์นี้:** release `venue-locale-shopping-20261214-v0.2.6-rc1` · ศูนย์ใหม่มีทุกชั้นและเทียบชุดอ้างอิง 477 เดิม · วงอื่นใช้ชุดจุดของ 0.15.0 มีเพียงวงศูนย์และตลาดอื่นที่อ่านทะเบียนใหม่ (เปลี่ยนที่ 10 ศูนย์รอบบางนา ระดับห้าขั้นไม่เปลี่ยน)
- **เส้นบนแผนที่ 5 กม.:** `scripts/build-residents-map.py --add` วาดเฉพาะศูนย์ที่ได้พิกัดภายหลัง จากไฟล์ Geofabrik 24 พ.ย. 2569 ที่มีอยู่ ศูนย์อื่นคงเส้นเดิมทุกไบต์ · วิธีใต้แผนที่บอกวันที่ของไฟล์ตามศูนย์
- **อาคาร:** จุดไม่อยู่ในอาคารของ OpenFreeMap หรือ CityMETER Building V4 หน้าจึงแสดงหมุดโดยไม่มีอาคาร 3 มิติ ไม่ใช้อาคารที่ใกล้ที่สุดแทน
- **วิธีและข้อจำกัด:** DATA_METHOD §37 · PRODUCT_STATEMENT §37 · จุดยังไม่ได้ตรวจหน้างาน · ค่าระดับย่านของโรงเรียน ร้านของชำ และร้านอาหารของศูนย์ใหม่ยังไม่อ่าน

## 0.15.0 - กติกาเดียวกับ Commercial District ไม่นับเรือข้ามฟาก ทุกชุดจากไฟล์ล่าสุด สวนสาธารณะและศาสนสถาน (`20261129-r2`)

ตามคำขอของเจ้าของ 29 พ.ย. 2569 (D73)

- **ข้ามแม่น้ำ:** ทางข้ามเหลือสะพาน อุโมงค์ สะพานคนเดิน และรถไฟฟ้า 3,320 เส้น ไม่นับเรือข้ามฟาก เหมือน Commercial District · คนอีกฝั่งของ 170 ศูนย์ที่มีเรือใน 5 กม. อ่าน API ของ CityMETER production ใหม่ (GET) · ทางข้ามที่ไม่มีชื่อใช้ชื่อสะพานที่เป็นส่วนหนึ่ง (แอม ไชน่าทาวน์ “ข้ามที่สะพานพระปกเกล้า 1.39 กม.”) · release `venue-locale-crossing-505-20261129-v3` จากชุดไฟล์ v3
- **ทุกชุดจากไฟล์ล่าสุด:** เดโม 16 ชุดที่ commit 27 พ.ย. 2569 (นับได้เท่าเดิม) · ทะเบียนวิจัย 18 ชุดจาก export 29 พ.ย. 2569 12:39 น. หลังงานเติมพิกัดของ ChatGPT (นวดและสปา 49 → 126 แห่งที่มีพิกัด · พิพิธภัณฑ์ 6 → 53 · ที่เล่นของเด็ก 4 → 269 · โรงหนัง 243 → 293 · สัตว์เลี้ยง 107 → 153 · ร้านแว่น 2,215 → 2,635) · กราฟ ตาราง และจุดเด่นอ่าน 38 ชุด (0.14.0: 33) · กลุ่มย่อยของบริการรถยนต์ งานอดิเรก สัตว์เลี้ยง และร้านทำเล็บคงแบบของหน้านี้
- **สวนสาธารณะและศาสนสถาน:** จาก OpenStreetMap แบบเดียวกับ Commercial District (สวนเป็นไร่ ศาสนสถานเป็นแห่ง) นับและจัดอันดับเหมือนชุดอื่น · ศาสนสถานเป็นเหตุของกลุ่ม “คนในชุมชนเดิม” และ “นักท่องเที่ยวสายวัดและวัฒนธรรม”
- **ภาษาอังกฤษ:** ชื่อตำบลที่ขึ้นต้นด้วย “ใน” เช่น ในเมือง (Nai Mueang) แปลแล้ว
- **กติกาของชีต (D74 · ยังไม่มีผลบนเว็บรุ่นนี้):** ร้านในโรงแรม อาคารสำนักงาน โรงพยาบาล โรงเรียน มหาวิทยาลัย หรือสถานที่ราชการใช้จุดของสถานที่เจ้าบ้านได้ (`host_place_point`) เมื่อตัวอ่านทะเบียนรับสถานะนี้
- **วิธีและข้อจำกัด:** DATA_METHOD §36 · PRODUCT_STATEMENT §36 · ระยะผ่านทางข้ามเป็นเส้นตรงสองช่วง ไม่ใช่เวลาเดินทาง · ไทล์สี่ช่อง ช่วงเวลา และ ฿ ของแต่ละกลุ่มยังอ่านจำนวนแบบเส้นตรงของรุ่นฐาน · ทะเบียนหลายชุดยังมีพิกัดไม่ครบ (ดาว)

## 0.14.0 - รอบศูนย์นี้อ่านกว้างขึ้น 13 ชุด ใครเด่นในแต่ละกลุ่ม ราคาแถวนี้ภาพรวม และศูนย์ที่รอบตัวคล้ายกัน (`20261129-r1`)

ตามคำขอของเจ้าของ 29 พ.ย. 2569

- **ข้อมูล:** `data/profile/` (`scripts/build-profile.py`, release `venue-locale-profile-505-20261129-v1`) นับเพิ่ม 13 ชุดรอบ 505 ศูนย์ที่ 1 · 3 · 5 กม. ข้ามแม่น้ำผ่านทางข้าม: ทะเบียนวิจัย 11 ชุดจาก export 29 พ.ย. 2569 ตามกติกานับของชีตเอง (ธนาคาร ร้านทำผม บ้านและเฟอร์นิเจอร์ ร้านกีฬา ร้านเสื้อผ้า คลินิกความงาม ไอทีและบริการ นวดและสปา โรงหนังและโรงละคร พิพิธภัณฑ์และหอศิลป์ ที่เล่นของเด็ก) และเดโม Tourism กับ Housing Estate · อันดับเทียบชุดอ้างอิง 477 ศูนย์ · สามชุดที่มีพิกัดไม่ถึง 10% บอกเป็นจำนวนรายการที่ยังไม่มีพิกัดในจังหวัด
- **หน้าเว็บ:** กราฟ ตาราง และจุดเด่นอ่าน 33 ชุด · การ์ดของสี่กลุ่มใน «ใครน่าจะอยู่รอบศูนย์» มีกลุ่มคนที่ระบุชื่อได้สูงสุดสามกลุ่ม พร้อมเหตุเป็นตัวเลข ช่วงเวลา (สมมติฐาน) สิ่งที่มาทำ และสิ่งที่ใช้ได้ใกล้ ๆ (ช่องสี่ช่องไม่เปลี่ยน) · “ราคาแถวนี้ภาพรวม” ห้าขั้นจากเจ็ดด้าน · «ศูนย์ที่รอบตัวคล้ายกัน» ห้าศูนย์ทั่วประเทศพร้อมเทียบรายชื่อร้าน (หมวดและแบรนด์ที่ศูนย์ที่คล้ายมีตั้งแต่ 2 แห่ง) · ไฟล์ไม่จำเป็น: โหลดไม่ได้บอกด้วย PARTIAL แล้วอ่านรุ่นฐาน
- **วิธีและข้อจำกัด:** DATA_METHOD §35 · PRODUCT_STATEMENT §35 · กลุ่มคน ราคา และความคล้ายเป็นการอนุมาน ไม่ใช่จำนวนคน ยอดขาย หรือรายได้ · ยังไม่นับสวนสาธารณะและศาสนสถาน · ทะเบียนเดิม 7 ชุดยังเป็นค่าของรุ่นฐาน

## 0.13.0 - แถวซ้ำที่ทะเบียนพักไว้ ตลาดริมทะเลชลบุรี และชุดอ้างอิง 477 ศูนย์ (`20261127-r2`)

ตามคำขอของเจ้าของ 26 และ 27 พ.ย. 2569: export ทะเบียนใหม่ และตัดแถวซ้ำออกจากชุดอ้างอิงเหลือ 477

- **ข้อมูล:** export ทั้งชีต 27 พ.ย. 2569 · ทะเบียนพัก 13 แถวที่อาจซ้ำ และปิดการตรวจโครงการอัมพวา ชัยพัฒนานุรักษ์ ว่ายังไม่ผ่านนิยาม · กฎนับของเว็บพักทั้ง 14 รหัสอยู่แล้ว ไม่ต้องแก้กฎ · ศูนย์ที่มีพิกัด 519 → 505 แห่ง ออกตรง 14 รหัส ไม่มีรหัสเข้าใหม่ · ตรงกับ บริการข้อมูลอีกชุดของ CityMETER (รุ่นข้อมูล 26 พ.ย. 2569) (505 แห่ง · กรุงเทพฯ 244)
- **เขตจากชื่อในทะเบียน (D72):** หมุดที่ไม่ตกในรูปเขตใดใช้อำเภอตามชื่อในแถวทะเบียน เมื่อชื่ออำเภอไม่ซ้ำในจังหวัดและหมุดห่างรูปอำเภอนั้นไม่เกิน 5 กม. · ได้ 4 แห่งในชลบุรี (ตลาดริมทะเล 3 แห่งตามคำขอ และฟู้ดแลนด์ซุปเปอร์มาร์เก็ต สาขารอยัลการ์เด้นพลาซ่าพัทยา) · ไม่ผ่านเงื่อนไข 2 รายการบริบท · เป็นข้อยกเว้นของกฎเดิมที่ไม่ใช้ชื่อจัดเข้าพื้นที่
- **รอบศูนย์นี้:** ทุกอันดับเทียบชุดอ้างอิง 477 ศูนย์ (488 ลบ 11 แถวซ้ำ · D71) · ระดับห้าขั้นในมุมแรก (3 กม. เทียบทุกศูนย์) เปลี่ยนที่ คนอยู่ใกล้ 5 ศูนย์ · ที่ผู้มาเยือนใช้ 5 · ศูนย์และตลาดอื่น 16 · ที่ทำงานและที่เรียน 1
- **รหัสรุ่น:** `venue-locale-shopping-20261127-v0.2.5-rc1` · `venue-locale-residents-505-20261127-v4` · `venue-locale-visitors-505-20261127-v3` · `venue-locale-work-study-505-20261127-v4` · `venue-locale-crossing-505-20261127-v2` (ชุดไฟล์ภายนอก `02-CityMETER__venue-locale-crossing-bundle__v2__2026-11-27`) · วิธีละเอียด [DATA_METHOD §33](DATA_METHOD.md#duplicate-holds)
- **ยังไม่ได้ทำ:** เทียบกับ บริการข้อมูลอีกชุดของ CityMETER ทีละรหัส · ตรวจหมุดของตลาดริมทะเลหน้างาน · ทะเบียนยังไม่ได้ตัดสินว่าจะลบหรือรวมแถวที่พัก

## 0.12.0 - ข้ามแม่น้ำนับผ่านทางข้ามที่ใกล้ที่สุด (`20261126-r2`)

ตามคำขอของเจ้าของ 26 พ.ย. 2569 พร้อมภาพหน้าจอแอม ไชน่าทาวน์: รัศมี 1, 3 และ 5 กม. ที่คร่อมแม่น้ำหรือสิ่งกีดขวางต้องนับฝั่งตรงข้ามให้ตรงกับการเดินทางจริง · วิธีนับคืออ้อมผ่านทางข้าม · ข้อมูลถนนดาวน์โหลดผ่าน Chrome (D70)

- **กติกา:** ฝั่งเดียวกับศูนย์วัดเส้นตรงเหมือนเดิม · คน อาคาร และสถานที่อีกฝั่งแม่น้ำนับเมื่อระยะ ศูนย์ → ทางข้ามที่ใกล้ที่สุด → จุด อยู่ในรัศมี 1 · 3 · 5 กม. · ใช้กับทุกตัวเลขของรอบศูนย์นี้ และคิดอันดับใหม่ทั้งชุดอ้างอิง 488 ศูนย์ · ไม่ใช่เวลาเดินทาง
- **แม่น้ำและทางข้าม:** OpenStreetMap ไฟล์ประเทศไทยของ Geofabrik ข้อมูลถึง 24 พ.ย. 2569 (ไฟล์อยู่นอก repo) · แม่น้ำที่ชื่อขึ้นต้นด้วย “แม่น้ำ” · ทางข้าม 3,411 จุด: สะพานและถนนทุกระดับ สะพานคนเดิน รถไฟฟ้า และเรือข้ามฟาก
- **ผล:** 261 จาก 519 ศูนย์มีพื้นที่อีกฝั่งแม่น้ำใน 5 กม. · คนที่มีชื่อในทะเบียนบ้านใน 3 กม. ลด 10% ขึ้นไปที่ 11 ศูนย์ (เทอร์มินอล 21 พระราม 3 −38.1% · เอเชียทีค −26.8%) · แอม ไชน่าทาวน์ −0.6% เพราะเรือข้ามฟากสองสายข้ามแม่น้ำห่างศูนย์ไม่ถึง 1 กม.
- **หน้าเว็บ:** บรรทัดใต้สี่ช่องบอกสัดส่วนคนอีกฝั่งและทางข้ามหลัก · ส่วนที่พับไว้ “ข้ามแม่น้ำ: เทียบกับนับแบบเส้นตรง” · แผนที่ลายเส้นทแยงบนช่องอีกฝั่งที่เกินรัศมี และวาดทางข้าม
- **ไฟล์:** `data/crossing/` สร้างด้วย `python3 -I scripts/build-crossing.py --bundle <dir>` จากชุดไฟล์ภายนอก `02-CityMETER__venue-locale-crossing-bundle__v1__2026-11-26` · ไฟล์เดิมของรอบศูนย์นี้ไม่เปลี่ยน · วิธีละเอียด [DATA_METHOD §32](DATA_METHOD.md#river-crossings)
- **ยังไม่ได้ทำ:** เวลาเดินทางจริง · เวลาให้บริการของเรือ · คลอง ทางด่วน และทางรถไฟเป็นสิ่งกั้น · กลุ่มคน ช่วงเวลา และราคาแถวนี้ยังอ่านจากจำนวนแบบเส้นตรง

## 0.11.0 - ศูนย์และตลาดใหม่จากรอบวิจัย VR-2026-11-24 (`20261126-r1`)

ตามคำขอของเจ้าของ 25 พ.ย. 2569: นำศูนย์ที่เพิ่งเพิ่มในทะเบียนขึ้นหน้าเว็บในรอบเดียวกัน และให้ชีตตรงกับหน้าเว็บ

- **ข้อมูล:** export ทั้งชีต 25 พ.ย. 2569 (`01_VENUES` · `09_RELATIONSHIPS` · `10_VENUE_LOGOS` · `18_OFFICIAL_TENANTS` ใหม่ · `13_BUILDING_LINKS` ไบต์เดิม) · ทะเบียน 11,142 → 11,671 แถว · ผ่านนิยาม 6,266 → 6,694 · เปิดอยู่หรือรอยืนยัน 6,154 → 6,537 · มีพิกัด 6,142 → 6,264 · ไม่มีพิกัด 8 → 269 แห่ง (แถวใหม่ส่วนใหญ่ยังไม่มีพิกัด)
- **ศูนย์อาหาร (D69):** `food_court` อ่านเป็นกลุ่ม “อื่น ๆ” ตามประเภทของมันเอง ไม่ใช่จากการเดาคำ · นับเฉพาะที่ผ่านเกณฑ์ (เจ้าของ 24 พ.ย. 22:40 และ 23:55: อย่างน้อย 10 ร้าน · ในมหาวิทยาลัย โรงพยาบาล และหน่วยงานรัฐแสดงแต่ไม่นับ) — รอบนี้นับได้ 1 แห่ง อีก 25 แห่งยังรอยืนยันนิยาม · ถนนคนเดินยังเป็นตลาด · Claude ตัดสินตามคำมอบของเจ้าของ 20 พ.ย. 08:34 ทางที่ไม่เลือกอยู่ใน `scripts/build-data.py`
- **รอบศูนย์นี้:** ศูนย์การค้า คอมมูนิตี้มอลล์ และเอาท์เล็ต 499 → 539 แห่ง มีพิกัด 492 → 519 · 27 ศูนย์ได้ข้อมูลทุกชั้นครั้งแรก จัดอันดับเทียบชุดอ้างอิง 488 ศูนย์เดิม · จุดของศูนย์และตลาดในวงอ่านจากทะเบียนใหม่ (6,146 → 6,268 จุด) อันดับของวงนี้จึงขยับ · ชั้นอื่นของ 492 ศูนย์เดิมเท่าเดิมทุกระเบียน · `data/locale` คือ `venue-locale-shopping-20261125-v0.2.4-rc1`
- **คนที่มีชื่อในทะเบียนบ้านรอบศูนย์ (แบบจำลอง):** ชุด v3 (519 ศูนย์) · 27 ศูนย์ใหม่อ่าน API ของ CityMETER production 25 พ.ย. 2569 เดือนประชากร ต.ค. 2569 เดิม · คิด 4 ศูนย์เดิมใหม่จากข้อมูลวันนี้ได้ค่าเท่าเดิม · บรรทัดวิธีคิดบอกวันที่อ่านของแต่ละศูนย์
- **ไดเรกทอรีของศูนย์:** export 25 พ.ย. 2569 (31,969 แถวเท่าเดิม) · 185 รายการตรงกับร้านในรายชื่อแบรนด์ตามชื่อและชั้นแล้วจึงไม่นับซ้ำ · “ร้านข้างใน” 26,683 → 26,498 รายการ ใน 704 สถานที่เท่าเดิม
- **ข้อสังเกตสำหรับทีมวิจัย:** ศูนย์ใหม่ 2 คู่ใช้จุดเดียวกัน (กรีนเพลส กับ กรีนเพลส @ จันทน์ 43 · Sammakorn Place Ramkhamhaeng กับ ศูนย์การค้าอัลไล วิลเลจ รามคำแหง) · โลโก้ศูนย์ 9 ไฟล์ที่ชีตเพิ่มยังรอโอนเข้า repo (ศูนย์แสดงชื่อ ไม่มีโลโก้) · “โครงการอัมพวา ชัยพัฒนานุรักษ์” อ่านเป็นศูนย์การค้าตามกฎ D36 ควรตรวจประเภทในชีต

## 0.10.2 - ชื่อกลุ่มบนจอแคบตัดบรรทัดระหว่างคำ (`20261125-r2`)

- พบบนหน้าเว็บจริงของ 0.10.1 ในกรอบกว้าง 386 px: ชื่อ “นักท่องเที่ยวและผู้มาเยือน” ตัดบรรทัดกลางคำ “ผู้มาเยือน” · แก้ให้สองบรรทัดยาวใกล้กัน จึงอ่านว่า “นักท่องเที่ยว / และผู้มาเยือน” ที่ 360 และ 390 px และอยู่บรรทัดเดียวตั้งแต่ 430 px
- แก้เฉพาะการจัดบรรทัด (`.who-name { text-wrap: balance; }`) ไม่เปลี่ยนคำ ตัวเลข หรือข้อมูล

## 0.10.1 - รอบศูนย์นี้: คำตัดสินของเจ้าของ และข้อความที่สั้นลง (`20261125-r1`)

ตามคำขอของเจ้าของ 25 พ.ย. 2569: รับข้อ D-1 และ D-9 ของรายงานฉบับที่ 2 · D-8 ใช้ป้ายสั้นบนหน้า · D-3 ใช้คำว่า “ราคาแถวนี้” · คำเรื่องผู้มาเยือนต้องอ่านเข้าใจทันทีทั้งไทยและอังกฤษ

- **แถวสี่ช่องขึ้นมาอยู่ต่อจากตัวเลขหลักของศูนย์** ก่อนปุ่มติดต่อ (D-1)
- **คำของเครื่องหมาย ฿:** “ราคาแถวนี้ สูง · กลาง · ต่ำ” / “Prices nearby: high · medium · low” แทน “กำลังซื้อจากราคา” (D-3 เจ้าของเลือกแบบ 3)
- **ชื่อกลุ่ม:** “นักท่องเที่ยวและผู้มาเยือน” / “Tourists and visitors” คือคนที่เดินทางมาที่ย่านรอบศูนย์ ไม่ใช่จำนวนคนเดินห้าง
- **บรรทัดข้อมูลสั้นลง:** แต่ละบล็อกบอกชุดข้อมูล แหล่ง วันที่ และขอบเขต ไม่ซ้ำชื่อหัวข้อ ปีเขียนครั้งเดียว · ที่มาของอาคาร วันที่คำนวณ และความหมายของแกนกราฟอยู่ในจุดพับ “วิธีและข้อจำกัด” ของบล็อกเดียวกัน (D-9)
- **แผนที่ 5 กม. สามภาพ:** ประโยคอธิบายสีใต้แผนที่เปลี่ยนเป็นสัญลักษณ์ในคำอธิบายแผนที่ คือช่องสีพื้น และเส้นขอบแขวง/ตำบล (D-9)
- **ป้าย “เวลาเปิดตามประเภทศูนย์”** คงไว้บนหน้าเฉพาะศูนย์ที่ตารางใช้เวลาเปิดทั่วไปของประเภทศูนย์ ตามที่เจ้าของเลือก (D-8)
- **ตัวอักษรที่เห็นโดยไม่ต้องกดในส่วนนี้ (นับจากโค้ดของหน้า 0.9.12 → 0.10.1):** เซ็นทรัลเวิลด์ 7,165 → 6,404 · พรีเมี่ยมเอาท์เล็ทชะอำ 5,758 → 4,920 · เดอะไลท์เฮ้าส์ เจริญนคร 6,708 → 5,956 · แถวในส่วนหัวเพิ่ม 345 · 337 · 345
- **ข้อมูลไม่เปลี่ยน:** ยังเป็นชุดของรุ่น 0.9.12 · export ของ Research Master วันที่ 25 พ.ย. 2569 เวลา 01:24 น. (เพิ่ม 250 แถว) ลอง rebuild แล้วแต่ยังไม่ออกรุ่น เพราะสถานที่ที่นับได้เพิ่ม 150 แห่งมีพิกัดเพียง 31 แห่ง และข้อมูลรอบศูนย์นี้ 5 ชั้นต้องคำนวณใหม่สำหรับรายชื่อศูนย์ชุดใหม่

## 0.10.0 - รอบศูนย์นี้: ภาพก่อนคำ (`20261124-r7` · ขึ้นเฉพาะ preview เมื่อ 24 พ.ย. 2569 · ออกรุ่นจริงเป็นส่วนหนึ่งของ 0.10.1)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **แถวสี่ช่อง:** คนอยู่ใกล้ ที่ทำงานและที่เรียน ที่ผู้มาเยือนใช้ ศูนย์และตลาดอื่น เป็นสัญลักษณ์ ตัวเลข และมาตรวัด 5 ขั้น อยู่บนสุดของส่วนและในส่วนหัวของศูนย์ กดช่องใดไปที่บล็อกนั้น
- **คำบอกอันดับ:** “ระดับเทียบ N/100” แทน “มากกว่า N%” เพราะศูนย์ที่ได้ค่าเท่ากันถูกนับครึ่งหนึ่ง
- **จุดเด่น:** แสดงเฉพาะชุดที่ระดับเทียบ 90 ขึ้นไป ไม่มีก็ไม่แสดง
- **ร้านที่น่าจะเข้ากัน:** แยกสถานะ อยู่ในรายชื่อ · อยู่ในรายชื่อของศูนย์ตามกลุ่มร้าน · ตรวจแล้วยังไม่เห็น · ยังไม่มีชุดข้อมูลให้เทียบ
- **ป้ายสั้น:** ฐานเวลาเปิดเมื่อตารางใช้เวลาทั่วไปของประเภทศูนย์ รุ่นทดลอง เดือนของข้อมูลในบล็อกพื้นที่ ประเภทของศูนย์ในรายการเทียบ และ “ระดับราคารอบศูนย์” (รุ่น 0.10.1 เปลี่ยนเป็น “ราคาแถวนี้” ตามที่เจ้าของเลือก)
- **ยังไม่ได้ทำ:** ส่วนที่ต้องออกรุ่นข้อมูลใหม่ (ระดับผู้อยู่อาศัยจากคนใน 3 กม. สัดส่วนจริงของอันดับ พิกัดของชุดที่ติดดาว) และรอบ 3 ของรายงาน
- **รอเจ้าของตัดสินก่อนขึ้น production:** ป้ายฐานเวลาเปิดบนหน้า ซึ่งคำสั่ง 25 ต.ค. 2569 ให้อยู่ในรายการที่พับ (D-8) · ช่องที่ทำงานและที่เรียนในแถวบน ซึ่งตัวเลขส่วนใหญ่มาจากชุดที่พิกัดไม่ถึง 90% ของรายการ (D-4 · D-6) · คำบอกอันดับ (D-7)

## 0.9.12 - ข้อยกเว้นของเจ้าของ: ป้ายเครือร่วม 7 แบรนด์ (`20261124-r6`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- True Shop · OPPO · Vivo · iStudio · Nintendo Authorized Store · LEGO Certified Store ใช้ไฟล์ที่ชีตบันทึก (ป้ายเครือร่วม/wordmark ร่วม) เฉพาะ 7 รหัสแบรนด์นี้ (`OWNER_ROLE_EXCEPTIONS`) · ร้านที่มีโลโก้ 10,489 → 10,692 จาก 26,683 · Tsuruha ขึ้นในเดโมร้านยา ส่วนในศูนย์การค้ารอทีมวิจัยผูกชื่อในไดเรกทอรีของ 5 ศูนย์กับรหัสแบรนด์

## 0.9.11 - โลโก้ของแบรนด์ที่ไดเรกทอรีผูกไว้ และเครือร้านยา (`20261124-r5`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **แบรนด์ที่ไดเรกทอรีผูกไว้:** นับเป็นแบรนด์ในรายชื่อร้านด้วย — อีก 22 แบรนด์ ไฟล์ SHA-256 ตรงชีต
- **เครือร้านยา:** 16 เครือจาก manifest ของคลังโลโก้ Pharmacy (ชีตใหญ่เกินกว่าจะส่งออก) — ร้านยาในรายชื่อร้านมีโลโก้ครบ
- **ผล:** ร้านที่มีโลโก้ 10,292 → 10,489 จาก 26,683 รายการ · คลัง Restaurants ไม่มีไฟล์ใหม่ แบรนด์ร้านอาหาร 129 แบรนด์รอทีมวิจัยเก็บโลโก้

## 0.9.10 - โลโก้ร้านจากคลังโลโก้ของชีตวิจัย ครบทุกแบรนด์ (`20261124-r4`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **รอบสอง (D66):** อีก 66 ไฟล์จากคลังโลโก้บน Google Drive ทุกไฟล์ SHA-256 ตรงชีต — ครบ 118 จาก 118 แบรนด์ที่เข้าเกณฑ์ · ร้านที่มีโลโก้ 9,856 → 10,292 จาก 26,683 รายการ
- **สคริปต์รันซ้ำได้ไบต์เดิม:** `add-library-logos.py` นับรายการที่เขียนไว้แล้วซ้ำพร้อมตรวจพื้นรอง · ใบรับมี `sharedFile`
- **ให้ทีมวิจัยตรวจ:** 9 ไฟล์ Beauty Clinic ที่ชีตระบุพื้นสว่างแต่ภาพจะจางหาย จึงใช้พื้นเข้มตามภาพ

## 0.9.9 - โลโก้ร้านจากคลังโลโก้ของชีตวิจัย (`20261124-r3`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **โลโก้จากคลังของชีตวิจัย (D66):** แบรนด์ของ Optical · Miscellaneous · Hobby · Beauty Clinic ที่ชีตวิจัยเก็บโลโก้พร้อม SHA-256 ไว้แสดงโลโก้นั้น — `scripts/add-library-logos.py` ใช้ไฟล์เฉพาะที่ไบต์ตรงชีต สถานะเก็บแล้ว บทบาท brand_primary และแบรนด์อยู่ในรายชื่อร้าน ไม่ทับรายการเดิม · ชุดกลางผูกกับร้านด้วยรหัสแบรนด์ (D64) · ร้านที่มีโลโก้ 8,411 → 9,856 จาก 26,683 รายการ
- **ใบรับ:** `data/logo-links/library-receipt.json` (SHA-256 ของ export แต่ละชีต จำนวนแต่ละเหตุผล และ SHA-256 ของทะเบียนโลโก้) · `tests/library-logos.test.js`
- **ยังไม่ครบ:** 66 จาก 118 แบรนด์ยังไม่มีไฟล์ — 65 ไฟล์รอโอนผ่านเครื่องเจ้าของ · Romrawin Clinic หาไฟล์ใน Drive ไม่พบ

## 0.9.8 - โลโก้ศูนย์จากเดโมอื่นของ CityMETER (`20261124-r2`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **โลโก้ศูนย์ (D65):** ศูนย์ที่ทะเบียน 10_VENUE_LOGOS ยังไม่มีโลโก้ แต่ CityMETER · Camera Shops มีโลโก้ของรหัสสถานที่เดียวกัน แสดงโลโก้นั้นแล้ว: 112 → 157 จาก 6,266 สถานที่ (+45: โรบินสัน ไลฟ์สไตล์ 21 · โลตัส 12 · ซีคอนสแควร์ ศรีนครินทร์ · ฟิวเจอร์พาร์ค และ สเปลล์ · เซ็นทรัล ศรีราชา · เซ็นทรัล ขอนแก่น แคมปัส …) · หลักฐานรายช่องบอกว่าโลโก้มาจากชุดไหน
- **ชุดกลาง 1.1.0:** `VenuePool` ใน `scripts/logo-kit/` ผูกโลโก้ศูนย์ด้วยรหัสสถานที่เท่านั้น งานศิลป์เดียว บทบาทเดียว ไม่ใช้ชื่อหรือระยะ · `scripts/attach-family-venue-logos.py` → `data/venue-logo-links.json` + `assets/venue-logos-family/` (14 ไฟล์) · ทะเบียนเดิมไม่เปลี่ยน
- **ตรวจเดโมอื่น:** Fitness 14 · Luxury Brands 14 ไฟล์ที่รอโอน (ไบต์ตรง SHA-256 ของชีต) ปิดได้ด้วยกฎเดียวกันในรอบถัดไป — `DATA_METHOD.md#family-venue-logos`

## 0.9.7 - โลโก้ร้านจากชุดข้อมูลอื่นของ CityMETER (`20261124-r1`)

ตามคำขอของเจ้าของ 24 พ.ย. 2569

- **โลโก้ร้าน (D64):** ร้านที่แบรนด์มีโลโก้ในเดโมอื่นของ CityMETER อยู่แล้วแสดงโลโก้นั้น — รหัสแบรนด์เดียวกัน รหัสเดียวกันในชุดอื่น หรือชื่อเดียวกับที่ทีมวิจัยยืนยัน (รวมรูปชื่อแบบตายตัว: ชื่อสองภาษา คำต่อท้ายทางกฎหมาย Starbucks Coffee → Starbucks · MK Restaurants → MK · ธนาคารกรุงไทย → กรุงไทย) ไม่ใช้ชื่อที่แค่คล้ายกัน · ร้านที่มีโลโก้ 5,182 → 8,411 จาก 26,683 รายการ ใน 212 สถานที่ · เทอร์มินอล21 อโศก 41 → 74 จาก 400 คาเฟ่มีโลโก้ 7 ใน 10 ร้านแรก
- **ชุดกลาง:** `scripts/logo-kit/` (citymeter-logos 1.0.0) คลังโลโก้ 1,347 ไฟล์จาก 8 เดโม ตรวจ SHA-256 ทุกไฟล์ และกฎเดียวกันทุกเดโม · `scripts/attach-family-logos.py` เขียน `data/logo-links/` ข้างรายชื่อร้าน ไม่แก้รายชื่อร้าน ไดเรกทอรี หรือ manifest ที่ผูกใบรับ · `tests/logo-links.test.js` ล้มเมื่อรายชื่อร้านเปลี่ยนแต่ไม่ได้รันขั้นนี้ซ้ำ

## 0.9.6 - คนทำงานในสำนักงาน (แบบจำลอง) (`20261121-r1`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569

- **คนทำงานในสำนักงาน (แบบจำลอง) (D63):** บรรทัดใหม่ในส่วนสถานที่ที่คนมาทำงานและเรียน ใต้ตัวเลขคนที่แหล่งบันทึก — พื้นที่ของสำนักงานในรัศมี × อัตราการเช่า ÷ 10–12 ตร.ม. ต่อคน เป็นช่วง พร้อมจำนวนสำนักงานที่มีพื้นที่ เช่น เซ็นทรัลเวิลด์ใน 3 กม. ราว 222,600–267,200 คน จากพื้นที่ของสำนักงาน 123 จาก 155 แห่ง · ไม่บวกกับคนที่แหล่งบันทึก · สูตรและแหล่งอยู่ในวิธีคิดที่พับไว้
- **ข้อมูล:** `w` ใน `data/work-study-map/` (release `venue-locale-work-study-492-20261121-v2`) จาก `scripts/build-visitors-map.py --map workstudy --office-data … --office-commit …` · พื้นที่และอัตราการเช่าของอาคารจาก CityMETER · Office 0.5.5 (`montri-th/office` @`8e8d8be`) ที่เพิ่มพื้นที่ให้เช่าที่ตรวจเมื่อ 20 พ.ย. 2569 · อัตราการเช่าของตลาด 76.4% (Knight Frank Thailand ไตรมาส 3/2569) · ส่วนอื่นของไฟล์เท่ากับ 0.9.5

## 0.9.5 - สถานที่ที่คนมาทำงานและเรียนรอบศูนย์ (`20261120-r7`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569

- **สถานที่ที่คนมาทำงานและเรียนรอบศูนย์ (อนุมาน) (D59):** ส่วนใหม่ต่อจากผู้มาเยือน นับสถานที่ที่มีพิกัดของ 7 ชุด (สำนักงาน หน่วยงานรัฐ โรงงาน นิคมอุตสาหกรรม มหาวิทยาลัย สถานพยาบาล สถานศึกษา) ไม่นับสถานีราง (แสดงบนแผนที่อยู่แล้ว) พร้อมอันดับ ชุดที่มากที่สุด แผนที่ 5 กม. ทิศและตาราง และบรรทัดตัวเลขที่แหล่งบันทึก (นักเรียน คนงาน บุคลากร เตียง) แยกกันไม่บวกรวม · ศูนย์ที่ไม่มีสถานที่ใน 1 กม. แสดง 0 โดยไม่แสดงอันดับ · ตัวอย่าง เซ็นทรัลเวิลด์ 399 แห่งใน 3 กม. มากกว่า 97% ของ 488 ศูนย์
- **ข้อมูล:** `data/work-study-map/` (128 shard + meta, 3.7 MB) จาก `scripts/build-visitors-map.py --map workstudy` (สคริปต์เดียวกับผู้มาเยือน ไฟล์ของผู้มาเยือนยังได้ไบต์เดิม) · จำนวนในรัศมีเท่ากับวงของรอบศูนย์นี้ทุกชุดทุกรัศมี · โหลดไม่สำเร็จ: ปุ่มลองอีกครั้ง และแถบข้อมูลไม่ครบ (`PARTIAL['data/work-study-map']`) · วิธี: `DATA_METHOD.md` §25
- **สี (D61):** ครีม–น้ำเงิน (LDS `count`) แยกจากแผนที่คน (ส้ม) และผู้มาเยือน (ฟ้า–เขียว)
- **ขอบของช่องสีอ่อน (D62):** ทั้งสามแผนที่ ช่องที่สีแทบเท่าพื้นสว่างได้เส้นขอบบาง ๆ ช่องที่มี 1–2 แห่งจึงไม่ดูเหมือนช่องว่าง สีข้อมูลไม่เปลี่ยน

## 0.9.4 - แผนที่ผู้มาเยือน หมุดศูนย์ โหมดภาษาอังกฤษ และหน้าแรกพอดีจอ (`20261120-r6`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569: จุดของศูนย์ต้องเห็นชัดขึ้น · เพิ่มแผนที่แบบเดียวกันสำหรับผู้มาเยือน โดยอนุมานจากจุดกิจกรรมในชุดข้อมูลที่เชื่อมกับทะเบียน · โหมดภาษาอังกฤษต้องใช้ได้ · มุมแรกของหน้าพอดีกับพื้นที่ที่เน้น · แผนที่ผู้มาเยือนใช้สีฟ้าถึงเขียว (`activity`) ต่างจากแผนที่ผู้อยู่อาศัย

- **สถานที่ที่ผู้มาเยือนใช้รอบศูนย์ (อนุมาน) (D55):** ส่วนใหม่ต่อจากคนที่มีชื่อในทะเบียนบ้าน นับสถานที่ที่มีพิกัดของ 15 ชุดหมวดที่พัก ค้าปลีก และบริการของรอบศูนย์นี้ (หนึ่งรายการคือหนึ่งสถานที่ ไม่นับศูนย์นี้เอง) ที่ 1 · 3 · 5 กม. พร้อมอันดับเทียบ 488 ศูนย์ สามชุดที่มากที่สุด แผนที่ 5 กม. ต่อช่อง 250 ม. ที่มีถนน ราง แม่น้ำ สถานี และหมุดชุดเดียวกับแผนที่คน ทิศที่มีสถานที่มากที่สุด ตาราง 8 ทิศ × 3 ระยะ (พับ) บรรทัดข้อมูล และวิธี (พับ) · จำนวนในรัศมีเท่ากับวงของรอบศูนย์นี้ทุกชุดทุกรัศมี · ป้ายว่าเป็นการอนุมาน ไม่ใช่จำนวนผู้มาเยือนหรือการใช้งาน · ตัวอย่าง: เซ็นทรัลเวิลด์ 3,042 แห่งใน 3 กม. มากกว่า 95% ของ 488 ศูนย์
- **สีของแผนที่ผู้มาเยือน (D60):** ฟ้า–เขียว (LDS `activity` 41 ค่าตามต้นฉบับ) ตามที่เจ้าของเลือก ให้แยกจากแผนที่คนสีส้มได้ทันที — ข้อยกเว้นของกติกาตระกูลสี LDS (ค่าต่อพื้นที่ช่องเป็น `density.area`) ที่บันทึกไว้ แถบสีบอกหน่วยและตัวหารจริง
- **ข้อมูล:** `data/visitors-map/` (128 shard + meta, 3.15 MB · ศูนย์หนึ่งโหลด shard เดียว) สร้างด้วย `scripts/build-visitors-map.py` จากชุดจุดของรอบศูนย์นี้ (`venue-locale-shopping-20261120-v0.2.3-rc1`) ซึ่งเก็บนอก repo เผยแพร่เฉพาะ SHA-256 · โหลดไม่สำเร็จ: ส่วนนี้มีปุ่มลองอีกครั้ง แถบข้อมูลไม่ครบบอกผล (`PARTIAL['data/visitors-map']`) · วิธี: `DATA_METHOD.md` §24
- **หมุดศูนย์ (D56):** แผนที่คนและแผนที่ผู้มาเยือนใช้หมุดรูปหยดน้ำสีของสิ่งที่เลือก ขอบสีกระดาษ วาดทับเส้นและวงรัศมี และเป็นรายการแรกของคำอธิบายใต้แผนที่ · ชื่อถนน แม่น้ำ และสถานีวางใหม่ให้พ้นหมุด (ถนน 1,742 · แม่น้ำ 368 · สถานี 681 จากเดิม 1,745 · 369 · 689)
- **โหมดภาษาอังกฤษ (D57):** สาเหตุที่พบคือชื่อบนแผนที่ฐาน (แหล่งน้ำ ถนน ย่าน เมือง) อ่าน `name:th` เสมอ หน้าอังกฤษจึงยังเป็นไทยทั้งแผนที่ · หน้าอังกฤษอ่าน `name:en` → `name_en` → `name_int` → `name:latin` → `name`
- **หน้าแรกพอดีจอ (D58):** เขตที่ไฮไลต์เต็มพื้นที่ว่างของแผนที่ระหว่างแถบเครื่องมือ แผงด้านล่าง และปุ่มด้านขวา อยู่กึ่งกลาง ทุกจุดของขอบเขตอยู่ในกรอบ ซูมไม่เกิน 13.15 (`fitInBox` ใน `js/camera.js`)
- **รุ่นถัดไป (D59):** แผนที่ “คนมาทำงานและเรียน (อนุมาน)” แยกจากผู้มาเยือน นับเป็นแห่ง พร้อมนักเรียน คนงาน และบุคลากรที่แหล่งบันทึกเป็นตัวเลขกำกับ (เจ้าของเลือก 20 พ.ย. 2569 หลังข้อความ 20:33)

## 0.9.3 - ศูนย์บริการรถยนต์ ร้านงานอดิเรก สัตว์เลี้ยง และร้านทำเล็บนับทุกแบรนด์ (`20261120-r5`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569: การ์ดแรกของรอบศูนย์นี้เป็น B-Quik ให้แก้ที่ข้อมูล เพราะชีตและเดโมแต่ละชุดมีแบรนด์มากกว่านี้ · นับทุกแบรนด์ ร้านหลายป้ายนับครั้งเดียว · นับรวม MR. D.I.Y. · ร้านในห้างใช้จุดของศูนย์การค้า · เขียนกติกาไว้ใน `MCP_SPATIAL_POLICY`

- **กติกานับ (D54):** 4 ชุดนี้เคยนับตามกติกาของ บริการข้อมูลอีกชุดของ CityMETER ที่นับแบรนด์เดียว (B-Quik · B2S · PETClub · CHABA) Claude เขียนกติกาใหม่ลงแถว `count_unit` · `metric_id` · `count_eligibility` ของแท็บ `MCP_SPATIAL_POLICY` ในชีตวิจัยทั้ง 4 ชีตแล้วอ่านกลับ: นับทุกแบรนด์ที่แหล่งยังระบุ หนึ่ง outlet id ต่อร้าน (ป้ายเพิ่มในแท็บ OUTLET_BRANDS ไม่นับเพิ่ม) จุดของร้านเองก่อน ร้านในศูนย์การค้าที่ไม่มีจุดของตัวเองใช้จุดของศูนย์ที่ผูกด้วยรหัสทะเบียน ไม่จับคู่ด้วยชื่อ
- **ตัวเลข (export 20 พ.ย. 2569 12:51 น.):**

| ชุด (metric ใหม่) | ก่อน (แบรนด์เดียว) | รายการที่นับ | แบรนด์ | มีจุด | จุดของตัวเอง | จุดของศูนย์ที่ผูกด้วยรหัส | ยังไม่มีจุด | ตรวจถึง |
| :---- | :---- | ----: | ----: | ----: | ----: | ----: | ----: | :---- |
| ศูนย์บริการรถยนต์ (`car_service_listed_outlets_all_brands`) | B-Quik 241 / มีจุด 240 | 5,728 | 109 | 3,777 (66%) | 3,776 | 1 | 1,951 | 8 พ.ย. 2569 |
| ร้านงานอดิเรก (`hobby_listed_outlets_all_brands`) | B2S 126 / 126 | 2,449 | 87 | 1,636 (67%) | 1,623 | 13 | 813 | 7 พ.ย. 2569 |
| สินค้าและบริการสำหรับสัตว์เลี้ยง (`pet_listed_outlets_all_brands`) | PETClub 32 / 23 | 359 | 121 | 107 (30%) | 73 | 34 | 252 | 4 พ.ย. 2569 |
| ร้านทำเล็บ (`nail_listed_outlets_all_brands`) | CHABA 8 / 6 | 132 | 65 | 50 (38%) | 8 | 42 | 82 | 7 พ.ย. 2569 |

- **บนหน้าเว็บ:** ใช้ชื่อหมวดแทนชื่อแบรนด์ (ตาราง: ศูนย์บริการรถยนต์ · ร้านงานอดิเรก · สินค้าและบริการสำหรับสัตว์เลี้ยง · ร้านทำเล็บ · กราฟ: บริการรถยนต์ · ร้านงานอดิเรก · สัตว์เลี้ยง · ร้านทำเล็บ) · กลุ่มย่อยตาม `segment` ของชีตอยู่ในกล่องรายละเอียดของกราฟ · ทั้ง 4 ชุดมีจุดไม่ถึง 90% จึงติดดาวและไม่ขึ้นการ์ดข้อค้นพบตามกติกาเดิม (ทั้ง 2,952 มุมมองของ 492 ศูนย์) · ร้านที่ใช้จุดของศูนย์นี้เองอ่านว่า “ใกล้สุดอยู่ที่จุดของศูนย์นี้” แทน “0 ม.” · เดอะ ปาร์ค ไลฟ์ ใน 3 กม.: บริการรถยนต์ 17 แห่ง (เดิม B-Quik 5) อันดับ 45%
- **ข้อมูล:** release `venue-locale-shopping-20261120-v0.2.3-rc1` (manifest SHA-256 `01f71879d638585cea74dbfbd26ea3425aff753fc6e500576b0cc0822c39676f`) — เปลี่ยนเฉพาะวงของ 4 ชุดนี้และอันดับของวงเหล่านั้น ชั้นอื่นและสมมติฐานเท่ารุ่นก่อนทุกระเบียน · อันดับยังเทียบ 488 ศูนย์ชุดอ้างอิง · `meta.reference.release` ชี้รุ่น v0.2.0 ที่กำหนดชุดอ้างอิง (รุ่น v0.2.2 เขียนรุ่นก่อนหน้าผิดไว้) · วิธี: `DATA_METHOD.md` §23
- **ภาษาอังกฤษ:** กล่องรายละเอียดของกราฟแปลบรรทัดที่มีตัวเลขแล้ว ทั้งกลุ่มย่อย (“Tyres and fast-fit 3 · Film, glass and PPF 5”) และตัววัดของชุด (“143 rooms”) — ก่อนรุ่นนี้บรรทัดเหล่านี้ยังเป็นภาษาไทยในหน้าอังกฤษทุกชุดที่มีกลุ่มย่อยหรือตัววัด (พบระหว่างตรวจรุ่นนี้)
- **ตรวจ:** `npm test` 331 / 331 (ข้อของรุ่นนี้: ชื่อหมวด ทุกระเบียนอยู่ในกลุ่มย่อยเดียว ไม่ขึ้นการ์ดขณะติดดาว และทุกบรรทัดในกล่องรายละเอียดของกราฟที่ 3 กม. ของทุกศูนย์อ่านเป็นภาษาอังกฤษได้) · `validate_canonical_release.py` 19 ไฟล์ และ `validate_serving_bundle.py` 197 ไฟล์ผ่าน

## 0.9.2 - ถนน ราง แม่น้ำ และสถานีบนแผนที่คนรอบศูนย์ และตัวเลขต่อช่อง (`20261120-r4`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569

- **เส้นบนแผนที่ (D53):** ถนนสายหลัก (motorway · trunk · primary · secondary) ราง (รถไฟ รถไฟฟ้า รถไฟฟ้ารางเดี่ยว ไม่รวมรางในย่านสถานีและทางแยก) แม่น้ำ และสถานีที่เปิดให้บริการ วาดทับช่องสีของแผนที่ 5 กม. ของทุกศูนย์ที่มีพิกัด 492 แห่ง · ชื่อถนนไม่เกิน 4 ชื่อ แม่น้ำ 1 ชื่อ และสถานี 3 สถานี โดยตั้งชื่อสถานีที่ใกล้ศูนย์ที่สุดก่อน ไม่มีชื่อใดทับกัน ทับจุดของศูนย์ หรือทับป้ายวงรัศมี (วางบนแผนที่กว้าง 360 px) · เส้นใช้หมึกและกระดาษเดียวกับป้ายของแผนที่ แม่น้ำใช้สีน้ำเงินของแผนที่ (`--map-active-layer`) ไม่มีสีข้อมูลใดเปลี่ยน · คำอธิบายเส้นอยู่ใต้แผนที่ เครดิต OpenStreetMap อยู่ในบรรทัดข้อมูล วิธีอยู่ในส่วนที่พับไว้ · โหลดไม่สำเร็จแล้วแผนที่แสดงเฉพาะช่องสีและบอกในแถบข้อมูลไม่ครบ (`PARTIAL['data/residents-map']`)
- **ข้อมูล:** `data/residents-map/` (128 shard + meta, 5.3 MB · ศูนย์หนึ่งโหลด shard เดียว เฉลี่ย 42 KB ราว 16 KB เมื่อบีบอัด) สร้างด้วย `scripts/build-residents-map.py` จากไฟล์ OpenStreetMap ประเทศไทยของ Geofabrik (ข้อมูลถึง 12 พ.ย. 2569 · ODbL · ไฟล์อยู่นอก repo เก็บ SHA-256 ขนาด และเวลาใน meta) กับ `data/stations.json` ได้ไบต์เดิมทุกครั้ง · ศูนย์ที่มีรางใน 5 กม. 405 · แม่น้ำ 456 · สถานี 273 แห่ง · ศูนย์ที่มีสถานีในระยะ 800 ม. ได้ชื่อสถานีที่ใกล้ที่สุด 113 จาก 149 แห่ง (ที่เหลือชื่อยาวเกินที่จะวางในวง) · วิธี: `DATA_METHOD.md` §22
- **ตัวเลขต่อช่อง:** แถบสีอ่านเป็นคนต่อช่อง 250 × 250 ม. ปัดเหลือ 2 หลัก (ต่ำกว่า 1 คนเขียน “<1”) แทนคนต่อ ตร.กม. · ทุกช่องขนาดเท่ากัน ลำดับและสีของทุกช่องจึงเท่าเดิม · ตัวเลขของวง 0–1 · 1–3 · 3–5 กม. และตาราง 8 ทิศยังเป็นคนต่อ ตร.กม. เพราะพื้นที่ไม่เท่ากัน
- **ไม่อยู่ในรุ่นนี้:** การย้ายชุดแบรนด์เดียว (B-Quik · B2S · PETClub · CHABA) ออกจากการ์ดข้อค้นพบ ซึ่งเจ้าของไม่เห็นด้วย เพราะชีตและเดโมแต่ละชุดมีแบรนด์มากกว่านี้ — เจ้าของเลือกแก้ที่ข้อมูล 17:37 (นับทุกแบรนด์ ร้านหลายป้ายนับครั้งเดียว ร้านในห้างใช้จุดของศูนย์การค้า) มาในรุ่นถัดไป (`PRODUCT_STATEMENT.md` §23)
- **ตรวจ:** `npm test` 330 / 330 · `tests/venue-locale.test.js` เพิ่ม 3 ข้อ (ไฟล์เส้น: หนึ่งระเบียนต่อศูนย์ วาดรอบจุดเดียวกับหน้าเว็บ แหล่งระบุ hash · การวาด: สีของช่องเท่าเดิม เส้นใช้ token ของธีม ไทย/อังกฤษ · แถบข้อมูลไม่ครบ) และ `tests/test_residents_map.py` 3 ข้อ (ชื่อทุกชื่อไม่ทับกันตามกติกาของสคริปต์ shard ตรงกับ `shardOf`) · ภาพจริงในเบราว์เซอร์: เซ็นทรัล ชิดลม มาร์เช่ ทองหล่อ และเดอะ ปาร์ค ไลฟ์ ไทย/อังกฤษ 1,440 และ 390 px สว่าง/มืด ไม่มีชื่อทับกัน · ตัดไฟล์เส้นแล้วหน้ายังอ่านได้และบอกในแถบข้อมูลไม่ครบ

## 0.9.1 - ข้อมูลทั้งชีต 20 พ.ย. 2569 และศูนย์ข้างเคียงในรอบศูนย์นี้ (`20261120-r3`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569

- **ทะเบียน (D52):** สร้างจาก export ทั้งชีตของ 20 พ.ย. (`01_VENUES` 11,142 รายการ ไม่พักแถวหรือค่าใดไว้) · ตลาดนัดจตุจักร (`VN-f09755b5dbf43a` ตลาด เขตจตุจักร) เข้าชุดที่นับได้และมีพิกัด 6,141 → 6,142 แห่ง · ยอดพิมาน ริเวอร์วอล์ค และโบ๊เบ๊สเตชั่น เปลี่ยนจาก “สถานะปัจจุบันรอยืนยัน” เป็น “มีหลักฐานว่าเปิดดำเนินการ ยังไม่ตรวจภาคสนาม” · หลักฐาน เว็บไซต์ หรือลิงก์รายชื่อร้านของอีก 6 แห่งตามชีต (เค วิลเลจ · เดอะกลาส มาร์เก็ต บางนา · เอ สแควร์ · เดอะคอมมอนส์ คลาวด์ อีเลฟเว่น · Cloud 11 · ไลฟ์ เซ็นเตอร์ คิวเฮ้าส์ ลุมพินี) · ข้อมูลตรวจถึง 8 พ.ย. 2569 · ข้อค้นพบแรกเท่าเดิม (58 จาก 239) และกรุงเทพฯ มีสถานที่ประเภทอื่น 679 แห่ง
- **รายชื่อร้านตามไดเรกทอรีของศูนย์ (D38):** สร้างใหม่จาก export `18_OFFICIAL_TENANTS` ของ 20 พ.ย. (31,969 แถว 267 host · ไฟล์อยู่นอก repo เก็บเฉพาะ SHA-256) → 19,465 รายการใน 242 ศูนย์ (เดิม 14,958 ใน 65) · แบรนด์ในห้างสรรพสินค้า 7,268 แบรนด์ใน 18 ศูนย์เท่าเดิม · พักไว้ 959 แถว · ตัวเลขร้านข้างในทั้งเว็บ 26,683 รายการใน 704 สถานที่ · รายชื่อจากชุดข้อมูลแบรนด์ 25 ชุดยังเป็นรุ่นที่ตรวจถึง 7 พ.ย.
- **ใบรับ:** ใบรับรายชื่อร้านผูกกับแกนข้อมูลใหม่ (+1 สถานที่) · ใบรับความครอบคลุมบันทึกคำตัดสินของเจ้าของ (`venueCoreRefresh.ownerRefresh`: จตุจักรเพิ่มหลังการตรวจ 7 พ.ย. ยังไม่มีรายชื่อร้าน และกลุ่มสถานะการเปิดของ 2 แห่ง) ตัวเลขความครอบคลุมยังเป็นของการตรวจ 7 พ.ย. — ตรวจรอบใหม่ได้เมื่อมี snapshot ภายในของทีมวิจัย · `scripts/refresh-coverage-receipt.py` รับ `--added` และ `--changed` เฉพาะเมื่อมี `--decision` การเปลี่ยนแบบอื่นยังหยุด
- **รอบศูนย์นี้:** release `venue-locale-shopping-20261120-v0.2.2-rc1` — ศูนย์และตลาดอื่นในรัศมีอ่านจากทะเบียนรุ่นนี้ เพิ่ม 5 จุด: 4 ศูนย์ที่ได้พิกัดในรอบ 0.9.0 (รุ่น v0.2.1 อ่านจุดชุดนี้จากทะเบียน 16 พ.ย. ศูนย์รอบข้างจึงยังไม่นับ 4 ศูนย์นี้) และตลาดนัดจตุจักร · จำนวนเปลี่ยนที่ 110 ศูนย์ในรัศมี 5 กม. ของจุดเหล่านี้ · อันดับยังเทียบ 488 ศูนย์ชุดอ้างอิง (D52) อันดับของวงนี้ขยับที่ 429 ศูนย์ ส่วนใหญ่ไม่ถึง 1 จุด มี 30 ค่าที่ขยับ 1 จุดขึ้นไป มากสุด 13.5 จุดที่แฮปปี้ พลาซ่า ซึ่งจำนวนของตัวเองเพิ่ม · ชั้นอื่นทุกชั้นเท่าเดิมทุกระเบียน คนที่มีชื่อในทะเบียนบ้านเท่าเดิม และกราฟเทียบหลายศูนย์จุดเดิมทั้ง 492
- **ตรวจ:** `npm test` 326 / 326 · Python 87 ข้อ และตัวตรวจไดเรกทอรี · `validate_canonical_release.py` และ `validate_serving_bundle.py` ผ่าน (19 และ 197 ไฟล์) · ตัวตรวจรหัสไฟล์ Drive ในไดเรกทอรีอ่านแบบเดียวกับ `tests/data.test.js` (ชื่อในลิงก์ของศูนย์ที่เป็นคำตัวเล็กผ่านได้)

## 0.9.0 - พิกัด 4 ศูนย์ กราฟเทียบหลายศูนย์ และตารางที่อ่านแทนแผนที่ (`20261120-r2`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569

- **พิกัด 4 ศูนย์ (D51):** Claude เขียนลง `01_VENUES` ของชีตวิจัยแล้วอ่านกลับ — มาร์เก็ตวิลเลจ รังสิต (`SC-007245`) · มาร์เก็ตวิลเลจ ภูเก็ต (`VN-a263de54d31372`) · แบงค็อก แอ็กทีฟ ไลฟ์สไตล์ มอลล์ BALM (`VN-c87c200db5d079`) · ท็อปส์ พลาซ่า พิจิตร (`VN-7bb5b3abd9f811`, จุดภายในพื้นที่โครงการตาม OpenStreetMap ไม่มีอาคารหลักให้ยึด) · ทั้ง 4 จุดยังไม่ได้ตรวจหน้างาน · ศูนย์ในรอบศูนย์นี้มีพิกัด 488 → 492 จาก 499 แห่ง อีก 7 แห่งยังไม่มี (โฮมโปร ชลบุรี และคัปปา คอมเพล็กซ์ เจ้าของไม่ให้ลงจุดรอบนี้)
- **ข้อมูลรอบนี้เปลี่ยนเฉพาะจุด:** สร้างจาก export ใหม่ของ `01_VENUES` แต่คงค่าที่เผยแพร่ของ 8 ศูนย์ที่ชีตแก้หลังรอบก่อน (เช่น จตุจักร) และไม่รวม 3 แถวที่เพิ่มหลังรอบก่อน ไว้รอรอบรีเฟรชเต็มพร้อมการตรวจภายใน · มีพิกัด 6,137 → 6,141 แห่ง · ข้อค้นพบแรก 57 จาก 238 → **58 จาก 239** (BALM อยู่คลองเตย) และ 65% → 66% ในระยะ 500 ม. จากสถานี · ออกใบรับของรายชื่อร้านและความครอบคลุมใหม่ · รายงานไดเรกทอรีผูกกับแกนข้อมูลใหม่ด้วย `scripts/rebind-directory-core.py` (ยอมเฉพาะเมื่อ id และลำดับเท่าเดิม เปลี่ยนเฉพาะช่องพิกัด และศูนย์ที่ได้พิกัดไม่อยู่ในไฟล์ไดเรกทอรี)
- **อันดับแบบแนะนำ (D51):** ทุกอันดับของรอบศูนย์นี้ยังเทียบกับ 488 ศูนย์ที่มีพิกัดในรุ่น 18 พ.ย. 2569 (ชุดอ้างอิง) ศูนย์ที่ได้พิกัดภายหลังเทียบกับชุดนี้ จึงไม่มีอันดับที่เผยแพร่แล้วขยับ · release `venue-locale-shopping-20261120-v0.2.1-rc1` (ระเบียนของ 488 ศูนย์เท่ารุ่นก่อนทุกไบต์ เพิ่ม 4 ศูนย์) และ `venue-locale-residents-492-20261120-v2` (4 ศูนย์ดึงจาก API ของ production 20 พ.ย. ศูนย์เดิมเท่าเดิม) · ปุ่มเทียบกับอ่าน “ทุกประเภท 488 แห่ง” · ค่าพื้นที่เทียบกับ “หน่วยที่มีศูนย์ชุดอ้างอิง” · วิธีที่พับไว้ทุกส่วนบอกว่าชุดอ้างอิงคืออะไร
- **กราฟเทียบหลายศูนย์ (D50):** ปิดท้ายแถวคนที่มีชื่อในทะเบียนบ้าน — ทุกศูนย์ที่มีพิกัด 492 แห่งบนสองอันดับ: คนอยู่ใกล้ในรัศมีที่เลือก (แนวนอน) และระดับคนทำงานและผู้เดินทางของสมมติฐาน (แนวตั้ง) แบ่ง 4 ช่องที่อันดับ 50% (ย่านบ้าน · ย่านงาน · ผสม · เบาบาง) · บอกช่องของศูนย์นี้ อันดับทั้งสอง และ 5 ศูนย์ที่อันดับใกล้ที่สุดซึ่งกดเปิดได้ · โทนกลาง ไม่ใช้สีข้อมูล · ไฟล์ `data/compare/residents-workers.json` (31 KB) จาก `scripts/build-compare.py` · วิธี: `DATA_METHOD.md` §19
- **ตารางที่อ่านแทนแผนที่ (D50):** ใต้แผนที่มีบรรทัดบอกทิศที่มีคนในวง 5 กม. มากที่สุด แล้วตาราง 8 ทิศ × 3 ระยะ (คนต่อ ตร.กม.) กับคนใน 5 กม. ของแต่ละทิศ พับไว้ · ช่อง 250 ม. นับครั้งเดียวตามกึ่งกลางช่อง
- **ตรวจ:** `npm test` 326 / 326 · `tests/venue-locale.test.js` เพิ่ม 6 ข้อ: ตารางนับทุกช่องครั้งเดียว · บรรทัดและตาราง TH/EN · ไฟล์เทียบ (แกนนอนเท่าอันดับของ data/residents แกนตั้งคำนวณซ้ำจากสมมติฐาน เทียบชุดอ้างอิง) · แบบจำลองของกราฟ · บล็อกกราฟ · 4 ศูนย์ที่ได้พิกัดภายหลัง (อันดับเทียบชุดอ้างอิง อยู่บนกราฟ และบรรทัดชุดอ้างอิงอยู่ในวิธีที่พับไว้ 3 ส่วน)

## 0.8.0 - คนที่มีชื่อในทะเบียนบ้านรอบศูนย์ (แบบจำลอง) (`20261120-r1`)

ตามคำขอของเจ้าของ 20 พ.ย. 2569 (ข้อ 1 ขึ้นแถวที่เห็นในภาพร่างบนเว็บ · ข้อ 2 วิธีให้สีแผนที่) · ภาพร่าง แบบทุกอาคาร และการดึงจาก API ของ production ผ่านเจ้าของเวลา 00:47 น.

- **รอบศูนย์นี้:** ต่อจากข้อค้นพบ ทุกศูนย์ที่มีพิกัด 488 แห่ง เห็นคนที่มีชื่อในทะเบียนบ้านในรัศมีที่เลือก (ราว 223,000 คนใน 3 กม. ที่เซ็นทรัลเวิลด์) พร้อมเส้นอันดับเทียบ 488 ศูนย์หรือศูนย์ประเภทเดียวกัน → สัดส่วนของคนใน 5 กม. ที่อยู่ใกล้หรือไกล (วง 0–1 · 1–3 · 3–5 กม. พร้อมคนต่อ ตร.กม.) → อายุ 3 ช่วง → แผนที่ช่อง 250 ม. ในวง 5 กม. พร้อมขอบแขวง/ตำบล → บรรทัดข้อมูล → วิธีและข้อจำกัดพับไว้ · ปุ่มรัศมีและปุ่มเทียบกับเดิมคุมทั้งแถว
- **สีแผนที่ (D49):** LUT `density.area` ครบ 41 ตัวอย่าง เรียงอันดับภายในวง 5 กม. ของศูนย์นั้นเอง เพราะวงของศูนย์ทับกันมาก (462 จาก 488 วง) การจัดอันดับรวมทุกแผนที่จะนับช่องในเมืองซ้ำหลายสิบครั้ง · การเทียบข้ามศูนย์ใช้ตัวเลขและอันดับ · ช่องที่ไม่มีอาคารเป็นพื้นเรียบ
- **ข้อมูล:** `data/residents/` (128 shard, 5.9 MB) สร้างด้วย `scripts/build-residents.py` จากชุดไฟล์ 488 ศูนย์ v1 (SHA256SUMS `1b48a172…6a6d`) ได้ไบต์เดิมทุกครั้ง · โหลดพร้อมข้อมูลรอบศูนย์ โหลดไม่สำเร็จแล้วบอกในส่วนนี้และในแถบข้อมูลไม่ครบ (`PARTIAL['data/residents']`) · วิธี: `DATA_METHOD.md` §17
- **ตรวจ:** `tests/venue-locale.test.js` เพิ่ม 5 ข้อ: หนึ่งระเบียนต่อศูนย์ อันดับคำนวณซ้ำจากตัวเลข ผลรวมของวงและช่องเท่ารัศมี 5 กม. ลำดับของแถว สี LUT ของแผนที่ และคำภาษาอังกฤษ · สคริปต์ตรวจว่าทุกตัวเลขที่หน้าปัดอ่านเท่ากับค่าเต็มของชุดไฟล์

## 0.7.1 - ภาษาอังกฤษนอกแผง: ป้ายบนแผนที่ ชื่อแท็บ เสียงประกาศ และอาคาร (`20261118-r7`)

หลัง 0.7.0 ขึ้น production (18 พ.ย. 2569) ตรวจหน้า `?lang=en` ใน Chrome ของเจ้าของแล้วพบข้อความไทยที่การตรวจในเครื่องไม่เห็น เพราะไม่ได้อยู่ในแผง แต่อยู่บนแผนที่ ในแท็บเบราว์เซอร์ และในเสียงที่โปรแกรมอ่านหน้าจออ่าน

- **ป้ายพื้นที่บนแผนที่:** ชื่อที่โปรแกรมอ่านหน้าจออ่าน “เขตพระนคร: 6 แห่ง กดเพื่อสำรวจ” (หน้าแรกพบ 46 ป้าย) และป้ายจังหวัด → “Phra Nakhon: 6 venues, press to explore” / “…, press to see the province”
- **ชื่อแท็บ:** “ศูนย์การค้า กรุงเทพมหานคร” → “Shopping centers in Bangkok” ครบทุกประเภท ทุกจังหวัด และทุกเขต/อำเภอ 928 แห่ง
- **อาคาร:** “ทั้งโครงการ 38 อาคาร” → “The whole project: 38 buildings” และป้ายความสูงของส่วนอาคารทุกแบบ (“ส่วนอาคาร 0–38 ม. ตาม CityMETER” → “Building part 0–38 m per CityMETER”)
- **เสียงประกาศ:** จำนวนในเขต/อำเภอที่เลือก จำนวนร้านที่แสดงอยู่ และชื่อรายการที่ยังยืนยันไม่ได้
- **รอบศูนย์นี้ระหว่างโหลด:** หัวข้อ “รอบศูนย์นี้” ป้าย “รัศมีเส้นตรง” และข้อความเมื่อโหลดไม่สำเร็จ เป็นอังกฤษตั้งแต่ก่อนข้อมูลของ release มาถึง (เดิมเห็นไทยแวบหนึ่ง)
- **ตรวจ:** `tests/english.test.js` เพิ่ม 3 ข้อ (รวม 12): ป้ายแผนที่ ชื่อแท็บ และเสียงประกาศของทุกจังหวัดและทุกเขต/อำเภอ ป้ายความสูงอาคารทุกแบบ และคำของรอบศูนย์นี้ระหว่างโหลด · ข้อมูลไม่เปลี่ยน

## 0.7.0 - หน้าเว็บอ่านได้ทั้งไทยและอังกฤษ (`20261118-r6`)

ตามคำขอของเจ้าของ 18 พ.ย. 2569 · รุ่นนี้รวม 0.6.0 ที่ยังไม่ขึ้น live ด้วย

- **ภาษา:** หน้าประกาศ `<meta name="citymeter:languages" content="th en">` เปิดภาษาอังกฤษด้วย `?lang=en` (ลิงก์ภาษาที่หัวหน้าและในรายการเดโมแบบเดียวกับเดโมอื่น) · ภาษาไทยยังเป็นต้นฉบับ หน้าภาษาไทยไม่เปลี่ยน
- **คำของหน้า:** `js/lang-en.js` (คำและประโยค 496 รายการ รูปแบบที่มีตัวเลข 169 รูปแบบ และคำตามตำแหน่ง 9 กลุ่ม เช่น “1 venue” ใต้ตัวเลข) ผ่าน citymeter-shell `js/shell/i18n.js` · `js/lang.js` โหลดก่อนทุกโมดูล · ส่วน “รอบศูนย์นี้” ใช้คำของตัวเองใน `js/venue-locale-i18n.js` แต่คำที่หน้ามีอยู่แล้วใช้ของหน้า (ศูนย์การค้า = “Shopping centers” ตามที่เจ้าของตั้ง 25 ต.ค. 2569 และสะกด center ทั้งหน้า)
- **ชื่อ:** ไม่แปลชื่อ — สถานที่อ่านตาม `nameEn` ในทะเบียน (บางแห่งเป็นการถอดเสียงที่เจ้าของอนุญาต) จังหวัดและเขตตามขอบเขต สถานีตาม CityMETER Transit บริษัทที่เขียนชื่อ “บริษัท … จำกัด / … Co., Ltd.” ใช้ชื่ออังกฤษของบริษัท · ชื่อที่ไม่มีภาษาอังกฤษในข้อมูลคงเป็นไทย: ร้าน แบรนด์ ผู้บริหารตามชื่อนิติบุคคล ที่อยู่ เวลาเปิดที่เขียนเป็นข้อความ และรายการที่ยังยืนยันไม่ได้ · คำค้นของผู้ใช้ไม่แปล · หัวข้อสถานที่เป็นชื่ออังกฤษ ใต้หัวข้อเป็นชื่อไทย (`lang="th"`)
- **บนกราฟ:** amCharts วาดลงผืนภาพ หน้าแปลไม่ได้ จึงเขียนชื่อพื้นที่ ผู้บริหาร ประเภท หน่วย และกล่องตัวเลขเป็นภาษาอังกฤษจากโค้ด (`js/charts.js`) · ชื่อสถานีบนแผนที่ใช้ชื่ออังกฤษของ Transit
- **ตรวจ:** `tests/english.test.js` (9) อ่านทุกข้อความไทยของหน้า ผลค้นหา แบรนด์ สถานี รายการรอตรวจ และแผงสถานที่ 19 แห่งพร้อมรายชื่อร้าน · ตรวจนอกชุดทดสอบครบ 6,186 แห่ง (ทุกสถานที่ที่นับได้และทุกสถานที่ที่มีรายชื่อร้าน) ไม่เหลือข้อความไทยที่ไม่มีคำแปล · หน้าจริงใน Chrome (ในเครื่องทดสอบ) 39 มุมมอง ที่ 1440 และ 390 px ไม่เหลือข้อความไทยนอกชื่อที่คงไว้ · `npm test` 312 ผ่าน
- **ร่าง:** ภาษาอังกฤษเป็นร่างแปลจากไทย หน้าวิธีใช้บอกไว้ · product statement และวิธีจัดทำข้อมูลยังเป็นภาษาไทย
- **เมนูชุดข้อมูล:** citymeter-shell 0.6.4 — รายการเดโมทำเครื่องหมายว่า Shopping Center มีภาษาอังกฤษ (`en: true`) จากหน้าภาษาอังกฤษของเดโมใดก็ตาม ลิงก์มาที่นี่จึงพก `lang=en` แทนป้าย “ภาษาไทย” · ไบต์เดียวกันลงทุกเดโมและ hub ในรอบเดียว (citymeter-demo-family-sync)

## 0.6.0 - รอบศูนย์นี้อ่านด้วยภาพก่อน แล้วค่อยคำอธิบาย (`20261118-r5`)

ตามคำขอของเจ้าของ 18 พ.ย. 2569

- **ลำดับ:** ข้อค้นพบ 3 ใบ → กราฟเทียบกับศูนย์อื่นทุกชุดข้อมูล (สองส่วนนี้เปลี่ยนตามรัศมีเดียวกัน จึงอยู่ติดกัน) → สมมติฐาน: ใครน่าจะอยู่รอบศูนย์ · ช่วงไหนน่าจะคึก · ร้านแบบไหนน่าจะเข้ากับคนรอบศูนย์ → พื้นที่ที่ศูนย์ตั้งอยู่ · ข้อมูลรายวัน · ที่มาและวิธี — อ่านค่าที่วัดได้และอันดับก่อนการตีความตามกติกาของ Project
- **ข้อค้นพบ:** สัญลักษณ์ของชุดข้อมูล จำนวน และเส้นอันดับแบบเดียวกับกราฟ (สีตามอันดับจาก LUT `count` 41 ระดับ มีเส้นกึ่งกลาง 50%) แล้วจึงคำอธิบายอันดับ
- **ใครน่าจะอยู่รอบศูนย์:** แสดงทันทีโดยไม่ต้องเปิด เป็น 4 ช่องเรียงตามระดับ แต่ละช่องมีสัญลักษณ์ของกลุ่ม จุด 3 จุดบอกว่าน่าจะมีมาก ปานกลาง หรือน้อย ฿ 3 ตัวบอกกำลังซื้อจากราคา (ยังไม่ประเมินเป็นเส้นโปร่ง) และส่วนผสม · กดช่องเพื่อเปิดการ์ด: ข้อมูลที่เห็นเป็นแถวสัญลักษณ์พร้อมเส้นอันดับ และตัวอย่างสถานที่ย่อหน้าเข้าไปใต้แถวนั้น แล้วจึง “อ่านว่า” (สมมติฐาน) · ระหว่างเปิดการ์ด ช่องเรียงเป็นแถวเดียว ลำดับที่เห็นจึงตรงกับลำดับของคีย์บอร์ด
- **ช่วงไหนน่าจะคึก:** ช่วงที่คึกที่สุดของสัปดาห์หนึ่งบรรทัด แล้วตาราง 7 × 24 และคำอธิบายสัญลักษณ์ · รายวัน เวลาเปิดที่ใช้ กฎ และสิ่งที่ควรตรวจ พับไว้ข้างใต้
- **ร้านแบบไหนน่าจะเข้ากับคนรอบศูนย์:** หมวดที่น่าจะเข้ากับกลุ่มที่น่าจะมีมากหรือปานกลาง (ป้ายเส้นประ ไม่มีตัวเลข) อยู่ใต้หมวดร้านในรายชื่อร้านที่ตรวจแล้วของศูนย์ที่ตรงกัน พร้อมจำนวนของทั้งหมวด (ไม่แยกระดับราคา) · หมวดที่รายชื่อยังไม่เห็นอยู่ในแถว “ยังไม่เห็นในรายชื่อร้านที่ตรวจแล้ว ควรตรวจหน้างาน” ไม่เขียนว่าไม่มี เพราะรายชื่อร้านไม่ใช่การสำรวจครบทุกร้าน · ต่อด้วยศูนย์นี้มีอะไรแล้ว (แบรนด์หรูในศูนย์ หมวดอื่นในรายชื่อ คำอธิบายจากหน้าทางการ วิกิพีเดีย) และบรรทัดข้อมูล
- **โหลด:** สมมติฐานโหลดพร้อมข้อมูลรอบศูนย์ ระหว่างรอมีข้อความกำลังโหลด เมื่อมาถึงเปลี่ยนเฉพาะส่วนนั้น กราฟไม่ต้องวาดใหม่ · โหลดไม่สำเร็จมีปุ่มลองอีกครั้ง
- **อ่านง่ายขึ้น:** ป้ายสมมติฐาน อันดับของพื้นที่ หมายเหตุในตาราง และตัวเลขบนกราฟกับแกนขยายจาก 11 เป็น 12 px · สัญลักษณ์ใหม่ 14 ตัวจาก Material Symbols Rounded ชุดที่ตัดไว้ (`scripts/build-pictogram-font.py`)
- **ข้อมูล:** ไม่เปลี่ยน — release `venue-locale-shopping-20261118-v0.2.0-rc1` เดิม · `assets/manifest.json` สร้างใหม่ (ฟอนต์สัญลักษณ์ และไฟล์ `material-controls-300` สองไฟล์ที่ manifest เดิมยังไม่มี) · ตรวจ: `npm test` 303 ผ่าน

## 0.5.0 - รอบศูนย์นี้ลงลึก: กลุ่มคน กำลังซื้อจากราคา ตัวอย่างสถานที่ และตาราง 7 วัน × 24 ชั่วโมง (`20261118-r4`)

ตามคำขอของเจ้าของ 18 พ.ย. 2569

- **ช่วงไหนน่าจะคึก:** ตาราง 7 วัน × 24 ชั่วโมง ระดับเทียบกับชั่วโมงที่คึกที่สุดของศูนย์นี้เอง (ไม่ใช่จำนวนคน) · ช่วงปิดตามเวลาเปิดที่ศูนย์หรือแหล่งที่ระบุชื่อเผยแพร่ (199 แห่ง) หรือเวลาทั่วไปของประเภท (289 แห่ง ในนี้ 5 แห่งมีแต่เวลาที่ผู้ให้บริการแผนที่รายงาน ซึ่งไม่ใช้) · ช่วงคึกที่สุดของแต่ละวันเป็นข้อความ และกฎที่ทำให้ตารางเป็นแบบนี้
- **ใครน่าจะอยู่รอบศูนย์:** 4 กลุ่ม (ผู้อยู่อาศัย · นักเรียน นักศึกษา และครอบครัว · คนทำงานและผู้เดินทาง · ผู้มาเยือน) แต่ละกลุ่มมีระดับ · **กำลังซื้อจากราคา** จากราคาที่สังเกตได้ (ราคาประเมินที่ดิน ราคาประกาศขายและค่าเช่าที่อยู่อาศัย ค่าเทอมที่โรงเรียนประกาศ ราคาเริ่มต้นที่บันทึกของที่พัก ค่าเช่าสำนักงานที่ประกาศ แบรนด์หรูใกล้ศูนย์ — ไม่ใช่รายได้หรือความเต็มใจจ่ายที่วัดได้) · ข้อมูลที่เห็นพร้อมอันดับ · สมมติฐาน: น่าจะยอมจ่ายเพิ่มให้อะไร มาแบบไหน หมวดที่น่าจะเข้ากัน (เทียบรายชื่อร้านที่ตรวจแล้วของศูนย์) และสิ่งที่ควรไปตรวจ
- **ตัวอย่างสถานที่กดดูได้:** โรงเรียนที่ประกาศค่าเทอมสูงสุด (พร้อมหน้าค่าเทอม) · มหาวิทยาลัย · ที่พักราคาเริ่มต้นสูง · แบรนด์หรู · สำนักงาน (ค่าเช่าที่ประกาศ) · โรงพยาบาลเอกชน · โรงงาน (เฉพาะนิติบุคคล) · สถานีราง · คอนโดราคาประเมินสูงสุดในแขวง/ตำบล — กดชื่อเปิดในเดโม CityMETER ของชุดนั้น (`?e=<kind>:<key>`) · ระยะปัด 100 ม. ไม่มีพิกัดในไฟล์
- **ศูนย์นี้วางตัวอย่างไร:** จุดขายแบรนด์หรูในศูนย์ (37 แห่ง) · ร้านที่ตรวจแล้ว · คำอธิบายจากหน้าทางการ (11 แห่ง) · บทความวิกิพีเดีย (37 แห่ง)
- **กติกา:** คอนโดนับตามแขวง/ตำบลของฐานราคาประเมิน ไม่นับจุดในรัศมี (นโยบายของชุดข้อมูล) · ค่ากลางที่มาจากรายการน้อยกว่า 10 รายการในระดับใดใช้ระดับที่ใหญ่ขึ้น · คนทำงานใช้สองสัญญาณที่สูงที่สุด (สูง ≥ 80 กลาง ≥ 55) และไม่ประเมินกำลังซื้อจากค่าเช่าสำนักงานในย่านโรงงาน · ไม่ใช้ระดับราคาของศูนย์จาก production (ยังไม่ประกาศวิธี และจัดบางศูนย์ผิด) · ไม่ใช้คะแนนรีวิว ราคาอาหาร เวลาเปิดและข้อมูลร้านจากผู้ให้บริการแผนที่
- **ยังไม่มี:** การรับรู้ของตลาดจากอินเทอร์เน็ต — ต้องเก็บเป็นคอลัมน์ในทะเบียนวิจัยพร้อมแหล่งและวันที่ก่อน
- **ข้อมูล:** release `venue-locale-shopping-20261118-v0.2.0-rc1` (แทน v0.1.0-rc1) · ไฟล์ใหม่ `data/locale/signals/NN.json` (โหลดพร้อมส่วนสมมติฐาน) · ตรวจ: `npm test` 302 ผ่าน · ตัวตรวจ release และ serving bundle ผ่าน

## 0.4.0 - รอบศูนย์นี้: Venue Locale Insight ของศูนย์ 499 แห่ง (`20261118-r2`)

- 0.4.1 (`20261118-r3`): มุมว่างบนซ้ายของตารางช่วงเวลาไม่มีกรอบแล้ว (ไม่มีอย่างอื่นเปลี่ยน)

- ข้อมูล: `data/locale/` = serving derivative ของ canonical release `venue-locale-shopping-20261118-v0.1.0-rc1` (release candidate; 499 แห่ง มีพิกัด 488) — `meta.json` · `facts/NN.json` · `priors/NN.json` (64 shard ต่อชุด, FNV-1a เดียวกับ `data/details`) · `serving_bundle_manifest.json` · `checksums.sha256` · `ATTRIBUTION.md` · `serving_exclusions.json` · `serving_profile.json` · `project_manifests.jsonl.gz`
- ทะเบียนวิจัย 24 ชุดนับในรัศมี 1 · 3 · 5 กม. · 4 ชุดยังไม่มีพิกัด (แสดงจำนวนในจังหวัด) · 8 ชุด `catalog_only` ยังนับไม่ได้ · CityMETER production 34 ชุดเป็นค่าของพื้นที่ · 9 ชุดรายวันหรือคาดการณ์เป็นลิงก์
- โค้ด: `js/venue-locale.js` (loader, pure renderers, amCharts dot plot) · `js/venue-locale-i18n.js` (อังกฤษของส่วนนี้) · `js/app.js` (โหลดเมื่อเปิดสถานที่, `PARTIAL` ของ `data/locale`) · `js/panel.js` (`renderVenue({locale})`) · `js/charts.js` (ส่งออก root และ token ของ LDS) · `styles.css` · `tests/venue-locale.test.js`
- ตรวจ: `npm test` 300 ผ่าน 2 ไม่ผ่าน (`named-host gate` และ `host review` ไม่ผ่านตั้งแต่ก่อนรุ่นนี้ บน HEAD เดิมก็ไม่ผ่าน) · `validate_canonical_release.py` และ `validate_serving_bundle.py` ผ่าน · `validate_project_manifest.py` ไม่ผ่านทั้ง 499 ตามคาด (จุดอ้างอิงไม่ใช่ขอบเขตที่ผู้บริหารยืนยัน; ไม่มี Master locale แม่นอกกรุงเทพฯ)

## 0.1.25 - Google AI Mode, Google Maps and Street View facing the building (D37)

At the owner's request of 7 Nov 2026.

- **Venue panel, under the venue's own links:** “ถาม AI Mode” · “เปิด Google Maps” · “ดู Street View” (`js/look-around.js`, `panel.js#lookBar`), icon + verb-led label, 44 px capsules, each opening Google in a new tab. The Google names say where the answers come from, as in CityMETER · Hotel; no caveat line on the panel.
- **AI Mode** asks the next question of the people the product serves (Product Statement §2.1, §3, §12), with the place's identity from the registry — name, type, district, province, operator: who to contact to rent space, the anchor shops, who comes, how to get there and the latest news; a market asks about stalls and opening days, a planned venue about its opening and pre-leasing, a closed one about what the site is now. Google asks “Continue with this search?” once when AI Mode is opened from another site.
- **Street View** stands on the road the building fronts and faces its nearest wall (DATA_METHOD §9.9): roads of the basemap's own z14 tiles (no elevated tollways, bridges, tunnels, ramps, parking aisles), the road point nearest the building's centre, scored by the gap to the wall, the road class, whether another building blocks the sightline and whether a rail viaduct, skywalk or tollway stands overhead. Until the tiles are read, or with no road within 250 m, the link opens the panorama nearest the venue point at Google's own angle.
- **Controls:** the venue's own link chips are 44 px tall too (LDS CTRL-01; they were 36 px). Pictograms `ai`, `maps`, `streetview` added to the subset (44 roles).
- Data unchanged (the 29 sheet points of 7 Nov 20:58 wait for the next export). Cache tag `20261107-r34`.

## 0.1.24 - Exact units and nationwide consumer branch references (20261107-r33)

- Public roster: 7,108 items at 640 hosts from 25 datasets, 968 search/display brand-concept keys; +136 items and 25 additive corroboration groups on existing items. All 6,972 preceding item facts are retained. True Digital Park remains 122 items / 17 datasets.
- Food: 48 prior identity/unit holds resolved against existing canonical branches and authoritative host crosswalks; 47 remain held. LUSH: all 10 Thai consumer locator branches reviewed, nine explicit unit numbers and one floor-only address. Existing outlet IDs, points, operation and counting roles are retained.
- Nationwide Miscellaneous: 91 source-listed Huawei/True/AIS/Telewiz/dtac consumer locations qualify; seven of the 98 host-confirmed references remain outside the public intake, including five unresolved branch-marker disagreements. 425 Degree: 24 source views of 12 canonical branches, nine existing public corroboration targets and three additions. These source counts are not physical-shop or approved-POS totals.
- The public adapter checks retained raw branch markers against the actual host even when the selected shop point is NULL. Live consumer publication bindings are required for publisher CDN/regional endpoints. No nearest-host join, source-period rewrite, legal-operator inference or new selected point.
- Venue core and all 341 protected core/detail/boundary/site/model/station files remain byte-identical to the preceding D35/D36 release. No frontend layout, camera, identity asset or counting-rule change. A paired D35 source-part deduplication fix removes the duplicated main Promenade building while keeping parking E once; geometry inputs and OSM-first choices stay unchanged. See DATA_METHOD §9.8 and §11.7.

## 0.1.23 - Chamchuri Square as a shopping centre, 21 venues placed from buildings OpenStreetMap names (D36, data)

At the owner's request of 7 Nov 2026 (the new export).

- **Why they were missing:** Marché Thonglor and 20 other counted venues had no point; Park Silom, Chamchuri Square and Life Center were typed as retail components, a group the first view (D33) leaves out; Chamchuri's pin stood 6.8 m outside its building.
- **D36 (`scripts/build-data.py#retail_identity`, DATA_METHOD §3.1):** a component-typed row whose parent is not a qualified registry venue reads as the place it is. It stays a component only as a zone: a child role; a hospital, terminal, duty-free or retail-zone type; a name that says hotel, hospital, airport or university; or no name of its own (“พื้นที่ค้าปลีก …”). Otherwise an anchor-store gallery (Lotus's, Big C, Makro, Index Living Mall, Tops, HomePro …) → host-store gallery; a market type → market; office, residential, resort or service podiums and names saying community → community mall; other named centres → shopping centre. The name decides, not the operator (Chulalongkorn's property office runs Chamchuri Square and Siam Scape). 126 rows change group (host-store 69, shopping centre 34, community 20, market 3); under D6, 11 named centres without a qualified parent are now counted (among them Life Center, The Portal, RQ49 Mall, Ekkamai Corner and M Space): countable 6,151 → 6,162. The panel notes the regrouping.
- **Points from buildings OpenStreetMap names for the venue:** 21 counted venues without a point now have one inside the building OSM names for them, or inside a building of the area OSM names for them — Marché Thonglor, UD Town, Porto Chino, River City, Mixt Chatuchak, Blúport, Cloud 11, Singha Complex, Porto Go Bang Pa-In, Wave Place (retail), Index Mall Rama 2, Chic Republic Pattaya and nine HomePro galleries; Chamchuri Square and Park Silom moved into their OSM buildings. Status `osm_named_host_building_point_not_field_verified`, not entrances, old values kept in `review_reason`; 23 rows of `01_VENUES` written and read back. Life Center's point was set by the research team.
- **Numbers (export 7 Nov 2026 19:36):** located 6,084 → 6,113; 39 venues of the supply (open or awaiting status) still have no point, and 2 planned ones have none either; the table on the page lists the rows no district holds. First view: 56 of Bangkok's 232 shopping centres, community malls and outlets (24%) are in Pathum Wan 25, Watthana 20 and Khlong Toei 11; 64% of the 56 lie within 500 m of a rail station against 39% (69 of 176) elsewhere (0.1.22: 46 of 199, 65% against 39%).
- Cache tag `20261107-r32`.

## 0.1.22 - OpenStreetMap first everywhere, CityMETER only where OSM has no building (D35)

At the owner's request of 7 Nov 2026 (DATA_METHOD §11.6).

- **Cause:** the D32 rule let CityMETER Building V4 win over an OpenStreetMap building (two or more CityMETER blocks inside one OSM building, or the same outline without more corners), and site points took the CityMETER building first. At Samyan Mitrtown, which OSM maps as one podium with two towers (building parts), six CityMETER blocks of 15–785 m² and 31–92 m stood 0–17 m from the podium. An OSM outline with its own, lower height (the podium under the towers) was hidden with its parts drawn alone. In the z14 tile of Samyan and CentralWorld, 469 of 597 CityMETER-only buildings lie within 20 m of an OSM building, 262 of them at least 15 m tall on less than 300 m² (shadows, trees, pieces of the same buildings).
- **Rule, for the context buildings, the pin buildings and the site buildings alike:** OSM building parts (LOD2), with the outline as the podium when OSM gives it a real height lower than its tallest part by more than 3 m → an OSM building (LOD1), always; a 5 m default height takes the CityMETER model height of the same building → a CityMETER building only where no OSM building stands for it (interior point either way, or 30% covered); around the venues it is not drawn within 20 m of an OSM building. The building a pin stands in is never dropped; a site point's CityMETER building next to OSM is dropped only as a model artifact (at least 15 m tall on less than 300 m², or next to an OSM building mapped in parts).
- **Measured on the live tiles (venue buildings before → after):** Samyan Mitrtown 10 (6 CityMETER) → 1 (the OSM podium with two towers) · CentralWorld 7 (7 CityMETER) → 6 (all OSM) · Mega Bangna 91 (84) → 64 (40) · Talad Charoen Si, Ubon 131 → 131 (62 CityMETER) · Doi Wao market 107 → 103 · Srinakarin train market 97 → 85 · Kham Thiang 90 → 88 · The Circle Ratchaphruek 80 → 73 · Ubon Square 68 → 65. Focus update in Korat about 215 ms.
- **Panel:** a project's building count follows its site points (one per building), not the number of drawn pieces; the evidence line says OpenStreetMap is shown first and CityMETER only where OSM has no building. The coordinate line names a point taken from a building OpenStreetMap names for the venue.
- Venue data unchanged in this release (export of 7 Nov 2026 used by 0.1.20–0.1.21). D36 (component rows without a qualified parent read as the place they are, e.g. Chamchuri Square as a shopping centre) and 23 new points from buildings OpenStreetMap names for the venue (written to the research sheet and read back) take effect with the next data rebuild.
- Cache tag `20261107-r31`.

## 0.1.21 - exact branch links and directory coverage

- Public roster: 6,972 items at 638 hosts from 25 datasets, 962 brand/concept keys; 271 new items (260 food, 11 Miscellaneous), 71 existing-item corroboration groups, all 6,701 preceding item facts preserved. True Digital Park remains 122 items / 17 datasets.
- CHAGEE is linked separately to Chamchuri Square and Samyan Mitrtown. Samyan's current-open state is the data owner's dated assertion of 7 Nov 2026, separate from its named Google marker; no official branch UUID, floor or unit is invented.
- Native research now retains 26,903 publisher observations at 67 canonical host IDs, including 3,686 observations from 12 newly collected venue directories. The earlier 55 host IDs represent 53 rolled-up complexes when One Bangkok's three parts are combined; approximate consumer-directory entry groups are not a tenant census.
- Source discovery has a row for all 11,139 registry records; 594 URL preflights are availability/link checks, not completed tenant reconciliation. National locators and company/portfolio/peer roles remain research evidence until exact branch, format and host gates pass. Event spaces, amenities, shared formats, planned shops and unresolved scope/unit cases stay held.
- Cache tag `20261107-r30`. Core venue counts, all approved boundaries, 392 sites / 5,743 building reference points, D33 first view and D34 map credit stay unchanged. Method: `DATA_METHOD.md` §9.7; release checks: `handoff/VERIFICATION.md`.

## 0.1.20 - official-directory network and retail reference points

- Official-directory research: 23,217 source observations / 55 canonical hosts / 7 publisher collections. Existing source identities reused; Miscellaneous receives unmatched categories using the Luxury template, with provisional names and migration crosswalks kept separate.
- Public roster: 6,701 items at 638 hosts from 25 datasets; 1,208 new, all 5,493 original facts preserved; True Digital Park 122 items / 17 datasets. Source-card/unit identity checks and point/operation/scope holds prevent research intake from becoming extra branches automatically.
- Original 31 venues: 23 source-qualified reference points selected, 8 NULL holds; all 31 linked to source-branch evidence. Existing count roles, qualification and primary graph preserved. Located supply 6,084; current 392 sites / 5,743 building points and D33/D34 unchanged.
- Validation: 208/208 tests, independent projection reproduction and 34-file idempotence; desktop/390 px Chrome rendered checks. See `DATA_METHOD.md` §9.6 and `handoff/VERIFICATION.md`. Cache tag `20261107-r29`.

## 0.1.19 r28 - nothing over the map but the map: the credit beside it

At the owner's request of 7 Nov 2026, with a phone screenshot of the open credit box: the credit leaves the map, and the map stays large.

- **No credit box and no (i) on the map.** The credit is one quiet line at the foot of the bottom bar, under the map: “© OpenStreetMap · © OpenMapTiles · OpenFreeMap · ที่มา” (OpenStreetMap links to its copyright page, OpenMapTiles to openmaptiles.org). “ที่มา” opens วิธีใช้ at “ที่มาของแผนที่”, which lists what the map uses at the moment (OpenFreeMap, OpenMapTiles and OpenStreetMap; the RTSD boundaries; CityMETER Building V4 while it is drawn; the terrain while it is shown) and the ODbL 1.0 licence of OpenStreetMap data.
- **The diagnostic counter (“… หมุด · โลโก้ …/250”) left the map**; the desktop legend sits lower.
- **Wider screens frame the first view clear of the legend**: on a 1280 × 680 laptop the legend covered part of Pathum Wan; the camera now zooms out only as far as needed (12.17 → 11.97).
- On a 393 × 659 phone the three districts are framed as before (zoom 11.18), the dock spans the full width, and the bottom bar is 16 px taller to carry the credit line.
- Cache tag `20261107-r28`.

## 0.1.19 - first view on shopping centres, rail stations, one phone dock, a quiet map credit

Owner 7 Nov 2026 11:15 and 11:56 (D33; PRODUCT_STATEMENT §8 and §10 red team; DATA_METHOD §6, §6.1, §11.5).

- **First finding (D33):** the filter “ประเภท” starts on shopping centres, community malls and outlets (`?group=all` for every type; the chip clears it), districts are ranked by count, and a rail line adds the share within 500 m of an operating station against the rest of the province: 46 of Bangkok's 199 (23%) in Pathum Wan, Watthana and Khlong Toei; 30 of the 46 (65%) near a station against 60 of 153 (39%) elsewhere. Independently checked in the pipeline (`meta.checks.firstView`).
- **Rail stations (CityMETER · Transit, as CityMETER · Hotel):** 195 operating stations (`data/stations.json`, pinned commit and file SHA-256) drawn as quiet rings; a station opens the venues of the filters within 500 m, nearest first, with the radius on the map; the venue panel and the table name the nearest station and its straight-line distance.
- **Phone:** the card and the area legend are one dock; the card keeps the finding in two lines and one line under it; the zoom buttons step aside on touch phones; the map credit folds to its (i) after five seconds or the first touch (`js/map-credits.js`, OSMF guidelines); the first view frames the three districts in the free map box (`fitPitched` zoomed round the canvas centre and stepped out to the country on a 393 × 659 phone).
- **Sites, third round (D31):** 93 more sites, 1,137 buildings (91 markets) from 67 one-degree OpenStreetMap boxes covering the last 1,992 venues without a site; the published sites are now 392 with 5,743 buildings. LIVE Ramintra drops two more small design parts outside its site.
- **Esplanade Ngamwongwan-Khae Rai** (at the owner's request: a point like Esplanade Ratchada): the registry row `VN-580b36c73e6e3c` had its cinema source point held and no selected point; it now holds the centre of the building OpenStreetMap names “เอสพลานาด ซีนีเพล็กซ์ งามวงศ์วาน-แคราย” (way 260721380, `amenity=cinema`; the same outline in CityMETER Building V4, 7,807 m², 23 m), status `osm_named_host_building_point_not_field_verified`, not an entrance; the old status, role and source link are kept in `review_reason` (`01_VENUES` row 10905, 9 cells read back). Export 7 Nov 2026 13:57 (only this row changed since 09:16): located 6,081 → 6,082 (Mueang Nonthaburi); the first finding (Bangkok) is unchanged.
- **`llms.txt`** (as the sibling demos): what each figure means, the snapshot, deep links and what not to claim, for agents and analysts.
- Cache tag `20261107-r27`.

## 0.1.18 - one rounded style for every venue building, OpenStreetMap first, Esplanade Ratchada

At the owner's request of 7 Nov 2026 (D32; DATA_METHOD §11.4).

- **Rounded corners for every venue building**: the blue venue buildings — checked footprints, pin buildings and site buildings, from OpenStreetMap or CityMETER — are drawn in the focus tier's rounded model: the same corner radius (about 4 px, 3–12 m by zoom) and the same outward offset (at least 0.8 m), so a rounded corner still encloses the original. Masses from a design file are rounded without enlarging (their smallest part is about 12 m²). The x-ray solid of the open venue follows. Display only (`js/buildings.js#shapeVenueGeometry`); matching and the massing tiers keep the exact rings.
- **OpenStreetMap first, CityMETER Building V4 as the fallback**: inside a CityMETER unit the source is now chosen per building (`js/building-choice.js`), for the context buildings and the pin buildings alike. A probe of 8 z14 tiles (PARC Bangna, Esplanade, LIVE, Ubon, Khon Kaen, Phuket, Hat Yai, Korat; 9,302 OSM buildings of 12 m² or more, 7 Nov 2026) found that CityMETER Building V4 carries the same outline as OpenStreetMap for 9,055 of them (97%), while 129 (1.4%) that CityMETER does not hold were not drawn at all, because a CityMETER unit replaced every OSM building. Rules: one source maps as one building what the other maps as two or more (together at least half of it) → the source with more buildings; the same building in both → OpenStreetMap when its outline has more corners (turns over 10°, not under half of CityMETER's footprint) or covers more than twice CityMETER's footprint, else CityMETER; only one source → that one. Buildings mapped in parts (LOD2) stay OpenStreetMap. An OSM building drawn in place of a CityMETER one whose OpenMapTiles height is the default (5 m) keeps the CityMETER model height and credits CityMETER; the panel says so. The boxy buildings at PARC Bangna are CityMETER buildings with no OSM building there: they stay CityMETER, now rounded.
- **LIVE Ramintra**: the 8,465 m² slab about 270 m north and the curved pieces about 200 m west of the design file are left out (`drop_parts` in `scripts/venue-model-placements.json`): 10 parts, 6.6 KB, farthest vertex 145 m from the point.
- **Esplanade Ratchada and Tops Esplanade** (the owner found the centre missing and the Tops pin beside its building): the registry row `VN-7e2155ac67fe96` existed but had no point; it now holds the centre of its building (OpenStreetMap way 160080887 “Esplanade Ratchadapisek”, the same outline in CityMETER Building V4, 11,638 m²), and the Tops pin, 19 m outside the building's edge (production “no building at the point”), moved to an interior point of the same building. Both are owner-identified, not entrances, not field-verified; the sheet holds the old pin and the reason (`01_VENUES` rows 4 and 2848, 18 cells read back). Venue data from the 7 Nov 2026 export (09:16): located 6,080 → 6,081; shopping centres on the map 243 → 244; Bangkok 889 → 890 in the first finding. The two venues are not linked as parent and component (left as the registry has them).
- Cache tag `20261107-r25`.

## 0.1.17 - multi-building sites for 171 markets and 6 more venues, nationwide (data only)

At the owner's request of 6 and 7 Nov 2026 (rows may be added at the end of the site tab, D31).

- **Order:** 4,475 venues with a point had no site. OpenStreetMap areas were read in the 29 densest half-degree boxes first (Bangkok in four quarter-degree boxes; centres weigh more than markets): 2,483 venues (55%) in 41 provinces. The sparse rest costs many queries for few sites and was left. `campus-site-join` (layouts and land parcels one venue at a time, 20 LandsMaps searches a day) was not run: hard for its yield.
- **Rules (D28, DATA_METHOD §11.3):** the smallest `landuse=retail`, non-building `shop=mall` or `amenity=marketplace` area that holds the pin (or `landuse=commercial` named for the venue) and no other pin; every CityMETER Building V4 building whose interior point stands in it; the main building is never dropped. With Overpass back, building-use tags were read as well: 90 buildings dropped in 18 sites (row houses tagged `terrace` 52, houses 25, hotel points 5, places of worship 3, apartments 3, hostels 2), 6 mostly outside dropped, 11 mostly inside added, 1 edge-point building dropped. 177 sites (171 markets, 3 community malls, 2 shopping centres, 1 hypermarket) with 2,911 buildings; 92 venues skipped (one building left 41, no CityMETER building 34, no draft 16, another counted pin inside 1).
- **Sheet:** 173 rows appended to the research site tab (rows 383–555) and C–L of 4 `todo` rows written; no team row touched (True Digital Park keeps the team's layout row). Read-back 4,538 cells, 0 mismatches; `check` passes for all 299 checked rows.
- **Page:** `data/venue-sites.json` from the tab's read-back: 299 sites, 4,606 buildings in 38 provinces (was 119 / 1,685), including 3 rows the research team checked from operator layouts on 7 Nov (Fashion Island, The Promenade, True Digital Park). No code change; cache tag stays `20261107-r24`.

## 0.1.16 - 37 hypermarkets and wholesale stores with a second business, and the 7 Nov export

At the owner's request of 6 Nov 2026.

- **Rule (the owner's accepted `anchor_second_business`, 23 Oct 2026):** a Big C, Lotus's or Makro store of the Grocery dataset with a point counts as a venue when another consumer business lists this store as its location (its own branch page, or a CityMETER production point named after the store) within 300 m, no registry row of the same name or chain lies within 1.5 km, and nothing says it closed. Hotels, hospitals, offices, condominiums, government buildings, transport hubs and fuel stations were left out as hosts. 37 stores passed (Big C 28 · Lotus's 3 · Makro 6); for 23 the second business is a brand's own branch page, for 14 only a CityMETER production point name. 7 more were held: already in the registry 1.2 km away (1), inside a counted centre (1), the listing names a different store (2), one listing that fits two Big C in Hat Yai (2), only the operator's own food court (1). The rows are 11104–11140 of `01_VENUES`, read back cell by cell (3,441 of 3,441).
- **The page:** venue data from the 7 Nov 2026 export (00:26, then 01:07 with the corrected status links; 11,139 rows): qualified 6,265 (+127) · countable 6,151 (+64) · located 6,080 (+58). Of the 127 new rows, the 37 above are counted (group “ไฮเปอร์/ซูเปอร์มาร์เก็ตที่มีร้านเช่า”, 173 → 210); the other 90 came from the research team on 6–7 Nov — 27 counted (shopping centres 7, community malls 19, one rest stop) and 63 retail areas in offices, hospitals, hotels and stations, which are qualified components shown but not counted (D6). No row left the set.
- **Shop lists:** the list (`data/tenants/`) is unchanged; `scripts/refresh-tenant-receipt.py` names the new venue core in its receipt after checking that every listed venue is still there and kept its count. 43 new venues carry 74 primary observations in the registry that the list does not hold yet, recorded in `build-report.json#venueCoreRefresh.awaitingRoster`; their shop figure reads “—”, not 0.
- After this export the 37 rows' status link (`operation_source_url`, BE11104–BE11140) was corrected in the sheet to the anchor's own store-locator page, as the sheet's other rows with `current_first_party_locator_listing_not_field_verified` have it (read back 37 of 37). The page data was rebuilt from a second export (7 Nov 01:07) that differs from the first only in these 37 cells.
- `office_retail_component` reads as a component (`TYPE_GROUP_ADDED_2026_11_07`). Cache tag `20261107-r24`.

## 0.1.15 - LIVE Ramintra drawn from its own design file

Owner 6 Nov 2026 09:19–09:23: the SketchUp files of PARC Bangna and LIVE Ramintra into the page as light 3D building masses that work with the other buildings. LIVE Ramintra (`VN-af6f8f302b8c83`) is drawn as 15 LOD1 masses from its design file of 27 Oct 2026 (one 9.5 KB file in `data/venue-models/`, fetched only when the venue is opened or in view from zoom 14), placed where the owner chose from the review pictures: north up, the curved building on the frame under construction. They replace the venue's pin and site buildings in the host blue; the panel reads “มวลอาคารตามแบบของโครงการ”, with the file date, the placement and “not a survey” in “หลักฐานรายช่อง”. PARC Bangna is held (`"publish": false` in `scripts/venue-model-placements.json`): no single rotation and shift puts both halves of its file on the buildings standing today, and the owner chose to wait for an as-built file, so it keeps its 14 site buildings. The design files stay outside the repository. Method: `DATA_METHOD.md` §11.2; tests `venue-models`. Cache tag `20261106-r23`.

## 0.1.14 - a site is drawn whole while one of its points still waits

The live check of 0.1.13 found Mega Bangna drawn with 25–69 of its buildings, depending on the view: a site that still waited for one point (here Topgolf's roof, an OpenStreetMap building, in a tile not yet read) was drawn as its first snapshot and never grew (`js/pin-buildings.js` counted only final results in the change signature). Partial sites now count their parts too and grow as their tiles arrive (test `pin-buildings`: “a site that is still waiting for one point …”). Cache tag `20261106-r22`.

## 0.1.13 - sites drawn for 119 shopping centres

At the owner's request of 5 November 2026 — Claude finished the review of the 118 ready drafts in place of the research team. Each draft (the OpenStreetMap area that holds the pin and every CityMETER building whose interior point stands in it) went through fixed rules: the main building is always kept; buildings OpenStreetMap marks as a hotel, fuel station, place of worship or public office, and residential, school or hospital land inside the site, are dropped (4 hotel towers in the end); tutoring schools and clinics inside a centre count as tenants; buildings the outline cuts follow the side that holds most of their area. Building-use tags (condominium, office, house) could not be read: Overpass was down and the map's vector tiles do not carry them. 119 sites (1,685 buildings, Mega Bangna's 89 among them) now draw every building of the project in blue and read “ทั้งโครงการ N อาคาร”; the source line reads “ขอบเขตพื้นที่จาก OpenStreetMap · ตรวจด้วยกฎอัตโนมัติ” with a link to the outline. Venues with a checked footprint keep it and gain the site's other buildings. The owner then approved writing the rows into the research site tab: Claude wrote them on 6 November (read back cell by cell, no mismatch), and the site file is now built from the tab. Cache tag `20261106-r21`.

## Multi-building sites in research — 5 November 2026 (no page change)

At the owner's request of 5 November 2026 — the research team does it. Today the map highlights one building per venue, the registry's checked outline or the building its pin stands in (for Mega Bangna one OpenStreetMap outline), while 48 CityMETER Building V4 buildings stand within 300 m of its pin. The team works from an internal brief and site tab (381 malls, community malls and outlets, Mega Bangna first) with `scripts/site-candidates.mjs`, which reads the buildings with the map's own code (`candidates`, `row`, `check`, `rank`) and draws each picture as PNG for any image viewer (`scripts/site-picture.mjs`, no packages) and as SVG. At the owner's request. Topgolf Megacity's roof is not in CityMETER Building V4, so `row --osm-point` adds a building CityMETER does not have, where the page draws the OpenStreetMap outline, after reading the map's own OpenFreeMap tiles (`scripts/site-osm.mjs`). At the owner's request — `draft` drafts a site from the OpenStreetMap area that holds the pin (landuse=retail, a shop=mall area or amenity=marketplace) and every CityMETER building whose interior point stands in it (`scripts/site-draft.mjs`); the team reviews each draft and accepts it with `row --source osm_outline`. On 5 พ.ย. 2569 (OpenStreetMap read for all 381 centres) the internal tab SITE_DRAFTS lists 118 drafts ready for review (1,603 buildings), 9 outlines that hold one building and 242 centres without a clean outline (another venue's pin inside, larger than 600 m, a commercial area or a mall building only, or no outline). Nothing changes on the page until checked rows are rebuilt with `scripts/build-venue-sites.py --sites` and released.


## 0.1.26 — Existing branch recovery and national coverage accounting (20261107-r35)

Park Silom has 23 published listings (previously 2), Central Park Bangkok 64 (30), and One Bangkok Retail 97 (36 direct plus 6 under Parade). The 126 reviewed source memberships yield 110 new listings and 16 exact-ID corroborations. Existing 7,108 item identities/facts are retained; six source-qualified component items move their presentation to the registered One Bangkok retail parent, retaining child IDs and floor/unit evidence. The venue, building, site, station and map-view counts remain unchanged. Karun Park Silom is one newly source-listed canonical research branch; Kaia and sara sara remain industry-scope review candidates.

The coverage audit reads every current registry inventory row (11,139), official directory observation (26,955) and native source-link row (211,203). It distinguishes source discovery, directory reconciliation, candidate host identity, native accepted host links, publication eligibility and exact public evidence. There are 1,129 accepted source links awaiting publication-gate review and 6,468 candidate-only host references; neither is automatically a publishable shop. Parsed host references have zero unknown venue IDs. The 68 observed directory host IDs form 66 publication groups. The dated audit is a coverage inventory, not a national tenant census.

`scripts/audit-tenant-coverage.py` writes private per-venue queues and a public aggregate `data/tenant-coverage-audit.json`. Release tests bind the exact 32 roster shards, venue core and reviewed membership manifest. Every new admitted source must appear once in public evidence or have an actual explicit hold; a visible old canonical branch alone does not account for new evidence. New Round4 records never merge by brand/floor alone. See DATA_METHOD §9.10 and `scripts/tenant-coverage-audit-contract.md`.

## 0.1.27 — Shops as each centre's own directory lists them, and 29 owner-identified points (20261108-r36)

At the owner's request of 7 Nov 2026 (D38): a shop the centre's official directory lists is shown at once, under the name the centre gives it, with floor, unit, category, check date and source link, without waiting for a brand match. Department-store brand counters, centre facilities, events, public spaces, coming-soon rows and repeats of the same name, floor and unit are left out; an entry the brand roster already shows at the venue is not shown twice.

- **Directory layer:** `scripts/build-directory-listings.py` reads the Research Master tab `18_OFFICIAL_TENANTS` (export 7 Nov 2026, 26,955 rows at 68 host ids; kept outside the repository, only its SHA-256, size, row count and date are published) and writes `data/directory/` beside the roster: 32 shards by the roster's own shard function, `counts.json` and `build-report.json`. The roster shards and the coverage audit stay byte-identical. 15,137 rows become 14,941 entries at 65 centres; 3,161 rows are already shown by the brand roster (by the observation or outlet id 1,835, by the same name on the same floor 1,326); 8,657 stay held (department-store counters 7,749 · Emporium's 456 entries whose counter or store format the sheet has not decided · EmQuartier's 218 repeated source views · the sheet's other holds 194 · facilities 40). Central Phuket's 383 rows, held only until the sheet separates Festival from Floresta, show at Central Phuket, which the registry counts as one venue.
- **The page:** every “ร้านข้างใน” figure (map, table, areas, card, panel, “ข้างในมี”, nearby centres) reads the same list: 22,159 entries at 639 venues (brand roster 7,218 + directory 14,941). The 53 venues of the owner's 55-row table go from 3,908 listed shops (0.1.25) to 16,391; the owner's table counts 15,358 directory groups there. Directory entries carry the role the build reads from the centre's category, rank after brand-linked shops of the same role, and are not in brand search, brand views or the brand comparison until the sheet links their brands (`js/tenants.js#mergeDirectoryCounts` adds counts and roles only). The data line reads “ร้านข้างในจากรายชื่อร้าน 25 ชุดข้อมูล และไดเรกทอรีของศูนย์ 65 แห่ง”; the rule and its limits are in “หลักฐานรายช่อง”.
- **Points:** the 7 Nov 23:55 export of `01_VENUES` places 29 counted venues the owner identified (28 at the building, Siam Square at the area; none field-verified): located 6,113 → 6,140, 12 still without a point. First view: 59 of 240 Bangkok shopping centres, community malls and outlets (25%) in Pathum Wan 26 · Watthana 21 · Khlong Toei 12; 39 of the 59 (66%) within 500 m of an operating station, against 69 of 181 (38%) elsewhere. `scripts/refresh-tenant-receipt.py` and the new `scripts/refresh-coverage-receipt.py` name the new venue core after checking that only point fields changed.
- **Not proven:** a directory entry is what the centre listed on the check date — not a field-verified open shop, a legal tenant or a sales figure; a name the centre writes in another language than a brand dataset may appear twice until linked. Method: DATA_METHOD §9.11; decision: PRODUCT_STATEMENT D38 and §13.

## 0.1.28 — The other types on the first view, department-store brands, and Siam Square as one place (20261108-r37, r38)

After the owner's answers of 8 Nov 2026 to five questions, the rest left to Claude with the reason stated:

- **D39, first view:** the type set stays shopping centres, community malls and outlets; one line under the figures says how many places of the other types the area holds, with its three largest groups and a “ดูทุกประเภท” button (Bangkok: 678 more, such as markets, fuel stations and hyper/supermarkets). The button keeps the province the line names (r38; in r37 it cleared the type only, and the first finding of every type moved the view to Chiang Mai).
- **D40, department-store brands:** the 7,749 directory rows D38 held as department-store counters: 7,735 rows → 7,268 brands at 18 Central centres (Central Phuket 933, Central Rama 9 841, CentralWorld 801), a folded section of the venue panel by store and floor with its source link and check date; never shops, never in the shop counts or brand search. 14 rows that are the store's own name are left out; Emporium's 456 undecided rows and EmQuartier's 218 repeated views stay held. The facility rule no longer reads 17 brand names as centre facilities (BABY LOVETT, Baby Basket, Huawei Customer Service Center …): directory entries 14,941 → 14,958, all published entries 22,176 at 639 venues.
- **D41, Siam Square:** Claude wrote 12 cells in 4 rows of `01_VENUES` (Siam Square One, SIAMSCAPE and Centerpoint: `parent_venue_id` = Siam Square, `count_role` = `child_zone`, `hierarchy_role` = `retail_component`; a note in `review_reason` of all four) and read every cell back. The block counts once: countable 6,162 → 6,159, open or awaiting 6,156 → 6,153, located 6,140 → 6,137, Bangkok 919 → 916. Siam Square, a retail precinct in the registry, shows with the shopping centres that are its sub-areas (`scripts/build-data.py#groups_from_subareas`, basis `sub-areas`). A counted place's shop list also holds its sub-areas' shops, each naming the sub-area (`js/tenants.js#createTenantLoader` `parts`, `#rollUpSubAreas`): Siam Square 13 → 42; the same rule shows Gaysorn Amarin's 8 shops at Gaysorn Village (14 → 22). A sub-area's name finds the place on the map. First view: 57 of 238 Bangkok centres (24%) in Pathum Wan 24 · Watthana 21 · Khlong Toei 12; 37 of the 57 (65%) within 500 m of a station, against 69 of 181 (38%) elsewhere.
- **Kept:** Central Phuket's 404 listings at the one registered venue (question 3, Claude's choice: the registry counts one venue and the 383 held rows carry CPN's name, floor, unit and link); Google AI Mode (question 5).
- **Data and receipts:** the 7 Nov 23:55 export plus the 12 written cells (no new download). The roster shards and directory shards are byte-identical; `scripts/refresh-tenant-receipt.py` and `scripts/refresh-coverage-receipt.py --hierarchy … --decision …` name the new core (the new mode allows, for the named venues only, the parent, children, count and group fields of an owner decision).
- **Not proven:** the block boundary is the owner's definition, not a traced parcel; the research note that Siam Square One is a separate PMCU business unit still holds for management. Method: DATA_METHOD §3.2, §9.12, §9.13; decisions: PRODUCT_STATEMENT D39–D41, §14.

## 0.1.29 — Separate venues: a site never holds another venue's building (20261108-r39, D42)

At the owner's request of 8 Nov 2026, with a phone screenshot of Emporium: choosing Emporium showed two buildings, EmQuartier's among them; the two must stay apart, the cause is found, and the same case is fixed at every venue in the country.

- **Cause:** Emporium's site came from the OpenStreetMap outline of The Em District (`way/836148999`), which crosses Sukhumvit Road to EmQuartier. The D28 draft check read only other venues' pins inside the outline; EmQuartier's pin stands 19 m outside its own building and outside the outline, so the draft passed as clean and the site took EmQuartier's building.
- **Nationwide check (all 392 sites, 5,743 buildings):** three sites held another venue's building — Emporium (EmQuartier's validated footprint), Central Eastville (the building Lotus's Ramintra's pin stands in) and Malin Plaza, Chiang Mai (the building of ตลาดเชียงใหม่คอมเพล็กซ์). Rule and figures: `DATA_METHOD.md` §11.8; tool `scripts/separate-sites.py`.
- **Fixed in the site tab (Claude's own rows, re-read first, read back after):** Emporium 4 → one building (`single_building`), Central Eastville 58 → 28, Malin Plaza 19 → 8. `data/venue-sites.json`: 391 sites, 5,698 buildings, from the 8 Nov read-back of the whole tab.
- **Guards:** the build stops on a site point inside another venue's validated footprint or a building in two families' sites; the page never draws a site building that holds another venue's point or covers its validated footprint (`js/site-guard.js`); a new draft is `shared` when another venue's pin is in the outline or within 30 m of it, or its validated footprint is in it.
- **For the research team:** 11 market pairs where another market's pin stands 11–23 m from a site building (no evidence whose building it is), some of them possibly one market listed twice (ตลาดต้นลำไย / ตลาดต้นลำใย).

## 0.1.30 — One Bangkok as one place, and venue points inside their buildings (20261108-r40, D43)

At the owner's request of 8 Nov 2026.

- **One Bangkok:** one point and one name. The registry point moves 175 m from the central lawn into Parade, the building OpenStreetMap names Parade (`osm_named_host_building_point_not_field_verified`); its site is the three retail buildings that hold OpenStreetMap's `shop=mall` points Parade, Post 1928 and The Storeys (site tab row 17, `osm_outline`, evidence `way/608350816`); offices, hotels, residences and the other buildings of the project stay background buildings. The 195 directory rows of Parade (138) and The Storeys (57) show as One Bangkok's shops without the zone name (`build-directory-listings.py`: a zone is named on a row only when it has a point of its own — only One Bangkok had zone names).
- **Cause, nationwide:** 138 counted venues (markets and fuel stations aside) had a point that stands in no building the page draws, so the page showed no building. 110 of the 138 are CityMETER registry reference points and 12 official branch-locator points — reference points, not points inside a building; the page draws only the building a point stands in (or within 3 m), never the nearest one.
- **Fixed:** 26 points moved into the building where OpenStreetMap places a point with the venue's name or brand (8–175 m, median 68 m; 18 host stores, 5 shopping centres, 3 community malls), written in `01_VENUES` (M–P, the old values appended to `review_reason`) and read back cell by cell. The other 112 have no such name near them, or only one too far away (146–229 m) or not on a building (Siam Square): they stay as they are for the research team (nearest building ≤ 10 m: 37 · 10–50 m: 46 · 50–200 m: 27 · farther: 2).
- **Towers over podiums:** a building's piece in a neighbouring map tile is its continuation only with the same height and base, lying inside it across the strip the two tiles share, and not overlapping a piece already taken in that tile (`js/pin-buildings.js#continuations`). Before, a tower OpenStreetMap draws over a podium was taken as the podium's continuation whenever the podium crossed a tile edge. Checked on 268 points near tile edges in the live tiles: 8 changed — One Bangkok (towers out), The Shoppes at Belle Grand Rama 9 (four residential towers out), Central Embassy (the hotel tower; its validated footprint is what the page draws), Central Village (nine small buildings near the tile edge that overlap the outlet's own large outline; they were drawn only because they lay near the edge) and a 13 m² sliver at Donki Mall Thonglor that the building's own piece already covers.
- **Data and receipts:** the 7 Nov 23:55 export plus the 12 cells of D41 and the 130 cells of D43 (no new download); only `lat`/`lon` of the 26 venues change in the core; roster and directory shards byte-identical except One Bangkok's 195 zone names; `refresh-tenant-receipt.py` and `refresh-coverage-receipt.py` (points only) name the new core. Sites: 392, 5,701 buildings (`separate-sites.py`: no site holds another venue's building).
- **Not changed:** the brand roster's items at One Bangkok keep the source's literal unit text, which can name Parade or The Storeys (the coverage audit binds those bytes). Method: `DATA_METHOD.md` §11.9; decision: `PRODUCT_STATEMENT.md` D43, §16.

## 0.1.31 — Siam Square: every building of the owner's block (20261108-r41, D44)

At the owner's request of 8 Nov 2026, with a phone screenshot of Siam Square without blue buildings: every building inside the frame is highlighted. The frame is the block the owner gave on 7 Nov 2026: from Rama I Road to Soi Chula 64, and from Phaya Thai Road to Henri Dunant Road, with Siam Square One, Siam Scape and the hotel in it.

- **Cause:** Siam Square had no site, and its point is a reference point on a walkway in the middle of the block (7 Nov), so the page drew no building for it (one of D43's 112 points outside every drawn building).
- **Site (site tab row 649, appended under D31 and read back, 26 cells, 0 mismatches):** the block's four corners are road-centreline crossings in the map's own OpenFreeMap tiles (113,365 m²). 45 site points: every CityMETER Building V4 building whose interior point stands in the block (43) and the two OpenStreetMap buildings CityMETER does not have (checked with the map's reader in the browser); each of the 37 OpenStreetMap building pieces of the block in the map's tiles holds a site point. The page draws OpenStreetMap first (D35): all 37 pieces and the 5 CityMETER buildings OpenStreetMap does not have; the panel reads “ทั้งโครงการ 38 อาคาร” (one per site point that found a building of its own — where OpenStreetMap maps several CityMETER buildings as one, the page draws one). Nothing is trimmed by the D28 rules: the owner asked for every building and named the Novotel in the block, so the hotel, the police unit, the college, the music school and the parking buildings stay. Left out: a 1,304 m² building at the Rama I × Phaya Thai corner that lies 62% outside the block.
- **New source `owner_block`** (“บล็อกตามที่เจ้าของข้อมูลกำหนด” in the evidence list; no evidence link — the owner's definition and the dates are in the row's notes): `scripts/build-venue-sites.py#SITE_SOURCES`, `scripts/site-candidates.mjs` (`row --source owner_block --site <block>`, evidence optional).
- **Helper fix (`scripts/site-draft.mjs#sitePoint`):** the point a row stores for a building stays at least 0.5 m inside its walls; when the map's interior point does not, the helper takes the grid point farthest from the walls. A building round a courtyard had its interior point 2 cm from the courtyard's edge and the rounded point in the courtyard, so `check` failed — the D28 review dropped such buildings as edge points. 2 of the 157 buildings near Siam Square needed it. Test `site-draft` (courtyard case).
- **Data:** `data/venue-sites.json` 393 sites, 5,746 buildings, from the read-back of the whole tab (the build columns of the other 647 rows equal the 8 Nov read-back); `separate-sites.py`: no site holds another venue's building. Counts, points, shop lists and the first finding do not change. Method: `DATA_METHOD.md` §11.10; decision: `PRODUCT_STATEMENT.md` D44, §17.
