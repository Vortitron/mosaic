import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fracOf, hourPrices, midHours, parsePlan, predict, priceScale, readNum, planAt, planEntityFor, planRange, planRows, planSummary, planText, valueAt,
} from '../src/heatplan-model.js';

const d = (y, m, day, h = 0, min = 0) => new Date(y, m - 1, day, h, min);

test('the helper a plan is kept in', () => {
  assert.equal(planEntityFor('input_number.bio2_desired_temperature'), 'input_text.bio2_desired_temperature_plan');
});

test('a plan as text and back', () => {
  const plan = { start: d(2026, 11, 28, 9), mins: 60, values: [20, 20, null, 18.5, null, null] };
  const text = planText(plan);
  assert.equal(text, '2026-11-28T09:00/60/20,20,,18.5');
  const back = parsePlan(text);
  assert.equal(back.start.getTime(), plan.start.getTime());
  assert.deepEqual(back.values, [20, 20, null, 18.5]);
  assert.equal(planText({ start: d(2026, 11, 28, 9), mins: 60, values: [null, null] }), '', 'nothing planned: empty');
  assert.equal(parsePlan(''), null);
  assert.equal(parsePlan('rubbish'), null);
  assert.equal(parsePlan('2026-11-28T09:00/1/20'), null, 'steps of a minute are not a plan');
  // Twenty-four hours of tenths fit the helper.
  assert.ok(planText({ start: d(2026, 11, 28, 9), mins: 60, values: Array(24).fill(19.5) }).length < 255);
});

test('read from where it stands now', () => {
  const plan = parsePlan('2026-11-28T09:00/60/20,20,,18');
  assert.equal(planAt(plan, d(2026, 11, 28, 10, 30)), 20);
  assert.equal(planAt(plan, d(2026, 11, 28, 11, 0)), null);
  assert.equal(planAt(plan, d(2026, 11, 28, 12, 59)), 18);
  assert.equal(planAt(plan, d(2026, 11, 28, 13, 0)), null, 'past its end');
  assert.equal(planAt(plan, d(2026, 11, 28, 8, 59)), null, 'before it');
  const rows = planRows(plan, d(2026, 11, 28, 10, 20), 4);
  assert.deepEqual(rows.map((r) => [r.start.getHours(), r.value]), [[10, 20], [11, null], [12, 18], [13, null]]);
  assert.equal(planRows(null, d(2026, 11, 28, 23, 5), 24)[1].start.getDate(), 29, 'on into tomorrow');
});

test('a finger along a bar: the first part is no plan', () => {
  assert.equal(valueAt(0.05, 10, 26), null);
  assert.equal(valueAt(0.14, 10, 26), 10);
  assert.equal(valueAt(1, 10, 26), 26);
  assert.equal(valueAt(0.57, 10, 26), 18);
  assert.equal(fracOf(null, 10, 26), 0);
  assert.ok(Math.abs(valueAt(fracOf(21.5, 10, 26), 10, 26) - 21.5) < 1e-9);
  assert.deepEqual(planRange(10, 30, '°'), [10, 26], 'a room no warmer than 26');
  assert.deepEqual(planRange(40, 75, '°C'), [40, 75], 'a hot water tank its own');
});

test('where the room is likely to be: warmed in time, then cooling', () => {
  // 20° wanted 14:00–16:00, the room at 13° now (10:00), 2°/h, τ 4 h, 0° out,
  // and 13° kept between plans.
  const now = d(2026, 11, 28, 10);
  const plan = { start: now, mins: 60, values: [null, null, null, null, 20, 20] };
  const rows = planRows(plan, now, 10);
  const g = predict({ rows, now, start: 13, rate: 2, tau: 4, idle: 13, outdoor: () => 0 });
  assert.equal(g.length, 11, 'each row, and the end of the last');
  assert.equal(g[0], 13, 'now: as it reads');
  // Seven degrees at two an hour: it starts at half past ten.
  assert.ok(g[1] > 13.5 && g[1] <= 14, 'half an hour in by 11:00');
  assert.equal(g[4], 20, 'warm by 14:00');
  assert.ok(g[2] > g[1] && g[3] > g[2], 'warming on');
  assert.equal(g[6], 20, 'held to 16:00');
  assert.ok(g[7] < 20 && g[7] > 13, 'then cools');
  assert.equal(g[8], 13, 'and is kept at 13° again');
  // Too far to go in the time: it gets as warm as it can.
  const late = predict({ rows: planRows({ start: now, mins: 60, values: [null, 22] }, now, 3), now, start: 13, rate: 2, tau: 4, idle: 13 });
  assert.equal(late[1], 15, 'two degrees in the hour: short of 22');
  // Unheated between plans: it drifts to where it settles (13° here, not
  // the 0° outdoors), and is kept above a frost guard.
  const drift = predict({ rows: planRows(null, now, 12), now, start: 18, rate: 2, tau: 3, rest: () => 13 });
  assert.ok(drift[3] < 15 && drift[11] > 13 && drift[11] < 13.2, `drifts to 13: ${drift.join(' ')}`);
  const guard = predict({ rows: planRows(null, now, 12), now, start: 18, rate: 2, tau: 3, floor: 15, rest: () => 5 });
  assert.equal(guard[12], 15, 'held at the frost guard');
  assert.deepEqual(midHours([10, 12, 13]), [11, 12.5]);
  // No reading: taken to be where it should be.
  assert.equal(predict({ rows, now, start: null, rate: 2, tau: 4, idle: 13 })[0], 13);
});

test('a setting as a number or from an entity', () => {
  const states = { 'input_number.bio_heat_rate': { state: '2.919' }, 'sensor.gone': { state: 'unavailable' } };
  assert.equal(readNum(states, 'input_number.bio_heat_rate', 2), 2.919);
  assert.equal(readNum(states, 3, 2), 3);
  assert.equal(readNum(states, '1.5', 2), 1.5);
  assert.equal(readNum(states, 'sensor.gone', 2), 2);
  assert.equal(readNum(states, undefined, 2), 2);
});

test('a round scale for the prices', () => {
  assert.deepEqual(priceScale([0.4, 1.73, 0.9]), { lo: 0, hi: 2, ticks: [0, 1, 2] });
  assert.deepEqual(priceScale([-0.12, 0.3]), { lo: -0.2, hi: 0.5, ticks: [-0.2, 0, 0.5] });
  assert.equal(priceScale([null, null]), null);
});

test('the price in each hour, from quarter-hours or hours', () => {
  const rows = planRows(null, d(2026, 11, 28, 9, 10), 2);
  const q = (h, m, v) => ({ start: d(2026, 11, 28, h, m), end: d(2026, 11, 28, h, m + 15), value: v });
  assert.deepEqual(hourPrices(rows, [q(9, 0, 1), q(9, 15, 2), q(9, 30, 3), q(9, 45, 4)]), [2.5, null]);
});

test('said briefly', () => {
  const plan = parsePlan('2026-11-28T09:00/60/20,20,20,,18');
  assert.equal(planSummary(planRows(plan, d(2026, 11, 28, 9), 6)), '20° 09:00–12:00, 18° 13:00–14:00');
  assert.equal(planSummary(planRows(null, d(2026, 11, 28, 9), 6)), '');
});
