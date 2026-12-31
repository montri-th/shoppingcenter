#!/usr/bin/env python3
"""Place histories added up by neighbourhood or by a centre's ring (time-series plan TS-101, at the owner's request).

The same bytes in Commercial District and Shopping Center. It reads place-level rows first put in the research sheets
(one row per place, or per place and year), places each one with the coordinates the demos carry, and adds them up:

  Commercial District   points inside each outline of data/boundaries.geojson (a point on the line counts)
                        -> data/places/<id>.json, folded into data/hood/<id>.json by scripts/pack-hoods.py
  Shopping Center       points within 1, 3 and 5 km of each centre's point, straight-line distance, not by road;
                        the centre itself is not counted among the centres around it
                        -> data/place-history/NN.json, NN = FNV-1a of the venue id modulo 16 (js/details.js shardOf)

Each writes meta.json beside the data. A value says how many places it adds up (n of the places in the scope); a place
without a figure is left out of that value and never read as 0; nothing is summed across outlines or rings; places are
matched by id, never by name. The school source has no school in Bangkok, so a scope that reaches into Bangkok says so.

  python3 -I scripts/build-place-history.py --snapshot key=path ...  copy inputs (gzip) into .cache/place-history
  python3 -I scripts/build-place-history.py                           build from the cache
  python3 -I scripts/build-place-history.py --check                   rebuild in memory; must match the files byte for byte

Keys: students (students per school and year, CSV) · schools (School data/schools.json) · staff (staff per health
facility, latest round, CSV) · hospitals (Hospital data/hospitals.json) · venues (Shopping Center data/venues.json) ·
ridership (entries and exits per Airport Rail Link station and month, CSV of the research tab's copy) · stations
(Transit data/transit.json, matched by canonicalStopId) · opd, ipd (Hospital data/trend/opd-visits-facilities.json and
ipd-cases-facilities.json, matched by the facility's main code) · permits (land allocation permits per DOL record, CSV
of the research tab's copy) · estate-records, estate-points (Housing Estate data/records.json and
data/record-points.json, matched by the record id) · uni-students, uni-match, universities (first-semester students per
reporting unit, the extract sheet's matching table, University data/universities.json: a unit counts at its campus
point when it has exactly one) · hotel-rooms, hotel-match, hotels (Uthai Thani's hotel register, the matching table,
Hotel data/hotels.json). The two matching tables were made name by name with evidence on every row, at the owner's
request; every other input is matched by id.
A facility's patients count only when it has a figure in every fiscal year (as the Hospital demo adds up an area). A
permit counts at the point production draws for its record, except where more records than SHARED_MAX share one point
(such a point may stand for an area, not an estate).
The build checks where each point falls twice, with two methods, and stops if they disagree.
"""
import calendar
import collections
import csv
import datetime
import gzip
import hashlib
import io
import json
import math
import os
import re
import subprocess
import sys

import shapely
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.cache', 'place-history')
SCHEMA = 'citymeter-place-history/1'
RADII = (1000, 3000, 5000)
SHARDS = 16
YEARS = list(range(2007, 2027))
STOCK = {'students-obec': (2007, 2026), 'students-all': (2022, 2026), 'rail-riders': ('2022-01', '2026-03')}
CENTRE_GROUPS = ('mall', 'community', 'outlet')
PATIENT_YEARS = ['2022', '2023', '2024', '2025']  # Thai fiscal years 2565–2568 (October–September)
PERMIT_MEASURE = 'land_office_date'  # the date beside the request number in the land office part of the DOL page
SHARED_MAX = 10
UNI_YEARS = ['2020', '2021', '2022', '2023', '2024', '2025']  # academic years 2563–2568, first semester
HOTEL_YEARS = ['2023', '2024', '2025']

INPUTS = {
    'students': {'file': 'students.csv.gz', 'kind': 'csv',
                 'th': 'นักเรียนรายโรงเรียนรายปีการศึกษา จาก CityMETER production ชุด school (ชีตวิจัย School Place History แท็บ 01_PLACE_HISTORY_STUDENTS)',
                 'en': 'Students per school and academic year, CityMETER production school dataset (School place-history research sheet)',
                 'short': ['CityMETER production ชุด school', 'CityMETER production, school dataset']},
    'schools': {'file': 'schools.json.gz', 'kind': 'json',
                'th': 'พิกัดโรงเรียนจากไฟล์ของเดโม School', 'en': 'School points from the School demo',
                'short': ['เดโม School', 'the School demo']},
    'staff': {'file': 'staff.csv.gz', 'kind': 'csv',
              'th': 'กระทรวงสาธารณสุข · GIS Health หน้าบุคลากรรายสถานพยาบาล รอบล่าสุดของแต่ละแห่ง (ชีตวิจัย Hospital แท็บ 27_HEALTH_STAFF_FACILITY_LATEST)',
              'en': 'Ministry of Public Health · GIS Health, the personnel page of each service unit at its latest round (hospital research sheet)',
              'short': ['GIS Health กระทรวงสาธารณสุข', 'GIS Health, Ministry of Public Health']},
    'hospitals': {'file': 'hospitals.json.gz', 'kind': 'json',
                  'th': 'พิกัดสถานพยาบาลจากไฟล์ของเดโม Hospital', 'en': 'Health facility points from the Hospital demo',
                  'short': ['เดโม Hospital', 'the Hospital demo']},
    'ridership': {'file': 'ridership.csv.gz', 'kind': 'csv',
                  'th': 'กรมการขนส่งทางราง · ปริมาณผู้โดยสารรายสถานีแอร์พอร์ต เรล ลิงก์ (ชีตวิจัย Transit แท็บ 43_PLACE_HISTORY_RIDERSHIP)',
                  'en': 'Department of Rail Transport · passengers by station, Airport Rail Link (Transit research sheet)',
                  'short': ['กรมการขนส่งทางราง', 'Department of Rail Transport']},
    'stations': {'file': 'stations.json.gz', 'kind': 'json',
                 'th': 'พิกัดสถานีจากไฟล์ของเดโม Transit', 'en': 'Station points from the Transit demo',
                 'short': ['เดโม Transit', 'the Transit demo']},
    'venues': {'file': 'venues.json.gz', 'kind': 'json',
               'th': 'ทะเบียนศูนย์การค้าของเดโม Shopping Center (ปีที่เปิดจากชีตวิจัย Shopping Center)',
               'en': 'The Shopping Center demo register (year opened from the Shopping Center research sheet)',
               'short': ['ทะเบียนศูนย์การค้า CityMETER', 'CityMETER shopping center register']},
    'opd': {'file': 'opd.json.gz', 'kind': 'json',
            'th': 'ผู้ป่วยนอกรายสถานพยาบาลต่อปีงบประมาณ ตามที่ CityMETER production เก็บจากระบบ GIS Health กระทรวงสาธารณสุข (ไฟล์ของเดโม Hospital)',
            'en': 'Outpatient visits per health facility and fiscal year, as CityMETER production holds them from the Ministry of Public Health GIS Health system (the Hospital demo file)',
            'short': ['CityMETER production ชุด hospital', 'CityMETER production, hospital dataset']},
    'ipd': {'file': 'ipd.json.gz', 'kind': 'json',
            'th': 'ผู้ป่วยในรายสถานพยาบาลต่อปีงบประมาณ ตามที่ CityMETER production เก็บจากระบบ GIS Health กระทรวงสาธารณสุข (ไฟล์ของเดโม Hospital)',
            'en': 'Inpatient cases per health facility and fiscal year, as CityMETER production holds them from the Ministry of Public Health GIS Health system (the Hospital demo file)',
            'short': ['CityMETER production ชุด hospital', 'CityMETER production, hospital dataset']},
    'permits': {'file': 'permits.csv.gz', 'kind': 'csv',
                'th': 'กรมที่ดิน · ระเบียนจัดสรรที่ดินและวันที่ของคำขอ (ชีตวิจัย Housing Estate แท็บ 32_PLACE_HISTORY_DOL_PERMITS)',
                'en': 'Department of Lands · land allocation records and the date of their request (Housing Estate research sheet)',
                'short': ['กรมที่ดิน', 'Department of Lands']},
    'estate-records': {'file': 'estate-records.json.gz', 'kind': 'json',
                       'th': 'ระเบียนจัดสรรของเดโม Housing Estate', 'en': 'The DOL records of the Housing Estate demo',
                       'short': ['เดโม Housing Estate', 'the Housing Estate demo']},
    'estate-points': {'file': 'estate-points.json.gz', 'kind': 'json',
                      'th': 'จุดที่ CityMETER production วาดให้แต่ละระเบียนจัดสรร (ไฟล์ของเดโม Housing Estate)',
                      'en': 'The point CityMETER production draws for each DOL record (the Housing Estate demo file)',
                      'short': ['เดโม Housing Estate', 'the Housing Estate demo']},
    'uni-students': {'file': 'uni-students.csv.gz', 'kind': 'csv',
                     'th': 'กระทรวงการอุดมศึกษา วิทยาศาสตร์ วิจัยและนวัตกรรม · แฟ้มนักศึกษารายหน่วยรายงาน (ชีตวิจัย University แท็บ 50_PLACE_HISTORY_STUDENTS)',
                     'en': 'Ministry of Higher Education, Science, Research and Innovation · student files by reporting unit (University research sheet)',
                     'short': ['กระทรวงการอุดมศึกษาฯ', 'Ministry of Higher Education']},
    'uni-match': {'file': 'uni-match.csv.gz', 'kind': 'csv',
                  'th': 'ตารางจับคู่หน่วยรายงานกับรหัสเดโม University ทีละแถวพร้อมหลักฐาน (ชีต extract แท็บ XW_UNIVERSITY)',
                  'en': 'Reporting units matched to University demo ids row by row with evidence (extract sheet)',
                  'short': ['ตารางจับคู่ University', 'University matching table']},
    'universities': {'file': 'universities.json.gz', 'kind': 'json',
                     'th': 'หน่วยรายงานและจุดวิทยาเขตจากไฟล์ของเดโม University', 'en': 'Reporting units and campus points from the University demo',
                     'short': ['เดโม University', 'the University demo']},
    'hotel-rooms': {'file': 'hotel-rooms.csv.gz', 'kind': 'csv',
                    'th': 'ทะเบียนโรงแรมของจังหวัดอุทัยธานี · จำนวนห้องพัก (ชีตวิจัย Hotel แท็บ 52_PLACE_HISTORY_REGISTRY)',
                    'en': "Uthai Thani's hotel register · rooms (Hotel research sheet)",
                    'short': ['ทะเบียนโรงแรมจังหวัดอุทัยธานี', "Uthai Thani's hotel register"]},
    'hotel-match': {'file': 'hotel-match.csv.gz', 'kind': 'csv',
                    'th': 'ตารางจับคู่โรงแรมในทะเบียนกับรหัสเดโม Hotel ทีละแถวพร้อมหลักฐาน (ชีต extract แท็บ XW_HOTEL)',
                    'en': 'Registered hotels matched to Hotel demo ids row by row with evidence (extract sheet)',
                    'short': ['ตารางจับคู่ Hotel', 'Hotel matching table']},
    'hotels': {'file': 'hotels.json.gz', 'kind': 'json',
               'th': 'จุดโรงแรมจากไฟล์ของเดโม Hotel', 'en': 'Hotel points from the Hotel demo',
               'short': ['เดโม Hotel', 'the Hotel demo']},
}

SERIES = {
    'students-obec': {'th': 'นักเรียนสังกัด สพฐ.', 'en': 'Students in OBEC schools', 'unit': 'คน', 'unitEn': 'students',
                      'kind': 'stock', 'start': '2007', 'end': '2026', 'place': ['โรงเรียน', 'schools'], 'input': 'students',
                      'points': ['schools'], 'placed': 'schools',
                      'define': ['นักเรียนในโรงเรียนสังกัด สพฐ. นับตามที่ตั้งโรงเรียน ไม่ใช่ที่อยู่ของนักเรียน · ปีการศึกษา',
                                 'Students of OBEC schools, counted where the school stands, not where students live · academic years']},
    'students-all': {'th': 'นักเรียนทุกสังกัด', 'en': 'Students in every affiliation', 'unit': 'คน', 'unitEn': 'students',
                     'kind': 'stock', 'start': '2022', 'end': '2026', 'place': ['โรงเรียน', 'schools'], 'input': 'students',
                     'points': ['schools'], 'placed': 'schools',
                     'define': ['นักเรียนทุกสังกัด มีในแหล่งตั้งแต่ปีการศึกษา 2565 จึงไม่ต่อกับเส้น สพฐ.',
                                'Students of every affiliation; the source has them from academic year 2022, so the line does not join the OBEC one']},
    'rail-riders': {'th': 'ผู้โดยสารเข้าออกสถานีแอร์พอร์ต เรล ลิงก์', 'en': 'Airport Rail Link station entries and exits', 'unit': 'ครั้ง',
                    'unitEn': 'entries and exits', 'kind': 'monthly', 'start': '2022-01', 'end': '2026-03', 'place': ['สถานี', 'stations'],
                    'input': 'ridership', 'points': ['stations'], 'placed': 'stations',
                    'define': ['ผู้โดยสารเข้าและออกสถานีแอร์พอร์ต เรล ลิงก์ในขอบนี้ รวมทั้งเดือน ทั้งสองทาง แหล่งมีตัวเลขรายสถานีเฉพาะสายนี้ สายอื่นยังไม่มี',
                               'Entries and exits at the Airport Rail Link stations here, summed over the month; the source has station figures for this line only']},
    'centres-opened': {'th': 'ศูนย์การค้าตามปีที่เปิด', 'en': 'Centers by year opened', 'unit': 'แห่ง', 'unitEn': 'centers',
                       'kind': 'opened', 'place': ['ศูนย์', 'centers'], 'input': 'venues', 'points': [], 'placed': 'centres',
                       'define': ['ศูนย์การค้า คอมมูนิตี้มอลล์ และเอาต์เล็ตที่ยังเปิดอยู่ในทะเบียน ตามปีที่เปิด ไม่ใช่จำนวนที่มีในแต่ละปี เพราะไม่รู้แห่งที่ปิดไปแล้ว',
                                  'Shopping centers, community malls and outlets operating in the register, by the year they opened; not how many stood in a year, as those that closed are not known']},
    'uni-students': {'th': 'นักศึกษามหาวิทยาลัย (ภาคการศึกษาที่ 1)', 'en': 'University students (first semester)', 'unit': 'คน', 'unitEn': 'students',
                     'kind': 'yearly', 'complete': True, 'start': UNI_YEARS[0], 'end': UNI_YEARS[-1], 'place': ['หน่วยรายงาน', 'reporting units'],
                     'input': 'uni-students', 'points': ['uni-match', 'universities'], 'placed': 'units',
                     'define': ['นักศึกษาตามแฟ้มนักศึกษาของกระทรวงการอุดมศึกษาฯ ภาคการศึกษาที่ 1 ของปีการศึกษา 2563–2568 (ภาคเดียวที่มีครบทุกปี) รายหน่วยรายงาน (มหาวิทยาลัยหรือวิทยาเขต) นับ ณ จุดวิทยาเขตที่หน่วยนั้นผูกไว้ในเดโม University เฉพาะหน่วยที่ผูกกับวิทยาเขตเดียว ไม่ใช่ที่อยู่ของนักศึกษา · รวมเฉพาะหน่วยที่มีตัวเลขครบทุกปี เพื่อให้เส้นเป็นชุดหน่วยเดียวกันทุกปี · หน่วยจับคู่ด้วยตารางที่ทำทีละแถวพร้อมหลักฐาน ชื่อตรงกันหรือมีหลักฐานว่าเปลี่ยนชื่อ',
                                'Students in the Ministry of Higher Education student files, first semester of academic years 2020–2025 (the only semester every year has), by reporting unit (a university or campus), counted at the campus point the University demo ties the unit to, only units tied to one campus; not where students live · only units with a figure in every year are added, so the line follows one set of units · units matched with a table made row by row with evidence, same name or a documented renaming']},
    'hotel-rooms': {'th': 'ห้องพักตามทะเบียนโรงแรม (อุทัยธานี)', 'en': 'Rooms in the hotel register (Uthai Thani)', 'unit': 'ห้อง', 'unitEn': 'rooms',
                    'kind': 'yearly', 'complete': True, 'start': HOTEL_YEARS[0], 'end': HOTEL_YEARS[-1], 'place': ['โรงแรม', 'hotels'],
                    'input': 'hotel-rooms', 'points': ['hotel-match', 'hotels'], 'placed': 'hotels',
                    'define': ['ห้องพักตามทะเบียนโรงแรมของจังหวัด ปี 2566–2568 แหล่งที่ใช้ได้มีเฉพาะจังหวัดอุทัยธานี นับ ณ จุดโรงแรมของเดโม Hotel · โรงแรมจับคู่ด้วยตารางที่ทำทีละแถวพร้อมหลักฐาน (ชื่อและอำเภอ)',
                               "Rooms in the province's hotel register, 2023–2025; the usable source covers Uthai Thani only; counted at the Hotel demo's point · hotels matched with a table made row by row with evidence (name and district)"]},
    'opd-visits': {'th': 'ผู้ป่วยนอกต่อปีงบประมาณ', 'en': 'Outpatient visits per fiscal year', 'unit': 'ครั้ง', 'unitEn': 'visits',
                   'kind': 'yearly', 'complete': True, 'fiscal': True, 'start': PATIENT_YEARS[0], 'end': PATIENT_YEARS[-1],
                   'place': ['สถานพยาบาล', 'health facilities'], 'input': 'opd', 'points': ['hospitals'], 'placed': 'patients',
                   'define': ['ผู้ป่วยนอกที่สถานพยาบาลรายงานต่อปีงบประมาณ (ต.ค.–ก.ย.) ตามที่ CityMETER production เก็บ นับตามที่ตั้งสถานพยาบาล ไม่ใช่ที่อยู่ของผู้ป่วย · รวมเฉพาะแห่งที่มีตัวเลขครบทุกปี เพราะจำนวนแห่งที่รายงานเปลี่ยนมากในปีงบประมาณ 2567 จึงบอกถึงสถานพยาบาลที่ production มี ไม่ใช่บริการทั้งหมดของพื้นที่',
                              'Outpatient visits the facilities reported per fiscal year (October–September) as CityMETER production holds them, counted where the facility stands, not where patients live · only facilities with a figure in every year are added, because the facilities that report changed sharply in fiscal 2024; it describes the facilities production carries, not all the care in the area']},
    'ipd-cases': {'th': 'ผู้ป่วยในต่อปีงบประมาณ', 'en': 'Inpatient cases per fiscal year', 'unit': 'ราย', 'unitEn': 'cases',
                  'kind': 'yearly', 'complete': True, 'fiscal': True, 'start': PATIENT_YEARS[0], 'end': PATIENT_YEARS[-1],
                  'place': ['สถานพยาบาล', 'health facilities'], 'input': 'ipd', 'points': ['hospitals'], 'placed': 'patients',
                  'define': ['ผู้ป่วยในที่สถานพยาบาลรายงานต่อปีงบประมาณ (ต.ค.–ก.ย.) ตามที่ CityMETER production เก็บ นับตามที่ตั้งสถานพยาบาล ไม่ใช่ที่อยู่ของผู้ป่วย · รวมเฉพาะแห่งที่มีตัวเลขครบทุกปี เพราะจำนวนแห่งที่รายงานเปลี่ยนมากในปีงบประมาณ 2567 จึงบอกถึงสถานพยาบาลที่ production มี ไม่ใช่บริการทั้งหมดของพื้นที่',
                             'Inpatient cases the facilities reported per fiscal year (October–September) as CityMETER production holds them, counted where the facility stands, not where patients live · only facilities with a figure in every year are added, because the facilities that report changed sharply in fiscal 2024; it describes the facilities production carries, not all the care in the area']},
    'allocations': {'th': 'ระเบียนจัดสรรที่ดินตามปีของคำขอ', 'en': 'Land allocation records by year of request', 'unit': 'ระเบียน', 'unitEn': 'records',
                    'kind': 'events', 'place': ['ระเบียน', 'records'], 'input': 'permits',
                    'points': ['estate-records', 'estate-points'], 'placed': 'permits',
                    'define': ['ระเบียนจัดสรรที่ดินในทะเบียนของกรมที่ดิน นับตามปีของวันที่กำกับเลขที่คำขอจัดสรร (ช่อง «ลงวันที่» ในส่วนสำนักงานที่ดินของเว็บกรมที่ดิน) ณ จุดที่ CityMETER production วาดให้ระเบียน ไม่ใช่จำนวนโครงการหรือบ้านที่สร้างเสร็จ',
                               "Land allocation records in the Department of Lands' register, counted by the year of the date beside the request number (the land office part of the department's page), at the point CityMETER production draws for the record; not estates or homes built"]},
}
LATEST = {
    'input': 'staff',
    'doctors': ['แพทย์เต็มเวลา', 'full-time doctors'],
    'nurses': ['พยาบาลวิชาชีพ', 'registered nurses'],
    'place': ['สถานพยาบาล', 'health facilities'],
    'note': ['วันที่ของรอบต่างกันตามแห่ง', 'Report dates vary by facility'],
}


def target():
    if os.path.exists(os.path.join(ROOT, 'data', 'boundaries.geojson')) and os.path.exists(os.path.join(ROOT, 'data', 'neighborhoods.json')):
        return 'neighbourhood'
    if os.path.exists(os.path.join(ROOT, 'data', 'venues.json')):
        return 'venue'
    sys.exit('neither a Commercial District nor a Shopping Center checkout')


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def text(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n'


def origin(path):
    """owner/repo@commit path for a file in a git checkout, else the file name."""
    d = os.path.dirname(os.path.abspath(path))
    try:
        top = subprocess.run(['git', '-C', d, 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
        head = subprocess.run(['git', '-C', d, 'rev-parse', '--short=7', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
        url = subprocess.run(['git', '-C', d, 'remote', 'get-url', 'origin'], capture_output=True, text=True, check=True).stdout.strip()
        m = re.search(r'github\.com[:/]([^/]+/[^/.]+)', url)
        return f"{m.group(1) if m else os.path.basename(top)}@{head} {os.path.relpath(os.path.abspath(path), top)}"
    except (subprocess.CalledProcessError, FileNotFoundError):
        return os.path.basename(path)


def rows_of(key, raw):
    if INPUTS[key]['kind'] == 'csv':
        return sum(1 for _ in csv.DictReader(io.StringIO(raw.decode('utf-8'))))
    j = json.loads(raw)
    if 'units' in j:
        return len(j['units']['key'])
    if 'cols' in j:
        return len(j['cols']['key'] if 'key' in j['cols'] else j['cols']['id'])
    if 'stations' in j:
        return len(j['stations'])
    if 'areas' in j:
        return len(j['areas'])
    if 'x' in j:
        return len(j['x'])
    return len(j['rows'])


def snapshot(pairs):
    os.makedirs(CACHE, exist_ok=True)
    rec_path = os.path.join(CACHE, 'read.json')
    rec = load(rec_path) if os.path.exists(rec_path) else {}
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7))).date().isoformat()
    for pair in pairs:
        key, _, path = pair.partition('=')
        if key not in INPUTS or not path:
            sys.exit(f'unknown input {pair!r}; keys: {", ".join(INPUTS)}')
        with open(path, 'rb') as f:
            raw = f.read()
        with gzip.GzipFile(os.path.join(CACHE, INPUTS[key]['file']), 'wb', mtime=0) as f:
            f.write(raw)
        rec[key] = {'file': os.path.basename(path), 'from': origin(path), 'rows': rows_of(key, raw), 'bytes': len(raw),
                    'sha256': sha(raw), 'readOn': today}
        print(f"{key}: {rec[key]['rows']} rows · {len(raw)} bytes · {rec[key]['sha256'][:16]} · {rec[key]['from']}")
    with open(rec_path, 'w', encoding='utf-8') as f:
        json.dump(rec, f, ensure_ascii=False, indent=1)


def cached(key):
    rec = load(os.path.join(CACHE, 'read.json'))
    with gzip.open(os.path.join(CACHE, INPUTS[key]['file'])) as f:
        raw = f.read()
    if sha(raw) != rec[key]['sha256']:
        sys.exit(f'{key}: the cached copy does not match its record')
    return raw, rec[key]


def num(v):
    v = (v or '').strip()
    return int(v) if v else None


# ---------------------------------------------------------------- points

def points():
    """Every place the build can place: (lat, lon, kind, payload). Returns the points and counts of what was left out."""
    out, report = [], {}
    raw, _ = cached('schools')
    sc = json.loads(raw)['cols']
    spos = {sc['key'][i]: (sc['lat'][i], sc['lon'][i]) for i in range(len(sc['key']))
            if sc['lat'][i] is not None and sc['lon'][i] is not None}
    raw, _ = cached('students')
    n = placed = 0
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        n += 1
        pos = spos.get(r['school_uuid'])
        if not pos:
            continue
        placed += 1
        out.append((pos[0], pos[1], 'school', {'obec': r['type_id'] == '111', 'v': [num(r[f'students_{y}']) for y in YEARS]}))
    report['schools'] = {'rows': n, 'placed': placed}

    raw, _ = cached('hospitals')
    hc = json.loads(raw)['cols']
    hpos = {hc['key'][i][4:]: (hc['lat'][i], hc['lon'][i]) for i in range(len(hc['key']))
            if hc['src'][i] == 0 and hc['lat'][i] is not None and hc['lon'][i] is not None}
    raw, _ = cached('staff')
    n = placed = 0
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        n += 1
        pos = hpos.get(r['main_code'])
        if not pos:
            continue
        placed += 1
        snap = (r['personnel_snap_date'] or '')[:7] or None
        out.append((pos[0], pos[1], 'facility', {'d': num(r['doctors_full_time']), 'r': num(r['registered_nurses']), 'snap': snap}))
    report['facilities'] = {'rows': n, 'placed': placed}

    fac = collections.defaultdict(dict)
    for key, tag in (('opd', 'o'), ('ipd', 'i')):
        raw, _ = cached(key)
        doc = json.loads(raw)
        span = [str(y) for y in range(int(doc['time']['start']), int(doc['time']['end']) + 1)]
        if span != PATIENT_YEARS:
            sys.exit(f'{key}: fiscal years {span[0]}–{span[-1]}, expected {PATIENT_YEARS[0]}–{PATIENT_YEARS[-1]}')
        for area, cells in doc['areas'].items():
            if '/H/' not in area:
                continue
            vals = {p: (v if s in ('measured', 'measured_zero') and v is not None else None) for p, v, s in cells}
            fac[area.rsplit('/H/', 1)[1]][tag] = [vals.get(y) for y in PATIENT_YEARS]
    placed = 0
    for code, d in sorted(fac.items()):
        pos = hpos.get(code)
        if not pos:
            continue
        placed += 1
        out.append((pos[0], pos[1], 'patients', {'o': d.get('o'), 'i': d.get('i')}))
    report['patients'] = {'rows': len(fac), 'placed': placed}

    raw, _ = cached('estate-records')
    rid = [str(k) for k in json.loads(raw)['cols']['id']]
    raw, _ = cached('estate-points')
    ep = json.loads(raw)
    if len(ep['x']) != len(rid) or len(ep['y']) != len(rid):
        sys.exit('estate-points: not one point per record of estate-records')
    group = collections.Counter(zip(ep['x'], ep['y']))
    rpos = {k: (ep['y'][i] / 1e5, ep['x'][i] / 1e5, group[(ep['x'][i], ep['y'][i])])
            for i, k in enumerate(rid) if ep['x'][i] is not None and ep['y'][i] is not None}
    raw, _ = cached('permits')
    years, bkk_none = {}, 0
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        if r['measure'] != PERMIT_MEASURE:
            continue
        ok = r['value_status'] == 'measured' and re.match(r'^\d{4}-\d{2}-\d{2}', r['period'] or '')
        years[r['place_key']] = int(r['period'][:4]) if ok else None
        bkk_none += not ok and r['province_code'] == '10'
    placed = shared = 0
    known = []
    for k, y in sorted(years.items()):
        pos = rpos.get(k)
        if not pos:
            continue
        if pos[2] > SHARED_MAX:
            shared += 1
            continue
        placed += 1
        if y is not None:
            known.append(y)
        out.append((pos[0], pos[1], 'permit', {'y': y}))
    report['units'] = matched_series(out, 'unit', 'universities', 'uni-match', ('exact_name', 'renamed'), 'uni-students', UNI_YEARS, semester='1')
    report['hotels'] = matched_series(out, 'hotel', 'hotels', 'hotel-match', ('matched',), 'hotel-rooms', HOTEL_YEARS)
    report['permits'] = {'rows': len(years), 'placed': placed, 'sharedOut': shared, 'sharedMax': SHARED_MAX,
                         'first': min(known), 'last': max(known), 'bangkokNoDate': bkk_none}

    raw, _ = cached('stations')
    stpos = {s['canonicalStopId']: (s['lat'], s['lng']) for s in json.loads(raw)['stations']
             if s.get('canonicalStopId') and s.get('lat') is not None and s.get('lng') is not None}
    raw, _ = cached('ridership')
    months = month_list(*STOCK['rail-riders'])
    per = collections.defaultdict(lambda: collections.defaultdict(dict))
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        if r['match_status'] != 'matched_by_code' or r['value_status'] != 'measured' or r['period'] not in months:
            continue
        per[r['citymeter_id']][r['period']][r['measure']] = float(r['value'])
    placed = 0
    for cid, by in sorted(per.items()):
        pos = stpos.get(cid)
        if not pos:
            continue
        placed += 1
        v, short = [], []
        for m in months:
            x = by.get(m, {})
            ok = 'passenger_arrival' in x and 'passenger_departure' in x
            v.append(int(round(x['passenger_arrival'] + x['passenger_departure'])) if ok else None)
            if ok and int(x.get('days_with_data', 0)) < calendar.monthrange(int(m[:4]), int(m[5:]))[1]:
                short.append(m)
        out.append((pos[0], pos[1], 'station', {'v': v, 'short': short}))
    report['stations'] = {'rows': len(per), 'placed': placed}

    raw, _ = cached('venues')
    vj = json.loads(raw)
    n = placed = 0
    for r in vj['rows']:
        if not (r.get('countable') and r.get('group') in CENTRE_GROUPS and r.get('status') == 'supply'):
            continue
        n += 1
        if r.get('lat') is None or r.get('lon') is None or not r.get('located'):
            continue
        placed += 1
        year = r.get('yearOpened') if isinstance(r.get('yearOpened'), int) else None
        out.append((r['lat'], r['lon'], 'centre', {'id': r['id'], 'year': year}))
    report['centres'] = {'rows': n, 'placed': placed, 'asOf': vj['meta'].get('yearOpenedAsOf') or vj['meta'].get('asOf')}
    return out, report


def matched_series(out, kind, points_key, match_key, ok, values_key, years, semester=None):
    """Yearly figures of places matched through a matching table (row by row, with evidence) to a demo's points.
    A demo place counts once; when two source rows give it different figures in one year, that year is left without a
    figure (counted as a conflict); a university unit counts only when it is tied to exactly one campus point."""
    raw, _ = cached(points_key)
    j = json.loads(raw)
    pos = collections.defaultdict(list)
    if 'units' in j:
        keys, s = j['units']['key'], j['sites']
        for i, ui in enumerate(s['unit']):
            if isinstance(ui, int) and 0 <= ui < len(keys) and s['lat'][i] is not None and s['lon'][i] is not None:
                pos[keys[ui]].append((s['lat'][i], s['lon'][i]))
    else:
        c = j['cols']
        for i, k in enumerate(c['key']):
            if c['lat'][i] is not None and c['lon'][i] is not None:
                pos[k].append((c['lat'][i], c['lon'][i]))
    raw, _ = cached(match_key)
    match = {r['source_key']: r['target_key'] for r in csv.DictReader(io.StringIO(raw.decode('utf-8')))
             if r['match_status'] in ok and r['target_key']}
    raw, _ = cached(values_key)
    vals = collections.defaultdict(lambda: collections.defaultdict(set))
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        if semester and r.get('semester') != semester:
            continue
        if r['value_status'] != 'measured' or not r['value'] or r['place_key'] not in match:
            continue
        vals[match[r['place_key']]][r['period'][:4]].add(int(float(r['value'])))
    placed = conflicts = 0
    for k, by in sorted(vals.items()):
        if len(pos.get(k, ())) != 1:
            continue
        v = []
        for y in years:
            x = by.get(y, set())
            conflicts += len(x) > 1
            v.append(next(iter(x)) if len(x) == 1 else None)
        if any(x is not None for x in v):
            placed += 1
            out.append((pos[k][0][0], pos[k][0][1], kind, {'v': v}))
    return {'rows': len(vals), 'placed': placed, 'conflicts': conflicts}


# ---------------------------------------------------------------- adding up one scope

def month_list(a, b):
    y, m, out = int(a[:4]), int(a[5:]), []
    while (y, m) <= (int(b[:4]), int(b[5:])):
        out.append(f'{y:04d}-{m:02d}')
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def rail(members):
    sel = [p for p in members if p[2] == 'station']
    if not sel:
        return None
    count = len(month_list(*STOCK['rail-riders']))
    v, n = [0] * count, [0] * count
    for p in sel:
        for i, x in enumerate(p[3]['v']):
            if x is not None:
                v[i] += x
                n[i] += 1
    short = sorted({m for p in sel for m in p[3]['short']})
    return {'v': [v[i] if n[i] else None for i in range(count)], 'n': n, 'of': len(sel), 'short': short}


def stock(members, view):
    y0, y1 = STOCK[view]
    idx = [y - YEARS[0] for y in range(y0, y1 + 1)]
    sel = [p for p in members if p[2] == 'school' and (view == 'students-all' or p[3]['obec'])]
    if not sel:
        return None
    v, n = [0] * len(idx), [0] * len(idx)
    for p in sel:
        for j, i in enumerate(idx):
            x = p[3]['v'][i]
            if x is not None:
                v[j] += x
                n[j] += 1
    return {'v': [v[j] if n[j] else None for j in range(len(idx))], 'n': n, 'of': len(sel)}


def opened(members, own=None):
    sel = [p for p in members if p[2] == 'centre' and p[3]['id'] != own]
    if not sel:
        return None
    years = collections.Counter(p[3]['year'] for p in sel if p[3]['year'] is not None)
    return {'y': {str(y): years[y] for y in sorted(years)}, 'known': sum(years.values()), 'of': len(sel)}


def health(members):
    sel = [p for p in members if p[2] == 'facility']
    if not sel:
        return None
    docs = [p[3]['d'] for p in sel if p[3]['d'] is not None]
    nurses = [p[3]['r'] for p in sel if p[3]['r'] is not None]
    snaps = sorted(p[3]['snap'] for p in sel if p[3]['snap'] and (p[3]['d'] is not None or p[3]['r'] is not None))
    return {'doctors': [sum(docs), len(docs)] if docs else None, 'nurses': [sum(nurses), len(nurses)] if nurses else None,
            'of': len(sel), 'from': snaps[0] if snaps else None, 'to': snaps[-1] if snaps else None}


def patients(members, tag):
    """The facilities with a figure in every fiscal year, added up; `of` counts those with a figure in at least one."""
    anyv = [p for p in members if p[2] == 'patients' and p[3][tag] and any(v is not None for v in p[3][tag])]
    full = [p for p in anyv if all(v is not None for v in p[3][tag])]
    if not full:
        return None
    k = len(PATIENT_YEARS)
    return {'v': [sum(p[3][tag][i] for p in full) for i in range(k)], 'n': [len(full)] * k, 'of': len(anyv)}


def yearly(members, kind, count):
    """The places with a figure in every year, added up (one set of places for the whole line); `of` counts those with
    a figure in at least one year."""
    sel = [p for p in members if p[2] == kind and any(x is not None for x in p[3]['v'])]
    full = [p for p in sel if all(x is not None for x in p[3]['v'])]
    if not full:
        return None
    return {'v': [sum(p[3]['v'][i] for p in full) for i in range(count)], 'n': [len(full)] * count, 'of': len(sel)}


def permits(members):
    sel = [p for p in members if p[2] == 'permit']
    if not sel:
        return None
    years = collections.Counter(p[3]['y'] for p in sel if p[3]['y'] is not None)
    if not years:
        return None
    return {'y': {str(y): years[y] for y in sorted(years)}, 'known': sum(years.values()), 'of': len(sel)}


def entry(members, bkk, own=None):
    e = {}
    r = rail(members)
    if r:
        e['rail-riders'] = r
    for view in ('students-obec', 'students-all'):
        s = stock(members, view)
        if s:
            e[view] = s
    for view, kind, count in (('uni-students', 'unit', len(UNI_YEARS)), ('hotel-rooms', 'hotel', len(HOTEL_YEARS))):
        x = yearly(members, kind, count)
        if x:
            e[view] = x
    for view, tag in (('opd-visits', 'o'), ('ipd-cases', 'i')):
        x = patients(members, tag)
        if x:
            e[view] = x
    o = opened(members, own)
    if o:
        e['centres-opened'] = o
    pm = permits(members)
    if pm:
        e['allocations'] = pm
    h = health(members)
    if h:
        e['health'] = h
    e['bkk'] = bkk
    return e


# ---------------------------------------------------------------- where points fall

def bangkok():
    for f in load(os.path.join(ROOT, 'data', 'provinces.geojson'))['features']:
        p = f['properties']
        if p.get('id') == 'BKK' or p.get('code') == 'BKK':
            return shape(f['geometry'])
    sys.exit('no Bangkok outline in data/provinces.geojson')


def ray_inside(x, y, geom):
    """An independent point-in-polygon test (even-odd rule over every ring) to check the spatial index."""
    def ring_in(ring):
        inside, j = False, len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i]
            xj, yj = ring[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                inside = not inside
            j = i
        return inside
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return any(ring_in(p[0]) and not any(ring_in(h) for h in p[1:]) for p in polys)


def neighbourhoods(pts):
    feats = load(os.path.join(ROOT, 'data', 'boundaries.geojson'))['features']
    want = [r['id'] for r in load(os.path.join(ROOT, 'data', 'neighborhoods.json'))['rows']]
    geo = {f['properties']['id']: f['geometry'] for f in feats}
    missing = [i for i in want if i not in geo]
    if missing:
        sys.exit(f'{len(missing)} neighbourhoods without an outline, e.g. {missing[:3]}')
    ids = sorted(want)
    shapes = [shape(geo[i]) for i in ids]
    tree = STRtree(shapes)
    members = collections.defaultdict(list)
    for p in pts:
        for k in tree.query(Point(p[1], p[0]), predicate='covered_by'):
            members[ids[int(k)]].append(p)
    # second method: bounding boxes and the even-odd rule; points on an outline's edge are the only allowed difference
    boxes = [s.bounds for s in shapes]
    disagree = checked = 0
    for p in pts:
        x, y = p[1], p[0]
        for k, b in enumerate(boxes):
            if b[0] <= x <= b[2] and b[1] <= y <= b[3]:
                checked += 1
                a = ray_inside(x, y, geo[ids[k]])
                b2 = any(q is p for q in members.get(ids[k], ()))
                if a != b2 and shapes[k].boundary.distance(Point(x, y)) > 1e-9:
                    disagree += 1
    if disagree:
        sys.exit(f'{disagree} point–outline pairs disagree between the two methods')
    bk = bangkok()
    out = {}
    for i, s in zip(ids, shapes):
        flag = 'all' if bk.covers(s) else 'part' if bk.intersects(s) else 'none'
        out[i] = entry(members.get(i, []), flag)
    return out, {'scopes': len(ids), 'pairsChecked': checked}


def km(lat1, lon1, lat2, lon2):
    r = 6371.0088
    f1, f2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def ring_flag(bk, lat, lon, metres):
    minx, miny, maxx, maxy = bk.bounds
    pad = metres / 1000 / 100 + 0.01
    if not (minx - pad <= lon <= maxx + pad and miny - pad <= lat <= maxy + pad):
        return 'none'
    kx, ky = 111.320 * math.cos(math.radians(lat)), 110.574
    local = shapely.transform(bk, lambda c: ((c - (lon, lat)) * (kx, ky)))
    circle = Point(0, 0).buffer(metres / 1000, 64)
    return 'all' if local.covers(circle) else 'part' if local.intersects(circle) else 'none'


def venues(pts):
    raw, _ = cached('venues')
    rows = [r for r in json.loads(raw)['rows'] if r.get('countable') and r.get('group') in CENTRE_GROUPS and r.get('status') == 'supply']
    grid = collections.defaultdict(list)
    for p in pts:
        grid[(math.floor(p[0] / 0.1), math.floor(p[1] / 0.1))].append(p)
    bk = bangkok()
    out, located = {}, 0
    sample = []
    for r in sorted(rows, key=lambda r: r['id']):
        if r.get('lat') is None or r.get('lon') is None or not r.get('located'):
            continue
        located += 1
        lat, lon = r['lat'], r['lon']
        cy, cx = math.floor(lat / 0.1), math.floor(lon / 0.1)
        near = [(km(lat, lon, p[0], p[1]), p) for dy in (-1, 0, 1) for dx in (-1, 0, 1) for p in grid.get((cy + dy, cx + dx), ())]
        rings = {}
        for m in RADII:
            members = [p for d, p in near if d <= m / 1000]
            rings[str(m)] = entry(members, ring_flag(bk, lat, lon, m), own=r['id'])
        out[r['id']] = rings
        if located % 12 == 1:
            sample.append((r, rings))
    # second method: every point against a sample of centres, no grid
    for r, rings in sample:
        for m in RADII:
            members = [p for p in pts if km(r['lat'], r['lon'], p[0], p[1]) <= m / 1000]
            if entry(members, rings[str(m)]['bkk'], own=r['id']) != rings[str(m)]:
                sys.exit(f"{r['id']} {m} m: the grid and the full scan disagree")
    return out, {'scopes': len(rows), 'located': located, 'scanChecked': len(sample)}


# ---------------------------------------------------------------- files

def shard_of(vid, shards=SHARDS):
    h = 0x811c9dc5
    for b in str(vid).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h % shards


def meta_of(kind, report, scopes):
    rec = load(os.path.join(CACHE, 'read.json'))
    sources = [{'key': k, 'name': INPUTS[k]['th'], 'nameEn': INPUTS[k]['en'], 'short': INPUTS[k]['short'][0],
                'shortEn': INPUTS[k]['short'][1], 'from': rec[k]['from'], 'rows': rec[k]['rows'],
                'bytes': rec[k]['bytes'], 'sha256': rec[k]['sha256'], 'readOn': rec[k]['readOn']} for k in INPUTS]
    series = json.loads(json.dumps(SERIES))
    series['centres-opened']['asOf'] = report['centres']['asOf']
    series['centres-opened']['end'] = str(report['centres']['asOf'])[:4]
    pm = report['permits']
    series['allocations'].update({'start': str(pm['first']), 'end': str(pm['last'])})
    for i, words in enumerate((f"ไม่นับ {pm['sharedOut']:,} ระเบียนทั่วประเทศที่อยู่ ณ จุดเดียวกับระเบียนอื่นเกิน {SHARED_MAX} ระเบียน เพราะจุดเช่นนั้นอาจแทนพื้นที่ ไม่ใช่ที่ตั้งโครงการ · แหล่งไม่มีวันที่ของคำขอของระเบียนในกรุงเทพฯ ({pm['bangkokNoDate']:,} ระเบียน) จึงไม่อยู่ในกราฟ",
                               f"Leaves out the {pm['sharedOut']:,} records nationwide whose point holds more than {SHARED_MAX} records, as such a point may stand for an area rather than an estate · the source has no request date for the records in Bangkok ({pm['bangkokNoDate']:,}), so they are not in the chart")):
        series['allocations']['define'][i] += ' · ' + words
    m = {'schema': SCHEMA + '#meta', 'target': kind, 'builtOn': max(s['readOn'] for s in sources),
         'series': series, 'latest': LATEST, 'sources': sources, 'placed': report, 'scopes': scopes,
         'bangkok': ['แหล่งนักเรียนไม่มีโรงเรียนในกรุงเทพฯ ส่วนที่อยู่ในกรุงเทพฯ จึงไม่มีตัวเลขนักเรียน ไม่ใช่ศูนย์',
                     'The student source has no school in Bangkok: the part in Bangkok has no student figure, not zero'],
         'method': ['รวมเองจากรายสถานที่ จับคู่ด้วยรหัส แต่ละค่าบอกจำนวนแห่งที่มีตัวเลข แห่งที่ไม่มีตัวเลขไม่นับเป็นศูนย์ ไม่บวกข้ามย่านหรือวง',
                    'Added up from each place, matched by id; each value says how many places have a figure, a place without one is not read as 0, and nothing is summed across outlines or rings']}
    if kind == 'neighbourhood':
        m['boundary'] = ['ขอบย่านของทะเบียนย่านกลาง จุดบนเส้นขอบนับด้วย', 'The neighbourhood outline of the central register; a point on the line counts']
    else:
        m.update({'radii': list(RADII), 'defaultRadius': 3000, 'shards': SHARDS,
                  'hash': 'FNV-1a 32-bit of the UTF-8 venue id modulo shards, two digits (js/details.js shardOf)',
                  'boundary': ['วงรัศมีจากจุดของศูนย์ ระยะเส้นตรง ไม่ใช่ระยะเดินหรือขับรถ ไม่นับศูนย์นี้เอง',
                               "A circle around the center's point, straight-line distance, not walking or driving; the center itself is not counted"]})
    return m


def build():
    kind = target()
    pts, report = points()
    files = {}
    if kind == 'neighbourhood':
        scopes, check = neighbourhoods(pts)
        report['check'] = check
        files['data/places/meta.json'] = text(meta_of(kind, report, len(scopes)))
        return kind, files, scopes
    scopes, check = venues(pts)
    report['check'] = check
    files['data/place-history/meta.json'] = text(meta_of(kind, report, len(scopes)))
    shards = collections.defaultdict(dict)
    for vid in sorted(scopes):
        shards[shard_of(vid)][vid] = {'rings': scopes[vid]}
    for s in range(SHARDS):
        files[f'data/place-history/{s:02d}.json'] = text({'schema': SCHEMA, 'shard': f'{s:02d}', 'venues': shards.get(s, {})})
    return kind, files, scopes


def write(path, body):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)


def later(path, on):
    """(0.23.0) Neighbourhoods a release adds between two rounds: their histories are counted with everyone's in the next full
    round, so the page says «not yet» for them, never that no place was found."""
    ids = sorted(set(open(path, encoding='utf-8').read().split()))
    geo = {f['properties']['id']: shape(f['geometry']) for f in load(os.path.join(ROOT, 'data', 'boundaries.geojson'))['features']}
    bk = bangkok()
    for i in ids:
        s = geo[i]
        write(f'data/places/{i}.json', text({'bkk': 'all' if bk.covers(s) else 'part' if bk.intersects(s) else 'none', 'later': True}))
    meta = load(os.path.join(ROOT, 'data', 'places', 'meta.json'))
    meta['later'] = {'on': on, 'neighbourhoods': len(ids)}
    write('data/places/meta.json', text(meta))
    print(f'{len(ids)} neighbourhoods marked «not yet»: run scripts/pack-hoods.py --add next')


def main(argv):
    if argv[:1] == ['--later'] and len(argv) == 3:
        later(argv[1], argv[2])
        return
    if argv[:1] == ['--snapshot']:
        snapshot(argv[1:])
        return
    kind, files, scopes = build()
    if '--check' in argv:
        bad = [p for p, body in files.items() if not os.path.exists(os.path.join(ROOT, p)) or open(os.path.join(ROOT, p), encoding='utf-8').read() != body]
        if kind == 'neighbourhood':
            for i, e in scopes.items():
                pack = os.path.join(ROOT, 'data', 'hood', f'{i}.json')
                if not os.path.exists(pack) or load(pack).get('places') != e:
                    bad.append(f'data/hood/{i}.json places')
        if bad:
            sys.exit(f'{len(bad)} files differ, e.g. {bad[:3]}')
        print(f'place history: {len(files)} files and {len(scopes)} scopes rebuilt byte for byte')
        return
    for p, body in files.items():
        write(p, body)
    if kind == 'neighbourhood':
        for i, e in scopes.items():
            write(f'data/places/{i}.json', text(e))
        print(f'wrote {len(scopes)} neighbourhood files in data/places: run scripts/pack-hoods.py next')
    meta = json.loads(files[next(iter(files))])
    print(json.dumps(meta['placed'], ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1:])
