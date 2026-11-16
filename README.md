# Connecticut Route Map

An interactive route optimization tool for the state of Connecticut. Add addresses, let it work out the best order to visit them, and see what the trip will cost in time and gas given traffic, weather and terrain.

It is a single web page with no build step, no server and no API keys.

## What it does

### Map
- Live street map of Connecticut with four base layers: Streets, Light, Terrain and Satellite.
- All 169 Connecticut towns outlined. Hover a town for its name and area; click to section it off (highlight it). Any number of towns can be selected at once.
- Searchable town list in the side panel. Clicking a town in the list selects it and zooms to it.

### Addresses and stops
- **Address lookup with type-ahead.** Suggestions appear as you type and are limited to Connecticut. Arrow keys and Enter work.
- **Customer name.** An optional "Customer name" box sits above the address box. Whatever is in it goes with the next stop you add (typed, picked from the suggestions, or dropped on the map), then the box clears.
- **Paste a list.** One stop per line. A line can be just an address, or `Customer name | address`. Every match is added as a stop, and anything not found is left in the box to fix.
- **Drop a stop on the map** by switching the click mode.
- Each stop is tagged with the town it falls in.
- **Edit a customer name** right in the stop's row.
- **Reorder by hand** with the ▲ ▼ buttons on each row. Pins renumber straight away.
- **Cancel or skip a stop** by unticking its box. The row is struck through and marked "Canceled · skipped", and its pin turns grey with no number. Tick it again to put it back.
- Stops and customer names are remembered in the browser between visits.
- **Share link.** "Copy share link" puts the whole route (stops, customer names, order, leaving time, minutes per stop) into a link. Opening it loads the route in the order given. Links made before customer names existed still open. The route travels in the link itself and is never sent to a server.

### Map and list together
- **Numbered pins.** Every stop is a pin numbered in list order. Town names are drawn beneath the pins so they never cover one.
- **Tap a pin** to see the stop number, customer name, address and arrival time from the trip plan. Stop 1 shows when you leave (and when you are back, on a round trip). Before a route is drawn the popup says "Optimize the route to see arrival time"; a canceled stop says "Canceled / not in route". An open popup stays open and updates when the plan, weather or settings change.
- **Select a stop in the list** to mark its row, make its pin bigger with an amber ring on top of the others, centre the map on it and open its popup. Tapping a pin does the same in reverse: its row is marked and scrolled into view.
- **Route keeps up with changes.** Once a route is drawn, adding, removing, canceling or reordering a stop redraws it in list order about half a second later (without moving the map), so arrival times stay current. "Optimize route" still re-optimizes the order.
- **Map / List switch.** A switch floats at the bottom centre of the screen. On a computer it offers Both / Map / List (Both to start). On a phone (720 px wide or less) it offers Map / List (Map to start), and the map layer list folds into the layers button. In List view, tapping a stop jumps to the map with its pin highlighted. The choice is remembered.

### Route optimization
- Stop 1 is the starting point. The remaining stops are reordered to minimise either **drive time** or **distance (least gas)**.
- Round trip (return to stop 1) or one way.
- "As listed" draws the route in the order entered, for comparison.
- The route is drawn along real roads, and the panel reports what reordering saved in minutes, miles and dollars.
- **Stick to main roads** favours highways and penalises local and service streets.

### Trip planning
- **Leaving time.** Pick a date and time; every stop shows its arrival time, allowing for a set number of minutes at each stop.
- **Traffic.** Drive time is adjusted for typical congestion by time of day and day of week.
- **Weather.** The hourly forecast at each stop for the time you would arrive. Snow, heavy rain, fog and strong gusts raise a warning and add to drive time.
- **Terrain.** Elevation is sampled along the route to estimate total climbing.
- **Gas.** Enter the car's MPG and the gas price to get gallons and cost. Congestion and climbing both add to the estimate.
- **Best time to leave.** A bar chart shows total driving time for every half hour from 5 AM to 9 PM. Click a bar to switch to that time.

## How the optimization works

1. A road drive-time and distance matrix between all stops is fetched from OSRM.
2. A first tour is built with the **nearest-neighbour** heuristic, starting from stop 1.
3. The tour is improved with **2-opt** (reverse a segment) and **or-opt** (move one stop) until neither finds a better tour.
4. The final order is sent to the router for the road geometry and per-leg times.

This is a heuristic for the travelling salesman problem. It gives a very good order quickly, but not a guaranteed optimum.

The trip is then simulated leg by leg from the leaving time, in 10-minute slices, so a long leg that crosses into rush hour or a rain band is slowed for only that part.

Fuel is `miles / MPG`, scaled up for stop-and-go driving, plus the energy to lift the car up the total climb (`m·g·h` at about 25% engine efficiency).

## Limits

- **Traffic is not live.** It is a typical rush-hour curve, not a real-time feed. Live traffic needs a paid key from a provider such as Google or TomTom.
- **Climbing is approximate.** Elevation is sampled at up to 300 points along the route.
- **The stop order is solved on clear-road times.** Traffic and weather change the arrival times and totals, not the order.
- **"Best time to leave" only minimises driving time**, so it can suggest a late-evening departure.
- **Weather covers about 10 days ahead.** Beyond that it is not counted.
- The free routing, lookup and weather services are meant for light use and have no uptime guarantee. The weather service also has a daily request limit. When it says no, the app shows "Weather could not be loaded" (and "terrain could not be loaded") and plans without them.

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
| `sprint-evidence/` | Screenshots, test results and the PDF for the "stops on a map" sprint story |
| `sprint-evidence/tools/` | The scripts that test the page and rebuild the evidence (not part of the app) |

## Data and services

| Used for | Source |
| --- | --- |
| Town boundaries | US Census Bureau TIGERweb (county subdivisions) |
| Street, light and terrain maps | OpenStreetMap, CARTO, OpenTopoMap |
| Satellite imagery | Esri World Imagery |
| Map display | Leaflet |
| Drive-time matrix and routes | OSRM public server |
| Main-roads routing | Valhalla (FOSSGIS public server) |
| Address lookup | Photon (Komoot), on OpenStreetMap data |
| Weather forecast and elevation | Open-Meteo |

## Sprint evidence

Story: *As a field technician, I want to see my stops on a map connected to my route list so that I can easily see where each job is located and keep track of route changes.*

`sprint-evidence/` holds one screenshot per acceptance criterion (AC1 to AC5, plus a phone screenshot for AC5), `test-results.json` with every automated check, and `route-map-sprint-evidence.pdf` (the story, then a page per criterion with Pass/Fail, the screenshot and how it is met).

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

The first command keeps running, so start it in its own terminal. The checks use the live map tiles, OSRM routing and Photon lookup with six Hartford-area demo stops (public buildings, made-up customer names).

## Sprint log

Story: stops on a map connected to the route list.

1. **Gaps found.** Stops had no customer name. The pin popup showed only the address and town. Clicking a row zoomed and opened the popup but did not mark the row or change the pin. Optimize was the only way to reorder. There was no map/list switch.
2. **Customer names.** Added the "Customer name" box (goes with the next stop added), the `Customer name | address` paste format, and an editable name on each row. Names are saved in the browser and in share links; old links still load.
3. **Pin popup.** Shows the stop number, customer name, address and arrival time ("Leaves at" for stop 1, a prompt to optimize before a route exists, "Canceled / not in route" for unticked stops). Pins are now kept between redraws, so an open popup stays open and refreshes.
4. **Two-way selection.** A selected row is marked, and its pin grows, gets an amber ring and moves above the others. Picking a row centres the map and opens the popup; tapping a pin marks and scrolls to its row.
5. **Route changes.** Added ▲ ▼ reorder buttons, labelled the checkbox as cancel/skip, and made a drawn route redraw itself in list order 600 ms after any add, remove, cancel or reorder, without re-zooming. Out-of-date route answers are ignored.
6. **Map / List switch.** A floating switch at the bottom (Both / Map / List on a computer, Map / List on a phone) that remembers the choice, resizes the map correctly, and jumps from a tapped list stop to its pin.
7. **Fixes found while testing.** Town names now draw under the pins. Zoom-to-route leaves room for the switch. Phones fold the layer list into its button. Weather and terrain failures are reported instead of showing "checking" forever. A stray town label no longer appears after switching views by tapping.
8. **Evidence.** Playwright drove headless Chromium against the live services and passed 66 of 66 checks (51 for the criteria, 15 regression). Screenshots and the PDF are in `sprint-evidence/`. Open-Meteo turned away part of the weather and elevation requests from the test environment (HTTP 429 daily limit), and the evidence notes which screenshots have a forecast.
