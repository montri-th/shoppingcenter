/** An open centre without a point of its own: the map shows the province it is in (js/app.js#frameVenue). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('a centre without a point shows the province it is in, never where the last view happened to stand', () => {
  const i = app.indexOf('\nfunction frameVenue('), text = app.slice(i, app.indexOf('\n}\n', i));
  assert.match(text, /if \(!points\.length\) \{[\s\S]*provinceBounds\(state\.provinceGeo, rowProvince\(row\), maplibregl\.LngLatBounds\)[\s\S]*fitBounds\(b, \{instant, maxZoom: 11\}\)/);
});
