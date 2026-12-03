import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settingPatch, settingValue } from '../src/tabsettings.js';

test('a choice as a setting: blank takes it out, true and false kept as such', () => {
  assert.equal(settingValue(''), null);
  assert.equal(settingValue('true'), true);
  assert.equal(settingValue('false'), false);
  assert.equal(settingValue('roman'), 'roman');
});

test('a setting set inside its group, the group gone once empty', () => {
  const config = { clock: { numbers: 'roman', seconds: false }, price_entity: 'sensor.p' };
  assert.deepEqual(settingPatch(config, 'clock.words', true), { clock: { numbers: 'roman', seconds: false, words: true } });
  assert.deepEqual(settingPatch(config, 'clock.numbers', null), { clock: { seconds: false } });
  assert.deepEqual(settingPatch({ clock: { seconds: false } }, 'clock.seconds', null), { clock: null });
  assert.deepEqual(settingPatch(config, 'price_entity', null), { price_entity: null });
  assert.deepEqual(config.clock, { numbers: 'roman', seconds: false }, 'left as it was');
});
