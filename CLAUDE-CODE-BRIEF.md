# StreetDay app update: brief for Claude Code

Repo: `Malachis-Projects/ct-route-map` (live at malachis-projects.github.io/ct-route-map)
Owner: Malachi Collins, Product Owner, MIS 462 team project "StreetDay"
Jira epic: SCRUM-36 Route Optimization (stories 37, 38, 40, 41, 52, 53, 54, 55, 56)

## The goal

Right now the Connecticut Route Map app only fully covers one story (SCRUM-53, pins on a map). The team agreed on one look for every story: the black-and-white "Today's route" phone screens in `docs/mockups/`. This update has two parts:

1. **Visual:** restyle the whole app to match those screens.
2. **Functional:** build what each story's acceptance criteria ask for, so every screen in `docs/mockups/` can be shown working in the real app.

Work through the phases in order. Finish, test and commit each phase before starting the next, and tell Malachi when each one is done.

## Ground rules

- Keep it one web page with no build step: `index.html` plus files in `data/`. No server.
- Free services only, no required API keys. Where a story needs something free services can't give (live traffic), build an optional key setting and an honest fallback (see SCRUM-52).
- Don't break anything SCRUM-53 already does. Its 66 checks in `sprint-evidence/tools/capture.js` must still pass.
- Old saved stops and old share links must still load. Add new stop fields with defaults.
- Write all on-screen text in plain, short sentences, like the mockups.
- Never invent real-world data (trash pickup schedules, addresses, quotes). Use clearly made-up demo data, or leave it for Malachi to enter.
- Work on a branch called `streetday-update`. Commit per story. Don't merge to `main` or push to GitHub Pages without asking Malachi.
- When everything is done, update `README.md`: the feature list, plus a sprint log listing every step taken, story by story.
- When everything is done, also write `docs/notebooklm-brief.md` for a Google NotebookLM audio overview. It should walk through the whole update from start to finish in speech-friendly prose, critique how well the design holds up (weak spots, what's faked or simplified, what would break at scale), and compare it with real routing tools such as Google Maps, Circuit, Route4Me and OptimoRoute.

## The mockups

| File | Story | Status |
| --- | --- | --- |
| `docs/mockups/reference/SCRUM-37-omar.jpg` | 37 Traffic-aware daily route | The original look everything follows |
| `docs/mockups/reference/SCRUM-41-blake.jpg` | 41 Check off stops and log notes | Kept |
| `docs/mockups/reference/SCRUM-54-blake.jpg` | 54 Re-order remaining stops | Kept |
| `docs/mockups/reference/SCRUM-55-yusuf.jpg` | 55 Weather in arrival times | Kept |
| `docs/mockups/SCRUM-38.png` | 38 Terrain-aware canvassing route | New |
| `docs/mockups/SCRUM-40.png` | 40 Manager territories | New |
| `docs/mockups/SCRUM-52.png` | 52 Live traffic | New |
| `docs/mockups/SCRUM-53.png` | 53 Pins on a map | New |
| `docs/mockups/SCRUM-56.png` | 56 Validate addresses | New |

The files in `reference/` are low-resolution copies; use them for layout and wording, not exact pixels.

---

## Phase 1: the new look

Restyle the existing app to match the mockups. No new features in this phase.

### Style

- **Type:** Inter (Google Fonts) for everything; times in a monospace font (JetBrains Mono from Google Fonts, weight 600, falling back to `ui-monospace`).
- **Colours:**
  - ink `#111`; muted text `#555`, `#666`, `#777`
  - page `#f4f4f2`; cards `#fff` with a `#e0e0dc` border and 10 px corners
  - finished stops `#ebebe8`; drive connector line `#d4d4cf`
  - warning: background `#FCECC0`, border `#EFC860`, text `#3d2e00`; small warning tag `#FBE3A4` with `#5a4300` text
  - heavy-traffic tag `#3a3a38` with white text
  - error: `#c0392b`; soft error background `#FDECEA`, border `#F1B8B1`, text `#7d1a1a`
  - steep (canvass mode): `#E2A31B`
- **Map:** default base layer CARTO Light so the map reads gray like the mockups (keep the other layers). Route line `#111`, 4 px, with a white casing.

### Pieces to build

- **Header:** a small meta line ("Sam O. · Thu, Nov 12" on the left, traffic status on the right), then a bold "Today's route" title with the stop count on the right. Make the driver name a setting (default "Sam O.").
- **Summary card** (black) above the list: Total drive, Traffic adds, Finish around. When the route was optimized, also show "Optimized order" against "Your original order" (see the SCRUM-37 reference).
- **Stop card:**
  - left: a black number circle
  - middle: customer name (bold), address, then "45 min on site"
  - right: a small "ARRIVE" label over the time in mono. When a time changed, show the old time struck through under the new one.
- **Drive connector** between cards: a vertical line with "14 min drive" and a traffic tag (Light, Moderate +N min, or Heavy +N min on [road]).
- **Start card:** a house icon, "Start: Shop", the address, and "LEAVE 8:00 AM".
- **Tags:** NEW (black pill), weather tags (warning colour), "Done · locked", "Canceled · skipped".
- **Banners:** warning (amber), error (red), success (black outline), and a dark "Route updated" card.
- **Bottom action bar:** a full-width black button ("Start route" / "Navigate to next" / "Build route") with an optional outline button beside it.
- **Map / List switch:**
  - on a phone (720 px wide or less), a segmented control under the header, like the SCRUM-53 mockup
  - on a computer, keep Both / Map / List
- **Pins:**
  - black circles with white numbers
  - the selected pin is bigger with a ring
  - canceled stops are gray with no number
  - the start is a white rounded square with a house
  - new stops carry a small NEW flag
- **Pin popup:** "STOP 3", the name, the address, then "Arrive 10:38 AM".
- **Settings** (trip settings, layers, towns): move them behind a "Settings" sheet or tab so the phone view looks like the mockups. On a computer they can stay in the side panel, in the new style.

### Done when

On a phone-sized window, the route screen, list and map look like `SCRUM-53.png` and the SCRUM-37 reference. All 66 existing checks still pass (update any selectors the restyle changed).

---

## Phase 2: route basics (SCRUM-37, 52, 55, 56)

### SCRUM-37: Traffic-aware daily route

Criteria:
- Up to 15 stops can be entered or imported for the day
- Route shows stops in order with an arrival time for each
- Drive times based on current traffic, not just distance
- Total drive time shown against the original order
- Remaining stops re-order when a new stop is added mid-day (this one is built in Phase 3, SCRUM-54)

Build:
- `MAX_STOPS = 15`, one constant. Block the 16th active stop with "A day holds up to 15 stops." Backlog story SCRUM-74 may raise it to 25, so keep it in one place.
- Time on site per stop, editable on each card. When blank it uses the default, which changes from 30 to **45 minutes** (business rule from SCRUM-42). Use each stop's own time in `simulate()`.
- **Import stops:** a CSV file picker. Columns are name, address, minutes on site; minutes is optional. It runs through the same address checks as SCRUM-56. Keep the existing "Paste a list".
- Summary card: "Optimized order 2h 01m" against "Your original order 2h 52m", using the drive times before and after optimizing.

### SCRUM-52: Connect live maps and traffic data

Criteria:
- Drive times come from live traffic data, not just distance
- Each stop shows an arrival time based on those drive times
- If traffic data isn't available, the tech sees a clear message

Free services have no live traffic. Be honest about that in the app and in the README.

- Add a traffic step behind one function, for example `getLegTraffic(legs, departTime)`. It returns each leg's drive time with traffic, its level and the main road.
- **With a key:** if the user saves a TomTom key in Settings ("Live traffic key (optional)", stored in localStorage only), call TomTom's routing API with `traffic=true` and use its travel times. The header shows "● Live traffic · updated 7:42 AM".
- **Without a key, or when the call fails:**
  - use the existing typical-traffic model (`trafficMult`)
  - show the amber banner "Live traffic isn't available. Times below are estimates from usual traffic for a Thursday. They'll update on their own when live traffic is back." (use the real weekday)
  - mark every time "ESTIMATE" with a "~" in front
  - header: "○ Live traffic down · last update …", or "Usual traffic (no live key)" if no key was ever set
- **Traffic tag on each drive:**
  - Light: under 10% delay
  - Moderate +N min: 10–35%
  - Heavy +N min on [road]: over 35%
  - Get the road name from OSRM `leg.summary` (request `steps=true` or `annotations` as needed).
- **Done when:** both mockup screens in `SCRUM-52.png` can be reproduced: one with a key (or a test stub that pretends to be live), one without.

### SCRUM-55: Add weather to arrival times

Criteria:
- Weather data is pulled for each stop
- Arrival times adjust for bad weather like snow, ice or heavy rain
- The route screen shows a weather indicator when weather affects the schedule

The app already pulls hourly weather per stop and slows driving for snow, rain and fog. Add:
- **Icy roads:** temperature at or below 32°F with any precipitation, multiplier 1.3. Today it's flagged as "freezing rain" but never slows the drive.
- **Weather delay per leg:** the drive time with weather minus without. When it's 1 minute or more, put a tag on that stop ("Snow +8 min", "Icy roads +6 min", "Heavy rain +4 min", "Fog +3 min") and strike through the old arrival time.
- **Top banner** when any stop is affected: "Snow expected today · Arrival times were adjusted for weather", then "Weather delay: +14 min" and "Finish around 3:15 PM". See the SCRUM-55 reference.
- No confirm step: Sam said it should just be there when he opens the app.

### SCRUM-56: Validate addresses before routing

Criteria:
- An address that can't be found is flagged when the stop is added or imported
- The scheduler can fix the address
- The route isn't calculated until every flagged address is fixed
- A corrected address is checked again right away; if it still can't be found, it stays flagged and the scheduler can try again

Build:
- A stop gets `check: 'found' | 'notfound'`. Pasted or imported lines that don't match become **flagged stops in the list** (name and raw address, no pin) instead of staying in the paste box.
- **Flagged card:** red number, red address, "! Not found" tag, and a "Fix address" link that opens an inline box with "Save and check" and "Cancel". Saving checks the address with Photon right away.
- **Still not found:** keep the flag and show "We still couldn't find this address. Check the spelling and try again." Keep a short "Tried:" list with times.
- **Found:** set coordinates and town, add the pin, and show "Fixed · checked again just now".
- **While any stop is flagged:**
  - the red banner "N address(es) couldn't be found. Fix it before the route can be built."
  - Optimize route and As listed are disabled, with "Fix N address(es) to build the route." above them
- **Done when:** the three screens in `SCRUM-56.png` work in the app.

---

## Phase 3: the working day (SCRUM-41, 54)

### SCRUM-41: Check off stops and log notes

Criteria:
- Any stop can be marked Done with one tap
- A stop can be marked Couldn't Finish after selecting a reason
- Notes up to 250 characters can be added to one stop
- After a stop is checked off it is locked, and arrival times for the rest of the stops are updated
- Managers can see statuses, check-off times and notes on any route but can't change them
- No GPS location is saved

Rules (from SCRUM-50):
- **Statuses:** every stop starts as Not started and can become Done or Couldn't finish. Save the check-off time. Stops can be checked off in any order, and the rest keep their order.
- **Couldn't finish** needs a reason: Customer not home, Needs parts, Needs a return visit, or Other. Other requires a note.
- **Notes:** optional on Done, at most 250 characters with a counter ("65/250"). Note on screen that notes stay inside the company.
- **Undo:** only the last check-off can be undone, and only until another stop is checked off. Show it as a bar: "Lopez Auto Body saved · Undo".
- **Locked stops:** a checked-off stop can't be moved, removed or canceled. Show it as a gray card with a check and "Done · locked" (or "Couldn't finish: Needs parts").
- **Recalculating:** arrival times for the stops left are recalculated from the check-off time (simulate forward from now, with traffic and weather for now).
- **Manager view:** a "View as: Tech / Manager" switch in Settings. This is a demo role switch, not real accounts; say so in the README. Manager view hides every edit control and shows statuses, check-off times and notes, with "View only. Managers can see stops and notes but can't change them." See screen 4 of the SCRUM-41 reference.
- **Never** call `navigator.geolocation`. Show "No live location is shown" in manager view.
- **Data:** add `status`, `doneAt`, `reason` and `note` to each stop. Save them in localStorage. Leave notes out of share links (they're internal).

### SCRUM-54: Re-order remaining stops with live data when a stop is added

Criteria:
- Completed stops are never re-ordered
- The new order uses live traffic and weather at the time of the change
- New stops keep the NEW tag

Build:
- **Starting the day:** "Start route" marks the day as started. Once the day has started (or any stop is checked off), adding a stop:
  - tags it NEW (`isNew: true`, which stays on for the day)
  - re-optimizes **only the stops not yet done**, starting from the last finished stop (or the shop if none), with traffic and weather for the current time
  - never moves Done or Couldn't-finish stops
- **"Route updated" card:** "Nguyen residence was added at 11:58 AM. Your remaining stops were re-ordered using current traffic and weather." Show Remaining drive and Finish around.
- **The stop being worked:** the first not-finished stop after a check-off shows "In progress · locked" once the tech taps Arrived (optional), as in the reference.
- Backlog SCRUM-71 (confirm a re-order before it applies) is **not** part of this story. Don't build it now.

### Done when

The SCRUM-41 and SCRUM-54 reference screens can be reproduced in the app with a demo route.

---

## Phase 4: canvassing (SCRUM-38)

Criteria:
- Assigned streets or area can be selected
- Route starts and ends where the canvasser parks
- Steep sections are flagged and avoided when there's another way
- Total distance, time and door order are shown

Build:
- **Mode switch** in the header: "Drive route" / "Canvass (walk)". Canvass mode uses its own saved stop list.
- **Parking spot:** the first stop is the parking spot, shown as a "P" pin. The route always ends back there (round trip, forced on).
- **Doors:** add doors the same way as stops (type, paste, import, drop on map). Group them by street name (Photon returns `street`).
- **Assigned streets:** a checklist of streets with door counts ("Maple St · 12 doors"). Unticking a street leaves its doors out of the route. Selecting towns on the map still works as the "area".
- **Walking route:** Valhalla `pedestrian` costing (same FOSSGIS server as main-roads mode).
  - order: Valhalla `optimized_route` with pedestrian costing, or a pedestrian matrix plus the existing `solveOrder`
  - route the chosen order twice: once with `use_hills: 0` (avoid hills) and once with `use_hills: 1`
- **Steep stretches:**
  - sample elevation along each route (reuse `loadClimb`, but keep the per-point elevations) and work out the grade over about 50 m pieces
  - flag grades of 8% or more as Steep (amber) and 10% or more as Very steep (red)
  - a steep piece on the `use_hills: 1` route that the `use_hills: 0` route skips is "avoided"; a steep piece still on the final route is "no flatter way"
- **Show:**
  - the route on the map (avoided detours dashed)
  - Distance, Walking time and Doors
  - "N steep stretches flagged, M avoided" with the street names
  - a Door order list grouped by street, with door ranges ("Doors 1–12") and steep tags
- **Done when:** the three screens in `SCRUM-38.png` work with real Connecticut streets. Pick a hilly demo area, for example near Talcott Mountain or in Bristol, and test with made-up door lists on real streets.

---

## Phase 5: manager territories (SCRUM-40)

SCRUM-40 has no criteria in Jira yet. Malachi has draft text in the write-up. Build to the SCRUM-48 rules:

- The service area is split into territories made of whole streets, one territory per tech per day
- Each territory shows its tech and total work time (jobs plus driving)
- No tech's day is more than 30 minutes longer than another's; if it is, the manager is warned
- The manager can move a street to another territory, and the balance updates right away
- A street on its trash or recycling day is flagged, including holiday shifts
- Town data shows its source and last-checked date
- Techs see only their own territory and can't edit it

Build:
- **Territories page** (manager view only): a list of techs (add, rename, remove; demo names are fine) and the day's jobs, from the stop list or imported.
- **First split:** give each town to the nearest tech's area and balance greedily by work time. Work time per territory is the sum of job lengths plus drive time; get the drive time from an OSRM table and `solveOrder`.
- **Map:** shade each territory with a muted fill (for example slate `#DCE3EA`, sand `#EFE5CF`, sage `#DFE8D9`) and label it with the tech and work time.
- **Balance bars:** one per tech with a 30-minute limit check. When the gap is too big, show the amber banner "Not balanced · 45 min gap".
- **Move a street:** pick a street from a list (or click a stop) and choose the tech it should move to. The bars show "Balance after the move" before confirming, then update right away.
- **Street details:** town, territory, stops today, trash and recycling day, holiday shift, the pickup-day flag, data source and last checked.
  - Pickup schedules are **not** available from a free API, and they must not be made up.
  - Add `data/pickup-days.js` with an empty, documented structure: town, street (or "all"), weekday, holiday rule, source URL, last checked.
  - Add a manager form to enter rows. Only flag streets that have an entry.
- **Tech view:** shows only that tech's territory, read-only.
- **Done when:** the three screens in `SCRUM-40.png` work with demo data entered through the form.

---

## Testing and evidence

- Extend `sprint-evidence/tools/capture.js` with a test group per story, one or more checks per criterion.
- For repeatable runs, add a mode that stubs the outside services (map tiles, OSRM, Valhalla, Photon, Open-Meteo, TomTom) with fixed answers, using Playwright `page.route`. Keep the live-services run too.
- Save screenshots per story to `sprint-evidence/SCRUM-xx/`, named by criterion (`AC1-...png`). Take them at phone size (390 × 844) where the mockup is a phone screen.
- Extend `make_evidence.py` to build one PDF per story: the story, then a page per criterion with Pass/Fail, the screenshot and how it's met.
- Before you call a phase done, run every check and open the screenshots to look at them.

## Order of work and check-ins

1. Phase 1 (look) → show Malachi screenshots before going on.
2. Phase 2 (37, 52, 55, 56)
3. Phase 3 (41, 54)
4. Phase 4 (38)
5. Phase 5 (40)
6. README sprint log, `docs/notebooklm-brief.md`, then ask Malachi before merging to `main` (which updates the live site).
