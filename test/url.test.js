import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uiFromHash, uiToHash } from '../src/url.js';

test('where the viewer is, in the address and back', () => {
  const states = [
    { tab: 'clock', app: null },
    { tab: 'start', app: { kind: 'room', area: 'bio', pivot: 'climate' } },
    { tab: 'settings', app: { kind: 'device', device: 'a1b2c3', pivot: null } },
    { tab: 'house', app: { kind: 'room', area: 'living room', pivot: null } },
  ];
  for (const s of states) assert.deepEqual(uiFromHash(uiToHash(s)), s);
  assert.equal(uiToHash(states[1]), '#mosaic=start/room/bio/climate');
  assert.equal(uiFromHash(''), null);
  assert.equal(uiFromHash('#something-else'), null, 'another hash is left alone');
});
