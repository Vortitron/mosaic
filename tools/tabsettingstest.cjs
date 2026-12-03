// Settings mode on the tabs against the harness, on a phone: the cog at the
// end of the headers; energy's tiles listed with the ids they read, one
// hidden and one moved (saved in the dashboard), held to turn it on; the
// calendars likewise; the clock's choices saved; Start's cog customises it,
// each tile showing its id, one changed to show something else; a redraw
// keeps settings mode on; another tab shows as it is.
// node tools/tabsettingstest.cjs [dir]
const { chromium } = require('playwright');
const assert = require('assert');
const OUT = process.argv[2] || '/tmp';
const BASE = process.env.URL || 'http://127.0.0.1:18766/tools/harness/';
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(process.env.STACK ? e.stack : e.message));
  await page.goto(`${BASE}?bare`);
  await page.waitForFunction(() => window.booted);
  await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const $ = (s) => `window.card.shadowRoot.querySelector(${JSON.stringify(s)})`;
  const has = (sel) => ev((s) => !!window.card.shadowRoot.querySelector(s), sel);
  const click = async (sel) => {
    await ev((s) => window.card.shadowRoot.querySelector(s).click(), sel);
    await page.waitForTimeout(400);
  };
  const tab = async (name) => {
    // A real tap, as a hold's release is followed by one.
    const [x, y] = await ev((n) => { const b = [...window.card.shadowRoot.querySelectorAll('.hub button')].find((x) => x.textContent === n); b.scrollIntoView({ inline: 'center' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, name);
    await page.mouse.click(x, y);
    await page.waitForTimeout(700);
  };
  const keys = (sel) => ev((s) => [...window.card.shadowRoot.querySelectorAll(s)].map((n) => n.dataset.tile || n.dataset.entity), sel);

  // Energy: the cog lists the tiles with what each reads.
  await tab('energy');
  const tiles = await keys('.etiles .etile');
  console.log('energy:', tiles.join(' '));
  assert.ok(await has('.hubcog'), 'a cog at the end of the headers');
  // Clear of the last header, at the right of the row.
  const cogBox = await ev(() => { const r = window.card.shadowRoot.querySelector('.hubcog').getBoundingClientRect(); return { right: Math.round(r.right), w: innerWidth }; });
  assert.ok(cogBox.right <= cogBox.w && cogBox.right > cogBox.w - 20);
  await click('.hubcog');
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.hubcog').getAttribute('aria-pressed')), 'true');
  const rows = await keys('.tabsett .settrow');
  assert.deepEqual(rows, tiles, 'every tile, in its order');
  const nowIds = await ev(() => [...window.card.shadowRoot.querySelectorAll('.tabsett .settrow[data-entity="now"] .eid')].map((b) => b.textContent));
  console.log('now reads:', nowIds.join(' '));
  assert.ok(nowIds.length >= 1 && nowIds.every((id) => id.startsWith('sensor.')));
  await click('.tabsett .settrow[data-entity="now"] .eid');
  assert.equal(await ev(() => navigator.clipboard.readText()), nowIds[0]);
  // Hide the first; drag the last to the top.
  await click(`.tabsett .settrow[data-entity="${tiles[0]}"] [data-shown]`);
  assert.deepEqual(await ev(() => window.card._config.energy), { hide: [tiles[0]] });
  const at = (sel) => ev((s) => { const r = window.card.shadowRoot.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const last = tiles[tiles.length - 1];
  const from = await at(`.tabsett .settrow[data-entity="${last}"] .grip`);
  const top = await at(`.tabsett .settrow[data-entity="${tiles[0]}"] .grip`);
  console.log('drag', from, '->', top);
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let k = 1; k <= 20; k++) {
    await page.mouse.move(from[0], from[1] + (top[1] - 20 - from[1]) * (k / 20));
    await page.waitForTimeout(20);
  }
  await page.mouse.up();
  await page.waitForTimeout(500);
  const order = await ev(() => window.card._config.energy.order);
  console.log('order:', order.join(' '));
  assert.equal(order[0], last, 'moved to the top');
  await page.screenshot({ path: `${OUT}/tabsettings-energy.png` });
  // A redraw (as after a save) keeps it on.
  await ev(() => window.card._render());
  await page.waitForTimeout(1500);
  assert.ok(await has('.tabpane.energy.on .tabsett'), 'still in settings mode');
  await click('[data-tsdone]');
  assert.equal(await has('.tabsett'), false);
  const shown = await keys('.etiles .etile');
  assert.equal(shown[0], last, 'the tab in its new order');
  assert.ok(!shown.includes(tiles[0]), 'the hidden one gone');
  // Holding a tile turns it on again.
  const t = await at('.etiles .etile');
  await page.mouse.move(...t);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.ok(await has('.tabpane.energy .tabsett'), 'held: settings mode');
  assert.deepEqual(await ev(() => window.card._config.energy.hide), [tiles[0]], 'and the release did not touch an eye');

  // Another tab shows as it is.
  await tab('calendar');
  assert.equal(await has('.tabsett'), false);
  assert.equal(await ev(() => window.card._sett), null);
  await click('.hubcog');
  const cals = await keys('.tabsett .settrow');
  assert.deepEqual([...cals].sort(), ['calendar.bins', 'calendar.family']);
  await click('.tabsett .settrow[data-entity="calendar.bins"] [data-shown]');
  await click('[data-tsdone]');
  const chips = await ev(() => [...window.card.shadowRoot.querySelectorAll('.calchip')].map((c) => c.dataset.calchip));
  assert.deepEqual(chips, ['calendar.family'], 'hidden for everyone');

  // The clock: what it reads, and how every screen starts.
  await tab('clock');
  await click('.hubcog');
  const fields = await ev(() => [...window.card.shadowRoot.querySelectorAll('.tabsett .field > span')].map((n) => n.textContent));
  assert.deepEqual(fields, ['weather', 'prices', 'countdowns from calendars', 'numbers', 'seconds hand', 'minute marks', 'the time in words', '13 to 24', 'prices round the face', 'temperatures round the face']);
  assert.ok((await ev(() => window.card.shadowRoot.querySelectorAll('.tabsett .tsids .eid').length)) >= 1, 'the ids it reads');
  await ev(() => { const s = window.card.shadowRoot.querySelector('select[data-tsk="clock.numbers"]'); s.value = 'roman'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(500);
  await ev(() => { const s = window.card.shadowRoot.querySelector('select[data-tsk="clock.seconds"]'); s.value = 'false'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(500);
  assert.deepEqual(await ev(() => window.card._config.clock), { numbers: 'roman', seconds: false });
  assert.ok(await has('.tabpane.clock .tabsett'), 'a save keeps it open');
  await page.screenshot({ path: `${OUT}/tabsettings-clock.png` });
  await click('[data-tsdone]');

  // Start: the cog customises it, each tile showing its id.
  await tab('start');
  await click('.hubcog');
  assert.ok(await ev(() => window.card.shadowRoot.querySelector('.root').classList.contains('editing')));
  const tids = await ev(() => [...window.card.shadowRoot.querySelectorAll('.tile .tid')].map((b) => b.textContent));
  console.log('tiles:', tids.slice(0, 6).join(' | '));
  const k = tids.findIndex((x) => /^[a-z_]+\.\w/.test(x));
  assert.ok(k >= 0, 'an entity tile');
  await ev((i) => window.card.shadowRoot.querySelectorAll('.tile .tid')[i].click(), k);
  await page.waitForTimeout(300);
  const items = await ev(() => [...window.card.shadowRoot.querySelectorAll('.box.menu button')].map((b) => b.textContent));
  assert.deepEqual(items, ['copy id', 'show something else']);
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.box.menu button')][1].click());
  await page.waitForTimeout(300);
  await page.fill('.box.pick input', 'outdoor temp');
  await page.waitForTimeout(200);
  const picks = await ev(() => [...window.card.shadowRoot.querySelectorAll('.picklist [data-v]')].map((b) => b.dataset.v));
  assert.deepEqual(picks, ['sensor.outdoor_temperature']);
  await page.screenshot({ path: `${OUT}/tabsettings-pick.png` });
  await click('.picklist [data-v]');
  assert.equal(await ev((i) => window.card.shadowRoot.querySelectorAll('.tile .tid')[i].textContent, k), 'sensor.outdoor_temperature');
  await page.screenshot({ path: `${OUT}/tabsettings-start.png` });
  await click('.editbar [data-done="save"]');
  const saved = await ev(() => window.card._config.groups.flatMap((g) => g.tiles).map((s) => s.entity));
  assert.ok(saved.includes('sensor.outdoor_temperature'));
  assert.equal(await has('.tile .tid'), false, 'ids only while customising');

  if (errors.length) console.log('errors:', errors);
  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
