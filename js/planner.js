import { openStatus, TRIP, WEEKDAY_EL, weekdayOf, warsawParts } from './hours.js';
import { byTime, applyOrder, warsawDate } from './plan.js';

const KEY = 'krakvis-plan'; // edits live only on this phone
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const $ = id => document.getElementById(id);

export async function initPlanner(places, showPlace) {
  const original = await (await fetch('data/plan.json', { cache: 'no-cache' })).json();
  let plan = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? structuredClone(original);
  const save = () => localStorage.setItem(KEY, JSON.stringify(plan));
  const byId = Object.fromEntries(places.map(p => [p.id, p]));
  const panel = $('plan'), list = $('items'), daySel = $('day'), dlg = $('edit'), form = $('editForm');

  const today = warsawParts(new Date()).date;
  daySel.innerHTML = TRIP.map(d => `<option value="${d}">${WEEKDAY_EL[weekdayOf(d)]} ${+d.slice(8)}/12</option>`).join('');
  daySel.value = TRIP.includes(today) ? today : TRIP[0];
  const day = () => daySel.value;
  const items = () => plan[day()] ?? [];

  function badge(it) {
    const p = byId[it.place];
    if (!p) return '';
    const s = openStatus(p, warsawDate(day(), it.time));
    if (s.state === 'closed') return '<span class="status closed">⚠️ Κλειστό εκείνη την ώρα</span>';
    if (s.state === 'open') return `<span class="status open">Ανοιχτό · κλείνει ${s.closesAt}</span>`;
    return '';
  }

  function render() {
    list.innerHTML = items().map((it, i) => {
      const p = byId[it.place];
      const dest = p ? `${p.lat},${p.lng}` : it.where ? encodeURIComponent(it.where) : '';
      return `<li class="bubble" data-i="${i}">
        <span class="handle" aria-label="Σύρε για να αλλάξεις θέση">⠿</span>
        <button class="b-body" data-edit="${i}"><span class="b-time">${it.time}</span>
          <span class="b-title">${esc(it.title)}</span>${it.note ? `<span class="b-note">${esc(it.note)}</span>` : ''}${badge(it)}</button>
        <span class="b-actions">
          ${dest ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=transit" target="_blank" rel="noopener" aria-label="Πώς πάω">🚋</a>` : ''}
          ${p ? `<button data-show="${p.id}" aria-label="Δες στον χάρτη">ℹ️</button>` : ''}
        </span></li>`;
    }).join('') || '<li class="empty">Τίποτα ακόμα για αυτή τη μέρα. Πάτα «+ Προσθήκη».</li>';
  }

  // Tap: edit or show on map. Drag the ⠿ handle: move the activity to another time slot.
  list.onclick = e => {
    const show = e.target.closest('[data-show]');
    if (show) { panel.hidden = true; showPlace(byId[show.dataset.show]); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) openEdit(+ed.dataset.edit);
  };
  list.onpointerdown = e => {
    const handle = e.target.closest('.handle');
    if (!handle) return;
    e.preventDefault();
    const li = handle.closest('li');
    li.classList.add('dragging');
    const move = ev => {
      // the bubble under the finger, found by position so fast jumps still land
      const over = [...list.children].find(x => x !== li && x.getBoundingClientRect().bottom > ev.clientY);
      list.insertBefore(li, over ?? null);
    };
    const end = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      plan[day()] = applyOrder(items(), [...list.children].map(x => +x.dataset.i));
      save();
      render();
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };

  let editing = null; // index, or -1 for a new activity
  function openEdit(i) {
    editing = i;
    const it = i >= 0 ? items()[i] : { time: '12:00', title: '', note: '', where: '' };
    for (const k of ['time', 'title', 'note', 'where']) form.elements[k].value = it[k] ?? '';
    form.elements.delete.hidden = i < 0;
    dlg.showModal();
  }
  dlg.onclose = () => {
    const action = dlg.returnValue;
    dlg.returnValue = '';
    if (action === 'cancel' || editing == null) return;
    const arr = [...items()];
    if (action === 'delete') arr.splice(editing, 1);
    else if (action === 'save') {
      const f = form.elements;
      if (!f.title.value.trim() || !f.time.value) return;
      const it = { ...(arr[editing] ?? {}), time: f.time.value, title: f.title.value.trim(), note: f.note.value.trim(), where: f.where.value.trim() };
      editing >= 0 ? (arr[editing] = it) : arr.push(it);
    }
    plan[day()] = byTime(arr);
    save();
    render();
  };

  $('planBtn').onclick = () => { panel.hidden = false; render(); };
  $('planClose').onclick = () => { panel.hidden = true; };
  $('add').onclick = () => openEdit(-1);
  $('reset').onclick = () => {
    if (!confirm('Να σβηστούν οι αλλαγές σου και να γυρίσει το αρχικό πρόγραμμα;')) return;
    plan = structuredClone(original);
    localStorage.removeItem(KEY);
    render();
  };
  daySel.onchange = render;
}
