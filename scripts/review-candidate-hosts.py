#!/usr/bin/env python3
"""Review the host links of research datasets: accept a candidate only on evidence, and re-read the links already made.

Research carefully, link to the right shopping centre, never guess: the rule set at the owner's request on 4 Nov 2026.
`review` decides on a row whose sheet names a candidate registry venue without confirming it (or whose confirmation is this
review's own earlier result, status candidate_confirmed_by_citymeter_review); `HostIndex.contradiction` re-reads a link that
stands. scripts/link-research-tenants.py uses both at every build, scripts/refresh-tenant-receipt.py the second whenever the
venue core changes.

A candidate row is accepted only when every check below holds; otherwise it stays a candidate and the review log says why.
  1. The dataset's own vocabulary says the row is a current listing in approved scope that counts (adapter `require`).
  2. Official source: the row's source URL is on the brand's own domain (its brands-tab URLs or a brand-name token in
     the host name) or on a registry venue's own website (the host's directory); campaign pages, directories and
     aggregators are not official.
  3. Host label: the branch label the source publishes (store_name and venue — never the street address) contains a
     name of the candidate venue — its registry Thai or English name or alias, or a name the registry crosswalk (R04)
     resolved to it by identity — and every other venue named in that label is the candidate itself, its parent, its
     child or a sibling component. The longest name found decides: a name that is only a piece of a longer registry name
     names the longer one (“Chatuchak Weekend Market” is not “Weekend Market”). A Latin name starts where a word of the
     label starts (“A Square” is not in “Nana Square”). Chain words alone (Central, Lotus's, Big C, Market Place …) are
     never a host name. A label that places the shop before, near, opposite or outside the host (“ก่อนถึงเซ็นทรัลบางนา”)
     names a landmark, not the place, and stays a candidate.
  4. A name many places could share — a market's, or one of common words only (COMMON_WORDS) — must stand alone in its part
     of the label: the registry may not know the longer name yet. Chatuchak Weekend Market entered the registry sixteen
     days after seven of its shops had been read as “Weekend Market” in Krabi.
  5. Province: when the row states a province it is the candidate's province. A stated province this script cannot read
     is not an agreement: the row stays a candidate. Where the name alone does not settle the place (check 4, or a Latin
     name that ends inside a longer word: “Central Udon” in “Central Udonthani”) the province must be stated and agree,
     or the row's own point must be at the venue.
  6. Point: when the row has its own point it lies within FAR_M of the venue point or inside the venue's host building
     footprint (+ FOOTPRINT_BUFFER_M).
Nothing is fuzzy-matched. Names are compared after one fixed normalisation (case, spaces, punctuation, the operators'
documented renamings in FOLD, Thai silent letters); CURATED_ALIASES adds official names with their public source. A
misspelt or differently named host stays a candidate (listed for the research team).
"""
import csv
import collections
import json
import math
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlparse

FAR_M = 300
FOOTPRINT_BUFFER_M = 50
MIN_ALIAS = 6

# Folding applied to labels and names alike; only words that never identify a place, and the operators' own renamings:
# Central Pattana dropped “Plaza” and “Festival” from its mall names (Central Pattaya was CentralFestival Pattaya Beach,
# Central Chiang Mai Airport was CentralPlaza Chiang Mai Airport — en.wikipedia.org/wiki/Central_Pattaya,
# /wiki/Central_Chiangmai_Airport); The Mall Group renamed The Mall to The Mall Life Store (IADS member news, May 2023).
FOLD = (('เมกะ', 'เมกา'), ('centralplaza', 'central'), ('centralfestival', 'central'), ('เซ็นทรัลพลาซ่า', 'เซ็นทรัล'),
        ('เซ็นทรัลพลาซา', 'เซ็นทรัล'), ('เซ็นทรัลเฟสติวัล', 'เซ็นทรัล'), ('ไลฟ์สไตล์', ''), ('lifestyle', ''), ('ไลฟ์สโตร์', ''),
        ('lifestore', ''), ('ศูนย์การค้า', ''), ('ห้างสรรพสินค้า', ''), ('shoppingcenter', ''), ('shoppingcentre', ''),
        ('shoppingmall', ''), ('สาขา', ''), ('branch', ''), ('จังหวัด', ''), ('อำเภอ', ''))
# The Rama roads are written with Roman or Arabic numerals (“Lotus's Rama III” is Lotus's Rama 3, never Rama II).
FOLD += (('ramaiii', 'rama3'), ('ramaii', 'rama2'), ('ramaiv', 'rama4'), ('ramavi', 'rama6'), ('ramaix', 'rama9'))
# A consonant under the Thai silent mark (การันต์) is written or left out freely in transliterated names
# (เวสต์เกต · เวสท์เกต · เวสเกต); it is dropped from labels and names alike.
SILENT = re.compile('[ก-ฮ]์')


DROPPED = "\\s\u200b'’\"`.,·\\-–—/()&@:;|!+#_*\\[\\]{}<>"


def norm(value):
    text = unicodedata.normalize('NFKC', str(value or '')).lower()
    text = re.sub(f'[{DROPPED}]+', '', text)
    for a, b in FOLD:
        text = text.replace(a, b)
    return SILENT.sub('', text)


def marked(value):
    """norm(value) and, for each of its characters, whether a word of the label starts there as the source writes it.

    A Latin word starts after a space, punctuation, a digit or a Thai letter, or where lower case turns to upper
    (“CentralWorld”, “Terminal21”); an apostrophe does not end a word (“Lotus's”). Thai writes no space between words, so
    a Thai character may always start a name."""
    letters, starts, kind, last = [], [], ' ', ' '
    for ch in unicodedata.normalize('NFKC', str(value or '')):
        if re.match(f'[{DROPPED}]', ch):
            if ch not in "'’`":
                kind = last = ' '
            continue
        now = 'latin' if ch.isalpha() and ch < '\u0250' else 'digit' if ch.isdigit() else 'other'
        start = now == 'other' or now != kind or (last.islower() and ch.isupper())
        for n, low in enumerate(ch.lower()):
            letters.append(low)
            starts.append(start and n == 0)
        kind, last = now, ch
    for a, b in FOLD:
        at = ''.join(letters).find(a)
        while at >= 0:
            letters[at:at + len(a)] = list(b)
            starts[at:at + len(a)] = starts[at:at + len(b)]
            at = ''.join(letters).find(a, at + len(b))
    for m in reversed(list(SILENT.finditer(''.join(letters)))):
        del letters[m.start():m.end()], starts[m.start():m.end()]
    return ''.join(letters), starts


# A label that places the shop before, near, opposite, beside, behind or outside the host uses the host as a landmark.
NEAR_HOST = tuple(sorted({norm(x) for x in (
    'ก่อนถึง', 'ใกล้', 'ใกล้กับ', 'ตรงข้าม', 'ฝั่งตรงข้าม', 'ข้าง', 'ข้างๆ', 'เยื้อง', 'หลัง', 'ถัดจาก', 'ติดกับ', 'หน้า', 'นอก',
    'near', 'nearby', 'opposite', 'oppositeto', 'nextto', 'behind', 'infrontof', 'across', 'acrossfrom', 'beside',
    'adjacentto', 'outside', 'closeto')}, key=len, reverse=True))

# Official names of a registry venue that its registry record does not carry, each with its public source (checked
# 4 Nov 2026). Location-qualified names only; a bare chain or area name never becomes an alias.
CURATED_ALIASES = (
    ('ฟิวเจอร์พาร์ค รังสิต', 'SC-007290', 'Future Park Rangsit (ฟิวเจอร์พาร์ค รังสิต), Thanyaburi, Pathum Thani — en.wikipedia.org/wiki/Future_Park_Rangsit; the registry venue is “Future Park & Zpell”, Pathum Thani'),
    ('Future Park Rangsit', 'SC-007290', 'same source'),
    ('101 The Third Place', 'SC-001440', '101 Third Place stands in True Digital Park, near Sukhumvit 101 — marketeeronline.co/archives/99901 (4 Apr 2019), read 25 Dec 2026; the registry\'s The Third Place (SC-C1965) is another centre, in Watthana'),
    ('101 เดอะเทิร์ดเพลส', 'SC-001440', 'same source'),
    ('วัน-โอ-วัน เดอะเทิร์ดเพลส', 'SC-001440', 'same source'),
    ('ซีคอนสแควร์ บางแค', 'SC-001469', 'two shops whose own locators call the centre so have their point 0 and 42 m from the registry point of ซีคอน บางแค, read 25 Dec 2026'),
    ('Lotus\'s Rama 3', 'SC-SM-04356', 'the registry\'s Thai name โลตัส พระราม 3; its English name reads Lotus\'s Ratchada Rama III'),
)


# A chain or generic word names many places; it is never a host name on its own.
GENERIC = {norm(x) for x in (
    'central', 'เซ็นทรัล', 'robinson', 'โรบินสัน', 'bigc', 'บิ๊กซี', 'bigcextra', 'lotuss', 'lotus', 'โลตัส', 'tops', 'ท็อปส์',
    'themall', 'เดอะมอลล์', 'makro', 'แม็คโคร', 'homepro', 'โฮมโปร', 'ptt', 'shell', 'esso', 'bangchak', 'บางจาก', 'ตลาด', 'market',
    'mall', 'plaza', 'พลาซ่า', 'departmentstore', 'outlet', 'premiumoutlet', 'mega', 'เมกา', 'icon', 'siam', 'สยาม',
    'centralfestival', 'gateway', 'communitymall', 'shoppingcenter', 'ศูนย์การค้า')}
# The registry carries these as one venue's short name, but they are the first words of many others' (Robinson Suphanburi,
# Market Place Pattaya, Little Walk Bangna, Premium Outlet Ayutthaya). In the labels of the fifteen sheets of 25 Dec 2026 they
# stood in another venue's label every time. Such a name points to its venue only together with the shop's own point.
CHAIN_NAMES = {norm(x) for x in ('robinsons', 'marketplace', 'มาร์เก็ตเพลส', 'littlewalk', 'ลิตเติ้ลวอล์ค', 'พรีเมี่ยมเอาท์เล็ท')}

# Words that say what kind of place it is, never which one. A name of such words only (“Weekend Market”, “Floating Market”,
# “Design Village”, “Green Park”) may be a piece of a longer name the registry does not know.
COMMON_WORDS = frozenset('''
a airport and arcade art at auction avenue bay bazaar beach big boat bus campus car center centre city community corner court
design day district evening family farm festival first flea flower floating food fresh friday fruit garden gardens global grand
green happy harbor harbour hill hills home hospital hotel hub in international junction lake land life lifestyle local mall market
markets modern morning new night of office old on one organic outlet park people pier place plaza point port premium
retail river riverfront riverside road saturday second shop shopping shops space square station store street sunday super
terminal the third time today tower town university valley view village walk walking weekend world zone
'''.split())
# What a label may write beside a name that stands alone: the shop, its counter, its floor and unit.
SHOP_WORDS = re.compile(r'(?:shop|store|counter|kiosk|branch|communitymall|mall|floor|level|room|unit|zone|สาขา|ร้าน|เคาน์เตอ|เคาเตอ|ชั้น|ห้อง|โซน|\d+|st|nd|rd|th|fl|[bfglm])*')
PART = re.compile(r'\s+-\s+|[–—|·,:;()\[\]\n]+')

# Hosts of campaign pages, business directories, social profiles and maps: not an official source of a branch.
# Shopping-centre operators' own directories (the host's official source for its tenants).
HOST_OPERATOR_DOMAINS = {'mcardmall.com', 'centralpattana.co.th', 'dg-directory-physical.cpn.co.th', 'cpn.co.th', 'onesiam.com', 'siampiwat.com'}
AGGREGATORS = {'wontech-asia.com', 'dataforthai.com', 'choose-zero.com', 'facebook.com', 'm.facebook.com', 'instagram.com', 'line.me',
               'lin.ee', 'google.com', 'goo.gl', 'maps.app.goo.gl', 'wongnai.com', 'tripadvisor.com', 'tiktok.com', 'youtube.com',
               'shopee.co.th', 'lazada.co.th', 'pantip.com', 'thaipr.net', 'setlink.set.or.th', 'lssmedia.setlink.set.or.th'}


def domain(url):
    host = (urlparse(str(url or '')).netloc or '').lower().split(':')[0]
    return host[4:] if host.startswith('www.') else host


def distance_m(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371008.8 * math.asin(math.sqrt(h))


def number(value):
    try:
        x = float(value)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def split_ids(value):
    return [x.strip() for x in re.split(r'[|;,\s]+', str(value or '')) if x.strip()]


def common_name(name):
    """True when a Latin name is made of COMMON_WORDS only (“Weekend Market”, “The Green Park”); a number tells places apart
    (“101 The Third Place”)."""
    words = re.findall(r'[a-z]+', unicodedata.normalize('NFKC', str(name or '')).lower().replace("'s", ''))
    return bool(words) and not re.search('[ก-๙0-9]', str(name)) and all(w in COMMON_WORDS for w in words)


class HostIndex:
    """Names of registry venues: registry names and aliases, curated names, identity-resolved crosswalk names. A label another
    sheet linked to a venue is not a name of it: since 25 Dec 2026 the sheets carry this review's own results."""

    def __init__(self, venues, buildings=None):
        self.venues = venues
        self.alias = collections.defaultdict(set)
        self.sources = collections.defaultdict(set)
        self.shared = set()                                     # (name, venue): a name many places could share (check 4)
        self.words = collections.defaultdict(set)               # venue → the words of its own names, district and province
        self.footprints = collections.defaultdict(list)
        for f in (buildings or {}).get('features', []):
            for vid in f.get('properties', {}).get('venue_ids') or []:
                self.footprints[vid].append(f['geometry'])
        self.automaton = None
        for vid, r in venues.items():
            for name in [r.get('name'), r.get('nameEn'), *(r.get('aliases') or [])]:
                self.add(name, vid, 'registry')
            for name in (r.get('name'), r.get('nameEn'), *(r.get('aliases') or []), r.get('addrDistrict'), r.get('addrProvince')):
                self.words[vid].update({norm(w) for w in re.split(r'[\s/()·|,-]+', str(name or ''))} - {''})
        for name, vid, _source in CURATED_ALIASES:
            self.add(name, vid, 'curated')
        self.host_domains = {domain(r.get('website')) for r in venues.values() if r.get('website')} - {''}

    def add(self, name, vid, source):
        if vid not in self.venues:
            return
        # A fuel station's Thai name is “สาขา<road>”: a road, not a place name.
        if self.venues[vid].get('group') == 'fuel' and re.match(r'^\s*สาขา', str(name or '')):
            return
        key = norm(name)
        if len(key) < MIN_ALIAS or key in GENERIC:
            return
        self.alias[key].add(vid)
        self.sources[(key, vid)].add(source)
        if self.venues[vid].get('group') == 'market' or common_name(name):
            self.shared.add((key, vid))
        self.automaton = None

    def add_crosswalk(self, rows):
        """R04 rows whose link status says the identity was resolved (by native or external id) to one venue."""
        for r in rows:
            ids = split_ids(r.get('common_retail_venue_ids'))
            if len(ids) == 1 and (r.get('common_retail_venue_link_status') or '').startswith('identity_resolved'):
                for name in (r.get('source_venue_name'), r.get('source_name_th')):
                    self.add(name, ids[0], 'crosswalk')

    def _build(self):
        import ahocorasick
        a = ahocorasick.Automaton()
        for key, vids in self.alias.items():
            a.add_word(key, (key, frozenset(vids)))
        a.make_automaton()
        self.automaton = a

    def kin(self, a, b):
        if a == b:
            return True
        pa, pb = self.venues.get(a, {}).get('parentId'), self.venues.get(b, {}).get('parentId')
        return pa == b or pb == a or bool(pa and pa == pb)

    def found(self, label):
        """The registry names in a label: (start, end, name, venues, whole); `whole` is False where a Latin name ends inside a
        longer word (“Central Udon” in “Central Udonthani”). A Latin name counts only where a word of the label starts
        (“A Square” is not in “Nana Square”), and a number is never cut (“Rama 2” is not in “Rama 20”)."""
        if self.automaton is None:
            self._build()
        text, starts = marked(label)
        hits = []
        for end, (key, vids) in (self.automaton.iter(text) if text and self.alias else ()):
            at, whole = end - len(key) + 1, end + 1 == len(text) or starts[end + 1]
            if starts[at] and (whole or not key[-1].isdigit()):
                hits.append((at, end, key, vids, whole))
        return text, hits

    @staticmethod
    def longest(hits):
        """The names that are not a piece of a longer name found at the same spot."""
        return [h for h in hits if not any(o[0] <= h[0] and o[1] >= h[1] and (o[1] - o[0]) > (h[1] - h[0]) for o in hits)]

    def names_other(self, label, hits, vid):
        """The venues other than `vid` (and its kin) that a label names for certain. A chain's first words, or a name of
        common words with more words around it (“The Central” in “The Central Embassy”), say nothing about another place."""
        out = set()
        for _, _, key, vids, _ in self.longest(hits):
            if key in CHAIN_NAMES or any(self.kin(v, vid) for v in vids):
                continue
            out |= {v for v in vids if (key, v) not in self.shared or self.stands_alone(label, key, v)}
        return out

    def close(self, a, b):
        """Two venues whose reference points lie within FAR_M of each other."""
        va, vb = self.venues.get(a) or {}, self.venues.get(b) or {}
        return None not in (va.get('lat'), vb.get('lat')) and distance_m((va['lat'], va['lon']), (vb['lat'], vb['lon'])) <= FAR_M

    def resolve(self, label, candidate):
        """('named', name) when the label names the candidate and no unrelated venue; else (reason, detail)."""
        text, hits = self.found(label)
        others = self.names_other(label, hits, candidate)
        own = [h for h in hits if candidate in h[3]]
        if not own:
            return ('label_names_another_venue', ' '.join(sorted(others)[:3])) if others else ('no_registry_host_name_in_label', '')
        if others:
            return 'label_also_names_another_venue', ' '.join(sorted(others)[:3])
        best = max(own, key=lambda h: h[1] - h[0])
        before = text[:best[0]]
        near = next((m for m in NEAR_HOST if before.endswith(m)), None)
        if near:
            return 'label_places_shop_beside_host', near
        return 'named', best[2]

    def unsettled(self, label, candidate, brand=''):
        """Why a label that names the candidate does not settle the place on its own ('' when it does): checks 4 and 5."""
        _, hits = self.found(label)
        _, _, key, _, whole = max((h for h in hits if candidate in h[3]), key=lambda h: h[1] - h[0])
        if key in CHAIN_NAMES:
            return 'chain_name_only'
        if (key, candidate) in self.shared:
            return 'shared_name' if self.stands_alone(label, key, candidate, brand) else 'part_of_a_longer_name'
        return '' if whole else 'name_ends_inside_a_word'

    def stands_alone(self, label, key, vid, brand=''):
        """True when a part of the label is the name and nothing else but the brand, words of the venue's own record (its other
        names, its district, its province) and words for a shop, a floor or a unit."""
        known = {norm(w) for w in re.split(r'[\s/()·|,-]+', str(brand or ''))} | {norm(brand)} | self.words[vid]
        known = sorted((w for w in known if len(w) > 1), key=len, reverse=True)
        for part in PART.split(unicodedata.normalize('NFKC', str(label or ''))):
            text = norm(part)
            if key not in text:
                continue
            rest = [text[:text.index(key)], text[text.index(key) + len(key):]]
            for word in known:
                rest = [r.replace(word, '') for r in rest]
            if all(SHOP_WORDS.fullmatch(r) for r in rest):
                return True
        return False

    def contradiction(self, row, vid, model_js):
        """What speaks against a link that stands ('' when nothing does): the other venues the published label names, or the
        province the row states. Used on links the sheets confirmed and on published items; it never makes a link.

        A link stands when the row's own point is at the venue, or when the label names the venue by the longest name found,
        or names a parent, a child, a sibling or a venue within FAR_M of it. It does not stand when the venue's name is only a
        piece of another venue's longer name, or when the label names only another place."""
        ok, metres = self.point_check((number(row.get('latitude')), number(row.get('longitude'))), vid)
        if ok and metres is not None:
            return ''
        for label in (row.get('store_name'), row.get('venue')):
            _, hits = self.found(label)
            if any(self.kin(v, vid) for h in self.longest(hits) for v in h[3]):
                return ''
            others = self.names_other(label, hits, vid)
            if any(self.close(v, vid) for v in others):
                return ''
            if others:
                return ' '.join(sorted(others)[:3])
        code, here = province_code(row.get('province'), model_js), venue_province(self.venues.get(vid) or {}, model_js)
        return f'province {code}' if code and here and code != here else ''

    def published_contradiction(self, item, vid, model_js):
        """contradiction() read from what a published item itself shows (no sheet needed): the other places its label names;
        '' when there is none, or when the item says that the shop's own point settled the venue (identityNote)."""
        if str(item.get('identityNote') or '').startswith('own point'):
            return ''
        return self.contradiction({'store_name': item.get('sourceStoreName') or item.get('name')}, vid, model_js)

    def point_check(self, own, vid):
        """(ok, metres to the venue point); inside the host footprint counts as ok whatever the distance."""
        v = self.venues.get(vid) or {}
        if None in own or v.get('lat') is None:
            return True, None
        d = distance_m(own, (v['lat'], v['lon']))
        if d <= FAR_M:
            return True, round(d)
        from shapely.geometry import Point, shape
        pt = Point(own[1], own[0])
        buffer_deg = FOOTPRINT_BUFFER_M / 111_320
        for g in self.footprints.get(vid, []):
            if shape(g).buffer(buffer_deg).covers(pt):
                return True, round(d)
        return False, round(d)


def official_source(url, brand_domains, host_domains, brand):
    """'brand' | 'host' when the URL is the brand's own or a registry venue's own website, else ''."""
    d = domain(url)
    if not d or d in AGGREGATORS or any(d.endswith('.' + a) for a in AGGREGATORS) or d.startswith(('investor.', 'ir.')):
        return ''    # a company's investor pages announce shops; they are not a list of them
    if d in brand_domains:
        return 'brand'
    if d in host_domains or d in HOST_OPERATOR_DOMAINS or any(d.endswith('.' + h) for h in HOST_OPERATOR_DOMAINS):
        return 'host'
    plain = unicodedata.normalize('NFKC', str(brand or '')).lower().split('/')[0]
    tokens = [t for t in re.split(r'[^a-z0-9]+', plain) if len(t) >= 4]
    whole = re.sub(r'[^a-z0-9]', '', plain)
    squashed = re.sub(r'[^a-z0-9]', '', d)
    if whole and whole == d.split('.')[0]:                  # a short name that is the whole site name (EVE, eve.co.th)
        return 'brand'
    if any(t in squashed for t in tokens if t not in ('clinic', 'beauty', 'thailand', 'store', 'shop', 'club', 'the', 'park', 'land', 'zone', 'service')):
        return 'brand'
    if len(whole) >= 4 and whole in squashed:
        return 'brand'
    return ''


def brand_domains(rows):
    """brand id → domains of the brand's own URLs in the brands tab (aggregators removed)."""
    out = collections.defaultdict(set)
    for r in rows:
        bid = (r.get('brand_id') or '').strip()
        for col in ('official_website', 'source_url', 'source_urls'):
            for url in re.findall(r'https?://[^\s|;,]+', r.get(col) or ''):
                d = domain(url)
                if d and d not in AGGREGATORS:
                    out[bid].add(d)
    return out


PROVINCES = None
# Other spellings of one province in the sources, compared without spaces, dots and hyphens; never a near match.
PROVINCE_SPELLINGS = {'กรุงเทพ': 'กรุงเทพมหานคร', 'กรุงเทพฯ': 'กรุงเทพมหานคร', 'กทม': 'กรุงเทพมหานคร', 'กรุงเทพมหานครฯ': 'กรุงเทพมหานคร',
                      'bkk': 'bangkok', 'krungthep': 'bangkok', 'krungthepmahanakhon': 'bangkok', 'bangkokmetropolis': 'bangkok',
                      'อยุธยา': 'พระนครศรีอยุธยา', 'ayutthaya': 'phranakhonsiayutthaya', 'ayuthaya': 'phranakhonsiayutthaya',
                      'สุราษฏร์ธานี': 'สุราษฎร์ธานี', 'bungkan': 'buengkan'}


def province_key(value):
    text = unicodedata.normalize('NFKC', str(value or '')).strip().lower()
    text = re.sub(r'^(จังหวัด|จ\.)\s*|\s+province$', '', text)
    text = re.sub(r"[\s.\-']", '', text).replace('nakorn', 'nakhon').replace('prakarn', 'prakan')
    return PROVINCE_SPELLINGS.get(text, text)


def province_code(name, model_js):
    """The page's code of a province written in Thai or English; None when the cell is empty or cannot be read."""
    global PROVINCES
    if PROVINCES is None:
        PROVINCES = {}
        for line in Path(model_js).read_text(encoding='utf-8').splitlines():
            m = re.search(r"code: '([A-Z]+)', dopa: '\d+', th: '([^']+)', en: '([^']+)'", line)
            if m:
                PROVINCES[province_key(m.group(2))] = PROVINCES[province_key(m.group(3))] = m.group(1)
    return PROVINCES.get(province_key(name))


def venue_province(venue, model_js):
    """The province code of a venue: its point's, or the one its registry row writes when it has no point."""
    return venue.get('provinceCode') or province_code(venue.get('addrProvince'), model_js)


def review(row, candidate, index, brand_dom, model_js, official_by_type=False):
    """(decision, reason, evidence) for one candidate row that already passed the dataset's own vocabulary.

    official_by_type: the dataset's own source_type already says the source is official (Beauty); otherwise the
    source URL must be the brand's or a host's own domain. The label is the published branch name (store_name); the
    sheet's `venue` column counts only when it is not a copy of the candidate's registry name (no circular match)."""
    if candidate not in index.venues:
        return 'kept_candidate', 'candidate_outside_public_registry', ''
    authority = 'brand' if official_by_type else official_source(
        row.get('source_url'), brand_dom.get((row.get('brand_id') or '').strip(), set()), index.host_domains, row.get('brand_name'))
    if not authority:
        return 'kept_candidate', 'source_not_official', domain(row.get('source_url'))
    label = row.get('store_name') or ''
    result, detail = index.resolve(label, candidate)
    v = index.venues[candidate]
    venue_label = row.get('venue') or ''
    if result == 'no_registry_host_name_in_label' and norm(venue_label) not in {norm(v.get('name')), norm(v.get('nameEn'))}:
        label = venue_label
        result, detail = index.resolve(label, candidate)
    if result != 'named':
        return 'kept_candidate', result, detail
    stated, prov, here = str(row.get('province') or '').strip(), province_code(row.get('province'), model_js), venue_province(v, model_js)
    if stated and not prov:
        return 'kept_candidate', 'province_not_readable', stated
    if prov and here and prov != here:
        return 'kept_candidate', 'province_differs', stated
    ok, metres = index.point_check((number(row.get('latitude')), number(row.get('longitude'))), candidate)
    if not ok:
        return 'kept_candidate', 'own_point_far_from_venue', f'{metres} m'
    why = index.unsettled(label, candidate, row.get('brand_name')) if metres is None else ''
    if why in ('part_of_a_longer_name', 'chain_name_only'):
        return 'kept_candidate', why, detail
    if why and not (prov and here):
        return 'kept_candidate', f'{why}_without_province_or_point', detail
    evidence = f'{authority} source · label “{detail}”' + (f' · point {metres} m' if metres is not None else ' · no own point')
    return 'accepted', 'official_label_unique_registry_name', evidence


def read_csv(path):
    csv.field_size_limit(10 ** 9)
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))
