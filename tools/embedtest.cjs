// The demo on Home Assistant's embed.js (tools/embed/), on a phone: nothing
// is fetched from another site until start is pressed; then the tabs are
// there, the energy tab's day agrees with its hours, the sun and battery
// tiles show, and a room's lamp switches. Needs the network
// (demo.home-assistant.io).
// node tools/embedtest.cjs [dir]
const { chromium } = require('playwright');
const assert = require('assert');
const OUT = process.argv[2] || '/tmp';
const BASE = process.env.URL || 'http://127.0.0.1:18766/tools/embed/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-GB' });
  const errors = [];
  const hosts = new Set();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await page.goto(BASE);
  await page.waitForTimeout(800);
  const own = new URL(BASE).host;
  assert.deepEqual([...hosts], [own], 'nothing from anywhere else before start');
  await page.click('#go');
  await page.waitForFunction(() => window.started, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  assert.ok(hosts.has('demo.home-assistant.io'));
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    const find = (root) => { const m = root.querySelector('mosaic-start'); if (m) return m; for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { const f = find(el.shadowRoot); if (f) return f; } return null; };
    window.card = find(document);
  });
  assert.deepEqual(await ev(() => [...window.card.shadowRoot.querySelectorAll('.hub button')].map((b) => b.textContent)), ['start', 'house', 'energy', 'calendar', 'clock']);
  await page.screenshot({ path: `${OUT}/embed-start.png` });

  // Energy: today's kWh is the sum of today's hours, and the week is more.
  const stats = await ev(async () => {
    const hass = document.getElementById('home').hass;
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const q = (period, from) => hass.callWS({ type: 'recorder/statistics_during_period', statistic_ids: ['sensor.grid_import_energy'], start_time: from.toISOString(), period, types: ['change'] });
    const hours = (await q('hour', day0))['sensor.grid_import_energy'];
    const days = (await q('day', new Date(day0.getTime() - 6 * 864e5)))['sensor.grid_import_energy'];
    return { hours: hours.reduce((s, r) => s + r.change, 0), today: days.at(-1).change, week: days.reduce((s, r) => s + r.change, 0) };
  });
  console.log('grid today:', stats);
  assert.ok(Math.abs(stats.hours - stats.today) < 0.05, 'a day is its hours');
  assert.ok(stats.week > stats.today * 3, 'a week is days');
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.hub button')].find((b) => b.textContent === 'energy').click());
  await page.waitForTimeout(2000);
  assert.match(await ev(() => window.card.shadowRoot.querySelector('.etile[data-tile="today"]').textContent), /kWh from the grid.*SEK/);
  const tileText = (k) => ev((k) => window.card.shadowRoot.querySelector(`.etile[data-tile="${k}"]`).innerText.replace(/\s+/g, ' '), k);
  assert.match(await tileText('sun'), /^sun today [\d.]+ kWh .*self-sufficient$/);
  assert.match(await tileText('battery'), /^battery 64 % .*charging 600 W/);
  await page.screenshot({ path: `${OUT}/embed-energy.png` });
  // The history by month: this year's months, last year's behind.
  await ev(() => window.card.shadowRoot.querySelector('[data-erange="months"]').click());
  await page.waitForTimeout(1500);
  assert.equal(await ev(() => window.card.shadowRoot.querySelectorAll('[data-tile="days"] .eghost').length), 12);
  await ev(() => window.card.shadowRoot.querySelector('[data-tile="days"]').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${OUT}/embed-months.png` });
  await ev(() => window.card.shadowRoot.querySelector('[data-erange="days"]').click());

  // A room's lamp, from its app.
  await ev(() => window.card._openApp({ kind: 'room', area: 'living_room' }));
  await page.waitForTimeout(800);
  const lamp = () => ev(() => document.getElementById('home').hass.states['light.floor_lamp'].state);
  assert.equal(await lamp(), 'off');
  await ev(() => { const row = [...window.card.shadowRoot.querySelectorAll('.layer .row')].find((r) => /Floor Lamp/.test(r.textContent)); (row.querySelector('ha-switch, button, input') || row).click(); });
  await page.waitForTimeout(800);
  assert.equal(await lamp(), 'on');
  await page.screenshot({ path: `${OUT}/embed-room.png` });

  if (errors.length) console.log('errors:', errors);
  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
