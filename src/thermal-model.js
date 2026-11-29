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
// the hour it heated (0 to 1). Fitted by least squares on dT/dt = c0 + c1 T +
// c2 outdoor + c3 H. With no heating power to go by, the passive part is
// fitted on the hours it fell or held, and r from the hours it rose.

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
    steps.push({ T: (t0 + t1) / 2, o, dT, H });
  }
  const temps = [...T.values()];
  const floor = temps.length ? Math.round(quantile(temps, 0.03) * 2) / 2 : null;
  if (steps.length < MIN_HOURS) return { ok: false, hours: steps.length, floor };
  let k;
  let a;
  let b;
  let r;
  const withPower = P && pmax > 0 && steps.some((s) => s.H > 0.2);
  if (withPower) {
    const c = leastSquares(steps.map((s) => (noOut ? [1, s.T, s.H] : [1, s.T, s.o, s.H])), steps.map((s) => s.dT));
    if (!c) return { ok: false, hours: steps.length, floor };
    k = -c[1];
    a = c[0] / k;
    b = noOut ? 0 : c[2] / k;
    r = c[noOut ? 2 : 3];
  } else {
    // Passive hours: those it fell or barely moved.
    const passive = steps.filter((s) => s.dT <= 0.1);
    if (passive.length < MIN_HOURS / 2) return { ok: false, hours: steps.length, floor };
    const c = leastSquares(passive.map((s) => (noOut ? [1, s.T] : [1, s.T, s.o])), passive.map((s) => s.dT));
    if (!c) return { ok: false, hours: steps.length, floor };
    k = -c[1];
    a = c[0] / k;
    b = noOut ? 0 : c[2] / k;
    r = null;
  }
  if (!(k > 0)) return { ok: false, hours: steps.length, floor };
  k = clamp(k, 0.02, 1.5);
  // How much the resting temperature follows the outdoors: between not at
  // all (an inner room) and fully (a shed).
  if (!Number.isFinite(b) || b < 0 || b > 1) {
    b = clamp(Number.isFinite(b) ? b : 0.5, 0, 1);
    a = median(steps.filter((s) => s.dT <= 0.1).map((s) => s.T + s.dT / k - b * s.o)) ?? a;
  }
  if (r === null || !(r > 0)) {
    // Warming as it does when the heating is on: the rises, with what the
    // room was losing meanwhile put back.
    const rises = steps.filter((s) => s.dT >= 0.3).map((s) => s.dT + k * (s.T - (a + b * s.o)));
    r = rises.length >= 3 ? quantile(rises, 0.75) : null;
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
