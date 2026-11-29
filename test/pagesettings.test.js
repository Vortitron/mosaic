import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, reorder } from '../src/pagesettings.js';

test("a page's things in its own order, the hidden left out", () => {
  const ids = ['a', 'b', 'c', 'd'];
  assert.deepEqual(arrange(ids, null), ids);
  assert.deepEqual(arrange(ids, { order: ['c', 'a'] }), ['c', 'a', 'b', 'd'], 'the rest after, as they were');
  assert.deepEqual(arrange(ids, { order: ['c', 'a'], hide: ['b'] }), ['c', 'a', 'd']);
  assert.deepEqual(arrange(ids, { hide: ['b'] }, true), ids, 'settings mode shows them all');
  assert.deepEqual(arrange(ids, { order: ['x', 'd'] }), ['d', 'a', 'b', 'c'], 'gone things in the order are no matter');
});

test("one pivot's rows rearranged, the page's order kept around them", () => {
  assert.deepEqual(reorder(['s1', 'l1', 'm1', 'l2', 's2'], ['l2', 'l1']), ['s1', 'l2', 'm1', 'l1', 's2']);
});
