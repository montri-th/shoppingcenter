/**
 * CityMETER · ศูนย์การค้า (Shopping centers) — application orchestration.
 *
 * One committed selection drives everything. Three row scopes, named as in Luxury Brands:
 *   scopeRows — countable venues after the filters (status, group, operator, province,
 *               search), BEFORE any district selection or focus. Comparison base for the
 *               Aha, the choropleth and the charts.
 *   baseRows  — scopeRows narrowed by the selected district (if any).
 *   rows      — baseRows narrowed by the district focus (if any). Pins, counters, the
 *               table and the panel counts use `rows`.
 *
 * Focus modes (state.focusAreaIds / state.autoFocus):
 *   auto     — default: the first-Aha districts (D1) carry the detail; URL stays clean.
 *   explicit — ?areas=1007,1004 chosen by the user.
 *   none     — ?areas=all: every district of the reading in detail.
 * The reading (readingProvince) is the province whose districts are drawn: the province
 * filter, the open district/venue/record, the Aha province in auto mode, else the country.
 *
 * Map: focus venues are accessible DOM pins (pins.js) up to MAX_DOM_PINS, the rest of the
 * scope are quiet GPU dots (venue-points.js), and pending records (D4) are lighter dots that
 * are never counted. One click router decides what a map click opens.
 * Camera: 3D presets (camera.js), basemap generated (map-style.js) on OpenFreeMap tiles.
 * An open เขต/อำเภอ is read by its แขวง/ตำบล (js/sublevel.js, js/venue-level.js): their fills, names and list; the mode `sub` is the
 * district's own panel for one of them.
 * Panel modes: overview | district | sub | venue | pending | brand | station (with a back stack); search results
 * replace the overview while a query is typed. Brand view (?brand=<key>): the venues whose shop
 * list has the brand (data/tenant-index.json, loaded on demand, like the nearby-centre comparison
 * of the venue panel); its pins are those venues and no district is focused. Station view (?station=<id>, as
 * CityMETER · Hotel): the venues of the filters within 500 m of an operating rail station of CityMETER · Transit
 * (data/stations.json, js/stations.js), framed with the radius drawn on the map.
 * First view (D33, owner 2026-11-07): the filter “ประเภท” starts on shopping centres, community malls and outlets
 * (model.js DEFAULT_GROUP; a link without `group` reads it, `?group=all` keeps every type) and the first finding ranks
 * districts by count, with the share within 500 m of a station against the rest of the province.
 * URL (own names, inside): q, status, group, operator, province, role, district, venue, brand, station, record,
 * pending, areas, view, view3d — written in the shared grammar d · at · e · n · f.* · focus · view · v3d by
 * citymeter-shell (js/shell/url.js), one browser history entry per level (the back button goes up a level),
 * restored on load. Shop counts (“ร้านข้างใน”) and the filter “ข้างในมี” (role) come from the shop-list index
 * and the centre facilities, loaded right after the core data (D22): until they arrive a shop figure reads “—”. Resilience: core data first; map, details, pending and
 * logos are independent and retryable.
 */
import './lang.js';
import {registerDataNames, noteDetail, noteRoster, noteBrands, notePending} from './lang.js';
import {GROUPS, GROUP_SETS, DEFAULT_GROUP, STATUS_FILTERS, PROVINCES, provinceByCode, filterVenues, groupMatches, summarize, hasPoint, rowProvince, prepareRows, applyShopLists, operatorRanking, districtWord, groupById, groupLabel, contextState, BANGKOK} from './model.js';
import {openedDocs, openedSection} from './opened-view.js';
import {contextSection, contextFile, contextDoc, validContext, viewFor} from './context-trends.js';
import {LANG} from './shell/i18n.js';
import {parseStations, attachNearestStations, nearRail, rowsNearStation, installStationLayer, STATION_RADIUS_M, STATION_LAYERS} from './stations.js';
import {indexDistricts, summarizeDistricts, districtsInScope, districtLabel} from './areas.js';
import {summarizeAreaInsight, filterDistrictRows} from './area-insight.js';
import {renderInsightChart} from './charts.js';
import {provinceAreas} from './chart-model.js';
import {loadMapLibrary} from './vendors.js';
import {installVenuePins, MAX_DOM_PINS} from './pins.js';
import {installVenuePoints, POINT_LAYERS, pendingCount} from './venue-points.js';
import {installVenueBuildings, HOST_LAYERS} from './buildings.js';
import {installPinBuildings} from './pin-buildings.js';
import {siteExclusions} from './site-guard.js';
import {createVenueModels} from './venue-models.js';
import {installVenueXray} from './venue-xray.js';
import {configureVenueLogos, venueLogoMarkup, withFamilyVenueLogos} from './venue-logos.js';
import {installDistrictLayers, installAreaLabels, buildDistrictModel, featureBounds, dataFillBeforeId, FILL_MAX_ZOOM} from './map-layers.js';
import {installProvinceLayers, buildProvinceModel, provinceBounds, PROVINCE_FILL_MAX_ZOOM, PROVINCE_LABEL_MAX_ZOOM} from './provinces.js';
import {createDistrictDetail, provincesAtPoints, DETAIL_MIN_ZOOM} from './district-detail.js';
import {buildOverviewModel, buildDistrictProfile, buildVenueProfile, buildPendingCard, searchAll, indexPending} from './profile-model.js';
import {renderOverview, renderDistrict, renderVenue, renderPending, renderSearch, renderBrand, renderStation, renderFilterChips, statusPill, esc, num, provinceShort, groupSwatch, icon, meters, hoursShort, altName, PRODUCT_TITLE, SUBJECT, mapCardAha, mapCardVenue, mapCardDistrict, mapCardPending, mapCardSearch, mapCardBrand, mapCardStation} from './panel.js';
import {buildMapStyle, basemapPalette, TILEJSON_URL, MASSING_BEFORE, VENUE_XRAY_BEFORE} from './map-style.js';
import {installMassing, outerRings} from './massing.js';
import {presetFor, applyPreset, fitPitched, fitInBox, framePoint, fitBuilding, twoPointBearing, groundAt} from './camera.js';
import {createBuildingUnitStore, createCmTileLoader, CM_ATTRIBUTION} from './building-units.js';
import {installTerrain, TERRAIN} from './terrain.js';
import {guardRetainedTiles, guardElevationFreeze} from './maplibre-guard.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, DATASET} from './breadcrumb.js';
import {createCodec, createNavigator} from './shell/url.js';
import {createSubLevel, districtOfCode, provinceOfCode, thin} from './sublevel.js';
import {buildVenueModel, buildSubProfile, subareasHtml, venueKey} from './venue-level.js';
import {mapBudget, budgetPixelRatio, reloadOnContextLoss, mapTrouble} from './shell/maplibre-guard.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import {standsIn, standsHTML, standsCard, subjectHead} from './shell/subject.js';
import * as FIND from './find.js';
import {createMarket} from './shell/market.js';
import {pageFreshness} from './shell/fresh-line.js';
import {LOOK} from './look.js';
import {loadDetail, cachedDetail, shardOf} from './details.js';
import {placesSection, validPlacesMeta, validPlaceEntry, PLACES_SCHEMA} from './place-history.js';
import {createTenantSelection, createTenantLoader, createDirectoryLoader, createLogoLinkLoader, subAreasOf, rollUpSubAreas, loadTenantIndex, comparePeers, alikeGaps, brandPresence, searchBrands, roleVenueCounts, buildAmenities, AMENITY_LABELS, TENANT_ROLE_LABELS, shopListSummary} from './tenants.js';
import {loadProfileMeta, cachedProfileMeta, loadProfile, cachedProfile, profileMeta, profileFacts, whoExtras, alikeBlockHTML, alikeIds} from './venue-profile.js';
import {formatDensity, rampLegendHTML} from './scales.js';
import {cueSVG} from './cues.js';
import {mirrorMapCredits} from './map-credits.js';
import {lookLinks, lookTarget, lookBBox, streetViewView, createLookReader} from './look-around.js';
import {PROVINCE_FIGURES_FILE, validProvinceFigures, provinceFiguresHTML} from './province-context.js';
import {LENS_CARDS_FILE, validLensCards, lensCardsHTML} from './lens-cards.js';
import {laterHTML, renderLocale, renderLocalePriors, renderLocaleResidents, renderLocaleGlance, setLocaleShopList, mountLocaleChart, loadLocaleMeta, cachedLocaleMeta, loadLocaleFacts, cachedLocaleFacts, loadLocalePriors, cachedLocalePriors, cachedLocaleSignals, loadResidentsMeta, cachedResidentsMeta, loadResidents, cachedResidents, loadCompare, cachedCompare, setLocaleOption, localeOptions, inLocaleSet, km, loadResidentsMapMeta, cachedResidentsMapMeta, loadResidentsMap, cachedResidentsMap, renderLocaleVisitors, loadVisitorsMeta, cachedVisitorsMeta, loadVisitors, cachedVisitors, renderLocaleWork, loadWorkMeta, cachedWorkMeta, loadWork, cachedWork, loadCrossingMeta, loadCrossing, setAdminUnits, adminURL} from './venue-locale.js';
import {registerLocaleDictionary, registerLocaleNames, registerLocaleSignalNames} from './venue-locale-i18n.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)

const $ = id => document.getElementById(id);
const FIELDS = ['search', 'status', 'group', 'operator', 'province', 'role'];
const URL_KEYS = Object.freeze({search: 'q', status: 'status', group: 'group', operator: 'operator', province: 'province', role: 'role'});
const INSIDE_LABELS = Object.freeze({...TENANT_ROLE_LABELS, ...AMENITY_LABELS});
const BANGKOK_VIEW = {center: [100.536, 13.742], zoom: 12.4};
const THAILAND = [[97.3, 5.6], [105.7, 20.5]];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
const THEME_KEY = 'citymeter-shoppingcenter-theme';

const state = {
  // (0.18.0 · TS-68) how the area has changed: the Administrative Area files loaded so far, the view and the range chip
  context: {docs: new Map(), loading: new Set(), failed: new Set(), view: 'births-deaths', chip: ''},
  // (0.19.0 · TS-101) place histories within 1 · 3 · 5 km of a centre: data/place-history/meta.json once, shards by shardOf
  places: {meta: null, metaState: 'idle', shards: new Map(), loading: new Set(), failed: new Set(), view: '', chip: '', radius: 0},
  data: null, all: [], byId: new Map(), districts: new Map(), districtGeo: null, provinceGeo: null, buildingData: null, pending: null,
  scopeRows: [], baseRows: [], rows: [], insight: null, districtModel: null, provinceModel: null,
  view: 'rank', page: 0,
  focusAreaIds: [], autoFocus: true, focusIds: [],
  panel: {mode: 'overview', id: ''}, history: [],
  // The subdistricts of the open district (js/sublevel.js), and the code of the open one ('' without one).
  subLevel: null, get sub() { return this.panel.mode === 'sub' ? this.panel.id : ''; },
  districtDetail: null, districtArgs: null,
  detail: null, detailError: false,
  showPending: true,
  map: null, loaded: false, mapTheme: '', initialCameraDone: false, tileTemplate: '', lastPreset: '',
  view3d: true,
  // Venue camera (two-point fit): what was framed, how often it was re-framed as buildings arrived, and
  // whether the user has moved the camera since (then a late building never moves it again).
  framed: null, userCamera: false,
  // Shop-list index (brand search, brand view, nearby centres): loaded on demand; brand from the URL waits for it.
  tenantIndex: null, tenantIndexState: 'idle', pendingBrand: '', brandLimit: 30,
  // D22: centre facilities (data/venue-amenities.json) and a ?role= that waits for the options it names.
  amenities: new Map(), pendingRole: '',
  // D37: the Street View view of the open venue (js/look-around.js), keyed by its drawn buildings; one tile reader.
  look: {id: '', key: '', view: null}, lookReader: null,
  // Venue Locale Insight (owner 2026-11-18, js/venue-locale.js): data/locale meta once, the facts shard of the open
  // venue, the priors shard only when the reader opens that block; one amCharts dot plot at a time.
  locale: {metaState: 'idle', factsState: 'idle', factsId: '', priorsState: 'idle', priorsId: '', resState: 'idle', resId: '', cmpState: 'idle', visState: 'idle', visId: '', workState: 'idle', workId: '', profState: 'idle', profId: ''}, localeChart: null,
  pins: null, points: null, buildings: null, pinBuildings: null, massing: null, xray: null, districtLayers: null, districtLabels: null, provinceLayers: null, provinceLabels: null, marker: null,
  // Buildings per area (js/building-units.js, the CityMETER · Hotel rule): which อปท./เขต draw CityMETER Building V4;
  // one shared reader of its tiles; terrain mode (js/terrain.js) at hilly sites; research sites (data/venue-sites.json).
  buildingUnits: null, cmLoad: null, terrain: null, terrainActive: false, buildingSources: {osm: 0, cm: 0}, cmPins: 0,
  sites: new Map(), siteMeta: null, siteExclusions: new Map(),
  // Building masses from a venue's own design file (js/venue-models.js): an index at start, a venue's file when needed.
  models: null,
  // Operating rail stations of CityMETER · Transit (data/stations.json): list, index, meta, and the map layer.
  stationList: [], stationById: new Map(), stationMeta: null, stations: null,
};
// D41: a place's shop list also holds the listed shops of its sub-areas (each shop names the sub-area it is in).
const tenantSelection = createTenantSelection({
  load: (load => id => load(id).then(noteRoster))(createTenantLoader(undefined, {directory: createDirectoryLoader(), parts: id => subAreasOf(state.byId.get(id), state.byId),
    logos: createLogoLinkLoader(undefined, {onError: () => partial('data/logo-links')})})),
  changed: selection => { if (state.panel.mode === 'venue' && state.panel.id === selection.id) renderPanel(); },
});

/* ---------- helpers ---------- */
const values = () => Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
const bottomSpace = () => $('insights').getBoundingClientRect().height + 12;
const activeFilterCount = f => FIELDS.filter(k => f[k]).length;
const overviewPanel = () => ({mode: 'overview', id: ''});
const announce = text => { $('announcement').textContent = text; };
const theme = () => document.documentElement.dataset.theme;
const focusMode = () => (state.focusAreaIds.length ? 'explicit' : state.focusIds.length ? 'auto' : 'none');
const sheetOpen = () => mobilePortrait() && $('panel').classList.contains('is-open');
const venueLevel = () => state.panel.mode === 'venue';
// Venue level always uses the two-point eye camera when 3D is on (owner instruction 2026-10-25 18:49).
const cameraPreset = () => presetFor({view3d: state.view3d, mode: state.panel.mode === 'overview' ? 'overview' : 'detail', twoPoint: venueLevel(), portrait: mobilePortrait()});
const animate = () => !reduced();
const currentVenue = () => (state.panel.mode === 'venue' ? state.byId.get(state.panel.id) || null : null);
/** The code of the open district: the panel's own, or the one the open subdistrict lies in; '' without one. */
const openDistrict = () => (state.sub ? districtOfCode(state.sub) : state.panel.mode === 'district' ? state.panel.id : '');
const selectedDistrict = () => state.districts.get(openDistrict()) || null;
const pendingCard = () => (state.panel.mode === 'pending' ? buildPendingCard(state.pending, Number(state.panel.id), state.districts) : null);
let brandMemo = {key: '', index: null, value: null};
/** Brand view: where the brand of the shop lists is (null until the index is loaded). */
function currentBrand() {
  if (state.panel.mode !== 'brand' || !state.tenantIndex) return null;
  if (brandMemo.key !== state.panel.id || brandMemo.index !== state.tenantIndex) brandMemo = {key: state.panel.id, index: state.tenantIndex, value: brandPresence(state.tenantIndex, state.panel.id, state.byId)};
  return brandMemo.value;
}
const asList = value => Array.isArray(value) ? value : (typeof value === 'string' ? (() => { try { const x = JSON.parse(value); return Array.isArray(x) ? x : []; } catch { return []; } })() : []);
const subjectWord = () => {
  const f = values(), base = f.group ? groupLabel(f.group) : SUBJECT;
  return f.role ? `${f.group ? base : 'สถานที่'}ที่มี${INSIDE_LABELS[f.role] || f.role}` : base;
};
/** The tab title's subject, short so the place fits in 60 characters: one type's name, else the dataset's name (the
 * first view's type set and the other sets) or สถานที่ค้าปลีก (every type). */
const titleSubject = () => { const g = values().group, o = values().operator && (state.data.meta?.operatorGroups || []).find(x => x.id === values().operator); return o ? o.label : GROUPS.some(x => x.id === g) ? groupLabel(g) : g ? PRODUCT_TITLE : SUBJECT; };
const currentStation = () => (state.panel.mode === 'station' ? state.stationById.get(state.panel.id) || null : null);
let stationMemo = {key: '', rows: null, value: null};
/** Station view: the venues of the filters within STATION_RADIUS_M of the open station, nearest first. */
function stationProfile() {
  const s = currentStation();
  if (!s) return null;
  if (stationMemo.key !== s.id || stationMemo.rows !== state.scopeRows) {
    const near = rowsNearStation(state.scopeRows, s, STATION_RADIUS_M);
    const rows = near.map(x => x.row);
    stationMemo = {key: s.id, rows: state.scopeRows, value: {station: s, radius: STATION_RADIUS_M, rows, distance: new Map(near.map(x => [x.row.id, x.m])), summary: summarize(rows)}};
  }
  return stationMemo.value;
}
/** The first finding counts venues within 500 m of a station only when the stations loaded (else no rail line). */
const railTest = () => (state.stationList.length ? r => nearRail(r, STATION_RADIUS_M) : null);

/** The province whose districts are drawn and ranked ('' = the whole country). */
/**
 * D39: venues the type filter leaves out under the same other filters, in the province being read (or the country):
 * their count and the groups with the most of them. Null when every type is shown.
 */
function otherTypes(f, province = '') {
  if (!f.group) return null;
  const inArea = r => !province || rowProvince(r) === province;
  const all = filterVenues(state.all, {...f, group: ''}).filter(inArea);
  const others = all.filter(r => !groupMatches(f.group, r));
  if (!others.length) return null;
  const counts = new Map();
  for (const r of others) counts.set(r.group, (counts.get(r.group) || 0) + 1);
  return {count: others.length, where: province ? `ใน${provinceShort(province)}` : 'ทั่วประเทศ', province,
    groups: [...counts].map(([id, count]) => ({id, count})).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))};
}

function readingProvince() {
  const f = values();
  if (f.province) return f.province;
  if (openDistrict()) return selectedDistrict()?.province || '';
  if (state.panel.mode === 'venue') { const r = currentVenue(); return r ? rowProvince(r) : ''; }
  if (state.panel.mode === 'pending') return pendingCard()?.province?.code || '';
  if (state.panel.mode === 'brand') { const b = currentBrand(); return b?.provinces.length === 1 ? b.provinces[0].code : ''; }
  // A station is read in the province of the nearest venue within its radius (stations carry no province code).
  if (state.panel.mode === 'station') { const first = stationProfile()?.rows.find(r => r.provinceCode); return first ? first.provinceCode : ''; }
  if (state.focusAreaIds.length) return state.districts.get(state.focusAreaIds[0])?.province || '';
  if (state.autoFocus && !f.search && !f.operator) return state.insight?.province || '';
  return '';
}

/* ---------- address (citymeter-shell, js/shell/url.js) ---------- */
// The page keeps its own parameter names inside (saveURL / restoreFromURL); the shell writes them in the shared
// grammar d · at · e · n · f.* · focus · view · v3d, and opening a district, a venue, a pending record, a station or a
// brand adds one browser history entry, so the back button goes up a level. `at` reaches the subdistrict (BKK/D/1007, BKK/S/100704).
// The filters are `f.q`, `f.status`, `f.group`, `f.operator`, `f.role` and `f.pending`. The `e` kinds are
// provisional until the dataset registry declares them: `venue` (this dataset's venue ids, SC- / VN-), `record` (a
// pending record) and `station` (CityMETER · Transit's station ids); a brand page is the network `n=brand:<key>`.
// Old links (?province=, ?district=, ?venue=, ?record=, ?station=, ?brand=, ?q=, ?group=, ?areas=, ?view3d= …) still
// open and are rewritten.
const nav = createNavigator(createCodec({
  dataset: 'shoppingCenter', levels: ['P', 'D', 'S'], place: {province: 'province', D: 'district', S: 'sub'},
  items: {venue: 'venue', record: 'record', station: 'station'}, networks: {brand: 'brand'},
  filters: ['q', 'status', 'group', 'operator', 'role', 'pending'],
  rename: {areas: 'focus', view: 'view', view3d: 'v3d'},
  provinceOf: (code, kind) => (kind === 'S' ? provinceOfCode(code) : kind === 'D' ? state.districts?.get(code)?.province || '' : ''),
}), {onPop: restoreFromHistory});

function saveURL() {
  const f = values(), p = new URLSearchParams();
  for (const k of FIELDS) {
    // D33: the first view's type set is the default and stays out of the link; every type is written as `all`.
    if (k === 'group') { if (f.group !== DEFAULT_GROUP && !state.kindsFor) p.set(URL_KEYS.group, f.group || 'all'); continue; }
    if (f[k]) p.set(URL_KEYS[k], f[k]);
  }
  if (state.panel.mode === 'district') p.set('district', state.panel.id);
  if (state.sub) p.set('sub', state.sub);
  if (state.panel.mode === 'venue') p.set('venue', state.panel.id);
  if (state.panel.mode === 'pending') { const c = pendingCard(); if (c) p.set('record', c.id); }
  if (state.panel.mode === 'brand') p.set('brand', state.panel.id);
  if (state.panel.mode === 'station') p.set('station', state.panel.id);
  if (state.focusAreaIds.length) p.set('areas', state.focusAreaIds.join(','));
  else if (!state.autoFocus) p.set('areas', 'all');
  if (!state.showPending) p.set('pending', '0');
  if (state.view !== 'rank') p.set('view', state.view);
  if (!state.view3d) p.set('view3d', '0');
  nav.commit(p, {replace: Boolean(state.fell)});
  state.fell = false;
}

/* ---------- theme ---------- */
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) {
    state.loaded = false;
    state.xray?.dispose(); state.xray = null;
    state.terrain?.dispose(); state.terrain = null; state.terrainActive = false;
    state.pinBuildings?.dispose(); state.pinBuildings = null;
    state.buildings?.dispose(); state.buildings = null;
    state.massing?.dispose(); state.massing = null;
    subs.dispose(); state.points = null; state.districtLayers = null; state.provinceLayers = null; state.stations = null;
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
  if (state.data) { drawChart(); renderLegend(); if (state.panel.mode === 'venue') mountLocale(); }
}

/* ---------- เขต/อำเภอ → แขวง/ตำบล (js/sublevel.js, js/venue-level.js, js/shell/subareas.js) ---------- */
/** How long a link to a district or a subdistrict waits for the outlines of its province before the page shows. */
const OUTLINES_WAIT_MS = 2500;
const subs = createSubLevel({
  fetchJSON, lang: LANG, dataset: DATASET, index: () => ({}), buildModel: buildVenueModel,
  pointOf: r => (hasPoint(r) ? [r.lon, r.lat] : null),
  words: {count: {th: 'สถานที่', en: ['venue', 'venues'], none: ['สถานที่', 'venues']}},
  onRead: onOutlines, onFail: (code, error) => { partial('subareas'); console.warn('Subdistrict outlines unavailable', code, error); onOutlines(code); },
});
/** The open subdistrict as an area of the level ({name, km2, label, feature …}); null without one, or while the outlines are read. */
const openSub = () => (state.sub && state.subLevel?.index.byId.get(state.sub)) || null;
/** The names a subdistrict stands under, in both languages: its district and its province. */
const namesAbove = () => { const d = selectedDistrict(), p = provinceByCode(d?.province); return {district: {th: districtLabel(d), en: d?.en || d?.th || ''}, province: {th: p?.th || '', en: p?.en || p?.th || ''}}; };
/**
 * The subdistricts of the open district under the filters (state.subLevel; null while the outlines of its province are read).
 * A code the outlines do not hold, and outlines that did not arrive, open the district instead; the address is then
 * rewritten without a step of its own (state.fell).
 */
function openLevel() {
  state.subLevel = subs.open(openDistrict(), state.scopeRows, 'count');
  if (state.sub && !subs.holds(state.sub, 'count')) { state.panel = {mode: 'district', id: openDistrict()}; state.fell = true; }
}
/** The outlines of a province arrived (or did not): the open district is read again; a subdistrict that waited for them is framed. */
function onOutlines(province) {
  if (!onOutlines.ready || !openDistrict() || provinceOfCode(openDistrict()) !== province) return;
  update({fit: Boolean(state.sub) && !state.subLevel, camera: false});
}
/** The subdistricts in the panel of the open district. */
const subareasHTML = () => (state.subLevel ? subareasHtml(state.subLevel, subs.store.unitsOf(state.subLevel.district), {lang: LANG, names: namesAbove()}) : '');
/** The open subdistrict as the district's panel and card read it; null while the outlines are read. */
function subProfile() {
  const lv = state.subLevel, code = state.sub;
  if (!openSub()) return null;
  const inside = r => subs.placeOf(r).code === code, {planned, closed} = statusRows({district: lv.district, province: ''});
  return buildSubProfile(lv, code, {view: subs.view(lv, code, {names: namesAbove()}), names: namesAbove(), planned: planned.filter(inside), closed: closed.filter(inside), lang: LANG});
}
/** Open a subdistrict (a press on the map, a chip, the list, a crumb): the district's own panel, camera and buildings, one level down. */
function selectSub(code) {
  if (!state.districts.has(districtOfCode(code))) return;
  if (state.sub !== code) pushHistory();
  state.focusAreaIds = [];
  state.panel = {mode: 'sub', id: code};
  closeMobilePanel({refit: false, focus: false}); // phones: the map first, the card opens the details
  update({camera: false});
  const sub = openSub();
  if (sub && state.loaded) { fitArea(sub.feature); state.lastPreset = cameraPreset(); }
  if (sub) announce(`${subs.word(state.subLevel)}${sub.name} ${num(state.baseRows.length)} แห่ง`);
}

/* ---------- a view about one brand or one company (js/shell/subject.js) ---------- */
const STANDS_UNIT = ['แห่ง', 'centres', 'centre'];
/** Is the view about one brand or one company? All of its places are on the map then: nothing is in focus by itself. */
const subjectOn = () => Boolean(values().operator && !['__other__', '__none__'].includes(values().operator));
/**
 * An operator with none of the kinds the page starts with (one that runs fuel stations alone) is shown with every kind.
 * The kinds go back by themselves when it is left; the address keeps the operator alone.
 */
function kindsForOperator() {
  const id = values().operator, lone = Boolean(id) && !id.startsWith('__') && !state.all.some(r => r.countable && r.operatorGroup === id && groupMatches(DEFAULT_GROUP, r));
  if (lone && values().group === DEFAULT_GROUP) { $('group').value = ''; state.kindsFor = id; }
  else if (!lone && state.kindsFor) { state.kindsFor = ''; $('group').value = DEFAULT_GROUP; }
}
const subjectName = () => operatorLabels()[values().operator] || '';
/** Where its places are, for the whole country; null when the view is about something else or about one province. */
function readStands() {
  const rows = state.scopeRows;
  state.stands = subjectOn() && !$('province').value && focusMode() !== 'explicit' ? standsIn(rows, {provinceOf: rowProvince, nameOf: code => (LANG === 'en' && provinceByCode(code)?.en) || provinceByCode(code)?.th || code}) : null;
  const list = `<button type="button" class="btn" data-action="open-table">${LANG === 'en' ? 'See the list' : 'ดูรายชื่อ'}</button>`;
  return state.stands ? subjectHead({kind: ['ผู้บริหารศูนย์', 'Operator'], name: subjectName(), line: [`${num(rows.length)} แห่งในตัวกรองนี้`, `${num(rows.length)} in this filter`]}) + standsHTML(state.stands, {unit: STANDS_UNIT, actions: list}) : '';
}

/* ---------- selection ---------- */
// Province fills and labels: the filtered venues; in brand view the places whose shop list has the brand (one per complex).
const provinceScopeRows = () => (state.panel.mode === 'brand' && currentBrand() ? currentBrand().placeRows : filterVenues(state.all, {...values(), province: ''}));

function update({fit = false, camera = true} = {}) {
  kindsForOperator();
  const f = values();
  if (state.panel.mode === 'station' && !currentStation()) state.panel = overviewPanel();
  const district = selectedDistrict();
  state.scopeRows = filterVenues(state.all, f);
  openLevel();
  state.baseRows = openSub() ? state.subLevel.rowsOf(state.sub) : district ? state.scopeRows.filter(r => r.districtCode === district.code) : state.scopeRows;
  // D33: districts ranked by count; the rail line counts venues within 500 m of an operating station.
  state.insight = summarizeAreaInsight(state.scopeRows, state.districts, {province: f.province, rank: 'count', near: railTest()});
  state.focusIds = district || ['brand', 'station'].includes(state.panel.mode) ? [] : state.focusAreaIds.length ? state.focusAreaIds : (state.autoFocus && !f.search && !f.operator ? state.insight.districtIds : []);
  state.rows = currentStation() ? stationProfile()?.rows || [] : state.focusIds.length ? filterDistrictRows(state.baseRows, new Set(state.focusIds)) : state.baseRows;
  state.page = 0;
  const readCode = readingProvince();
  state.districtModel = buildDistrictModel(summarizeDistricts(state.scopeRows, districtsInScope(state.districts, readCode)));
  state.provinceModel = state.provinceGeo?.features?.length ? buildProvinceModel(provinceScopeRows(), state.provinceGeo) : null;
  if (openDistrict() && !district) state.panel = overviewPanel();

  const s = summarize(state.rows);
  $('result-count').textContent = num(s.venues);
  $('filter-count').textContent = activeFilterCount(f) ? String(activeFilterCount(f)) : '';
  $('filter-chips').innerHTML = renderFilterChips(f, {status: STATUS_FILTERS, operator: operatorLabels(), role: INSIDE_LABELS});
  renderPanel();
  renderLegend();
  updatePins();
  if (state.loaded) {
    updateSpatialLayers();
    if (fit) fitMap();
    else if (camera && state.lastPreset && cameraPreset() !== state.lastPreset) {
      const d = selectedDistrict();
      if (d) fitArea((openSub() || d).feature); else applyPreset(state.map, cameraPreset(), {animate: animate()});
    }
    state.lastPreset = cameraPreset();
  }
  drawChart();
  renderTable();
  saveURL();
  announce(`พบ ${num(s.venues)} แห่ง`);
}

/**
 * Venues that carry detail on the map: the venue (with its components) at venue level,
 * nothing extra for a pending record, else the focused rows.
 */
function detailRows() {
  const v = currentVenue();
  if (v) {
    const family = [v, ...(v.children || []).map(id => state.byId.get(id)).filter(Boolean)];
    if (v.parentId && state.byId.get(v.parentId)) family.push(state.byId.get(v.parentId));
    return family;
  }
  if (state.panel.mode === 'pending') return [];
  if (state.panel.mode === 'brand') return currentBrand()?.rows || [];
  if (state.panel.mode === 'station') return stationProfile()?.rows || [];
  return state.rows;
}

function updatePins() {
  const focus = detailRows().filter(hasPoint);
  const ids = new Set(focus.map(r => r.id));
  const gpuFocus = focus.length > MAX_DOM_PINS;
  const pointRows = state.scopeRows.filter(hasPoint);
  const inScope = new Set(state.scopeRows);
  for (const r of focus) if (!inScope.has(r)) pointRows.push(r);
  state.points?.update({rows: pointRows, focusIds: ids, gpuFocus, pending: state.pending, showPending: state.showPending, group: values().group});
  const domPins = gpuFocus ? focus.filter(r => r.id === currentVenue()?.id) : focus;
  state.pinPoints = domPins.map(r => [r.lon, r.lat]);
  if (state.pins) {
    state.pins.update(domPins);
    state.pins.select(currentVenue()?.id || '');
  }
  state.districtLabels?.layout();
}

/* ---------- breadcrumb ---------- */
function renderCrumbs() {
  const v = currentVenue();
  const c = pendingCard();
  const district = selectedDistrict() || (v?.districtCode ? state.districts.get(v.districtCode) : null) || c?.district || null;
  const st = currentStation();
  const province = values().province || (v ? rowProvince(v) : '') || c?.province?.code || (st ? readingProvince() : '') || (focusMode() !== 'none' && !values().search ? state.insight?.province : '') || '';
  const b = currentBrand();
  const sub = b ? null : state.sub ? subs.crumb(state.sub) : v ? subs.crumbOf(v, 'count') : null;
  const crumbs = buildBreadcrumb({province: b ? '' : province, district: b ? null : district, sub: sub && sub.district === district?.code ? sub : null, brand: b ? {id: state.panel.id, label: b.brand.name} : null,
    venue: v ? {id: v.id, label: v.name} : c ? {id: '', label: c.name} : st ? {id: '', label: `สถานี${st.name}`} : null});
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  // Tab title: what the view shows, then the product, ≤ 60 characters (LDS FAVICON-01, js/shell/title.js).
  const place = crumbs[crumbs.length - 1].label;
  document.title = pageTitle(v || c || b || st ? place : `${titleSubject()} ${place}`);
  return crumbs;
}

/* ---------- panel ---------- */
function statusRows(extra) {
  const f = values();
  const base = {...f, ...extra};
  return {
    planned: f.status === 'planned' || f.status === 'all' ? [] : filterVenues(state.all, {...base, status: 'planned'}),
    closed: f.status === 'closed' || f.status === 'all' ? [] : filterVenues(state.all, {...base, status: 'closed'}),
  };
}

/** The shop-list index meta once loaded (dataset count, check dates): the source of every “ร้านข้างใน” figure. */
const shopMeta = () => state.tenantIndex?.meta || null;

/**
 * (0.17.0 · TS-29) Centres by year opened, put together once from the rows the page holds (js/opened-view.js): the
 * operating shopping centres, community malls and outlets the register counts, with their coverage.
 */
const openedState = () => (state.opened ||= openedDocs(state.all, {asOf: state.data.meta?.yearOpenedAsOf || state.data.meta?.asOf || '', provinceOf: rowProvince}));
function openedName(at, lang = LANG) {
  if (at === 'TH') return lang === 'en' ? 'Thailand' : 'ประเทศไทย';
  const [code, , district] = at.split('/');
  if (district) { const d = state.districts.get(district); return (lang === 'en' ? d?.en : d?.th) || district; }
  const p = provinceByCode(code);
  return (lang === 'en' ? p?.en : p?.th) || code;
}
/**
 * (0.18.0 · TS-68) How the area has changed: the context Administrative Area publishes (population of the district,
 * province or country by month; the province's births and deaths, registered moves, people employed and electricity
 * by year), one chart at a time (js/context-trends.js). Starts the load the view on show still needs.
 */
/**
 * (0.23.0 · VP-04) A centre's panel ends with how its district has changed, as a district's view does (owner 2026-12-25
 * 09:27: the larger area is the context of the smaller, 3 > 2 > 1). Only a located centre with a district; redrawn alone.
 */
/**
 * (0.24.0 · VP-02) «จังหวัดนี้เทียบ 77 จังหวัด»: the province's figures against the 77 provinces from Administrative Area
 * (js/province-context.js, the same file in Commercial District). Read once by URL, as the area trends; a site without
 * Administrative Area shows no block. In a centre's panel the block is drawn alone when the file arrives.
 */
function provinceBlock(code) {
  if (!code || code === 'TH') return '';
  const s = state.pfig || (state.pfig = {doc: null, state: 'idle'});
  if (s.state === 'idle') {
    s.state = 'loading';
    fetchJSON(PROVINCE_FIGURES_FILE, {timeout: 60000})
      .then(doc => { if (!validProvinceFigures(doc)) throw new Error('Invalid province figures'); s.doc = freshness.figures(doc); s.state = 'ready'; })
      .catch(e => { s.state = 'error'; console.warn('province figures', e); })
      .finally(() => { if (state.data) refreshProvinceBlock(); });
  }
  if (!s.doc) return '';
  const p = provinceByCode(code);
  const name = LANG === 'en' ? p?.en || code : code === 'BKK' ? p?.th || code : `จังหวัด${p?.th || code}`;
  return provinceFiguresHTML(s.doc, code, {lang: LANG, name, href: adminURL(code)});
}
function refreshProvinceBlock() {
  if (state.panel.mode !== 'venue') { renderPanel(); return; }
  const v = currentVenue();
  const html = v?.located ? provinceBlock(v.provinceCode) : '';
  const old = document.getElementById('pf-block');
  if (old) { old.outerHTML = html; return; }
  const ctx = document.getElementById('ctx-trend');
  if (ctx && html) ctx.insertAdjacentHTML('beforebegin', html);
}
/**
 * (0.25.0 · VP-07) «โอกาส อุปสรรค ความเสี่ยง»: the evidence the centre's data files under the Location Intelligence
 * Profile's lenses (js/lens-cards.js, the same file in Commercial District; data/lens-cards.json, written only by
 * scripts/build-lens-cards.mjs). Only the centres «รอบศูนย์นี้» reads, with a point; read once, and drawn alone when the
 * file arrives. No score and no data colour: a card is one fact the panel already shows, filed by a fixed rule.
 */
function lensBlock(v) {
  if (!v || !inLocaleSet(v) || !v.located) return '';
  const s = state.lens || (state.lens = {doc: null, state: 'idle'});
  if (s.state === 'idle') {
    s.state = 'loading';
    fetchJSON(LENS_CARDS_FILE, {timeout: 60000})
      .then(doc => { if (!validLensCards(doc)) throw new Error('Invalid lens cards'); s.doc = freshness.cards(doc); s.state = 'ready'; })
      .catch(e => { s.state = 'error'; partial('data/lens-cards'); console.warn('lens cards', e); })
      .finally(() => { if (state.data) refreshLensBlock(); });
  }
  if (!s.doc) return '';
  return lensCardsHTML(s.doc, v.id, {lang: LANG, hint: LANG === 'en' ? 'from the data around the center, its district and its province' : 'จากข้อมูลรอบศูนย์ อำเภอ และจังหวัด'});
}
function refreshLensBlock() {
  if (state.panel.mode !== 'venue') return;
  const html = lensBlock(currentVenue());
  const old = document.getElementById('lens-block');
  if (old) { if (html) old.outerHTML = html; else old.remove(); return; }
  const next = document.getElementById('place-history') || document.getElementById('pf-block') || document.getElementById('ctx-trend');
  if (next && html) next.insertAdjacentHTML('beforebegin', html);
  else if (html) renderPanel();
}
function venueAt(v) { return v?.located && v.provinceCode && v.districtCode ? `${v.provinceCode}/D/${v.districtCode}` : ''; }
function venueContextHTML(v) { const at = venueAt(v); return at ? contextHTML(at) : ''; }
function refreshContext() {
  if (state.panel.mode !== 'venue') { renderPanel(); return; }
  const el = document.getElementById('ctx-trend');
  const html = venueContextHTML(currentVenue());
  if (el && html) el.outerHTML = html;
  else if (html) renderPanel();
}
function contextHTML(at) {
  const c = state.context;
  const view = viewFor(at, c.view);
  loadContext(view.id, contextFile(view.id, at));
  return contextSection(c.docs, at, {view: c.view, chip: c.chip, nameOf: openedName, lang: LANG, pending: c.loading, failed: c.failed});
}
/** Fetch one context file once; a 404 is a site that does not carry Administrative Area, and the section stays away. */
function loadContext(view, file) {
  const c = state.context;
  if (c.docs.has(file) || c.loading.has(file) || c.failed.has(file)) return;
  c.loading.add(file);
  fetchJSON(file, {timeout: 90000})
    .then(json => {
      const doc = contextDoc(view, json);
      if (!validContext(view, doc)) throw new Error(`Invalid trend file ${file}`);
      c.docs.set(file, doc);
    })
    .catch(e => { c.failed.add(file); console.warn('context trend', e); })
    .finally(() => { c.loading.delete(file); if (state.data) refreshContext(); });
}
// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one, or the centre that is open.
const market = createMarket({fetchJSON, dataset: 'shoppingcenter'});
/** An open centre of the page’s own set has its cards, «รอบศูนย์นี้», its hours and its list of shops above: the section adds the way to 2573. Without the file of the cards it answers itself. */
function marketView() {
  if (state.panel.mode === 'sub') return {code: `${provinceOfCode(state.sub)}/S/${state.sub}`};
  const {mode} = state.panel, v = currentVenue(), d = selectedDistrict(), own = v?.located && inLocaleSet(v) && state.lens?.state !== 'error';
  if (v) return hasPoint(v) ? {lon: v.lon, lat: v.lat, province: v.provinceCode, district: v.districtCode || '', venueId: v.scId || v.id, answer: !own, skip: own ? ['around', 'inside', 'week'] : ['inside']} : {code: v.districtCode ? `${v.provinceCode}/D/${v.districtCode}` : v.provinceCode || ''};
  return d ? {code: `${d.province}/D/${d.code}`} : mode === 'overview' ? {code: values().province || 'TH'} : null;
}

function renderPanel() {
  const view = $('panel-view');
  const mode = state.panel.mode;
  const asOf = state.data.meta?.asOf || '';
  renderCrumbs();
  syncEyeToggle();
  let html = '', cardHtml = '', cardLabel = 'ข้อค้นพบแรก';
  const f = values();
  if (mode === 'district') {
    const d = selectedDistrict();
    const ranked = [...state.districtModel.areas].filter(a => a.count > 0).sort((a, b) => b.density - a.density || b.count - a.count);
    const area = state.districtModel.areas.find(a => a.id === d.code) || {...d, count: 0, density: 0};
    const rank = ranked.findIndex(a => a.id === d.code) + 1;
    const profile = {...buildDistrictProfile({area, rows: state.baseRows, rank, of: ranked.length, ...statusRows({district: d.code, province: ''})}),
      ...(state.subLevel ? {boundary: `ขอบเขตเขต/อำเภอ กรมแผนที่ทหาร (RTSD) ชุดเดียวกับ CityMETER · ขอบเขต${subs.word(state.subLevel)}: CityMETER`} : {})};
    html = renderDistrict(profile, {asOf, shops: shopMeta(), subareas: subareasHTML()}) + openedSection(openedState(), `${d.province}/D/${d.code}`, {nameOf: openedName, lang: LANG})
      + provinceBlock(d.province) + contextHTML(`${d.province}/D/${d.code}`);
    cardHtml = mapCardDistrict(profile); cardLabel = 'เขตที่เลือก';
  } else if (mode === 'sub') {
    // The district's own panel over the venues of one subdistrict; its province and its district are its context, as a centre's.
    const d = selectedDistrict(), profile = subProfile(), word = subs.wordOf(d.code);
    html = profile ? renderDistrict(profile, {asOf, shops: shopMeta()}) + provinceBlock(d.province) + contextHTML(`${d.province}/D/${d.code}`) : `<p class="hint" role="status">กำลังอ่านขอบเขต${word}</p>`;
    cardHtml = mapCardDistrict(profile); cardLabel = `${word}ที่เลือก`;
  } else if (mode === 'venue') {
    const v = currentVenue();
    const detail = state.detail?.id === v?.id ? state.detail : cachedDetail(v?.id, state.data.meta?.detail?.shards);
    const profile = buildVenueProfile({row: v, detail, byId: state.byId, districts: state.districts});
    const tenants = tenantSelection.state.id === v?.id ? tenantSelection.state : null;
    const peers = state.tenantIndex ? comparePeers(state.tenantIndex, v, state.byId) : null;
    html = renderVenue(profile, {asOf, shops: shopMeta(), buildings: venueHostFeatures(), pinState: state.pinBuildings?.stateOf(v?.id), detailError: state.detailError, tenants, peers, site: state.sites.get(v?.id) || null, model: state.models?.entry(v?.id) || null, transit: state.stationMeta,
      look: lookLinks(profile, state.look.id === v?.id ? state.look.view : null), locale: localeHTML(v), glance: localeGlanceHead(v)}) + lensBlock(v) + placesHTML(v) + (v?.located ? provinceBlock(v.provinceCode) : '') + venueContextHTML(v);
    ensurePlaces(v);
    cardHtml = mapCardVenue(profile, {tenants}); cardLabel = 'สถานที่ที่เลือก';
  } else if (mode === 'pending') {
    const c = pendingCard();
    html = renderPending(c, {asOf});
    cardHtml = mapCardPending(c); cardLabel = 'รายการที่เลือก';
  } else if (mode === 'brand') {
    const b = currentBrand();
    html = b ? renderBrand(b, {meta: state.tenantIndex.meta, limit: state.brandLimit})
      : state.tenantIndexState === 'error' ? '<p class="hint">โหลดรายชื่อร้านไม่สำเร็จ <button type="button" class="link-button" data-action="retry-index">ลองอีกครั้ง</button></p>'
      : '<p class="hint" role="status">กำลังโหลดรายชื่อร้าน…</p>';
    cardHtml = mapCardBrand(b); cardLabel = 'แบรนด์ที่เลือก';
  } else if (mode === 'station') {
    const sp = stationProfile();
    html = renderStation(sp, {asOf, shops: shopMeta(), transit: state.stationMeta, subject: subjectWord()});
    cardHtml = mapCardStation(sp, {subject: subjectWord()}); cardLabel = 'สถานีที่เลือก';
  }
  if (!html && f.search) {
    const results = searchAll(f.search, {rows: state.all, pending: state.pending});
    ensureTenantIndex();
    const brands = state.tenantIndex ? searchBrands(state.tenantIndex, f.search) : null;
    html = renderSearch(results, {pending: state.pending, districts: state.districts, asOf, brands, shops: shopMeta()});
    cardHtml = mapCardSearch(results, {brands}); cardLabel = 'ผลค้นหา';
  } else if (!html) {
    const readCode = readingProvince();
    const insight = state.insight;
    const areas = state.districtModel.areas;
    const model = buildOverviewModel({rows: state.rows, scopeRows: state.scopeRows, areas, kind: 'district', readCode, ...statusRows({province: readCode || f.province})});
    const provinces = (state.provinceModel?.provinces || []).filter(p => p.count > 0).sort((a, b) => b.count - a.count);
    html = renderOverview({stands: readStands(), insight, model, focusMode: focusMode(), readCode: f.province || (focusMode() === 'none' ? '' : readCode), national: !f.province, subject: subjectWord(), asOf, provinces, shops: shopMeta(), transit: state.stationMeta,
      others: otherTypes(f, f.province || (focusMode() === 'none' ? '' : readCode))});
    html += openedSection(openedState(), f.province || 'TH', {nameOf: openedName, lang: LANG}) + provinceBlock(f.province) + contextHTML(f.province || 'TH');
    cardHtml = state.stands ? standsCard(state.stands, {unit: STANDS_UNIT, crumb: subjectName()}) : mapCardAha(insight, {mode: focusMode(), subject: subjectWord()});
  }
  disposeLocaleChart();
  view.innerHTML = html;
  market.mount(view, marketView());
  view.dataset.mode = mode;
  if (mode === 'venue') { refineLook(currentVenue()); mountLocale(); }
  // Detail views (district, venue, record) put their heading first: the dataset title, search and
  // filters step aside, and the back button joins the breadcrumb row.
  const detail = mode !== 'overview';
  $('panel').classList.toggle('is-detail', detail);
  $('panel-back').hidden = !detail;
  renderMapCard(cardHtml, cardLabel, mode === 'overview' ? (f.search ? 'search' : 'aha') : mode === 'sub' ? 'district' : mode);
  const key = `${mode}:${state.panel.id}:${f.province}:${f.search}`;
  if (key !== renderPanel.lastKey) $('panel').scrollTop = 0;
  renderPanel.lastKey = key;
}

/**
 * Street View facing the venue's building (D37): once the venue's buildings are drawn, read the basemap roads round
 * its main building (js/look-around.js) and give the panel's Street View link a viewpoint on the road in front of it
 * with the angle at the building. Until then (or with no road within 250 m) the link opens Google's panorama nearest
 * the venue point at Google's own angle. Patches the link in place; the next panel render reads the same view.
 */
function refineLook(v) {
  if (!v || !hasPoint(v)) return;
  const features = venueHostFeatures();
  const key = `${v.id}|${features.map(f => f.properties?.host_id || f.id || '').join(',')}|${state.tileTemplate ? 1 : 0}`;
  if (state.look.key === key) return;
  state.look = {id: v.id, key, view: state.look.id === v.id ? state.look.view : null};
  if (!state.tileTemplate) return; // the TileJSON is still on its way; the next render tries again
  state.lookReader ||= createLookReader({tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : '')});
  const target = lookTarget(v, features);
  state.lookReader.read(lookBBox(target)).then(({roads, overheads, buildings}) => {
    if (state.look.key !== key) return;
    const view = streetViewView({target, roads, overheads, occluders: buildings});
    state.look.view = view;
    const link = document.querySelector('#panel-view a[data-look="streetview"]');
    if (!link || currentVenue()?.id !== v.id) return;
    const next = lookLinks({row: v}, view).find(l => l.id === 'streetview');
    if (next) { link.href = next.href; link.title = next.title; }
  }).catch(e => console.warn('Street View viewpoint unavailable', e.message || e));
}

/**
 * Phones: the map comes first (owner instruction 2026-10-25 18:49). A compact card over the map
 * carries the reading of the current level — the Aha, the venue (logo, name, strongest figure),
 * the district or the record — with one emphasised button that opens the panel.
 * Desktop hides the card (the side panel is always there).
 */
function renderMapCard(html, label, kind) {
  const el = $('map-aha');
  el.innerHTML = html;
  el.setAttribute('aria-label', label);
  el.dataset.kind = kind;
  document.querySelector('.map-panel').dataset.card = html ? kind : '';
  el.hidden = !html || $('panel').classList.contains('is-open');
}

function pushHistory() { state.history.push({...state.panel}); if (state.history.length > 20) state.history.shift(); }

function goBack() {
  // Every level is a browser history entry (citymeter-shell): go up the way the browser's button does.
  if (nav.canGoBack()) { nav.back(); return; }
  const previous = state.history.pop();
  // A subdistrict opened from a link: up to its district, in the same browser entry.
  if (!previous && state.sub) { state.panel = {mode: 'district', id: openDistrict()}; state.fell = true; update({fit: true}); return; }
  const leaving = state.panel.mode;
  state.panel = previous && previous.mode !== 'overview' ? previous : overviewPanel();
  if (state.panel.mode === 'venue') openVenueDetail(state.panel.id);
  update({fit: ['district', 'sub', 'station'].includes(leaving) || state.panel.mode !== 'overview'});
}

function selectDistrict(code, {fromMap = false} = {}) {
  const d = state.districts.get(code);
  if (!d) return;
  if (state.panel.mode !== 'district' || state.panel.id !== code) pushHistory();
  state.focusAreaIds = [];
  state.panel = {mode: 'district', id: code};
  closeMobilePanel({refit: false, focus: false}); // phones: the map first, the card opens the details
  update({camera: false});
  if (state.loaded) { fitArea(d.feature); state.lastPreset = cameraPreset(); }
  announce(`${districtLabel(d)} ${num(state.baseRows.length)} แห่ง`);
}

function openVenueDetail(id) {
  tenantSelection.select(id);
  ensureTenantIndex();
  ensureLocale(id);
  // An English page keeps the address, operator and hours as the sources write them (js/lang.js noteDetail).
  const noted = d => noteDetail(d, {hours: d?.hours ? [hoursShort(d.hours)] : []});
  state.detail = noted(cachedDetail(id, state.data.meta?.detail?.shards));
  state.detailError = false;
  if (state.detail) return;
  loadDetail(id, {shards: state.data.meta?.detail?.shards || 32}).then(d => {
    if (state.panel.mode !== 'venue' || state.panel.id !== id) return;
    state.detail = noted(d); renderPanel();
  }).catch(e => {
    console.warn('Venue detail', e);
    if (state.panel.mode === 'venue' && state.panel.id === id) { state.detailError = true; renderPanel(); }
  });
}

/* ---------- Venue Locale Insight (“รอบศูนย์นี้”, js/venue-locale.js) ---------- */
const localeShards = () => cachedLocaleMeta()?.shards || 64;
const localeOpen = id => state.panel.mode === 'venue' && state.panel.id === id;

/**
 * The center's record of data/crossing (0.12.0, across a river through the nearest crossing): one promise per center that
 * never rejects (a failure is said with PARTIAL and the figures stay straight-line); the facts, the residents and the two
 * places files wait for it, so a figure never changes after it is drawn.
 */
function ensureCrossing(id) {
  const L = state.locale;
  if (L.crossId === id && L.crossP) return L.crossP;
  L.crossId = id;
  L.crossP = loadCrossingMeta().then(meta => loadCrossing(id, {shards: meta.shards}))
    .catch(e => { console.warn('Venue locale crossing', e); partial('data/crossing'); if (L.crossId === id) L.crossP = null; return null; });
  return L.crossP;
}

/**
 * The center's record of data/profile (0.14.0: 13 more datasets counted under the rule; 0.15.0: 15, parks and places of worship among them, the profiles of each group, the
 * price level of all readings and the centers with alike surroundings): one promise per center that never rejects — the
 * facts wait for it, so the chart is drawn once with every dataset; a failure is said with PARTIAL and the section reads
 * the base release as before.
 */
function ensureProfile(id) {
  const L = state.locale;
  if (L.profId === id && L.profP) return L.profP;
  L.profId = id; L.profState = 'loading';
  L.profP = loadProfileMeta().then(meta => loadProfile(id, {shards: meta.shards})).then(rec => { if (L.profId === id) L.profState = rec ? 'ready' : 'empty'; return rec; })
    .catch(e => { console.warn('Venue profile', e); partial('data/profile'); if (L.profId === id) { L.profState = 'error'; L.profP = null; } return null; });
  return L.profP;
}
const profileSettled = id => state.locale.profId === id && ['ready', 'empty', 'error'].includes(state.locale.profState);

/** Load meta (once) and the facts shard of a venue of the centre set (inLocaleSet); re-draw the section when they arrive. */
function ensureLocale(id) {
  const row = state.byId.get(id);
  if (!inLocaleSet(row)) return;
  const L = state.locale;
  if (L.factsId !== id) { L.factsId = id; L.factsState = 'idle'; }
  if (L.priorsId !== id) { L.priorsId = id; L.priorsState = cachedLocalePriors(id, localeShards()) && cachedLocaleSignals(id, localeShards()) ? 'ready' : 'idle'; }
  const crossing = row.located ? ensureCrossing(id) : Promise.resolve(null);
  const profile = row.located ? ensureProfile(id) : Promise.resolve(null);
  const cachedMeta = cachedLocaleMeta();
  if (cachedMeta && cachedLocaleFacts(id, cachedMeta.shards) && (!row.located || cachedLocaleFacts(id, cachedMeta.shards).rule === 'crossing' || L.crossP == null) && (!row.located || profileSettled(id))) {
    L.metaState = 'ready'; L.factsState = 'ready';
    ensureLocalePriors(id);
    ensureLocaleResidents(id);
    return;
  }
  if (L.metaState !== 'ready') L.metaState = 'loading';
  ensureAdminUnits();
  loadLocaleMeta().then(meta => {
    L.metaState = 'ready';
    L.factsState = 'loading';
    return Promise.all([loadLocaleFacts(id, {shards: meta.shards}), crossing, profile]).then(([f]) => { if (L.factsId === id) L.factsState = f ? 'ready' : 'empty'; });
  }).catch(e => {
    console.warn('Venue locale', e);
    partial('data/locale');
    if (L.metaState !== 'ready') L.metaState = 'error'; else if (L.factsId === id) L.factsState = 'error';
  }).finally(() => { if (localeOpen(id)) refreshLocale(); });
  // the hypotheses are part of the section from 0.6.0 (owner 2026-11-18: visuals first): fetched beside the facts
  ensureLocalePriors(id);
  ensureLocaleResidents(id);
}

/**
 * (0.23.0 · VP-05) The unit of each centre in Administrative Area (data/admin-units.json, js/venue-locale.js adminLine),
 * read once beside the locale meta; a failure is said once and the area block goes on without the link.
 */
function ensureAdminUnits() {
  const a = state.adminUnits || (state.adminUnits = {state: 'idle'});
  if (a.state !== 'idle') return;
  a.state = 'loading';
  fetchJSON('data/admin-units.json', {timeout: 60000})
    .then(doc => { setAdminUnits(doc); a.state = 'ready'; })
    .catch(e => { a.state = 'error'; partial('data/admin-units'); console.warn('admin units', e); })
    .finally(() => { const v = currentVenue(); if (v && localeOpen(v.id)) refreshLocale(); });
}

/** Registered residents around the center (modelled, 0.8.0): data/residents beside the facts; only its zone is redrawn. */
function ensureLocaleResidents(id, {focus = ''} = {}) {
  const row = state.byId.get(id);
  if (!inLocaleSet(row) || !row.located) return;
  const L = state.locale;
  if (L.resId !== id) { L.resId = id; L.resState = 'idle'; }
  ensureLocaleCompare(id);
  ensureLocaleResidentsMap(id);
  ensureLocaleVisitors(id);
  ensureLocaleWork(id);
  const rmeta = cachedResidentsMeta();
  const ruled = rec => rec && (rec.rule === 'crossing' || !L.crossP); // drawn once, under the rule when it loads
  if (rmeta && ruled(cachedResidents(id, rmeta.shards))) { L.resState = 'ready'; return; }
  if (L.resState === 'loading' || L.resState === 'ready' || L.resState === 'empty') return;
  L.resState = 'loading';
  loadResidentsMeta().then(meta => Promise.all([loadResidents(id, {shards: meta.shards}), ensureCrossing(id)])).then(([rec]) => { if (L.resId === id) L.resState = rec ? 'ready' : 'empty'; })
    .catch(e => { console.warn('Venue locale residents', e); partial('data/residents'); if (L.resId === id) L.resState = 'error'; })
    .finally(() => { if (localeOpen(id)) { refreshLocaleResidents({focus}); refreshLocaleVisitors(); refreshLocaleWork(); } });
}

/**
 * The places visitors use around the center (data/visitors-map, 0.9.4; owner 2026-11-20 19:35): optional, beside the
 * residents; only its zone is redrawn when its record arrives, and again when the lines or the subdistrict outlines it
 * borrows from the residents map arrive.
 */
function ensureLocaleVisitors(id, {focus = ''} = {}) {
  const L = state.locale;
  if (L.visId !== id) { L.visId = id; L.visState = 'idle'; }
  const vm = cachedVisitorsMeta();
  if (vm && (r => r && (r.rule === 'crossing' || !L.crossP))(cachedVisitors(id, vm.shards))) { L.visState = 'ready'; return; }
  if (L.visState !== 'idle') return; // after an error, only the retry button asks again
  L.visState = 'loading';
  loadVisitorsMeta().then(meta => Promise.all([loadVisitors(id, {shards: meta.shards}), ensureCrossing(id)])).then(([rec]) => { if (L.visId === id) L.visState = rec ? 'ready' : 'empty'; })
    .catch(e => { console.warn('Venue locale visitors', e); partial('data/visitors-map'); if (L.visId === id) L.visState = 'error'; })
    .finally(() => { if (localeOpen(id)) refreshLocaleVisitors({focus}); });
}

/** What the glance reads for a venue: the facts and the three optional files as far as they are loaded. */
function glanceArgs(v) {
  const meta = cachedLocaleMeta(), L = state.locale, rmeta = cachedResidentsMeta(), vm = cachedVisitorsMeta(), wm = cachedWorkMeta();
  return {meta, facts: meta ? cachedLocaleFacts(v.id, meta.shards || 64) : null,
    residentsMeta: rmeta, residents: rmeta ? cachedResidents(v.id, rmeta.shards) : null, residentsState: L.resId === v.id ? L.resState : 'idle',
    visitorsMeta: vm, visitors: vm ? cachedVisitors(v.id, vm.shards) : null, visitorsState: L.visId === v.id ? L.visState : 'idle',
    workMeta: wm, work: wm ? cachedWork(v.id, wm.shards) : null, workState: L.workId === v.id ? L.workState : 'idle'};
}

/** The glance in the venue head: its four tiles once the facts are there, else an empty holder the redraw fills. */
function localeGlanceHead(v) {
  if (!inLocaleSet(v) || !v.located) return '';
  return renderLocaleGlance(v, glanceArgs(v), {where: 'head'}) || `<div class="locale-glance in-head" id="locale-glance-head" data-venue="${v.id}" hidden></div>`;
}

/** Replace the glance where it is drawn (the section and the venue head); the rest stays as it is. */
function refreshLocaleGlance() {
  const v = currentVenue();
  if (!v || !inLocaleSet(v)) return;
  const args = glanceArgs(v);
  const inSection = $('locale-glance'), inHead = $('locale-glance-head');
  if (inSection && inSection.dataset.venue === v.id) { const html = renderLocaleGlance(v, args); if (html) inSection.outerHTML = html; }
  if (inHead && inHead.dataset.venue === v.id) { const html = renderLocaleGlance(v, args, {where: 'head'}); if (html) inHead.outerHTML = html; }
}

/** The shops of the list the panel shows, for the formats block (tenants.js#shopListSummary); null until the list loads. */
function shopRolesOf(v) {
  const t = tenantSelection.state.id === v?.id ? tenantSelection.state : null;
  if (!t?.roster) return null;
  return shopListSummary(t.roster.items);
}

/** Replace only the visitors zone (the rest of the section stays as it is). */
function refreshLocaleVisitors({focus = ''} = {}) {
  refreshLocaleGlance();
  const v = currentVenue(), section = $('venue-locale'), el = $('locale-visitors'), meta = cachedLocaleMeta();
  if (!v || !meta || !section || section.dataset.venue !== v.id || !el) return;
  const vm = cachedVisitorsMeta(), rmeta = cachedResidentsMeta(), L = state.locale;
  el.outerHTML = renderLocaleVisitors(v, {meta, facts: cachedLocaleFacts(v.id, meta.shards || 64), visitorsMeta: vm,
    visitors: vm ? cachedVisitors(v.id, vm.shards) : null, visitorsState: L.visId === v.id ? L.visState : 'idle',
    residentsMeta: rmeta, residents: rmeta ? cachedResidents(v.id, rmeta.shards) : null, residentsMap: residentsMapOf(v.id)});
  if (focus) $('locale-visitors')?.querySelector(focus)?.focus({preventScroll: true});
}

/**
 * The places people come to work and study (data/work-study-map, 0.9.5; at the owner's request of 2026-11-20 as a map of its own, places counted with the people beside them): optional, after the visitors, drawn the same way.
 */
function ensureLocaleWork(id, {focus = ''} = {}) {
  const L = state.locale;
  if (L.workId !== id) { L.workId = id; L.workState = 'idle'; }
  const wm = cachedWorkMeta();
  if (wm && (r => r && (r.rule === 'crossing' || !L.crossP))(cachedWork(id, wm.shards))) { L.workState = 'ready'; return; }
  if (L.workState !== 'idle') return; // after an error, only the retry button asks again
  L.workState = 'loading';
  loadWorkMeta().then(meta => Promise.all([loadWork(id, {shards: meta.shards}), ensureCrossing(id)])).then(([rec]) => { if (L.workId === id) L.workState = rec ? 'ready' : 'empty'; })
    .catch(e => { console.warn('Venue locale work and study', e); partial('data/work-study-map'); if (L.workId === id) L.workState = 'error'; })
    .finally(() => { if (localeOpen(id)) refreshLocaleWork({focus}); });
}

/** Replace only the work-and-study zone (the rest of the section stays as it is). */
function refreshLocaleWork({focus = ''} = {}) {
  refreshLocaleGlance();
  const v = currentVenue(), section = $('venue-locale'), el = $('locale-work'), meta = cachedLocaleMeta();
  if (!v || !meta || !section || section.dataset.venue !== v.id || !el) return;
  const wm = cachedWorkMeta(), rmeta = cachedResidentsMeta(), L = state.locale;
  el.outerHTML = renderLocaleWork(v, {meta, facts: cachedLocaleFacts(v.id, meta.shards || 64), workMeta: wm,
    work: wm ? cachedWork(v.id, wm.shards) : null, workState: L.workId === v.id ? L.workState : 'idle',
    residentsMeta: rmeta, residents: rmeta ? cachedResidents(v.id, rmeta.shards) : null, residentsMap: residentsMapOf(v.id)});
  if (focus) $('locale-work')?.querySelector(focus)?.focus({preventScroll: true});
}

/**
 * Roads, rail, rivers and station names over the residents map (data/residents-map, owner 2026-11-20 16:35): optional;
 * the map is redrawn when its record arrives and reads without it when it cannot load.
 */
function ensureLocaleResidentsMap(id, {focus = ''} = {}) {
  const L = state.locale;
  if (L.mapId !== id) { L.mapId = id; L.mapState = 'idle'; }
  const mm = cachedResidentsMapMeta();
  if (mm && cachedResidentsMap(id, mm.shards)) { L.mapState = 'ready'; return; }
  if (L.mapState !== 'idle') return;
  L.mapState = 'loading';
  loadResidentsMapMeta().then(meta => loadResidentsMap(id, {shards: meta.shards})).then(rec => { if (L.mapId === id) L.mapState = rec ? 'ready' : 'empty'; })
    .catch(e => { console.warn('Venue locale residents map', e); partial('data/residents-map'); if (L.mapId === id) L.mapState = 'error'; })
    .finally(() => { if (localeOpen(id)) { refreshLocaleResidents({focus}); refreshLocaleVisitors(); refreshLocaleWork(); } });
}

/** The lines of one center's residents map when they are loaded ({meta, rec}), else null. */
function residentsMapOf(id) {
  const mm = cachedResidentsMapMeta(), rec = mm ? cachedResidentsMap(id, mm.shards) : null;
  return rec ? {meta: mm, rec} : null;
}

/**
 * Every located center on two ranks (data/compare/residents-workers.json, one file for the session; 0.9.0, owner
 * 2026-11-20 11:27): drawn at the end of the residents zone, which is redrawn when it arrives.
 */
function ensureLocaleCompare(id, {focus = ''} = {}) {
  const L = state.locale;
  if (cachedCompare()) { L.cmpState = 'ready'; return; }
  if (L.cmpState === 'loading') return;
  L.cmpState = 'loading';
  loadCompare().then(() => { L.cmpState = 'ready'; })
    .catch(e => { console.warn('Venue locale comparison', e); partial('data/compare'); L.cmpState = 'error'; })
    .finally(() => { if (localeOpen(id)) refreshLocaleResidents({focus}); });
}

const venueOf = id => state.byId.get(id) || null;

/** Replace only the residents zone when its file arrives (the chart and the rest of the section stay as they are). */
function refreshLocaleResidents({focus = ''} = {}) {
  refreshLocaleGlance();
  const v = currentVenue(), section = $('venue-locale'), el = $('locale-residents'), meta = cachedLocaleMeta();
  if (!v || !meta || !section || section.dataset.venue !== v.id || !el) return;
  const rmeta = cachedResidentsMeta(), L = state.locale;
  el.outerHTML = renderLocaleResidents(v, {meta, facts: cachedLocaleFacts(v.id, meta.shards || 64), residentsMeta: rmeta,
    residents: rmeta ? cachedResidents(v.id, rmeta.shards) : null, residentsState: L.resId === v.id ? L.resState : 'idle',
    compare: cachedCompare(), compareState: L.cmpState, venueOf, residentsMap: residentsMapOf(v.id)});
  if (focus) $('locale-residents')?.querySelector(focus)?.focus({preventScroll: true});
}

function ensureLocalePriors(id, {focus = ''} = {}) {
  const L = state.locale;
  if (L.priorsId !== id) { L.priorsId = id; L.priorsState = 'idle'; }
  if (L.priorsState === 'ready' || L.priorsState === 'loading') return;
  L.priorsState = 'loading';
  loadLocaleMeta().then(meta => loadLocalePriors(id, {shards: meta.shards})).then(() => { if (L.priorsId === id) L.priorsState = 'ready'; })
    .catch(e => { console.warn('Venue locale priors', e); partial('data/locale'); if (L.priorsId === id) L.priorsState = 'error'; })
    .finally(() => { if (localeOpen(id)) refreshLocalePriors({focus}); });
}

/**
 * Replace only the prior zone when the hypotheses arrive (the chart and the rest of the section stay as they are). When
 * the section is not drawn with its facts yet, it draws the zone itself once they arrive.
 */
function refreshLocalePriors({focus = ''} = {}) {
  const v = currentVenue(), section = $('venue-locale'), el = $('locale-priors'), meta = cachedLocaleMeta();
  if (!v || !meta || !section || section.dataset.venue !== v.id || !el) return;
  const shards = meta.shards || 64, L = state.locale;
  registerLocaleSignalNames(cachedLocaleSignals(v.id, shards));
  setLocaleShopList(v.id, shopRolesOf(v));
  const data = localeData(v);
  el.outerHTML = renderLocalePriors(v, {meta: data.meta, facts: data.facts, priors: cachedLocalePriors(v.id, shards), signals: cachedLocaleSignals(v.id, shards), priorsState: L.priorsId === v.id ? L.priorsState : 'idle', profile: profileParts(v, data)});
  if (focus) $('locale-priors')?.querySelector(focus)?.focus({preventScroll: true});
}

/**
 * The locale meta and the center's facts as the section reads them: with the profile layer when its record is there
 * (js/venue-profile.js profileMeta, profileFacts), else the base release as it is.
 */
function localeData(v) {
  const base = cachedLocaleMeta();
  if (!base || !v) return {meta: base, facts: null, pm: null, rec: null};
  const facts = cachedLocaleFacts(v.id, base.shards || 64);
  const pm = cachedProfileMeta(), rec = pm && v.located ? cachedProfile(v.id, pm.shards) : null;
  if (!pm || !rec || !facts) return {meta: base, facts, pm: null, rec: null};
  return {meta: profileMeta(base, pm), facts: profileFacts(facts, rec, pm), pm, rec};
}
/** The parts of the section that read data/profile: the who block's extras and the centers with alike surroundings. */
function profileParts(v, {meta, pm, rec}) {
  if (!pm || !rec) return null;
  const radius = localeOptions().radius;
  const ids = alikeIds(rec, radius);
  const gaps = state.tenantIndex ? alikeGaps(state.tenantIndex, v, ids, state.byId) : null;
  const gapsState = state.tenantIndex ? 'ready' : state.tenantIndexState === 'error' ? 'error' : 'loading';
  return {who: whoExtras(meta, pm, rec, {radius}), alike: alikeBlockHTML(v, meta, pm, rec, {radius, venueOf, gaps, gapsState})};
}

/** The section HTML for the venue panel ('' outside the centre set). */
function localeHTML(v) {
  if (!inLocaleSet(v)) return laterHTML(v);
  const L = state.locale;
  const data = localeData(v), meta = data.meta;
  const shards = meta?.shards || 64;
  if (meta) { registerLocaleDictionary(meta); registerLocaleNames(cachedLocaleFacts(v.id, shards)); registerLocaleSignalNames(cachedLocaleSignals(v.id, shards)); }
  const rmeta = cachedResidentsMeta();
  setLocaleShopList(v.id, shopRolesOf(v));
  return renderLocale(v, {
    meta, facts: data.facts, priors: meta ? cachedLocalePriors(v.id, shards) : null, signals: meta ? cachedLocaleSignals(v.id, shards) : null, profile: profileParts(v, data),
    metaState: L.metaState, factsState: L.factsId === v.id ? L.factsState : 'idle', priorsState: L.priorsId === v.id ? L.priorsState : 'idle',
    residentsMeta: rmeta, residents: rmeta ? cachedResidents(v.id, rmeta.shards) : null, residentsState: L.resId === v.id ? L.resState : 'idle',
    compare: cachedCompare(), compareState: L.cmpState, venueOf, residentsMap: residentsMapOf(v.id),
    visitorsMeta: cachedVisitorsMeta(), visitors: cachedVisitorsMeta() ? cachedVisitors(v.id, cachedVisitorsMeta().shards) : null, visitorsState: L.visId === v.id ? L.visState : 'idle',
    workMeta: cachedWorkMeta(), work: cachedWorkMeta() ? cachedWork(v.id, cachedWorkMeta().shards) : null, workState: L.workId === v.id ? L.workState : 'idle',
  });
}

function disposeLocaleChart() { try { state.localeChart?.(); } catch {} state.localeChart = null; }

/** Draw the amCharts dot plot into the section once its facts are there. */
function mountLocale() {
  disposeLocaleChart();
  const v = currentVenue();
  const el = $('locale-chart');
  if (!v || !el) return;
  const {meta, facts} = localeData(v);
  if (meta && facts?.ring) state.localeChart = mountLocaleChart(el, {meta, facts, row: v});
}

/** Replace only the section (the rest of the panel keeps its open details and scroll); focus a control again. */
function refreshLocale({focus = ''} = {}) {
  const v = currentVenue();
  const el = $('venue-locale');
  if (!v || !el || el.dataset.venue !== v.id) { if (v && state.panel.mode === 'venue' && inLocaleSet(v)) renderPanel(); return; }
  disposeLocaleChart();
  el.outerHTML = localeHTML(v);
  mountLocale();
  refreshLocaleGlance();
  if (focus) $('venue-locale')?.querySelector(focus)?.focus({preventScroll: true});
}

function onLocaleToggle(event) {
  const d = event.target;
  if (!(d instanceof HTMLDetailsElement) || !d.dataset.localeOpen) return;
  const key = d.dataset.localeOpen;
  if (localeOptions().open[key] === d.open) return;
  setLocaleOption('open', {[key]: d.open});
}

// Every way in (pin, building, dot, list, search, URL) takes the same path; fromMap is kept for callers.
function selectVenue(id, {fromMap = false} = {}) {
  const r = state.byId.get(id);
  if (!r) return;
  if (state.panel.mode !== 'venue' || state.panel.id !== id) pushHistory();
  state.panel = {mode: 'venue', id};
  state.models?.ensure(id);
  openVenueDetail(id);
  closeMobilePanel({refit: false, focus: false}); // phones: the map first, the card opens the details
  update({camera: false});
  state.framed = null;
  if (state.loaded) { frameVenue(r); state.lastPreset = cameraPreset(); }
  announce(`เลือก ${r.name}`);
}

function selectPending(index, {fromMap = false} = {}) {
  const c = buildPendingCard(state.pending, Number(index), state.districts);
  if (!c) return;
  pushHistory();
  state.panel = {mode: 'pending', id: String(index)};
  closeMobilePanel({refit: false, focus: false});
  update({camera: false});
  if (state.loaded) { framePoint(state.map, [c.lon, c.lat], {preset: cameraPreset(), zoom: 15.5, offset: boxOffset(), animate: animate()}); state.lastPreset = cameraPreset(); }
  announce(`${contextState(c.reviewed)} ${c.name}`);
}

/**
 * Open an operating rail station of CityMETER · Transit (as CityMETER · Hotel): the venues of the filters within
 * STATION_RADIUS_M (straight line) of its reference point, framed with the radius drawn on the map.
 */
function selectStation(id) {
  const s = state.stationById.get(id);
  if (!s) return;
  if (state.panel.mode !== 'station' || state.panel.id !== id) pushHistory();
  state.focusAreaIds = [];
  state.panel = {mode: 'station', id};
  closeMobilePanel({refit: false, focus: false});
  update({camera: false});
  if (state.loaded) { fitStation(s); state.lastPreset = cameraPreset(); }
  announce(`สถานี${s.name} ${num(stationProfile()?.rows.length || 0)} แห่งในระยะ ${meters(STATION_RADIUS_M)}`);
}
/** The station's radius (and a margin) in the free map box. */
function fitStation(s = currentStation(), {instant = false} = {}) {
  if (!s || !state.loaded) return;
  const r = STATION_RADIUS_M + 150, dLat = r / 110574, dLon = r / (111320 * Math.cos((s.lat * Math.PI) / 180));
  const LB = maplibregl.LngLatBounds;
  const bounds = new LB([s.lon - dLon, s.lat - dLat], [s.lon + dLon, s.lat + dLat]);
  fitBounds(bounds, {instant, maxZoom: 16.5, points: [[s.lon - dLon, s.lat - dLat], [s.lon + dLon, s.lat - dLat], [s.lon + dLon, s.lat + dLat], [s.lon - dLon, s.lat + dLat]]});
}

/** Load the shop-list index once (brand search, brand view, nearby centres); a brand from the URL opens when it arrives. */
/** The shop lists and the waiting places, for the names a reader may type (js/find.js); without them the rest is still found. */
async function openNames() {
  ensureTenantIndex();
  for (let i = 0; i < 60 && state.tenantIndexState === 'loading'; i++) await new Promise(resolve => setTimeout(resolve, 250));
}
function ensureTenantIndex() {
  if (state.tenantIndex || state.tenantIndexState === 'loading') return;
  state.tenantIndexState = 'loading';
  loadTenantIndex().then(index => {
    state.tenantIndex = noteBrands(rollUpSubAreas(index, state.all, state.byId)); state.tenantIndexState = 'ready';
    const role = shopListsChanged();
    const key = state.pendingBrand;
    state.pendingBrand = '';
    if (key && index.brands.has(key) && state.panel.mode === 'overview') { state.panel = {mode: 'brand', id: key}; update({fit: true}); return; }
    if (state.panel.mode === 'brand') { update({camera: false}); fitBrand(); return; }
    // Shop figures change everywhere at once (panel, lists, table); a ?role= from the URL now filters the map.
    update({fit: Boolean(role), camera: Boolean(role)});
  }).catch(e => { console.warn('Tenant index unavailable', e); state.tenantIndexState = 'error'; if (state.panel.mode === 'brand') renderPanel(); });
}

/** Centre facilities named by research datasets with an official source (D22 filter, venue panel); optional. */
async function loadAmenities() {
  try {
    state.amenities = buildAmenities(await fetchJSON('data/venue-amenities.json', {timeout: 20000}));
    if (state.tenantIndex) { const role = shopListsChanged(); update({fit: Boolean(role), camera: Boolean(role)}); }
  } catch (e) { console.warn('Venue amenities unavailable', e); }
}

/**
 * D22: shop counts and what each venue has inside (roles of its shop list, sourced facilities) on every row, and the
 * options of the filter “ข้างในมี” (roles by how many countable venues list them, then facilities). Returns the role a
 * URL asked for once its option exists.
 */
function shopListsChanged() {
  applyShopLists(state.all, state.tenantIndex, state.amenities);
  const select = $('role'), current = select.value || state.pendingRole;
  const roles = roleVenueCounts(state.tenantIndex, state.all);
  const facilities = Object.keys(AMENITY_LABELS).map(kind => ({kind, venues: state.all.filter(r => r.countable && r._inside?.has(kind)).length})).filter(x => x.venues);
  select.replaceChildren(new Option('ทุกหมวด', ''));
  const shops = document.createElement('optgroup'); shops.label = 'ร้านในรายชื่อ';
  for (const {role, venues} of roles) shops.append(new Option(`${TENANT_ROLE_LABELS[role] || role} · ${num(venues)} แห่ง`, role));
  if (roles.length) select.append(shops);
  if (facilities.length) {
    const group = document.createElement('optgroup'); group.label = 'สิ่งอำนวยความสะดวก';
    for (const {kind, venues} of facilities) group.append(new Option(`${AMENITY_LABELS[kind]} · ${num(venues)} แห่ง`, kind));
    select.append(group);
  }
  select.disabled = !roles.length && !facilities.length;
  const ok = [...select.options].some(o => o.value === current);
  select.value = ok ? current : '';
  const restored = ok && current === state.pendingRole ? current : '';
  if (ok && current === state.pendingRole) state.pendingRole = '';
  return restored;
}

/** Brand view: the venues whose shop list has the brand, framed together; no district focus. */
function selectBrand(key) {
  if (!key) return;
  if (state.panel.mode !== 'brand' || state.panel.id !== key) pushHistory();
  state.panel = {mode: 'brand', id: key};
  state.brandLimit = 30;
  ensureTenantIndex();
  closeMobilePanel({refit: false, focus: false});
  update({camera: false});
  fitBrand();
  const b = currentBrand();
  if (b) announce(`${b.brand.name} พบใน ${num(b.places)} สถานที่`);
}
function fitBrand({instant = false} = {}) {
  const b = currentBrand();
  if (!state.loaded || !b) return;
  const pts = b.rows.filter(hasPoint);
  if (!pts.length) return;
  const LB = maplibregl.LngLatBounds;
  const bounds = new LB();
  pts.forEach(r => bounds.extend([r.lon, r.lat]));
  fitBounds(bounds, {instant, maxZoom: 15.5, points: pts.map(r => [r.lon, r.lat])});
  state.lastPreset = cameraPreset();
}

/**
 * The free part of the map in container pixels: below the toolbar, above whatever covers the
 * bottom (map card, legend, charts bar, open table, open phone sheet), left of the zoom control.
 */
function visibleBox() {
  const el = $('map'), r = el.getBoundingClientRect();
  const W = el.clientWidth, H = el.clientHeight;
  const shown = x => x && !x.hidden && x.offsetHeight > 0 && getComputedStyle(x).display !== 'none';
  let top = document.querySelector('.map-toolbar').getBoundingClientRect().bottom - r.top + 10;
  let bottom = H - 10;
  for (const x of [$('insights'), $('results'), $('map-legend'), $('map-aha')]) if (shown(x)) bottom = Math.min(bottom, x.getBoundingClientRect().top - r.top - 10);
  if (sheetOpen()) bottom = Math.min(bottom, window.innerHeight - $('panel').offsetHeight - r.top - 10);
  let right = W - 12;
  const nav = el.querySelector('.maplibregl-ctrl-top-right');
  if (nav?.offsetWidth) right = Math.min(right, nav.getBoundingClientRect().left - r.left - 8);
  const left = 12;
  if (bottom - top < 140) top = Math.max(4, bottom - 140); // very short screens borrow the toolbar strip
  return {left, top, right: Math.max(left + 120, right), bottom: Math.max(top + 120, bottom)};
}
/** Offset that puts a framed point in the middle of the free box (MapLibre flyTo `offset`). */
function boxOffset() {
  const b = visibleBox(), el = $('map');
  return [Math.round((b.left + b.right - el.clientWidth) / 2), Math.round((b.top + b.bottom - el.clientHeight) / 2)];
}

/**
 * Footprint and roof vertices of the venue's buildings, or a 90 m box round the pin while no building is known. On
 * terrain each point carries the ground it stands on as drawn (4th value, js/camera.js#fitBuilding): the roof at the
 * ground under the piece's centroid — where MapLibre lifts a fill-extrusion — the base at the lowest ground under it.
 */
function venuePoints(row, targets) {
  const terrain = Boolean(state.map?.terrain) && state.view3d;
  if (targets.length) return targets.flatMap(t => {
    if (!terrain) return t.ring.flatMap(([lng, lat]) => [[lng, lat, 0], [lng, lat, t.height]]);
    const {g, low} = ringGrounds(t.ring);
    return t.ring.flatMap(([lng, lat]) => [[lng, lat, 0, low], [lng, lat, t.height, g]]);
  });
  if (!hasPoint(row)) return [];
  const dLat = 45 / 110574, dLng = 45 / (111320 * Math.cos((row.lat * Math.PI) / 180));
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [[row.lon + a * dLng, row.lat + b * dLat, 0], [row.lon + a * dLng, row.lat + b * dLat, 12]]);
}
const targetsKey = targets => targets.map(t => `${t.ring.length}:${t.ring[0][0].toFixed(6)},${t.ring[0][1].toFixed(6)}:${t.height}`).sort().join('|');

/** Vertex mean of a ring ([lon, lat]): where MapLibre samples the ground of a fill-extrusion. */
function ringCentroid(ring) {
  const n = Math.max(1, ring.length - 1);
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += ring[i]?.[0] || 0; y += ring[i]?.[1] || 0; }
  return [x / n, y / n];
}
/**
 * Ground of a drawn piece on terrain (0 without): `g` at its centroid — its roof is at height + g — and `low`, the
 * lowest ground under its outline's vertices, where its walls meet the slope (CityMETER · Hotel 0.3.2). A sample whose
 * DEM tile has not arrived (0) is left out; `fallback` stands in for a missing centroid sample.
 */
function ringGrounds(ring, fallback = 0) {
  const map = state.map;
  if (!map?.terrain || !ring?.length) return {g: 0, low: 0};
  const g = groundAt(map, ringCentroid(ring)) || fallback;
  let low = g;
  for (let i = 0; i < ring.length - 1; i++) { const e = groundAt(map, ring[i]); if (e && e < low) low = e; }
  return {g, low};
}

/**
 * Venue camera (at the owner's request of 2026-10-25). The eye camera turns corner-on to
 * the building and fills the free part of the map with every footprint and roof vertex. Until the
 * pin's building is known the pin is framed the same way; the camera turns to the building when it
 * arrives (at most twice, never after the user has moved the map). 3D off: the same box, flat.
 */
function frameVenue(row, {instant = false} = {}) {
  const map = state.map;
  if (!map || !row) return;
  const targets = venueTargets();
  const points = venuePoints(row, targets);
  if (!points.length) {
    // No point of its own: the province it is in, so that the map and the card speak of the same place.
    const b = hasPoint(row) ? null : provinceBounds(state.provinceGeo, rowProvince(row), maplibregl.LngLatBounds);
    state.framed = null;
    if (b) fitBounds(b, {instant, maxZoom: 11});
    return;
  }
  const box = visibleBox();
  state.userCamera = false;
  // The ground the frame was computed on (0 off terrain or before its DEM tile arrives): onGroundChange refits when it moves.
  state.framed = {id: row.id, key: targetsKey(targets), refits: state.framed?.id === row.id ? state.framed.refits : 0,
    ground: hasPoint(row) ? groundAt(map, [row.lon, row.lat]) : 0};
  if (!state.view3d) {
    const b = points.reduce((acc, q) => acc.extend([q[0], q[1]]), new maplibregl.LngLatBounds([points[0][0], points[0][1]], [points[0][0], points[0][1]]));
    const W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
    fitPitched(map, b, {preset: 'plan', padding: {top: box.top, left: box.left, right: W - box.right, bottom: H - box.bottom}, maxZoom: 18.5, minZoom: 14, animate: animate() && !instant});
    return;
  }
  // Other drawn buildings (the venue's parent or components) should not stand between the camera and the venue.
  const others = (state.buildings?.displayedFeatures() || []).filter(f => !asList(f.properties?.venue_ids).includes(row.id) && f.properties?.render_as === 'extrusion')
    .flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties?.display_height_m) || 3})));
  const bearing = targets.length ? twoPointBearing(targets.map(t => t.ring), map.getBearing(), others) : map.getBearing();
  // On terrain: the other corners, opposite first (downhill of a building on a slope), when MapLibre would lift the
  // camera out of the ground (js/camera.js#fitBuilding).
  const alternates = targets.length ? [180, 90, -90].map(d => bearing + d) : [];
  fitBuilding(map, points, {box, bearing, alternates, maxZoom: targets.length ? 19.5 : 18, animate: animate() && !instant});
}

/**
 * The ground changed under the venue being looked at (terrain on or off, its DEM tiles arrived): the x-ray moves with
 * it, and the venue camera frames it again on the ground as drawn — unless the user moved the map; the re-frames of
 * refitVenueOnNewBuilding count here too (≤ 2).
 */
function onGroundChange() {
  if (!state.loaded) return;
  refreshMassing();
  const v = currentVenue();
  if (!v || !hasPoint(v) || !state.framed || state.framed.id !== v.id || state.userCamera || state.framed.refits >= 2) return;
  if (Math.abs(groundAt(state.map, [v.lon, v.lat]) - (state.framed.ground || 0)) < 3) return; // the frame still holds
  state.framed.refits++;
  frameVenue(v);
}

/** The pin's building arrived (or changed) after the venue was framed: turn to it, unless the user moved the map. */
function refitVenueOnNewBuilding() {
  const v = currentVenue();
  if (!v || !state.framed || state.framed.id !== v.id || state.userCamera || state.framed.refits >= 2) return;
  if (targetsKey(venueTargets()) === state.framed.key) return;
  state.framed.refits++;
  frameVenue(v);
}

/** Focus the first-Aha districts of the current reading (auto mode; URL stays clean). */
function exploreTop() { state.autoFocus = true; state.focusAreaIds = []; state.panel = overviewPanel(); state.history = []; update({fit: true}); closeMobilePanel(); }
/** Every district of a province in detail: province filter + areas=all. */
function allDistricts(code) {
  if (code && provinceByCode(code)) setProvinceFilter(code);
  state.autoFocus = false; state.focusAreaIds = []; state.panel = overviewPanel(); state.history = [];
  update({fit: true});
}
/** The whole country: no province, no focus. */
function showCountry() {
  $('province').value = ''; $('search').value = '';
  state.autoFocus = false; state.focusAreaIds = []; state.panel = overviewPanel(); state.history = [];
  update({fit: true});
}

function setProvinceFilter(code) {
  if (![...$('province').options].some(o => o.value === code)) {
    const o = document.createElement('option'); o.value = code; o.textContent = provinceByCode(code)?.th || code; $('province').append(o);
  }
  $('province').value = code;
}

/** Drill down into a province frame: the จังหวัด filter, overview, camera on the province (auto focus inside it). */
function selectProvince(code) {
  if (!provinceByCode(code)) return;
  setProvinceFilter(code);
  state.autoFocus = true; state.focusAreaIds = []; state.panel = overviewPanel(); state.history = [];
  update({fit: true});
  announce(`จังหวัด${provinceByCode(code).th}`);
}

function resetToOverview({fit = true} = {}) {
  state.focusAreaIds = []; state.autoFocus = true; state.panel = overviewPanel(); state.history = [];
  update({fit});
}

/**
 * D39: “ดูทุกประเภท” under the first view's figures shows every type in the area the line names — the province it read
 * stays (as the จังหวัด filter), so the reader sees those places, not another province's first finding.
 */
function showAllTypes(province = '') {
  $('group').value = '';
  if (province && !$('province').value && provinceByCode(province)) setProvinceFilter(province);
  state.panel = overviewPanel();
  update({fit: true});
}

function clearFilter(key) {
  if (key === 'all') { $('filters').reset(); return; }
  $(key).value = '';
  update({fit: key !== 'search'});
}

/**
 * (0.19.0 · TS-101) Place histories within 1 · 3 · 5 km of a centre (js/place-history.js, the same file in Commercial
 * District): students by year, the other centres by the year they opened and the latest staff round of health
 * facilities, straight-line rings from data/place-history/ (meta.json once, then the venue's shard). Only the centres
 * «รอบศูนย์นี้» reads; a centre without a point says so. When a file arrives only the section is redrawn.
 */
function placesHTML(v) {
  if (!v || !inLocaleSet(v)) return '';
  const p = state.places;
  const title = {th: 'สถานที่รอบศูนย์นี้เปลี่ยนไปอย่างไร', en: 'How the places around this center have changed'};
  if (!v.located) return placesSection(null, null, {title, lang: LANG, unplaced: true});
  const meta = p.meta;
  const n = meta ? shardOf(v.id, meta.shards) : -1;
  const shard = meta ? p.shards.get(n) : null;
  // (0.29.0) a center that joined between two reads of the histories: “not counted yet”, never “no point”
  if (shard && !shard[v.id] && meta.later?.ids?.includes(v.id)) return `<section class="trend place-history" id="place-history"><h4>${esc(LANG === 'en' ? title.en : title.th)}</h4><p class="hint" data-state="not_yet">${LANG === 'en' ? 'This center joined the registry lately: the histories of the schools, health facilities, stations and stays around it are counted with every center at the next round' : 'ศูนย์นี้เพิ่งเข้าทะเบียน ประวัติโรงเรียน สถานพยาบาล สถานี และที่พักรอบศูนย์จะนับพร้อมทุกศูนย์ในรอบถัดไป'}</p></section>`;
  if (shard && !shard[v.id]) return placesSection(null, null, {title, lang: LANG, unplaced: true});
  const radius = meta?.radii?.includes(p.radius) ? p.radius : meta?.defaultRadius || 3000;
  const km = radius / 1000;
  return placesSection(shard ? shard[v.id][String(radius)] : null, meta, {title,
    scope: {th: `ภายใน ${km} กม. จากจุดของศูนย์`, en: `within ${km} km of the center's point`},
    view: p.view, chip: p.chip, lang: LANG, failed: p.metaState === 'error' || p.failed.has(n),
    radius: meta ? {value: radius, options: meta.radii} : null});
}
function ensurePlaces(v) {
  if (!v || !inLocaleSet(v) || !v.located) return;
  const p = state.places;
  const load = meta => {
    const n = shardOf(v.id, meta.shards);
    if (p.shards.has(n) || p.loading.has(n) || p.failed.has(n)) return;
    p.loading.add(n);
    fetchJSON(`data/place-history/${String(n).padStart(2, '0')}.json`, {timeout: 30000})
      .then(doc => {
        if (doc?.schema !== PLACES_SCHEMA || !doc.venues) throw new Error('Invalid place-history shard');
        const rings = {};
        for (const [id, x] of Object.entries(doc.venues)) {
          if (!Object.values(x.rings || {}).every(e => validPlaceEntry(e, meta))) throw new Error(`Invalid place history of ${id}`);
          rings[id] = x.rings;
        }
        p.shards.set(n, rings);
      })
      .catch(e => { p.failed.add(n); partial('data/place-history'); console.warn('Place history', e); })
      .finally(() => { p.loading.delete(n); refreshPlaces(); });
  };
  if (p.meta) { load(p.meta); return; }
  if (p.metaState !== 'idle') return;
  p.metaState = 'loading';
  fetchJSON('data/place-history/meta.json', {timeout: 30000})
    .then(meta => { if (!validPlacesMeta(meta)) throw new Error('Invalid place-history meta'); p.meta = meta; p.metaState = 'ready'; })
    .catch(e => { p.metaState = 'error'; partial('data/place-history'); console.warn('Place history', e); })
    .finally(() => { const cur = currentVenue(); if (p.meta && cur) ensurePlaces(cur); refreshPlaces(); });
}
function refreshPlaces() {
  if (state.panel.mode !== 'venue') return;
  const el = document.getElementById('place-history');
  const html = placesHTML(currentVenue());
  if (el && html) el.outerHTML = html;
  else if (html) renderPanel();
}

function onPanelAction(event) {
  // (0.19.0 · TS-101) the distance, the views and the range chips of the place histories
  const placeView = event.target.closest('#place-history [data-place-view]');
  const placeChip = event.target.closest('#place-history [data-trend-chip]');
  const placeRadius = event.target.closest('#place-history [data-place-radius]');
  if (placeView || placeChip || placeRadius) {
    const attr = placeView ? 'data-place-view' : placeChip ? 'data-trend-chip' : 'data-place-radius';
    const value = (placeView || placeChip || placeRadius).getAttribute(attr);
    if (placeView) { state.places.view = value; state.places.chip = ''; } else if (placeChip) state.places.chip = value; else state.places.radius = Number(value);
    refreshPlaces();
    document.querySelector(`#place-history [${attr}="${CSS.escape(value)}"]`)?.focus({preventScroll: true});
    return;
  }
  // (0.18.0 · TS-68) the switch of the area's views and the range chips of the view on show
  const ctxView = event.target.closest('#ctx-trend [data-context-view]');
  const ctxChip = event.target.closest('#ctx-trend [data-trend-chip]');
  if (ctxView || ctxChip) {
    if (ctxView) { state.context.view = ctxView.dataset.contextView; state.context.chip = ''; } else state.context.chip = ctxChip.dataset.trendChip;
    refreshContext();
    const key = ctxView ? `[data-context-view="${CSS.escape(ctxView.dataset.contextView)}"]` : `[data-trend-chip="${CSS.escape(ctxChip.dataset.trendChip)}"]`;
    document.querySelector(`#ctx-trend ${key}`)?.focus({preventScroll: true});
    return;
  }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action, id} = target.dataset;
  switch (action) {
    case 'select-district': selectDistrict(id); break;
    case 'select-venue': selectVenue(id); break;
    case 'select-station': selectStation(id); break;
    case 'select-pending': selectPending(id); break;
    case 'select-province': selectProvince(id); break;
    case 'back': goBack(); break;
    case 'explore-top': exploreTop(); break;
    case 'all-districts': allDistricts(id); break;
    case 'country': showCountry(); break;
    case 'open-charts': openInsights(true); closeMobilePanel(); break;
    case 'open-table': $('results').hidden = false; closeMobilePanel(); $('toggle-table').focus({preventScroll: true}); break;
    case 'open-panel': openMobilePanel(); break;
    case 'more-tenants': {
      if (state.panel.mode !== 'venue' || state.panel.id !== id) break;
      const firstNew = tenantSelection.state.limit;
      if (tenantSelection.more(id)) {
        const row = $('panel-view').querySelector(`[data-tenant-index="${firstNew}"]`);
        row?.focus({preventScroll: true});
        row?.scrollIntoView({block: 'nearest'});
        const total = tenantSelection.state.roster.items.length;
        announce(`แสดงร้าน ${num(Math.min(total, tenantSelection.state.limit))} จาก ${num(total)} ร้าน`);
      }
      break;
    }
    case 'select-brand': selectBrand(id); break;
    case 'tenant-role':
      if (state.panel.mode === 'venue' && state.panel.id === id && tenantSelection.setRole(id, target.dataset.role || '')) {
        const role = tenantSelection.state.role;
        $('panel-view').querySelector(`.mix-chip[data-role="${CSS.escape(role)}"]`)?.focus({preventScroll: true});
      }
      break;
    case 'more-brand-venues': if (state.panel.mode === 'brand' && state.panel.id === id) { state.brandLimit += 30; renderPanel(); } break;
    case 'retry-index': state.tenantIndexState = 'idle'; ensureTenantIndex(); renderPanel(); break;
    case 'retry-tenants':
      if (state.panel.mode === 'venue' && state.panel.id === id) { tenantSelection.select(id, {retry: true}); renderPanel(); }
      break;
    case 'clear-filter': clearFilter(id); break;
    case 'show-all-types': showAllTypes(id); break;
    case 'set-group': $('group').value = id; state.panel = ['district', 'sub', 'station'].includes(state.panel.mode) ? state.panel : overviewPanel(); update({fit: state.panel.mode === 'overview'}); break;
    case 'crumb-country': $('province').value = ''; showCountry(); break;
    case 'crumb-province': selectProvince(id); break;
    case 'crumb-area': selectDistrict(id); break;
    case 'select-sub': case 'crumb-sub': selectSub(id); break;
    case 'crumb-network': selectBrand(id); break;
    case 'crumb-site': selectVenue(id); break;
    case 'crumb-expand': { const ol = target.closest('.crumbs'); ol.classList.add('is-expanded'); target.setAttribute('aria-expanded', 'true'); ol.querySelector('.crumb:not(.crumb-more)')?.focus({preventScroll: true}); break; }
    case 'toggle-pending': togglePending(); break;
    case 'locale-jump': {
      // a tile of the glance, or the trial-release label: go to that block of the section and put the focus on it
      const to = $(target.dataset.target || '');
      if (!to) break;
      if (to instanceof HTMLDetailsElement && !to.open) to.open = true;
      to.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
      (to instanceof HTMLDetailsElement ? to.querySelector('summary') : to).focus?.({preventScroll: true});
      break;
    }
    case 'locale-radius': case 'locale-universe': case 'locale-level': case 'locale-bench': {
      const key = action.slice(7), value = target.dataset[key];
      if (setLocaleOption(key, key === 'radius' ? Number(value) : value)) {
        refreshLocale({focus: `[data-action="${action}"][data-${key}="${CSS.escape(value)}"]`});
        if (key === 'radius') announce(`รัศมี ${km(Number(value))}`);
      }
      break;
    }
    case 'places-retry': if (state.panel.mode === 'venue') { const p = state.places; if (p.metaState === 'error') p.metaState = 'idle'; p.failed.clear(); ensurePlaces(currentVenue()); refreshPlaces(); document.getElementById('place-history-title')?.focus({preventScroll: true}); } break;
    case 'locale-retry': if (state.panel.mode === 'venue') { state.locale.metaState = state.locale.metaState === 'error' ? 'idle' : state.locale.metaState; state.locale.factsState = 'idle'; ensureLocale(state.panel.id); refreshLocale(); } break;
    case 'locale-retry-priors': if (state.panel.mode === 'venue') { state.locale.priorsState = 'idle'; ensureLocalePriors(state.panel.id, {focus: '.who-tile, [data-action="locale-retry-priors"]'}); refreshLocalePriors(); } break;
    case 'locale-retry-residents': if (state.panel.mode === 'venue') { state.locale.resState = 'idle'; ensureLocaleResidents(state.panel.id, {focus: '.res-title, [data-action="locale-retry-residents"]'}); refreshLocaleResidents(); } break;
    case 'locale-retry-visitors': if (state.panel.mode === 'venue') { state.locale.visState = 'idle'; ensureLocaleVisitors(state.panel.id, {focus: '#locale-vis-title, [data-action="locale-retry-visitors"]'}); refreshLocaleVisitors(); } break;
    case 'locale-retry-work': if (state.panel.mode === 'venue') { state.locale.workState = 'idle'; ensureLocaleWork(state.panel.id, {focus: '#locale-work-title, [data-action="locale-retry-work"]'}); refreshLocaleWork(); } break;
    case 'locale-retry-compare': if (state.panel.mode === 'venue') { state.locale.cmpState = 'idle'; ensureLocaleCompare(state.panel.id, {focus: '#locale-cmp-title'}); refreshLocaleResidents(); } break;
    default: break;
  }
}

/* ---------- legend ---------- */
const cssVar = (name, fallback = '') => (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
/** Hillshade in the theme's basemap tones (foundation colours, never data colours), as CityMETER · Hotel. */
function terrainColors() {
  const dark = theme() === 'dark';
  return dark
    ? {shadow: cssVar('--basemap-sky', '#0D1418'), highlight: cssVar('--basemap-label-quiet', '#8D9D99'), accent: cssVar('--basemap-sky', '#0D1418'), dark}
    : {shadow: cssVar('--basemap-label', '#5F635A'), highlight: cssVar('--basemap-halo', '#F6F7F3'), accent: cssVar('--basemap-label-quiet', '#7B877D'), dark};
}
const provinceZoom = () => Boolean(state.provinceModel) && !readingProvince() && (state.map?.getZoom?.() ?? 6) < PROVINCE_FILL_MAX_ZOOM;
function renderLegend() {
  const atProvince = provinceZoom();
  // The open district is read by its subdistricts: their word, their scale, and the hatch where one is not known.
  const sub = state.subLevel, key = sub && venueKey(sub, {lang: LANG, names: namesAbove()});
  const model = sub ? sub.model : atProvince ? state.provinceModel : state.districtModel;
  const steps = $('legend-steps');
  const readCode = readingProvince();
  const word = readCode ? districtWord(readCode) : 'เขต/อำเภอ';
  const brand = state.panel.mode === 'brand' ? currentBrand() : null;
  $('legend-title').textContent = atProvince ? (brand ? `จังหวัด · สถานที่ที่มี ${brand.brand.name}` : 'จังหวัด · จำนวนสถานที่') : `${word} · แห่ง/ตร.กม.`;
  if (!model || !model.ramp.levels.length) steps.innerHTML = '<span class="hint">ไม่มีสถานที่ในตัวกรองนี้</span>';
  else {
    steps.innerHTML = rampLegendHTML(model.ramp, {zero: model.zeroCount > 0, unit: atProvince ? 'แห่ง' : 'แห่ง/ตร.กม.'});
    $('legend-areas').title = atProvince
      ? `${brand ? `จำนวนสถานที่ที่มี ${brand.brand.name} ในรายชื่อร้าน` : 'จำนวนสถานที่'}ต่อจังหวัด · สีไล่ 41 ระดับของ LDS ตามลำดับค่า (ค่าต่ำสุดอ่อนสุด ค่าสูงสุดเข้มสุด) · สีเดียวกันทั้งสองธีม`
      : `สถานที่ต่อตารางกิโลเมตรของ${word} (ตัวหาร = พื้นที่เขต/อำเภอของ CityMETER ตามขอบเขตกรมแผนที่ทหาร) · สีไล่ 41 ระดับของ LDS ตามลำดับค่า · สีเดียวกันทั้งสองธีม`;
  }
  if (key) { $('legend-title').textContent = key.name; $('legend-areas').title = key.title; steps.insertAdjacentHTML('beforeend', key.hatch); }
  $('toggle-pending').setAttribute('aria-pressed', String(state.showPending));
  $('pending-count').textContent = state.pending ? num(pendingCount(state.pending, values().group)) : '';
  const terrainItem = $('legend-terrain');
  if (terrainItem) terrainItem.hidden = !(state.terrainActive && state.view3d);
  // Which outlines the buildings come from: CityMETER Building V4 inside CityMETER units, OpenStreetMap elsewhere.
  const src = state.buildingSources || {}, cmNow = (src.cm || 0) > 0 || state.cmPins > 0, osmNow = (src.osm || 0) > 0 || !cmNow;
  const sources = cmNow && osmNow ? 'CityMETER Building V4 และ OpenStreetMap (OpenFreeMap)' : cmNow ? 'CityMETER Building V4' : 'OpenStreetMap ผ่าน OpenFreeMap';
  const massingItem = document.querySelector('.legend-massing-item');
  if (massingItem) massingItem.title = `รูปทรงอาคารจาก ${sources}${cmNow ? ' · ความสูงของ CityMETER เป็นค่าประมาณจากแบบจำลอง' : ''}`;
  document.querySelector('.map-panel').classList.toggle('is-3d', state.view3d);
  document.querySelector('.map-panel').classList.toggle('is-province-zoom', atProvince);
}

function togglePending() {
  state.showPending = !state.showPending;
  updatePins();
  renderLegend();
  saveURL();
  announce(state.showPending ? 'แสดงรายการที่ยังยืนยันไม่ได้' : 'ซ่อนรายการที่ยังยืนยันไม่ได้');
}

/* ---------- charts ---------- */
let chartDispose = null;
function operatorLabels() {
  return Object.fromEntries([...(state.data?.meta?.operatorGroups || []).map(g => [g.id, g.label]), ['__other__', 'ผู้บริหารรายอื่น'], ['__none__', 'ยังไม่ระบุผู้บริหาร']]);
}
function drawChart() {
  if (!state.data) return;
  chartDispose?.(); chartDispose = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === state.view));
  $('chart').setAttribute('aria-labelledby', 'tab-' + state.view);
  const readCode = readingProvince();
  const kind = readCode ? 'district' : 'province';
  // One scope for every view, and the caption counts exactly what the views draw: venues with a
  // point inside a district of the province being read (else of the country). Rows without a point
  // are not in any bar; the panel names them ("อีก N แห่งยังระบุเขตไม่ได้") and the table lists them.
  const scope = state.scopeRows.filter(r => hasPoint(r) && r.districtCode && (!readCode || state.districts.get(r.districtCode)?.province === readCode));
  $('chart-scope').textContent = `${num(scope.length)} แห่ง · ${readCode ? `ทุก${districtWord(readCode)}ใน${provinceShort(readCode)}` : 'ทุกจังหวัด'}`;
  $('tab-rank').querySelector('.tab-label').textContent = readCode ? `${districtWord(readCode)}ที่แน่นที่สุด` : 'จังหวัด';
  if ($('insight-content').hidden) return;
  const areas = kind === 'district' ? state.districtModel.areas : provinceAreas(state.scopeRows, state.provinceModel);
  chartDispose = renderInsightChart({
    elementId: 'chart', view: state.view, areas, kind, unitWord: districtWord(readCode),
    operatorRows: operatorRanking(scope), total: scope.length,
    selectedId: openDistrict() || values().province, selectedOperator: values().operator, theme: theme(),
  }, selection => {
    if (selection.type === 'area') { if (kind === 'district') selectDistrict(selection.id, {fromMap: true}); else selectProvince(selection.id); }
    if (selection.type === 'operator') { $('operator').value = selection.id; update({fit: true}); }
  });
}

function openInsights(open) {
  $('insight-content').hidden = !open;
  $('insights').classList.toggle('is-collapsed', !open);
  $('toggle-insights').setAttribute('aria-expanded', String(open));
  $('toggle-insights').innerHTML = `${icon(open ? 'expand' : 'collapse')}<span>${open ? 'ย่อกราฟ' : 'เปิดกราฟ'}</span>`;
  requestAnimationFrame(() => { syncBottomPanel(); drawChart(); });
}

function syncBottomPanel() {
  document.documentElement.style.setProperty('--bottom-panel-height', `${$('insights').getBoundingClientRect().height}px`);
  state.pins?.layout();
  state.districtLabels?.layout();
  state.provinceLabels?.layout();
}

/* ---------- table ---------- */
function renderTable() {
  const pageSize = 25, list = state.rows.length ? state.rows : [], start = state.page * pageSize, rs = list.slice(start, start + pageSize);
  $('result-rows').innerHTML = rs.map(r => {
    const g = groupById(r.group);
    const d = r.districtCode ? state.districts.get(r.districtCode) : null;
    return `<tr><td><button type="button" class="row-name venue-table-row" data-id="${esc(r.id)}">${venueLogoMarkup(r.id, {name: r.name, size: 'sm'}) || groupSwatch(g)}<span>${esc(r.name)}</span></button>${altName(r.name, r.nameEn, {tag: 'small', className: 'alt-name'}) || '<small></small>'}</td>
      <td>${groupSwatch(g)} ${esc(g.th)}</td>
      <td>${r.operatorLabel ? esc(r.operatorLabel) : '<span class="hint">ยังไม่มีข้อมูล</span>'}</td>
      <td>${d ? esc(districtLabel(d)) : `<span class="hint">${hasPoint(r) ? 'หมุดอยู่นอกเส้นเขต' : 'ยังไม่มีพิกัด'}</span>`}<small>${esc(provinceByCode(rowProvince(r))?.th || r.addrProvince || '')}</small></td>
      <td>${r.rail ? `${esc(r.rail.station.name)}<small class="data-number">${esc(meters(r.rail.m))}</small>` : `<span class="hint">${state.stationList.length && hasPoint(r) ? 'เกิน 2 กม.' : '—'}</span>`}</td>
      <td>${statusPill(r)}</td>
      <td class="data-number">${r.shopCount ? num(r.shopCount) : '<span class="hint">—</span>'}</td>
      <td><small class="data-number">${esc(r.id)}</small></td></tr>`;
  }).join('') || '<tr><td colspan="8">ไม่พบสถานที่ตามตัวกรอง</td></tr>';
  $('page-label').textContent = list.length ? `${num(start + 1)}–${num(Math.min(start + pageSize, list.length))} / ${num(list.length)}` : '0 แห่ง';
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = start + pageSize >= list.length;
  for (const b of $('result-rows').querySelectorAll('[data-id]')) b.onclick = () => { selectVenue(b.dataset.id); $('panel').scrollTop = 0; };
}

/* ---------- map ---------- */
function cameraPadding() {
  const height = $('map').clientHeight, panel = $('insights').getBoundingClientRect().height;
  const edge = Math.min(48, Math.max(12, (height - panel) / 6));
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const aha = $('map-aha'), legend = $('map-legend');
  const chromeTop = !aha.hidden && aha.offsetHeight ? aha.getBoundingClientRect().top : legend.offsetHeight ? legend.getBoundingClientRect().top : null;
  let bottom = chromeTop != null ? height - (chromeTop - mapTop) + 12 : panel + edge;
  if (mobilePortrait() && $('panel').classList.contains('is-open')) bottom = Math.max(bottom, Math.round(window.innerHeight * 0.64) - (window.innerHeight - height - mapTop) + 8);
  return {top: Math.max(edge, toolbar.bottom - mapTop + 12), left: edge, right: edge, bottom: Math.min(height * 0.7, bottom)};
}

function pitchedPadding() {
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  return {top: Math.round(toolbar.bottom - mapTop + 12), bottom: Math.round($('insights').getBoundingClientRect().height + 40), left: 24, right: 24};
}

/**
 * The legend's box on the map canvas on wider screens: a pitched fit keeps every framed vertex out from under it, so the
 * legend never covers what the camera frames (a 1280 × 680 laptop had it over Pathum Wan, 7 Nov 2026), at the least
 * zoom-out that clears it (js/camera.js#fitPitched `avoid`). Phones frame above their dock (cameraPadding).
 */
function legendAvoid() {
  const legend = $('map-legend');
  if (mobilePortrait() || !(legend.offsetHeight > 0) || getComputedStyle(legend).display === 'none') return [];
  const box = $('map').getBoundingClientRect(), r = legend.getBoundingClientRect();
  return [{left: r.left - box.left - 8, top: r.top - box.top - 8, right: r.right - box.left + 8, bottom: r.bottom - box.top + 8}];
}

function vertices(features) {
  const out = [];
  const walk = v => { if (typeof v[0] === 'number') out.push(v); else v.forEach(walk); };
  for (const f of features) walk(f.geometry.coordinates);
  return out;
}

/** Frame one district (flat plan while the phone sheet covers the map; the 3D preset applies when it closes). */
function fitArea(feature, {instant = false} = {}) {
  const preset = sheetOpen() ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  fitPitched(state.map, featureBounds(feature, maplibregl.LngLatBounds), {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom: 16.5, minZoom: 7, animate: animate() && !instant, points: thin(vertices([feature])), shift: mobilePortrait() ? -0.08 : null, avoid: pitched ? legendAvoid() : []});
}

function fitBounds(b, {instant = false, points = null, maxZoom = 15, apply = true} = {}) {
  const wide = b.getNorth() - b.getSouth() > 0.3 || b.getEast() - b.getWest() > 0.3;
  const preset = wide ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  return fitPitched(state.map, b, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom, minZoom: 4.5, animate: animate() && !instant, points: wide ? null : points, shift: mobilePortrait() && !wide ? -0.12 : null, apply, avoid: pitched ? legendAvoid() : []});
}

/** The first view's zoom stays below the zoom where the other district labels appear (districtLabels quietMinZoom). */
const FIRST_VIEW_MAX_ZOOM = 13.15;

function fitMap({instant = false} = {}) {
  if (!state.loaded) return;
  const d = selectedDistrict();
  if (d) { fitArea((openSub() || d).feature, {instant}); return; }
  const v = currentVenue();
  if (v) { frameVenue(v, {instant}); return; }
  const c = pendingCard();
  if (c) { framePoint(state.map, [c.lon, c.lat], {preset: cameraPreset(), zoom: 15.5, offset: boxOffset(), animate: animate() && !instant}); return; }
  if (state.panel.mode === 'brand') { fitBrand({instant}); return; }
  if (state.panel.mode === 'station') { fitStation(currentStation(), {instant}); return; }
  const LB = maplibregl.LngLatBounds;
  const focus = state.focusIds.map(id => state.districts.get(id)).filter(Boolean);
  if (focus.length) {
    const b = new LB();
    for (const x of focus) featureBounds(x.feature, LB).toArray().forEach(p => b.extend(p));
    const points = vertices(focus.map(x => x.feature));
    // The highlighted districts fill the free map box, centred in it (0.9.4, at the owner's request of 2026-11-20). Until 0.9.3 a pitched fit zoomed round a fixed point
    // and then in to the massing zoom, which left the districts low on a wide screen and cut them on a laptop.
    // Districts spread wider than 0.3° (a province) are framed flat, as fitBounds does. The zoom stays below the
    // quiet-label zoom (13.2, district labels), so on a wide screen the first view still names only these districts.
    const wide = b.getNorth() - b.getSouth() > 0.3 || b.getEast() - b.getWest() > 0.3, box = visibleBox(), inset = 14;
    const camera = fitInBox(state.map, points, {preset: wide ? 'plan' : cameraPreset(), maxZoom: FIRST_VIEW_MAX_ZOOM, minZoom: 4.5,
      box: {left: box.left + inset, top: box.top + inset, right: box.right - inset, bottom: box.bottom - inset}});
    if (camera) {
      if (animate() && !instant) state.map.easeTo({...camera, duration: 650}); else state.map.jumpTo(camera);
      return;
    }
    fitBounds(b, {instant, points});
    return;
  }
  const readCode = readingProvince();
  if (values().search) {
    const pts = state.rows.filter(hasPoint);
    if (pts.length) { const b = new LB(); pts.forEach(r => b.extend([r.lon, r.lat])); fitBounds(b, {instant, maxZoom: 15.5}); }
    return;
  }
  if (readCode) { const b = provinceBounds(state.provinceGeo, readCode, LB); if (b) { fitBounds(b, {instant, maxZoom: 13}); return; } }
  fitBounds(new LB(THAILAND[0], THAILAND[1]), {instant});
}

/** Detail polygon of a district once its province file is loaded (district-detail.js), else null (coarse polygon). */
const districtGeometry = code => state.districtDetail?.geometry(code) || null;

/**
 * Load the detail polygons the view needs — the province being read, and the provinces in view once zoomed in —
 * then redraw only the district layer (same ids, values and colours; a more faithful outline).
 */
function requestDistrictDetail() {
  const detail = state.districtDetail, map = state.map;
  if (!detail || !map || !state.districtLayers) return;
  const wanted = [];
  const readCode = readingProvince();
  if (readCode) wanted.push(readCode);
  if (map.getZoom() >= DETAIL_MIN_ZOOM) {
    // Sample the screen, not the bounds: a pitched camera's bounds reach the horizon, where outlines are too small to matter.
    const {width, height} = map.getCanvas().getBoundingClientRect(), top = map.getPitch() > 30 ? 0.35 : 0, points = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const p = map.unproject([width * (i + 0.5) / 5, height * (top + (1 - top) * (j + 0.5) / 5)]);
      points.push([p.lng, p.lat]);
    }
    wanted.push(...provincesAtPoints(points, state.provinceGeo));
  }
  const missing = wanted.filter(code => !detail.loaded(code));
  if (!missing.length) return;
  detail.ensure(missing).then(changed => {
    if (changed && state.loaded && state.districtArgs) state.districtLayers?.update({...state.districtArgs, geometryOf: districtGeometry});
  });
}

/**
 * Where the district fill switches off: the station view has none (0.01, not 0 — MapLibre reads a maxzoom of 0 as
 * unset), terrain mode reads the relief from its zoom.
 */
const districtFillMaxZoom = () => (state.panel.mode === 'station' ? 0.01 : state.terrainActive ? TERRAIN.minZoom : FILL_MAX_ZOOM);

function updateSpatialLayers() {
  if (!state.loaded) return;
  const map = state.map;
  // Terrain mode reads the land at hilly sites (CityMETER · Hotel 0.3): 3D view only; on is decided at the next move end.
  state.terrain?.setEnabled(state.view3d);
  const readCode = readingProvince();
  const d = selectedDistrict();
  const pm = state.provinceLayers?.update({rows: provinceScopeRows(), readCode, visible: true}) || null;
  if (pm) state.provinceModel = pm;
  state.provinceLabels?.update(pm ? pm.provinces.filter(p => p.count > 0 && (!readCode || p.code === readCode)).map(p => ({...p, quiet: Boolean(readCode)})) : [], {visible: true, LngLatBounds: maplibregl.LngLatBounds, unit: 'แห่ง', maxZoom: readCode ? 7.5 : PROVINCE_LABEL_MAX_ZOOM});
  state.districtArgs = {summaries: state.districtModel.areas, selectedId: d?.code || '', focusIds: state.focusIds, visible: true, minzoom: readCode ? 0 : PROVINCE_FILL_MAX_ZOOM,
    fillMaxZoom: districtFillMaxZoom(), under: state.subLevel ? openDistrict() : ''};
  const dm = state.districtLayers?.update({...state.districtArgs, geometryOf: districtGeometry});
  requestDistrictDetail();
  if (dm) state.districtModel = dm;
  subs.draw({level: state.subLevel, selected: state.sub, visible: true});
  // A station reads its radius: no district fill or district labels over it (outlines stay).
  const labelAreas = state.panel.mode === 'station' ? [] : (dm?.areas || []).filter(a => (a.count > 0 || a.focused || a.id === d?.code) && !(state.subLevel && a.id === d?.code)).map(a => ({...a, center: Number.isFinite(a.feature.properties?.labelLon) ? [a.feature.properties.labelLon, a.feature.properties.labelLat] : null}));
  // The chips of the subdistricts stand for their district (js/sublevel.js). Quiet (non-focus) district labels wait for a closer zoom so the focus reads first.
  state.districtLabels?.update(labelAreas, {selectedId: d?.code || '', visible: true, LngLatBounds: maplibregl.LngLatBounds, unit: 'แห่ง', minZoom: readCode ? 9.2 : 10, quietMinZoom: 13.2});
  renderLegend();
  const detail = detailRows();
  state.buildingUnits?.ensureMany(unitProvinces(detail));
  state.pinBuildings?.update({rows: detail.filter(r => r.countable && hasPoint(r)).map(pinRow), enabled: true});
  requestModels();
  state.buildings?.update({rows: detail, enabled: true, theme: theme()});
  refreshMassing(detail);
  updatePendingMarker();
  state.stations?.select(currentStation()?.id || '', STATION_RADIUS_M);
  state.pins?.layout();
}

/**
 * A venue as the pin matcher reads it: its point, province (for its building units) and site points, if any, with what
 * the site must not draw — other venues' points and validated footprints round it (D42, js/site-guard.js).
 */
function pinRow(r) {
  const site = state.sites.get(r.id);
  const exclude = site ? state.siteExclusions.get(r.id) : null;
  return {id: r.id, lon: r.lon, lat: r.lat, province: r.provinceCode || rowProvince(r), ...(site ? {points: site.points} : {}), ...(exclude ? {exclude} : {})};
}

/**
 * Provinces whose building units the view needs (js/building-units.js; one small file each): the province being
 * read, the open venue's, the focus districts', and — from zoom 13 — the provinces of the venues in view.
 */
function unitProvinces(detail = detailRows()) {
  const codes = new Set();
  const v = currentVenue();
  if (v) codes.add(v.provinceCode || rowProvince(v));
  const read = readingProvince();
  if (read) codes.add(read);
  for (const id of state.focusIds) { const p = state.districts.get(id)?.province; if (p) codes.add(p); }
  if (state.map && state.map.getZoom() >= 13) {
    const b = state.map.getBounds();
    for (const r of detail) if (hasPoint(r) && b.contains([r.lon, r.lat])) codes.add(r.provinceCode || rowProvince(r));
  }
  return [...codes].filter(Boolean);
}

/**
 * Massing input for the current view. The focus follows what the user opened: the venue
 * (a ring round it), the district (whole when small, rings round its central venues when
 * large) or the first-Aha districts. Fade anchors are venue points of that focus (the camera
 * centre is added by massing.js), never a boundary vertex.
 */
function focusGeometry(detail) {
  const venues = detail.filter(hasPoint);
  const v = currentVenue();
  if (v && hasPoint(v)) return {regions: circleRegions([v], Math.max(650, siteReach(v))), anchors: [[v.lon, v.lat]]};
  const st = currentStation();
  if (st) return {regions: circleRegions([st], STATION_RADIUS_M + 200), anchors: [[st.lon, st.lat], ...venues.slice(0, 40).map(r => [r.lon, r.lat])]};
  const d = selectedDistrict(), sub = openSub();
  // The subdistricts of an open district carry its colours: no building of the focus stands over them until the reader comes closer (js/sublevel.js).
  if (d && !sub && subs.coloured()) return {regions: [], anchors: []};
  const districts = sub ? [{areaKm2: sub.km2, feature: {...sub.feature, properties: {labelLon: sub.label[0], labelLat: sub.label[1]}}}] : d ? [d] : state.focusIds.map(id => state.districts.get(id)).filter(Boolean);
  if (!districts.length) return {regions: [], anchors: []};
  const labels = districts.map(x => {
    const p = x.feature?.properties || {};
    return Number.isFinite(p.labelLon) && Number.isFinite(p.labelLat) ? [p.labelLon, p.labelLat] : null;
  }).filter(Boolean);
  const centre = labels[0] || (venues[0] ? [venues[0].lon, venues[0].lat] : null);
  const near = centre ? [...venues].sort((a, b) => Math.hypot(a.lon - centre[0], a.lat - centre[1]) - Math.hypot(b.lon - centre[0], b.lat - centre[1])) : venues;
  const small = districts.reduce((sum, x) => sum + x.areaKm2, 0) <= 40;
  const regions = small ? districts.flatMap(x => outerRings(x.feature)) : circleRegions(near.slice(0, 24));
  return {regions, anchors: [...labels, ...near.slice(0, 60).map(r => [r.lon, r.lat])]};
}

/** Host + pin buildings into the massing tiers, the eye-view scene and the x-ray. */
function refreshMassing(detail = detailRows()) {
  const map = state.map;
  if (!map || !state.loaded) return;
  const hostFeatures = state.buildings?.displayedFeatures() || [];
  const pinRings = hostFeatures.filter(f => f._ring).map(f => f._ring);
  const hosts = hostFeatures.filter(f => !f._ring).flatMap(outerRings);
  const {regions, anchors} = focusGeometry(detail);
  // The buildings of a CityMETER unit replace OSM there; wait for the provinces' unit files (small) so the focus is
  // shaped once, from the right source. A file that fails leaves the area on OSM.
  const codes = focusProvinces(regions, detail);
  state.buildingUnits?.ensureMany(codes);
  if (!state.buildingUnits || codes.every(c => state.buildingUnits.settled(c))) {
    const zones = state.buildingUnits?.zonesFor(regions) || [];
    state.massing?.update({
      regions, hosts, pins: pinRings, anchors, zones,
      enabled: true, city: state.view3d, zoom: map.getZoom(), latitude: map.getCenter().lat,
    })?.catch(e => console.warn('Massing', e));
  }
  state.massing?.setScene(cameraPreset() === 'eye' ? 'eye' : 'default', venueTargets(hostFeatures));
  const hostColors = () => { const s = getComputedStyle(document.documentElement); return {fill: s.getPropertyValue('--map-active-layer').trim(), stroke: s.getPropertyValue('--map-selected-stroke').trim()}; };
  // On terrain every piece stands on the ground at its centroid, as MapLibre lifts fill-extrusions; the x-ray is drawn
  // over the ground, so its walls go down to the lowest ground under the piece, never deeper (CityMETER · Hotel 0.3.2).
  // The x-ray redraws the venue in its display shape (rounded like the focus tier, js/buildings.js#drawnFeatures).
  const solid = venueLevel() ? venueHostFeatures(state.buildings?.drawnFeatures() || []).filter(f => f.properties?.render_as === 'extrusion') : [];
  const lifted = state.view3d && map.terrain ? solid.map(f => {
    const {g, low} = ringGrounds(outerRings(f)[0] || []);
    const top = Number(f.properties?.display_height_m) || 3, base = Number(f.properties?.display_base_m) || 0;
    return {...f, properties: {...f.properties, display_height_m: top + g, display_base_m: base > 0 ? base + g : low}};
  }) : solid;
  state.xray?.update(lifted, {colors: hostColors()});
  state.xray?.setEnabled(state.view3d);
}

/** Provinces of the massing focus (the regions' venues and districts): their unit files decide the focus's buildings. */
function focusProvinces(regions, detail) {
  const codes = new Set();
  const v = currentVenue();
  if (v) codes.add(v.provinceCode || rowProvince(v));
  const d = selectedDistrict();
  if (d?.province) codes.add(d.province);
  for (const id of state.focusIds) { const p = state.districts.get(id)?.province; if (p) codes.add(p); }
  if (!codes.size && regions.length) for (const r of detail.slice(0, 60)) if (hasPoint(r)) codes.add(r.provinceCode || rowProvince(r));
  return [...codes].filter(Boolean);
}

/** Half-size (m) of the ring round a venue's pin that holds every building of its site and the neighbours round it (js/look.js); 0 without one. */
function siteReach(r) {
  const site = state.sites.get(r?.id);
  if (!site?.points?.length || !hasPoint(r)) return 0;
  const kx = 111320 * Math.cos((r.lat * Math.PI) / 180), ky = 110574;
  return LOOK.open.aroundM + Math.max(...site.points.map(([lon, lat]) => Math.hypot((lon - r.lon) * kx, (lat - r.lat) * ky)));
}

/** 24-gon rings of radius r metres around points (focus massing for large districts). */
function circleRegions(rows, r = 420) {
  return rows.map(row => {
    const ring = [];
    const dLat = r / 111320, dLng = r / (111320 * Math.cos((row.lat * Math.PI) / 180));
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push([row.lon + dLng * Math.cos(a), row.lat + dLat * Math.sin(a)]); }
    return ring;
  });
}

/** Host building features (footprints + parts) of the venue being looked at. */
function venueHostFeatures(hostFeatures = state.buildings?.displayedFeatures() || []) {
  const v = currentVenue();
  if (!v) return [];
  return hostFeatures.filter(f => asList(f.properties?.venue_ids).includes(v.id));
}
function venueTargets(hostFeatures) {
  return venueHostFeatures(hostFeatures).flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties?.display_height_m) || 3})));
}

/** A ring marker on the selected pending record (it has no pin of its own). */
function updatePendingMarker() {
  const c = pendingCard();
  if (!c || !state.map) { state.marker?.remove(); state.marker = null; return; }
  if (!state.marker) {
    const el = document.createElement('div');
    el.className = 'pending-marker';
    el.setAttribute('aria-hidden', 'true');
    state.marker = new maplibregl.Marker({element: el}).setLngLat([c.lon, c.lat]).addTo(state.map);
  } else state.marker.setLngLat([c.lon, c.lat]);
}

/** One router for map clicks: venue solid → venue dots → pending dots → host buildings → subdistrict → district → province. */
function routeClick(e) {
  const map = state.map;
  // Tapping the venue's own building frames it again (two-point view, every time).
  if (state.xray?.hitTest([e.point.x, e.point.y])) { const v = currentVenue(); if (v) selectVenue(v.id, {fromMap: true}); return; }
  const box = [[e.point.x - 5, e.point.y - 5], [e.point.x + 5, e.point.y + 5]];
  const has = id => map.getLayer(id);
  const pick = (layers, at = box) => { const ls = layers.filter(has); return ls.length ? map.queryRenderedFeatures(at, {layers: ls})[0] : null; };
  let f = pick([POINT_LAYERS.focus, POINT_LAYERS.context]);
  if (f) { selectVenue(f.properties.id, {fromMap: true}); return; }
  f = pick([POINT_LAYERS.pending]);
  if (f) { selectPending(f.properties.i, {fromMap: true}); return; }
  f = pick([HOST_LAYERS.extrusion, HOST_LAYERS.outline], e.point);
  if (f) { const id = asList(f.properties?.venue_ids).find(x => state.byId.has(x)); if (id) { selectVenue(id, {fromMap: true}); return; } }
  const station = state.stations?.hitTest(e.point);
  if (station) { selectStation(station); return; }
  // A subdistrict of the open district: a press inside the open one changes nothing.
  const sub = subs.hitTest(e.point);
  if (sub) { if (sub !== state.sub) selectSub(sub); return; }
  f = pick([state.districtLayers?.layerIds.fill].filter(Boolean), e.point);
  if (f) { selectDistrict(f.properties.id, {fromMap: true}); return; }
  f = pick([state.provinceLayers?.layerIds.fill].filter(Boolean), e.point);
  if (f) selectProvince(f.properties.code);
}

let hoverFrame = 0;
function routeHover(e) {
  cancelAnimationFrame(hoverFrame);
  hoverFrame = requestAnimationFrame(() => {
    const map = state.map;
    if (!map) return;
    const layers = [POINT_LAYERS.focus, POINT_LAYERS.context, POINT_LAYERS.pending, HOST_LAYERS.extrusion, HOST_LAYERS.outline, state.stations ? STATION_LAYERS.ring : '', state.districtLayers?.layerIds.fill, state.provinceLayers?.layerIds.fill].filter(id => id && map.getLayer(id));
    const over = Boolean(state.xray?.hitTest([e.point.x, e.point.y])) || map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], {layers}).length > 0;
    const sub = over ? '' : subs.hitTest(e.point);
    map.getCanvas().style.cursor = over || (sub && sub !== state.sub) ? 'pointer' : '';
  });
}

function installSpatialLayers() {
  const map = state.map;
  state.loaded = true;
  // MapLibre 5.6.2 throws in its tile cover when the pitched venue camera zooms out through 13–14, and after an ease
  // on terrain stops clamping the centre to the ground (js/maplibre-guard.js, from CityMETER · Hotel; 5.6.2 only).
  guardRetainedTiles(map, maplibregl.getVersion?.());
  guardElevationFreeze(map, maplibregl.getVersion?.());
  const palette = basemapPalette(theme());
  state.provinceLayers = state.provinceGeo?.features?.length ? installProvinceLayers(map, state.provinceGeo) : null;
  state.districtLayers = state.districtGeo?.features?.length ? installDistrictLayers(map) : null;
  // The subdistricts of the open district in its place, under the rivers, the roads and every building (js/sublevel.js); a press on one is read by routeClick.
  try { subs.install(map, {container: $('map'), beforeId: dataFillBeforeId(map), onPick: code => selectSub(code), onColours: () => refreshMassing()}); }
  catch (e) { console.warn('Subdistricts unavailable', e); }
  // Draw order is depth order in MapLibre's 3D pass: the host (data) layer first, massing inserted BEFORE it.
  state.buildings = installVenueBuildings(map, state.buildingData, {rows: detailRows(), enabled: true, theme: theme(), beforeId: MASSING_BEFORE});
  // Masses that arrived before the map: drawn now, and the open venue's panel reads them (no pin event may follow).
  state.buildings.setModelFeatures(state.models?.features() || []);
  if (venueLevel() && state.models?.loadedIds().length) renderPanel();
  // Pin buildings: the basemap building each counted pin stands in (owner instruction 2026-10-25).
  // Inside a CityMETER unit the pin's building comes from CityMETER Building V4 (same rules; OSM parts stay, LOD2).
  const units = state.buildingUnits;
  state.pinBuildings = installPinBuildings(map, {
    cm: units && state.cmLoad ? {settled: code => units.settled(code), zoneAt: point => units.zoneAt(point), load: state.cmLoad} : null,
    onChange: ({features, cm}) => {
      state.cmPins = cm || 0;
      state.massing?.creditPinBuildings(state.cmPins > 0);
      state.buildings?.setPinFeatures(features);
      refreshMassing();
      renderLegend();
      if (venueLevel()) { renderPanel(); refitVenueOnNewBuilding(); }
    },
  });
  state.massing = installMassing(map, {
    beforeId: map.getLayer(HOST_LAYERS.extrusion) ? HOST_LAYERS.extrusion : MASSING_BEFORE, colors: {quiet: palette.massingQuiet, focus: palette.massingFocus, ground: palette.ground},
    tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : ''),
    // CityMETER Building V4 inside CityMETER units (js/building-units.js); credited in the attribution while drawn.
    cmLoad: state.cmLoad, cmAttribution: CM_ATTRIBUTION,
    onResult: result => {
      state.massingResult = result;
      // Venue buildings take the focus tier's corner radius and offset (owner 7 Nov 2026: one rounded style for all).
      if (result.radiusM > 0 && state.buildings) {
        const before = state.buildings.shape.radiusM;
        state.buildings.setShape({radiusM: result.radiusM, offsetM: result.offsetM});
        if (state.buildings.shape.radiusM !== before) refreshMassing();
      }
      const status = $('map-status');
      status.dataset.massing = `${result.features || 0}`;
      status.dataset.cmBuildings = `${result.cm?.kept || 0}`;
      state.buildingSources = {osm: result.osm || 0, cm: result.cm?.kept || 0};
      renderLegend();
    },
  });
  // Redraw only the selected solid over road text; retain nearby road/place labels.
  try { state.xray = installVenueXray(map, {beforeId: VENUE_XRAY_BEFORE}); }
  catch (e) { state.xray = null; console.warn('Venue x-ray unavailable', e); }
  // Terrain mode at hilly sites (js/terrain.js, as CityMETER · Hotel): 3D ground + hillshade under the data fills;
  // the district fill switches off from TERRAIN.minZoom so the relief reads. Flat Bangkok never draws it.
  try {
    const hillBefore = ['province-fill', 'district-fill', 'water'].find(id => map.getLayer(id));
    state.terrain = installTerrain(map, {beforeId: hillBefore, colors: terrainColors(), onChange: active => {
      state.terrainActive = active;
      subs.fillTo(active ? TERRAIN.minZoom : FILL_MAX_ZOOM);
      if (state.districtArgs) state.districtLayers?.update({...state.districtArgs, fillMaxZoom: districtFillMaxZoom(), geometryOf: districtGeometry});
      renderLegend();
      onGroundChange();
    }, onLoaded: onGroundChange, site: () => { const v = venueLevel() ? currentVenue() : null; return v && hasPoint(v) ? [v.lon, v.lat] : null; }});
    state.terrain.setEnabled(state.view3d);
  } catch (e) { state.terrain = null; console.warn('Terrain unavailable', e); }
  // Rail stations (CityMETER · Transit): quiet, clickable context under the venue dots.
  try { state.stations = state.stationList.length ? installStationLayer(map, state.stationList) : null; }
  catch (e) { state.stations = null; console.warn('Station layer unavailable', e); }
  // Venue and pending dots sit above every 3D layer so they are never hidden inside a building.
  state.points = installVenuePoints(map);
  updatePins();
  updateSpatialLayers();
  if (!state.initialCameraDone) { state.initialCameraDone = true; fitMap({instant: true}); state.lastPreset = cameraPreset(); }
}

function initMap() {
  if (!window.maplibregl) throw new Error('Map library is unavailable');
  try {
    state.mapTheme = theme();
    state.map = new maplibregl.Map({container: 'map', pixelRatio: budgetPixelRatio(mapBudget()), maxTileCacheZoomLevels: mapBudget().cacheZoomLevels, center: BANGKOK_VIEW.center, zoom: BANGKOK_VIEW.zoom, pitch: 0, maxPitch: 85, attributionControl: {compact: false}, style: buildMapStyle(state.mapTheme)});
    // Nothing on the map: the credit is a line under it and the live list is in the help dialog (js/map-credits.js).
    mirrorMapCredits(state.map, {list: $('map-credit-list')});
    state.map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
    state.districtLabels = installAreaLabels(state.map, $('map'), {className: 'district-label', hostId: 'district-labels', hostLabel: 'เขตและอำเภอบนแผนที่', minZoom: 9.2, verb: 'กดเพื่อสำรวจ', onSelect: id => selectDistrict(id, {fromMap: true}), reservedBottom: bottomSpace,
      avoid: () => state.pinPoints, onLayout: () => state.pins?.layout()});
    state.provinceLabels = installAreaLabels(state.map, $('map'), {className: 'province-label', hostId: 'province-labels', hostLabel: 'จังหวัดบนแผนที่', minZoom: 0, maxZoom: PROVINCE_LABEL_MAX_ZOOM, verb: 'กดเพื่อดูจังหวัด', detailZoomClass: false, onSelect: code => selectProvince(code), reservedBottom: bottomSpace});
    state.map.on('zoomend', () => { if (state.loaded) renderLegend(); });
    state.map.on('moveend', () => { if (state.loaded) { requestDistrictDetail(); requestModels(); } });
    // A camera move started by the user (drag, pinch, wheel, keys) — a building found later never moves the camera again.
    state.map.on('movestart', e => { if (e.originalEvent) state.userCamera = true; });
    state.pins = installVenuePins(state.map, $('map'), {
      reservedBottom: bottomSpace,
      onSelect: r => selectVenue(r.id, {fromMap: true}),
      onLayout: stats => { $('map-status').textContent = `${num(stats.visiblePins)} หมุด · โลโก้ ${num(stats.visibleLogos)}/${num(stats.logoLimit)}`; },
    });
    state.map.on('style.load', installSpatialLayers);
    state.map.on('click', routeClick);
    state.map.on('mousemove', routeHover);
    state.map.on('error', e => console.warn('Map resource', e.error?.message || e));
    // A lost WebGL context (a phone under memory pressure): say so and reload once, lean (js/shell/maplibre-guard.js).
    reloadOnContextLoss(state.map);
    fetch(TILEJSON_URL).then(r => r.json()).then(j => { state.tileTemplate = j.tiles?.[0] || ''; if (state.loaded) updateSpatialLayers(); }).catch(e => { partial('basemap'); console.warn('TileJSON', e); });
  } catch (e) {
    state.loaded = false; state.initialCameraDone = false;
    for (const cleanup of [() => state.pins?.dispose(), () => state.districtLabels?.dispose(), () => state.provinceLabels?.dispose(), () => state.xray?.dispose(), () => state.pinBuildings?.dispose(), () => state.buildings?.dispose(), () => state.massing?.dispose(), () => state.map?.remove()]) { try { cleanup(); } catch (err) { console.warn('Map cleanup', err); } }
    state.map = null; state.pins = null; state.districtLabels = null; state.provinceLabels = null; state.buildings = null; state.pinBuildings = null; state.massing = null; state.xray = null; state.points = null; state.districtLayers = null; state.provinceLayers = null;
    throw e;
  }
}

async function startMap() {
  const el = $('map-failure');
  try { await loadMapLibrary(); el.hidden = true; initMap(); }
  catch (e) {
    el.hidden = false;
    el.innerHTML = `<p>โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้</p><p class="hint">${esc(mapTrouble(e))}</p><button type="button" class="btn">ลองโหลดแผนที่ใหม่</button>`;
    el.querySelector('button').onclick = event => { event.target.disabled = true; startMap(); };
    console.warn(e);
  }
}

function toggle3d() {
  state.view3d = !state.view3d;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  syncEyeToggle();
  renderLegend();
  renderPanel();
  updateSpatialLayers();
  if (state.map) {
    if (venueLevel()) frameVenue(currentVenue()); else applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  saveURL();
}

/** “มุมสถาปนิก”: frame the venue's building again in two-point perspective after the user moved the map. */
function reframeVenue() {
  const v = currentVenue();
  if (!v || !state.map) return;
  state.framed = null;
  frameVenue(v);
}
function syncEyeToggle() {
  $('toggle-eye').disabled = !state.view3d || !venueLevel();
}

/* ---------- mobile sheet ---------- */
// Phones show the map first (owner instruction 2026-10-25 18:49): every selection keeps the sheet
// closed and the map card offers “ดูรายละเอียด”. Opening the sheet keeps the venue's building in
// view above it; closing re-frames it in the larger map.
function openMobilePanel() {
  if (!mobilePortrait()) return;
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
  $('map-aha').hidden = true;
  if (wasOpen) return;
  // Keyboard and screen-reader users land inside the sheet.
  ($('panel-back').hidden ? $('close-mobile-panel') : $('panel-back')).focus({preventScroll: true});
  if (!state.loaded) return;
  if (venueLevel()) frameVenue(currentVenue());
  else if (openDistrict()) fitMap();
}
function closeMobilePanel({refit = true, focus = true} = {}) {
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
  if (!mobilePortrait()) return;
  if ($('map-aha').innerHTML.trim()) $('map-aha').hidden = false;
  if (!wasOpen) return;
  if (focus) $('mobile-panel').focus({preventScroll: true});
  if (refit && state.loaded && state.panel.mode !== 'overview') fitMap();
  updateSpatialLayers();
}

/* ---------- data loading ---------- */
function validFeatureCollection(value, kind) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  const position = p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const ring = r => Array.isArray(r) && r.length >= 4 && r.every(position);
  const polygon = p => Array.isArray(p) && p.length > 0 && p.every(ring);
  return value.features.every(f => {
    const p = f?.properties, g = f?.geometry;
    if (f?.type !== 'Feature' || !p || typeof p !== 'object') return false;
    if (!(g?.type === 'Polygon' ? polygon(g.coordinates) : g?.type === 'MultiPolygon' && Array.isArray(g.coordinates) && g.coordinates.every(polygon))) return false;
    if (kind === 'district') return typeof p.code === 'string' && /^\d{4}$/.test(p.code) && p.areaKm2 > 0 && !!provinceByCode(p.province);
    if (kind === 'province') return !!provinceByCode(p.code);
    return p.venue_ids == null || (Array.isArray(p.venue_ids) && p.venue_ids.every(id => typeof id === 'string'));
  });
}

// citymeter-shell 0.7.1 (2026-12-13): right after a release a large file can take tens of seconds to arrive, so each
// data file may take at least 90 s before the page gives up on it; the launch card then reloads the page once.
const DATA_WAIT_MS = 90000;
async function fetchJSON(resource, {timeout = 15000} = {}) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), Math.max(timeout, DATA_WAIT_MS));
  try {
    const r = await fetch(resource, {signal: controller.signal, cache: 'no-cache'});
    if (!r.ok) { const e = new Error('โหลดข้อมูลไม่สำเร็จ'); e.status = r.status; throw e; }
    return await r.json();
  } catch (e) { e.resource = resource; e.phase = 'data'; throw e; }
  finally { clearTimeout(timer); }
}

function fillOptions() {
  const counts = new Map();
  for (const r of state.all) if (r.countable) counts.set(rowProvince(r), (counts.get(rowProvince(r)) || 0) + 1);
  for (const p of PROVINCES.filter(p => counts.has(p.code)).sort((a, b) => a.th.localeCompare(b.th, 'th'))) {
    const o = document.createElement('option'); o.value = p.code; o.textContent = p.th; $('province').append(o);
  }
  // D33: the type set the first view reads comes first, then each type.
  for (const set of Object.values(GROUP_SETS)) { const o = document.createElement('option'); o.value = set.id; o.textContent = set.th; $('group').append(o); }
  for (const g of GROUPS) { const o = document.createElement('option'); o.value = g.id; o.textContent = g.th; $('group').append(o); }
  for (const [value, label] of Object.entries(STATUS_FILTERS)) { if (!value) continue; const o = document.createElement('option'); o.value = value; o.textContent = label; $('status').append(o); }
  const opCounts = new Map();
  for (const r of state.all) if (r.countable && r.operatorGroup && r.operatorGroup !== 'other') opCounts.set(r.operatorGroup, (opCounts.get(r.operatorGroup) || 0) + 1);
  for (const g of (state.data.meta?.operatorGroups || []).filter(g => opCounts.has(g.id)).sort((a, b) => opCounts.get(b.id) - opCounts.get(a.id))) {
    const o = document.createElement('option'); o.value = g.id; o.textContent = g.label; $('operator').append(o);
  }
  for (const [value, label] of [['__other__', 'ผู้บริหารรายอื่น'], ['__none__', 'ยังไม่ระบุผู้บริหาร']]) { const o = document.createElement('option'); o.value = value; o.textContent = label; $('operator').append(o); }
  $('category-items').innerHTML = GROUPS.map(g => `<span>${groupSwatch(g)}${esc(g.th)}</span>`).join('');
}

function restoreFromURL() {
  const p = nav.read();
  // D33: a link without `group` reads the first view's type set; `group=all` keeps every type.
  $('group').value = DEFAULT_GROUP;
  for (const k of FIELDS) {
    const v = p.get(URL_KEYS[k]);
    if (v == null) continue;
    if (k === 'search') { $(k).value = v; continue; }
    if (k === 'group' && v === 'all') { $(k).value = ''; continue; }
    if ([...$(k).options].some(o => o.value === v)) $(k).value = v;
  }
  if (['rank', 'mix', 'operators'].includes(p.get('view'))) state.view = p.get('view');
  const areas = p.get('areas') || '';
  if (areas === 'all') { state.autoFocus = false; state.focusAreaIds = []; }
  else state.focusAreaIds = [...new Set(areas.split(','))].filter(id => state.districts.has(id)).slice(0, 6);
  state.view3d = p.get('view3d') !== '0';
  state.showPending = p.get('pending') !== '0';
  if (p.get('venue') && state.byId.has(p.get('venue'))) { state.panel = {mode: 'venue', id: p.get('venue')}; openVenueDetail(state.panel.id); }
  // Whether a subdistrict exists is known once the outlines of its province are read (openLevel).
  else if (/^\d{6}$/.test(p.get('sub') || '') && state.districts.has(districtOfCode(p.get('sub')))) state.panel = {mode: 'sub', id: p.get('sub')};
  else if (p.get('district') && state.districts.has(p.get('district'))) state.panel = {mode: 'district', id: p.get('district')};
  else if (p.get('station') && state.stationById.has(p.get('station'))) state.panel = {mode: 'station', id: p.get('station')};
  else if (p.get('brand')) { state.pendingBrand = p.get('brand'); ensureTenantIndex(); }
  state.pendingRecord = p.get('record') || '';
  state.pendingRole = p.get('role') || '';
}

/** Browser back / forward (citymeter-shell): show the level the restored address names. */
function restoreFromHistory() {
  for (const f of FIELDS) $(f).value = '';
  Object.assign(state, {view: 'rank', focusAreaIds: [], autoFocus: true, panel: overviewPanel(), history: [], pendingBrand: '', pendingRecord: '', framed: null});
  restoreFromURL();
  // A brand or a pending record opens at once when its data is already here (on a fresh load: when it arrives).
  if (state.panel.mode === 'overview' && state.pendingBrand && state.tenantIndex?.brands.has(state.pendingBrand)) {
    state.panel = {mode: 'brand', id: state.pendingBrand}; state.brandLimit = 30; state.pendingBrand = '';
  }
  if (state.panel.mode === 'overview' && state.pendingRecord && state.pending) {
    const i = state.pending.rows.findIndex(r => r[0] === state.pendingRecord);
    if (i >= 0) state.panel = {mode: 'pending', id: String(i)};
  }
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  syncEyeToggle();
  update({fit: true});
}

function wireEvents() {
  // An unavailable logo keeps the shop name and the neutral shop symbol readable.
  $('panel-view').addEventListener('error', event => {
    const image = event.target;
    if (image.matches?.('.tenant-logo img')) image.hidden = true;
  }, true);
  let timer;
  for (const f of FIELDS) $(f).addEventListener(f === 'search' ? 'input' : 'change', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.focusAreaIds = [];
      state.history = [];
      if (f !== 'search' || !openDistrict()) state.panel = overviewPanel();
      if (f === 'province') state.autoFocus = true;
      update({fit: f !== 'search' || Boolean($('search').value)});
    }, f === 'search' ? 220 : 0);
  });
  $('filters').addEventListener('submit', e => e.preventDefault());
  $('filters').addEventListener('reset', () => setTimeout(() => resetToOverview(), 0));
  for (const id of ['panel-view', 'filter-chips', 'map-aha', 'crumbs', 'map-legend']) $(id).addEventListener('click', onPanelAction);
  $('panel-view').addEventListener('toggle', onLocaleToggle, true);

  const tabs = [...document.querySelectorAll('[data-view]')];
  tabs.forEach((b, i) => {
    b.onclick = () => { state.view = b.dataset.view; drawChart(); saveURL(); };
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  });

  $('fit-map').onclick = () => showCountry();
  $('bangkok-map').onclick = () => selectProvince(BANGKOK);
  $('toggle-3d').onclick = toggle3d;
  $('toggle-eye').onclick = reframeVenue;
  $('mobile-panel').onclick = () => { $('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel(); };
  $('close-mobile-panel').onclick = () => closeMobilePanel();
  $('panel-back').onclick = goBack;
  document.querySelector('.skip').onclick = () => { openMobilePanel(); (state.panel.mode === 'overview' ? $('dataset-title') : $('panel-back')).focus(); };
  $('toggle-insights').onclick = () => openInsights($('insight-content').hidden);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncBottomPanel).observe($('insights')); else window.addEventListener('resize', syncBottomPanel);
  $('open-table').onclick = () => { $('results').hidden = false; closeMobilePanel(); $('toggle-table').focus(); };
  $('toggle-table').onclick = () => { $('results').hidden = true; $('open-table').focus(); };
  $('prev-page').onclick = () => { state.page--; renderTable(); };
  $('next-page').onclick = () => { state.page++; renderTable(); };
  $('theme').onchange = applyTheme;
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  const onColorChange = () => { if ($('theme').value === 'auto') applyTheme(); };
  if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorChange); else colorMedia.addListener(onColorChange);
  matchMedia('(max-width: 760px) and (orientation: portrait)').addEventListener?.('change', () => { if (!mobilePortrait()) $('panel').classList.remove('is-open'); renderPanel(); });
}

/**
 * Research sites (several buildings of one venue, “campus style”, as CityMETER · Hotel 0.3.6): one interior point per
 * building (data/venue-sites.json, scripts/build-venue-sites.py). A point more than SITE_MAX_M from the venue's pin, or a
 * venue not in the data, is left out; nothing else changes when the file is missing.
 */
const SITE_MAX_M = 600;
async function loadSites() {
  try {
    const doc = await fetchJSON('data/venue-sites.json', {timeout: 30000});
    state.siteMeta = doc?.meta || null;
    const out = new Map();
    for (const [id, site] of Object.entries(doc?.sites || {})) {
      const r = state.byId.get(id);
      if (!r || !hasPoint(r) || !Array.isArray(site?.points)) continue;
      const kx = 111320 * Math.cos((r.lat * Math.PI) / 180), ky = 110574;
      const points = site.points.filter(p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.hypot((p[0] - r.lon) * kx, (p[1] - r.lat) * ky) <= SITE_MAX_M);
      if (points.length) out.set(id, {points, n: Number(site.n) || points.length, source: String(site.source || ''), url: site.url || '', checkedOn: site.checkedOn || ''});
    }
    // D42 (owner 2026-11-08 08:22): what each site must not draw — other venues' points and validated footprints.
    const hostFeatures = state.buildingData?.features || [];
    state.siteExclusions = new Map([...out.keys()].map(id => [id, siteExclusions(state.byId.get(id), state.all, hostFeatures)]).filter(([, ex]) => ex));
    state.sites = out;
    if (state.loaded) updateSpatialLayers();
    if (venueLevel()) renderPanel();
  } catch (e) { if (e?.status !== 404) console.warn('Venue sites unavailable', e); }
}

/**
 * Building masses from a venue's own design file (js/venue-models.js, owner 2026-11-06): the index loads at start, a
 * venue's file when the map shows its box from zoom 14 or the venue is opened. They replace its pin and site
 * buildings; the massing drops the tile buildings under them; the panel and the venue camera read them.
 */
function requestModels() {
  const map = state.map;
  if (!state.models || !map || !state.loaded) return;
  const shown = new Set(detailRows().map(r => r.id));
  state.models.ensureInView(map.getBounds(), map.getZoom(), id => shown.has(id));
}
function onModelsLoaded(id) {
  if (id === null) { const v = currentVenue(); if (v) state.models.ensure(v.id); requestModels(); return; } // the index
  if (!state.loaded) return;
  state.buildings?.setModelFeatures(state.models.features());
  refreshMassing();
  renderLegend();
  if (venueLevel()) { renderPanel(); refitVenueOnNewBuilding(); }
}

/** Pending records (D4) load after the first paint: context dots and search, never counts. */
async function loadPending() {
  try {
    state.pending = notePending(indexPending(await fetchJSON('data/pending.json', {timeout: 30000})));
    const record = state.pendingRecord;
    if (record) {
      const i = state.pending.rows.findIndex(r => r[0] === record);
      if (i >= 0 && state.panel.mode === 'overview') { state.panel = {mode: 'pending', id: String(i)}; update({fit: true}); }
    }
    updatePins();
    renderLegend();
    if (values().search) renderPanel();
  } catch (e) { console.warn('Pending records unavailable', e); $('pending-count').textContent = ''; }
}

/**
 * A part of the data that did not load is said on the page (citymeter-shell 0.6.0, js/shell/launch.js
 * `citymeter:partial`): what is missing and what that does to the result on screen, with a reload that keeps the
 * address. The words live here, by file: [Thai name, Thai effect, English name, English effect].
 */
const PARTIAL = {
  'data/provinces.geojson': ['กรอบจังหวัด', 'แผนที่ไม่แสดงขอบจังหวัด', 'Province outlines', 'The map shows no province outlines'],
  'subareas': ['ขอบเขตแขวง/ตำบล', 'หน้านี้แสดงได้ถึงระดับเขต/อำเภอ ตัวเลขของเขต/อำเภอยังครบ', 'Subdistrict outlines', 'The page goes down to districts only; the figures of the districts are complete'],
  'units': ['รูปอาคารของ CityMETER', 'อาคารบางจังหวัดแสดงจากแผนที่ฐานแทนชุดอาคารของ CityMETER', 'CityMETER building shapes', 'Buildings in some provinces come from the basemap instead of the CityMETER set'],
  'basemap': ['แผนที่ฐาน', 'ถนน แหล่งน้ำ และอาคารพื้นหลังอาจไม่แสดง ข้อมูลในแผงและตารางยังใช้ได้', 'Basemap', 'Roads, water and background buildings may be missing; the panel and the table still work'],
  'data/venue-logos.json': ['โลโก้สถานที่', 'แสดงชื่อแทนโลโก้', 'Venue logos', 'Names are shown instead of logos'],
  'data/venue-logo-links.json': ['โลโก้ศูนย์จากชุดข้อมูลอื่น', 'ศูนย์ที่โลโก้มาจากชุดข้อมูลอื่นแสดงชื่ออย่างเดียว', 'Centre logos from other datasets', 'Centres whose logo comes from another dataset are shown by name only'],
  'data/logo-links': ['โลโก้ร้านจากชุดข้อมูลอื่น', 'ร้านที่โลโก้มาจากชุดข้อมูลอื่นแสดงสัญลักษณ์ร้านแทนโลโก้', 'Shop logos from other datasets', 'Shops whose logo comes from another dataset show the shop symbol instead'],
  'data/venue-buildings.geojson': ['อาคารของศูนย์การค้า', 'ศูนย์การค้าไม่แสดงเป็นอาคารบนแผนที่', 'Venue buildings', 'Venues are not drawn as buildings on the map'],
  'data/districts.geojson': ['ขอบเขตเขต/อำเภอ', 'ผลไม่ได้แบ่งตามเขต/อำเภอ มุมมองเริ่มต้นจึงต่างจากปกติ', 'District outlines', 'Results are not divided by district, so the opening view differs'],
  'data/stations.json': ['สถานีรถไฟฟ้า', 'ไม่แสดงสถานีใกล้เคียงและมุมมองตามสถานี', 'Rail stations', 'Nearby stations and the station view are not shown'],
  'data/admin-units': ['หน่วยใน Administrative Area', 'แผงศูนย์ไม่แสดงลิงก์ไป อปท. หรือแขวงใน Administrative Area ตัวเลขอื่นยังครบ', 'Units in Administrative Area', 'The center panel shows no link to its local government or khwaeng in Administrative Area; its other figures are complete'],
  'data/lens-cards': ['หลักฐานโอกาส อุปสรรค ความเสี่ยง', 'แผงศูนย์ไม่แสดงส่วน «โอกาส อุปสรรค ความเสี่ยง» ตัวเลขอื่นยังครบ', 'Evidence of opportunities, obstacles and risks', 'The center panel does not show “Opportunities, obstacles and risks”; every other figure is complete'],
  'data/place-history': ['ประวัติสถานที่รอบศูนย์', 'แผงศูนย์ไม่แสดงกราฟสถานที่รอบศูนย์ ตัวเลขอื่นยังครบ', 'Place histories around the center', 'The center panel shows no chart of the places around it; its other figures are complete'],
  'data/locale': ['ข้อมูลรอบศูนย์', 'แผงสถานที่ไม่แสดงสิ่งที่อยู่รอบศูนย์และพื้นที่ที่ศูนย์ตั้งอยู่', 'Around the centre', 'The venue panel does not show what is around the centre or the area it sits in'],
  'data/residents': ['คนที่มีชื่อในทะเบียนบ้านรอบศูนย์', 'ส่วนรอบศูนย์นี้ไม่แสดงจำนวนคนที่มีชื่อในทะเบียนบ้านรอบศูนย์ (แบบจำลอง) และแผนที่ของจำนวนนั้น', 'Registered residents around the center', 'Around this center does not show the registered residents around it (modelled) or their map'],
  'data/compare': ['การเทียบกับศูนย์อื่น', 'ส่วนรอบศูนย์นี้ไม่แสดงกราฟเทียบคนอยู่ใกล้และคนทำงานใกล้กับศูนย์อื่น', 'Comparison with other centers', 'Around this center does not show the chart of people living and working nearby against the other centers'],
  'data/residents-map': ['ถนนและสถานีบนแผนที่คนรอบศูนย์', 'แผนที่คนรอบศูนย์แสดงเฉพาะช่องสี ไม่มีถนน ราง แม่น้ำ และชื่อสถานี', 'Roads and stations on the residents map', 'The residents map shows its coloured cells only, without roads, rail, rivers or station names'],
  'data/visitors-map': ['สถานที่ที่ผู้มาเยือนใช้รอบศูนย์', 'รอบศูนย์นี้ไม่มีแผนที่ จำนวน และอันดับของสถานที่ที่ผู้มาเยือนใช้', 'Places visitors use around the center', 'The section has no map, count or rank of the places visitors use'],
  'data/work-study-map': ['สถานที่ที่คนมาทำงานและเรียนรอบศูนย์', 'รอบศูนย์นี้ไม่มีแผนที่ จำนวน และอันดับของสถานที่ทำงานและสถานศึกษา', 'Places people come to work and study around the center', 'The section has no map, count or rank of the places of work and study'],
  'data/profile': ['ชุดข้อมูลเพิ่ม ใครเด่น ราคาแถวนี้ภาพรวม และศูนย์ที่รอบตัวคล้ายกัน', 'รอบศูนย์นี้อ่านเฉพาะชุดข้อมูลของรุ่นฐาน ไม่มี 15 ชุดที่เพิ่มตั้งแต่รุ่น 0.14.0 (รวมสวนสาธารณะและศาสนสถาน) ใครเด่นในแต่ละกลุ่ม ราคาแถวนี้ภาพรวม และศูนย์ที่รอบตัวคล้ายกัน', 'More datasets, who stands out, overall prices and alike centers', 'Around this center reads the base release only: without the 15 datasets added since 0.14.0 (parks and places of worship among them), who stands out in each group, the overall prices nearby and the centers with alike surroundings'],
  'data/crossing': ['ระยะข้ามแม่น้ำผ่านทางข้าม', 'ตัวเลขรอบศูนย์นับแบบเส้นตรง ฝั่งตรงข้ามแม่น้ำนับรวมโดยไม่อ้อมไปที่สะพาน', 'Distances across rivers through a crossing', 'The figures around the center are counted in a straight line: the far bank of a river counts without going round to a bridge'],
};
function partial(key) {
  const words = PARTIAL[key];
  if (!words || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: words[0], effect: words[1], labelEn: words[2], effectEn: words[3]}}));
}

async function init() {
  try {
    const resources = ['data/venues.json', 'data/districts.geojson', 'data/provinces.geojson', 'data/venue-buildings.geojson', 'data/venue-logos.json', 'data/stations.json', 'data/venue-logo-links.json'];
    const results = await Promise.allSettled(resources.map(r => fetchJSON(r)));
    if (results[0].status === 'rejected') throw results[0].reason;
    state.data = results[0].value;
    state.all = prepareRows(state.data.rows || []);
    for (const r of state.all) r.area = r.districtCode || '';      // the district a venue is counted in, as js/sublevel.js reads it
    state.byId = new Map(state.all.map(r => [r.id, r]));
    for (const [index, kind] of [[1, 'district'], [2, 'province'], [3, 'building']]) {
      if (results[index].status === 'fulfilled' && !validFeatureCollection(results[index].value, kind)) {
        const error = new Error('Invalid optional polygon FeatureCollection');
        error.resource = resources[index]; error.phase = 'data-schema';
        results[index] = {status: 'rejected', reason: error};
        console.warn('Optional dataset unavailable', error);
      }
    }
    // A file that did not load is said on the page (citymeter-shell 0.6.0).
    resources.forEach((r, i) => { if (results[i].status === 'rejected') partial(r); });
    state.districtGeo = results[1].status === 'fulfilled' ? results[1].value : {type: 'FeatureCollection', features: []};
    state.districts = indexDistricts(state.districtGeo);
    state.districtDetail = createDistrictDetail({fetchJSON: url => fetchJSON(url)});
    // Buildings per area (the CityMETER · Hotel rule, owner 2026-11-05): the national index first, a province's units
    // when the view needs them; one shared reader of CityMETER Building V4 tiles for the focus tier and the pins.
    state.cmLoad = createCmTileLoader();
    state.buildingUnits = createBuildingUnitStore({fetchJSON, onLoad: () => { if (state.loaded) updateSpatialLayers(); },
      onError: (code, e) => { partial('units'); console.warn('Building units unavailable', code, e?.message || e); if (state.loaded) updateSpatialLayers(); }});
    state.buildingUnits.loadIndex();
    state.provinceGeo = results[2].status === 'fulfilled' ? results[2].value : {type: 'FeatureCollection', features: []};
    state.buildingData = results[3].status === 'fulfilled' ? results[3].value : {type: 'FeatureCollection', features: []};
    // D65: venue logos other demos verified for the same venue id fill the venues the registry leaves without one.
    const logos = configureVenueLogos(withFamilyVenueLogos(results[4].status === 'fulfilled' ? results[4].value : {assets: []}, results[6].status === 'fulfilled' ? results[6].value : null));
    if (!logos.complete) console.info('Venue logo registry', logos);
    // Operating rail stations (CityMETER · Transit, D33): the nearest one of each located venue, the station layer and
    // view. Without the file the page reads as before: no rail line, no station layer.
    if (results[5].status === 'fulfilled') {
      state.stationList = parseStations(results[5].value);
      state.stationMeta = state.stationList.length ? results[5].value.meta || null : null;
      state.stationById = new Map(state.stationList.map(s => [s.id, s]));
      attachNearestStations(state.all, state.stationList);
    } else console.warn('Rail stations unavailable', results[5].reason);
    // English names the data carries (an English page only): provinces, districts, venues, stations, operator groups.
    registerDataNames({rows: state.all, provinces: PROVINCES, districts: state.districtGeo.features, stations: state.stationList || [], operators: state.data.meta?.operatorGroups || []});

    fillOptions();
    restoreFromURL();
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    syncEyeToggle();
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    applyTheme();
    wireEvents();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: async () => { await openNames(); return {rows: state.all, byId: state.byId, districts: state.districts, stations: state.stationList || [], operators: state.data?.meta?.operatorGroups || [], tenants: state.tenantIndex, pending: state.pending}; }});
    // A link to a district or a subdistrict waits a moment for the outlines of its province, so the page opens on it.
    if (openDistrict()) await Promise.race([subs.ensure(openDistrict()), new Promise(resolve => setTimeout(resolve, OUTLINES_WAIT_MS))]);
    onOutlines.ready = true;
    update();
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
    loadPending();
    ensureTenantIndex();
    loadAmenities();
    loadSites();
    state.models = createVenueModels({fetchJSON, onLoad: onModelsLoaded, onError: (id, e) => console.warn('Venue model unavailable', id || 'index', e?.message || e)});
    state.models.loadIndex();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: 'โหลดข้อมูลสถานที่ไม่สำเร็จ กรุณาลองอีกครั้ง', resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

// Developer hook for live tuning in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, update, fitMap, updateSpatialLayers, applyPreset: (name, opts) => state.map && applyPreset(state.map, name, opts), fitPitched: (b, opts) => state.map && fitPitched(state.map, b, opts), cameraPadding, visibleBox, venueTargets: () => venueTargets(), buildMapStyle, formatDensity, cueSVG};

init();
