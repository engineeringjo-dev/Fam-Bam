# Fam-Bam

A family travel companion with separate journeys in one static site. The Italy experience lives at **`bologna/`**; the existing root journey and Dubai journey remain separate.

**Italy site:** https://engineeringjo-dev.github.io/Fam-Bam/bologna/

**Thailand site (Ali & Baraa's honeymoon):** https://engineeringjo-dev.github.io/Fam-Bam/thailand/

## Thailand, Ali & Baraa

`thailand/` is a separate, self-contained journey for a honeymoon in Phuket (one week) and Bangkok (four days). It shares no files, caches or backend with the Italy, Dubai or root journeys.

- Day-by-day plan built from editorial templates in `thailand/data/trip.json`. Trip dates are a labeled assumption (Phuket 21–27 Dec 2026, Bangkok 28–31 Dec 2026) that the couple can change under **More → Our trip**; the plan follows the new dates and city order.
- 88 researched places (beaches, island trips, viewpoints, temples, markets, halal food, mosques) with sources checked on 21 December 2026, a Leaflet map, favourites, "nearest to me", and directions.
- Prayer times calculated on the device (Muslim World League angles, Shafi'i Asr, UTC+7) with qibla bearing, Thai phrases with Arabic transliteration, practical/safety information, emergency numbers, an approximate THB/JOD converter (open.er-api.com) and Open-Meteo weather.
- Everything the couple enters (dates, hotels, flight, notes, favourites, plan ticks) stays in the browser's local storage. Nothing is written to the family backend.
- Its service worker uses the `thailand-honeymoon-` cache prefix and the `/thailand/` scope only.

Checks: `node --test thailand/tests/*.test.cjs` and, with JSDOM, `NODE_PATH=/tmp/fambam-dom-qa/node_modules node thailand/tests/dom-smoke.cjs`. To rebuild the data, edit the research files and itinerary in the build script that produced `trip.json`, or edit `trip.json` directly.

## Italy, together

The Italy interface is designed for phones first, with Arabic and English support in the new discovery and planning screens. The original detailed trip tools remain available, principally in Arabic.

The app includes:

- A visual home page, place cards, saved places, search, city/category/indoor filters, and directions.
- A family planner that considers the selected weather, available time, visit duration, return travel, known weekly closures, and optional Modena/Maranello day trips. Suggested durations are editorial estimates, not live routing.
- Winter shopping, short walks, chocolate, cheese, pastry, gluten-free options, museums, and children’s activities around Bologna and Rimini.
- A personal day plan with completion markers, sharing, and an explicit family-sync action.
- The existing map, family profiles, voting, chat, expense/currency tools, supplier information, meeting forms, and original itinerary.
- A personal photo journal, an Almond product-development notebook, and editable booking/event notes.
- Calendar downloads with reminders, backup/import, installation support, and an offline app shell.

## Trip information and source dates

The original saved Bologna plan is **January 12–16, 2027**, including MARCA on January 13–14. Existing accommodation and arrival/departure details are retained as **saved itinerary information**, not newly verified bookings, flight status, or reservation confirmations.

The separate Rimini/SIGEP visit on January 23–27 is presented as a proposed additional trip. The app does not assume a Rimini hotel or flight booking.

The MARCA visit schedule (`bologna/marca-visit-schedule.json`) holds catalogue and company-website facts only. Company replies, contact names and quoted prices are private: the owner opens a `marca-replies-*.json` file from the MARCA screen, it is stored in that browser only, and it is left out of backups and family sync. Never commit that file.

The curated place sources were reviewed on **December 11, 2026**. Each curated card links to its source. January availability, special closures, prices, sessions, and tickets can change; confirm these with the venue before travelling. Adding a place to the plan does not reserve it.

The app distinguishes indoor places, open-sided covered routes, and outdoor places. Gluten-free labels distinguish dedicated providers from places offering options; they are not guarantees about an individual meal or cross-contact procedures. Venue coordinates inherited from the original app are identified in the place data; addresses are used for navigation when new coordinates have not been verified.

Photographs are stored locally under `bologna/assets/`. Credits and licences are in `bologna/assets/credits.json`. Cards label an illustrative experience photograph when it is not a photograph of the specific venue.

## What is saved, and where

| Information | Storage and sharing |
|---|---|
| New favorites, language, and personal day-plan entries | This browser’s local storage |
| New day-plan synchronization | Explicitly merges plan entries with the existing family backend |
| Journal photos, captions, dates, and places | IndexedDB on this device; not uploaded to the shared backend |
| Almond notebook | Local storage on this device |
| New booking references and event notes | Local storage on this device |
| Existing shared voting, chat, expenses, and location tools | The existing backend and its existing access model |
| Backup file | Downloaded by the user; may contain personal references, notes, and photographs |

Selecting a family name is **a profile selector, not password-protected authentication**. Synchronization does not create a new authenticated account or a private security boundary. Location sharing requires an explicit action; browsing the new guide does not start sharing a location.

Local data may disappear if browser storage is cleared or the device changes. Use **More → Save & move our data** to export a backup and import it on another device. An import merges records; its status explains any storage or partial-import failure. The journal resizes supported photos before storing them to reduce space use.

## Calendar reminders and weather

Booking/event reminders are exported as **`.ics` calendar files** with calendar alarms. Open the file in the phone’s calendar, approve its import, and enable that calendar’s notifications. The app itself does not promise background push reminders while closed. If an event changes or is deleted in the app, update it in the phone’s calendar as well.

Italy events use **Europe/Rome** time unless UTC is explicitly selected. The exported calendar includes Italy’s timezone rules, so a phone in another timezone can display the correct local equivalent.

Weather loads automatically from Open-Meteo when the app opens or the selected city changes, and refreshes every **30 minutes while the app is visible**. The request covers current conditions and **up to 16 forecast days**, and the interface shows the freshness of cached data. The planner uses the forecast for the chosen date when it is available; it never substitutes today's weather for a future trip day. Dates outside the available forecast window use a clearly labeled temporary winter assumption until a forecast becomes available. Rain and snow select indoor planning; a dry day with a mean temperature below 10°C selects cold-weather planning. Travel recommendations and climate descriptions are not forecasts.

## Offline behavior

After a successful first download and service-worker installation, the app shell and its saved local information can be used offline. Weather, synchronization, external venue pages, and fresh map data require a connection. Previously viewed map coverage is limited; this is not a downloadable offline navigation map.

The Italy service worker owns its own cache namespace and must not clear caches belonging to the other journeys. When changing shell assets or cached data, update the Italy cache version and its asset list together.

## Architecture

This is a static application; there is no bundler or server build step.

| File | Purpose |
|---|---|
| `index.html`, `sw.js` | Original root journey |
| `dubai/` | Separate Dubai journey |
| `bologna/index.html` | Italy document, preserved legacy data/tools, and entry-point scripts/styles |
| `bologna/explorer.js` | New interface, navigation, discovery, day plans, weather, backup, and legacy integration |
| `bologna/explorer-core.js` | Pure planning rules, date-specific forecast selection, filtering, distance calculation, URL/state validation |
| `bologna/explorer.css` | Responsive visual design and new interface components |
| `bologna/companion.js` | Device-only journal, Almond notebook, personal events, calendar export, backup helpers |
| `bologna/companion.css` | Scoped companion-screen styling |
| `bologna/places.json` | Curated bilingual destination data, sources, settings, estimated durations, and closure notes |
| `bologna/assets/` | Local photographs, image credits, fonts, and app artwork |
| `bologna/vendor/` | Local third-party runtime files, including Leaflet and the existing backend client |
| `bologna/sw.js` | Italy service worker and cache lifecycle |
| `bologna/tests/explorer.test.cjs` | Dependency-free planning, data, calendar, and import tests |
| `bologna/tests/service-worker.test.cjs` | Dependency-free service-worker lifecycle, cache isolation, and offline fallback tests |
| `bologna/tests/dom-smoke.cjs` | Optional integrated DOM smoke test with JSDOM |

The enhancement reuses existing place IDs and navigation tools instead of replacing the stored trip. New UI actions use `data-fb-action`; companion actions use `data-extra-action`. The companion module exposes `window.FamBamCompanion`, while `window.FamBamExplorer` provides the new route entry point.

## Local development and checks

Serve the repository root so relative routes and the service-worker scope match deployment:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/bologna/`. Use a dedicated local browser profile when testing storage or service-worker upgrades.

Run the dependency-free tests:

```bash
node --test bologna/tests/*.test.cjs
node --check bologna/explorer.js
node --check bologna/companion.js
```

The tests cover source-data structure, selected-date forecasts and unavailable/malformed weather data, weather/settings filters, time budgets, known closures, day trips, gluten-free filtering, safe URLs, imported dates, calendar escaping/timezones/alarms, merge-preserving imports, and service-worker cache isolation and offline fallback.

For the optional integrated DOM test, install JSDOM in a temporary directory without adding a dependency manifest to this static repository:

```bash
npm install --prefix /tmp/fambam-dom-qa --no-save jsdom
NODE_PATH=/tmp/fambam-dom-qa/node_modules node bologna/tests/dom-smoke.cjs
```

If JSDOM is already resolvable from Node, run `node bologna/tests/dom-smoke.cjs` directly. This smoke test runs the real legacy inline script, local Leaflet, and the new modules together. All fetch responses are local fixtures, the backend client is not initialized, and no live family data or messages are written. It checks discovery, persistence, day-plan actions, language switching, companion forms, legacy screens, and map deep links.

DOM tests do not replace visual checks on a real phone, actual IndexedDB photo handling, service-worker upgrade/offline checks, or deliberate multi-device synchronization testing.

## Publishing

The existing GitHub Pages deployment serves the **`gh-pages` branch**. Updating `main` alone does not publish the site.

1. Inspect the current remote heads and work on an isolated change branch.
2. Run the checks above and review the Italy interface on narrow and wide screens.
3. Merge the approved changes into `main` without overwriting unrelated concurrent work.
4. Move/update `gh-pages` to the reviewed release using an expected-head check; do not force over unexpected changes.
5. Check the GitHub Pages build/deployment result, then verify the live `/bologna/` page and its referenced assets.

Keep changes to the original root and Dubai journeys out of an Italy-only release unless they are explicitly intended. Retain the previous release commit to make a rollback concrete and reviewable.
