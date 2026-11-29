// Settings mode on a room against the harness, on a phone: the cog shows
// each thing's entity id (tap to copy), an eye hides it from the room, a
// handle drags it into a new order (both saved in the dashboard), holding a
// row turns it on, and a redraw keeps it on.
// node tools/pagesettingstest.cjs [dir]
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
  await page.goto(`${BASE}?bare#mosaic=start/room/living_room/lights`);
  await page.waitForFunction(() => window.booted);
  await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const rows = () => ev(() => [...window.card.shadowRoot.querySelectorAll('.layer .ppage[data-pivot="lights"] .row')].map((r) => r.dataset.entity));
  const click = async (sel) => {
    await ev((s) => window.card.shadowRoot.querySelector(s).click(), sel);
    await page.waitForTimeout(400);
  };
  assert.deepEqual(await rows(), ['light.floor', 'light.sofa']);

  // The cog: ids, copied with a tap.
  await click('.appcog');
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.appcog').getAttribute('aria-pressed')), 'true');
  const ids = await ev(() => [...window.card.shadowRoot.querySelectorAll('.layer .ppage[data-pivot="lights"] .eid')].map((b) => b.textContent));
  assert.deepEqual(ids, ['light.floor', 'light.sofa']);
  await click('.layer .ppage[data-pivot="lights"] .eid[data-copy="light.sofa"]');
  assert.equal(await ev(() => navigator.clipboard.readText()), 'light.sofa');

  // Dragged: the sofa lamp first, saved as the room's order.
  const at = (sel) => ev((s) => { const r = window.card.shadowRoot.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const from = await at('.settrow[data-entity="light.sofa"] .grip');
  const to = await at('.settrow[data-entity="light.floor"] .grip');
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(from[0], from[1] + ((to[1] - 12 - from[1]) * k) / 8);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const order = await ev(() => window.card._config.rooms.living_room.order);
  console.log('order:', order.join(' '));
  assert.ok(order.indexOf('light.sofa') < order.indexOf('light.floor'));
  assert.deepEqual(await rows(), ['light.sofa', 'light.floor']);

  // Hidden: the floor lamp, gone from the room once settings mode is off.
  await click('.settrow[data-entity="light.floor"] [data-shown]');
  assert.deepEqual(await ev(() => window.card._config.rooms.living_room.hide), ['light.floor']);
  await page.screenshot({ path: `${OUT}/pagesettings-phone.png` });
  // A redraw (as after a save) keeps settings mode on.
  await ev(() => window.card._render());
  await page.waitForTimeout(800);
  assert.equal(await ev(() => !!window.card.shadowRoot.querySelector('.overlay.app.sett')), true, 'still in settings mode');
  await click('.appcog');
  assert.deepEqual(await rows(), ['light.sofa'], 'hidden from the room');

  // Holding a row turns settings mode on again.
  const row = await at('.layer .ppage[data-pivot="lights"] .row .rname');
  await page.mouse.move(...row);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(400);
  assert.equal(await ev(() => !!window.card.shadowRoot.querySelector('.overlay.app.sett')), true, 'held: settings mode');
  assert.deepEqual(await rows(), ['light.sofa', 'light.floor'], 'the hidden one shows, to bring back');

  if (errors.length) console.log('errors:', errors);
  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
