import { openStatus, freeDatesInTrip, intervalsFor, warsawParts, weekdayOf, WEEKDAY_EL, TRIP } from './hours.js';
import { initPlanner } from './planner.js';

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

// Every other sight in Kraków (from OpenStreetMap), small and below our own markers.
// Ones with a Wikipedia article show from zoom 15, the rest (mostly plaques) from zoom 17.
map.createPane('poi').style.zIndex = 350;
const poiRenderer = L.canvas({ pane: 'poi' });
const poiWiki = L.layerGroup(), poiRest = L.layerGroup();
for (const p of await (await fetch('data/poi.json')).json()) {
  const wiki = p.wikidata || p.wikipedia;
  L.circleMarker([p.lat, p.lng], { renderer: poiRenderer, radius: wiki ? 7 : 5, weight: 2, color: '#fff',
    fillColor: wiki ? '#8a6d3b' : '#a89a85', fillOpacity: 0.9 })
    .bindTooltip(p.name).on('click', () => showPoi(p)).addTo(wiki ? poiWiki : poiRest);
}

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

// Wikipedia text for an OSM sight: Greek if it exists, else English, else Polish.
async function wiki(p) {
  let lang, title;
  if (p.wikidata) {
    const r = await (await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${p.wikidata}&props=sitelinks&sitefilter=elwiki|enwiki|plwiki&format=json&origin=*`)).json();
    const links = r.entities?.[p.wikidata]?.sitelinks ?? {};
    const k = ['elwiki', 'enwiki', 'plwiki'].find(k => links[k]);
    if (k) [lang, title] = [k.slice(0, 2), links[k].title];
  }
  if (!title && p.wikipedia?.includes(':')) [lang, title] = [p.wikipedia.slice(0, p.wikipedia.indexOf(':')), p.wikipedia.slice(p.wikipedia.indexOf(':') + 1)];
  if (!title) return null;
  const s = await (await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)).json();
  return { lang, text: s.extract, img: s.thumbnail?.source, url: s.content_urls?.mobile?.page };
}

let poiToken = 0;
async function showPoi(p) {
  current = null;
  const token = ++poiToken;
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=transit`;
  const body = document.getElementById('cardBody');
  const head = `<h2>${esc(p.name)}</h2><p class="pl">${esc(p.kind)}</p>
    <a class="go" href="${dir}" target="_blank" rel="noopener">🚋 Πώς πάω; (Google Maps)</a>`;
  body.innerHTML = head + (p.wikidata || p.wikipedia ? '<p>Φορτώνει η περιγραφή…</p>' : '<p>Δεν υπάρχει περιγραφή γι’ αυτό το σημείο.</p>');
  card.hidden = false;
  card.scrollTop = 0;
  if (!p.wikidata && !p.wikipedia) return;
  const w = await wiki(p).catch(() => null);
  if (token !== poiToken) return; // user tapped something else meanwhile
  if (!w?.text) { body.innerHTML = head + '<p>Δεν βρέθηκε περιγραφή.</p>'; return; }
  const tr = `https://translate.google.com/translate?sl=${w.lang}&tl=el&u=${encodeURIComponent(w.url)}`;
  body.innerHTML = head + `
    ${w.img ? `<img src="${esc(w.img)}" alt="" style="width:100%;height:180px;object-fit:cover;border-radius:12px;margin-top:12px">` : ''}
    <h3>Τι είναι</h3><p>${esc(w.text)}</p>
    <p class="src">Από Wikipedia (${w.lang}) · <a href="${esc(w.url)}" target="_blank" rel="noopener">Όλο το άρθρο</a>${w.lang !== 'el' ? ` · <a href="${tr}" target="_blank" rel="noopener">Μετάφραση στα ελληνικά</a>` : ''}</p>`;
}

function togglePoi() {
  const z = openNow.checked ? 0 : map.getZoom();
  z >= 15 ? poiWiki.addTo(map) : poiWiki.remove();
  z >= 17 ? poiRest.addTo(map) : poiRest.remove();
}

function render() {
  const now = new Date();
  togglePoi();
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

initPlanner(places, p => { map.setView([p.lat, p.lng], 16); show(p); });

map.on('zoomend', togglePoi);
render();
setInterval(render, 60_000);
