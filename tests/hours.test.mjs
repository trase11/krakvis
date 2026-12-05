import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warsawParts, openStatus, freeDatesInTrip } from '../js/hours.js';

const museum = { hours: { weekly: {
  mon: [], tue: [['10:00', '18:00']], wed: [['10:00', '18:00']], thu: [['10:00', '18:00']],
  fri: [['10:00', '18:00']], sat: [['10:00', '18:00']], sun: [['10:00', '18:00']] } } };
const bar = { hours: { weekly: Object.fromEntries(
  ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => [d, [['18:00', '02:00']]])) } };

test('warsawParts uses Warsaw time', () => {
  assert.deepEqual(warsawParts(new Date('2026-12-14T09:30:00Z')),
    { date: '2026-12-14', weekday: 'mon', minutes: 630 });
});

test('closed on Monday, opens Tuesday', () => {
  assert.deepEqual(openStatus(museum, new Date('2026-12-14T11:00:00Z')),
    { state: 'closed', opensAt: { date: '2026-12-15', weekday: 'tue', time: '10:00' } });
});

test('open at opening time', () => {
  assert.deepEqual(openStatus(museum, new Date('2026-12-15T09:00:00Z')), { state: 'open', closesAt: '18:00' });
});

test('closing time is exclusive', () => {
  assert.equal(openStatus(museum, new Date('2026-12-15T17:00:00Z')).state, 'closed');
});

test('open past midnight', () => {
  assert.deepEqual(openStatus(bar, new Date('2026-12-16T00:00:00Z')), { state: 'open', closesAt: '02:00' });
});

test('date exception overrides weekly', () => {
  const p = { hours: { ...museum.hours, exceptions: { '2026-12-16': [] } } };
  const s = openStatus(p, new Date('2026-12-16T10:00:00Z'));
  assert.equal(s.state, 'closed');
  assert.equal(s.opensAt.date, '2026-12-17');
});

test('always open and unknown', () => {
  assert.equal(openStatus({ hours: { always: true } }, new Date()).state, 'always');
  assert.equal(openStatus({}, new Date()).state, 'unknown');
});

test('free dates limited to trip', () => {
  assert.deepEqual(freeDatesInTrip({ free: { dates: ['2026-12-08', '2026-12-15'] } }), ['2026-12-15']);
});
