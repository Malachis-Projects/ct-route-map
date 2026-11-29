# StreetDay: the route app update, start to finish

*A briefing for a NotebookLM audio overview. It is written to be read aloud. It walks through the whole update, then takes a hard look at how well the design holds up, and then compares it with real routing tools.*

## What this is

StreetDay is a class project for MIS 462. The team's product owner is Malachi Collins. The idea is a route planner for a small field-service company in Connecticut: a few technicians, a scheduler, a manager, and sometimes a canvasser going door to door.

The app is a single web page. There is no server behind it, no database, and no sign-in. Everything it knows is saved in the browser of whoever is using it. It leans on free public services: OpenStreetMap for the map, OSRM for driving routes, Photon for looking up addresses, Open-Meteo for weather, and Valhalla for walking routes.

Before this update, the app really covered only one story: showing each stop as a pin on a map, tied to a list. The update had two goals. First, give every screen the same look, a plain black-and-white phone layout the team agreed on. Second, build what each of nine user stories actually asks for, so every mockup can be shown working in the real app.

## How the work went, phase by phase

### Phase one: the new look

The first phase changed no behaviour. It restyled everything. The page now opens on a header with the driver's name and the date, a big title that says "Today's route", and a count of stops. Below that is a black summary card with the total drive, what traffic adds, and when the day ends. Then come white cards, one per stop, each with a black numbered circle, the customer, the address, and an arrival time in a typewriter font. Between the cards a thin line says how long the drive is.

One decision here mattered later. In the mockups the shop is not stop one. It is a house icon, and the stops count from one after it. So the first place in the list became "the start", and every number shifted by one. That sounds small, but it touched most of the sixty-six tests the earlier story already had.

There was also the first surprise. The brief asked for a gray map from a company called CARTO. Those map tiles now come back stamped "API key required". The project's rule is no required keys. So the gray map is the ordinary OpenStreetMap street map with the colour taken out. It is busier than the mockup, but it is honest and it is free.

### Phase two: the basics of a route

Four stories landed here.

The first was address checking. When a scheduler pastes or imports a list, every address is looked up. One that can't be found goes into the list in red, with no pin, and the route can't be built until it is fixed. Testing against the live lookup service turned up something the mockup did not expect. The service is forgiving. Give it "7 Elm Street, Newington" with two typos and it does not say "not found". It hands back a house on Seventh Street. So the app had to add its own check: the street words, and the town if one was typed, have to really be in the answer. Later testing found a second problem. The free service sometimes just drops a request, and the app was calling that "not found" too. Now it retries, and if it still gets no answer it says "not checked" rather than "not found". Those are different things, and the screen should not mix them up.

The second story set a day at fifteen stops, gave each stop its own time on site, and added a spreadsheet import.

The third story was live traffic, and this is the most interesting honesty problem in the project. The story says drive times come from live traffic. Free services do not have live traffic. So the app has one traffic step that can work two ways. If you paste in your own key from TomTom, a commercial traffic provider, it asks TomTom. If you don't, or if TomTom doesn't answer, it falls back to a made-up rush-hour curve, and it says so loudly: an amber banner, the word "estimate" on every time, and a small tilde in front of each one. One caveat should be said out loud. Nobody on the team has a TomTom key in the project, so the live path has only ever been tested against a pretend TomTom written for the tests.

The fourth story was weather. The forecast is pulled for each stop. Snow, ice, heavy rain and fog slow the drive that arrives in them, a tag says "Snow plus eight minutes", and the old arrival time is struck through.

### Phase three: the working day

This is where the app stopped being a planner and became something a technician uses during the day. "Start route" starts the day. Tapping a stop's number marks it done, one tap. "Couldn't finish" asks for a reason. A note can be added, up to two hundred and fifty characters. A finished stop turns gray and locks.

The hard part was underneath. Until now a route was simply "the list, in order, starting at the shop". Now the route has to start wherever the technician actually is: the last stop they finished, or the one they are standing at. Every arrival time after that is worked out again from the moment of the check-off. And when a new job comes in at noon, only the stops that are not done get re-ordered. The finished ones never move.

There is also a manager view. It shows statuses, times and notes, and hides every control that could change anything. The app never asks the phone for its location, and the tests prove that by counting location requests through a whole simulated day. The count is zero.

### Phase four: canvassing

A canvasser walks. So this mode has its own list: where you parked, then doors, grouped by street. You tick the streets you were assigned.

The walking route is asked for twice from a walking router: once told to avoid hills, once told not to care. Then elevation is sampled along both, about every twenty-five metres. Anything that climbs eight percent or more is "steep". If the hill-avoiding route skips a steep stretch that the other one takes, that hill was "avoided", and it is drawn in red with the flatter way dashed. If a steep stretch is still on the route, usually because the doors are on that hill, it is drawn in amber and labelled "only way".

This was tested on real ground: Federal Hill in Bristol. Center Street there really does climb about thirty-five metres, and the app flags it at twenty percent. In one real arrangement, parked on North Main Street, the walk goes around an eighteen percent stretch and comes out at one point nine miles instead of one point six three.

### Phase five: territories

The last story is for a manager. Take all of the day's jobs and split them between the technicians so nobody's day is much longer than anybody else's. A territory is made of whole streets. Each one shows a work time: time on the jobs plus the driving. If one day is more than thirty minutes longer than another, an amber banner warns the manager. Moving a street shows the new balance before you confirm.

This story also wanted streets flagged on trash day. There is no free source for trash schedules, and the project's rule is never to invent real-world data. So the data file ships empty, on purpose. A manager types each schedule in from the town's own website, and has to say where it came from and when it was last checked.

## How well does the design hold up?

Now the critique. This part should be direct.

### The biggest weakness: there is no shared anything

The app saves everything in one browser. So when the story says "a manager can see the technician's notes", what is really true is that the same person can flip a switch in Settings and see a different view of their own data. The manager's phone does not know what the technician's phone did. The "view as manager" control is a demo of what the screen would look like. It is not access control. Anyone can flip it. In a real product this needs accounts, a server, and something that syncs. That is not a small addition. It is most of the product.

The same goes for territories. The manager can split thirty-nine jobs between three technicians, but there is no way to send each technician their share. They would have to be on the same device.

### Things that are faked or simplified

Live traffic is the clearest one. Without a key it is a curve, not data. It knows that eight in the morning is slower than eleven. It does not know there is a crash on Interstate 91 today.

The weather slowdowns are rules of thumb. Thirty percent for snow is a reasonable guess, not a measurement.

The "re-order using live traffic" story is only partly what it sounds like. The order is still solved on clear-road drive times. Those are scaled by a single traffic level for the whole area and by the weather at each stop. With a key, the app then times just two candidate orders in live traffic and keeps the faster. A real system would feed live travel times between every pair of stops into the solver.

The stop-ordering method is a heuristic. It is fast and usually good, but it does not promise the best order, and it knows nothing about appointment windows, lunch breaks, or how long a technician is allowed to work.

Elevation for the walking routes comes in whole metres on a coarse grid. A short, sharp ramp can be missed, and an eight percent reading could really be six or ten.

The check for whether an address was "really found" is a word match. A real address on a street that the map calls by a slightly different name can be flagged by mistake.

### What would break at scale

Everything depends on free public servers that are meant for light use and promise nothing. During testing, three different limits showed up in a single day. The weather service hit its daily cap. The address service dropped about one request in three for a while. And the walking router turned out to accept only ten points per route and a hundred pairs per table, so the app has to ask in pieces. With ten technicians refreshing all day, these services would start refusing.

The solver runs in the browser. Fifteen stops is instant. A few hundred would not be.

The whole app is one file of a few thousand lines. That was a rule of the project, and it keeps things simple to host. It will not stay maintainable for long.

And there is no history. Yesterday's route is gone when today's replaces it.

### What holds up well

Some things do hold up. The app is honest on screen about what it does not know: the estimate banner, the "not checked" label, the empty pickup file. The traffic step is one function, so swapping in a real provider is a contained change. The route model, where the route starts from wherever the technician is, is the right shape for a real product. And every acceptance criterion has automated checks behind it, around three hundred and thirty in all, that can run against the live services or against fixed pretend ones.

## How it compares with real routing tools

A caution first. What follows is drawn from these companies' public pages and review sites as they stood in late 2026. Features and names change, so check before quoting any of it.

**Google Maps** is the one everybody knows. It has what this app can't get for free: real live traffic, everywhere. But it is a navigation tool, not a planning tool. It takes about ten stops, and it keeps them in the order you typed them. If you want the best order, you drag them around yourself. There is no check-off, no notes, no manager. StreetDay does those things and Google does not. Google does the one thing StreetDay can only estimate.

**Circuit**, which was renamed **Spoke** in late 2025, is the closest relative. It started as an app for delivery drivers: put in a pile of stops, get them in a good order, and tick them off. Its team product adds a dispatcher's view, proof of delivery with photos and signatures, and customer notifications. That is the shape StreetDay is reaching for, but Spoke has the part StreetDay lacks: real accounts and a real connection between the dispatcher and the driver.

**Route4Me** is a larger platform aimed at fleets. It lists territory management, inserting a new stop into the best existing route, and route calculation that can use current traffic. Those map directly onto StreetDay's territory story and its mid-day re-order story. The difference is scale and depth: many drivers and many routes at once, with a server doing the planning.

**OptimoRoute** is aimed at field service and delivery scheduling. Its public feature list reads like a more complete version of StreetDay's backlog: balancing workload across technicians by hours or by number of jobs, matching technician skills to jobs, time windows, and live tracking with arrival-time messages to customers. StreetDay's thirty-minute balance rule is a small, hand-built version of the workload balancing. StreetDay has no time windows and no skills at all.

So where does that leave StreetDay? It is not competing with these. What it does show, in one page anyone can open, is the whole chain: checked addresses, an ordered route, honest arrival times, a working day with check-offs, and a balanced split between technicians. Two things set it apart, and neither is depth. One is the terrain-aware walking route for canvassers, which the delivery tools do not focus on. The other is how plainly it tells the user when a number is a guess.

## Questions worth talking through

If the team had one more sprint, what should come first: a server and accounts, so the manager view becomes real, or a paid traffic key, so the arrival times become real?

Is it better to ship a feature that is clearly labelled as an estimate, or to leave it out until it can be done properly?

The trash-day data is empty because nobody would invent it. Who in a real company would own keeping it up to date?

And the fifteen-stop limit: is that a rule about the technician's day, or a limit of the software? The backlog already has a story to raise it to twenty-five.

## Sources for the comparison

- Spoke (formerly Circuit): https://spoke.com/route-planner/product-updates/circuit-is-now-spoke-com and https://spoke.com/route-planner/product-updates
- OptimoRoute: https://www.g2.com/products/optimoroute/features and https://www.capterra.com/p/161579/OptimoRoute/
- Route4Me: https://route4me.com/platform/routing/route-optimization/ and https://support.route4me.com/route4me-route-editor/ and https://blog.route4me.com/route-planning-dynamic-stop-insertion/
- Google Maps multi-stop routes: https://support.route4me.com/faq/can-you-optimize-routes-with-google-maps/ and https://routific.com/blog/google-maps-multiple-stops
- CARTO basemap keys: https://www.carto.com/basemaps/apikey/
