// The checks for each story after SCRUM-53: one group per story, one or more checks per acceptance criterion.
// Each group drives the real page at phone size (390 × 844) and saves a screenshot per criterion to sprint-evidence/SCRUM-xx/.
//
// The clock is fixed at Thursday, November 12, 2026 (the day in the mockups), so times on screen are the same on every run.
// With --stub every outside service is a stub. Without it the map, routing and address lookup are the live services, and only
// the things a test has to control are stubbed: TomTom (no key is stored with the project) and, where a story needs a
// particular forecast, the weather.
const { open, recorder, routed, settled, setDepart, toList, toMap, top, tiles, paste, rowsOf, legsOf, clockMs, sameMinute, at, DAY, makeWorld, STUB } = require('./lib');

// Made-up customers at real public buildings (town halls, a library, a school office).
const SHOP = 'Shop | 550 Main St, Hartford';
const STOPS = [
  'Patel residence | 50 South Main St, West Hartford',
  'Rivera Dental | 20 South Main St, West Hartford',
  'Greene residence | 505 Silas Deane Hwy, Wethersfield',
  'Lopez Auto Body | 200 Garfield St, Newington',
  'Kim residence | 761 Old Main St, Rocky Hill',
  'Main St Bakery | 740 Main St, East Hartford',
  'Walsh residence | 2155 Main St, Glastonbury',
];
const MORE = [
  'Nguyen residence | 275 Broad St, Windsor', 'Okafor residence | 800 Bloomfield Ave, Bloomfield', 'Silva Hardware | 1540 Sullivan Ave, South Windsor',
  'Brandt residence | 41 Center St, Manchester', 'Cho Family Dental | 240 Kensington Rd, Berlin', 'Dubois residence | 1 Monteith Dr, Farmington',
  'Ellis Print Shop | 27 West Main St, New Britain', 'Farrow residence | 60 West Main St, Avon', 'Gomez residence | 933 Hopmeadow St, Simsbury',
];
const csv = (lines, mins = {}) => 'name,address,minutes\n' + lines.map((l, i) => { const [n, a] = l.split(' | '); return `${n},"${a}",${mins[i] ?? ''}`; }).join('\n') + '\n';
const importCsv = async (page, name, text) => {
  await page.setInputFiles('#csvFile', { name, mimeType: 'text/csv', buffer: Buffer.from(text) });
  await page.waitForFunction(f => importNote && importNote.file === f, name, { timeout: 180000 });
};
const saveKey = async (page, key) => {
  await page.locator('#settingsBtn').tap();
  await page.fill('#trafficKey', key);
  await page.locator('#trafficKey').blur();
  await page.locator('#settingsSheet .done').tap();
};
const text = (page, sel) => page.locator(sel).innerText().then(t => t.replace(/\s+/g, ' ').trim()).catch(() => '');
const simOf = page => page.evaluate(() => { const s = simulate(tripStart()); return { est: s.est, drive: s.drive, free: s.free, traf: s.traf, wx: s.wx, kind: s.kind, end: s.end,
  at: plan.stops.map(p => s.at.get(p)), legs: s.legs.map(l => ({ drive: l.drive, free: l.free, traf: l.traf, wx: l.wx, kind: l.kind, road: l.road })), dwell: plan.stops.map(p => dwellOf(p)) }; });

const groups = {};

// =====================================================================================================================
groups['SCRUM-56'] = async browser => {
  const t = recorder('SCRUM-56');
  const { page, world, errors, stubbed, setNow, context } = await open(browser, { now: at('07:05') });
  const BAD = 'Nguyen residence | 200 Garfeild St, Newingtn';
  const list = [SHOP, ...STOPS.slice(0, 3), BAD, ...STOPS.slice(4)];          // the bad address is the fourth stop
  await importCsv(page, 'dispatch-thu.csv', csv(list));
  await toList(page); await top(page);

  // ---- AC1
  let r = await rowsOf(page);
  const bad = r.findIndex(x => x.check === 'notfound');
  t.check('AC1', 'An imported address that can\'t be found is in the list with a flag', bad === 4 && r[bad].name === 'Nguyen residence' && /nf/.test(r[bad].cls) && r[bad].eta === '! Not found', `${r[bad]?.name}: ${r[bad]?.addr}`);
  t.check('AC1', 'The flagged stop keeps the address as typed and gets no pin', r[bad].addr === '200 Garfeild St, Newingtn' && !r[bad].pin && await page.evaluate(() => markers.size) === list.length - 1, `${list.length - 1} pins for ${list.length} addresses`);
  const red = await page.evaluate(i => { const row = rows.get(points[i]); return [getComputedStyle(row.querySelector('.num')).backgroundColor, getComputedStyle(row.querySelector('.addr')).color]; }, bad);
  t.check('AC1', 'Its number and address are red', red.every(c => c === 'rgb(192, 57, 43)'), red.join(' / '));
  t.check('AC1', 'The other addresses are marked Found', r.filter((x, i) => i !== bad).every(x => x.check === 'found' && x.eta === '✓ Found' && x.pin));
  const nfBanner = await text(page, '#nfBanner');
  t.check('AC1', 'A red banner says "1 address couldn\'t be found. Fix it before the route can be built."', nfBanner === "1 address couldn't be found Fix it before the route can be built.", nfBanner);
  const imp = await text(page, '#banners .imp');
  t.check('AC1', 'The list says where the stops came from', imp === `Imported ${list.length} stops from dispatch-thu.csv · 7:05 AM`, imp);
  await t.shot(page, 'AC1', 'flagged-on-import', 'Imported from a CSV file: the address that can\'t be found is flagged in red, with no pin.');
  // typed by hand
  await page.locator('#sideBtn').tap();
  await page.fill('#addr', '12 Nowhere Blvd, Hartford');
  await page.locator('#addr').press('Enter');
  await page.waitForFunction(() => flagged().length === 2, null, { timeout: 30000 });
  const typedMsg = await text(page, '#addMsg');
  await page.locator('#addSheet .done').tap();
  const nf2 = await text(page, '#nfBanner');
  t.check('AC1', 'A typed address that can\'t be found is flagged too', nf2.startsWith("2 addresses couldn't be found Fix them") && /flag/.test(typedMsg), typedMsg);
  await page.locator('#editBtn').tap();
  await page.locator('#pts .pt').last().locator('.rm').tap();
  await page.locator('#editBtn').tap();

  // ---- AC2
  await top(page);
  const card = page.locator('#pts .pt').nth(bad);
  await card.locator('.fixlink').tap();
  const box = await page.evaluate(() => { const f = document.querySelector('.fix'); return f && { value: f.querySelector('.fixin').value, buttons: [...f.querySelectorAll('button')].map(b => b.textContent), label: f.querySelector('label').textContent }; });
  t.check('AC2', '"Fix address" opens a box on the card with the address to correct', box && box.label === 'Fix the address' && box.value === '200 Garfeild St, Newingtn', box && box.value);
  t.check('AC2', 'The box has "Save and check" and "Cancel"', box && box.buttons.join('/') === 'Save and check/Cancel', box && box.buttons.join(' / '));
  await t.shot(page, 'AC2', 'fix-address-box', 'The Fix address box, open on the flagged stop.');
  await card.locator('.cancelfix').tap();
  t.check('AC2', 'Cancel closes the box and leaves the stop flagged', await page.locator('.fix').count() === 0 && (await rowsOf(page))[bad].check === 'notfound');

  // ---- AC3
  const off = await page.evaluate(() => ({ main: $('mainBtn').disabled, mainText: $('mainBtn').textContent, opt: $('optBtn').disabled, draw: $('drawBtn').disabled, note: $('abNote').textContent, fix: $('fixNote').textContent }));
  t.check('AC3', 'Build route is off while an address is flagged', off.main && off.mainText === 'Build route');
  t.check('AC3', 'Optimize route and As listed are off too', off.opt && off.draw);
  t.check('AC3', '"Fix 1 address to build the route." shows above the buttons', off.note === 'Fix 1 address to build the route.' && off.fix === off.note, off.note);
  const before = world.calls.osrm;
  await page.evaluate(() => buildRoute(true));
  await page.waitForTimeout(700);
  t.check('AC3', 'No route is worked out while the flag is there', await page.evaluate(() => plan === null && !routeOn && building === 0) && (!stubbed.has('osrm') || world.calls.osrm === before), stubbed.has('osrm') ? `${world.calls.osrm - before} routing requests` : 'no route drawn');
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 99999; });
  await t.shot(page, 'AC3', 'build-route-off', 'Build route is off and says why.');

  // ---- AC4
  await top(page);
  await setNow(at('07:09'));
  await card.locator('.fixlink').tap();
  const lookups = world.calls.photon;
  await page.fill('.fixin', '200 Garfield St, Newingtn');          // street fixed, town still misspelled
  await card.locator('.savefix').tap();
  await page.waitForFunction(i => points[i].tried && points[i].tried.length === 2 && checking.size === 0, bad, { timeout: 30000 });
  r = await rowsOf(page);
  const again = await page.evaluate(() => { const f = document.querySelector('.fix'); return f && { err: f.querySelector('.fixerr')?.textContent, tried: f.querySelector('.tried').textContent, value: f.querySelector('.fixin').value }; });
  t.check('AC4', 'Saving checks the corrected address right away', !stubbed.has('photon') || world.calls.photon === lookups + 1, stubbed.has('photon') ? '1 lookup on save' : 'checked on save');
  t.check('AC4', 'Still not found: the stop stays flagged', r[bad].check === 'notfound' && !r[bad].pin && r[bad].addr === '200 Garfield St, Newingtn');
  t.check('AC4', 'It says "We still couldn\'t find this address. Check the spelling and try again."', again && again.err === "! We still couldn't find this address. Check the spelling and try again.", again && again.err);
  t.check('AC4', 'A "Tried" list keeps each attempt with its time', again && again.tried === 'Tried: 200 Garfeild St, Newingtn (7:05 AM) · 200 Garfield St, Newingtn (7:09 AM)', again && again.tried);
  t.check('AC4', 'The box stays open so the scheduler can try again', again && again.value === '200 Garfield St, Newingtn' && await page.evaluate(() => $('mainBtn').disabled));
  await t.shot(page, 'AC4', 'still-not-found', 'Checked again and still not found: it stays flagged, with what was tried and when.');
  await setNow(at('07:10'));
  await page.fill('.fixin', '200 Garfield St, Newington');
  await card.locator('.savefix').tap();
  await page.waitForFunction(i => points[i].check === 'found', bad, { timeout: 30000 });
  r = await rowsOf(page);
  t.check('AC4', 'Found on the next try: the flag clears and the stop gets its place and pin', r[bad].check === 'found' && r[bad].pin && /Garfield Street/.test(r[bad].addr) && await page.evaluate(i => points[i].town, bad) === 'Newington', r[bad].addr);
  t.check('AC4', 'The card says "Fixed · checked again just now"', /Fixed · checked again just now/.test(r[bad].meta), r[bad].meta);
  const okBanner = await text(page, '#okBanner');
  t.check('AC4', 'A banner says all addresses are found and the route is ready to build', okBanner.startsWith(`✓ All ${list.length} addresses found`) && /was checked again and found\. The route is ready to build\.$/.test(okBanner), okBanner);
  t.check('AC3', 'With the flag fixed, Build route turns on', await page.evaluate(() => !$('mainBtn').disabled && !$('optBtn').disabled && $('abNote').hidden));
  await t.shot(page, 'AC4', 'fixed-and-found', 'The corrected address is found, the flag clears and Build route turns on.');
  await page.locator('#mainBtn').tap();
  await routed(page);
  t.check('AC3', 'The route is then built with every stop', await page.evaluate(n => plan.stops.length === n && routeOn, list.length), `${list.length - 1} stops and the start`);
  t.check('AC4', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
groups['SCRUM-37'] = async browser => {
  const t = recorder('SCRUM-37');
  const { page, world, errors, stubbed, context, setNow } = await open(browser, { stubAlso: ['tomtom', 'weather'] });
  // ---- AC1: 17 lines (the shop and 16 stops) into a day that holds 15
  const all = [SHOP, ...STOPS, ...MORE];
  await importCsv(page, 'thursday-stops.csv', csv(all, { 2: 60, 4: 30 }));
  await toList(page); await top(page);
  let r = await rowsOf(page);
  const count = () => page.evaluate(() => active().length - 1);
  const msg = await text(page, '#addMsg').then(async m => m || page.evaluate(() => $('addMsg').textContent));
  t.check('AC1', 'Stops can be imported from a CSV file (name, address, minutes on site)', r.length === 16 && r[0].name === 'Shop' && r[1].name === 'Patel residence' && r.every(x => x.check === 'found'), `${r.length - 1} stops and the start from thursday-stops.csv`);
  t.check('AC1', 'The day stops at 15: the 16th line of the file is left out', await count() === 15 && /A day holds up to 15 stops\. 1 was left out\./.test(msg), msg);
  t.check('AC1', 'The list counts them: "15 of 15 stops"', await text(page, '#listCount') === '15 of 15 stops');
  t.check('AC1', 'Minutes on site come from the file; a blank uses the 45-minute default', r[2].mins === 60 && /^60 min on site/.test(r[2].meta) && r[4].mins === 30 && /^30 min on site/.test(r[4].meta) && r[1].mins === null && /^45 min on site/.test(r[1].meta), `${r[2].name} 60, ${r[4].name} 30, ${r[1].name} blank → 45`);
  await t.shot(page, 'AC1', 'fifteen-of-fifteen', 'A CSV file with 16 stops: 15 are in, counted at the top of the list.');
  await page.locator('#sideBtn').tap();
  await page.locator('#addr').pressSequentially('500 Main St, Hartford', { delay: 15 });
  await page.waitForSelector('#addrResults li:not(.empty)', { timeout: 30000 });
  await page.locator('#addr').press('Enter');
  const full = await page.evaluate(() => $('addMsg').textContent);
  t.check('AC1', 'A 16th stop typed by hand is turned away with "A day holds up to 15 stops."', await count() === 15 && full === 'A day holds up to 15 stops.', full);
  await t.shot(page, 'AC1', 'sixteenth-turned-away', 'Typing a 16th stop: it is not added, and the message says why.');
  await page.locator('#addSheet .done').tap();
  // cancel one, and there is room for one more
  await page.locator('#editBtn').tap();
  await page.locator('#pts .pt').nth(15).locator('.keep').uncheck();
  t.check('AC1', 'Canceling a stop frees a place', await text(page, '#listCount') === '14 of 15 stops · 1 canceled');
  await page.locator('#editBtn').tap();
  await page.locator('#sideBtn').tap();
  await page.fill('#custName', 'Hale residence');
  await page.locator('#addr').pressSequentially('500 Main St, Hartford', { delay: 15 });
  await page.waitForSelector('#addrResults li:not(.empty)', { timeout: 30000 });
  await page.locator('#addr').press('Enter');
  await page.waitForFunction(() => active().length === 16, null, { timeout: 15000 });
  if (await page.locator('#addSheet.open').count()) await page.locator('#addSheet .done').tap();
  t.check('AC1', 'A stop entered by hand takes the free place', await count() === 15 && (await rowsOf(page)).some(x => x.name === 'Hale residence' && x.on));
  await page.locator('#editBtn').tap();
  await page.locator('#pts .pt').nth(15).locator('.keep').tap();
  t.check('AC1', 'Putting the canceled stop back is refused while the day is full', await page.evaluate(() => !points[15].on && active().length === 16));
  // time on site, edited on a card
  const mins = page.locator('#pts .pt').nth(1).locator('.mins');
  await mins.fill('90'); await mins.blur();
  r = await rowsOf(page);
  t.check('AC1', 'Time on site can be changed on a stop\'s card', r[1].mins === 90 && /^90 min on site/.test(r[1].meta));
  await mins.fill(''); await page.locator('#pts .pt').nth(1).locator('.mins').blur();
  await page.locator('#editBtn').tap();

  // ---- AC2
  await setDepart(page, '08:00');
  await page.evaluate(() => $('drawBtn').click());          // as listed, so the order on screen is the order entered
  await routed(page); await settled(page);
  await top(page);
  r = (await rowsOf(page)).filter(x => x.on);
  let s = await simOf(page);
  t.check('AC2', 'The start comes first with its leaving time', r[0].num === '' && r[0].label === 'LEAVE' && r[0].time === '8:00 AM', `${r[0].label} ${r[0].time}`);
  t.check('AC2', 'Stops are numbered 1 to 15 in route order', r.slice(1).every((x, i) => x.num === String(i + 1)) && r.length === 16);
  t.check('AC2', 'Every stop shows an arrival time', r.slice(1).every(x => /^~?\d{1,2}:\d\d [AP]M$/.test(x.time)), r.slice(1, 4).map(x => `${x.num} ${x.time}`).join(', ') + ' …');
  t.check('AC2', 'Arrival times run in order through the day', s.at.every((v, i) => i === 0 || v > s.at[i - 1]));
  const math = s.at.every((v, i) => i === 0 || Math.abs(v - (s.at[i - 1] + (i > 1 ? s.dwell[i - 1] * 60000 : 0) + s.legs[i - 1].drive * 1000)) < 1000);
  t.check('AC2', 'Each arrival is the one before, plus the time on site there, plus the drive', math);
  t.check('AC2', 'The time on screen is the planned arrival', r.slice(1).every((x, i) => sameMinute(x.time, s.at[i + 1])));
  const legs = await legsOf(page);
  t.check('AC2', 'A drive time shows between each pair of cards', legs.length === 16 && legs.every(l => /^\d+ min drive/.test(l)), legs.slice(0, 3).join(' | '));
  await t.shot(page, 'AC2', 'stops-in-order', 'The route in order: leaving time, then each stop with its arrival time and the drive before it.');

  // ---- AC3
  const eight = { drive: s.drive, free: s.free, traf: s.traf, dist: await page.evaluate(() => plan.dist) };
  const adds = await page.evaluate(() => [...document.querySelectorAll('.sumcard .tiles:last-child div')].map(d => d.textContent.trim()));
  t.check('AC3', 'Drive time includes traffic: more than the clear-road time for the same roads', eight.drive > eight.free + 60, `${Math.round(eight.free / 60)} min on clear roads, ${Math.round(eight.drive / 60)} min in traffic`);
  t.check('AC3', 'The summary shows what traffic adds', /^Traffic adds\+\d+ min$/.test(adds[1]) && +adds[1].match(/\d+/)[0] === Math.round(eight.traf / 60) && +adds[1].match(/\d+/)[0] > 0, adds[1].replace('adds', 'adds '));
  t.check('AC3', 'Without a live key the screen says the times are estimates from usual traffic', s.est && /Times below are estimates from usual traffic for a Thursday/.test(await text(page, '#estBanner')) && r.slice(1).every(x => x.label === 'ESTIMATE'));
  t.check('AC3', 'Each drive carries a traffic tag', legs.every(l => /usual traffic/.test(l)) && legs.some(l => /usual traffic · \+\d+ min/.test(l)), legs.find(l => /\+/.test(l)));
  await t.shot(page, 'AC3', 'traffic-in-drive-times', 'Leaving at 8:00 AM on a Thursday: the summary shows what traffic adds, and each drive has a traffic tag.');
  await setDepart(page, '11:00');
  const eleven = await simOf(page);
  t.check('AC3', 'The same route, same distance, takes longer in the 8 AM rush than at 11 AM', eight.drive > eleven.drive + 60 && eight.dist === await page.evaluate(() => plan.dist), `8 AM ${Math.round(eight.drive / 60)} min, 11 AM ${Math.round(eleven.drive / 60)} min`);
  await setDepart(page, '08:00');
  await saveKey(page, 'stub-key');
  await page.waitForFunction(() => plan.traffic.source === 'live', null, { timeout: 20000 });
  s = await simOf(page);
  t.check('AC3', 'With a live traffic key the drive times come from live traffic (a stub stands in for TomTom here)', !s.est && world.calls.tomtom > 0 && (await rowsOf(page)).filter(x => x.on).slice(1).every(x => x.label === 'ARRIVE'), `${world.calls.tomtom} request(s) to the traffic service`);

  // ---- AC4: a shorter day in a poor order, then optimized
  await page.evaluate(() => { localStorage.removeItem('ct-traffic-key'); $('trafficKey').value = ''; $('editBtn').click(); $('clearPts').click(); });
  await paste(page, [SHOP, STOPS[4], STOPS[0], STOPS[6], STOPS[3], STOPS[5], STOPS[2], STOPS[1]]);
  await setDepart(page, '08:00');
  await toList(page);
  await page.locator('#mainBtn').tap();
  await routed(page); await settled(page);
  await top(page);
  const sv = await page.evaluate(() => ({ ...plan.saved, optimized: plan.optimized, words: fmtDur(plan.saved.sec) }));
  const card = await text(page, '.sumcard');
  const two = await page.evaluate(() => [...document.querySelectorAll('.sumcard .tiles.two div')].map(d => ({ k: d.querySelector('span').textContent, v: d.querySelector('strong').textContent, struck: !!d.querySelector('s') })));
  t.check('AC4', 'Build route puts the stops in the best order found', sv.optimized && sv.sec > 60, `saves ${Math.round(sv.sec / 60)} min of driving`);
  t.check('AC4', 'The summary shows "Optimized order" beside "Your original order"', two.length === 2 && two[0].k === 'Optimized order' && two[1].k === 'Your original order', two.map(x => `${x.k} ${x.v}`).join(' · '));
  t.check('AC4', 'The original order\'s drive time is struck through and is the longer one', two[1].struck && !two[0].struck && sv.before.sec > sv.after.sec);
  t.check('AC4', 'It says how much driving the best order saves', card.startsWith(`Best order saves you ${sv.words} of driving`), card.slice(0, 48));
  t.check('AC4', 'The totals are there too: Total drive, Traffic adds, Finish around', /Total drive.*Traffic adds.*Finish around/.test(card));
  await t.shot(page, 'AC4', 'optimized-against-original', 'After Build route: the optimized order against the original order, and the saving.');

  // ---- AC5: a stop added mid-day (the SCRUM-54 work, checked in full there)
  await page.locator('#mainBtn').tap();                                     // Start route
  await setNow(at('09:00'));
  await page.locator('#pts .pt').nth(1).locator('.num').tap(); await routed(page);
  const was = await rowsOf(page);
  await setNow(at('11:58'));
  await page.locator('#sideBtn').tap();
  await page.fill('#custName', 'Nguyen residence');
  await page.locator('#addr').pressSequentially('27 West Main St, New Britain', { delay: 15 });
  await page.waitForSelector('#addrResults li:not(.empty)', { timeout: 30000 });
  await page.locator('#addr').press('Enter');
  await page.waitForFunction(() => points.length === 9 && !!plan && building === 0 && redrawTimer === null, null, { timeout: 60000 });
  if (await page.locator('#addSheet.open').count()) await page.locator('#addSheet .done').tap();
  await toList(page); await top(page);
  const nowR = await rowsOf(page), mid = await page.evaluate(() => ({ optimized: plan.optimized, first: plan.stops[0].name, order: plan.stops.slice(1).map(p => p.name) }));
  const at5 = nowR.findIndex(x => x.name === 'Nguyen residence');
  t.check('AC5', 'A stop added after the day has started is tagged NEW', nowR[at5].isNew && nowR[at5].tags.includes('NEW'));
  t.check('AC5', 'The stops still to do are put in a new best order, starting from the last finished stop', mid.optimized && mid.first === was[1].name && mid.order.join('|') === nowR.slice(2).map(x => x.name).join('|'), mid.order.join(' → '));
  t.check('AC5', 'The new stop is slotted into the route, not left at the end', at5 > 1 && at5 < 8, `now stop ${at5} of 8`);
  t.check('AC5', 'The finished stop did not move', nowR[1].name === was[1].name && nowR[1].status === 'done' && nowR[1].eta === '9:00 AM');
  const upd5 = await text(page, '#updCard');
  t.check('AC5', 'A "Route updated" card says what was added and when', upd5.startsWith('Route updated Nguyen residence was added at 11:58 AM. Your remaining stops were re-ordered'), upd5.slice(0, 96));
  await t.shot(page, 'AC5', 'reordered-after-a-new-stop', 'A stop added at 11:58 AM: the remaining stops are re-ordered and the new one is tagged NEW.');
  t.check('AC4', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
groups['SCRUM-52'] = async browser => {
  const t = recorder('SCRUM-52');
  const { page, world, errors, stubbed, setNow, context } = await open(browser, { stubAlso: ['tomtom', 'weather'] });
  await paste(page, [SHOP, ...STOPS]);
  await saveKey(page, 'stub-key');
  await setDepart(page, '08:00');
  await page.evaluate(() => $('drawBtn').click());
  await routed(page); await settled(page);
  await toList(page); await top(page);

  // ---- AC1
  let s = await simOf(page), r = (await rowsOf(page)).filter(x => x.on), legs = await legsOf(page);
  const tr = await page.evaluate(() => ({ source: plan.traffic.source, legs: plan.traffic.legs, osrm: plan.legs.map(l => l.dur) }));
  const head = await text(page, '#hdTraffic');
  t.check('AC1', 'With a key saved, drive times come from the live traffic service', tr.source === 'live' && world.calls.tomtom >= 1, `${world.calls.tomtom} request(s); a stub stands in for TomTom`);
  t.check('AC1', 'The request asks for traffic and names every stop in order', /traffic=true/.test(world.seen.tomtom) && decodeURIComponent(world.seen.tomtom).split('/calculateRoute/')[1].split('/json')[0].split(':').length === 9);
  t.check('AC1', 'Each drive on screen is the live travel time for that leg', s.legs.every((l, i) => Math.abs(l.drive - tr.legs[i].dur) < 1) && legs.every((l, i) => +l.match(/^(\d+) min/)[1] === Math.max(1, Math.round(tr.legs[i].dur / 60))), legs.slice(0, 3).join(' | '));
  t.check('AC1', 'Live times are longer than the clear-road times for the same legs', s.drive > s.free + 60, `${Math.round(s.free / 60)} min clear, ${Math.round(s.drive / 60)} min in traffic`);
  t.check('AC1', 'The header shows "● Live traffic · updated 7:42 AM"', head === 'Live traffic · updated 7:42 AM' && await page.locator('#hdTraffic .dot:not(.hollow)').count() === 1, head);
  t.check('AC1', 'The summary card says "Drive times from live traffic"', /Drive times from live traffic/.test(await text(page, '.sumcard')));
  t.check('AC1', 'Each drive has a traffic tag: Light, Moderate +N min, or Heavy +N min on the main road', legs.some(l => /Light$/.test(l)) && legs.some(l => /Moderate · \+\d+ min$/.test(l)) && legs.some(l => /Heavy · \+\d+ min on \S+/.test(l)), legs.filter(l => !/Light$/.test(l)).join(' | '));
  const levels = tr.legs.map(l => (l.dur - l.free) / l.free);
  t.check('AC1', 'Tag levels follow the delay: under 10% Light, 10–35% Moderate, over 35% Heavy', legs.every((l, i) => (levels[i] < 0.10 ? /Light$/ : levels[i] <= 0.35 ? /Moderate/ : /Heavy/).test(l)));
  const link = await page.evaluate(() => routeLink());
  t.check('AC1', 'The key stays in this browser: it is saved locally and is not in a share link', await page.evaluate(() => JSON.parse(localStorage.getItem('ct-traffic-key')) === 'stub-key') && !/stub-key/.test(link) && !/stub-key/.test(Buffer.from(link.split('#r=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()));
  await t.shot(page, 'AC1', 'live-traffic', 'Live traffic on: the header shows when it updated, and each drive shows its traffic level, delay and main road.');

  // ---- AC2
  const calc = s.at.every((v, i) => i === 0 || Math.abs(v - (s.at[i - 1] + (i > 1 ? s.dwell[i - 1] * 60000 : 0) + tr.legs[i - 1].dur * 1000)) < 1000);
  t.check('AC2', 'Each arrival is the leaving time plus the live drive times and the time on site before it', calc);
  t.check('AC2', 'Every stop shows that time, labelled ARRIVE', r.slice(1).every((x, i) => x.label === 'ARRIVE' && !x.time.startsWith('~') && Math.abs(clockMs(x.time) - s.at[i + 1]) < 60000), r.slice(1, 4).map(x => `${x.name} ${x.time}`).join(', '));
  const heavy = levels.findIndex(l => l > 0.35);
  t.check('AC2', 'A heavy leg pushes back every stop after it', heavy >= 0 && s.at.slice(heavy + 1).every((v, i) => v - (8 * 3600e3 + new Date(`${DAY}T00:00:00-05:00`).getTime()) > 0), `leg ${heavy + 1} is heavy: +${Math.round((tr.legs[heavy].dur - tr.legs[heavy].free) / 60)} min`);
  await page.evaluate(() => { rows.get(plan.stops[3]).scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC2', 'arrival-times-from-live-traffic', 'Arrival times built from the live drive times, around the heavy leg.');

  // ---- AC3: the traffic service stops answering
  world.tomtom = 'down';
  await setNow(at('07:50'));                                    // the app asks again on its own every few minutes
  await page.waitForFunction(() => plan.traffic.failed, null, { timeout: 40000 });
  await top(page);
  r = (await rowsOf(page)).filter(x => x.on); legs = await legsOf(page);
  const down = await text(page, '#estBanner'), head2 = await text(page, '#hdTraffic');
  t.check('AC3', 'When live traffic can\'t be reached, an amber banner says so', down === "Live traffic isn't available Times below are estimates from usual traffic for a Thursday. They'll update on their own when live traffic is back.", down);
  t.check('AC3', 'The banner uses the warning colours', await page.evaluate(() => getComputedStyle($('estBanner')).backgroundColor) === 'rgb(252, 236, 192)');
  t.check('AC3', 'Every time is marked ESTIMATE with a ~ in front', r.slice(1).every(x => x.label === 'ESTIMATE' && /^~\d/.test(x.time)), r.slice(1, 4).map(x => `${x.label} ${x.time}`).join(', '));
  t.check('AC3', 'The header shows "○ Live traffic down · last update 7:42 AM"', head2 === 'Live traffic down · last update 7:42 AM' && await page.locator('#hdTraffic .dot.hollow').count() === 1, head2);
  t.check('AC3', 'Each drive is tagged "usual traffic"', legs.every(l => /usual traffic/.test(l)), legs[0]);
  t.check('AC3', 'Arrival times are still shown, from the usual-traffic estimate', r.slice(1).every(x => /\d{1,2}:\d\d [AP]M/.test(x.time)));
  await t.shot(page, 'AC3', 'live-traffic-down', 'Live traffic down: a clear message, every time marked ESTIMATE, and the header shows the last update.');
  world.tomtom = 'ok';
  await setNow(at('07:52'));
  await page.waitForFunction(() => plan.traffic.source === 'live', null, { timeout: 40000 });
  r = (await rowsOf(page)).filter(x => x.on);
  t.check('AC3', 'Live times come back on their own when the service does', r.slice(1).every(x => x.label === 'ARRIVE') && await page.locator('#estBanner').count() === 0 && await text(page, '#hdTraffic') === 'Live traffic · updated 7:52 AM', await text(page, '#hdTraffic'));
  t.check('AC3', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();

  // no key at all
  const b = await open(browser, { stubAlso: ['tomtom', 'weather'] });
  await paste(b.page, [SHOP, ...STOPS.slice(0, 4)]);
  await setDepart(b.page, '08:00');
  await b.page.locator('#mainBtn').tap();
  await routed(b.page); await settled(b.page);
  await toList(b.page); await top(b.page);
  const nk = await text(b.page, '#estBanner'), r2 = (await rowsOf(b.page)).filter(x => x.on);
  t.check('AC3', 'With no key saved, the header says "Usual traffic (no live key)" and the same banner explains', await text(b.page, '#hdTraffic') === 'Usual traffic (no live key)' && /^Live traffic isn't available Times below are estimates from usual traffic for a Thursday\. Add a live traffic key in Settings/.test(nk) && r2.slice(1).every(x => x.label === 'ESTIMATE') && b.world.calls.tomtom === 0, nk);
  await t.shot(b.page, 'AC3', 'no-live-key', 'No key saved: the same honest message, with where to add a key.');
  await b.context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
groups['SCRUM-55'] = async browser => {
  const t = recorder('SCRUM-55');
  // Stop 1 gets light snow from 8 to 10 AM; stop 2 gets rain at 30°F (icy roads) from 8 to 11 AM. The rest are dry.
  const snowDay = (i, hour) => (i === 1 && hour >= 8 && hour < 10 ? { snow: 0.2, temp: 29 } : i === 2 && hour >= 8 && hour < 11 ? { rain: 0.03, temp: 30 } : { temp: 36 });
  const { page, world, errors, stubbed, context } = await open(browser, { stubAlso: ['tomtom', 'weather'], world: makeWorld({ weather: snowDay, trafficFactors: [1.03] }) });
  await paste(page, [SHOP, STOPS[0], STOPS[2], STOPS[3], STOPS[4], STOPS[5], STOPS[6], STOPS[1]]);
  await saveKey(page, 'stub-key');
  await setDepart(page, '08:00');
  await toList(page);
  await page.evaluate(() => $('drawBtn').click());
  await routed(page); await settled(page);
  await top(page);

  // ---- AC1
  const wx = await page.evaluate(() => ({ n: weather ? weather.size : 0, stops: plan.stops.length, each: plan.stops.every(p => { const h = weather.get(p); return h && h.time.length >= 24 && h.temperature_2m.length === h.time.length; }),
    lats: plan.stops.map(p => p.lat.toFixed(4)).join(','), lngs: plan.stops.map(p => p.lng.toFixed(4)).join(',') }));
  const asked = new URL(world.seen.weather);
  t.check('AC1', 'A forecast is pulled for every stop on the route', wx.n === wx.stops && wx.each, `${wx.n} forecasts for ${wx.stops} places (the start and 7 stops)`);
  t.check('AC1', 'The request names each stop\'s own location', asked.searchParams.get('latitude') === wx.lats && asked.searchParams.get('longitude') === wx.lngs);
  t.check('AC1', 'It asks for hourly temperature, rain, snow and wind', ['temperature_2m', 'precipitation', 'snowfall', 'wind_gusts_10m'].every(k => asked.searchParams.get('hourly').includes(k)));
  t.check('AC1', 'It happens by itself when the route is built (no confirm step)', world.calls.weather === 1 && await page.locator('#wxBanner').count() === 1);

  // ---- AC2
  const fx = await page.evaluate(() => [{ snow: 0.5 }, { snow: 0.1 }, { temp: 31, rain: 0.02 }, { temp: 45, rain: 0.2 }, { temp: 45, rain: 0, code: 45 }, { temp: 45, rain: 0 }].map(w => wxEffect({ snow: 0, rain: 0, code: 2, temp: 40, ...w })));
  t.check('AC2', 'Snow slows a drive by 30% (50% when heavy)', fx[0][0] === 1.5 && fx[1][0] === 1.3 && fx[0][1] === 'Snow');
  t.check('AC2', 'Icy roads (32°F or below with any rain) slow a drive by 30%', fx[2][0] === 1.3 && fx[2][1] === 'Icy roads');
  t.check('AC2', 'Heavy rain slows a drive by 20%, fog by 10%, and clear weather not at all', fx[3][0] === 1.2 && fx[3][1] === 'Heavy rain' && fx[4][0] === 1.1 && fx[4][1] === 'Fog' && fx[5][0] === 1);
  const s = await simOf(page), dry = await page.evaluate(() => { const d = simulate(tripStart(), { wx: false }); return { at: plan.stops.map(p => d.at.get(p)), legs: d.legs.map(l => l.drive), end: d.end }; });
  t.check('AC2', 'The drive into the snow takes 30% longer than it would dry', Math.abs(s.legs[0].drive / dry.legs[0] - 1.3) < 0.01 && s.legs[0].kind === 'Snow', `${Math.round(dry.legs[0] / 60)} min dry, ${Math.round(s.legs[0].drive / 60)} min in snow`);
  t.check('AC2', 'The drive onto icy roads takes 30% longer', Math.abs(s.legs[1].drive / dry.legs[1] - 1.3) < 0.01 && s.legs[1].kind === 'Icy roads');
  t.check('AC2', 'Dry drives are not slowed', s.legs.slice(2).every((l, i) => Math.abs(l.drive - dry.legs[i + 2]) < 1));
  const late = s.at.map((v, i) => v - dry.at[i]);
  t.check('AC2', 'Every stop after the bad weather arrives later by the delay so far', late[1] > 60000 && late[2] > late[1] && late.slice(3).every(v => Math.abs(v - late[2]) < 1000), `+${Math.round(late[1] / 60000)} min at stop 1, +${Math.round(late[2] / 60000)} min from stop 2 on`);
  let r = (await rowsOf(page)).filter(x => x.on);
  t.check('AC2', 'The times on screen are the adjusted ones', r.slice(1).every((x, i) => Math.abs(clockMs(x.time) - s.at[i + 1]) < 60000), r.slice(1, 4).map(x => `${x.name} ${x.time}`).join(', '));

  // ---- AC3
  const banner = await text(page, '#wxBanner');
  const total = Math.round(s.wx / 60);
  t.check('AC3', 'A banner names the weather: "Snow and icy roads expected today · Arrival times were adjusted for weather"', banner.startsWith('Snow and icy roads expected today Arrival times were adjusted for weather'), banner);
  t.check('AC3', 'It shows the total weather delay', new RegExp(`Weather delay: \\+${total} min`).test(banner) && total > 0, `+${total} min`);
  const fin = banner.match(/Finish around (\d{1,2}:\d\d [AP]M)/);
  t.check('AC3', 'It shows the new finish time', !!fin && Math.abs(clockMs(fin[1]) - s.end) < 60000 && s.end > dry.end, fin && fin[1]);
  t.check('AC3', 'The banner uses the warning colours', await page.evaluate(() => { const b = $('wxBanner'), c = b && getComputedStyle(b); return !!c && c.backgroundColor === 'rgb(252, 236, 192)' && c.color === 'rgb(61, 46, 0)'; }));
  t.check('AC3', 'The stop reached in snow is tagged "Snow +N min"', r[1].tags.includes(`Snow +${Math.round(s.legs[0].wx / 60)} min`), r[1].tags.join(', '));
  t.check('AC3', 'The stop reached on icy roads is tagged "Icy roads +N min"', r[2].tags.includes(`Icy roads +${Math.round(s.legs[1].wx / 60)} min`), r[2].tags.join(', '));
  t.check('AC3', 'Stops with no weather delay of their own have no weather tag', r.slice(3).every(x => !x.tags.some(g => /\+\d+ min/.test(g))));
  t.check('AC3', 'Each later arrival shows the old time struck through under the new one', r.slice(1).every((x, i) => x.was && Math.abs(clockMs(x.was) - dry.at[i + 1]) < 60000 && clockMs(x.time) > clockMs(x.was)), r.slice(1, 4).map(x => `${x.time} (was ${x.was})`).join(', '));
  await t.shot(page, 'AC3', 'weather-banner-and-tags', 'Snow and ice on the way: the banner, the weather tags, and each old time struck through under the new one.');
  await page.evaluate(() => { rows.get(plan.stops[4]).scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC2', 'later-stops-pushed-back', 'Further down the list: every stop after the bad weather is later by the same delay.');
  // a clear day shows nothing
  world.weather = null;
  await page.evaluate(() => $('drawBtn').click());
  await page.waitForFunction(() => !!weather && building === 0, null, { timeout: 30000 });
  r = (await rowsOf(page)).filter(x => x.on);
  t.check('AC3', 'On a clear day there is no weather banner, tag or struck-through time', await page.locator('#wxBanner').count() === 0 && r.every(x => !x.was && !x.tags.some(g => /\+\d+ min/.test(g))));
  t.check('AC3', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
// A day under way: the shop and seven stops, a live traffic key (stubbed), built in the order listed, route started.
async function dayUnderWay(browser, extra = {}) {
  const ctx = await open(browser, { stubAlso: ['tomtom', 'weather'], ...extra });
  const { page } = ctx;
  await paste(page, [SHOP, ...STOPS]);
  await saveKey(page, 'stub-key');
  await setDepart(page, '08:00');
  await toList(page);
  await page.evaluate(() => $('drawBtn').click());
  await routed(page); await settled(page);
  return ctx;
}
const checkAt = async (ctx, hhmm, tapIt) => { await ctx.setNow(at(hhmm)); await tapIt(); await routed(ctx.page); };
const numOf = (page, i) => page.locator('#pts .pt').nth(i).locator('.num');

groups['SCRUM-41'] = async browser => {
  const t = recorder('SCRUM-41');
  // Count any request for the device's location, from the very first script on the page.
  const spy = () => { window.__geo = 0; const g = navigator.geolocation; if (g) for (const k of ['getCurrentPosition', 'watchPosition']) { const f = g[k].bind(g); g[k] = (...a) => { window.__geo++; return f(...a); }; } };
  const ctx = await dayUnderWay(browser, { init: spy });
  const { page, world, errors, stubbed, setNow, context } = ctx;
  const names = () => page.evaluate(() => points.map(p => p.name));

  // ---- AC1
  let r = await rowsOf(page);
  t.check('AC1', 'Before the day starts, the black button says "Start route" and numbers are not check-off buttons', await page.textContent('#mainBtn') === 'Start route' && await page.locator('#pts .num.tap').count() === 0);
  await page.locator('#mainBtn').tap();
  t.check('AC1', '"Start route" starts the day: the button becomes "Navigate to next" and the list says how to check off', await page.textContent('#mainBtn') === 'Navigate to next' && await page.locator('#tapHint').isVisible() && await page.textContent('#tapHint') === "Tap a stop's number to check it off.");
  t.check('AC1', 'Every stop starts as Not started, with its number as the check-off button', r.slice(1).every(x => x.status === null) && await page.locator('#pts .num.tap').count() === 7);
  const order0 = await names();
  await checkAt(ctx, '08:59', () => numOf(page, 1).tap());
  r = await rowsOf(page);
  t.check('AC1', 'One tap on a stop\'s number marks it Done (no confirm step)', r[1].status === 'done' && await page.locator('#checkSheet').isHidden(), r[1].name);
  t.check('AC1', 'The check-off time is saved and shown', await page.evaluate(() => points[1].doneAt) === at('08:59').getTime() && r[1].eta === '8:59 AM', r[1].eta);
  await checkAt(ctx, '10:11', () => numOf(page, 3).tap());            // out of order: stop 3 before stop 2
  r = await rowsOf(page);
  t.check('AC1', 'Stops can be checked off in any order', r[3].status === 'done' && r[2].status === null, `${r[3].name} done before ${r[2].name}`);
  t.check('AC1', 'The other stops keep their order', (await names()).join('|') === order0.join('|'));
  await top(page);
  const btns = await page.evaluate(() => [...rows.get(points[2]).querySelectorAll('.acts2 button')].map(b => b.textContent));
  t.check('AC1', 'The next stop also shows "Mark done" and "Couldn\'t finish" buttons', btns.join('|') === "✓ Mark done|Couldn't finish", btns.join(' / '));
  await t.shot(page, 'AC1', 'tap-a-number-to-mark-done', 'Two stops marked Done with one tap each, out of order. The next stop shows its check-off buttons.');
  await checkAt(ctx, '11:23', () => page.locator('#pts .pt').nth(2).locator('.mk-done').tap());
  r = await rowsOf(page);
  t.check('AC1', '"Mark done" on the card does the same in one tap', r[2].status === 'done' && r[2].eta === '11:23 AM' && await text(page, '#doneCount') === '3 done', await text(page, '#doneCount'));

  // ---- AC2
  await setNow(at('12:01'));
  const card4 = page.locator('#pts .pt').nth(4);
  await card4.locator('.mk-fail').tap();
  const sheet = await page.evaluate(() => ({ open: !$('checkSheet').hidden, title: $('ckTitle').textContent, sub: $('ckSub').textContent, reasons: [...document.querySelectorAll('#ckReasons input')].map(i => i.value), hint: $('ckReasons').querySelector('.hint').textContent, save: $('ckSave').textContent }));
  t.check('AC2', '"Couldn\'t finish" opens a sheet for that stop', sheet.open && sheet.title === "Couldn't finish" && sheet.sub === '12:01 PM · Lopez Auto Body', sheet.sub);
  t.check('AC2', 'It offers four reasons: Customer not home, Needs parts, Needs a return visit, Other', sheet.reasons.join('|') === 'Customer not home|Needs parts|Needs a return visit|Other', sheet.reasons.join(', '));
  await page.locator('#ckSave').tap();
  t.check('AC2', 'Nothing is saved until a reason is picked', await page.textContent('#ckErr') === 'Pick a reason.' && (await rowsOf(page))[4].status === null && await page.locator('#checkSheet').isVisible());
  await page.locator('#ckReasons input[value="Other"]').check();
  await page.locator('#ckSave').tap();
  t.check('AC2', '"Other" needs a note ("If you pick Other, add a note.")', sheet.hint === 'If you pick Other, add a note.' && await page.textContent('#ckErr') === 'For Other, add a note that says why.' && (await rowsOf(page))[4].status === null);
  await page.locator('#ckReasons input[value="Needs parts"]').check();
  const NOTE = 'Rooftop unit needs a new capacitor. Ordered it, about 2 days out.';
  // ---- AC3 (the note box on this sheet)
  await page.fill('#ckNote', 'x'.repeat(300));
  t.check('AC3', 'A note stops at 250 characters', await page.inputValue('#ckNote').then(v => v.length) === 250 && await page.textContent('#ckCount') === '250 / 250', await page.textContent('#ckCount'));
  await page.fill('#ckNote', NOTE);
  t.check('AC3', 'A counter shows the length as you type', await page.textContent('#ckCount') === `${NOTE.length} / 250`, await page.textContent('#ckCount'));
  t.check('AC3', 'The sheet says notes stay inside the company', /Notes stay inside the company\s*Customers never see them\./.test(await text(page, '#checkSheet .infocard')));
  await t.shot(page, 'AC2', 'reason-and-note', 'The Couldn\'t finish sheet: a reason picked and a note with its counter.');
  await page.locator('#ckSave').tap();
  await routed(page);
  r = await rowsOf(page);
  const saved = await page.evaluate(() => ({ status: points[4].status, reason: points[4].reason, note: points[4].note, doneAt: points[4].doneAt }));
  t.check('AC2', 'With a reason picked the stop is saved as Couldn\'t finish, with the reason and the time', saved.status === 'failed' && saved.reason === 'Needs parts' && saved.doneAt === at('12:01').getTime() && /^Couldn't finish: Needs parts · locked/.test(r[4].meta) && r[4].eta === '12:01 PM', r[4].meta.split(' · Add')[0]);
  t.check('AC3', 'The note is saved on that stop and shows on its card', saved.note === NOTE && await page.evaluate(() => rows.get(points[4]).querySelector('.notebox').textContent) === NOTE);
  await top(page);
  await page.evaluate(() => { rows.get(points[4]).scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC2', 'couldnt-finish-saved', 'Saved as Couldn\'t finish: the reason, the time and the note, and a Route updated card.');
  // a note on a Done stop
  await page.locator('#pts .pt').nth(1).locator('.notebtn').tap();
  const noteSheet = await page.evaluate(() => ({ title: $('ckTitle').textContent, reasons: $('ckReasons').hidden, save: $('ckSave').textContent }));
  await page.fill('#ckNote', 'Replaced blower motor. Office manager wants a quote on the back unit.');
  await page.locator('#ckSave').tap();
  t.check('AC3', 'A note can be added to a Done stop (optional)', noteSheet.title === 'Note' && noteSheet.reasons && noteSheet.save === 'Save note' && await page.evaluate(() => points[1].note) === 'Replaced blower motor. Office manager wants a quote on the back unit.');
  t.check('AC3', 'Each stop holds one note: editing replaces it', await page.locator('#pts .pt').nth(1).locator('.notebtn').textContent() === 'Edit note' && await page.locator('#pts .pt').nth(1).locator('.notebox').count() === 1);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ct-stops')));
  t.check('AC3', 'Status, check-off time, reason and note are saved in the browser', stored[4].status === 'failed' && stored[4].reason === 'Needs parts' && stored[4].note === NOTE && stored[4].doneAt > 0 && stored[1].note.startsWith('Replaced'));
  const link = Buffer.from((await page.evaluate(() => routeLink())).split('#r=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
  t.check('AC3', 'Notes are left out of share links', !/capacitor|blower|Needs parts/.test(link));
  await page.evaluate(() => { rows.get(points[1]).scrollIntoView({ block: 'start' }); });
  await t.shot(page, 'AC3', 'notes-on-stops', 'Notes on a Done stop and on the Couldn\'t-finish stop.');

  // ---- AC4
  const after = await simOf(page), st = await page.evaluate(() => ({ first: plan.stops[0].name, t0: tripStart(), legs: plan.traffic.legs.map(l => l.dur), stops: plan.stops.map(p => p.name) }));
  r = await rowsOf(page);
  t.check('AC4', 'A checked-off stop is locked: gray card, "Done · locked" or "Couldn\'t finish: reason · locked"', [1, 2, 3].every(i => /fin/.test(r[i].cls) && /^Done · locked/.test(r[i].meta)) && /fin/.test(r[4].cls) && await page.evaluate(() => getComputedStyle(rows.get(points[1])).backgroundColor) === 'rgb(235, 235, 232)');
  await page.locator('#editBtn').tap();
  const lock = await page.evaluate(() => ({ tools: [1, 2, 3, 4].map(i => !!rows.get(points[i]).querySelector('.tools')), upOf5: rows.get(points[5]).querySelector('.up').disabled, toolsOf5: !!rows.get(points[5]).querySelector('.keep') }));
  t.check('AC4', 'It can\'t be moved, removed or canceled: it has no edit controls, and no stop can be moved past it', lock.tools.every(x => !x) && lock.upOf5 && lock.toolsOf5);
  await page.locator('#editBtn').tap();
  t.check('AC4', 'Its number is no longer a button, so it can\'t be checked off twice', await page.evaluate(() => [1, 2, 3, 4].every(i => !rows.get(points[i]).querySelector('.num.tap'))) && await page.evaluate(() => { const d = points[1].doneAt; checkOff(points[1], 'done'); return points[1].doneAt === d; }));
  t.check('AC4', 'The stops left are timed again from the check-off time', st.first === 'Lopez Auto Body' && st.t0 === at('12:01').getTime() && Math.abs(after.at[1] - (st.t0 + st.legs[0] * 1000)) < 1000, `${st.stops[1]}: 12:01 PM + ${Math.round(st.legs[0] / 60)} min drive = ${r[5].time}`);
  t.check('AC4', 'Each stop left shows its new time, with the old time struck through', r.slice(5).every((x, i) => sameMinute(x.time, after.at[i + 1]) && x.was && x.was !== x.time), r.slice(5).map(x => `${x.time} (was ${x.was})`).join(', '));
  const upd = await text(page, '#updCard');
  t.check('AC4', 'A "Route updated" card says what was saved and how far the day moved', /^Route updated Lopez Auto Body was saved as Couldn't finish\. Your remaining stops moved \d+ min (earlier|later)\. Remaining drive .* Finish around /.test(upd), upd);
  // undo
  const bar = await text(page, '#undoBar');
  t.check('AC4', 'An Undo bar names the last check-off', bar === "Lopez Auto Body saved Couldn't finish · Needs parts · note added ↶ Undo", bar);
  await top(page);
  await t.shot(page, 'AC4', 'locked-and-retimed', 'Finished stops are gray and locked. The stops left are re-timed from the check-off, old times struck through.');
  await page.locator('#undoBtn').tap();
  await routed(page);
  r = await rowsOf(page);
  t.check('AC4', 'Undo puts the last stop back to Not started (and removes the note saved with it)', r[4].status === null && await page.evaluate(() => points[4].note === undefined && points[4].doneAt === undefined) && await page.locator('#undoBar').isHidden());
  t.check('AC4', 'Only the last check-off can be undone: earlier ones stay locked', r[1].status === 'done' && r[2].status === 'done' && r[3].status === 'done');
  await checkAt(ctx, '12:05', () => numOf(page, 4).tap());
  await checkAt(ctx, '12:50', () => numOf(page, 5).tap());
  t.check('AC4', 'After another check-off, Undo is for that one only', (await text(page, '#undoBar')).startsWith('Kim residence saved Done') && await page.evaluate(() => lastCheck.id === points[5].id));
  await page.locator('#undoBtn').tap(); await routed(page);
  await page.locator('#pts .pt').nth(4).locator('.notebtn').tap();
  await page.fill('#ckNote', 'Rooftop unit fixed with the spare capacitor from the van.');
  await page.locator('#ckSave').tap();

  // ---- AC5
  await page.locator('#settingsBtn').tap();
  await t.shot(page, 'AC5', 'view-as-switch', 'Settings: the View as switch (a demo switch, not real accounts).');
  await page.locator('#roleMgr').tap();
  await page.locator('#settingsSheet .done').tap();
  await top(page);
  r = await rowsOf(page);
  const mg = await page.evaluate(() => ({ title: $('hdTitle').textContent, pill: !$('viewOnly').hidden && $('viewOnly').textContent, info: $('mgrInfo') && $('mgrInfo').textContent, note: !$('viewOnlyNote').hidden && $('viewOnlyNote').textContent,
    edit: $('editBtn').hidden, bar: $('abRow').hidden, undo: $('undoBar').hidden, taps: document.querySelectorAll('#pts .num.tap, #pts .acts2, #pts .notebtn, #pts .tools, #pts .fixlink, #pts .arrivebtn').length,
    ro: [...document.querySelectorAll('#pts .cust')].every(i => i.readOnly), settings: ['driver', 'depart', 'dwell', 'roundTrip', 'trafficKey', 'optBtn', 'drawBtn', 'newDay'].every(id => $(id).disabled), count: $('doneCount').textContent }));
  t.check('AC5', 'Manager view is marked: "Sam O.\'s route", a "View only" tag, and a line at the bottom', mg.title === "Sam O.'s route" && mg.pill === 'View only' && mg.note === "View only. Managers can see stops and notes but can't change them.", mg.note);
  t.check('AC5', 'A manager sees each stop\'s status', /^Done$/.test(r[1].meta) && /^Done$/.test(r[4].meta) && r[5].status === null && r[5].tags.includes('NEXT') && mg.count === '4 checked off', mg.count);
  t.check('AC5', 'A manager sees the check-off times', r[1].eta === '8:59 AM' && r[2].eta === '11:23 AM' && r[3].eta === '10:11 AM' && r[4].eta === '12:05 PM', [1, 2, 3, 4].map(i => `${r[i].name} ${r[i].eta}`).join(', '));
  t.check('AC5', 'A manager sees the notes', await page.evaluate(() => [1, 4].every(i => rows.get(points[i]).querySelector('.notebox').textContent === points[i].note)));
  t.check('AC5', 'Every edit control is gone: no Edit, Add stop, check-off, note, undo or address-fix controls', mg.edit && mg.bar && mg.undo && mg.taps === 0 && mg.ro && await page.locator('#sideBtn').isHidden() && await page.locator('#mainBtn').isHidden());
  t.check('AC5', 'Trip settings are switched off for a manager', mg.settings);
  const tryIt = await page.evaluate(() => { const before = JSON.stringify(points); checkOff(points[5], 'done'); arrive(points[6]); addPoint(41.76, -72.68, 'x'); undoCheck(); newDay(); openCheck(points[1], 'note'); return { same: JSON.stringify(points) === before, sheet: $('checkSheet').hidden }; });
  t.check('AC5', 'Nothing a manager does changes the route (check-off, arrive, add, undo and new day all do nothing)', tryIt.same && tryIt.sheet);
  await t.shot(page, 'AC5', 'manager-view', 'Manager view: statuses, check-off times and notes, marked View only, with no edit controls.');
  // a Couldn't-finish stop in manager view
  await page.evaluate(() => { setRole('tech'); });
  await setNow(at('13:10'));
  await page.locator('#pts .pt').nth(5).locator('.mk-fail').tap();
  await page.locator('#ckReasons input[value="Customer not home"]').check();
  await page.locator('#ckSave').tap(); await routed(page);
  await page.evaluate(() => { setRole('manager'); rows.get(points[5]).scrollIntoView({ block: 'center' }); });
  r = await rowsOf(page);
  t.check('AC5', 'A Couldn\'t-finish stop shows its reason and "Needs rescheduling" to the manager', r[5].meta === "Couldn't finish: Customer not home" && r[5].tags.includes('Needs rescheduling') && r[5].eta === '1:10 PM', `${r[5].meta} · ${r[5].tags.join(', ')}`);
  await t.shot(page, 'AC5', 'manager-sees-couldnt-finish', 'Further down in manager view: the Couldn\'t-finish stop with its reason and time, and the NEXT stop.');
  await page.evaluate(() => { setRole('tech'); });
  t.check('AC5', 'Back in Tech view the controls return', await page.locator('#pts .num.tap').count() > 0 && await page.locator('#sideBtn').isVisible() && await page.evaluate(() => !$('driver').disabled));

  // ---- AC6
  const src = await page.evaluate(() => document.documentElement.outerHTML);
  t.check('AC6', 'The app never asks the device for its location (no location call anywhere in the page)', !/navigator\s*\.\s*geolocation|getCurrentPosition|watchPosition/.test(src));
  t.check('AC6', 'Through the whole day above, the browser\'s location was requested 0 times', await page.evaluate(() => window.__geo) === 0, `${await page.evaluate(() => window.__geo)} requests`);
  const keys = await page.evaluate(() => ({ stop: [...new Set(JSON.parse(localStorage.getItem('ct-stops')).flatMap(p => Object.keys(p)))].sort(), day: Object.keys(JSON.parse(localStorage.getItem('ct-day')) || {}), all: Object.keys(localStorage).sort() }));
  t.check('AC6', 'What is saved for the day is check-off times, reasons and notes: no position of the tech', keys.day.sort().join(',') === 'leave,startedAt' && !keys.stop.some(k => /gps|position|coords|accuracy|heading|speed/i.test(k)) && keys.stop.includes('doneAt'), `stop fields: ${keys.stop.join(', ')}`);
  await page.evaluate(() => { setRole('manager'); document.querySelector('aside').scrollTop = 0; });
  t.check('AC6', 'Manager view says "Check-off times only. No live location is shown."', await text(page, '#mgrInfo') === 'Check-off times only No live location is shown.');
  await t.shot(page, 'AC6', 'no-live-location', 'Manager view states it: check-off times only, no live location.');
  t.check('AC6', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
groups['SCRUM-54'] = async browser => {
  const t = recorder('SCRUM-54');
  // Light snow over Glastonbury around midday, so the weather has something to say when the route is re-ordered.
  const snow = (i, hour, day, lat, lng) => (Math.abs(lat - 41.7069) < 0.01 && Math.abs(lng + 72.609) < 0.01 && hour >= 11 && hour < 16 ? { snow: 0.2, temp: 30 } : { temp: 34 });
  const ctx = await dayUnderWay(browser, { world: makeWorld({ weather: snow }) });
  const { page, world, errors, stubbed, setNow, context } = ctx;
  await page.locator('#mainBtn').tap();
  await checkAt(ctx, '08:22', () => numOf(page, 1).tap());
  await checkAt(ctx, '09:25', () => numOf(page, 2).tap());
  await checkAt(ctx, '10:48', () => numOf(page, 3).tap());
  await checkAt(ctx, '11:49', () => page.locator('#pts .pt').nth(4).locator('.arrivebtn').tap());
  let r = await rowsOf(page);
  t.check('AC1', 'Before the change: three stops are Done and the fourth is "In progress · locked"', [1, 2, 3].every(i => r[i].status === 'done') && r[4].label === 'ARRIVED' && r[4].time === '11:49 AM' && r[4].tags.includes('In progress · locked') && await text(page, '#doneCount') === '3 done · 1 in progress', await text(page, '#doneCount'));
  const before = { names: r.map(x => x.name), calls: { ...world.calls } };

  // ---- add a stop at 11:58
  await setNow(at('11:58'));
  await page.locator('#sideBtn').tap();
  t.check('AC1', 'The Add a stop sheet says "Finished stops stay put. Only your remaining stops get re-ordered."', /Finished stops stay put\s*Only your remaining stops get re-ordered\./.test(await text(page, '#dayInfo')));
  await page.fill('#custName', 'Nguyen residence');
  await page.locator('#addr').pressSequentially('27 West Main St, New Britain', { delay: 15 });
  await page.waitForSelector('#addrResults li:not(.empty)', { timeout: 30000 });
  await page.locator('#addr').press('Enter');
  await page.waitForFunction(() => points.length === 9 && !!plan && building === 0 && redrawTimer === null, null, { timeout: 60000 });
  await settled(page);
  if (await page.locator('#addSheet.open').count()) await page.locator('#addSheet .done').tap();
  await toList(page); await top(page);
  r = await rowsOf(page);
  const now = { names: r.map(x => x.name), plan: await page.evaluate(() => ({ stops: plan.stops.map(p => p.name), optimized: plan.optimized, t0: tripStart(), home: plan.home && plan.home.name })) };

  // ---- AC1
  t.check('AC1', 'The three Done stops are exactly where they were', now.names.slice(0, 4).join('|') === before.names.slice(0, 4).join('|') && [1, 2, 3].every(i => r[i].status === 'done' && /fin/.test(r[i].cls)), now.names.slice(1, 4).join(', '));
  t.check('AC1', 'Their check-off times did not change', r[1].eta === '8:22 AM' && r[2].eta === '9:25 AM' && r[3].eta === '10:48 AM');
  t.check('AC1', 'The stop in progress stays put too, still "In progress · locked"', now.names[4] === before.names[4] && r[4].tags.includes('In progress · locked') && r[4].time === '11:49 AM', now.names[4]);
  t.check('AC1', 'Only the stops not yet done changed places: the new stop moved up from the end of the list', now.names.indexOf('Nguyen residence') < 8 && now.names.indexOf('Nguyen residence') > 4 && now.names.slice(5).sort().join('|') === [...before.names.slice(5), 'Nguyen residence'].sort().join('|'), `now: ${now.names.slice(5).join(' → ')}`);
  t.check('AC1', 'The re-ordered route begins at the stop the tech is at and still ends back at the shop', now.plan.stops[0] === 'Lopez Auto Body' && now.plan.optimized && now.plan.home === 'Shop' && now.plan.stops.slice(1).join('|') === now.names.slice(5).join('|'));
  await t.shot(page, 'AC1', 'finished-stops-stay-put', 'After adding a stop at 11:58 AM: the Route updated card, with the Done stops and the stop in progress unchanged.');

  // ---- AC2
  const upd = await text(page, '#updCard');
  t.check('AC2', 'A "Route updated" card says what was added, when, and that current traffic and weather were used', upd.startsWith('Route updated Nguyen residence was added at 11:58 AM. Your remaining stops were re-ordered using current traffic and weather.'), upd);
  t.check('AC2', 'The card shows Remaining drive and Finish around', /Remaining drive \d.* Finish around ~?\d{1,2}:\d\d [AP]M/.test(upd));
  const w = new URL(world.seen.weather);
  t.check('AC2', 'The weather was asked for again at the moment of the change, for the stops still to do (the new one included)', world.calls.weather > before.calls.weather && w.searchParams.get('latitude').split(',').includes('41.6681'), `${world.calls.weather - before.calls.weather} forecast request(s)`);
  const asked = world.urls.tomtom.slice(before.calls.tomtom);
  t.check('AC2', 'Live traffic was asked for again at that moment: the candidate orders are timed for "now"', asked.filter(u => !/departAt/.test(u)).length >= 2 && asked.every(u => /traffic=true/.test(u)), `${asked.length} request(s): two orders compared for now, then the new route`);
  const unit = await page.evaluate(() => {
    const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' }, now = Date.now(), hour = { time: [Math.floor(now / 1000) - 60], temperature_2m: [30], precipitation_probability: [90], precipitation: [0], snowfall: [0.2], weather_code: [73], wind_gusts_10m: [5] };
    const clear = { ...hour, snowfall: [0], weather_code: [2] }, M = [[0, 100, 100], [100, 0, 100], [100, 100, 0]];
    return { out: costNow(M, [a, b, c], new Map([[a, clear], [b, hour], [c, clear]]), now), tm: trafficMult(now) };
  });
  t.check('AC2', 'In the re-order, every drive is weighed by the traffic level now and the weather now at the stop it leads to', Math.abs(unit.out[0][1] - 100 * unit.tm * 1.3) < 1e-6 && Math.abs(unit.out[0][2] - 100 * unit.tm) < 1e-6 && Math.abs(unit.out[2][1] - 100 * unit.tm * 1.3) < 1e-6, `drives into the snowy stop cost 30% more (traffic factor ${unit.tm.toFixed(2)})`);
  const s = await simOf(page), tr = await page.evaluate(() => plan.traffic);
  t.check('AC2', 'The new times start from now, at the stop in progress, and use the live drive times', now.plan.t0 === at('11:49').getTime() + 45 * 60000 && tr.source === 'live' && s.legs.every((l, i) => l.drive >= tr.legs[i].dur - 1), `leaves ${r[4].name} at 12:34 PM`);
  const snowy = r.find(x => x.name === 'Walsh residence');
  t.check('AC2', 'The weather at the time shows in the new times: the snowy stop is tagged with its delay', !!snowy && snowy.tags.some(g => /^Snow \+\d+ min$/.test(g)), snowy && snowy.tags.join(', '));
  await page.evaluate(() => { rows.get(points.find(p => p.isNew)).scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC2', 'reordered-with-traffic-and-weather', 'The remaining stops in their new order, with the new stop slotted in and the live traffic and weather tags.');

  // ---- AC3
  const nw = () => page.evaluate(() => { const p = points.find(x => x.name === 'Nguyen residence'); return { isNew: !!p.isNew, card: !!rows.get(p).querySelector('.tag.new'), pin: !!markers.get(p).getElement().querySelector('.pin-new'), others: points.filter(x => x !== p && x.isNew).length }; });
  let n = await nw();
  t.check('AC3', 'The stop added during the day is tagged NEW on its card', n.isNew && n.card && n.others === 0);
  t.check('AC3', 'Its pin carries the NEW flag', n.pin);
  await checkAt(ctx, '12:36', () => numOf(page, 4).tap());
  n = await nw();
  t.check('AC3', 'The tag stays after another stop is checked off', n.isNew && n.card && n.pin);
  await page.evaluate(() => $('optBtn').click()); await routed(page);
  n = await nw();
  t.check('AC3', 'The tag stays after the remaining stops are optimized again', n.isNew && n.card && (await rowsOf(page)).slice(1, 5).every(x => x.status === 'done'));
  await page.reload(); await page.evaluate(() => document.fonts.ready); await ctx.prep();
  await routed(page);                      // a reload during the day draws the rest of the route again by itself
  n = await page.evaluate(() => { const p = points.find(x => x.name === 'Nguyen residence'); return { isNew: !!p.isNew, card: !!rows.get(p).querySelector('.tag.new'), pin: !!markers.get(p).getElement().querySelector('.pin-new') }; });
  t.check('AC3', 'The tag is still there after the page is reloaded', n.isNew && n.card && n.pin);
  await toMap(page);
  await page.evaluate(() => { sel = null; fitMap(L.latLngBounds(points.filter(p => !finished(p)).map(p => [p.lat, p.lng])), { padding: [34, 34], animate: false }); });
  await tiles(page);
  await t.shot(page, 'AC3', 'new-flag-on-the-pin', 'On the map: the new stop\'s pin carries the NEW flag.');
  await toList(page);
  await page.evaluate(() => { rows.get(points.find(p => p.isNew)).scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC3', 'new-tag-on-the-card', 'In the list: the NEW tag on the added stop.');
  await page.evaluate(() => newDay());
  t.check('AC3', 'The tag is cleared only when a new day is started', await page.evaluate(() => points.every(p => !p.isNew && !p.status)));
  t.check('AC3', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

// =====================================================================================================================
// SCRUM-38. Part A uses a made-up hill, so that there is always one steep street with no other way and one hill that can
// be walked around: the walking router and the elevation are stubs there. Part B (skipped with --stub) is the same door
// list on the real streets with the real router and real elevation.
const { PARK, DOORS, STREETS, doorCsv } = require('./canvass-fixture');
const { hav } = require('./stubs');
// The made-up hill: west of longitude -72.9462 the ground is at 96 m, east of -72.9438 at 136 m, and it climbs 40 m in
// between (about 20%). North of latitude 41.6795 the same climb is spread out over 660 m (about 6%): the flatter way.
const hill = (lat, lng) => {
  const ramp = (w, e) => 96 + 40 * Math.min(1, Math.max(0, (lng - w) / (e - w)));
  const k = Math.min(1, Math.max(0, (lat - 41.6785) / 0.0010));
  return ramp(-72.9462, -72.9438) * (1 - k) + ramp(-72.9480, -72.9400) * k;
};
// Metres from a point to a street line (to its nearest segment, not just its nearest corner).
const offLine = (line, p) => {
  const kx = 111320 * Math.cos(p[0] * Math.PI / 180), ky = 110540; let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1][1] - p[1]) * kx, ay = (line[i - 1][0] - p[0]) * ky, bx = (line[i][1] - p[1]) * kx, by = (line[i][0] - p[0]) * ky;
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / Math.max(1e-9, dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t));
  }
  return best;
};
const streetAt = (pt, max = 160) => { let best = null, bd = max; for (const s of STREETS) { const d = offLine(s.line, pt); if (d < bd) { bd = d; best = s.name; } } return best; };
// The pretend walking router: along a street it follows the street. Between streets it goes straight when hills are fine,
// and round by the north when asked to avoid hills and the straight way would cross the steep band.
const walkPath = (a, b, hills) => {
  const same = STREETS.some(s => offLine(s.line, a) < 30 && offLine(s.line, b) < 30), crosses = (a[1] < -72.9462 && b[1] > -72.9438) || (b[1] < -72.9462 && a[1] > -72.9438);
  if (!same && crosses && hills < 0.5) return [a, [41.6800, a[1]], [41.6800, b[1]], b];
  return [a, b];
};
const hillWorld = () => makeWorld({ elevation: hill, walkPath, streets: STREETS, streetName: (a, b) => streetAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) });
const walked = page => page.waitForFunction(() => walkBusy === 0 && walkTimer === null && (!!walk || !!walkErr), null, { timeout: 150000 });
const walkOf = page => page.evaluate(() => walk && ({ dist: walk.dist, time: walk.time, doors: walk.doors, elevFailed: walk.elevFailed, flat: walk.flat.dist, hilly: walk.hilly.dist,
  first: walk.flat.latlngs[0], last: walk.flat.latlngs[walk.flat.latlngs.length - 1], park: [walk.park.lat, walk.park.lng],
  stops: walk.stops.map(s => ({ street: s.street, first: s.first, last: s.last, nums: s.doors.map(p => p.num) })),
  steep: walk.steep.map(s => ({ street: s.street, pct: s.pct, very: s.very, first: s.first, leg: s.leg })), avoided: walk.avoided.map(s => ({ street: s.street, pct: s.pct, very: s.very, first: s.first, leg: s.leg, mid: s.mid })),
  detours: walk.detours.map(d => ({ names: d.names, n: d.latlngs.length })), offRoute: walk.avoided.every(s => !walk.flat.latlngs.some(q => map.distance(q, s.mid) < 30)) }));
const tick = async (page, name, on) => { const box = page.locator('.strow', { hasText: name }).locator('input'); if (on) await box.check(); else await box.uncheck(); };

groups['SCRUM-38'] = async browser => {
  const t = recorder('SCRUM-38');
  const live = !STUB.has('valhalla');
  const a = await open(browser, { stubAlso: ['valhalla', 'elevation', 'photon'], world: hillWorld(), now: at('09:40') });
  const { page, world, errors } = a;
  await setDepart(page, '10:00');

  // ---- AC1
  const modes = await page.locator('#modes button').allInnerTexts();
  t.check('AC1', 'The header has a switch with "Drive route" and "Canvass (walk)"', modes.slice(0, 2).join(' / ') === 'Drive route / Canvass (walk)' && await page.locator('#modes').isVisible(), modes.join(' / '));
  await paste(page, [SHOP, STOPS[0]]);                                     // a drive route first, to see that it is left alone
  await page.locator('#modes [data-mode=canvass]').tap();
  t.check('AC1', 'Canvass mode opens on "Choose your area", with its own empty list', await page.textContent('#hdTitle') === 'Choose your area' && await page.evaluate(() => points.length === 0 && canvass()) && await text(page, '#hdWho') === 'Sam O. · Canvasser');
  await importCsv(page, 'federal-hill-doors.csv', doorCsv());
  await toList(page); await top(page);
  let streets = await page.evaluate(() => streetList().map(g => ({ name: g.name, doors: g.doors.length, on: g.on })));
  const rowsTxt = await page.locator('.strow').allInnerTexts();
  t.check('AC1', 'Doors are grouped by street, each with its door count', streets.map(s => `${s.name} ${s.doors}`).join(', ') === 'Valley Street 4, Center Street 12, Bellevue Avenue 7, Maple Court 4, Federal Street 9, Maple Street 3' && rowsTxt[1].replace(/\s+/g, ' ').trim() === 'Center Street 12 doors', rowsTxt.map(r => r.replace(/\s+/g, ' ').trim()).join(' · '));
  t.check('AC1', 'The canvass list is saved on its own; the drive route is untouched', await page.evaluate(() => JSON.parse(localStorage.getItem('ct-canvass')).length === 40 && JSON.parse(localStorage.getItem('ct-stops')).length === 2));
  await tick(page, 'Federal Street', false); await tick(page, 'Maple Street', false);
  streets = await page.evaluate(() => streetList().map(g => g.on));
  t.check('AC1', 'Unticking a street leaves it out: the count below follows', streets.join() === 'true,true,true,true,false,false' && await page.textContent('#abNote') === '4 streets · 27 doors', await page.textContent('#abNote'));
  t.check('AC1', 'Doors on unticked streets turn gray on the map', await page.evaluate(() => document.querySelectorAll('.door.out').length) === 12 && await page.evaluate(() => document.querySelectorAll('.door:not(.out)').length) === 27);
  await t.shot(page, 'AC1', 'choose-your-streets', 'Choose your area: streets with door counts, two of them unticked, and where you parked.');
  // the area: towns picked on the map
  await page.evaluate(() => toggleTown('Hartford'));
  const out = await page.evaluate(() => ({ note: $('abNote').textContent, off: $('mainBtn').disabled, rows: [...document.querySelectorAll('.strow small')].map(x => x.textContent) }));
  t.check('AC1', 'Towns picked on the map are the area: with another town picked, these doors are outside it', out.off && out.rows.every(x => /outside the area/.test(x)), out.rows[0]);
  await page.evaluate(() => { toggleTown('Hartford'); toggleTown('Bristol'); });
  t.check('AC1', 'With Bristol picked the doors are in the area again', await page.textContent('#abNote') === '4 streets · 27 doors' && !await page.evaluate(() => $('mainBtn').disabled) && /Area: Bristol/.test(await text(page, '#pts')));
  await page.evaluate(() => toggleTown('Bristol'));
  // a door dropped on the map
  await page.evaluate(() => { setMode('point'); map.fire('click', { latlng: L.latLng(41.676360, -72.943900) }); setMode('town'); });
  await page.waitForFunction(() => points.length === 41 && points[40].street === 'Center Street', null, { timeout: 30000 });
  t.check('AC1', 'A door dropped on the map joins the street it is on', await page.evaluate(() => streetList().find(g => g.name === 'Center Street').doors.length) === 13);
  await page.locator('#editBtn').tap();
  await page.locator('.doorchips .chip').filter({ hasText: /^Center Street ×$/ }).tap();
  await page.locator('#editBtn').tap();
  t.check('AC1', 'In Edit, a single door can be removed', await page.evaluate(() => points.length === 40));

  // ---- build the walk
  t.check('AC2', 'Before the walk is built the button says "Build walking route"', await page.textContent('#mainBtn') === 'Build walking route');
  await page.locator('#mainBtn').tap();
  await walked(page);
  let w = await walkOf(page);
  const near = (p, q) => hav(p, q) < 25;

  // ---- AC2
  t.check('AC2', 'The walk starts where you parked', w && near(w.first, w.park), `${PARK.address}`);
  t.check('AC2', 'The walk ends where you parked', w && near(w.last, w.park));
  t.check('AC2', 'The parking spot is a P pin', await page.evaluate(() => { const el = markers.get(points[0]).getElement().querySelector('.pin.park'); return !!el && el.textContent === 'P'; }));
  await toMap(page); await tiles(page);
  t.check('AC2', 'On the map the header says "Today\'s canvass · Starts and ends at P"', await page.textContent('#hdTitle') === "Today's canvass" && await page.textContent('#hdCount') === 'Starts and ends at P');
  await toList(page); await top(page);
  const cards = await page.evaluate(() => [...document.querySelectorAll('#pts .endcard')].map(c => c.innerText.replace(/\s+/g, ' ').trim()));
  t.check('AC2', 'The door order begins with "Start" at the parking spot and its leaving time', /^P Start: Valley Street, Bristol Where you parked LEAVE 10:00 AM$/.test(cards[0]), cards[0]);
  t.check('AC2', 'It ends with "Back to where you parked"', /^P Back to where you parked/.test(cards[1]), cards[1]);
  t.check('AC2', 'A canvass walk is always a round trip (the setting is fixed)', await page.evaluate(() => $('roundTrip').disabled));

  // ---- AC3
  const asked = world.urls.valhalla.filter(u => u.path.endsWith('/route')).map(u => u.body.costing_options.pedestrian.use_hills);
  t.check('AC3', 'The walk is routed twice by the walking router: avoiding hills (use_hills 0) and not minding them (use_hills 1)', asked.includes(0) && asked.includes(1) && world.urls.valhalla.every(u => !u.body.costing || u.body.costing === 'pedestrian'), `use_hills asked: ${[...new Set(asked)].join(' and ')}`);
  t.check('AC3', 'Elevation is sampled along both routes', world.urls.valhalla.some(u => u.path.endsWith('/height') && u.body.shape.length > 100) && w && !w.elevFailed, `${world.urls.valhalla.filter(u => u.path.endsWith('/height')).reduce((n, u) => n + u.body.shape.length, 0)} points`);
  const unit = await page.evaluate(() => { const prof = pcts => { let e = 100; return pcts.flatMap(p => [0, 1]).map((_, i) => ({ ll: [41.67 + i * 0.0002, -72.94], d: i * 25, i, e: (e += (pcts[Math.floor(i / 2)] || 0) * 0.25) })); };
    const run = pct => steepPieces(prof([0, 0, pct, pct, 0, 0]), []).map(s => [s.pct, s.very]); return { seven: run(7), eight: run(8), ten: run(10) }; });
  t.check('AC3', 'A grade under 8% is not flagged; 8% is Steep; 10% is Very steep', unit.seven.length === 0 && unit.eight.length === 1 && unit.eight[0][0] === 8 && !unit.eight[0][1] && unit.ten.length === 1 && unit.ten[0][1], `7% → ${unit.seven.length} flags, 8% → Steep, 10% → Very steep`);
  const on = w.steep.filter(s => s.first), off = w.avoided.filter(s => s.first);
  t.check('AC3', 'The steep street that has doors on it is flagged, with its grade', on.length === 1 && on[0].street === 'Center Street' && on[0].pct >= 10 && on[0].very, `${on[0] && on[0].street} ${on[0] && on[0].pct}%`);
  t.check('AC3', 'A hill between two streets is avoided: the route goes round by a flatter way', off.length === 1 && off[0].pct >= 8 && w.offRoute && w.detours.length >= 1 && w.flat > w.hilly, `${off[0] && off[0].pct}% hill avoided; the walk is ${Math.round(w.flat - w.hilly)} m longer for it`);
  const banner = await text(page, '#steepBanner');
  t.check('AC3', 'A banner counts them: "2 steep stretches flagged, 1 avoided."', banner.startsWith('2 steep stretches flagged, 1 avoided.') && /is skipped by a flatter way/.test(banner) && /Center Street \(\d+%\) has no flatter way\./.test(banner), banner);
  const drawn = await page.evaluate(() => ({ red: [...document.querySelectorAll('path.avoided')].map(p => p.getAttribute('stroke')), amber: [...document.querySelectorAll('path.onlyway')].map(p => p.getAttribute('stroke')), dashed: [...document.querySelectorAll('path.flatter')].map(p => p.getAttribute('stroke-dasharray')),
    labels: [...document.querySelectorAll('.steep-lbl')].map(l => l.textContent) }));
  t.check('AC3', 'On the map the avoided hill is red and labelled "… · avoided"', drawn.red.length >= 1 && drawn.red.every(c => c === '#c0392b') && drawn.labels.some(l => /^(Very steep|Steep) \d+% · avoided$/.test(l)), drawn.labels.find(l => /avoided/.test(l)));
  t.check('AC3', 'The steep stretch with no other way is amber and labelled "… · only way"', drawn.amber.length >= 1 && drawn.amber.every(c => c === '#E2A31B') && drawn.labels.some(l => /^(Very steep|Steep) \d+% · only way$/.test(l)), drawn.labels.find(l => /only way/.test(l)));
  t.check('AC3', 'The flatter way is drawn dashed', drawn.dashed.length >= 1 && drawn.dashed.every(Boolean));
  const tagsOf = await page.evaluate(() => ({ center: [...rows.get(walk.stops.find(s => s.street === 'Center Street').inn).querySelectorAll('.tag')].map(x => x.textContent), legs: [...document.querySelectorAll('#pts .wleg')].map(l => l.innerText.replace(/\s+/g, ' ').trim()) }));
  t.check('AC3', 'In the door order, the steep street carries "… · no flatter way"', tagsOf.center.length === 1 && /^Very steep \d+% · no flatter way$/.test(tagsOf.center[0]), tagsOf.center[0]);
  t.check('AC3', 'The walk that goes round says which hill it skips', tagsOf.legs.some(l => /walk via .* Skips .* hill \d+%$/.test(l)), tagsOf.legs.find(l => /Skips/.test(l)));
  await toMap(page); await tiles(page);
  await t.shot(page, 'AC3', 'steep-flagged-and-avoided', 'Made-up hill (stubbed elevation and router): the hill between streets is avoided by the dashed flatter way; the steep street with doors is the only way.');

  // ---- AC4
  const info = await text(page, '#walkInfo');
  await toList(page); await top(page);
  const tiles3 = await page.evaluate(() => [...document.querySelectorAll('.walkcard .tiles div')].map(d => d.innerText.replace(/\s+/g, ' ').trim()));
  t.check('AC4', 'Total distance is shown', tiles3[0] === `Distance ${(w.dist / 1609.344).toFixed(1)} mi`, tiles3[0]);
  t.check('AC4', 'Total walking time is shown', tiles3[1] === `Walking ${Math.round(w.time / 60)} min`, tiles3[1]);
  t.check('AC4', 'The number of doors is shown', tiles3[2] === 'Doors 27' && w.doors === 27, tiles3[2]);
  t.check('AC4', 'The same totals show on the map', info.startsWith(`${(w.dist / 1609.344).toFixed(1)} mi · ${Math.round(w.time / 60)} min · 27 doors`), info.slice(0, 60));
  const grp = await page.evaluate(() => [...document.querySelectorAll('#pts .pt.grp')].map(g => ({ num: g.querySelector('.num').textContent, street: g.querySelector('.nm').textContent, doors: g.querySelector('.addr').textContent, range: g.querySelector('.eta').innerText.replace(/\s+/g, ' ') })));
  t.check('AC4', 'The door order lists the streets in walking order, each with its door range', grp.length === 4 && grp.every((g, i) => g.street === w.stops[i].street && g.range === `DOORS ${w.stops[i].first}–${w.stops[i].last}` && g.num === String(w.stops[i].first)), grp.map(g => `${g.street} ${g.range.replace('DOORS ', '')}`).join(' → '));
  t.check('AC4', 'Door ranges run on from street to street (1 to 27, no gaps)', w.stops[0].first === 1 && w.stops.every((s, i) => i === 0 || s.first === w.stops[i - 1].last + 1) && w.stops[3].last === 27);
  const want = Object.fromEntries(['Valley Street', 'Center Street', 'Bellevue Avenue', 'Maple Court'].map(n => [n, DOORS.filter(d => d.address.includes(n)).map(d => d.address.split(' ')[0])]));
  t.check('AC4', 'Each street lists its door numbers in the order they are walked', grp.every((g, i) => { const got = g.doors.split(', '), all = want[g.street]; return got.join() === all.join() || got.join() === all.slice().reverse().join(); }), `${grp[1].street}: ${grp[1].doors}`);
  t.check('AC4', 'Doors on unticked streets are not in the order', !grp.some(g => /Federal|Maple Street/.test(g.street)));
  t.check('AC4', 'Between streets it shows how far the walk is', tagsOf.legs.length === 5 && tagsOf.legs.every(l => /^(\d+ ft|\d+\.\d mi) walk/.test(l)), tagsOf.legs.slice(0, 3).join(' | '));
  t.check('AC4', 'The last card sums it up: distance, walking time, doors', new RegExp(`${(w.dist / 1609.344).toFixed(1)} mi · ${Math.round(w.time / 60)} min walking · 27 doors$`).test(cards[1]));
  t.check('AC4', 'Each street has a numbered pin at its first door', await page.evaluate(() => { const got = []; walkPins.eachLayer(m => got.push(m.getElement().textContent.trim())); return got.sort((x, y) => x - y).join(); }) === w.stops.map(s => s.first).sort((x, y) => x - y).join());
  t.check('AC4', 'In List view the header says "Door order" and the door count', await page.textContent('#hdTitle') === 'Door order' && await page.textContent('#hdCount') === '27 doors');
  await t.shot(page, 'AC4', 'door-order', 'Door order: totals, then each street in walking order with its doors and range, and the steep note.');
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 99999; });
  await t.shot(page, 'AC4', 'door-order-end', 'The end of the door order: the walk back (round the hill) and the totals.');
  // changing the streets redraws the walk by itself
  await tick(page, 'Federal Street', true);
  await walked(page);
  const w2 = await walkOf(page);
  t.check('AC1', 'Ticking a street after the walk is built redraws the walk with it', w2.doors === 36 && w2.stops.some(s => s.street === 'Federal Street'), `${w2.doors} doors on ${w2.stops.length} streets`);
  // moving the parking spot
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 99999; });
  await page.locator('#parkChange').tap();
  await page.evaluate(() => map.fire('click', { latlng: L.latLng(41.680700, -72.945300) }));
  await page.waitForFunction(() => points[0].street === 'Federal Street', null, { timeout: 30000 });
  await walked(page);
  const w3 = await walkOf(page);
  t.check('AC2', '"Change" moves the parking spot, and the walk then starts and ends there', near(w3.park, [41.6807, -72.9453]) && near(w3.first, w3.park) && near(w3.last, w3.park) && await page.evaluate(() => points[0].label) === 'Federal Street', 'now parked on Federal Street');
  await page.locator('#modes [data-mode=drive]').tap();
  t.check('AC1', 'Back in "Drive route" the drive stops are as they were', await page.evaluate(() => !canvass() && points.length === 2 && points[0].name === 'Shop') && await page.textContent('#hdTitle') === 'Build route');
  t.check('AC4', 'No script errors', errors.length === 0, errors.join('; '));
  await a.context.close();

  // ---- Part B: the same door list on the real streets, with the real walking router and real elevation
  if (live) {
    const b = await open(browser, { now: at('09:40') });
    const lp = b.page;
    await setDepart(lp, '10:00');
    await lp.locator('#modes [data-mode=canvass]').tap();
    await importCsv(lp, 'federal-hill-doors.csv', doorCsv());
    await toList(lp);
    await tick(lp, 'Valley Street', false); await tick(lp, 'Maple Street', false);
    await lp.locator('#mainBtn').tap();
    await walked(lp);
    const r = await walkOf(lp), err = await lp.evaluate(() => walkErr);
    t.check('AC4', 'Real streets (Federal Hill, Bristol): the live walking router returns a walk for 4 streets and 32 doors', !!r && r.doors === 32 && r.dist > 1500 && r.time > 600, r ? `${(r.dist / 1609.344).toFixed(1)} mi, ${Math.round(r.time / 60)} min` : err);
    t.check('AC2', 'Real streets: the walk starts and ends at the parking spot', !!r && hav(r.first, r.park) < 60 && hav(r.last, r.park) < 60);
    const real = r ? r.steep.filter(s => s.first) : [];
    t.check('AC3', 'Real terrain: real elevation flags Center Street, which climbs Federal Hill', !!r && !r.elevFailed && real.some(s => s.street === 'Center Street' && s.pct >= 8), real.map(s => `${s.street || 'unnamed'} ${s.pct}%`).join(', '));
    await toMap(lp); await tiles(lp);
    await t.shot(lp, 'AC3', 'real-terrain-federal-hill', 'Real streets and real elevation (Federal Hill, Bristol; made-up house numbers): the steep stretches found, all with no flatter way here.');
    await toList(lp); await top(lp);
    await t.shot(lp, 'AC4', 'real-door-order', 'The same real-streets walk as a door order.');
    // a real case where the walking router does go round a hill
    await lp.evaluate(() => { $('editBtn').click(); $('clearPts').click(); });
    await lp.evaluate(() => { setMode('point'); for (const [la, ln] of [[41.6790, -72.9470], [41.6740, -72.9390], [41.6744, -72.9396]]) map.fire('click', { latlng: L.latLng(la, ln) }); setMode('town'); });
    await lp.waitForFunction(() => points.length === 3 && points.every(p => p.street), null, { timeout: 90000 }).catch(() => {});
    await lp.locator('#mainBtn').tap();
    await walked(lp);
    const r2 = await walkOf(lp);
    const av = r2 ? r2.avoided.filter(s => s.first) : [];
    t.check('AC3', 'Real terrain: where the router finds a flatter way round a hill, the app shows the hill as avoided', !!r2 && !r2.elevFailed && (av.length === 0 || (r2.offRoute && r2.flat > r2.hilly)), r2 ? (av.length ? `${av.map(s => `${s.street || 'an unnamed path'} ${s.pct}%`).join(', ')} avoided; the walk is ${(r2.flat / 1609.344).toFixed(2)} mi instead of ${(r2.hilly / 1609.344).toFixed(2)} mi` : 'the router found no flatter way on this run') : await lp.evaluate(() => walkErr));
    await toMap(lp); await tiles(lp);
    if (av.length) await t.shot(lp, 'AC3', 'real-hill-avoided', 'Real streets and real elevation: parked on North Main Street with doors near High Street, the walk goes round a steep stretch (red) by the dashed flatter way.');
    t.check('AC3', 'No script errors on the real-streets run', b.errors.length === 0, b.errors.join('; '));
    await b.context.close();
  }
  return t.finish({ stubbed: [...a.stubbed], note: live ? 'The criterion checks use a made-up hill (stubbed walking router and elevation) so that both cases always occur. The "real streets" checks and screenshots use the live walking router and live elevation.' : 'Stubbed run: the walking router and the elevation are stubs with a made-up hill.' });
};

// =====================================================================================================================
const { JOBS, jobsCsv } = require('./territory-fixture');
groups['SCRUM-40'] = async browser => {
  const t = recorder('SCRUM-40');
  const ctx = await open(browser, {});
  const { page, world, errors, stubbed, setNow, context } = ctx;
  const state = () => page.evaluate(() => { const b = terr.jobs.length ? balance() : null; return { techs: terr.techs.map(x => x.name), jobs: terr.jobs.length, gap: b && b.gap, hi: b && b.hi.tech.name, lo: b && b.lo.tech.name,
    rows: b && b.rows.map(r => ({ name: r.tech.name, n: r.n, mins: r.mins, drive: r.drive, work: r.work, text: fmtHM(r.work) })),
    streets: terrStreets().map(s => ({ key: s.key, street: s.street, town: s.town, n: s.jobs.length, tech: (techOf(s.tech) || {}).name, mins: s.jobs.reduce((a, j) => a + j.mins, 0) })), whole: terr.jobs.every(j => !!terr.assign[j.street + '|' + j.town]) }; });
  const bars = () => page.evaluate(() => [...document.querySelectorAll('#workCard .tbar')].map(b => ({ name: b.querySelector('span').textContent, text: b.querySelector('i').textContent, over: b.querySelector('i').classList.contains('over') })));
  const sheet = () => text(page, '#terrSheet .modal-card');
  const openStreetRow = name => page.locator('#streetList .sbtn').filter({ hasText: name }).first().tap();

  // ---- into manager view and the Territories screen
  await page.evaluate(() => setRole('manager'));
  await page.locator('#modes [data-mode=terr]').tap();
  t.check('AC1', 'Managers have a Territories screen, with a list of techs', await page.textContent('#hdTitle') === 'Territories' && await page.textContent('#hdCount') === '3 techs' && await text(page, '#hdWho') === 'Manager view' && await page.locator('#techList .tname').count() === 3);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), (async () => { await toList(page); await page.locator('#jobsImport').tap(); })()]);
  await fc.setFiles({ name: 'thursday-jobs.csv', mimeType: 'text/csv', buffer: Buffer.from(jobsCsv()) });
  await page.waitForFunction(n => terr.jobs.length === n && !terrBusy && !!terrM, JOBS.length, { timeout: 120000 });
  let s = await state();

  // ---- AC1
  t.check('AC1', 'The day\'s jobs come in from a file (or the stop list) and are split between the techs at once', s.jobs === 39 && s.whole && s.rows.every(r => r.n > 0), s.rows.map(r => `${r.name} ${r.n} stops`).join(', '));
  const byStreet = await page.evaluate(() => { const m = {}; terr.jobs.forEach(j => { const k = j.street + '|' + j.town; (m[k] = m[k] || new Set()).add(terr.assign[k]); }); return Object.values(m).every(x => x.size === 1); });
  t.check('AC1', 'Territories are made of whole streets: every stop on a street has the same tech', byStreet && s.streets.length === 21, `${s.streets.length} streets, ${s.streets.filter(x => x.n > 1).length} of them with more than one stop`);
  t.check('AC1', 'There is one territory per tech', new Set(s.streets.map(x => x.tech)).size === 3 && s.techs.join(', ') === 'Sam O., Priya K., Marcus L.', s.techs.join(', '));
  const towns1 = {}; s.streets.forEach(x => { (towns1[x.town] = towns1[x.town] || new Set()).add(x.tech); });
  t.check('AC1', 'The first split keeps towns together where the balance allows', Object.values(towns1).filter(x => x.size === 1).length >= 6, Object.entries(towns1).map(([k, v]) => `${k}: ${[...v].join(' + ')}`).join('; '));
  await top(page);
  const listed = await page.locator('#streetList .sbtn').allInnerTexts();
  t.check('AC1', 'The street list shows every street with its town, stops and tech', listed.length === 21 && listed.every(x => /\n.+ · \d+ stops? · (Sam O\.|Priya K\.|Marcus L\.)/.test(x)), listed[0].replace(/\s+/g, ' '));
  await toMap(page); await tiles(page);
  const mapState = await page.evaluate(() => ({ fills: [...new Set(Object.values(layersByName).map(l => l.options.fillColor).filter(c => /^#[DE]/.test(c)))], dots: document.querySelectorAll('.tjob').length, labels: [...document.querySelectorAll('.tlabel')].map(l => l.innerText.replace(/\s+/g, ' ').trim()) }));
  t.check('AC1', 'On the map each territory is shaded in its own muted colour, with a dot for every job', mapState.fills.length === 3 && mapState.fills.every(c => ['#DCE3EA', '#EFE5CF', '#DFE8D9'].includes(c)) && mapState.dots === 39, mapState.fills.join(' / '));
  await t.shot(page, 'AC1', 'territories-on-the-map', 'Three territories shaded on the map, each labelled with its tech, towns and work time.');

  // ---- AC2
  t.check('AC2', 'Each territory is labelled on the map with its tech and total work time', mapState.labels.length === 3 && s.rows.every(r => mapState.labels.some(l => l.startsWith(r.name) && l.endsWith('· ' + r.text))), mapState.labels.join(' | '));
  await toList(page); await top(page);
  let b = await bars();
  t.check('AC2', 'A bar per tech shows the same work time', b.length === 3 && b.every((x, i) => x.name === s.rows[i].name && x.text === s.rows[i].text), b.map(x => `${x.name} ${x.text}`).join(', '));
  t.check('AC2', 'Work time is the jobs\' time on site plus the driving', s.rows.every(r => Math.abs(r.work - (r.mins * 60 + r.drive)) < 1 && r.drive > 300), s.rows.map(r => `${r.name}: ${Math.round(r.mins / 6) / 10} h on jobs + ${Math.round(r.drive / 60)} min driving`).join('; '));
  const drv = await page.evaluate(() => { const tech = terr.techs[0], idx = [0, ...terr.jobs.map((j, i) => (terr.assign[jobKey(j)] === tech.id ? i + 1 : 0)).filter(Boolean)], M = idx.map(a => idx.map(b => terrM[a][b])); return { best: tourCost(solveOrder(M, true), M, true), listed: tourCost(idx.map((_, i) => i), M, true), got: techWork(tech.id).drive }; });
  t.check('AC2', 'The driving is from the shop, through the tech\'s jobs in the best order found, and back', Math.abs(drv.got - drv.best) < 1 && drv.best <= drv.listed + 1, `${Math.round(drv.best / 60)} min in the best order (${Math.round(drv.listed / 60)} min in file order)`);
  t.check('AC2', 'The card says what the time is made of, and counts each tech\'s stops against the 15-stop day', /Work time per tech\s*jobs \+ driving/.test(await text(page, '#workCard')) && new RegExp(`Each tech: up to 15 stops · Sam ${s.rows[0].n} · Priya ${s.rows[1].n} · Marcus ${s.rows[2].n}`).test(await text(page, '#workCard')));
  await t.shot(page, 'AC2', 'work-time-per-tech', 'Work time per tech (jobs + driving), the balance banner and the street list.');

  // ---- AC3
  const ban = () => text(page, '#balBanner');
  t.check('AC3', 'The limit is 30 minutes', await page.evaluate(() => BALANCE_MIN) === 30);
  t.check('AC3', 'After the first split no day is more than 30 minutes longer than another, and the screen says so', s.gap <= 30 && (await ban()) === `✓ Balanced · ${s.gap} min gap No tech's day is more than 30 min longer than another's.`, await ban());
  // push it out of balance: give the longest day one more street, the biggest one the shortest day has
  const big = s.streets.filter(x => x.tech === s.lo).sort((a, c) => c.mins - a.mins)[0];
  await page.evaluate(() => { document.querySelector('aside').scrollTop = 0; });

  // ---- AC4 (the move itself), which also sets up the AC3 warning
  await page.locator('#mainBtn').tap();
  let sh = await sheet();
  t.check('AC4', '"Move a street" lists the streets to pick from', sh.startsWith('‹ Move a street Pick the street to move.') && await page.locator('#terrSheet .sbtn').count() === 21);
  await page.locator('#terrSheet .sbtn').filter({ hasText: big.street }).filter({ hasText: big.town }).first().tap();
  await page.locator(`#terrSheet .tseg button`, { hasText: s.hi }).tap();
  const want = await page.evaluate(([key, to]) => { const b = balance({ ...terr.assign, [key]: terr.techs.find(x => x.name === to).id }); return { gap: b.gap, rows: b.rows.map(r => fmtHM(r.work)), hi: b.hi.tech.name, lo: b.lo.tech.name }; }, [big.key, s.hi]);
  sh = await sheet();
  const prev = await page.evaluate(() => [...document.querySelectorAll('#moveCard .tbar i')].map(i => i.textContent));
  t.check('AC4', 'Picking a street and a tech asks "Move … to …?" and says where the street is', sh.includes(`Move ${big.street} to ${s.hi}?`) && sh.includes(`${big.town} · ${big.n} stop${big.n > 1 ? 's' : ''} · from ${s.lo}`), `Move ${big.street} to ${s.hi}?`);
  t.check('AC4', 'The bars show the balance after the move, before anything changes', /Balance after the move/.test(sh) && prev.join() === want.rows.join() && (await state()).streets.find(x => x.key === big.key).tech === s.lo, prev.join(' · '));
  t.check('AC4', 'It says the biggest gap after the move and whether that is within the limit', sh.includes(`Biggest gap: ${want.gap} min ${want.gap <= 30 ? '✓ within the 30-min limit' : '· over the 30-min limit'}`), `Biggest gap: ${want.gap} min`);
  await t.shot(page, 'AC4', 'move-a-street', 'Move a street: the street, the tech it goes to, and the balance after the move.');
  await page.locator('#moveCancel').tap();
  t.check('AC4', 'Cancel leaves the territories as they were', (await state()).streets.find(x => x.key === big.key).tech === s.lo && await page.locator('#terrSheet').isHidden());
  await page.locator('#mainBtn').tap();
  await page.locator('#terrSheet .sbtn').filter({ hasText: big.street }).filter({ hasText: big.town }).first().tap();
  await page.locator(`#terrSheet .tseg button`, { hasText: s.hi }).tap();
  await setNow(at('11:02'));
  await page.locator('#moveGo').tap();
  let s2 = await state(); b = await bars();
  t.check('AC4', '"Move street" moves the whole street to the other tech', s2.streets.find(x => x.key === big.key).tech === s.hi && await page.evaluate(k => terr.jobs.filter(j => jobKey(j) === k).every(j => terr.assign[k] === terr.assign[jobKey(j)]), big.key));
  t.check('AC4', 'The bars update right away, with no reload', b.map(x => x.text).join() === want.rows.join() && s2.gap === want.gap, b.map(x => `${x.name} ${x.text}`).join(', '));
  // ---- AC3 (the warning)
  const warn = await ban();
  t.check('AC3', 'When one day is more than 30 minutes longer than another, the manager is warned', s2.gap > 30 && warn === `Not balanced · ${s2.gap} min gap ${s2.hi}'s day is ${s2.gap} min longer than ${s2.lo}'s. The limit is 30 min. Move a street to balance.`, warn);
  t.check('AC3', 'The warning uses the warning colours and the longest day\'s bar turns red', await page.evaluate(() => getComputedStyle($('balBanner')).backgroundColor) === 'rgb(252, 236, 192)' && b.filter(x => x.over).length === 1 && b.find(x => x.over).name === s2.hi && await page.evaluate(() => getComputedStyle(document.querySelector('.tbar i.over')).backgroundColor) === 'rgb(192, 57, 43)');
  await top(page);
  await t.shot(page, 'AC3', 'not-balanced-warning', 'Out of balance: the amber warning with the gap, and the longest day in red.');
  // the street's details show the move
  await openStreetRow(big.street);
  sh = await sheet();
  t.check('AC4', 'The street\'s details show its new territory and when it was moved', sh.includes(`Territory ${s.hi} (moved 11:02 AM)`), sh.match(/Territory .*?\)/) && sh.match(/Territory .*?\)/)[0]);
  await page.locator('#stDone').tap();
  // a tap on a stop on the map starts the same move
  await toMap(page);
  await page.evaluate(k => { let hit; terrLayer.eachLayer(m => { if (!hit && m.options.title && m.options.title.startsWith(k.split('|')[0] + ',')) hit = m; }); hit.fire('click'); }, big.key);
  sh = await sheet();
  t.check('AC4', 'Tapping one of a street\'s stops on the map starts a move for that street', sh.includes(`Move ${big.street} to `) && sh.includes(`from ${s.hi}`));
  await page.locator(`#terrSheet .tseg button`, { hasText: s.lo }).tap();
  await page.locator('#moveGo').tap();
  const s3 = await state();
  t.check('AC4', 'Moving it back brings the days back into balance, and the map labels follow', s3.gap === s.gap && (await page.evaluate(() => [...document.querySelectorAll('.tlabel')].map(l => l.innerText.replace(/\s+/g, ' ').trim()))).every((l, i) => l.endsWith('· ' + s3.rows.find(r => l.startsWith(r.name)).text)));
  await toList(page);
  t.check('AC3', 'Back in balance, the warning is gone', (await ban()).startsWith(`✓ Balanced · ${s3.gap} min gap`) && (await bars()).every(x => !x.over));

  // ---- AC5 and AC6: pickup days
  const weth = s3.streets.filter(x => x.town === 'Wethersfield'), other = s3.streets.find(x => x.town !== 'Wethersfield');
  t.check('AC5', 'No pickup days are built in: the data file ships empty and nothing is flagged', await page.evaluate(() => window.PICKUP_DAYS.length === 0 && allPickup().length === 0) && await page.locator('#streetList .tag').count() === 0);
  await openStreetRow(weth[0].street);
  sh = await sheet();
  t.check('AC5', 'A street with no entry says so and is never flagged', sh.includes('Trash & recycling day not entered') && sh.includes('No pickup data has been entered for this street or its town, so it is never flagged.') && await page.locator('#pickupFlag').count() === 0);
  await page.locator('#stPickup').tap();
  await page.selectOption('#pkTown', 'Wethersfield'); await page.fill('#pkStreet', 'all'); await page.selectOption('#pkDay', 'Thursday');
  await page.fill('#pkHoliday', 'Thanksgiving week: one day later (demo rule)'); await page.fill('#pkFrom', '2026-11-26'); await page.fill('#pkTo', '2026-11-27');
  await page.fill('#pkSource', ''); await page.locator('#pkSave').tap();
  t.check('AC6', 'A pickup entry can\'t be saved without saying where the schedule comes from', await page.textContent('#pkErr') === 'Say where this schedule comes from.' && await page.evaluate(() => allPickup().length === 0));
  await page.fill('#pkSource', 'Demo entry for testing (not the real schedule)'); await page.fill('#pkUrl', 'https://example.com/pickup-days'); await page.fill('#pkChecked', '2026-11-10');
  await t.shot(page, 'AC5', 'pickup-data-form', 'A manager enters a pickup day by hand (demo data here), with its source and last-checked date.');
  await page.locator('#pkSave').tap();
  sh = await sheet();
  t.check('AC5', 'After a manager enters the town\'s pickup day, the street shows it', sh.includes('Trash & recycling day Thursday') && sh.includes('Holiday shift Thanksgiving week: one day later (demo rule)'));
  t.check('AC5', 'On its pickup day (today is a Thursday) the street is flagged: "Pickup day today"', (await text(page, '#pickupFlag')) === 'Pickup day today Trucks and bins can block driveways. Allow extra time on this street.', await text(page, '#pickupFlag'));
  // ---- AC6
  const src = await page.evaluate(() => { const a = document.querySelector('#sourceCard a'); return { text: a && a.textContent, href: a && a.getAttribute('href'), card: $('sourceCard').innerText.replace(/\s+/g, ' ') }; });
  t.check('AC6', 'Street details show the data source, with a link to it', src.text === 'Demo entry for testing (not the real schedule)' && src.href === 'https://example.com/pickup-days', src.text);
  t.check('AC6', 'They show the date the data was last checked', src.card.includes('Last checked Nov 10, 2026'), src.card.match(/Last checked .*/)[0]);
  t.check('AC6', 'They say what is public and what stays private', sh.includes('Town data is public. Customer names and addresses stay private.'));
  await t.shot(page, 'AC5', 'street-details-pickup-day', 'Street details: town, territory, stops today, pickup day, holiday shift, the pickup-day flag, and the data source with its last-checked date.');
  await page.locator('#stDone').tap();
  await top(page);
  const flags = await page.evaluate(() => [...document.querySelectorAll('#streetList .sbtn')].filter(x => x.querySelector('.tag')).map(x => x.querySelector('small').textContent.split(' · ')[0]));
  t.check('AC5', 'In the street list, every Wethersfield street is flagged and no other town\'s is', flags.length === weth.length && flags.every(x => x === 'Wethersfield'), `${flags.length} flagged`);
  t.check('AC6', 'The pickup list shows each entry\'s day and last-checked date', /Wethersfield · all streets\s*Thursday · Thanksgiving week: one day later \(demo rule\) · checked 2026-11-10/.test(await text(page, '#pickupSec')));
  await page.evaluate(() => { $('pickupSec').scrollIntoView({ block: 'center' }); });
  await t.shot(page, 'AC6', 'pickup-entries-with-source-dates', 'The pickup entries a manager has made, each with its day and last-checked date.');
  // holiday shift
  await setDepart(page, '08:00', '2026-11-13');
  t.check('AC5', 'On another weekday (Friday) the street is not flagged', await page.locator('#streetList .tag').count() === 0);
  await setDepart(page, '08:00', '2026-11-26');
  await openStreetRow(weth[0].street);
  t.check('AC5', 'Holiday shift: on Thanksgiving Thursday the pickup has moved, so the street is not flagged and says where it went', (await text(page, '#pickupFlag')) === "No pickup today The holiday moves this week's pickup to Fri, Nov 27." && await page.evaluate(() => document.querySelectorAll('#streetList .tag').length) === 0, await text(page, '#pickupFlag'));
  await page.locator('#stDone').tap();
  await setDepart(page, '08:00', '2026-11-27');
  await openStreetRow(weth[0].street);
  t.check('AC5', 'Holiday shift: on the Friday it moved to, the street is flagged', (await text(page, '#pickupFlag')) === 'Pickup day today Trucks and bins can block driveways. Allow extra time on this street. (Moved to today for the holiday.)' && await page.evaluate(n => document.querySelectorAll('#streetList .tag').length === n, weth.length), await text(page, '#pickupFlag'));
  await t.shot(page, 'AC5', 'holiday-shift', 'The Friday after Thanksgiving: flagged, because the holiday moved the pickup to that day.');
  await page.locator('#stDone').tap();
  await setDepart(page, '08:00');

  // ---- AC7: Tech view
  const mine = s3.streets.filter(x => x.tech === 'Sam O.');
  await page.evaluate(() => setRole('tech'));
  await top(page);
  const tv = await page.evaluate(() => ({ title: $('hdTitle').textContent, who: $('hdWho').textContent, rows: [...document.querySelectorAll('#streetList .sbtn')].map(x => x.querySelector('span').childNodes[0].textContent), bar: $('abRow').hidden, note: $('viewOnlyNote').textContent,
    manage: document.querySelectorAll('#techList, #jobsSec, #pickupSec, #balBanner').length, card: $('workCard').innerText.replace(/\s+/g, ' '), dots: document.querySelectorAll('.tjob').length, labels: [...document.querySelectorAll('.tlabel b')].map(x => x.textContent) }));
  t.check('AC7', 'In Tech view the screen is "My territory"', tv.title === 'My territory' && tv.who === 'Sam O. · Tech view');
  t.check('AC7', 'A tech sees only their own streets', tv.rows.length === mine.length && tv.rows.every(x => mine.some(m => m.street === x)), `${tv.rows.length} of 21 streets`);
  t.check('AC7', 'On the map only their own territory and stops show', tv.dots === mine.reduce((a, x) => a + x.n, 0) && tv.labels.join() === 'Sam O.', `${tv.dots} of 39 stops`);
  t.check('AC7', 'They see their own stops and work time, not the other techs\'', tv.card.startsWith('Sam O.') && /Stops \d+ On the jobs .* Work time /.test(tv.card) && !/Priya|Marcus/.test(await text(page, 'aside')));
  t.check('AC7', 'There is nothing to edit: no Move a street, no tech list, no jobs or pickup forms', tv.bar && tv.manage === 0 && tv.note === 'This is your territory for the day. Only managers can change territories.');
  const tryIt = await page.evaluate(() => { const before = JSON.stringify(terr.assign); openMove(); const a = $('terrSheet').hidden; openMove(terrStreets()[0].key); const b = $('terrSheet').hidden; openPickupForm(); const c = $('terrSheet').hidden; return a && b && c && JSON.stringify(terr.assign) === before; });
  t.check('AC7', 'Move a street and the pickup form do nothing for a tech', tryIt);
  await openStreetRow(mine[0].street);
  t.check('AC7', 'A tech can open a street\'s details, with no Update or Move buttons', (await sheet()).includes('Stops today') && await page.locator('#stPickup, #stMove').count() === 0);
  await page.locator('#stDone').tap();
  await t.shot(page, 'AC7', 'tech-view-my-territory', 'Tech view: only Sam O.\'s own streets and work time, and nothing to edit.');
  await toMap(page); await tiles(page);
  await t.shot(page, 'AC7', 'tech-view-map', 'Tech view on the map: only that tech\'s territory is shaded.');
  await page.evaluate(() => { $('driver').value = 'Dana R.'; $('driver').oninput(); });
  await toList(page);
  t.check('AC7', 'Someone with no territory today sees none', /There is no territory under the name Dana R\. today/.test(await text(page, '#summary')) && await page.locator('#streetList .sbtn').count() === 0 && await page.evaluate(() => document.querySelectorAll('.tjob').length) === 0);
  t.check('AC7', 'No script errors', errors.length === 0, errors.join('; '));
  await context.close();
  return t.finish({ stubbed: [...stubbed] });
};

module.exports = { groups, SHOP, STOPS, MORE, csv, importCsv, saveKey, text, simOf, hillWorld };
if (require.main === module) {
  const { chromium, launchOpts, ONLY } = require('./lib');
  (async () => {
    const browser = await chromium.launch(launchOpts);
    let ok = true;
    for (const id of Object.keys(groups)) { if (ONLY && !ONLY.includes(id)) continue; const res = await groups[id](browser); ok = ok && res.pass; }
    await browser.close();
    process.exit(ok ? 0 : 1);
  })().catch(e => { console.error(e); process.exit(2); });
}
