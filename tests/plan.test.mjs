import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyOrder, byTime, warsawDate } from '../js/plan.js';
import { openStatus } from '../js/hours.js';

const items = [{ time: '09:00', title: 'A' }, { time: '12:00', title: 'B' }, { time: '15:00', title: 'C' }];

test('dragging keeps time slots and moves activities', () => {
  assert.deepEqual(applyOrder(items, [2, 0, 1]),
    [{ time: '09:00', title: 'C' }, { time: '12:00', title: 'A' }, { time: '15:00', title: 'B' }]);
});

test('byTime sorts without mutating', () => {
  const shuffled = [items[2], items[0], items[1]];
  assert.deepEqual(byTime(shuffled).map(i => i.title), ['A', 'B', 'C']);
  assert.equal(shuffled[0].title, 'C');
});

test('plan.json: trip days, valid times, known places', async () => {
  const { readFileSync } = await import('node:fs');
  const { TRIP } = await import('../js/hours.js');
  const read = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
  const plan = read('plan.json'), ids = new Set(read('places.json').map(p => p.id));
  for (const [day, list] of Object.entries(plan)) {
    assert.ok(TRIP.includes(day), day);
    assert.deepEqual(list.map(i => i.time), byTime(list).map(i => i.time), `${day} not in time order`);
    for (const i of list) {
      assert.match(i.time, /^([01]\d|2[0-3]):[0-5]\d$/, `${day} ${i.title}`);
      assert.ok(i.title);
      if (i.place) assert.ok(ids.has(i.place), `${day}: unknown place ${i.place}`);
    }
  }
});

test('warsawDate feeds openStatus at the planned time', () => {
  const wieliczka = { hours: { weekly: { mon: [['09:00', '17:00']] } } };
  assert.equal(openStatus(wieliczka, warsawDate('2026-12-14', '16:59')).state, 'open');
  assert.equal(openStatus(wieliczka, warsawDate('2026-12-14', '17:00')).state, 'closed');
});
