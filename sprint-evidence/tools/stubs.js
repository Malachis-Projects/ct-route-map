// Fixed answers for the outside services, so a test run is repeatable and needs no network (apart from Leaflet and the fonts).
//
//   installStubs(context, world, only)
//     world: what the pretend services should say (see makeWorld below). Tests change it as they go.
//     only:  a Set of service names to stub ('tiles', 'photon', 'osrm', 'valhalla', 'weather', 'elevation', 'tomtom');
//            leave it out to stub them all.
//
// Addresses are real public buildings with the coordinates the live lookup (Photon) gave for them. Customer names are made up.
const zlib = require('zlib');

// ---------- a plain map tile (light gray with a white street grid) ----------
function crc32(buf) {
  let c, crc = ~0;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return ~crc >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function tilePng() {
  const N = 256, raw = Buffer.alloc((N + 1) * N);
  for (let y = 0; y < N; y++) {
    raw[y * (N + 1)] = 0;
    for (let x = 0; x < N; x++) raw[y * (N + 1) + 1 + x] = (x % 64 < 3 || y % 64 < 3) ? 252 : (x % 128 < 64) === (y % 128 < 64) ? 232 : 228;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const TILE = tilePng();

// ---------- addresses the pretend lookup knows ----------
const PLACES = [
  { name: 'Hartford City Hall', num: '550', street: 'Main Street', city: 'Hartford', zip: '06103', lat: 41.76255, lng: -72.67346 },
  { name: 'West Hartford Town Hall', num: '50', street: 'South Main Street', city: 'West Hartford', zip: '06107', lat: 41.75854, lng: -72.74178 },
  { name: 'Wethersfield Town Hall', num: '505', street: 'Silas Deane Highway', city: 'Wethersfield', zip: '06109', lat: 41.71182, lng: -72.66403 },
  { name: 'Rocky Hill Town Hall', num: '761', street: 'Old Main Street', city: 'Rocky Hill', zip: '06067', lat: 41.66673, lng: -72.63851 },
  { name: 'Glastonbury Town Hall', num: '2155', street: 'Main Street', city: 'Glastonbury', zip: '06033', lat: 41.70693, lng: -72.60899 },
  { name: 'East Hartford Town Hall', num: '740', street: 'Main Street', city: 'East Hartford', zip: '06108', lat: 41.76599, lng: -72.64516 },
  { name: 'Windsor Town Hall', num: '275', street: 'Broad Street', city: 'Windsor', zip: '06095', lat: 41.85040, lng: -72.64331 },
  { name: 'Newington Board of Education', num: '200', street: 'Garfield Street', city: 'Newington', zip: '06111', lat: 41.69645, lng: -72.72917 },
  { name: '', num: '800', street: 'Bloomfield Avenue', city: 'Bloomfield', zip: '06002', lat: 41.82994, lng: -72.73674 },
  { name: 'South Windsor Town Hall', num: '1540', street: 'Sullivan Avenue', city: 'South Windsor', zip: '06074', lat: 41.82934, lng: -72.55288 },
  { name: 'Manchester Town Hall', num: '41', street: 'Center Street', city: 'Manchester', zip: '06040', lat: 41.77579, lng: -72.52277 },
  { name: 'Berlin Town Hall', num: '240', street: 'Kensington Road', city: 'Berlin', zip: '06037', lat: 41.62644, lng: -72.77499 },
  { name: 'Farmington Town Hall', num: '1', street: 'Monteith Drive', city: 'Farmington', zip: '06032', lat: 41.74837, lng: -72.86707 },
  { name: 'New Britain City Hall', num: '27', street: 'West Main Street', city: 'New Britain', zip: '06051', lat: 41.66806, lng: -72.78265 },
  { name: 'Avon Town Hall', num: '60', street: 'West Main Street', city: 'Avon', zip: '06001', lat: 41.81128, lng: -72.83534 },
  { name: 'Simsbury Police', num: '933', street: 'Hopmeadow Street', city: 'Simsbury', zip: '06070', lat: 41.88006, lng: -72.80095 },
  { name: 'Hartford Public Library', num: '500', street: 'Main Street', city: 'Hartford', zip: '06103', lat: 41.76198, lng: -72.67400 },
  { name: '', num: '20', street: 'South Main Street', city: 'West Hartford', zip: '06107', lat: 41.75997, lng: -72.74119 },
  { name: 'Plainville Town Hall', num: '1', street: 'Central Square', city: 'Plainville', zip: '06062', lat: 41.67170, lng: -72.86697 },
  { name: 'Southington Town Hall', num: '75', street: 'Main Street', city: 'Southington', zip: '06489', lat: 41.60087, lng: -72.87774 },
  { name: 'Bristol City Hall', num: '111', street: 'North Main Street', city: 'Bristol', zip: '06010', lat: 41.67357, lng: -72.94653 },
  { name: 'Middletown City Hall', num: '245', street: 'Dekoven Drive', city: 'Middletown', zip: '06457', lat: 41.56170, lng: -72.64809 },
  // What the live lookup offers for a misspelled address: a near miss on another street. The app must not accept it.
  { name: '', num: '7', street: 'Seventh Street', city: 'Newington', zip: '06111', lat: 41.67655, lng: -72.75215, nearMiss: true },
];
const ABBR = { st: 'street', ave: 'avenue', rd: 'road', dr: 'drive', hwy: 'highway', sq: 'square', n: 'north', s: 'south', e: 'east', w: 'west' };
const words = s => String(s || '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean).map(w => ABBR[w] || w);
function photon(q, limit, world) {
  const qs = words(q).filter(w => !['ct', 'connecticut'].includes(w) && !/^\d{5}$/.test(w));
  const pool = PLACES.concat(world.places || []);
  const scored = pool.map(p => {
    const have = words([p.num, p.street, p.city, p.name].join(' '));
    const hits = qs.filter(w => have.some(h => (/^\d/.test(w) ? h === w || (p.num.startsWith(w) && w === qs[0]) : h.startsWith(w)))).length;
    return { p, hits, all: hits === qs.length };
  });
  let out = scored.filter(s => s.all && !s.p.nearMiss).sort((a, b) => (a.p.num + a.p.street).length - (b.p.num + b.p.street).length);
  if (!out.length && qs.length > 1) out = scored.filter(s => s.hits > 0).sort((a, b) => b.hits - a.hits || (b.p.nearMiss ? 1 : 0) - (a.p.nearMiss ? 1 : 0)).slice(0, 1);   // a forgiving lookup offers a near miss
  return { type: 'FeatureCollection', features: out.slice(0, limit).map(({ p }) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: { name: p.name || undefined, housenumber: p.num || undefined, street: p.street, city: p.city, postcode: p.zip, state: 'Connecticut', country: 'United States', osm_key: p.key || (p.name ? 'amenity' : 'building'), osm_value: p.name ? 'townhall' : 'house', type: p.type || 'house' } })) };
}
function reverse(lat, lng, world) {
  const pool = (world.streets || []);
  let best = null, bd = 1e9;
  for (const s of pool) for (const pt of s.line) { const d = hav([lat, lng], pt); if (d < bd) { bd = d; best = s; } }
  if (!best || bd > 400) return { type: 'FeatureCollection', features: [] };
  return { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { name: best.name, street: best.name, city: best.city, state: 'Connecticut', osm_key: 'highway', type: 'street' } }] };
}

// ---------- roads: straight-line distance scaled up, at a steady town speed ----------
const hav = (a, b) => {
  const R = 6371000, r = x => x * Math.PI / 180, dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const roadDist = (a, b) => hav(a, b) * 1.32;
const driveSec = (a, b) => roadDist(a, b) / 12.2 + 45;            // about 27 mph, plus getting in and out
const ROADS = ['I 91', 'CT 15', 'Main Street', 'Silas Deane Highway', 'I 84', 'Farmington Avenue', 'Berlin Turnpike', 'CT 2'];
const roadFor = (a, b) => ROADS[Math.abs(Math.round((a[0] + b[1]) * 997)) % ROADS.length];
// A path that looks like streets: out along one street, then along the cross street.
const elbow = (a, b) => [a, [a[0], a[1] + (b[1] - a[1]) * 0.5], [b[0], a[1] + (b[1] - a[1]) * 0.5], b];
const parseCoords = s => s.split(';').map(c => c.split(',').map(Number)).map(([x, y]) => [y, x]);
function osrm(url) {
  const m = url.pathname.match(/\/(table|route)\/v1\/driving\/([^/?]+)/);
  if (!m) return { code: 'InvalidUrl' };
  const pts = parseCoords(decodeURIComponent(m[2]));
  if (m[1] === 'table') return { code: 'Ok', durations: pts.map(a => pts.map(b => (a === b ? 0 : driveSec(a, b)))), distances: pts.map(a => pts.map(b => (a === b ? 0 : roadDist(a, b)))) };
  const legs = pts.slice(1).map((b, i) => ({ duration: driveSec(pts[i], b), distance: roadDist(pts[i], b), summary: roadFor(pts[i], b) + ', Main Street', steps: [] }));
  const line = pts.slice(1).flatMap((b, i) => elbow(pts[i], b).slice(i ? 1 : 0));
  return { code: 'Ok', routes: [{ geometry: { type: 'LineString', coordinates: line.map(([la, ln]) => [ln, la]) }, legs,
    duration: legs.reduce((a, l) => a + l.duration, 0), distance: legs.reduce((a, l) => a + l.distance, 0) }] };
}
// TomTom: the same clear-road times, each leg slowed by a traffic factor the test chooses.
function tomtom(url, world) {
  const m = url.pathname.match(/calculateRoute\/([^/]+)\/json/);
  const pts = decodeURIComponent(m[1]).split(':').map(c => c.split(',').map(Number));
  const f = world.trafficFactors || [1.04, 1.03, 1.42, 1.19, 1.02, 1.06, 1.12, 1.03];
  const legs = pts.slice(1).map((b, i) => {
    const free = Math.round(driveSec(pts[i], b)), time = Math.round(free * (world.trafficFor ? world.trafficFor(pts[i], b) : f[i % f.length]));
    return { summary: { lengthInMeters: Math.round(roadDist(pts[i], b)), travelTimeInSeconds: time, trafficDelayInSeconds: time - free, noTrafficTravelTimeInSeconds: free } };
  });
  return { formatVersion: '0.0.12', routes: [{ summary: { travelTimeInSeconds: legs.reduce((a, l) => a + l.summary.travelTimeInSeconds, 0) }, legs }] };
}

// ---------- weather: one hourly forecast per stop, from a rule the test sets ----------
// world.weather(stopIndex, hourOfDay, dayIndex, lat, lng) returns { temp, rain, snow, code, gust, pp } (any missing value is calm, 40°F).
function forecast(url, world) {
  const lats = url.searchParams.get('latitude').split(','), lngs = url.searchParams.get('longitude').split(',');
  // Hour 0 is midnight in Connecticut, whatever time zone this script runs in.
  const now = world.now(), wall = new Date(new Date(now).toLocaleString('en-US', { timeZone: 'America/New_York' })), off = Math.round((wall.getTime() - now) / 3600000) * 3600000;
  const t0 = (Math.floor((now + off) / 86400000) * 86400000 - off) / 1000, H = 240;
  const one = i => {
    const h = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], snowfall: [], weather_code: [], wind_gusts_10m: [] };
    for (let k = 0; k < H; k++) {
      const w = (world.weather && world.weather(i, k % 24, Math.floor(k / 24), +lats[i], +lngs[i])) || {};
      h.time.push(t0 + k * 3600); h.temperature_2m.push(w.temp ?? 40); h.precipitation_probability.push(w.pp ?? (w.rain || w.snow ? 80 : 5));
      h.precipitation.push(w.rain ?? 0); h.snowfall.push(w.snow ?? 0); h.weather_code.push(w.code ?? (w.snow ? 73 : w.rain ? 61 : 2)); h.wind_gusts_10m.push(w.gust ?? 9);
    }
    return { hourly: h };
  };
  const all = lats.map((_, i) => one(i));
  return all.length === 1 ? all[0] : all;
}
function elevation(url, world) {
  const lats = url.searchParams.get('latitude').split(',').map(Number), lngs = url.searchParams.get('longitude').split(',').map(Number);
  return { elevation: lats.map((la, i) => +(world.elevation ? world.elevation(la, lngs[i]) : 20 + 8 * Math.sin(la * 400) + 6 * Math.cos(lngs[i] * 300)).toFixed(1)) };
}

// ---------- Valhalla: walking and main-road routes, the visiting order, and a time matrix ----------
function encode6(pts) {
  let out = '', pla = 0, pln = 0;
  const enc = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [la, ln] of pts) { const a = Math.round(la * 1e6), b = Math.round(ln * 1e6); out += enc(a - pla) + enc(b - pln); pla = a; pln = b; }
  return out;
}
function valhalla(path, body, world) {
  const walk = body.costing === 'pedestrian', speed = walk ? 1.35 : 12.2;                 // metres a second
  const hills = walk ? (body.costing_options?.pedestrian?.use_hills ?? 0.5) : 1;
  const pt = l => [l.lat, l.lon];
  if (path.includes('sources_to_targets')) {
    const S = body.sources.map(pt), T = body.targets.map(pt);
    return { sources_to_targets: S.map((a, i) => T.map((b, j) => ({ from_index: i, to_index: j, time: Math.round(hav(a, b) * 1.25 / speed), distance: +(hav(a, b) * 1.25 / 1609.344).toFixed(3) }))) };
  }
  const locs = body.locations.map(pt);
  const legs = locs.slice(1).map((b, i) => {
    const a = locs[i];
    const line = world.walkPath ? world.walkPath(a, b, hills, walk) : elbow(a, b);
    let dist = 0; for (let k = 1; k < line.length; k++) dist += hav(line[k - 1], line[k]);
    const maneuvers = body.directions_type === 'maneuvers' ? line.slice(1).map((q, k) => ({ street_names: world.streetName && world.streetName(line[k], q) ? [world.streetName(line[k], q)] : undefined, begin_shape_index: k, end_shape_index: k + 1 })) : undefined;
    return { shape: encode6(line), maneuvers, summary: { time: Math.round(dist / speed), length: +(dist / 1609.344).toFixed(3) } };
  });
  return { trip: { legs, summary: { time: legs.reduce((a, l) => a + l.summary.time, 0), length: +legs.reduce((a, l) => a + l.summary.length, 0).toFixed(3) }, units: 'miles', status: 0 } };
}

function makeWorld(extra = {}) {
  return { now: () => Date.now(), tomtom: 'ok', weather: null, elevation: null, places: [], streets: [], seen: {}, urls: { tomtom: [], valhalla: [] }, calls: { tomtom: 0, photon: 0, osrm: 0, weather: 0, elevation: 0, valhalla: 0, tiles: 0 }, ...extra };
}
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
async function installStubs(context, world, only) {
  const on = name => !only || only.has(name);
  if (on('tiles')) await context.route(/tile\.openstreetmap\.org|tile\.opentopomap\.org|arcgisonline\.com/, r => { world.calls.tiles++; r.fulfill({ status: 200, contentType: 'image/png', body: TILE }); });
  if (on('photon')) await context.route('https://photon.komoot.io/**', r => {
    world.calls.photon++;
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/reverse')) return json(r, reverse(+u.searchParams.get('lat'), +u.searchParams.get('lon'), world));
    json(r, photon(u.searchParams.get('q') || '', +(u.searchParams.get('limit') || 5), world));
  });
  if (on('osrm')) await context.route('https://router.project-osrm.org/**', r => { world.calls.osrm++; if (world.osrm === 'down') return r.abort(); json(r, osrm(new URL(r.request().url()))); });
  if (on('weather') || on('elevation')) await context.route('https://api.open-meteo.com/**', r => {
    const u = new URL(r.request().url()), elev = u.pathname.includes('elevation');
    if (!on(elev ? 'elevation' : 'weather')) return r.fallback();
    world.calls[elev ? 'elevation' : 'weather']++; world.seen[elev ? 'elevation' : 'weather'] = u.href;
    if (!elev && world.weather === 'down') return json(r, { error: true, reason: 'stubbed outage' }, 503);
    json(r, elev ? elevation(u, world) : forecast(u, world));
  });
  if (on('tomtom')) await context.route('https://api.tomtom.com/**', r => {
    world.calls.tomtom++; world.seen.tomtom = r.request().url(); world.urls.tomtom.push(r.request().url());
    if (world.tomtom !== 'ok') return json(r, { detailedError: { code: 'SERVICE_UNAVAILABLE', message: 'stubbed outage' } }, 503);
    json(r, tomtom(new URL(r.request().url()), world));
  });
  if (on('valhalla')) await context.route('https://valhalla1.openstreetmap.de/**', r => {
    world.calls.valhalla++;
    const u = new URL(r.request().url()), body = JSON.parse(r.request().postData() || u.searchParams.get('json') || '{}');
    world.urls.valhalla.push({ path: u.pathname, body });
    if (world.valhalla === 'down') return r.abort();
    if (u.pathname.includes('height')) return json(r, { height: body.shape.map(q => Math.round(world.elevation ? world.elevation(q.lat, q.lon) : 20)) });
    json(r, valhalla(u.pathname, body, world));
  });
}
module.exports = { installStubs, makeWorld, PLACES, hav, ALL: ['tiles', 'photon', 'osrm', 'valhalla', 'weather', 'elevation', 'tomtom'] };
