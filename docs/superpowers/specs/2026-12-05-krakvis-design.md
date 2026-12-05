# Krakvis — design

Date: 2026-12-05 · Owner: Haris · Status: draft, awaiting approval

## Intent

Haris travels to Kraków on **Sun 13 – Fri 18 December 2026**. He wants a simple
"Google Maps for tourists" for this one trip only: open it on his phone, see
every place worth visiting on a map, know at a glance **whether it is open right
now and until when**, **what a ticket costs**, **whether a free-entry day falls
inside the trip**, read the **history** of each sight, and get **public-transport
directions** to it. Shops he cares about will be added during the conversation.

## Goals

- Map of **Poland only** (the map cannot be panned/zoomed out beyond Poland),
  opening centred on Kraków.
- Places on the map, by category: sights, museums, Christmas/other markets,
  activities, Haris's shops (list comes later), plus his accommodation if he
  gives it.
- For each place, a card with: name, short history (a few paragraphs, Greek),
  status "Ανοιχτό τώρα · κλείνει 18:00" / "Κλειστό · ανοίγει Τρίτη 10:00",
  full opening hours for 13–18/12, ticket prices (normal / student — Haris is a
  student), free-entry day if any falls on 13–18/12, booking note when tickets
  must be bought ahead (e.g. Wawel, Schindler's Factory), source link + date
  checked.
- "Open now" is computed on the phone from the clock in **Europe/Warsaw** time,
  so it is correct regardless of the phone's own timezone setting.
- "Πώς πάω;" button on every place: opens **Google Maps** directions with
  public transport to that place, starting from the user's current location.
- Show the user's own position on the map (phone GPS, with permission).
- Filter by category and an "ανοιχτά τώρα" (open now) toggle.
- Works on the phone like an app (add to home screen), readable outdoors,
  usable with one thumb.

## Non-goals

- No in-app route planning (no "take tram 52, change at…"): Google Maps does it.
- No live data feeds, no accounts, no backend, no API keys, no payments.
- No reviews, ratings, bookings, or social features.
- Not meant to outlive the trip; no multi-city support.

## Anti-goals (would be a failure even if it "works")

- Wrong "open now" on a day that matters — e.g. sending him to a museum on
  Monday 14/12 when it is closed. Every place's hours must be checked against
  its official site for these exact dates.
- Slow or fiddly on a phone in the cold: tiny tap targets, needing to zoom to
  read, waiting long for load on mobile data.
- Silently stale: every place must show where its data came from and when it
  was checked.

## Constraints

- Free to run: no paid services, no credit card.
- Haris doesn't code: content updates (adding a shop) are done by Claude, so
  data must live in one plain, easy-to-edit file.
- Data is fixed for the trip window 13–18/12/2026; it is re-checked a few days
  before departure.
- App language: Greek (place names also in Polish as on signs).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Claude collects hours, prices and free days from official sources for 13–18/12 and bakes them into the app; the phone computes "open now". | Free, no accounts, works on weak signal. Misses a last-minute change → mitigated by a re-check before the trip. |
| B | Live opening hours from Google Places API. | Always fresh, but needs a Google Cloud account with a card, and gives no prices or free days anyway. |
| C | Live hours from OpenStreetMap. | Free, but hours are often missing/wrong and there are no prices. |

Haris picked **A**.

Transit: hand-off to Google Maps chosen over Jakdojade because Google Maps
directions links open reliably on any phone; Jakdojade deep links do not.

## How it is built (Claude's calls)

- **One static web page** (HTML + CSS + plain JavaScript), no build step, no
  framework. Map via **Leaflet** with **OpenStreetMap** tiles (free, no key).
  Poland limited with map bounds (`maxBounds`) and a minimum zoom.
- **Data file** `data/places.json`: one entry per place with category,
  coordinates, Greek + Polish name, history text, weekly hours plus date
  exceptions (holidays, special closures), prices, free days, booking note,
  source URL, date checked.
- **"Πώς πάω;"** = link to
  `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>&travelmode=transit`.
- **Installable** as a home-screen app (web app manifest + icon). Light offline
  cache of the page and data so the list and cards still open with no signal
  (map tiles need signal).
- **Hosting** (Haris's decision): repo stays **public**, served free by
  **GitHub Pages**. Consequence: everything in the repo is public, so no
  accommodation address or other personal data goes into the data file.
- Hours logic gets small automated tests (open/closed edge cases: Monday
  closure, closing time, after midnight, 13/12 vs 18/12).

## Initial content (Claude researches; Haris can add/remove)

- Sights: Old Town & Rynek Główny, Cloth Hall, St Mary's Basilica (incl. bugle
  call), Wawel Castle & Cathedral, Kazimierz, Barbican & Florian Gate,
  Collegium Maius, Kościuszko Mound, Podgórze & Ghetto Heroes Square.
- Museums: Wawel exhibitions, Rynek Underground, Schindler's Factory, National
  Museum (main building), Czartoryski Museum (Lady with an Ermine), Galicia
  Jewish Museum, Pharmacy Under the Eagle, MOCAK, Polish Aviation Museum.
- Markets: Christmas market on Rynek Główny, other seasonal markets running on
  13–18/12, Hala Targowa / Plac Nowy if relevant.
- Day trips (often booked by tourists): Wieliczka Salt Mine, Auschwitz-Birkenau
  Memorial — hours, prices, booking rules, how to get there.
- Haris's shops: added later.

## Left to the builder

- Visual style, icons, colours per category, layout of the place card.
- Exact list of initial places (within the above), wording of history texts.
- How the offline cache is done.

## Claude's calls (for Haris to check)

- Day trips Wieliczka and Auschwitz-Birkenau included.
- Student prices shown; a Greek (EU) student card usually qualifies, age
  limits noted where they apply.
- No accommodation pin (public repo).
