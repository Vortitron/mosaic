// A room's climate pivot against the harness, at 09:10 on Saturday 28
// November 2026, on a phone: the gauge says what it sets and opens its
// dialog; the back button sits at the bottom; the address keeps the room
// and pivot, so a reload opens there; the day's plan is folded until
// tapped, made as a helper, set by dragging across the bars (no linking:
// the "likely" bars behind show the warming before and the cooling after),
// with the prices as bars on their own scale, the cog's settings.
// node tools/heatplantest.cjs [dir]
const { chromium } = require('playwright');
const assert = require('assert');
const OUT = process.argv[2] || '/tmp';
const BASE = process.env.URL || 'http://127.0.0.1:18766/tools/harness/';
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB' });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(2026, 10, 28, 9, 10) });
  page.on('pageerror', (e) => errors.push(process.env.STACK ? e.stack : e.message));
  await page.goto(`${BASE}?bare`);
  await page.waitForFunction(() => window.booted);
  await page.waitForTimeout(1200);
  const ev = (f, a) => page.evaluate(f, a);
  const q = (sel) => ev((s) => { const n = window.card.shadowRoot.querySelector(s); return n && n.textContent.trim(); }, sel);
  const has = (sel) => ev((s) => !!window.card.shadowRoot.querySelector(s), sel);
  const click = async (sel) => {
    await ev((s) => window.card.shadowRoot.querySelector(s).click(), sel);
    await page.waitForTimeout(300);
  };

  // The address follows the tabs.
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.hub button')].find((b) => b.textContent === 'clock').click());
  await page.waitForTimeout(200);
  assert.equal(await ev(() => location.hash), '#mosaic=clock');
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.hub button')].find((b) => b.textContent === 'start').click());

  await ev(() => {
    window.moreInfo.length = 0;
    window.card._openApp({ kind: 'room', area: 'hallway' });
  });
  await page.waitForTimeout(500);
  await ev(() => [...window.card.shadowRoot.querySelectorAll('.overlay .pivots button')].find((b) => b.textContent === 'climate').click());
  await page.waitForTimeout(700);
  assert.equal(await ev(() => location.hash), '#mosaic=start/room/hallway/climate', 'the room and pivot in the address');

  // The gauge: what it sets, by name, and a tap opens its dialog.
  assert.equal(await q('.hname'), 'House Heatingclimate.house');
  await ev(() => window.card.shadowRoot.querySelector('.pheat .bgauge').click());
  await ev(() => window.card.shadowRoot.querySelector('.hname').click());
  assert.deepEqual(await ev(() => window.moreInfo), ['climate.house', 'climate.house']);

  // The back button: at the bottom, clear of the status bar.
  const back = await ev(() => { const r = window.card.shadowRoot.querySelector('.overlay .back').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight }; });
  assert.ok(back.bottom > back.h - 70 && back.bottom <= back.h, 'in the bar at the bottom');

  // Folded, and says it isn't set up; open, an admin makes the helper in a
  // tap and sees what it follows.
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.hptoggle').getAttribute('aria-expanded')), 'false');
  assert.equal(await q('.hps'), 'not set up');
  assert.equal(await has('.hbars'), false);
  await click('.hptoggle');
  assert.equal(await q('.hpmake'), 'Plans are kept in a helper.make it');
  const fields = await ev(() => [...window.card.shadowRoot.querySelectorAll('.hpset .field > span')].map((n) => n.textContent));
  assert.deepEqual(fields, ['heating', 'prices', 'warms by', 'cools, time constant', 'between plans', 'learns from', 'outdoors']);
  await page.screenshot({ path: `${OUT}/heatplan-setup.png` });
  await click('[data-planmake]');
  const made = await ev(() => window.hass.ws.filter((m) => /input_text\/create|entity_registry\/update/.test(m.type)).map((m) => [m.type, m.max || m.new_entity_id]));
  assert.deepEqual(made, [['input_text/create', 255], ['config/entity_registry/update', 'input_text.house_plan']]);
  await ev(() => window.card._renderApp());
  await page.waitForTimeout(300);
  assert.equal(await has('.hpset'), false, 'made: the settings fold away behind the cog');
  assert.equal(await q('.hps'), 'nothing planned');
  const labels = await ev(() => [...window.card.shadowRoot.querySelectorAll('.hrow:not(.hscale) .hlab')].map((n) => n.textContent));
  assert.equal(labels.length, 24);
  assert.deepEqual([labels[0], labels[1], labels[15]], ['Sat 09', '10', 'Sun 00']);

  // The cog: what it learnt from the hallway's last ten days (made up to
  // settle at 15 + 0.3 × outdoor, k 0.25/h, 2.5°/h), and from which ids.
  await click('[data-hpcog]');
  await page.waitForTimeout(400);
  const opts = await ev(() => ['warm', 'cool', 'idle'].map((k) => window.card.shadowRoot.querySelector(`select[data-hpk="${k}"] option`).textContent));
  console.log('learnt:', opts.join(' | '), '|', await q('.hplearnt'));
  assert.match(opts[0], /^learnt: 2\.[3-7]° an hour$/);
  assert.match(opts[1], /^learnt: [34](\.\d)? hours$/);
  assert.match(opts[2], /^unheated, kept above /);
  assert.match(await q('.hplearnt'), /^Settles at 1[45](\.\d)?° when it is 0° outside, .*sensor\.hallway_temperature sensor\.outdoor_temperature sensor\.heat_pump_power$/);
  // A redraw (as after a save) keeps the cog open and the page where it was.
  await ev(() => { const p = window.card.shadowRoot.querySelector('.layer .ppage[data-pivot="climate"]'); p.scrollTop = 300; });
  const before = await ev(() => window.card.shadowRoot.querySelector('.layer .ppage[data-pivot="climate"]').scrollTop);
  await ev(() => window.card._render());
  await page.waitForTimeout(900);
  assert.equal(await has('.hpset'), true, 'the cog still open');
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.layer .ppage[data-pivot="climate"]').scrollTop), before, 'scrolled where it was');
  // Warms by 3° an hour, saved in the dashboard by setpoint.
  await ev(() => { const s = window.card.shadowRoot.querySelector('select[data-hpk="warm"]'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(500);
  assert.deepEqual(await ev(() => window.card._config.heat_plans), { 'climate.house': { warm: 3 } });
  await click('[data-hpcog]');

  // Drag 11:00 to 15:00 a little over halfway: those hours planned, the
  // others left alone (no linking).
  const rowAt = (i, frac) => ev(([i, frac]) => { const r = window.card.shadowRoot.querySelectorAll('.hbar')[i].getBoundingClientRect(); return [r.left + r.width * frac, r.top + r.height / 2]; }, [i, frac]);
  const drag = async (from, to, frac) => {
    await ev((i) => window.card.shadowRoot.querySelectorAll('.hbar')[i].scrollIntoView({ block: 'center' }), from);
    const a = await rowAt(from, frac);
    const b = await rowAt(to, frac);
    await page.mouse.move(...a);
    await page.mouse.down();
    for (let k = 1; k <= 10; k++) await page.mouse.move(a[0], a[1] + ((b[1] - a[1]) * k) / 10);
    await page.mouse.up();
    await page.waitForTimeout(400);
  };
  await drag(2, 6, 0.9);
  const sets = () => ev(() => window.hass.calls.filter((c) => c.domain === 'input_text').map((c) => c.data.value));
  const saved = (await sets()).at(-1);
  console.log('saved:', saved);
  assert.match(saved, /^2026-11-28T09:00\/60\/,,(\d+(\.5)?,){4}\d+(\.5)?$/, 'only 11:00–15:00, nothing either side');
  const want = Number(saved.split('/')[2].split(',')[2]);
  await click('.hptoggle');
  assert.equal(await q('.hps'), `${want}° · 11:00–16:00`, 'folded: briefly');
  assert.equal(await ev(() => window.card.shadowRoot.querySelectorAll('.hpmini rect:not(.off)').length), 5);
  await click('.hptoggle');

  // Over the bars, a line where the room is likely to be: warming before
  // 11:00, held, then drifting down towards where it settles (about 14.5°).
  const likely = await ev(() => [...window.card.shadowRoot.querySelectorAll('.hrow:not(.hscale) .hbar b')].map((b) => b.textContent));
  const num = (t) => parseFloat(t.replace('~', ''));
  console.log('likely:', likely.slice(0, 14).join(' '));
  assert.ok(likely[0].startsWith('~') && likely[1].startsWith('~') && !likely[2].startsWith('~'));
  assert.ok(num(likely[1]) > num(likely[0]), 'warming before 11:00');
  assert.ok(num(likely[8]) < want && num(likely[10]) < num(likely[8]) && num(likely[13]) > 14, 'drifting down after, not to the outdoors');
  const pts = await ev(() => window.card.shadowRoot.querySelector('.hline path').getAttribute('d').split('C').length);
  assert.equal(pts, 24, 'a smooth line through the 24 hours');

  // Prices: a bar of their own beside each hour of today, on a scale.
  const pr = await ev(() => [...window.card.shadowRoot.querySelectorAll('.hrow:not(.hscale) .hpr')].map((p) => !!p.querySelector('s')));
  assert.equal(pr.length, 24);
  assert.ok(pr[0] && pr[14] && !pr[15], 'today priced, tomorrow not yet');
  const ticks = await ev(() => [...window.card.shadowRoot.querySelectorAll('.hpsc span')].map((s) => s.textContent));
  assert.equal(ticks[0], '0');
  assert.match(await q('.hkey'), /wanted\s*likely\s*price, kr\/kWh/);
  await page.screenshot({ path: `${OUT}/heatplan-phone.png` });
  await page.screenshot({ path: `${OUT}/heatplan-phone-full.png`, fullPage: true });

  // A reload opens the room on its climate pivot again, the plan still open.
  await page.reload();
  await page.waitForFunction(() => window.booted);
  await page.waitForTimeout(1500);
  assert.match(await q('.overlay .apptitle span'), /^Hallway/);
  assert.equal(await q('.overlay .pivots button.on'), 'climate');
  assert.equal(await ev(() => window.card.shadowRoot.querySelector('.hptoggle').getAttribute('aria-expanded')), 'true');
  await ev(() => window.card.shadowRoot.querySelector('.overlay .back').click());
  await page.waitForTimeout(300);
  assert.equal(await ev(() => location.hash), '#mosaic=start', 'closed: out of the address');

  if (errors.length) console.log('errors:', errors);
  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
