// Day-plan logic (no DOM). Time slots stay in place; dragging moves activities between slots.
export const byTime = items => [...items].sort((a, b) => a.time.localeCompare(b.time));

export function applyOrder(items, order) {
  const times = items.map(i => i.time);
  return order.map((idx, k) => ({ ...items[idx], time: times[k] }));
}

// shortcut: Warsaw is UTC+1 all of December (no DST), so the offset is fixed for the trip.
export const warsawDate = (date, time) => new Date(`${date}T${time}:00+01:00`);
