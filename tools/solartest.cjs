// The sun and the battery on the energy tab, against the harness's ?solar
// house (panels, and a battery as 2026.12 keeps it), on a phone: the sun's
// day split where it went and how self-sufficient the house was; the
// battery's charge, what it is doing and what went in and out; "now" says
// which way the battery goes; settings mode lists what each reads.
// node tools/solartest.cjs [dir]
const { chromium } = require('playwright');
const assert = require('assert');
const OUT = process.argv[2] || '/tmp';
const BASE = process.env.URL || 'http://127.0.0.1:18766/tools/harness/';
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-GB' });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}?bare&solar`);
  await page.waitForFunction(() => window.booted);
  await page.waitForTimeout(1200);
  const ev = (f, a) => page.evaluate(f, a);
  const text = (k) => ev((k) => window.card.shadowRoot.querySelector(`.etile[data-tile="${k}"]`).innerText.replace(/\s+/g, ' ').trim(), k);
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.hub button')].find((b) => b.textContent === 'energy').click());
  await page.waitForTimeout(2000);
  const keys = await ev(() => [...window.card.shadowRoot.querySelectorAll('.etile')].map((t) => t.dataset.tile));
  assert.deepEqual(keys.slice(keys.indexOf('today'), keys.indexOf('today') + 3), ['today', 'sun', 'battery'], 'after today');

  // The sun: the statistics' own sums.
  const t = await ev(() => window.card._energyTotals);
  const solar = t['sensor.solar_energy'];
  const stored = Math.min(t['sensor.battery_from_solar'], solar);
  const sent = Math.min(solar, t['sensor.grid_export_energy'] || 0);
  const used = t['sensor.grid_import_energy'] + solar + t['sensor.battery_to_home'] - (t['sensor.grid_export_energy'] || 0) - t['sensor.battery_from_solar'] - t['sensor.battery_from_grid'];
  const sun = await text('sun');
  console.log('sun:', sun);
  const f2 = (v) => v.toFixed(v >= 10 ? 1 : 2);
  assert.ok(sun.startsWith(`sun today ${f2(solar)} kWh`));
  assert.ok(sun.includes(`home ${f2(solar - stored - sent)}`) && sun.includes(`battery ${f2(stored)}`) && sun.includes(`sent back ${f2(sent)}`));
  assert.ok(sun.endsWith(`${Math.round((1 - t['sensor.grid_import_energy'] / used) * 100)}% self-sufficient`));
  const segs = await ev(() => [...window.card.shadowRoot.querySelectorAll('.esunbar i')].map((i) => i.dataset.tip));
  assert.equal(segs.length, sent > 0.005 ? 3 : 2);
  assert.match(segs[0], /^home · /);

  // The battery: 64% full, charging 600 W from the sun.
  const bat = await text('battery');
  console.log('battery:', bat);
  assert.ok(bat.startsWith('battery 64 %'));
  assert.ok(bat.includes('charging 600 W'));
  assert.ok(bat.includes(`today in ${f2(t['sensor.battery_from_solar'] + t['sensor.battery_from_grid'])} · out ${f2(t['sensor.battery_to_home'])} kWh`));
  assert.match(await text('now'), /in 600 W/);
  assert.deepEqual(await ev(() => [...window.card.shadowRoot.querySelectorAll('.etile[data-tile="now"] .eicon')].map((i) => i.getAttribute('aria-label'))), ['sun', 'battery'], 'named for a screen reader');
  // Giving now: the words follow.
  await ev(() => {
    const s = window.hass.states;
    s['sensor.battery_charge_power'] = { ...s['sensor.battery_charge_power'], state: '0' };
    s['sensor.battery_discharge_power'] = { ...s['sensor.battery_discharge_power'], state: '1.2', attributes: { ...s['sensor.battery_discharge_power'].attributes, unit_of_measurement: 'kW' } };
    window.card.hass = { ...window.hass, states: { ...s } };
  });
  await page.waitForTimeout(400);
  assert.ok((await text('battery')).includes('giving 1.2 kW'));
  await ev(() => window.card.shadowRoot.querySelector('.etile[data-tile="sun"]').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${OUT}/solar-phone.png` });

  // Settings mode: what each reads.
  await ev(() => window.card.shadowRoot.querySelector('.hubcog').click());
  await page.waitForTimeout(400);
  const ids = (k) => ev((k) => [...window.card.shadowRoot.querySelectorAll(`.tabsett .settrow[data-entity="${k}"] .eid`)].map((b) => b.textContent), k);
  assert.deepEqual((await ids('sun')).slice(0, 2), ['sensor.solar_energy', 'sensor.solar_power']);
  assert.equal((await ids('battery'))[0], 'sensor.battery_state_of_charge', 'its charge first');
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.tabsett .settrow[data-entity="days"] .rname > span').textContent), 'history', 'one name, whatever range it shows');

  if (errors.length) console.log('errors:', errors);
  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
