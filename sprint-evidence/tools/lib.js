// Shared by the story checks: browser set-up, the stubbed services, a fixed clock, checks, screenshots and results files.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { installStubs, makeWorld, ALL } = require('./stubs');

const EVID = path.resolve(__dirname, '..');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765/index.html';
const STORIES = JSON.parse(fs.readFileSync(path.join(__dirname, 'stories.json'), 'utf8'));

// --stub            every outside service is stubbed (repeatable, no network needed apart from Leaflet and the fonts)
// --stub=a,b        only those services are stubbed (tiles, photon, osrm, valhalla, weather, elevation, tomtom)
// --only=SCRUM-37   run just those stories
const arg = name => { const a = process.argv.find(x => x === '--' + name || x.startsWith('--' + name + '=')); return a === undefined ? null : a.includes('=') ? a.split('=')[1] : ''; };
const stubArg = arg('stub');
const STUB = stubArg === null ? new Set() : stubArg === '' ? new Set(ALL) : new Set(stubArg.split(','));
const ONLY = arg('only') ? arg('only').split(',') : null;
const launchOpts = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {};

// The pretend "today" for the story checks: Thursday, November 12, 2026, 7:42 AM in Connecticut (the day in the mockups).
const DAY = '2026-11-12';
const at = (hhmm, day = DAY) => new Date(`${day}T${hhmm}:00-05:00`);

// One browser window for a story. Each story always stubs the services it has to control (stubAlso), whatever the mode.
async function open(browser, { phone = true, stubAlso = [], world = makeWorld(), now = at('07:42'), storage, init } = {}) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone,
    timezoneId: 'America/New_York', locale: 'en-US', storageState: storage });
  let clock = now.getTime();
  world.now = () => clock;
  const stubbed = new Set([...STUB, ...stubAlso]);
  await installStubs(context, world, stubbed);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(now);
  await page.goto(BASE);
  await page.evaluate(() => document.fonts.ready);
  // After each page load: the clock is frozen, and the map's tile fade-in runs on the clock, so it is switched off
  // (tiles would load and stay invisible). And a pretend address service needs no pause between lookups.
  const prep = async () => { await page.evaluate(photon => { map._fadeAnimated = false; if (photon) lookupGap = 0; }, stubbed.has('photon')); };
  await prep();
  const setNow = async d => { clock = d.getTime(); await page.clock.setFixedTime(d); };
  return { context, page, world, errors, stubbed, setNow, prep };
}

function recorder(id) {
  const story = STORIES[id], dir = path.join(EVID, id);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^AC\d.*\.png$/.test(f)) fs.unlinkSync(path.join(dir, f));
  const res = { story: id, title: story.title, runAt: new Date().toISOString(), baseUrl: BASE, stubbed: [], criteria: {} };
  for (const [ac, c] of Object.entries(story.criteria)) res.criteria[ac] = { text: c.text, checks: [], shots: [] };
  return {
    res,
    check(ac, name, pass, detail) {
      res.criteria[ac].checks.push({ name, pass: !!pass, detail: detail === undefined ? '' : String(detail) });
      console.log(`${pass ? 'PASS' : 'FAIL'}  [${id} ${ac}] ${name}${detail !== undefined && detail !== '' ? '  — ' + detail : ''}`);
    },
    // A screenshot for one criterion. The pointer rests in a corner first, and the page gets a moment to settle.
    async shot(page, ac, name, caption) {
      await page.waitForTimeout(350);
      const file = `${ac}-${name}.png`;
      await page.screenshot({ path: path.join(dir, file) });
      res.criteria[ac].shots.push({ file, caption: caption || '' });
    },
    finish(extra = {}) {
      Object.assign(res, extra);
      // A criterion with no checks yet is "pending": it belongs to a later story and is checked there.
      for (const c of Object.values(res.criteria)) { c.pending = c.checks.length === 0; c.pass = !c.pending && c.checks.every(x => x.pass); }
      res.pass = Object.values(res.criteria).every(c => c.pass || c.pending);
      fs.writeFileSync(path.join(dir, 'test-results.json'), JSON.stringify(res, null, 2));
      const all = Object.values(res.criteria).flatMap(c => c.checks);
      console.log(`${id}: ${all.filter(c => c.pass).length}/${all.length} checks passed\n`);
      return res;
    },
  };
}

// ---------- page helpers ----------
const routed = (page, ms = 60000) => page.waitForFunction(() => !!plan && building === 0 && redrawTimer === null, null, { timeout: ms });
const settled = (page, ms = 30000) => page.waitForFunction(() => !!plan && (plan.wxFailed || !!weather) && (plan.climbFailed || !!plan.climb), null, { timeout: ms }).catch(() => {});
const setDepart = (page, hhmm, day = DAY) => page.evaluate(v => { $('depart').value = v; departChanged(); }, `${day}T${hhmm}`);
const toList = async page => { if (await page.evaluate(() => view) !== 'list') await page.locator('#viewBar [data-view=list]').tap(); };
const toMap = async page => { if (await page.evaluate(() => view) !== 'map') await page.locator('#viewBar [data-view=map]').tap(); };
// Wait until the map tiles on screen have loaded (for a screenshot of the map).
const tiles = page => page.waitForFunction(() => !map._animatingZoom && !Object.values(base).some(l => map.hasLayer(l) && l.isLoading()), null, { timeout: 30000, polling: 200 }).catch(() => {}).then(() => page.waitForTimeout(500));
const top = page => page.evaluate(() => { document.querySelector('aside').scrollTop = 0; });
// Paste "Customer | address" lines through the Add a stop sheet and wait until every line is checked.
async function paste(page, lines) {
  await page.evaluate(lines => { if ($('bulk').hidden) $('bulkToggle').click(); $('bulkText').value = lines.join('\n'); $('bulkGo').click(); }, lines);
  await page.waitForFunction(() => /^Added/.test($('bulkMsg').textContent) && !$('bulkGo').disabled, null, { timeout: 120000 });
  const msg = await page.textContent('#bulkMsg');
  await page.evaluate(() => { $('bulkToggle').click(); });
  return msg;
}
// What the list shows, row by row.
const rowsOf = page => page.evaluate(() => points.map(p => { const r = rows.get(p); return {
  name: p.name, on: p.on, check: p.check, mins: p.mins ?? null, status: p.status || null, isNew: !!p.isNew,
  num: r.querySelector('.num').textContent.trim(), label: r.querySelector('.eta .lbl')?.textContent || '', time: r.querySelector('.eta .time')?.textContent || '',
  was: r.querySelector('.eta .was')?.textContent || '', eta: r.querySelector('.eta').textContent.trim(), meta: r.querySelector('.meta').textContent.trim(),
  tags: [...r.querySelectorAll('.tags .tag, .nm .tag')].map(t => t.textContent.trim()), addr: r.querySelector('.addr').textContent.trim(), pin: markers.has(p), cls: r.className }; }));
const legsOf = page => page.evaluate(() => [...document.querySelectorAll('#pts .leg')].map(l => l.textContent.trim()));
const clockMs = (text, day = DAY) => { const m = text.match(/(\d{1,2}):(\d\d) ([AP])M/); let h = +m[1] % 12; if (m[3] === 'P') h += 12; return at(`${String(h).padStart(2, '0')}:${m[2]}`, day).getTime(); };
// Is the clock time on screen the same minute as this moment? (A long day can run past midnight, so the date is not compared.)
const sameMinute = (text, ms) => { const d = Math.abs(clockMs(text) - ms) % 86400000; return Math.min(d, 86400000 - d) < 60000; };

module.exports = { chromium, launchOpts, BASE, EVID, STORIES, STUB, ONLY, DAY, at, open, recorder, routed, settled, setDepart, toList, toMap, top, tiles, paste, rowsOf, legsOf, clockMs, sameMinute, makeWorld };
