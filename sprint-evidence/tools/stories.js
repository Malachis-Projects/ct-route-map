// The checks for each story after SCRUM-53: one group per story, one or more checks per acceptance criterion.
// Each group drives the real page at phone size (390 × 844) and saves a screenshot per criterion to sprint-evidence/SCRUM-xx/.
//
// The clock is fixed at Thursday, November 12, 2026 (the day in the mockups), so times on screen are the same on every run.
// With --stub every outside service is a stub. Without it the map, routing and address lookup are the live services, and only
// the things a test has to control are stubbed: TomTom (no key is stored with the project) and, where a story needs a
// particular forecast, the weather.
const { open, recorder, routed, settled, setDepart, toList, toMap, top, paste, rowsOf, legsOf, clockMs, sameMinute, at, DAY, makeWorld } = require('./lib');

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
  const { page, world, errors, stubbed, context } = await open(browser, { stubAlso: ['tomtom', 'weather'] });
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

module.exports = { groups, SHOP, STOPS, MORE, csv, importCsv, saveKey, text, simOf };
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
