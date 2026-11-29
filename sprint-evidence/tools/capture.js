// Sprint evidence: drives the real page in headless Chromium, checks every acceptance criterion of every story,
// and saves screenshots plus the results files.
//
//   python3 -m http.server 8765 --bind 127.0.0.1      (from the repo root, in another terminal)
//   node sprint-evidence/tools/capture.js              (needs Playwright; HTTPS_PROXY is used if set)
//   python3 sprint-evidence/tools/make_evidence.py     (builds the composite PNGs and one PDF per story)
//
// By default the map tiles, OSRM routing, Photon lookup and the weather are the live services. Options:
//   --stub              stub every outside service with fixed answers (repeatable; see stubs.js)
//   --stub=osrm,photon  stub only the services named (tiles, photon, osrm, valhalla, weather, elevation, tomtom)
//   --only=SCRUM-53     run only the stories named
//
// This file holds the SCRUM-53 group (pins on a map). The other stories' groups are in stories.js and run after it.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const { STUB, ONLY } = require('./lib');
const { installStubs, makeWorld } = require('./stubs');
const { groups } = require('./stories');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765/index.html';
const WORK = path.join(__dirname, 'raw');          // single panels used to build the composites (not committed)
// The SCRUM-53 evidence that is kept comes from a live run. A stubbed run writes to the scratch folder instead.
const OUT = STUB.size ? path.join(WORK, 'stub-53') : path.resolve(__dirname, '..');
fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const world = makeWorld();
const stubs = async ctx => { if (STUB.size) await installStubs(ctx, world, STUB); };
const fast = async page => { if (STUB.has('photon')) await page.evaluate(() => { lookupGap = 0; }); };

const DEMO = [
  'Maria Alvarez | 550 Main St, Hartford',
  "Kevin O'Brien | 50 South Main St, West Hartford",
  'Priya Natarajan | 505 Silas Deane Hwy, Wethersfield',
  'Thomas Whitfield | 761 Old Main St, Rocky Hill',
  'Grace Nguyen | 2155 Main St, Glastonbury',
  'Daniel Kowalski | 740 Main St, East Hartford',
];
const ADD = { name: 'Luis Ortega', addr: '275 Broad St, Windsor' };

const results = { runAt: new Date().toISOString(), baseUrl: BASE, criteria: {}, regressions: { checks: [] }, network: [], notes: [], shotState: {} };
const ac = id => (results.criteria[id] ||= { checks: [], shots: [] });
function check(group, name, pass, detail) {
  const list = group === 'REG' ? results.regressions.checks : ac(group).checks;
  list.push({ name, pass: !!pass, detail: detail === undefined ? '' : String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail !== undefined ? '  — ' + detail : ''}`);
}

const launchOpts = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {};

const served = { tiles: 0, osrm: 0, photon: 0, openMeteo: 0 };
function watch(page, tag) {
  page.on('requestfinished', async r => {
    const u = r.url(), ok = (await r.response())?.ok();
    if (!ok) return;
    if (/tile\.openstreetmap\.org/.test(u)) served.tiles++;
    else if (u.startsWith('https://router.project-osrm.org')) served.osrm++;
    else if (u.startsWith('https://photon.komoot.io')) served.photon++;
    else if (u.startsWith('https://api.open-meteo.com')) served.openMeteo++;
  });
  page.on('pageerror', e => results.network.push({ tag, kind: 'script error', detail: e.message }));
  page.on('response', r => {
    if (r.status() >= 400) results.network.push({ tag, kind: 'http ' + r.status(), detail: r.url().split('?')[0] });
  });
  page.on('requestfailed', r => results.network.push({ tag, kind: 'failed', detail: r.url().split('?')[0] + ' ' + r.failure().errorText }));
}

// Page-side helpers (run inside the app).
const S = {
  // pin and row hold the number shown: '' for the start (a house) and for a canceled stop (gray, no number)
  pins: () => points.map(p => ({ name: p.name, on: p.on, pin: markers.get(p)?.getElement()?.querySelector('.pin').textContent ?? null,
    row: rows.get(p)?.querySelector('b').textContent, eta: rows.get(p)?.querySelector('.eta').textContent, tags: rows.get(p)?.querySelector('.tags').textContent,
    sel: !!markers.get(p)?.getElement()?.querySelector('.pin.sel'),
    at: markers.get(p) && [markers.get(p).getLatLng().lat, markers.get(p).getLatLng().lng], ll: [p.lat, p.lng] })),
  routeReady: () => !!plan && building === 0 && redrawTimer === null,
  extrasSettled: () => !!plan && (plan.wxFailed || !!weather) && (plan.climbFailed || !!plan.climb),
  mapFill: () => {
    const el = document.getElementById('map'), r = el.getBoundingClientRect(), s = map.getSize();
    const tiles = [...document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile-loaded')].map(t => t.getBoundingClientRect());
    let miss = 0, n = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = r.left + 3 + (r.width - 6) * i / 4, y = r.top + 3 + (r.height - 6) * j / 4; n++;
      if (!tiles.some(t => x >= t.left && x <= t.right && y >= t.top && y <= t.bottom)) miss++;
    }
    return { w: Math.round(r.width), h: Math.round(r.height), sw: s.x, sh: s.y, miss, n };
  },
};
// Frame every stop and the route line (camera only; used before screenshots).
const fitRoute = () => {
  const b = L.latLngBounds(points.map(p => [p.lat, p.lng]));
  if (plan) b.extend(L.latLngBounds(plan.latlngs));
  fitMap(b, { padding: [50, 50], animate: false });      // the app's own fit (keeps clear of the Map / List switch)
};

async function waitRoute(page, ms = 60000) { await page.waitForFunction(S.routeReady, null, { timeout: ms }); }
async function tilesFill(page, ms = 30000) {
  return page.waitForFunction(fn => { const f = eval('(' + fn + ')')(); return f.miss === 0 && f.w > 0 ? f : false; }, S.mapFill.toString(), { timeout: ms, polling: 250 })
    .then(h => h.jsonValue()).catch(async () => page.evaluate(S.mapFill));
}
// Before a screenshot: pointer off the map (no hover label), no zoom/pan/fade in progress, tiles done loading.
async function ready(page, { mouse = true } = {}) {
  if (mouse) {      // rest the pointer on the scale bar (or the list), never on a town outline
    const sc = page.locator('.leaflet-control-scale');
    const b = await sc.isVisible() ? await sc.boundingBox() : null;
    await page.mouse.move(b ? b.x + b.width / 2 : 4, b ? b.y + b.height / 2 : 4);
  }
  await page.waitForFunction(() => !map._animatingZoom && !(map._panAnim && map._panAnim._inProgress) && !Object.values(base).some(l => map.hasLayer(l) && l.isLoading()), null, { timeout: 30000, polling: 100 }).catch(() => {});
  await tilesFill(page);
  await page.waitForTimeout(450);
}
async function shot(page, file, opts) {
  await ready(page, opts);
  await page.screenshot({ path: file });
  results.shotState[path.basename(file)] = await page.evaluate(() => ({
    route: !!plan, weather: weather ? 'forecast shown' : plan && plan.wxFailed ? 'refused by Open-Meteo (HTTP 429)' : 'not loaded',
    terrain: plan && plan.climb ? 'loaded' : plan && plan.climbFailed ? 'refused by Open-Meteo (HTTP 429)' : 'not loaded' }));
}
const pinLoc = (page, n) => page.locator('.leaflet-marker-icon').filter({ has: page.locator('.pin', { hasText: new RegExp(`^${n}$`) }) });
const startPin = page => page.locator('.leaflet-marker-icon').filter({ has: page.locator('.pin.start') });
const offPin = page => page.locator('.leaflet-marker-icon').filter({ has: page.locator('.pin.off') });
// The move / skip / remove controls on each card show while the list's Edit switch is on.
async function edit(page, on) { if (await page.evaluate(() => editing) !== on) await page.click('#editBtn'); }
const numbered = list => list.filter(s => s.on).every((s, i) => s.pin === (i ? String(i) : '') && s.row === s.pin);   // start, then 1..n
const popupText = page => page.locator('.stop-pop .leaflet-popup-content').innerText();
const popupOpen = page => page.evaluate(() => map.hasLayer(pinPopup));
const tomorrow8 = () => { const d = new Date(Date.now() + 864e5); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T08:00`; };

async function scrum53(browser) {
  // ================= Desktop =================
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, timezoneId: 'America/New_York', locale: 'en-US' });
  await stubs(ctx);
  const page = await ctx.newPage(); watch(page, 'desktop');
  await page.goto(BASE); await fast(page);
  const first = await tilesFill(page);
  check('REG', 'Live OpenStreetMap tiles load and fill the map', first.miss === 0, `${first.n - first.miss}/${first.n} sample points covered`);

  // AC5 defaults on desktop
  check('AC5', 'Desktop starts in "Both" view', await page.evaluate(() => view === 'both' && document.body.classList.contains('view-both')));
  const btns = await page.locator('#viewBar button:visible').allInnerTexts();
  check('AC5', 'Desktop switch offers Both / Map / List', btns.join('/') === 'Both/Map/List', btns.join(' / '));
  const bar = await page.evaluate(() => { const r = $('viewBar').getBoundingClientRect(); return { cx: r.left + r.width / 2, gap: innerHeight - r.bottom, pos: getComputedStyle($('viewBar')).position, w: innerWidth }; });
  check('AC5', 'Switch floats at the bottom centre of the screen', bar.pos === 'fixed' && Math.abs(bar.cx - bar.w / 2) < 2 && bar.gap > 10 && bar.gap < 60, `centre ${bar.cx.toFixed(0)} of ${bar.w}, ${bar.gap.toFixed(0)}px from bottom`);

  // Regression: clicking a town still selects it
  await page.mouse.click(900, 450);
  const townSel = await page.evaluate(() => [...selected]);
  await page.mouse.click(900, 450);
  check('REG', 'Clicking a town still selects it (and clicking again clears it)', townSel.length === 1 && await page.evaluate(() => selected.size === 0), townSel[0]);

  // (1) Customer name attaches to a stop dropped on the map
  await page.click('#modePoint');
  await page.fill('#custName', 'Drop Test Customer');
  await page.mouse.click(900, 450);
  const dropped = await page.evaluate(() => points.map(p => p.name));
  check('REG', 'Customer name box attaches to a stop dropped on the map, then clears', dropped.length === 1 && dropped[0] === 'Drop Test Customer' && await page.inputValue('#custName') === '', dropped[0]);
  await edit(page, true);
  await page.locator('#pts .pt .rm').first().click();
  await edit(page, false);
  await page.click('#modeTown');

  // (1) Paste a list with "Customer name | address" lines (real Photon lookups)
  await page.click('#bulkToggle');
  await page.fill('#bulkText', DEMO.join('\n'));
  await page.click('#bulkGo');
  await page.waitForFunction(() => /^Added/.test($('bulkMsg').textContent), null, { timeout: 90000 });
  const bulkMsg = await page.textContent('#bulkMsg');
  const names = await page.evaluate(() => points.map(p => p.name));
  check('REG', 'Paste a list accepts "Customer name | address" lines', bulkMsg === `Added ${DEMO.length}.` && names.join('|') === DEMO.map(l => l.split('|')[0].trim()).join('|'), bulkMsg);
  await page.click('#bulkToggle');

  // AC2 before any route: popup asks to optimize
  await pinLoc(page, 3).click();
  const preTxt = await popupText(page);
  check('AC2', 'Before a route exists, the popup says "Build the route to see the arrival time"', preTxt.includes('Build the route to see the arrival time'), preTxt.replace(/\s+/g, ' '));

  // Plan the trip: leave tomorrow 8:00 AM, optimize (real OSRM table + route)
  await page.fill('#depart', tomorrow8());
  await page.click('#optBtn');
  await waitRoute(page);
  await page.waitForFunction(S.extrasSettled, null, { timeout: 30000 }).catch(() => {});
  const wx = await page.evaluate(() => ({ wxFailed: !!plan.wxFailed, weather: !!weather, climb: !!plan.climb, climbFailed: !!plan.climbFailed, legs: plan.legs.length, miles: plan.dist / 1609.344 }));
  results.notes.push(`Route from the live OSRM server: ${wx.legs} legs, ${wx.miles.toFixed(1)} mi round trip.`);
  check('REG', 'Optimize route builds a real route', wx.legs === DEMO.length, `${wx.legs} legs, ${wx.miles.toFixed(1)} mi`);

  // ---------- AC1 ----------
  await page.evaluate(() => { sel = null; map.closePopup(); renderPoints(); });
  await page.evaluate(fitRoute);
  await tilesFill(page);
  const a1 = await page.evaluate(S.pins);
  const pinCount = await page.locator('.leaflet-marker-icon .pin').count();
  check('AC1', 'Every stop has a pin on the map', pinCount === a1.length && a1.every(s => s.pin !== null), `${pinCount} pins for ${a1.length} stops`);
  check('AC1', 'The start is a house pin; the stops after it are numbered 1..n in list order and match the list numbers', numbered(a1) && await startPin(page).count() === 1, a1.map(s => `${s.pin || 'start'}:${s.name}`).join(', '));
  check('AC1', 'Each pin sits at its stop\'s address', a1.every(s => Math.abs(s.at[0] - s.ll[0]) < 1e-9 && Math.abs(s.at[1] - s.ll[1]) < 1e-9));
  check('AC1', 'All pins are inside the visible map', await page.evaluate(() => points.every(p => map.getBounds().contains([p.lat, p.lng]))));
  const covered = await page.evaluate(() => points.filter(p => { const r = markers.get(p).getElement().getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !markers.get(p).getElement().contains(t); }).map(p => p.name));
  check('AC1', 'No pin is covered by a town name or anything else', covered.length === 0, covered.length ? covered.join(', ') : 'all pins on top');
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 0; $('pts').scrollIntoView({ block: 'start' }); });
  await shot(page, path.join(OUT, 'AC1-numbered-pins.png'));
  ac('AC1').shots.push('AC1-numbered-pins.png');

  // ---------- AC2 ----------
  const k2 = 3;
  await pinLoc(page, k2).click();
  await page.waitForTimeout(400);
  const s2 = (await page.evaluate(S.pins))[k2];        // pin 3 is the fourth row: the start comes first
  const t2 = await popupText(page);
  const rowTime = s2.eta.match(/\d{1,2}:\d\d [AP]M/)[0];
  check('AC2', 'Tapping a pin opens its popup', await popupOpen(page));
  check('AC2', 'Popup shows the stop number', t2.includes(`STOP ${k2}`));
  check('AC2', 'Popup shows the customer name', t2.includes(s2.name), s2.name);
  const addr = await page.evaluate(k => active()[k].label, k2);
  check('AC2', 'Popup shows the address', t2.includes(addr), addr);
  check('AC2', 'Popup shows the arrival time from the trip plan (same as the list)', t2.includes('Arrive') && t2.includes(rowTime), rowTime);
  await shot(page, path.join(OUT, 'AC2-pin-popup.png'));
  ac('AC2').shots.push('AC2-pin-popup.png');

  // popup stays open and refreshes when settings change
  await page.fill('#dwell', '60');
  await page.waitForTimeout(200);
  const t2b = await popupText(page);
  const later = t2b.match(/\d{1,2}:\d\d [AP]M/)[0];
  check('AC2', 'Popup stays open and updates when a setting changes (45 → 60 min on site)', await popupOpen(page) && later !== rowTime, `${rowTime} → ${later}`);
  await page.fill('#dwell', '45');
  await page.waitForTimeout(200);
  check('AC2', 'Popup returns to the original time when the setting is put back', (await popupText(page)).includes(rowTime));
  await page.evaluate(() => renderPoints());   // the same re-render the weather and plan loaders call
  check('AC2', 'Popup stays open through a full re-render (the call used when plan or weather arrive)', await popupOpen(page));

  // the start says "Leave"
  await startPin(page).click();
  await page.waitForTimeout(300);
  const t1 = await popupText(page);
  check('AC2', 'The start popup says "Leave" (and when you are back)', /START/.test(t1) && /Leave\s+8:00 AM/.test(t1) && /back by/.test(t1), t1.split('\n').slice(-1)[0]);

  // edit a customer name in the row: popup updates live, focus stays in the box
  await pinLoc(page, 2).click();
  const row2 = page.locator('#pts .pt').nth(2).locator('.cust');
  const old2 = await row2.inputValue();
  await row2.fill(old2 + ' Jr.');
  check('REG', 'Each stop row has an editable customer name; the open popup updates as you type', (await popupText(page)).includes(old2 + ' Jr.') && await row2.evaluate(e => e === document.activeElement));
  await row2.fill(old2); await row2.press('Enter');

  // ---------- AC3 ----------
  await page.evaluate(() => { map.closePopup(); });
  const k3 = 5;
  const zBefore = await page.evaluate(() => map.getZoom());
  await page.locator('#pts .pt').nth(k3 - 1).locator('.addr').click();
  await page.waitForTimeout(900);
  const a3 = await page.evaluate(k => {
    const p = points[k - 1], el = markers.get(p).getElement(), others = points.filter(q => q !== p).map(q => +markers.get(q).getElement().style.zIndex);
    const c = map.latLngToContainerPoint([p.lat, p.lng]), s = map.getSize();
    return { name: p.name, rowSel: rows.get(p).classList.contains('sel'), aria: rows.get(p).getAttribute('aria-current'), pinSel: !!el.querySelector('.pin.sel'),
      size: el.querySelector('.pin').offsetWidth, normal: markers.get(points[0]).getElement().querySelector('.pin').offsetWidth,
      ring: getComputedStyle(el.querySelector('.pin')).boxShadow, z: +el.style.zIndex, zMax: Math.max(...others),
      off: Math.hypot(c.x - s.x / 2, c.y - s.y / 2), popup: map.hasLayer(pinPopup) && popupStop === p, otherSel: document.querySelectorAll('.pt.sel').length };
  }, k3);
  check('AC3', 'Selecting a row marks that row (and only that row)', a3.rowSel && a3.aria === 'true' && a3.otherSel === 1, a3.name);
  check('AC3', 'Its pin gets bigger', a3.pinSel && a3.size > a3.normal, `${a3.size}px vs ${a3.normal}px`);
  check('AC3', 'Its pin gets a ring around it', /rgb\(17, 17, 17\) 0px 0px 0px 2/.test(a3.ring), 'black ring');
  check('AC3', 'Its pin is raised above the other pins', a3.z > a3.zMax, `z-index ${a3.z} vs ${a3.zMax}`);
  check('AC3', 'The map centres on the stop', a3.off < 8, `${a3.off.toFixed(1)}px from centre`);
  check('AC3', 'The stop popup opens', a3.popup);
  await tilesFill(page);
  await shot(page, path.join(OUT, 'AC3-list-selects-pin.png'));
  ac('AC3').shots.push('AC3-list-selects-pin.png');

  // two-way: tapping a pin selects its row and scrolls it into view
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 99999; });
  await page.evaluate(fitRoute);
  await page.waitForTimeout(300);
  await pinLoc(page, 2).click();
  await page.waitForTimeout(900);
  const tw = await page.evaluate(() => {
    const p = points[2], r = rows.get(p).getBoundingClientRect(), a = document.querySelector('aside').getBoundingClientRect();
    return { sel: rows.get(p).classList.contains('sel'), pin: !!markers.get(p).getElement().querySelector('.pin.sel'), inView: r.top >= a.top - 1 && r.bottom <= a.bottom + 1 };
  });
  check('AC3', 'Tapping a pin selects its row and scrolls the row into view (two-way)', tw.sel && tw.pin && tw.inView);

  // ---------- AC4 ----------
  await page.evaluate(() => { sel = null; map.closePopup(); renderPoints(); });
  await page.evaluate(fitRoute);
  await tilesFill(page);
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 0; $('pts').scrollIntoView({ block: 'start' }); });
  await shot(page, path.join(WORK, 'AC4-before.png'));
  const before = await page.evaluate(S.pins);

  // reorder: move stop 3 up, with stop 3's popup open
  await edit(page, true);
  const moved = before[3].name, displaced = before[2].name;
  await pinLoc(page, 3).click();
  await page.waitForTimeout(500);                 // let the popup's own auto-pan finish
  const view0 = await page.evaluate(() => ({ z: map.getZoom(), c: map.getCenter() }));
  await page.locator('#pts .pt').nth(3).locator('.up').click();
  const now = await page.evaluate(S.pins);
  const pending = await page.evaluate(() => ({ plan: plan === null, timer: redrawTimer !== null, building }));
  const popupDuring = await popupText(page);
  check('AC4', 'Up/down buttons reorder by hand; pins renumber right away (before the route comes back)',
    now[2].name === moved && now[2].pin === '2' && now[3].name === displaced && now[3].pin === '3' && pending.plan && pending.timer, `${moved} is now 2, ${displaced} is now 3`);
  check('AC4', 'Open popup stays open and says it is updating', await popupOpen(page) && popupDuring.includes('Updating'), popupDuring.split('\n').slice(-1)[0]);
  await page.waitForTimeout(300);
  check('AC4', 'Redraw waits ~600 ms after the last change (debounce)', await page.evaluate(() => building === 0 && redrawTimer !== null));
  await waitRoute(page);
  const afterMove = await page.evaluate(() => ({ z: map.getZoom(), c: map.getCenter(), optimized: plan.optimized, legs: plan.legs.length }));
  const etas = await page.evaluate(S.pins);
  check('AC4', 'Route is redrawn automatically in list order', !afterMove.optimized && afterMove.legs === DEMO.length);
  check('AC4', 'The automatic redraw does not re-zoom or move the map', afterMove.z === view0.z && Math.abs(afterMove.c.lat - view0.c.lat) < 1e-9 && Math.abs(afterMove.c.lng - view0.c.lng) < 1e-9);
  check('AC4', 'Arrival times are current for the new order', etas.filter(s => s.on).every((s, i) => i === 0 ? /^LEAVE\d/.test(s.eta) : /^(ARRIVE|ESTIMATE)~?\d/.test(s.eta)) && (await popupText(page)).includes('Arrive'), etas.map(s => `${s.pin} ${s.eta}`).join('; '));

  // cancel: untick the last stop
  const lastName = etas[5].name;
  await page.locator('#pts .pt').nth(5).locator('.keep').uncheck();
  const c1 = await page.evaluate(S.pins);
  check('AC4', 'Unticking cancels a stop: its pin turns grey with no number, the row reads "Canceled · skipped"',
    c1[5].pin === '' && c1[5].tags.includes('Canceled · skipped') && await page.locator('#pts .pt').nth(5).evaluate(e => e.classList.contains('off')), lastName);
  await waitRoute(page);
  check('AC4', 'Route is redrawn without the canceled stop', await page.evaluate(() => plan.legs.length === active().length && active().length === 5));
  await page.evaluate(() => map.closePopup());
  await offPin(page).click();
  const tc = await popupText(page);
  check('AC2', 'A canceled stop\'s popup says "Canceled / not in route"', tc.includes('Canceled / not in route'), lastName);
  await page.evaluate(() => { sel = null; map.closePopup(); renderPoints(); });

  // add: customer name + typed address, picked from the type-ahead (real Photon)
  await page.fill('#custName', ADD.name);
  await page.locator('#addr').pressSequentially(ADD.addr, { delay: 25 });
  await page.waitForSelector('#addrResults li:not(.empty)', { timeout: 30000 });
  await page.locator('#addr').press('Enter');
  const c2 = await page.evaluate(S.pins);
  const added = c2[c2.length - 1];
  check('REG', 'Customer name box attaches to the next typed/picked stop, then clears', added.name === ADD.name && await page.inputValue('#custName') === '', added.name);
  check('AC4', 'Adding a job adds a numbered pin right away', added.pin === '5' && numbered(c2), `${ADD.name} → pin ${added.pin}`);
  await waitRoute(page);
  check('AC4', 'Route is redrawn to include the new job', await page.evaluate(() => plan.legs.length === active().length && active().length === 6 && !plan.optimized));
  await edit(page, false);
  await page.evaluate(fitRoute);
  await tilesFill(page);
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 0; $('pts').scrollIntoView({ block: 'start' }); });
  await shot(page, path.join(WORK, 'AC4-after.png'));
  ac('AC4').shots.push('AC4-pins-update.png');
  results.criteria.AC4.panels = { before: 'AC4-before.png', after: 'AC4-after.png', moved, displaced, canceled: lastName, added: ADD.name };

  // remove: delete the canceled stop
  await edit(page, true);
  await page.locator('#pts .pt').nth(5).locator('.rm').click();
  await edit(page, false);
  const c3 = await page.evaluate(S.pins);
  check('AC4', 'Removing a stop removes its pin right away', c3.length === 6 && !c3.some(s => s.name === lastName) && await page.locator('.leaflet-marker-icon .pin').count() === 6);
  await waitRoute(page);

  // Optimize still re-optimizes
  const ordBefore = (await page.evaluate(S.pins)).map(s => s.name).join('|');
  await page.click('#optBtn');
  await waitRoute(page);
  const opt = await page.evaluate(() => ({ optimized: plan.optimized, saved: plan.saved, order: points.map(p => p.name).join('|') }));
  check('AC4', 'Optimize route still re-optimizes the order', opt.optimized && opt.saved !== null && opt.saved.sec >= 0,
    opt.order === ordBefore ? 'order was already the best found' : `reordered; saves ${(opt.saved.sec / 60).toFixed(0)} min`);
  await page.waitForFunction(S.extrasSettled, null, { timeout: 30000 }).catch(() => {});

  // Share link carries customer names
  const link = await page.evaluate(() => routeLink());
  const decoded = await page.evaluate(l => JSON.parse(unb64url(l.split('#r=')[1])), link);
  check('REG', 'Share link includes customer names', decoded.s.every(s => s.length === 4 && typeof s[3] === 'string' && s[3].length > 0), decoded.s.map(s => s[3]).join(', '));

  // ---------- AC5 (desktop) ----------
  await page.evaluate(() => { sel = null; map.closePopup(); renderPoints(); });
  await page.click('#viewBar [data-view=map]');
  let fill = await tilesFill(page);
  check('AC5', 'Map view hides the list and the map fills the whole window', await page.evaluate(() => getComputedStyle(document.querySelector('aside')).display === 'none') && fill.w === 1440 && fill.sw === fill.w && fill.sh === fill.h && fill.miss === 0, `${fill.w}×${fill.h}, Leaflet ${fill.sw}×${fill.sh}, tiles cover ${fill.n - fill.miss}/${fill.n}`);
  await page.click('#viewBar [data-view=list]');
  const listState = await page.evaluate(() => ({ mapHidden: getComputedStyle($('wrap')).display === 'none', w: document.querySelector('aside').offsetWidth, rows: document.querySelectorAll('#pts .pt').length }));
  check('AC5', 'List view hides the map and shows the full list', listState.mapHidden && listState.w === 1440 && listState.rows === 6, `${listState.rows} stops`);
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 0; });
  await shot(page, path.join(WORK, 'AC5-desktop-list.png'));
  const k5 = 4;
  await page.locator('#pts .pt').nth(k5 - 1).locator('.addr').click();
  await page.waitForTimeout(900);
  fill = await tilesFill(page);
  const l2m = await page.evaluate(k => ({ view, sel: sel === points[k - 1], pin: !!markers.get(points[k - 1]).getElement().querySelector('.pin.sel'), popup: map.hasLayer(pinPopup) && popupStop === points[k - 1] }), k5);
  check('AC5', 'In List view, tapping a stop switches to Map view and highlights its pin', l2m.view === 'map' && l2m.sel && l2m.pin && l2m.popup);
  check('AC5', 'The map is sized correctly after coming back from List view', fill.sw === fill.w && fill.sh === fill.h && fill.w === 1440 && fill.miss === 0, `${fill.w}×${fill.h}, tiles cover ${fill.n - fill.miss}/${fill.n}`);
  await shot(page, path.join(WORK, 'AC5-desktop-map.png'));
  await page.click('#viewBar [data-view=both]');
  fill = await tilesFill(page);
  const panelW = await page.evaluate(() => document.querySelector('aside').offsetWidth);
  check('AC5', 'Back to Both: map and list side by side, map resized to fit', panelW === 400 && fill.w === 1440 - panelW && fill.sw === fill.w && fill.miss === 0, `list ${panelW}px, map ${fill.w}×${fill.h}`);
  ac('AC5').shots.push('AC5-map-list-switch-desktop.png');

  // remembered choice + saved stops survive a reload
  await page.click('#viewBar [data-view=list]');
  await page.reload();
  await page.waitForTimeout(800);
  const rl = await page.evaluate(() => ({ view, names: points.map(p => p.name) }));
  check('AC5', 'The chosen view is remembered after a reload (desktop)', rl.view === 'list');
  check('REG', 'Customer names are saved in the browser (still there after a reload)', rl.names.length === 6 && rl.names.every(Boolean), rl.names.join(', '));
  await page.click('#viewBar [data-view=both]');

  // ================= Old share link (no customer names) still loads =================
  const old = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/New_York', locale: 'en-US' });
  await stubs(old);
  const op = await old.newPage(); watch(op, 'old-link');
  const oldData = { s: decoded.s.slice(0, 3).map(s => s.slice(0, 3)), rt: 1, mr: 0, d: tomorrow8(), dw: 30 };
  const oldUrl = BASE + '#r=' + Buffer.from(JSON.stringify(oldData)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await op.goto(oldUrl);
  await op.waitForFunction(S.routeReady, null, { timeout: 60000 });
  const ol = await op.evaluate(S.pins);
  await pinLoc(op, 2).click();
  const olt = await popupText(op);
  check('REG', 'Old share links (without customer names) still load and route', ol.length === 3 && numbered(ol) && ol.every(s => s.name === '') && olt.includes('No customer name') && olt.includes('Arrive'));
  await old.close();

  // ================= Phone =================
  const phone = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, timezoneId: 'America/New_York', locale: 'en-US' });
  await stubs(phone);
  const pp = await phone.newPage(); watch(pp, 'phone');
  await pp.goto(link);
  await pp.waitForFunction(S.routeReady, null, { timeout: 60000 });
  await pp.waitForFunction(S.extrasSettled, null, { timeout: 30000 }).catch(() => {});
  const ph = await pp.evaluate(() => ({ view, names: points.map(p => p.name) }));
  check('REG', 'New share links load with customer names', ph.names.length === 6 && ph.names.every(Boolean), ph.names.join(', '));
  check('AC5', 'Phone starts in Map view', ph.view === 'map');
  const pbtns = await pp.locator('#viewBar button:visible').allInnerTexts();
  check('AC5', 'Phone switch offers Map / List only', pbtns.join('/') === 'Map/List', pbtns.join(' / '));
  // On a phone the layer list is off the map (clean, like the mockups) and lives in Settings.
  await pp.locator('#settingsBtn').tap();
  const layerOpts = await pp.locator('#layerSel option').allInnerTexts();
  await pp.selectOption('#layerSel', 'Streets');
  const onStreets = await pp.evaluate(() => map.hasLayer(base['Streets']) && !map.hasLayer(base['Light']));
  await pp.selectOption('#layerSel', 'Light');
  const backLight = await pp.evaluate(() => map.hasLayer(base['Light']) && !map.hasLayer(base['Streets']));
  await pp.locator('#settingsSheet .done').tap();
  check('REG', 'Phone: map layers still available, from Settings', layerOpts.join('/') === 'Light/Streets/Terrain/Satellite' && onStreets && backLight && await pp.evaluate(() => !document.querySelector('.sheet.open')), layerOpts.join(' / '));
  const hidden = await pp.evaluate(() => { const m = $('map').getBoundingClientRect(); return points.filter(p => { const r = markers.get(p).getElement().getBoundingClientRect(); return r.top < m.top + 2 || r.bottom > m.bottom - 2 || r.left < m.left + 2 || r.right > m.right - 2; }).length; });
  check('REG', 'Zoom-to-route keeps every pin inside the map, clear of the switch above and the action bar below', hidden === 0, `${hidden} pins cut off`);
  fill = await tilesFill(pp);
  // The map is a card between the Map / List switch and the action bar, with the same side margin as the list cards.
  const box = await pp.evaluate(() => { const m = $('map').getBoundingClientRect(), b = $('viewBar').getBoundingClientRect(), a = $('actionBar').getBoundingClientRect();
    return { left: m.left, right: innerWidth - m.right, above: m.top - b.bottom, below: a.top - m.bottom }; });
  const phoneMapW = fill.w;
  check('AC5', 'Phone Map view: map fills the screen between the switch and the action bar',
    fill.w === 360 && Math.abs(box.left - 15) < 1 && Math.abs(box.right - 15) < 1 && box.above > 0 && box.above < 16 && box.below > 0 && box.below < 18 && fill.sw === fill.w && fill.sh === fill.h && fill.miss === 0,
    `${fill.w}×${fill.h}, ${box.left}px side margin`);
  await shot(pp, path.join(WORK, 'AC5-phone-map.png'));
  await pp.locator('#viewBar [data-view=list]').tap();
  await pp.evaluate(() => { $('pts').scrollIntoView({ block: 'start' }); });
  await shot(pp, path.join(WORK, 'AC5-phone-list.png'));
  const pl = await pp.evaluate(() => ({ view, mapHidden: getComputedStyle($('wrap')).display === 'none', w: document.querySelector('aside').offsetWidth }));
  check('AC5', 'Phone List view: list fills the screen', pl.view === 'list' && pl.mapHidden && pl.w === 390);
  const kp = 3;
  await pp.locator('#pts .pt').nth(kp - 1).locator('.addr').tap();
  await pp.waitForTimeout(1000);
  fill = await tilesFill(pp);
  const pm = await pp.evaluate(k => ({ view, pin: !!markers.get(points[k - 1]).getElement().querySelector('.pin.sel'), popup: map.hasLayer(pinPopup) && popupStop === points[k - 1] }), kp);
  check('AC5', 'Phone: tapping a stop in List view switches to Map and highlights its pin', pm.view === 'map' && pm.pin && pm.popup);
  await pp.waitForTimeout(500);
  check('REG', 'No stray town label is left on the map after switching views by tapping', await pp.evaluate(() => getComputedStyle($('hover')).opacity === '0'));
  check('AC5', 'Phone: map sized correctly after switching back', fill.w === phoneMapW && fill.sw === fill.w && fill.sh === fill.h && fill.miss === 0, `${fill.w}×${fill.h}, tiles cover ${fill.n - fill.miss}/${fill.n}`);
  await shot(pp, path.join(WORK, 'AC5-phone-tap.png'));
  await pp.locator('#viewBar [data-view=list]').tap();
  await pp.reload(); await pp.waitForTimeout(800);
  const pr = await pp.evaluate(() => view);
  await pp.locator('#viewBar [data-view=map]').tap();
  await pp.reload(); await pp.waitForTimeout(800);
  check('AC5', 'Phone remembers the chosen view after a reload', pr === 'list' && await pp.evaluate(() => view) === 'map');
  ac('AC5').shots.push('AC5-map-list-switch-phone.png');
  results.criteria.AC5.panels = { desktop: ['AC5-desktop-list.png', 'AC5-desktop-map.png'], phone: ['AC5-phone-map.png', 'AC5-phone-list.png', 'AC5-phone-tap.png'] };
  await phone.close();

  // ================= Wrap up =================
  const weather429 = n => n.detail.startsWith('https://api.open-meteo.com') && n.kind === 'http 429';
  const tileCancel = n => /tile\.openstreetmap\.org/.test(n.detail) && /ERR_ABORTED/.test(n.detail);   // Leaflet cancels tiles it no longer needs when the view moves
  const unexpected = results.network.filter(n => !weather429(n) && !tileCancel(n));
  results.served = served;
  results.networkSummary = { weather429: results.network.filter(weather429).length, tileCancels: results.network.filter(tileCancel).length, other: unexpected.length };
  check('REG', 'No script errors and no failed requests (apart from the weather service limit and tiles the map cancels on purpose)', unexpected.length === 0,
    unexpected.length ? JSON.stringify(unexpected.slice(0, 5)) : `Open-Meteo 429 × ${results.networkSummary.weather429}, cancelled tiles × ${results.networkSummary.tileCancels}, nothing else`);
  for (const [id, c] of Object.entries(results.criteria)) c.pass = c.checks.every(x => x.pass);
  results.regressions.pass = results.regressions.checks.every(x => x.pass);
  fs.writeFileSync(path.join(OUT, 'test-results.json'), JSON.stringify(results, null, 2));
  const all = [...Object.values(results.criteria).flatMap(c => c.checks), ...results.regressions.checks];
  console.log(`\n${all.filter(c => c.pass).length}/${all.length} checks passed`);
  for (const [id, c] of Object.entries(results.criteria).sort()) console.log(`${id}: ${c.pass ? 'PASS' : 'FAIL'}`);
  console.log(`Regressions: ${results.regressions.pass ? 'PASS' : 'FAIL'}\n`);
  return all.every(c => c.pass);
}

(async () => {
  const browser = await chromium.launch(launchOpts);
  // One story stopping early (say an outside service did not answer) does not stop the others.
  let ok = true;
  const run = async (id, fn) => { try { ok = (await fn()) && ok; } catch (e) { ok = false; console.error(`${id} stopped early:`, e.message.split('\n')[0], '\n'); } };
  if (!ONLY || ONLY.includes('SCRUM-53')) await run('SCRUM-53', () => scrum53(browser));
  for (const id of Object.keys(groups)) if (!ONLY || ONLY.includes(id)) await run(id, async () => (await groups[id](browser)).pass);
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
