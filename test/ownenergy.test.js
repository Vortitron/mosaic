import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batteryLevel, batteryWatts, energyCheck, energySources, ownEnergy } from '../src/power.js';

const grid = { type: 'grid', stat_energy_from: 'sensor.import', stat_energy_to: 'sensor.export', entity_energy_price: null, number_energy_price: null, stat_cost: null };
const solar = { type: 'solar', stat_energy_from: 'sensor.pv', stat_rate: 'sensor.pv_power' };

test('a battery in either shape the Energy dashboard keeps', () => {
  const old = energySources({ energy_sources: [{ type: 'battery', stat_energy_to: 'sensor.b_in', stat_energy_from: 'sensor.b_out', stat_rate: 'sensor.b_power' }] }).battery[0];
  assert.deepEqual([old.charge, old.discharge, old.fromSolar, old.rate], [['sensor.b_in'], ['sensor.b_out'], null, 'sensor.b_power']);
  const split = energySources({ energy_sources: [{ type: 'battery', stat_energy_from_grid: 'sensor.g2b', stat_energy_from_solar: 'sensor.s2b', stat_energy_to_home: 'sensor.b2h', stat_energy_to_grid: 'sensor.b2g', power_config: { stat_rate_from_solar: 'sensor.s2b_w', stat_rate_to_home: 'sensor.b2h_w' } }] }).battery[0];
  assert.deepEqual(split.charge, ['sensor.g2b', 'sensor.s2b']);
  assert.deepEqual(split.discharge, ['sensor.b2h', 'sensor.b2g']);
  assert.deepEqual([split.fromSolar, split.toGrid, split.ratesIn, split.ratesOut], ['sensor.s2b', 'sensor.b2g', ['sensor.s2b_w'], ['sensor.b2h_w']]);
});

test("the sun's day: where it went, and how much of the house's use was its own", () => {
  // 20 kWh of sun: 5 sent back, 6 into the battery; 8 bought; the battery gave 5 (1 of it to the grid).
  const src = energySources({ energy_sources: [grid, solar, { type: 'battery', stat_energy_from_solar: 'sensor.s2b', stat_energy_to_home: 'sensor.b2h', stat_energy_to_grid: 'sensor.b2g' }] });
  const o = ownEnergy(src, { 'sensor.pv': 20, 'sensor.import': 8, 'sensor.export': 6, 'sensor.s2b': 6, 'sensor.b2h': 4, 'sensor.b2g': 1 });
  assert.equal(o.sunSent, 5, "the battery's 1 kWh to the grid isn't the sun's");
  assert.equal(o.sunStored, 6);
  assert.equal(o.sunHome, 9);
  // Used: 8 + 20 + 5 − 6 − 6 = 21, of which 8 bought.
  assert.equal(o.used, 21);
  assert.equal(Math.round(o.selfShare * 100), 62);
});

test('a battery that says only in and out: the sun used or stored, together', () => {
  const src = energySources({ energy_sources: [grid, solar, { type: 'battery', stat_energy_to: 'sensor.b_in', stat_energy_from: 'sensor.b_out' }] });
  const o = ownEnergy(src, { 'sensor.pv': 10, 'sensor.import': 4, 'sensor.export': 2, 'sensor.b_in': 3, 'sensor.b_out': 2 });
  assert.equal(o.sunStored, null, "can't tell the sun's part of what went in");
  assert.equal(o.sunHome, 8);
  assert.equal(o.used, 11);
});

test('no sun and no battery: nothing to say; the dark: no share', () => {
  assert.equal(ownEnergy(energySources({ energy_sources: [grid] }), {}), null);
  const o = ownEnergy(energySources({ energy_sources: [grid, solar] }), { 'sensor.pv': 0, 'sensor.import': 0 });
  assert.equal(o.selfShare, null);
});

test("a battery's power now and how full it is", () => {
  const states = {};
  const entities = {};
  const add = (id, state, attributes, device_id = 'bat') => {
    states[id] = { entity_id: id, state, attributes };
    entities[id] = { entity_id: id, device_id };
  };
  add('sensor.b_power', '-1500', { unit_of_measurement: 'W' });
  add('sensor.b_in', '10', { unit_of_measurement: 'kWh' });
  add('sensor.phone_battery', '30', { unit_of_measurement: '%', device_class: 'battery' }, 'phone');
  add('sensor.battery_level', '71', { unit_of_measurement: '%', device_class: 'battery' });
  add('sensor.battery_state_of_charge', '72', { unit_of_measurement: '%', device_class: 'battery' });
  const hass = { states, entities };
  const one = energySources({ energy_sources: [{ type: 'battery', stat_energy_to: 'sensor.b_in', stat_energy_from: 'sensor.b_out', stat_rate: 'sensor.b_power' }] }).battery[0];
  assert.equal(batteryWatts(hass, one), -1500, 'charging');
  assert.deepEqual(batteryLevel(hass, one), { id: 'sensor.battery_state_of_charge', pct: 72 }, 'its own device, the state of charge by name first');
  add('sensor.to_home_kw', '0.8', { unit_of_measurement: 'kW' });
  add('sensor.from_sun_w', '200', { unit_of_measurement: 'W' });
  const split = energySources({ energy_sources: [{ type: 'battery', stat_energy_to_home: 'sensor.b_out', power_config: { stat_rate_to_home: 'sensor.to_home_kw', stat_rate_from_solar: 'sensor.from_sun_w' } }] }).battery[0];
  assert.equal(batteryWatts(hass, split), 600, 'giving 800, taking 200');
  assert.equal(batteryLevel({ states, entities: {} }, one), null, 'no device, no guess');
});

test("the energy check counts a battery's counters as used", () => {
  const states = { 'sensor.b2h': { entity_id: 'sensor.b2h', state: '5', attributes: { device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing' } } };
  const prefs = { energy_sources: [{ type: 'battery', stat_energy_to_home: 'sensor.b2h' }], device_consumption: [] };
  const r = energyCheck({ states, entities: {}, devices: {} }, prefs);
  assert.ok(!JSON.stringify(r).includes('sensor.b2h'), 'not offered as something uncounted');
});

test("months added up by calendar month, a row placed by a day inside it", async () => {
  const { byMonth, bigKwhText } = await import('../src/power.js');
  // Home Assistant's midnight on 1 December an hour before the screen's.
  const dec = new Date(2026, 11, 1).getTime() - 3600e3;
  const nov = new Date(2026, 10, 1).getTime();
  const m = byMonth({ 'sensor.a': [{ start: nov, change: 300 }, { start: dec, change: 120.5 }], 'sensor.b': [{ start: new Date(dec).toISOString(), change: 10 }] }, ['sensor.a', 'sensor.b']);
  assert.deepEqual(m, { '2026-10': 300, '2026-11': 130.5 });
  assert.deepEqual(byMonth(null, ['sensor.a']), {});
  assert.equal(bigKwhText(9432), '9432 kWh');
  assert.equal(bigKwhText(34400), '34.4 MWh');
  assert.equal(bigKwhText(123456), '123 MWh');
});
