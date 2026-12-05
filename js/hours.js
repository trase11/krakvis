// Opening-hours logic. All times are Europe/Warsaw, whatever the phone's timezone.
export const TRIP = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const WEEKDAY_EL = { mon: 'Δευτέρα', tue: 'Τρίτη', wed: 'Τετάρτη', thu: 'Πέμπτη', fri: 'Παρασκευή', sat: 'Σάββατο', sun: 'Κυριακή' };

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });

export function warsawParts(now) {
  const p = Object.fromEntries(fmt.formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday.toLowerCase(), minutes: p.hour * 60 + +p.minute };
}

export const weekdayOf = date => DAYS[new Date(date + 'T12:00:00Z').getUTCDay()];
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const toMin = t => t.slice(0, 2) * 60 + +t.slice(3);
const toTime = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Intervals in minutes from that day's midnight; a close at or before open means the next day.
export function intervalsFor(hours, date) {
  const list = hours?.exceptions?.[date] ?? hours?.weekly?.[weekdayOf(date)] ?? [];
  return list.map(([o, c]) => [toMin(o), toMin(c) <= toMin(o) ? toMin(c) + 1440 : toMin(c)]).sort((a, b) => a[0] - b[0]);
}

export function openStatus(place, now) {
  const h = place.hours;
  if (!h) return { state: 'unknown' };
  if (h.always) return { state: 'always' };
  const { date, minutes: m } = warsawParts(now);
  const open = intervalsFor(h, date).find(([o, c]) => o <= m && m < c)
    ?? intervalsFor(h, addDays(date, -1)).map(([o, c]) => [o - 1440, c - 1440]).find(([, c]) => m < c);
  if (open) return { state: 'open', closesAt: toTime(open[1]) };
  for (let d = 0; d <= 7; d++) {
    const day = addDays(date, d);
    const next = intervalsFor(h, day).find(([o]) => d > 0 || o > m);
    if (next) return { state: 'closed', opensAt: { date: day, weekday: weekdayOf(day), time: toTime(next[0]) } };
  }
  return { state: 'closed' };
}

export const freeDatesInTrip = place => (place.free?.dates ?? []).filter(d => TRIP.includes(d));
