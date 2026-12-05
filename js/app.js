import { openStatus, freeDatesInTrip, intervalsFor, warsawParts, weekdayOf, WEEKDAY_EL, TRIP } from './hours.js';

const CATS = {
  sight: { label: 'Αξιοθέατα', color: '#7a1f2b' },
  museum: { label: 'Μουσεία', color: '#6a3fb5' },
  market: { label: 'Αγορές', color: '#c0392b' },
  activity: { label: 'Δραστηριότητες', color: '#d4880f' },
  daytrip: { label: 'Εκδρομές', color: '#1a7f37' },
  shop: { label: 'Μαγαζιά', color: '#1a73e8' },
};
const POLAND = [[48.9, 13.9], [55.0, 24.3]];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ddmm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const map = L.map('map', { maxBounds: POLAND, maxBoundsViscosity: 1, minZoom: 6, zoomControl: false })
  .setView([50.0590, 19.9380], 15);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const places = await (await fetch('data/places.json', { cache: 'no-cache' })).json();
const shown = new Set(Object.keys(CATS).filter(c => places.some(p => p.category === c)));
const openNow = document.getElementById('openNow');
const card = document.getElementById('card');
let current = null;

const markers = places.map(p => L.circleMarker([p.lat, p.lng], {
  radius: 11, weight: 3, color: '#fff', fillColor: CATS[p.category].color, fillOpacity: 1,
}).bindTooltip(p.name_el).on('click', () => show(p)));

function statusText(s) {
  if (s.state === 'always') return 'Πάντα ανοιχτό';
  if (s.state === 'unknown') return 'Ωράριο άγνωστο';
  if (s.state === 'open') return `Ανοιχτό τώρα · κλείνει ${s.closesAt}`;
  if (!s.opensAt) return 'Κλειστό';
  const today = warsawParts(new Date()).date;
  const day = s.opensAt.date === today ? 'σήμερα' : WEEKDAY_EL[s.opensAt.weekday];
  return `Κλειστό · ανοίγει ${day} ${s.opensAt.time}`;
}

function hoursTable(p) {
  if (!p.hours || p.hours.always) return '';
  const today = warsawParts(new Date()).date;
  const rows = TRIP.map(d => {
    const iv = intervalsFor(p.hours, d);
    const txt = iv.length ? iv.map(([o, c]) => `${hhmm(o)}–${hhmm(c)}`).join(', ') : 'Κλειστό';
    return `<tr class="${d === today ? 'today' : ''}"><td>${WEEKDAY_EL[weekdayOf(d)]} ${ddmm(d)}</td><td>${txt}</td></tr>`;
  });
  return `<h3>Ωράριο 13–18/12</h3><table>${rows.join('')}</table>`;
}

function show(p) {
  current = p;
  const s = openStatus(p, new Date());
  const free = freeDatesInTrip(p);
  const prices = (p.prices ?? []).map(x =>
    `<tr><td>${esc(x.label)}</td><td>${x.pln == null ? '—' : x.pln === 0 ? 'Δωρεάν' : x.pln + ' zł'}${x.note ? ` <small>(${esc(x.note)})</small>` : ''}</td></tr>`).join('');
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=transit`;
  document.getElementById('cardBody').innerHTML = `
    <h2>${esc(p.name_el)}</h2><p class="pl">${esc(p.name_pl)}</p>
    <span class="status ${s.state}">${statusText(s)}</span>
    <a class="go" href="${dir}" target="_blank" rel="noopener">🚋 Πώς πάω; (Google Maps)</a>
    ${free.length ? `<h3>Δωρεάν είσοδος</h3><p class="free">${free.map(d => `${WEEKDAY_EL[weekdayOf(d)]} ${ddmm(d)}`).join(', ')}: ${esc(p.free.note)}</p>` : ''}
    ${p.booking ? `<h3>Κράτηση</h3><p class="note">${esc(p.booking)}</p>` : ''}
    ${hoursTable(p)}
    ${prices ? `<h3>Εισιτήρια</h3><table>${prices}</table>` : ''}
    ${p.tips ? `<h3>Καλό να ξέρεις</h3><p>${esc(p.tips)}</p>` : ''}
    <h3>Ιστορία</h3>${p.history.split('\n\n').map(t => `<p>${esc(t)}</p>`).join('')}
    <p class="src">Πηγή: <a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(new URL(p.source).hostname)}</a> · Ελέγχθηκε ${ddmm(p.checked)}</p>`;
  card.hidden = false;
  card.scrollTop = 0;
}

function render() {
  const now = new Date();
  places.forEach((p, i) => {
    const state = openStatus(p, now).state;
    const visible = shown.has(p.category) && (!openNow.checked || state === 'open' || state === 'always');
    visible ? markers[i].addTo(map) : markers[i].remove();
  });
  if (current && !card.hidden) show(current);
}

const chips = document.getElementById('chips');
for (const [key, c] of Object.entries(CATS)) {
  if (!places.some(p => p.category === key)) continue;
  const b = document.createElement('button');
  b.className = 'chip';
  b.style.setProperty('--c', c.color);
  b.textContent = c.label;
  b.setAttribute('aria-pressed', 'true');
  b.onclick = () => {
    shown.has(key) ? shown.delete(key) : shown.add(key);
    b.setAttribute('aria-pressed', shown.has(key));
    render();
  };
  chips.append(b);
}
openNow.onchange = render;
document.getElementById('close').onclick = () => { card.hidden = true; current = null; };

let me;
map.on('locationfound', e => {
  me ??= L.circleMarker(e.latlng, { radius: 9, weight: 3, color: '#fff', fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map);
  me.setLatLng(e.latlng);
});
map.on('locationerror', () => alert('Δεν βρέθηκε η θέση σου. Έλεγξε ότι έχεις δώσει άδεια τοποθεσίας.'));
document.getElementById('locate').onclick = () => map.locate({ setView: true, maxZoom: 16 });

render();
setInterval(render, 60_000);
