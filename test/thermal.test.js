import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitRoom, restAt } from '../src/thermal-model.js';

// Ten days of a made-up hall: k 0.3/h (τ 3.3 h), settling at 12 + 0.25 ×
// outdoor, 3°/h at full power, heated 17:00–21:00 each day, the outdoors
// swinging −5 to +3 over the day.
function hall({ withPower = true } = {}) {
  const k = 0.3; const a = 12; const b = 0.25; const r = 3;
  const t0 = Date.UTC(2026, 10, 18) ;
  const temp = []; const out = []; const heat = [];
  let T = 13;
  for (let h = 0; h < 240; h++) {
    const hod = h % 24;
    const o = -1 - 4 * Math.cos(((hod - 3) / 24) * 2 * Math.PI);
    const H = hod >= 17 && hod < 21 ? 1 : 0;
    const start = t0 + h * 3600e3;
    temp.push({ start, mean: T });
    out.push({ start, mean: o });
    heat.push({ start, mean: H * 2000 + 15 });
    // Ten small steps through the hour.
    for (let s = 0; s < 10; s++) T += (-k * (T - (a + b * o)) + r * H) / 10;
  }
  return { temp, out, heat: withPower ? heat : null };
}

test('learnt from a room with its heating power', () => {
  const f = fitRoom(hall());
  assert.equal(f.ok, true);
  assert.ok(Math.abs(f.k - 0.3) < 0.05, `k ${f.k}`);
  assert.ok(Math.abs(f.rate - 3) < 0.5, `rate ${f.rate}`);
  assert.ok(Math.abs(restAt(f, 0) - 12) < 1, `rest at 0° ${restAt(f, 0)}`);
  assert.ok(f.b >= 0 && f.b <= 1);
});

test('learnt from the temperatures alone', () => {
  const f = fitRoom(hall({ withPower: false }));
  assert.equal(f.ok, true);
  assert.ok(Math.abs(f.k - 0.3) < 0.08, `k ${f.k}`);
  assert.ok(f.rate > 1.5 && f.rate < 4.5, `rate ${f.rate}`);
  assert.ok(Math.abs(restAt(f, 0) - 12) < 1.5, `rest at 0° ${restAt(f, 0)}`);
});

test('too little to go on', () => {
  const h = hall();
  const f = fitRoom({ temp: h.temp.slice(0, 10), out: h.out.slice(0, 10) });
  assert.equal(f.ok, false);
  assert.equal(f.hours, 9);
});
