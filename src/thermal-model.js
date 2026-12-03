// How a room warms and cools, learnt from its own history: Home Assistant's
// hourly means for the room's temperature, the outdoor temperature and
// (where the room has one) the heating's power. No DOM here: tested in node.
//
// The room is taken to obey, hour by hour,
//
//   dT/dt = -k (T - R) + r H,   R = a + b * outdoor
//
// where R is the temperature it settles at with the heating off (not the
// outdoor temperature: a hall inside a house settles well above it, and
// higher on a mild day), k how fast it closes the gap (1/k is its time
// constant), r how fast the heating warms it at full power and H the share of
// the hour it heated (0 to 1). A heating that holds the room answers it hour
// by hour, so a straight fit of all the hours is fooled; instead k and R come
// from the hours it clearly fell, r from those it clearly rose, and how R
// follows the outdoors from the hours it was held (see fitRoom).

const MIN_HOURS = 24;

// Solve A x = y (small, square) by Gaussian elimination; null if singular.
function solve(A, y) {
  const n = y.length;
  const M = A.map((row, i) => [...row, y[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-9) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Least squares: rows of [x...] against ys.
export function leastSquares(X, ys) {
  const m = X[0].length;
  const A = Array.from({ length: m }, () => new Array(m).fill(0));
  const b = new Array(m).fill(0);
  X.forEach((x, i) => {
    for (let p = 0; p < m; p++) {
      b[p] += x[p] * ys[i];
      for (let q = 0; q < m; q++) A[p][q] += x[p] * x[q];
    }
  });
  return solve(A, b);
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const median = (xs) => {
  const s = [...xs].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const quantile = (xs, q) => {
  const s = [...xs].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))] : null;
};

// Hourly series ({ start: ms, mean }) to a map by hour.
const byHour = (rows) => new Map((rows || []).filter((r) => Number.isFinite(r.mean)).map((r) => [Math.floor(r.start / 3600e3), r.mean]));

// { temp, out, heat } hourly means (heat: watts, or null) -> the room's
// figures, or { ok: false, hours } when there is too little to go on.
export function fitRoom({ temp, out = null, heat = null }) {
  const T = byHour(temp);
  // No outdoor temperature to go by: the room settles at one temperature.
  const O = out ? byHour(out) : new Map([...T.keys()].map((h) => [h, 0]));
  const noOut = !out;
  const P = heat ? byHour(heat) : null;
  const pmax = P && P.size ? quantile([...P.values()], 0.98) : 0;
  const steps = [];
  for (const [h, t0] of T) {
    const t1 = T.get(h + 1);
    const o = O.get(h) ?? O.get(h + 1);
    if (t1 === undefined || o === undefined) continue;
    const dT = t1 - t0;
    // A door left open, a sensor hit by the sun: not the room.
    if (Math.abs(dT) > 4) continue;
    const H = P && pmax > 0 ? clamp((P.get(h) ?? 0) / pmax, 0, 1) : null;
    steps.push({ T: (t0 + t1) / 2, end: t1, o, dT, H });
  }
  const temps = [...T.values()];
  const floor = temps.length ? Math.round(quantile(temps, 0.1) * 2) / 2 : null;
  if (steps.length < MIN_HOURS) return { ok: false, hours: steps.length, floor };
  // A heating that holds the room (a thermostat, a frost guard) answers it
  // hour by hour, so the hours it holds say nothing about how the room loses
  // heat: the losses are learnt from chosen hours, tried in turn until one
  // choice gives a room that loses heat.
  const Hs = steps.map((s) => s.H).filter((h) => h !== null);
  const usual = Hs.length ? quantile(Hs, 0.5) : null;
  const offAt = Hs.length ? quantile(Hs, 0.05) + 0.05 : null;
  // A fall that ends near the lowest the room is kept at was most likely
  // cut short by the heating coming on (a frost guard), which shows as long
  // flat stretches at the bottom: left out.
  const guarded = floor !== null && steps.filter((s) => Math.abs(s.dT) < 0.07 && s.end <= floor + 1).length >= steps.length * 0.3;
  const free = (s) => s.dT <= -0.1 && !(guarded && s.end <= floor + 0.3);
  const choices = [
    // The heating at its lowest, however the room moved (choosing hours by
    // how the room moved bends the answer, so this is first).
    offAt === null ? [] : steps.filter((s) => s.H !== null && s.H <= offAt),
    // The hours it fell, with the heating no more than usual.
    steps.filter((s) => free(s) && (usual === null || s.H === null || s.H <= usual + 0.05)),
    // The hours it fell.
    steps.filter(free),
  ];
  // A resting temperature that follows the outdoors more than one for one
  // is no room: the hours chosen were held as well as left (a heat pump
  // ticking over, turning itself up on the cold ones), so the next choice
  // is tried; only the last one's answer is kept within bounds.
  const lossFrom = (falling, last) => {
    if (falling.length < 8 || !falling.some((s) => s.dT <= -0.1)) return null;
    // The falls tend to come at the same time of day (after an evening's
    // warmth), so the outdoors may barely differ between them: then only a
    // resting temperature is fitted, and how it follows the outdoors comes
    // from the held hours below (or not at all).
    const mean = falling.reduce((u, x) => u + x.o, 0) / falling.length;
    const spread = Math.sqrt(falling.reduce((t, s) => t + (s.o - mean) ** 2, 0) / falling.length);
    const withOut = !noOut && spread >= 1.5;
    const c = leastSquares(falling.map((s) => (withOut ? [1, s.T, s.o] : [1, s.T])), falling.map((s) => s.dT));
    if (!c || !(-c[1] > 0.01)) return null;
    const kk = clamp(-c[1], 0.02, 1.5);
    let bb = withOut ? c[2] / kk : 0;
    let aa = c[0] / kk;
    if (!Number.isFinite(bb) || bb < 0 || bb > 1) {
      if (!last && withOut) return null;
      bb = clamp(Number.isFinite(bb) ? bb : 0, 0, 1);
      aa = median(falling.map((s) => s.T + s.dT / kk - bb * s.o));
    }
    return { k: kk, a: aa, b: bb, withOut };
  };
  const loss = choices.reduce((got, set, i) => got || lossFrom(set, i === choices.length - 1), null);
  if (!loss) return { ok: false, hours: steps.length, floor };
  const { k, withOut } = loss;
  let { a, b } = loss;
  // Warming as it does when the heating is on: the rises (with the heating
  // above its usual, if its power is known), with what the room was losing
  // meanwhile put back.
  // With the power known, from the hours it was well on, scaled to full;
  // without, from the clear rises.
  let rises = [];
  if (usual !== null) {
    const on = quantile(Hs, 0.9);
    rises = steps.filter((s) => s.H !== null && s.H >= Math.max(0.3, on - 0.1) && s.dT > 0).map((s) => (s.dT + k * (s.T - (a + b * s.o))) / s.H);
  }
  if (rises.length < 3) rises = steps.filter((s) => s.dT >= 0.3).map((s) => s.dT + k * (s.T - (a + b * s.o)));
  const r = rises.length >= 3 ? (usual !== null && rises.length >= 3 ? median(rises) : quantile(rises, 0.75)) : null;
  // Held (barely moving, the heating on): the heating then makes up what is
  // lost, r H = k (T - a - b outdoor), so the colder it is out, the more it
  // takes. That gives how the resting temperature follows the outdoors.
  if (!withOut && !noOut && r && usual !== null) {
    const held = steps.filter((s) => Math.abs(s.dT) < 0.1 && s.H !== null && s.H > 0.02);
    const hs = Math.sqrt(held.reduce((t, s) => t + (s.o - held.reduce((u, x) => u + x.o, 0) / held.length) ** 2, 0) / Math.max(1, held.length));
    if (held.length >= MIN_HOURS && hs >= 1) {
      const h = leastSquares(held.map((s) => [1, s.T, s.o]), held.map((s) => s.H));
      const bh = h ? (-h[2] * r) / k : NaN;
      if (Number.isFinite(bh) && bh >= 0 && bh <= 1) {
        b = bh;
        a = median(held.map((s) => s.T - (r / k) * s.H - b * s.o));
      }
    }
  }
  return {
    ok: true,
    hours: steps.length,
    k: Math.round(k * 1000) / 1000,
    tau: Math.round((1 / k) * 10) / 10,
    a: Math.round(a * 10) / 10,
    b: Math.round(b * 100) / 100,
    rate: r === null ? null : Math.round(clamp(r, 0.2, 8) * 10) / 10,
    floor,
  };
}

// Where the room settles with the heating off, at an outdoor temperature.
export const restAt = (fit, outdoor) => fit.a + fit.b * outdoor;
