#!/usr/bin/env node
/**
 * data/nearby-proxies.json — what five sibling demos say about the ground around each place, for the evidence cards
 * (Shopping Center 0.25.0 and Commercial District 0.19.0 · plan VP-07; this file is the same bytes in both).
 *
 *   node scripts/build-nearby-proxies.mjs --family <folder holding road, transit, landexpropriation, company and roadaccessibility> \
 *        [--admin ../administrativearea] [--built-on YYYY-MM-DD] [--check]
 *        [--places <file> --out <file>]   another page's places: {target, reach, places: [{id, polys | point, district}]}
 *                                          (Administrative Area's 7,954 units, by its own scripts/build-lens-cards.mjs)
 *
 * At the owner's request of 25 Dec 2026 (11:40 and again 13:55: use proxies from every dataset we hold, to the full).
 * Read from each sibling's own published files at a named commit, with the sibling's own code where it has a rule:
 *   road    — CityMETER Road: the agencies' counts by highway section (Department of Highways, 2025, motorcycles outside
 *             the total) and by rural road (Department of Rural Roads, fiscal 2027 table, motorcycles inside the total),
 *             and Bangkok's own surveys at 881 places (07:00–19:00, one day a place; the latest since 2023). Estimated traffic is never read. The change is the mean of 2024–2025
 *             against the mean of 2018–2019 (before Covid) at the same counting point, from CityMETER Land Expropriation's
 *             highway series (its 2025 counts are Road's).
 *   rail    — CityMETER Transit: stations of lines being built, with the project's own progress and what its sources
 *             state about the end (js/pipeline.js there: a target, an expectation or a contract's end, never an opening).
 *   zone    — CityMETER Land Expropriation: decrees whose term has not run out, by the drafted line and its margin
 *             (js/ahead.js there: inside · edge · near), and the new roads being built with the day to count on.
 *   firms   — CityMETER Company: a district's registrations and dissolutions, latest 12 months against the 12 before, and
 *             its establishments in the VAT register per 1,000 registered people (Administrative Area's civil register) with
 *             the mid-rank level among all districts of the country.
 *   access  — CityMETER Road Accessibility: how much of the 3 km circle round the place can drive to it in 3 km or less, on the
 *             roads of OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) and in the directions the source states; and what
 *             it would be with every street two-way. A centre is read with the demo's own code (js/place.js there: its cell of
 *             about 380 m, or the nearest road that can be entered); an outline takes the middle of its cells with a road, the
 *             way the demo reads an area (nearest rank), and one too small to hold the centre of a cell the middle of the cells
 *             under its own squares of about 143 m with a road, or, without a square of its own, the reading of the point in
 *             its middle. A model of distance, never of travel time.
 * A centre is measured from its point, a neighbourhood from its outline; distances are straight lines in metres. A place
 * without a match has no entry of that kind: it says that none was found in these files, never that there is none.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d = '') => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FAMILY = path.resolve(opt('--family', path.join(ROOT, '../family')));
const ADMIN = path.resolve(ROOT, opt('--admin', '../administrativearea'));
const GIVEN = opt('--places') ? JSON.parse(fs.readFileSync(path.resolve(opt('--places')), 'utf8')) : null;
const OUT = opt('--out') ? path.resolve(opt('--out')) : path.join(ROOT, 'data/nearby-proxies.json');
if (GIVEN && !opt('--out')) throw new Error('--places needs --out: another page’s places never replace this page’s file');
const prior = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const BUILT = opt('--built-on') || prior?.builtOn || new Date().toISOString().slice(0, 10);

const VENUES = !GIVEN && fs.existsSync(path.join(ROOT, 'data/venues.json'));
/** Metres: from the centre's point, or from the neighbourhood's outline (0 = inside it). */
const REACH = GIVEN ? GIVEN.reach : VENUES ? {road: 500, junction: 500, rail: 1000, zone: 200, coming: 5000} : {road: 200, junction: 200, rail: 1000, zone: 200, coming: 5000};
const HIGH_ROAD = 30000, BUSY_ROAD = 10000;     // vehicles a day: Road's top level, and the least a change is read from
const MAX_ROADS = 3;

const sources = {};
const head = dir => execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const read = (repo, rel, key) => {
  const file = path.join(FAMILY, repo, rel), b = fs.readFileSync(file);
  sources[key || `${repo}:${rel}`] = {repo: `montri-th/${repo}`, commit: head(path.join(FAMILY, repo)), file: rel, sha256: crypto.createHash('sha256').update(b).digest('hex')};
  return JSON.parse(b);
};
const sibling = (repo, rel) => import(pathToFileURL(path.join(FAMILY, repo, rel)).href);

/* ---------- places ---------- */
const local = JSON.parse;
const readLocal = f => local(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let places;
if (GIVEN) places = GIVEN.places.map(p => ({...p}));
else if (VENUES) {
  const {inLocaleSet} = await import('../js/venue-locale.js');
  places = readLocal('data/venues.json').rows.filter(r => inLocaleSet(r) && r.located).map(r => ({id: r.id, point: [r.lon, r.lat], district: r.districtCode || null, province: r.provinceCode}));
} else {
  const hd = readLocal('data/hood-districts.json');
  places = readLocal('data/boundaries.geojson').features.map(f => {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, at = hd.map[f.properties.id];
    return {id: f.properties.id, polys, district: at ? at.split('/').pop() : null, province: at ? at.split('/')[0] : null};
  });
}

/* ---------- distances (local metres around each place) ---------- */
const DEG = 110574;
const boxOf = pts => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const pointSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const meets = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const inRing = (p, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const inPolys = (p, polys) => polys.some(([outer, ...holes]) => inRing(p, outer) && !holes.some(h => inRing(p, h)));
for (const p of places) {
  const box = p.point ? [...p.point, ...p.point] : boxOf(p.polys.flat(2));
  const c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], k = Math.cos((c[1] * Math.PI) / 180) * 111320;
  p.box = box; p.k = k;
  p.xy = ([x, y]) => [(x - c[0]) * k, (y - c[1]) * DEG];
  p.shape = p.point ? null : p.polys.map(poly => poly.map(r => r.map(p.xy)));
  p.at = p.point ? p.xy(p.point) : null;
}
const nearBox = (p, box, reach) => box[0] - reach / p.k <= p.box[2] && box[2] + reach / p.k >= p.box[0] && box[1] - reach / DEG <= p.box[3] && box[3] + reach / DEG >= p.box[1];
/** Metres from the place to a path ([lng, lat] points); 0 when the path enters a neighbourhood. */
function toPath(p, pts) {
  const q = pts.map(p.xy);
  let best = Infinity;
  if (p.at) { for (let i = 1; i < q.length; i++) best = Math.min(best, pointSeg(p.at, q[i - 1], q[i])); return q.length === 1 ? Math.hypot(q[0][0] - p.at[0], q[0][1] - p.at[1]) : best; }
  if (q.some(x => inPolys(x, p.shape))) return 0;
  for (const ring of p.shape.flat()) for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i];
    if (q.length === 1) { best = Math.min(best, pointSeg(q[0], a, b)); continue; }
    for (let j = 1; j < q.length; j++) {
      const c = q[j - 1], d = q[j];
      if (meets(a, b, c, d)) return 0;
      best = Math.min(best, pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b));
    }
  }
  return best;
}
/** {inside, edge}: whether the place meets a drafted zone, and metres to the zone's nearest outline. */
function toZone(p, areas, lines) {
  let edge = Infinity;
  for (const path_ of [...areas.flat(), ...lines]) edge = Math.min(edge, toPath(p, path_));
  const q = areas.map(poly => poly.map(r => r.map(p.xy)));
  const inside = p.at ? inPolys(p.at, q) : edge === 0 || inPolys(p.shape[0][0][0], q);
  return {inside, edge: inside && !p.at ? 0 : edge};
}

const out = Object.fromEntries(places.map(p => [p.id, {}]));

/* ---------- roads: the agencies' counts near the place ---------- */
const {decodePolyline} = await sibling('landexpropriation', 'js/polyline.js');
const road = read('road', 'data/road.json', 'road');
const highways = read('landexpropriation', 'data/highways.json', 'highways');
const history = new Map(highways.rows.map(r => [`${r[0]}|${r[1]}`, r[5]]));
const BASE_YEARS = [2018, 2019], LAST_YEARS = [2024, 2025], last = highways.meta.years.length - 1;
if (highways.meta.years[last] !== LAST_YEARS[1] || road.meta.series.doh.year !== LAST_YEARS[1] + 543) throw new Error('highway counts: another year');
/** [mean of the base years, mean of the last years], or null when one of the four was not counted. */
const meansOf = c => { const v = ys => ys.map(y => c?.[highways.meta.years.indexOf(y)]); const a = v(BASE_YEARS), b = v(LAST_YEARS); return [...a, ...b].every(x => x > 0) ? [(a[0] + a[1]) / 2, (b[0] + b[1]) / 2] : null; };
const changes = highways.rows.map(r => meansOf(r[5])).filter(Boolean).map(([a, b]) => b / a).sort((a, b) => a - b);
const quant = q => changes[Math.min(changes.length - 1, Math.floor(q * changes.length))];
const FIFTH = {top: quant(0.8), bottom: quant(0.2)};
const linesOf = file => new Map(read('road', `data/${file}`, file).rows.map(([row, enc]) => [row, enc.map(s => decodePolyline(s, 5))]));
// a count names its section by id (its `row` is the sheet's row, not a place in sections.rows)
const fields = road.sections.fields, sectionAt = new Map(road.sections.rows.map((r, i) => [r[fields.indexOf('id')], i]));
const roads = [];
for (const [agency, file] of [['doh', 'lines-doh.json'], ['drr', 'lines-drr.json']]) {
  const lines = linesOf(file), best = new Map();
  for (const t of road.traffic[agency]) {
    const rows = (t.ids || [t.id]).map(id => sectionAt.get(id)).filter(i => i != null);
    if (agency === 'doh' && rows.some(i => String(road.sections.rows[i][fields.indexOf('r')]) !== t.r)) throw new Error(`road: ${t.id} is another route`);
    const paths = rows.flatMap(i => lines.get(i) || []);
    if (!paths.length || t.m === 'n' || t.m === 'o') continue;
    const key = agency === 'doh' ? `${t.r}|${t.s}` : t.r, have = best.get(key);
    if (have && have.v >= t.v) { if (agency === 'drr') have.paths.push(...paths); continue; }
    best.set(key, {a: agency, r: t.r, s: t.s || '', n: t.n || '', v: t.v, paths: have && agency === 'drr' ? [...have.paths, ...paths] : paths});
  }
  for (const x of best.values()) {
    const c = agency === 'doh' ? history.get(`${x.r}|${x.s}`) : null, means = c && c[last] === x.v ? meansOf(c) : null;
    if (means) x.b = means.map(Math.round);
    x.box = boxOf(x.paths.flat());
    roads.push(x);
  }
}
const usedRoads = [];
const roadAt = x => { x.i ??= usedRoads.push({a: x.a, r: x.r, s: x.s, n: x.n, v: x.v, ...(x.b ? {b: x.b} : {})}) - 1; return x.i; };
for (const p of places) {
  const near = roads.filter(x => x.v >= BUSY_ROAD && nearBox(p, x.box, REACH.road)).map(x => ({x, m: Math.min(...x.paths.map(q => toPath(p, q)))})).filter(y => y.m <= REACH.road);
  // one entry a road: its busiest section near the place; the Department of Highways first, never ranked against the other agency
  const byRoad = new Map();
  for (const y of near.sort((a, b) => b.x.v - a.x.v)) if (!byRoad.has(`${y.x.a}|${y.x.r}`)) byRoad.set(`${y.x.a}|${y.x.r}`, y);
  const list = [...byRoad.values()].sort((a, b) => (a.x.a === b.x.a ? b.x.v - a.x.v : a.x.a === 'doh' ? -1 : 1));
  if (list.length) out[p.id].r = list.slice(0, MAX_ROADS + 1).map(y => [roadAt(y.x), Math.round(y.m)]);
}
const junctions = read('road', 'data/bma-intersections.json', 'junctions');
// one pin a surveyed place, at its latest survey (js/junctions.js there); a survey before JUNCTIONS_FROM says little about today (2021 lies inside the Covid years)
const JUNCTIONS_FROM = '2023', {isPin} = await sibling('road', 'js/junctions.js');
const usedJunctions = [], counted = junctions.rows.filter(j => isPin(j) && j.date >= JUNCTIONS_FROM);
const surveyed = counted.map(j => j.date).sort();
for (const p of places) {
  const near = counted.map(j => ({j, m: nearBox(p, [j.lon, j.lat, j.lon, j.lat], REACH.junction) ? toPath(p, [[j.lon, j.lat]]) : Infinity})).filter(y => y.m <= REACH.junction).sort((a, b) => b.j.total - a.j.total);
  if (near.length) out[p.id].j = near.slice(0, 2).map(y => { y.j.i ??= usedJunctions.push({n: y.j.name, v: y.j.total, d: y.j.date}) - 1; return [y.j.i, Math.round(y.m)]; });
}

/* ---------- rail being built ---------- */
const transit = read('transit', 'data/transit.json', 'transit');
const {targetsOf, saidText} = await sibling('transit', 'js/pipeline.js');
const EN_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EN_BY = {'กรมการขนส่งทางราง': 'Department of Rail Transport', 'สำนักงานบริหารหนี้สาธารณะ': 'Public Debt Management Office'};
const EN_KIND = {target: 'target', expected: 'expected', contract: 'contract completion'};
/** What the line's sources state, in English: the same words as Transit's saidText. */
const saidEn = targets => targets.map(t => {
  if (t.by && !EN_BY[t.by]) throw new Error(`transit: no English name for ${t.by}`);
  const day = t.on ? `, ${Number(t.on.slice(8))} ${EN_MONTH[Number(t.on.slice(5, 7)) - 1]} ${t.on.slice(0, 4)}` : '';
  return `${EN_KIND[t.kind]} ${t.month ? `${EN_MONTH[t.month - 1]} ` : ''}${t.year - 543}${t.contract ? ` (contract ${t.contract.replace(/\D/g, '')})` : ''}${t.by ? ` (${EN_BY[t.by]}${day})` : ''}`;
}).join(' · ');
const building = transit.stations.filter(s => s.status === 'construction' && Number.isFinite(s.lat) && Number.isFinite(s.lng));
const lineOfId = Object.fromEntries(transit.lines.map(l => [l.id, l]));
const works = {};
for (const s of building) for (const id of s.lineIds) works[id] ??= {th: lineOfId[id].name, en: String(lineOfId[id].nameEn || '').replace(/ — under construction$/, ''), done: s.construction?.projectPercent ?? null, doneOn: s.construction?.projectPeriod || '', said: saidText(targetsOf(lineOfId[id].target)), saidEn: saidEn(targetsOf(lineOfId[id].target))};
for (const p of places) {
  const by = new Map();
  for (const s of building) {
    if (!nearBox(p, [s.lng, s.lat, s.lng, s.lat], REACH.rail)) continue;
    const m = toPath(p, [[s.lng, s.lat]]);
    if (m > REACH.rail) continue;
    for (const id of s.lineIds) { const x = by.get(id) || {n: 0, m: Infinity}; x.n++; x.m = Math.min(x.m, m); by.set(id, x); }
  }
  if (by.size) out[p.id].t = [...by].map(([id, x]) => [id, x.n, Math.round(x.m)]).sort((a, b) => a[2] - b[2]);
}

/* ---------- land: decrees still in term, and new roads being built ---------- */
const A = await sibling('landexpropriation', 'js/ahead.js'), M = await sibling('landexpropriation', 'js/model.js');
const lx = read('landexpropriation', 'data/landexpropriation.json', 'decrees'), bounds = read('landexpropriation', 'data/boundaries.json', 'zones'), ahead = read('landexpropriation', 'data/ahead.json', 'ahead');
const decrees = M.decodeDecrees(lx, BUILT), drawn = new Map(M.decodeLines(bounds).map(l => [l.id, l]));
const rowOf = d => ahead.rows[d.id] || null;
const kinds = Object.fromEntries((Array.isArray(lx.kinds) ? lx.kinds : []).map(k => (Array.isArray(k) ? [k[0], {th: k[1], en: k[2]}] : [k.id, {th: k.th ?? k.name, en: k.en ?? k.nameEn}])));
const inTerm = decrees.filter(d => d.term === 'within');
const undrawnInTerm = inTerm.filter(d => !drawn.has(d.id)).length;
// a decree of the same project drawn again later stands for the earlier one, as on the demo's page (js/app.js newerOf)
const links = new Map((ahead.links || []).map(([i, , later]) => [decrees[i].id, decrees[later] || null]));
const newer = d => { let found = null; for (let n = links.get(d.id), hops = 0; n && hops < 9; n = links.get(n.id), hops++) if (rowOf(n)) found = n; return found; };
const coming = A.roadsAhead(decrees, rowOf, BUILT, newer, ahead.contracts).filter(x => x.group === 'building' && drawn.has(x.d.id));
const zones = {}, ways = {};
for (const d of inTerm) if (drawn.has(d.id)) zones[d.id] = {name: d.name, kind: d.kind, end: d.end, box: drawn.get(d.id).box};
for (const x of coming) ways[x.d.id] = {name: x.d.name, th: x.project?.th || '', en: x.project?.en || '', asOf: x.project?.asOf || '', count: x.count || ''};
for (const p of places) {
  const z = [], w = [];
  for (const d of inTerm) {
    const line = drawn.get(d.id);
    if (!line || !nearBox(p, line.box, REACH.zone)) continue;
    const shape = M.shapeOf(line, 'aligned'), {inside, edge} = toZone(p, shape.areas, shape.lines), margin = A.lineMargin ? A.lineMargin(line, 'aligned') : 100;
    if (!inside && edge > REACH.zone) continue;
    // a centre: the demo's own verdict of a point; a neighbourhood: whether the zone meets the outline
    const verdict = p.at ? (edge <= margin ? 'edge' : inside ? 'in' : 'near') : inside ? 'in' : edge <= margin ? 'edge' : 'near';
    z.push([d.id, verdict, Math.round(edge)]);
  }
  for (const x of coming) {
    const line = drawn.get(x.d.id);
    if (!nearBox(p, line.box, REACH.coming)) continue;
    const shape = M.shapeOf(line, 'aligned'), {inside, edge} = toZone(p, shape.areas, shape.lines);
    if (inside || edge <= REACH.coming) w.push([x.d.id, inside ? 0 : Math.round(edge)]);
  }
  const rank = {in: 0, edge: 1, near: 2};
  if (z.length) out[p.id].z = z.sort((a, b) => rank[a[1]] - rank[b[1]] || a[2] - b[2]);
  if (w.length) out[p.id].w = w.sort((a, b) => a[1] - b[1]).slice(0, 3);
}
for (const o of Object.values(zones)) delete o.box;

/* ---------- streets: how much of the circle round the place can drive to it ---------- */
const access = read('roadaccessibility', 'data/index.json', 'access');
if (access.schema !== 'roadaccessibility-index/1' || access.license !== 'ODbL-1.0') throw new Error('road accessibility: another schema or other terms');
{
  const {readRac, openCells, openIndex, hexOf, splitOf} = await sibling('roadaccessibility', 'js/cells.js'), {readPlace, provincesOf, cellAt} = await sibling('roadaccessibility', 'js/place.js');
  const h3 = (() => { const m = {exports: {}}; new Function('module', 'exports', fs.readFileSync(path.join(FAMILY, 'roadaccessibility/vendor/h3-js-4.5.0.umd.js'), 'utf8'))(m, m.exports); return m.exports; })();
  /** A file of the release: its bytes are the ones the index lists. */
  const release = rel => {
    const b = fs.readFileSync(path.join(FAMILY, 'roadaccessibility/data', rel));
    if (crypto.createHash('sha256').update(b).digest('hex') !== access.files[rel]?.sha256) throw new Error(`road accessibility: ${rel} is not the file of release ${access.release}`);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
  const opened = new Map(), cellsOf = async code => { if (!opened.has(code)) opened.set(code, openCells(await readRac(release(`cells/${code}.bin.gz`)))); return opened.get(code); };
  const index = openIndex(await readRac(release('occupancy.bin.gz')));
  const filesAt = async point => { const files = []; for (const code of provincesOf(cellAt(h3, point), {h3, index}, 3)) files.push(await cellsOf(code)); return files; };
  /** One point, by the demo's own reading: its cell, or the nearest road that can be entered. */
  const readAt = async point => { const s = readPlace({cell: cellAt(h3, point), point}, {h3, index, files: await filesAt(point)}).read?.streets; return s?.reachState === 'measured' && s.reach3 != null ? [s.reach3, s.reach3 + (s.oneway3 ?? 0)] : null; };
  if (places[0].point) {
    for (const p of places) { const v = await readAt(p.point); if (v) out[p.id].a = v; }
  } else {
    // the outlines by squares of 0.1 degree, then every cell with a road to the outlines that hold its centre
    const STEP = 10, squares = new Map(), found = new Map(places.map(p => [p, []]));
    for (const p of places) for (let x = Math.floor(p.box[0] * STEP); x <= Math.floor(p.box[2] * STEP); x++) for (let y = Math.floor(p.box[1] * STEP); y <= Math.floor(p.box[3] * STEP); y++) { const k = `${x}/${y}`; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(p); }
    for (const code of Object.keys(access.provinces).sort()) {
      const file = openCells(await readRac(release(`cells/${code}.bin.gz`)));
      for (let i = 0; i < file.parents; i++) {
        const [from, to] = file.rows9(i);
        for (let row = from; row < to; row++) {
          const v = file.l9.reach3[row];
          if (v === 255) continue;
          const [lat, lng] = h3.cellToLatLng(hexOf(file.id9(i, row))), at = [lng, lat], w = file.l9.oneway3[row];
          for (const p of squares.get(`${Math.floor(lng * STEP)}/${Math.floor(lat * STEP)}`) || []) if (lng >= p.box[0] && lng <= p.box[2] && lat >= p.box[1] && lat <= p.box[3] && inPolys(at, p.polys)) found.get(p).push([v, v + (w === 255 ? 0 : w)]);
        }
      }
    }
    // an outline smaller than a cell: its squares of about 143 m with a road each speak for the cell they lie in
    for (const [p, list] of found) {
      if (list.length) continue;
      const point = [(p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2], files = await filesAt(point);
      for (const c of new Set(p.polys.flatMap(poly => h3.polygonToCells(poly, 10, true)))) for (const file of files) {
        if (file.find10(splitOf(c)) < 0) continue;
        const row = file.find9(splitOf(h3.cellToParent(c, 9)));
        if (row >= 0 && file.l9.reach3[row] !== 255) list.push([file.l9.reach3[row], file.l9.reach3[row] + (file.l9.oneway3[row] === 255 ? 0 : file.l9.oneway3[row])]);
      }
      if (!list.length) { const v = await readAt(point); if (v) list.push(v); }
    }
    const middle = xs => xs.sort((a, b) => a - b)[Math.ceil(xs.length / 2) - 1];
    for (const [p, list] of found) if (list.length) out[p.id].a = [middle(list.map(x => x[0])), middle(list.map(x => x[1])), list.length];
  }
}

/* ---------- firms registered and dissolved, by district ---------- */
const firms = read('company', 'data/trend/companies-district-readings.json', 'firms');
const vat = read('company', 'data/index.json', 'vat');
const packDir = path.join(ADMIN, 'data/trend/population-pack'), people = new Map();
let peopleMonth = '';
for (const f of fs.readdirSync(packDir).filter(x => x.endsWith('.json')).sort()) {
  for (const [at, rows] of Object.entries(JSON.parse(fs.readFileSync(path.join(packDir, f), 'utf8')).docs.population.areas)) {
    const m = /\/D\/(\d{4})$/.exec(at), end = m && rows.filter(r => r[2] === 'measured').at(-1);
    if (end) { people.set(m[1], end[1]); if (end[0] > peopleMonth) peopleMonth = end[0]; }
  }
}
const intensity = vat.districts.code.map((c, i) => ({c: String(c), n: vat.districts.est[i], v: people.get(String(c)) ? (1000 * vat.districts.est[i]) / people.get(String(c)) : null})).filter(x => x.v != null);
const midRank = v => { let below = 0, same = 0; for (const x of intensity) if (x.v < v) below++; else if (x.v === v) same++; return Math.round((1000 * (below + same / 2)) / intensity.length) / 10; };
const firmsOf = new Map(intensity.map(x => [x.c, x]));
const districts = {};
for (const p of places) {
  if (!p.district || districts[p.district]) continue;
  const e = firmsOf.get(p.district), f = firms.d[p.district];
  if (e || f) districts[p.district] = {...(f ? {f} : {}), ...(e ? {e: [e.n, Math.round(e.v * 10) / 10, midRank(e.v)]} : {})};
}

/* ---------- write ---------- */
const keep = (o, kind) => { const used = new Set(Object.values(out).flatMap(x => (x[kind] || []).map(y => y[0]))); return Object.fromEntries(Object.entries(o).filter(([k]) => used.has(k))); };
const doc = {
  schema: 'citymeter-nearby-proxies/1',
  builtOn: BUILT,
  target: GIVEN ? GIVEN.target : VENUES ? 'venue' : 'neighbourhood',
  measuredFrom: (GIVEN ? places[0].point : VENUES) ? 'point' : 'outline',
  reach: REACH,
  road: {high: HIGH_ROAD, busy: BUSY_ROAD, doh: {year: LAST_YEARS[1], base: BASE_YEARS, last: LAST_YEARS, sections: changes.length, topFifth: Math.round(FIFTH.top * 1000) / 1000, bottomFifth: Math.round(FIFTH.bottom * 1000) / 1000}, drr: {fiscalYear: road.meta.series.drr.year - 543}, asOf: road.meta.asOf, junctions: {hours: '07:00–19:00', count: junctions.rows.length, located: counted.length, from: surveyed[0], to: surveyed.at(-1), built: junctions.meta.built}},
  rail: {asOf: transit.meta.asOf || '', stations: building.length},
  land: {asOf: lx.meta.asOf, inTerm: inTerm.length, undrawnInTerm, building: coming.length},
  access: {release: access.release, asOf: new Date(Date.parse(access.asOf) + 7 * 3600e3).toISOString().slice(0, 10), attribution: access.source, license: access.license, radiusKm: 3, places: Object.values(out).filter(x => x.a).length},
  firms: {windows: firms.windows, flatPct: firms.flatPct, built: firms.built, vatOn: vat.meta.snapshot, districts: intensity.length, peopleMonth},
  sources,
  roads: usedRoads,
  junctions: usedJunctions,
  works: keep(works, 't'),
  zones: keep(zones, 'z'),
  ways: keep(ways, 'w'),
  kinds,
  districts: Object.fromEntries(Object.keys(districts).sort().map(k => [k, districts[k]])),
  places: Object.fromEntries(Object.keys(out).sort().filter(k => Object.keys(out[k]).length).map(k => [k, out[k]])),
};
const text = `${JSON.stringify(doc)}\n`;
if (args.includes('--check')) {
  const same = prior && fs.readFileSync(OUT, 'utf8') === text;
  console.log(`${path.relative(process.cwd(), OUT)}: ${same ? 'same' : 'differs from a fresh build'}`);
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, text);
const n = k => Object.values(out).filter(x => x[k]).length;
console.log(`${path.relative(process.cwd(), OUT)}: ${places.length} ${doc.target}s · road ${n('r')} · junction ${n('j')} · rail being built ${n('t')} · zones ${n('z')} · new roads ${n('w')} · access ${n('a')} · districts ${Object.keys(districts).length} · ${text.length} bytes`);
console.log(JSON.stringify({road: doc.road, rail: doc.rail, land: doc.land}));
