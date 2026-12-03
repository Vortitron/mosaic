import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitRoom, restAt } from '../src/thermal-model.js';

// Ten days of a made-up hall: k 0.3/h (τ 3.3 h), settling at 12 + 0.25 ×
// outdoor, 3°/h at full power, heated 17:00–21:00 each day, the outdoors
// swinging −5 to +3 over the day.
function hall({ withPower = true, base = 0 } = {}) {
  const k = 0.3; const a = 12; const b = 0.25; const r = 3;
  const t0 = Date.UTC(2026, 10, 18) ;
  const temp = []; const out = []; const heat = [];
  let T = 13;
  for (let h = 0; h < 240; h++) {
    const hod = h % 24;
    const o = -1 - 4 * Math.cos(((hod - 3) / 24) * 2 * Math.PI);
    // `base`: heating that never goes quite off: a heat pump ticking over,
    // turning itself up a little to hold the room at 13°.
    const H = hod >= 17 && hod < 21 ? 1 : base ? Math.min(0.25, Math.max(base, base + 0.6 * (13 - T))) : 0;
    const start = t0 + h * 3600e3;
    temp.push({ start, mean: T });
    out.push({ start, mean: o });
    heat.push({ start, mean: H * 2000 + (base ? 0 : 15) });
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

test('learnt from a room whose heating never goes off, not fooled by its quietest hours', () => {
  // Ticking over at 5% it adds 0.15°/h, so the room settles a little higher.
  const f = fitRoom(hall({ base: 0.05 }));
  assert.equal(f.ok, true);
  assert.ok(Math.abs(f.k - 0.3) < 0.08, `k ${f.k}`);
  assert.ok(Math.abs(restAt(f, 0) - 12.5) < 1.2, `rest at 0° ${restAt(f, 0)}`);
  assert.ok(f.b < 0.9, `b ${f.b}`);
});

test('learnt from the temperatures alone', () => {
  const f = fitRoom(hall({ withPower: false }));
  assert.equal(f.ok, true);
  assert.ok(Math.abs(f.k - 0.3) < 0.08, `k ${f.k}`);
  assert.ok(f.rate > 1.5 && f.rate < 4.5, `rate ${f.rate}`);
  assert.ok(Math.abs(restAt(f, 0) - 12) < 1.5, `rest at 0° ${restAt(f, 0)}`);
});

// A hall held by a frost guard at 13° (its heating answering it every
// hour), warmed to 20° for three hours each evening, settling at 11 + 0.2 ×
// outdoor with k 0.3/h, 3°/h at full power: the held hours must not count.
function guarded() {
  const t0 = Date.UTC(2026, 10, 18);
  const temp = []; const out = []; const heat = [];
  let T = 13;
  for (let h = 0; h < 240; h++) {
    const hod = h % 24;
    const o = -2 - 3 * Math.cos(((hod - 3) / 24) * 2 * Math.PI);
    const target = hod >= 18 && hod < 21 ? 20 : 13;
    const start = t0 + h * 3600e3;
    temp.push({ start, mean: T });
    out.push({ start, mean: o });
    let used = 0;
    for (let s = 0; s < 10; s++) {
      // Full on below the target, just enough to hold it there, off above.
      const H = T < target ? 1 : T < target + 0.1 ? Math.min(1, Math.max(0, (0.3 * (T - (11 + 0.2 * o))) / 3)) : 0;
      used += H / 10;
      T += (-0.3 * (T - (11 + 0.2 * o)) + 3 * H) / 10;
    }
    heat.push({ start, mean: 300 + used * 2500 });
  }
  return { temp, out, heat };
}

test('learnt from a room a frost guard holds, not fooled by the held hours', () => {
  for (const withPower of [true, false]) {
    const g = guarded();
    const f = fitRoom({ temp: g.temp, out: g.out, heat: withPower ? g.heat : null });
    assert.equal(f.ok, true, `ok (power ${withPower})`);
    assert.ok(Math.abs(f.k - 0.3) < 0.08, `k ${f.k} (power ${withPower})`);
    assert.ok(Math.abs(restAt(f, -2) - 10.6) < 1.5, `rest ${restAt(f, -2)} (power ${withPower})`);
    assert.ok(f.rate > 2 && f.rate < 4, `rate ${f.rate} (power ${withPower})`);
    assert.equal(f.floor, 13, 'the frost guard');
  }
});

test('too little to go on', () => {
  const h = hall();
  const f = fitRoom({ temp: h.temp.slice(0, 10), out: h.out.slice(0, 10) });
  assert.equal(f.ok, false);
  assert.equal(f.hours, 9);
});
