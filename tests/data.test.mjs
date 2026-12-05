import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { intervalsFor, TRIP } from '../js/hours.js';

const places = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url), 'utf8'));
const CATS = ['sight', 'museum', 'market', 'activity', 'daytrip', 'shop'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

test('place data is valid', () => {
  assert.equal(new Set(places.map(p => p.id)).size, places.length, 'duplicate id');
  for (const p of places) {
    const where = p.id;
    assert.ok(CATS.includes(p.category), where);
    assert.ok(p.lat > 49 && p.lat < 54.9 && p.lng > 14.1 && p.lng < 24.2, `${where}: outside Poland`);
    assert.ok(p.name_el && p.name_pl && p.history, `${where}: missing text`);
    assert.match(p.source, /^https:\/\//, where);
    assert.match(p.checked, /^\d{4}-\d{2}-\d{2}$/, where);
    const h = p.hours ?? {};
    for (const list of [...Object.values(h.weekly ?? {}), ...Object.values(h.exceptions ?? {})])
      for (const [o, c] of list) assert.ok(TIME.test(o) && TIME.test(c), `${where}: bad time ${o}-${c}`);
    if (h.weekly) assert.equal(Object.keys(h.weekly).length, 7, `${where}: weekly needs all 7 days`);
    for (const d of TRIP) intervalsFor(h, d);
    for (const d of p.free?.dates ?? []) assert.ok(TRIP.includes(d), `${where}: free date ${d} outside trip`);
  }
  for (const c of CATS.filter(c => c !== 'shop')) assert.ok(places.some(p => p.category === c), `no ${c}`);
});

test('OSM sights are valid', () => {
  const pois = JSON.parse(readFileSync(new URL('../data/poi.json', import.meta.url), 'utf8'));
  assert.ok(pois.length > 100);
  for (const p of pois) assert.ok(p.name && p.kind && p.lat > 49.9 && p.lat < 50.2 && p.lng > 19.7 && p.lng < 20.2, JSON.stringify(p));
});
