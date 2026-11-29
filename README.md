# StreetDay · Connecticut Route Map

A route planner for a small field-service team in Connecticut. A scheduler builds the day's route, a technician works through it on a phone, a manager can look in and split the work into territories, and a canvasser gets a walking route that knows about hills.

It is a single web page with no build step and no server: `index.html` plus two files in `data/`. It uses free services and needs no API keys. One key is optional (live traffic).

The team's project is called StreetDay. This repository is its working app, built story by story in Jira epic SCRUM-36 (Route Optimization).

## What it does

### The route screen
- **One look everywhere.** Black and white, Inter for text, JetBrains Mono for times, the "Today's route" phone screens from `docs/mockups/`.
- **Header.** Driver and date on the left, traffic status on the right, then the title and the stop count. Before a route exists the screen is the scheduler's "Build route"; after that it is "Today's route".
- **Summary card.** Total drive, what traffic adds, and when the day finishes. After optimizing it also shows "Optimized order" beside "Your original order" and what the best order saves.
- **Stop cards.** A number, the customer, the address, the time on site, and the arrival time. When a time moves, the old time shows struck through under the new one.
- **Drive lines** between cards: "14 min drive" and a traffic tag.
- **Start card** for the shop, and on a round trip a last card for the drive back.
- **Bottom bar.** One black button that follows the day ("Build route", "Start route", "Navigate to next") and an outline button to add a stop.
- **Map and list.** On a phone a Map / List switch sits under the header. On a computer a floating switch offers Both / Map / List. The choice is remembered.
- **Pins.** Black numbered pins, a house for the start, a ring on the selected pin, gray with no number for a canceled stop, a NEW flag on a stop added during the day. Tapping a pin shows "STOP 3", the name, the address and the arrival time. Picking a stop in the list highlights its pin, and the other way round.

### Stops and addresses (SCRUM-37, SCRUM-56)
- **Add a stop** by typing (with suggestions limited to Connecticut), by pasting a list (`Customer | address` per line), by importing a CSV file (`name, address, minutes`), or by dropping it on the map.
- **Every address is checked.** One that can't be found goes into the list in red with a "Not found" tag and no pin. "Fix address" opens a box on the card; saving checks it again at once. If it still isn't found it stays flagged and keeps a "Tried" list with times.
- **Nothing is routed while an address is flagged.** The build buttons are off and say "Fix 1 address to build the route."
- **Up to 15 stops a day**, not counting the start. The 16th is turned away with "A day holds up to 15 stops."
- **Time on site per stop.** Blank uses the default, now 45 minutes. It can be set on each card (Edit) or in the file.
- **Edit** shows the controls on each card: move up or down, skip or cancel, remove, and time on site.
- Stops are saved in the browser. A **share link** carries the route in the link itself (never to a server).

### Building the route
- The first stop is the start. The rest are put in the best order found for **drive time** or **distance**.
- Round trip or one way. "As listed" keeps the order entered.
- Once a route is drawn, adding, removing, canceling or reordering a stop redraws it by itself.
- "Stick to main roads" favours highways.

### Traffic (SCRUM-52)
- **Free services have no live traffic.** The app says so instead of pretending.
- **With a TomTom key** saved in Settings ("Live traffic key (optional)", kept in the browser only), drive times come from TomTom's live traffic. The header shows "● Live traffic · updated 7:42 AM". Each drive is tagged Light, Moderate +N min, or Heavy +N min on the main road.
- **Without a key, or when TomTom doesn't answer**, times are estimates from a usual-traffic pattern for that weekday and hour. An amber banner says so, every time is marked ESTIMATE with a ~, drives are tagged "usual traffic", and the header shows "○ Live traffic down · last update …" or "Usual traffic (no live key)".
- Live traffic is asked for again every five minutes, and every minute while it is down, so times come back on their own.

### Weather (SCRUM-55)
- The hourly forecast is pulled for every stop as soon as the route is built. There is no confirm step.
- Snow, icy roads (32°F or below with any rain), heavy rain and fog slow the drive that arrives in them.
- Each affected stop gets a tag such as "Snow +8 min" and shows its old time struck through. A banner gives the total weather delay and the new finish time.

### The working day (SCRUM-41, SCRUM-54)
- **Start route** starts the day. Tapping a stop's number marks it **Done** in one tap, in any order.
- **Couldn't finish** needs a reason: Customer not home, Needs parts, Needs a return visit, or Other (Other needs a note).
- **Notes**: one per stop, up to 250 characters, with a counter. Notes stay inside the company and are left out of share links.
- A checked-off stop is **locked**: it turns gray and can't be moved, removed or canceled.
- Arrival times for the stops left are **worked out again from the check-off time**.
- **Undo** works for the last check-off only, until another stop is checked off.
- **I've arrived** marks a stop "In progress · locked".
- **A stop added during the day** is tagged NEW for the rest of the day. Only the stops not yet done are re-ordered, starting from where the tech is, using the traffic and weather at that moment. A "Route updated" card says what changed.
- **Start a new day** (Settings) puts every stop back to Not started.
- The app **never asks for the device's location**. Only check-off times are saved.

### Manager view (SCRUM-41)
- "View as: Tech / Manager" in Settings. **This is a demo switch between two views, not real accounts.** Anyone using the page can flip it.
- The manager view shows every stop's status, check-off time and note, marked "View only", with every edit control gone. It says "No live location is shown."

### Canvass mode (SCRUM-38)
- "Canvass (walk)" in the header switches to a walking route with its own saved list: where you parked first, then the doors.
- Doors are **grouped by street**, each with a door count and a tick box. Unticking a street leaves it out. Towns picked on the map narrow the area.
- The walk **starts and ends where you parked** (a P pin).
- The walk is routed twice: once avoiding hills and once not minding them. Elevation is sampled along both. A stretch of 8% or more is **Steep**, 10% or more **Very steep**. A hill the route goes around is shown in red as **avoided**, with the flatter way dashed. A steep stretch still on the route is shown in amber as the **only way**.
- It shows distance, walking time and doors, and a **door order** street by street with door ranges ("Doors 1–12").

### Territories (SCRUM-40)
- A third screen, "Territories", for managers. It takes the day's jobs (from the stop list or a CSV file) and splits them between the techs.
- A territory is made of **whole streets**, one territory per tech.
- Each territory is shaded on the map and labelled with its tech and **work time** (time on the jobs plus driving).
- If one tech's day is **more than 30 minutes** longer than another's, an amber banner warns the manager and the longest bar turns red.
- **Move a street** shows the balance after the move before anything changes, then updates everything at once.
- **Pickup days.** A street is flagged on its trash and recycling day, with holiday shifts. Pickup schedules are **not** in any free service and are **never guessed**: `data/pickup-days.js` ships empty, and a manager enters each row from the town's own schedule, with its source and the date it was last checked.
- In Tech view the screen is "My territory": only that tech's streets, read-only.

### Map
- Four layers: Light (the default, gray), Streets, Terrain and Satellite.
- All 169 Connecticut towns are outlined. Click a town to select it.

### Trip details
- Distance, gas (gallons and cost from the car's MPG and the gas price), total climbing, and a chart of drive time for every half hour of the day with the best time to leave.

## How it works

**Order of stops.** A drive-time and distance table comes from OSRM. A first tour is built with nearest neighbour and improved with 2-opt and or-opt until neither finds a better one. It is a good order quickly, not a guaranteed best.

**Arrival times.** The trip is walked leg by leg from the leaving time in 10-minute slices, so a long drive that runs into rush hour or a snow band is slowed for only that part.

**Traffic.** One function, `getLegTraffic(legs, departTime)`, is the traffic step. With a key it asks TomTom for the route with traffic. Otherwise it uses `trafficMult()`, a rush-hour curve by hour and weekday.

**During the day.** The route still to drive runs from the stop the tech is at (the stop in progress, or the last one checked off) through the stops not yet done, and back to the shop. When a stop is added, each drive in the cost table is weighed by the traffic level and the weather at that moment before the order is solved. With a live key, the new order and the old order are both timed in live traffic and the faster one is kept.

**Addresses.** The lookup service (Photon) is forgiving: a misspelled address comes back as a near miss on another street. So an address only counts as found when its street words, and the town if one was typed, are really in the result.

**Canvass walks.** Streets are ordered with a walking-time table (Valhalla) and the same solver. For each street the app tries both ends as the start and keeps the shortest chain. The public Valhalla server takes 10 points a route and 100 pairs a table, so longer requests are sent in pieces. Elevation is sampled about every 25 m; grade is measured over about 50 m.

**Territories.** Each town first goes to the nearest of a few spread-out tech areas. Then streets move from the longest day to a shorter one while that brings the days closer. Driving is the best round trip from the shop through that tech's jobs.

## What is real, what is estimated, and what is a demo

| Thing | Status |
| --- | --- |
| Map, driving routes, drive times on clear roads, address lookup | Real, from free public services |
| Live traffic | Real only with a TomTom key. No key is stored with the project, so **the live path has been tested against a stub that pretends to be TomTom, not against TomTom itself.** |
| Traffic without a key | An estimate from a fixed rush-hour curve. It does not know about today's crash on I-91. |
| Weather | Real hourly forecast. How much it slows a drive (30% for snow, and so on) is a rule of thumb. |
| Tech / Manager | A demo switch in Settings. There are no accounts, sign-in or permissions. |
| Other techs' routes | The app holds one route in one browser. A manager "sees" it only on the same device. |
| Pickup days | Entered by hand. None are built in. |
| Walking routes and hills | Real routes and real elevation. Elevation is in whole metres from a 30 m to 90 m grid, so a short steep ramp can be missed and a grade can be off by a few percent. |
| Customer names in the evidence | Made up. The addresses are public buildings or points on real streets with made-up house numbers. |

## Limits

- **The stop order is solved on clear-road times** (weighed by current traffic and weather when re-ordering during the day). It is not a full traffic-aware optimization.
- **Everything is saved in one browser.** There is no server, so nothing is shared between a scheduler, a tech and a manager unless they use the same device or a share link.
- **A share link holds the stops and settings only**, not the day's check-offs or notes.
- **"Best time to leave" only looks at driving time.**
- **Weather covers about 10 days ahead.**
- The free services are for light use and have no uptime promise. The address service sometimes drops a request; the app retries before giving up. The weather service has a daily limit; when it says no, the app says so and plans without weather.
- **CARTO's Light map now needs an API key**, so the gray default map is the OpenStreetMap street map shown in gray.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8765
```

Then go to `http://localhost:8765`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The whole app: layout, styles and logic |
| `data/ct-towns.js` | Boundaries of the 169 Connecticut towns |
| `data/pickup-days.js` | Trash and recycling days. Empty on purpose, with the row format documented inside |
| `docs/mockups/` | The agreed screens for each story |
| `docs/notebooklm-brief.md` | A spoken-style walk-through and critique of this update, for a NotebookLM audio overview |
| `sprint-evidence/` | Screenshots, results and one PDF per story |
| `sprint-evidence/tools/` | The scripts that test the page and rebuild the evidence (not part of the app) |
| `CLAUDE-CODE-BRIEF.md` | The brief this update was built from |

## Data and services

| Used for | Source |
| --- | --- |
| Town boundaries | US Census Bureau TIGERweb (county subdivisions) |
| Street (also shown in gray as "Light") and terrain maps | OpenStreetMap, OpenTopoMap |
| Satellite imagery | Esri World Imagery |
| Map display | Leaflet |
| Drive-time table and routes, main road names | OSRM public server |
| Walking routes, walking-time table, main-roads routing, elevation | Valhalla (FOSSGIS public server) |
| Address lookup, and the street under a dropped pin | Photon (Komoot), on OpenStreetMap data |
| Weather forecast, elevation | Open-Meteo |
| Live traffic (optional, needs your own key) | TomTom Routing API |
| Fonts | Inter and JetBrains Mono, from Google Fonts |

## Sprint evidence

Each story has a folder in `sprint-evidence/` with a screenshot per acceptance criterion, `test-results.json`, and a PDF (the story, then a page per criterion with Pass/Fail, the screenshots, how it is met, and every check). SCRUM-53's files are in `sprint-evidence/` itself, where they were first made.

| Story | Checks | Folder |
| --- | --- | --- |
| SCRUM-53 Pins on a map | 66 | `sprint-evidence/` |
| SCRUM-56 Validate addresses | 25 | `sprint-evidence/SCRUM-56/` |
| SCRUM-37 Traffic-aware daily route | 33 | `sprint-evidence/SCRUM-37/` |
| SCRUM-52 Live traffic | 21 | `sprint-evidence/SCRUM-52/` |
| SCRUM-55 Weather in arrival times | 22 | `sprint-evidence/SCRUM-55/` |
| SCRUM-41 Check off stops and notes | 46 | `sprint-evidence/SCRUM-41/` |
| SCRUM-54 Re-order when a stop is added | 21 | `sprint-evidence/SCRUM-54/` |
| SCRUM-38 Canvassing route | 50 (45 with `--stub`) | `sprint-evidence/SCRUM-38/` |
| SCRUM-40 Territories | 49 | `sprint-evidence/SCRUM-40/` |

To run the checks and rebuild the evidence (needs Node with Playwright, and Python with Pillow and ReportLab):

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

```bash
node sprint-evidence/tools/capture.js
```

```bash
python3 sprint-evidence/tools/make_evidence.py
```

The first command keeps running, so start it in its own terminal.

- By default the checks use the **live** map tiles, routing, address lookup and walking router.
- `--stub` replaces every outside service with fixed answers (`sprint-evidence/tools/stubs.js`), so a run is repeatable and needs no network apart from Leaflet and the fonts. `--stub=osrm,photon` stubs only the ones named.
- `--only=SCRUM-41,SCRUM-54` runs only those stories.
- The story checks run at phone size (390 × 844) with the clock fixed at Thursday, November 12, 2026, the day in the mockups.
- **TomTom is always a stub** (no key is stored with the project). The weather is a stub where a story needs a particular forecast. SCRUM-38's criterion checks use a made-up hill so that one street is always steep and one hill can always be walked around; its "real streets" checks use the live walking router and live elevation on Federal Hill in Bristol.

## Sprint log

Every step of the StreetDay update, story by story. The brief is `CLAUDE-CODE-BRIEF.md`.

### Before this update: SCRUM-53, pins on a map

1. **Gaps found.** Stops had no customer name. The pin popup showed only the address and town. Clicking a row did not mark the row or change the pin. Optimize was the only way to reorder. There was no map/list switch.
2. **Customer names.** A name box, the `Customer | address` paste format, an editable name on each row, names in share links (old links still load).
3. **Pin popup, two-way selection, route changes, Map / List switch.** As listed in the features above.
4. **Evidence.** 66 checks, all passing on the live services.

### Phase 1: the new look

1. **Restyled the whole app** to the black-and-white "Today's route" screens: fonts, colours, cards, drive lines, summary card, banners, bottom action bar, pins and popup.
2. **The start became a house, not pin 1.** The mockups count stops after the shop, so the first stop in the list is now the start card and house pin, and stops number from 1 after it.
3. **Phone layout.** Header, a Map / List switch under it, the map as a card, and the action bar. "Add a stop" and "Settings" open as full-screen sheets. A computer keeps the side panel and the floating Both / Map / List switch.
4. **Edit.** The move, skip and remove controls show only after tapping Edit, so the cards stay clean.
5. **Old times.** When a change moves an arrival time, the old time is struck through under the new one.
6. **Driver name** setting (default "Sam O.").
7. **Map layer.** The brief asked for CARTO Light. CARTO now returns "API key required" tiles, which breaks the no-keys rule, so the gray default is the OpenStreetMap street map shown in gray.
8. **Checks.** All 66 SCRUM-53 checks were updated for the new look and pass. A real bug was caught on the way: removing the last stop while in Edit hid the Done button.

### Phase 2: route basics

**Groundwork**
1. The route became a list of stops with a time for each (not positions in an array), so later stories could start a route from any stop.
2. Test tools: stubbed services, a fixed clock, a check group per story, screenshots per criterion and one PDF per story.

**SCRUM-56: validate addresses**
1. Pasted, imported and typed addresses are checked. Misses become flagged stops in the list, with no pin.
2. Found while testing on the live service: Photon answers a misspelled address with a near miss (for "7 Elm Stt, Newingtn" it offers a house on Seventh Street). Added a real match check on the street words and the town.
3. Flagged card, "Fix address" box, "Save and check", the "still couldn't find" message and the "Tried" list.
4. Building is blocked while any flag remains; the red banner and the notes say why. When the last flag clears, a banner says the route is ready to build.
5. Found while testing: the lookup service sometimes drops a request, which was being shown as "not found". A dropped request is now retried up to four more times, and a check that never got an answer is labelled "Not checked".

**SCRUM-37: traffic-aware daily route**
1. `MAX_STOPS = 15` in one place; the 16th stop is turned away.
2. Time on site per stop; the default changed from 30 to 45 minutes.
3. CSV import (name, address, minutes), through the same address check.
4. "Optimized order" beside "Your original order" on the summary card.
5. The mid-day re-order (its fifth criterion) was built in Phase 3 with SCRUM-54 and is checked in both stories.

**SCRUM-52: live traffic**
1. `getLegTraffic()` as the single traffic step.
2. Optional TomTom key in Settings, kept in the browser only and never in a share link.
3. The honest fallback: amber banner with the real weekday, ESTIMATE and ~ on every time, "usual traffic" tags, and the header status.
4. Light / Moderate / Heavy tags with the delay and the main road (from OSRM).
5. Live traffic is asked for again on its own, so times recover when the service does.
6. The live path was tested with a stub standing in for TomTom. It has not been run against TomTom itself.

**SCRUM-55: weather**
1. Icy roads now slow a drive by 30% (before, it was only flagged).
2. Weather delay per drive, a tag on the stop, and the old time struck through.
3. The banner with the weather named, the total delay and the new finish time. No confirm step.

### Phase 3: the working day

**SCRUM-41: check off stops and log notes**
1. "Start route" starts the day; statuses Not started, Done, Couldn't finish; the check-off time is saved.
2. One-tap Done on a stop's number; Mark done and Couldn't finish buttons on the next stop.
3. The Couldn't finish sheet with four reasons; Other needs a note.
4. Notes up to 250 characters with a counter, on the sheet or added to a Done stop.
5. Locked stops, and no stop can be moved past one.
6. The route now runs from where the tech is, so the times left are worked out from the check-off time.
7. Undo for the last check-off only.
8. Manager view (the demo switch), with every edit control gone.
9. No location request anywhere; checked by counting requests through a whole day.

**SCRUM-54: re-order remaining stops when a stop is added**
1. A stop added during the day is tagged NEW until a new day is started.
2. Only the stops not yet done are re-ordered. Done, Couldn't-finish and In-progress stops stay put.
3. The re-order uses the traffic level and each stop's weather at that moment. With a key, the candidate orders are timed in live traffic.
4. "I've arrived" marks a stop In progress and locked.
5. The "Route updated" card.
6. Found while testing: after a reload during the day the route was not redrawn. It now is.
7. SCRUM-71 (confirm before a re-order applies) was left out, as the brief says.

### Phase 4: canvassing

**SCRUM-38: terrain-aware canvassing route**
1. The Drive route / Canvass (walk) switch, with a separate saved list for doors.
2. Streets with door counts and tick boxes; towns on the map as the area.
3. Parking spot as the start and end, with Change.
4. Walking routes from Valhalla, routed twice (avoiding hills, and not).
5. Found while testing on the live server: it takes 10 points a route and 100 pairs a table. Both are now asked for in pieces.
6. Elevation along both routes and steep stretches at 8% and 10%. The elevation service the app already used was over its daily limit, so Valhalla's height service was added as a second source. Each falls back to the other.
7. Avoided and only-way hills on the map, the banner, and the door order.
8. CSV files may carry `lat` and `lng`, so a door list can bring its own places.
9. Tested on real streets: Federal Hill in Bristol, with made-up house numbers. Center Street is flagged at 20%. Parked on North Main Street with doors near High Street, the walk goes round a real 18% stretch: 1.90 miles instead of 1.63.
10. Found while testing: with the test clock frozen, the map's tile fade-in never finished, so map screenshots were blank. Fixed in the test helper.

### Phase 5: manager territories

**SCRUM-40: manager territories** (no criteria in Jira yet; built to the SCRUM-48 rules)
1. The Territories screen, with techs that can be added, renamed and removed (demo names).
2. The day's jobs from the stop list or a CSV file.
3. The first split: towns to the nearest tech's area, then streets moved to balance work time.
4. Shaded territories and labels on the map; a work-time bar per tech.
5. The 30-minute check and the "Not balanced" warning.
6. Move a street, with the balance after the move shown first.
7. Street details, the pickup-day flag and holiday shifts.
8. `data/pickup-days.js`, empty and documented, and the manager's form to enter rows with a source and a last-checked date.
9. Tech view: "My territory", read-only.
10. Found while testing: a tech with no territory was shown everyone's stops on the map. Fixed.

### Wrap-up
1. This README and `docs/notebooklm-brief.md`.
2. Every story re-run on the live services and in stub mode.
3. Work is on the `streetday-update` branch. Nothing has been merged to `main`, so the live site is unchanged.
