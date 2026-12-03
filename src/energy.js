// The energy tab: a Start screen for the house's power. Live tiles in the
// accent colour: dials for what it is drawing and what power costs now,
// charts for the last day, the day's hours against yesterday's, the last
// thirty days and the day's prices, then rooms and devices. It reads Home
// Assistant's own Energy dashboard setup (its meters, prices and devices)
// and the long-term statistics it keeps for them, so it agrees with that
// dashboard. Mixed into the card like the calendar.

import { batteryLevel, batteryWatts, bigKwhText, byMonth, cheapest, counterInput, deviceTree, energyCheck, energyNow, energySources, kwhText, meterPower, ownEnergy, priceSeries, repointDevice, statHours, statTotal, swapDevice, wattsText, withDevice } from './power.js';
import { mdiBattery, mdiBatteryCharging, mdiWeatherSunny } from '@mdi/js';
import { areaOf, nameOf } from './model.js';
import { gaugeSvg } from './gauge.js';
import { arrange } from './pagesettings.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
const p2 = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const RANGES = ['days', 'months', 'years'];
// The long history is asked for again at most hourly: a month barely moves.
const LONG_EVERY = 3600e3;
const STATS_EVERY = 5 * 60e3;
// The sun's and the battery's power under the now dial, an icon each (named
// for a screen reader) to keep them to a line on a phone.
const icon = (d, label) => `<svg class="eicon" viewBox="0 0 24 24" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><path d="${d}"/></svg>`;
const batteryText = (w) => (Math.abs(w) < 20 ? 'resting' : `${w > 0 ? 'out' : 'in'} ${wattsText(Math.abs(w))}`);
const tsOf = (r) => (typeof r.start === 'number' ? r.start : Date.parse(r.start));

// A rounded top for the scale of a dial: 1, 2, 2.5, 5 times a power of ten.
export function niceMax(v) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v);
}

// Bars along a span: `ghost` (yesterday's, say) drawn as outlines behind,
// `now` picked out, each slot carrying its words for the tooltip.
function bars(values, { ghost = null, now = -1, tips = [], labels = [], mark = -1 } = {}) {
  const n = values.length;
  const all = [...values, ...(ghost || [])].map((v) => Math.abs(v || 0));
  const max = Math.max(...all, 1e-9);
  const w = 100 / n;
  const H = 100;
  const y = (v) => H - (Math.abs(v || 0) / max) * H;
  const slots = values.map((v, i) => {
    const g = ghost && ghost[i] ? `<rect class="eghost" x="${(i * w + w * 0.12).toFixed(3)}" y="${y(ghost[i]).toFixed(2)}" width="${(w * 0.76).toFixed(3)}" height="${(H - y(ghost[i])).toFixed(2)}"/>` : '';
    const h = v ? Math.max(0.8, H - y(v)) : 0;
    return `<g class="eslot${i === now ? ' now' : ''}${i < now ? ' past' : ''}${i === mark ? ' mark' : ''}" data-tip="${esc(tips[i] || '')}"><rect class="ehit" x="${(i * w).toFixed(3)}" y="0" width="${w.toFixed(3)}" height="${H}"/>${g}<rect class="ebar" x="${(i * w + w * 0.18).toFixed(3)}" y="${(H - h).toFixed(2)}" width="${(w * 0.64).toFixed(3)}" height="${h.toFixed(2)}"/></g>`;
  }).join('');
  return `<div class="echart"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none">${slots}</svg><div class="eticks">${labels.map(([i, t]) => `<span style="left:${((i + 0.5) * w).toFixed(2)}%">${esc(t)}</span>`).join('')}</div></div>`;
}

// A line over a span with the area under it, and a slot per sample to hover.
function area(points, { tips = [], labels = [], max = null } = {}) {
  const n = points.length;
  if (n < 2) return '';
  const top = max || Math.max(...points.map((p) => Math.abs(p || 0)), 1e-9);
  const H = 100;
  const x = (i) => (i / (n - 1)) * 100;
  const y = (v) => H - (Math.max(0, v || 0) / top) * H * 0.94;
  const line = points.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ');
  const w = 100 / (n - 1);
  const hits = points.map((v, i) => `<rect class="ehit" data-tip="${esc(tips[i] || '')}" x="${Math.max(0, x(i) - w / 2).toFixed(3)}" y="0" width="${w.toFixed(3)}" height="${H}"/>`).join('');
  return `<div class="echart"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none"><polygon class="earea" points="0,${H} ${line} 100,${H}"/><polyline class="eline" points="${line}"/>${hits}</svg><div class="eticks">${labels.map(([i, t]) => `<span style="left:${x(i).toFixed(2)}%">${esc(t)}</span>`).join('')}</div></div>`;
}

// A list of things with a bar each, the biggest full width.
function barList(rows) {
  const top = Math.max(...rows.map((r) => r.value || 0), 1e-9);
  return rows.map((r) => `<${r.attrs ? 'button' : 'div'} class="erow${r.quiet ? ' quiet' : ''}${r.depth ? ' child' : ''}"${r.attrs || ''} style="--pct:${Math.max(0, Math.min(100, ((r.value || 0) / top) * 100)).toFixed(1)}%${r.depth ? `;--depth:${r.depth}` : ''}"${r.hint ? ` data-tip="${esc(r.hint)}"` : ''}><span class="ename">${esc(r.name)}</span><span class="evalue">${esc(r.text)}</span><i class="ebarline"></i></${r.attrs ? 'button' : 'div'}>`).join('');
}

const tile = (key, size, title, body, attrs = '') => `<section class="etile ${size}" data-tile="${key}"${attrs}><h3>${esc(title)}</h3>${body}</section>`;

export const energyMethods = {
  // Is there anything for an energy tab to show?
  _hasEnergy() {
    if (this._config.show_energy === false || !this._hass) return false;
    const p = this._energyPrefs;
    if (p && ((p.energy_sources || []).length || (p.device_consumption || []).length)) return true;
    return this._power().rooms.size > 0;
  },

  _fillEnergy() {
    const pane = this.shadowRoot.querySelector('.tabpane.energy');
    if (!pane) return;
    if (!pane.querySelector('.etiles')) {
      pane.innerHTML = '<div class="etiles"></div><div class="etip" role="tooltip" hidden></div>';
      pane.addEventListener('click', (e) => this._energyClick(e));
      // Holding a tile (an admin) is settings mode for the tab.
      if (this._canEdit()) this._wireHold(pane, '.etile', () => this._tabSettOn('energy') || this._tabSettToggle(true));
      // One tooltip for every chart: whatever is under the pointer says what it is.
      const tip = pane.querySelector('.etip');
      const show = (e) => {
        const el = e.target.closest && e.target.closest('[data-tip]');
        const text = el && el.dataset.tip;
        if (!text) {
          tip.hidden = true;
          return;
        }
        tip.textContent = text;
        tip.hidden = false;
        const r = pane.getBoundingClientRect();
        const left = Math.min(r.width - tip.offsetWidth - 8, Math.max(8, e.clientX - r.left + 12));
        tip.style.left = `${left}px`;
        tip.style.top = `${e.clientY - r.top + pane.scrollTop - tip.offsetHeight - 10}px`;
      };
      pane.addEventListener('pointermove', show);
      pane.addEventListener('pointerdown', show);
      pane.addEventListener('pointerleave', () => { tip.hidden = true; });
    }
    this._energySig = null;
    this._energyRefresh();
    this._energyStats();
  },

  // The statistics the tiles draw: today's and yesterday's hours, thirty
  // days, and five-minute power over the last day. Asked for when the tab
  // opens and every five minutes while it shows.
  async _energyStats(force = false) {
    const prefs = this._energyPrefs;
    if (!prefs || this._energyStatsBusy) return;
    if (!force && this._energyStatsAt && Date.now() - this._energyStatsAt < STATS_EVERY && this._energyStatsDay === new Date().toDateString()) return;
    const hass = this._hass;
    const src = energySources(prefs);
    const meters = [...new Set(src.grid.flatMap((g) => [g.from, g.to, g.cost]).filter(Boolean))];
    const devices = (prefs.device_consumption || []).map((d) => d.stat_consumption);
    // The sun's and the battery's counters, for their tiles.
    const own = [...src.solar.map((s) => s.from), ...src.battery.flatMap((b) => [...b.charge, ...b.discharge])];
    const powers = src.grid.map((g) => meterPower(hass, g.from, g.rate)).filter(Boolean);
    if (!meters.length && !devices.length && !own.length) return;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const month = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
    const ask = (msg) => hass.callWS({ type: 'recorder/statistics_during_period', ...msg }).catch(() => null);
    this._energyStatsBusy = true;
    try {
      const [hours, days, power] = await Promise.all([
        ask({ start_time: yesterday.toISOString(), statistic_ids: [...new Set([...meters, ...devices, ...own])], period: 'hour', types: ['change'], units: { energy: 'kWh' } }),
        meters.length ? ask({ start_time: month.toISOString(), statistic_ids: meters, period: 'day', types: ['change'], units: { energy: 'kWh' } }) : null,
        powers.length ? ask({ start_time: new Date(now.getTime() - 24 * 3600e3).toISOString(), statistic_ids: powers, period: '5minute', types: ['mean'], units: { power: 'W' } }) : null,
      ]);
      // The hours split into today's and yesterday's.
      const split = (from, to) => {
        if (!hours) return null;
        const out = {};
        for (const [id, rows] of Object.entries(hours)) out[id] = rows.filter((r) => tsOf(r) >= from.getTime() && tsOf(r) < to.getTime());
        return out;
      };
      this._energyStatsData = split(today, new Date(today.getTime() + 86400e3 * 2));
      this._energyYesterday = split(yesterday, today);
      this._energyDays = days;
      this._energyPower = power ? { ids: powers, rows: power } : null;
      this._energyStatsAt = Date.now();
      this._energyStatsDay = now.toDateString();
      // Which integrations reach their plugs through the cloud: a plug read
      // locally is then counted at home rather than by its cloud total.
      await this._energyCloud();
      // The check's candidates: their energy today, to tell a duplicate.
      const cands = this._echeck().missing.map((m) => m.energy).filter(Boolean);
      // Today's and yesterday's: a match has to hold on both days, or it is chance.
      const extra = cands.length ? await ask({ start_time: yesterday.toISOString(), statistic_ids: cands, period: 'hour', types: ['change'], units: { energy: 'kWh' } }) : null;
      const cut = (rows, from, to) => rows && Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, r.filter((x) => tsOf(x) >= from && tsOf(x) < to)]));
      const sum = (...sets) => {
        const out = {};
        for (const set of sets) for (const [id, rows] of Object.entries(set || {})) out[id] = statTotal({ [id]: rows }, [id]);
        return out;
      };
      const totals = sum(this._energyStatsData, cut(extra, today.getTime(), Infinity));
      const before = sum(this._energyYesterday, cut(extra, yesterday.getTime(), today.getTime()));
      this._energyTotals = totals;
      this._energyTotalsBefore = before;
    } finally {
      this._energyStatsBusy = false;
    }
    if (this._tab === 'energy') this._energyRefresh();
  },

  // Tiles as big as the screen allows: four units across a phone, about
  // 140 px a unit on a desktop. Square units, as on Start.
  _energySize() {
    const box = this.shadowRoot.querySelector('.tabpane.energy .etiles');
    if (!box || !box.clientWidth) return;
    const cs = getComputedStyle(box);
    const inner = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const gap = parseFloat(cs.columnGap) || 6;
    const desk = this.shadowRoot.querySelector('.root.desk');
    // Even, as every tile is two or four wide: an odd one leaves a column empty.
    const cols = desk ? Math.max(6, 2 * Math.round(inner / 280)) : 4;
    box.style.setProperty('--ecols', String(cols));
    box.style.setProperty('--eunit', `${Math.floor((inner - gap * (cols - 1)) / cols)}px`);
  },

  // The tiles there is something for, [key, html], in the dashboard's order,
  // those it hides left out (unless `all`, for settings mode).
  _energyTiles(all = false) {
    const tiles = [this._etNow(), this._etPower(), this._etPriceDial(), this._etPrices(), this._etToday(), this._etSun(), this._etBattery(), this._etHours(), this._etDays(), this._etRooms(), this._etDevices(), this._etCheck()].filter(Boolean);
    const by = new Map(tiles.map((t) => [/data-tile="([^"]+)"/.exec(t)[1], t]));
    return arrange([...by.keys()], this._config.energy, all).map((key) => [key, by.get(key)]);
  },

  // Draw the tiles; each keeps its html, so a reading moving redraws only its tile.
  _energyRefresh() {
    const pane = this.shadowRoot.querySelector('.tabpane.energy');
    const box = pane && pane.querySelector('.etiles');
    if (!box) return;
    this._energySize();
    if (this._energyStatsAt && Date.now() - this._energyStatsAt > STATS_EVERY) this._energyStats();
    const shown = this._energyTiles();
    const tiles = shown.map(([, html]) => html);
    const keys = shown.map(([key]) => key).join(',');
    // Each tile is compared with the html it was drawn from, never with its
    // outerHTML: the browser writes some of it back differently (an
    // apostrophe, a '>' in a tooltip, an SVG path), so that never matched
    // and every tile was redrawn, fading in again, on every update.
    if (box.dataset.keys !== keys) {
      box.dataset.keys = keys;
      box.innerHTML = tiles.join('');
      tiles.forEach((html, i) => { if (box.children[i]) box.children[i]._html = html; });
      return;
    }
    tiles.forEach((html, i) => {
      const el = box.children[i];
      if (!el || el._html === html) return;
      // A tile whose reading moved is drawn again in place, without fading in.
      const t = document.createElement('template');
      t.innerHTML = html;
      const next = t.content.firstElementChild;
      next.classList.add('still');
      next._html = html;
      el.replaceWith(next);
    });
  },

  _etNow() {
    const hass = this._hass;
    const now = energyNow(hass, this._energyPrefs);
    const p = this._power();
    const measured = [...p.rooms.values()].reduce((t, r) => t + r.w, 0) + p.elsewhere.reduce((t, i) => t + i.w, 0);
    const w = now.gridW !== null ? now.gridW : measured;
    if (!w && now.gridW === null) return '';
    // The dial's top: the most it drew in the last day, rounded up.
    const day = this._energyPowerSeries();
    const peak = Math.max(Math.abs(w), ...(day ? day.values : []));
    const top = niceMax(peak * 1.05);
    const kw = top >= 2000;
    const [big, unit] = wattsText(Math.abs(w)).split(' ');
    const meters = now.grid.filter((g) => g.w !== null);
    const sub = now.gridW === null ? 'measured use' : now.gridW < 0 ? 'to the grid' : 'from the grid';
    const dial = gaugeSvg({ value: Math.abs(w), range: [0, top], big, small: unit, ends: ['0', kw ? `${top / 1000} kW` : `${top} W`], label: `${big} ${unit} ${sub}` });
    const split = meters.length > 1 ? `<div class="esplit">${meters.map((g) => `<span>${esc(nameOf(hass, g.power).replace(/ ?(p1ib)? ?active power.*$/i, '') || g.power)} <b>${esc(wattsText(g.w))}</b></span>`).join('')}</div>` : '';
    const bw = energySources(this._energyPrefs).battery.map((b) => batteryWatts(hass, b)).filter((x) => x !== null);
    const bsum = bw.reduce((t, x) => t + x, 0);
    const parts = [
      now.solarW !== null ? `<span>${icon(mdiWeatherSunny, 'sun')}<b>${esc(wattsText(now.solarW))}</b></span>` : '',
      bw.length ? `<span>${icon(bsum < -20 ? mdiBatteryCharging : mdiBattery, 'battery')}<b>${esc(batteryText(bsum))}</b></span>` : '',
    ].join('');
    const solar = parts ? `<div class="esplit">${parts}</div>` : '';
    return tile('now', 'w2 h2', 'now', `<div class="edial">${dial}</div><div class="ecap">${esc(sub)}</div>${split}${solar}`);
  },

  // Five-minute power, all meters added up: { times, values } or null.
  _energyPowerSeries() {
    const p = this._energyPower;
    if (!p || !p.rows) return null;
    const sum = new Map();
    for (const id of p.ids) for (const r of p.rows[id] || []) {
      const v = num(r.mean);
      if (v === null) continue;
      sum.set(tsOf(r), (sum.get(tsOf(r)) || 0) + v);
    }
    const times = [...sum.keys()].sort((a, b) => a - b);
    return times.length > 1 ? { times, values: times.map((t) => sum.get(t)) } : null;
  },

  _etPower() {
    const s = this._energyPowerSeries();
    if (!s) return '';
    const labels = [];
    s.times.forEach((t, i) => {
      const d = new Date(t);
      if (d.getMinutes() < 5 && d.getHours() % 6 === 0) labels.push([i, p2(d.getHours())]);
    });
    const tips = s.times.map((t, i) => `${hhmm(new Date(t))} · ${wattsText(s.values[i])}`);
    const peak = Math.max(...s.values);
    const at = s.times[s.values.indexOf(peak)];
    const mean = s.values.reduce((a, b) => a + b, 0) / s.values.length;
    return tile('power', 'w4 h2', 'the last 24 hours', `<div class="efacts"><span>peak <b>${esc(wattsText(peak))}</b> at ${hhmm(new Date(at))}</span><span>average <b>${esc(wattsText(mean))}</b></span></div>${area(s.values, { tips, labels })}`);
  },

  _etPrice() {
    const hass = this._hass;
    const src = energySources(this._energyPrefs);
    const prices = [...new Set(src.grid.map((g) => g.price).filter((id) => id && hass.states[id] && num(hass.states[id].state) !== null))];
    return { prices, series: priceSeries(hass, prices[0] || null) };
  },

  _etPriceDial() {
    const hass = this._hass;
    const { prices, series } = this._etPrice();
    if (!prices.length) return '';
    const st = hass.states[prices[0]];
    const v = Number(st.state);
    const unit = st.attributes.unit_of_measurement || '';
    // Where the spot price now sits between the day's cheapest and dearest.
    const now = new Date();
    const today = series ? series.slots.filter((s) => s.start.toDateString() === now.toDateString()) : [];
    const slot = series && series.slots.find((s) => s.start <= now && s.end > now);
    let dial;
    if (today.length && slot) {
      const lo = Math.min(...today.map((s) => s.value));
      const hi = Math.max(...today.map((s) => s.value));
      const pct = hi > lo ? Math.round(((slot.value - lo) / (hi - lo)) * 100) : 50;
      dial = gaugeSvg({ value: pct, range: [0, 100], big: v.toFixed(2), small: unit, ends: ['cheap', 'dear'], label: `${v.toFixed(2)} ${unit}, ${pct}% of the way from today's cheapest to dearest` });
    } else dial = gaugeSvg({ value: null, range: [0, 1], big: v.toFixed(2), small: unit, ends: ['', ''] });
    const more = prices.length > 1 ? `<div class="esplit">${prices.slice(1).map((id) => `<span>${esc(nameOf(hass, id))} <b>${esc(Number(hass.states[id].state).toFixed(2))}</b></span>`).join('')}</div>` : '';
    return tile('pricenow', 'w2 h2', 'price now', `<div class="edial">${dial}</div>${more}`);
  },

  _etPrices() {
    const { series } = this._etPrice();
    if (!series) return '';
    const now = new Date();
    const shown = series.slots.filter((s) => s.end > new Date(now.getFullYear(), now.getMonth(), now.getDate())).slice(0, 48 * Math.max(1, Math.round(3600e3 / (series.slots[0].end - series.slots[0].start))));
    const at = shown.findIndex((s) => s.start <= now && s.end > now);
    const cheap = cheapest(series.slots, 1, now);
    const mark = cheap ? shown.findIndex((s) => s.start.getTime() === cheap.start.getTime()) : -1;
    const labels = shown.map((s, i) => [i, s.start]).filter(([, d]) => d.getMinutes() === 0 && d.getHours() % 6 === 0).map(([i, d]) => [i, d.getHours() === 0 && i ? `${DAYS[d.getDay()]}` : p2(d.getHours())]);
    const tips = shown.map((s) => `${DAYS[s.start.getDay()]} ${hhmm(s.start)}–${hhmm(s.end)} · ${s.value.toFixed(3)} ${series.unit}`);
    const facts = `<div class="efacts">${cheap ? `<span>cheapest hour <b>${hhmm(cheap.start)}</b> ${esc(cheap.mean.toFixed(2))}</span>` : ''}<span>${esc(nameOf(this._hass, series.id))}</span></div>`;
    return tile('prices', 'w4 h2', 'spot price', `${facts}${bars(shown.map((s) => s.value), { now: at, tips, labels, mark })}`);
  },

  // Today's grid use and cost, against yesterday by the same time.
  _todayFigures() {
    const stats = this._energyStatsData;
    const src = energySources(this._energyPrefs);
    if (!stats || !src.grid.length) return null;
    const from = src.grid.map((g) => g.from);
    const costs = src.grid.map((g) => g.cost).filter((id) => id && stats[id]);
    const y = this._energyYesterday || {};
    const hourNow = new Date().getHours();
    const upTo = (rows, h) => rows.filter((r) => new Date(tsOf(r)).getHours() < h || (new Date(tsOf(r)).getHours() === h));
    const ySoFar = from.reduce((t, id) => t + upTo(y[id] || [], hourNow).reduce((u, r) => u + (num(r.change) || 0), 0), 0);
    return {
      used: statTotal(stats, from),
      sent: statTotal(stats, src.grid.map((g) => g.to).filter(Boolean)),
      cost: costs.length ? statTotal(stats, costs) : null,
      costUnit: costs.length && this._hass.states[costs[0]] ? this._hass.states[costs[0]].attributes.unit_of_measurement || '' : '',
      hours: statHours(stats, from, new Date()),
      yHours: statHours(y, from, new Date(Date.now() - 86400e3)),
      ySoFar,
    };
  },

  _etToday() {
    const f = this._todayFigures();
    if (!f) return this._energyPrefs && energySources(this._energyPrefs).grid.length ? tile('today', 'w2 h2', 'today', `<div class="esub">${this._energyStatsAt ? 'no statistics yet' : 'reading…'}</div>`) : '';
    const [big, unit] = kwhText(f.used).split(' ');
    const vs = f.ySoFar > 0.05 ? Math.round(((f.used - f.ySoFar) / f.ySoFar) * 100) : null;
    const trend = vs === null ? '' : vs === 0 ? '<span class="etrend">the same as yesterday by now</span>' : `<span class="etrend ${vs > 0 ? 'up' : 'down'}">${vs > 0 ? '▲' : '▼'} ${Math.abs(vs)}% on yesterday by now</span>`;
    const cost = f.cost !== null ? `<div class="ebig ecost">${esc(f.cost.toFixed(2))}<small>${esc(f.costUnit)}</small></div>` : '';
    return tile('today', 'w2 h2', 'today', `<div class="ebig">${esc(big)}<small>${esc(unit)} from the grid</small></div>${cost}<div class="efill"></div>${trend}${f.sent > 0.005 ? `<div class="esub">${esc(kwhText(f.sent))} sent back</div>` : ''}`);
  },

  // The sun today: what it made, and where it went (the house, the
  // battery, the grid); how much of the house's use was its own.
  _etSun() {
    const src = energySources(this._energyPrefs);
    if (!src.solar.length) return '';
    const o = this._energyTotals && ownEnergy(src, this._energyTotals);
    if (!o) return tile('sun', 'w2 h2', 'sun today', `<div class="esub">${this._energyStatsAt ? 'no statistics yet' : 'reading…'}</div>`);
    const [big, unit] = kwhText(o.solar).split(' ');
    // One bar, split where the sun went, and a key that says how much.
    const parts = [
      { k: 'a', name: o.sunStored === null && src.battery.length ? 'home or battery' : 'home', v: o.sunHome },
      o.sunStored !== null && src.battery.length ? { k: 'b', name: 'battery', v: o.sunStored } : null,
      src.grid.some((g) => g.to) ? { k: 'c', name: 'sent back', v: o.sunSent } : null,
    ].filter(Boolean);
    const short = (v) => kwhText(v).replace(' kWh', '');
    const split = o.solar > 0.005
      ? `<div class="esunbar">${parts.filter((x) => x.v > 0.005).map((x) => `<i class="${x.k}" style="flex:${x.v.toFixed(3)}" data-tip="${esc(`${x.name} · ${kwhText(x.v)}`)}"></i>`).join('')}</div>`
        + `<div class="esunkey">${parts.map((x) => `<span><i class="${x.k}"></i>${esc(x.name)} <b>${esc(short(x.v))}</b></span>`).join('')}</div>`
      : '';
    const self = o.selfShare !== null ? `<div class="esub">${Math.round(o.selfShare * 100)}% self-sufficient</div>` : '';
    return tile('sun', 'w2 h2', 'sun today', `<div class="ebig">${esc(big)}<small>${esc(unit)}</small></div>${split}<div class="efill"></div>${self}`);
  },

  // The battery: how full (from a percentage on its device), what it is
  // doing, and what went in and out today.
  _etBattery() {
    const hass = this._hass;
    const src = energySources(this._energyPrefs);
    if (!src.battery.length) return '';
    const levels = src.battery.map((b) => batteryLevel(hass, b)).filter(Boolean);
    const ws = src.battery.map((b) => batteryWatts(hass, b)).filter((x) => x !== null);
    const w = ws.length ? ws.reduce((t, x) => t + x, 0) : null;
    const doing = w === null ? '' : Math.abs(w) < 20 ? 'resting' : w > 0 ? `giving ${wattsText(w)}` : `charging ${wattsText(-w)}`;
    const o = this._energyTotals && ownEnergy(src, this._energyTotals);
    const today = o ? `<div class="esub"><span class="nowrap">today in ${esc(kwhText(o.charged).replace(' kWh', ''))}</span> · <span class="nowrap">out ${esc(kwhText(o.discharged))}</span></div>` : '';
    if (levels.length) {
      const pct = Math.round(levels.reduce((t, l) => t + l.pct, 0) / levels.length);
      const dial = gaugeSvg({ value: pct, range: [0, 100], big: String(pct), small: '%', ends: ['empty', 'full'], label: `${pct}% full${doing ? `, ${doing}` : ''}` });
      return tile('battery', 'w2 h2', 'battery', `<div class="edial">${dial}</div><div class="ecap">${esc(doing || 'full')}</div>${today}`);
    }
    const big = o ? kwhText(o.discharged).split(' ') : null;
    return tile('battery', 'w2 h2', 'battery', `${big ? `<div class="ebig">${esc(big[0])}<small>${esc(big[1])} given today</small></div>` : ''}<div class="efill"></div>${doing ? `<div class="ecap">${esc(doing)}</div>` : ''}${today}`);
  },

  _etHours() {
    const f = this._todayFigures();
    if (!f) return '';
    const h = new Date().getHours();
    const tips = f.hours.map((v, i) => `${p2(i)}:00–${p2(i + 1)}:00 · today ${i <= h ? kwhText(v) : '–'} · yesterday ${kwhText(f.yHours[i])}`);
    const legend = '<div class="elegend"><span><i class="lk solid"></i>today</span><span><i class="lk ghost"></i>yesterday</span></div>';
    return tile('hours', 'w4 h2', 'hour by hour', `${legend}${bars(f.hours.map((v, i) => (i <= h ? v : 0)), { ghost: f.yHours, now: h, tips, labels: [[0, '00'], [6, '06'], [12, '12'], [18, '18']] })}`);
  },

  // The history tile: the last 30 days, this year by month (last year's
  // behind), or every year the recorder has. Each screen keeps its choice.
  _energyRange() {
    if (!this._erange) {
      try {
        this._erange = localStorage.getItem('mosaic.erange');
      } catch (e) {
        /* a private window: days */
      }
      if (!RANGES.includes(this._erange)) this._erange = 'days';
    }
    return this._erange;
  },

  _setEnergyRange(range) {
    if (!RANGES.includes(range)) return;
    this._erange = range;
    try {
      localStorage.setItem('mosaic.erange', range);
    } catch (e) {
      /* fine: it just won't be remembered */
    }
    if (range !== 'days') this._energyLongStats();
    this._energyRefresh();
  },

  // Every month the recorder has of the grid's use and cost, from 2000 on
  // (long-term statistics are kept for good).
  async _energyLongStats(force = false) {
    const src = energySources(this._energyPrefs);
    if (!src.grid.length || this._energyLongBusy) return;
    if (!force && this._energyLongAt && Date.now() - this._energyLongAt < LONG_EVERY) return;
    const from = src.grid.map((g) => g.from);
    const costs = src.grid.map((g) => g.cost).filter(Boolean);
    this._energyLongBusy = true;
    try {
      const rows = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(2000, 0, 1).toISOString(), statistic_ids: [...from, ...costs], period: 'month', types: ['change'], units: { energy: 'kWh' } }).catch(() => null);
      const have = costs.filter((id) => rows && rows[id] && rows[id].length);
      this._energyMonths = rows ? { kwh: byMonth(rows, from), cost: have.length ? byMonth(rows, have) : null, unit: have.length && this._hass.states[have[0]] ? this._hass.states[have[0]].attributes.unit_of_measurement || '' : '' } : { kwh: {}, cost: null, unit: '' };
      this._energyLongAt = Date.now();
    } finally {
      this._energyLongBusy = false;
    }
    if (this._tab === 'energy') this._energyRefresh();
  },

  _etDays() {
    const src = energySources(this._energyPrefs);
    if (!src.grid.length || !this._energyDays) return '';
    const range = this._energyRange();
    if (range !== 'days' && (!this._energyLongAt || Date.now() - this._energyLongAt > LONG_EVERY)) this._energyLongStats();
    const body = range === 'months' ? this._etMonthsBody() : range === 'years' ? this._etYearsBody() : this._etDaysBody();
    if (!body) return '';
    const chips = `<div class="erange" role="group" aria-label="how far back">${RANGES.map((r) => `<button data-erange="${r}" aria-pressed="${r === range}">${r}</button>`).join('')}</div>`;
    return `<section class="etile w4 h2" data-tile="days"><div class="ehead"><h3>${esc(body.title)}</h3>${chips}</div>${body.html}</section>`;
  },

  _etDaysBody() {
    const d = this._energyDays;
    const src = energySources(this._energyPrefs);
    const from = src.grid.map((g) => g.from);
    const costs = src.grid.map((g) => g.cost).filter((id) => id && d[id]);
    const by = new Map();
    const add = (ids, key) => { for (const id of ids) for (const r of d[id] || []) { const k = new Date(tsOf(r)).toDateString(); const e = by.get(k) || { t: tsOf(r), kwh: 0, cost: 0 }; e[key] += num(r.change) || 0; by.set(k, e); } };
    add(from, 'kwh');
    add(costs, 'cost');
    const days = [...by.values()].sort((a, b) => a.t - b.t);
    if (days.length < 2) return null;
    const unit = costs.length && this._hass.states[costs[0]] ? this._hass.states[costs[0]].attributes.unit_of_measurement || '' : '';
    const week = days.slice(-7);
    const sum = (list, k) => list.reduce((t, x) => t + x[k], 0);
    const tips = days.map((x) => { const dt = new Date(x.t); return `${DAYS[dt.getDay()]} ${dt.getDate()}/${dt.getMonth() + 1} · ${kwhText(x.kwh)}${costs.length ? ` · ${x.cost.toFixed(2)} ${unit}` : ''}`; });
    const labels = days.map((x, i) => [i, new Date(x.t)]).filter(([, dt]) => dt.getDay() === 1).map(([i, dt]) => [i, `${dt.getDate()}/${dt.getMonth() + 1}`]);
    const facts = `<div class="efacts"><span>7 days <b>${esc(kwhText(sum(week, 'kwh')))}</b>${costs.length ? ` ${esc(sum(week, 'cost').toFixed(0))} ${esc(unit)}` : ''}</span><span>${days.length} days <b>${esc(kwhText(sum(days, 'kwh')))}</b>${costs.length ? ` ${esc(sum(days, 'cost').toFixed(0))} ${esc(unit)}` : ''}</span></div>`;
    return { title: `the last ${days.length} days`, html: `${facts}${bars(days.map((x) => x.kwh), { now: days.length - 1, tips, labels })}` };
  },

  // This year's months, last year's behind as outlines, and how this year
  // stands against last year by the same day.
  _etMonthsBody() {
    const m = this._energyMonths;
    if (!m) return { title: 'by month', html: '<div class="esub">reading…</div>' };
    const now = new Date();
    const y = now.getFullYear();
    const at = now.getMonth();
    const get = (set, yr, mo) => (set && set[`${yr}-${mo}`]) || 0;
    const values = MONTHS.map((_, i) => (i <= at ? get(m.kwh, y, i) : 0));
    const last = MONTHS.map((_, i) => get(m.kwh, y - 1, i));
    const hasLast = last.some((v) => v > 0);
    const money = (v) => (m.cost ? ` · ${v.toFixed(0)} ${m.unit}` : '');
    const tips = MONTHS.map((name, i) => `${name} ${y} · ${i <= at ? kwhText(values[i]) : '–'}${i <= at ? money(get(m.cost, y, i)) : ''}${last[i] > 0 ? ` · ${name} ${y - 1} ${kwhText(last[i])}` : ''}`);
    const sum = (list) => list.reduce((t, v) => t + v, 0);
    const thisYear = sum(values);
    // Last year up to the same day: its whole months before this one, and as
    // much of this month as has gone.
    const days = new Date(y, at + 1, 0).getDate();
    const lastByNow = sum(last.slice(0, at)) + last[at] * ((now.getDate() - 1 + now.getHours() / 24) / days);
    // Only like for like: a recorder that started last autumn has no last
    // January to set this one against.
    const covered = last.slice(0, at + 1).every((v) => v > 0);
    const vs = covered && lastByNow > 1 ? Math.round(((thisYear - lastByNow) / lastByNow) * 100) : null;
    const lastMonths = last.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    const lastName = lastMonths.length === 12 ? String(y - 1) : `${y - 1} (${MONTHS[lastMonths[0]]}${lastMonths.length > 1 ? `–${MONTHS[lastMonths[lastMonths.length - 1]]}` : ''})`;
    const facts = `<div class="efacts"><span>${y} <b>${esc(bigKwhText(thisYear))}</b>${m.cost ? ` ${esc(sum(MONTHS.map((_, i) => get(m.cost, y, i))).toFixed(0))} ${esc(m.unit)}` : ''}</span>${hasLast ? `<span>${esc(lastName)} <b>${esc(bigKwhText(sum(last)))}</b></span>` : ''}${vs === null ? '' : vs === 0 ? `<span class="etrend">the same as ${y - 1} by now</span>` : `<span class="etrend ${vs > 0 ? 'up' : 'down'}">${vs > 0 ? '▲' : '▼'} ${Math.abs(vs)}% on ${y - 1} by now</span>`}</div>`;
    const legend = hasLast ? `<div class="elegend"><span><i class="lk solid"></i>${y}</span><span><i class="lk ghost"></i>${y - 1}</span></div>` : '';
    return { title: `${y} by month`, html: `${facts}${legend}${bars(values, { ghost: hasLast ? last : null, now: at, tips, labels: [[0, 'jan'], [3, 'apr'], [6, 'jul'], [9, 'oct']] })}` };
  },

  // Every year the recorder has, this one so far.
  _etYearsBody() {
    const m = this._energyMonths;
    if (!m) return { title: 'by year', html: '<div class="esub">reading…</div>' };
    const kwh = new Map();
    const cost = new Map();
    for (const [k, v] of Object.entries(m.kwh)) kwh.set(Number(k.split('-')[0]), (kwh.get(Number(k.split('-')[0])) || 0) + v);
    for (const [k, v] of Object.entries(m.cost || {})) cost.set(Number(k.split('-')[0]), (cost.get(Number(k.split('-')[0])) || 0) + v);
    const now = new Date().getFullYear();
    const firstSeen = [...kwh.keys()].filter((yr) => kwh.get(yr) > 0.5).sort((a, b) => a - b)[0];
    if (!firstSeen) return { title: 'by year', html: '<div class="esub">no history yet</div>' };
    const years = [];
    for (let yr = firstSeen; yr <= now; yr++) years.push(yr);
    const values = years.map((yr) => kwh.get(yr) || 0);
    // The first year from the month the recorder started.
    const startMonth = Math.min(...Object.keys(m.kwh).filter((k) => k.startsWith(`${firstSeen}-`) && m.kwh[k] > 0.5).map((k) => Number(k.split('-')[1])));
    const tips = years.map((yr, i) => `${yr}${yr === now ? ' so far' : yr === firstSeen && startMonth > 0 ? ` from ${MONTHS[startMonth]}` : ''} · ${bigKwhText(values[i])}${m.cost ? ` · ${(cost.get(yr) || 0).toFixed(0)} ${m.unit}` : ''}`);
    const step = years.length > 8 ? 2 : 1;
    const labels = years.map((yr, i) => [i, String(yr)]).filter(([i]) => (years.length - 1 - i) % step === 0);
    // The first year is likely part of one (the recorder started in it).
    const whole = years.slice(1, -1).map((yr) => kwh.get(yr) || 0);
    const total = values.reduce((t, v) => t + v, 0);
    const facts = `<div class="efacts"><span>since ${firstSeen} <b>${esc(bigKwhText(total))}</b>${m.cost ? ` ${esc([...cost.values()].reduce((t, v) => t + v, 0).toFixed(0))} ${esc(m.unit)}` : ''}</span>${whole.length ? `<span>a whole year <b>${esc(bigKwhText(whole.reduce((t, v) => t + v, 0) / whole.length))}</b></span>` : ''}</div>`;
    return { title: 'by year', html: `${facts}${bars(values, { now: years.length - 1, tips, labels })}` };
  },

  _etRooms() {
    const p = this._power();
    const areas = this._hass.areas || {};
    const rows = [...p.rooms.entries()].filter(([a, r]) => areas[a] && r.w >= 1).map(([a, r]) => ({ name: areas[a].name, value: r.w, text: wattsText(r.w), attrs: ` data-enroom="${esc(a)}"`, hint: r.items.map((i) => `${i.name}: ${wattsText(i.w)}`).join(' · ') }));
    const away = p.elsewhere.reduce((t, i) => t + i.w, 0);
    if (p.elsewhere.length) rows.push({ name: 'not in a room', value: away, text: `${wattsText(away)} →`, attrs: ' data-unplaced=""', quiet: true, hint: p.elsewhere.map((i) => `${i.name}: ${wattsText(i.w)}`).join(' · ') });
    if (!rows.length) return '';
    return tile('rooms', 'w2 h3', 'rooms now', `<div class="elist">${barList(rows)}</div>`);
  },

  _etDevices() {
    const stats = this._energyStatsData;
    const prefs = this._energyPrefs;
    if (!stats || !prefs || !(prefs.device_consumption || []).length) return '';
    const totals = {};
    for (const d of prefs.device_consumption) totals[d.stat_consumption] = statTotal(stats, [d.stat_consumption]);
    const rows = [];
    const walk = (nodes, depth) => {
      for (const n of nodes) {
        rows.push({ name: n.name, value: n.kwh, text: kwhText(n.kwh), depth });
        walk(n.children, depth + 1);
        if (n.children.length && n.rest > 0.005) rows.push({ name: 'the rest', value: n.rest, text: kwhText(n.rest), depth: depth + 1, quiet: true });
      }
    };
    walk(deviceTree(prefs, totals), 0);
    return tile('devices', 'w2 h3', 'devices today', `<div class="elist">${barList(rows)}</div>`);
  },

  // What the Energy dashboard is missing, or has lost.
  _etCheck() {
    if (!this._energyPrefs) return '';
    const c = this._echeck();
    const n = c.problems.length + c.missing.length;
    const parts = [c.problems.length && `${c.problems.length} not working`, c.missing.length && `${c.missing.length} not counted`, c.offline.length && `${c.offline.length} offline`].filter(Boolean);
    const body = n
      ? `<div class="ebig ecount">${n}<small>to look at</small></div><div class="esub eparts">${parts.join(' · ')} →</div>`
      : `<div class="esub">everything that uses power is counted${c.offline.length ? ` · ${c.offline.length} offline →` : ''}</div>`;
    const open = n || c.offline.length;
    return tile('check', `w2 h2${n ? ' alert' : ''}`, 'check', body, open ? ' data-echeck="" role="button" tabindex="0"' : '');
  },

  _echeck() {
    return energyCheck(this._hass, this._energyPrefs, this._energyTotals, this._energyTotalsBefore, { cloud: this._cloudDomains || null });
  },

  // The integrations behind the house's power and energy sensors that are
  // cloud ones (their manifest's iot_class), asked for once.
  async _energyCloud() {
    if (this._cloudDomains) return;
    const hass = this._hass;
    const units = new Set(['W', 'kW', 'Wh', 'kWh', 'MWh']);
    const domains = [...new Set(Object.values(hass.entities || {}).filter((e) => e.platform && hass.states[e.entity_id] && units.has(hass.states[e.entity_id].attributes.unit_of_measurement)).map((e) => e.platform))];
    if (!domains.length) return;
    try {
      const list = await hass.callWS({ type: 'manifest/list', integrations: domains });
      this._cloudDomains = new Set(list.filter((m) => /^cloud/.test(m.iot_class || '')).map((m) => m.domain));
    } catch (_) {
      this._cloudDomains = new Set();
    }
  },

  // The check, full screen: what is broken, then what is not counted, each
  // with what to do. An admin can add a device to the Energy dashboard.
  _openEnergyCheck() {
    this._overlay = { kind: 'echeck' };
    this._layer().innerHTML = `<div class="overlay app echeck" role="dialog" aria-label="energy check">
      <div class="apptitle"><button class="back" aria-label="back">&larr;</button><span>energy check</span></div>
      <div class="ppage echeckpage"></div>
    </div>`;
    const app = this._layer().firstElementChild;
    app.querySelector('.back').addEventListener('click', () => this._close());
    app.addEventListener('click', (e) => {
      const add = e.target.closest('[data-ecadd]');
      if (add) this._energyAdd(add.dataset.ecadd);
      const swap = e.target.closest('[data-ecswap]');
      if (swap) this._energySwap(swap.dataset.ecswap);
      const place = e.target.closest('[data-ecplace]');
      if (place) this._openUnplaced();
    });
    this._fillEnergyCheck();
  },

  _fillEnergyCheck() {
    const page = this.shadowRoot.querySelector('.echeckpage');
    if (!page) return;
    const hass = this._hass;
    const c = this._echeck();
    const can = this._canEdit();
    const areas = hass.areas || {};
    const byKey = new Map(c.missing.map((m) => [m.key, m]));
    const named = new Map(((this._energyPrefs && this._energyPrefs.device_consumption) || []).map((d) => [d.stat_consumption, d.name || d.stat_consumption]));
    // A broken entry: what is wrong, and (for an admin) a plug to count it by instead.
    const pickOf = (p) => {
      const opts = p.choices.map((k) => `<option value="${esc(k)}"${k === p.suggest ? ' selected' : ''}>${esc(byKey.get(k).name)} · ${esc(wattsText(byKey.get(k).w))}</option>`).join('');
      return `<div class="ecact"><label class="esub">count it by <select data-ecpick="${esc(p.key)}">${p.suggest ? '' : '<option value="">choose…</option>'}${opts}</select></label><button class="pbtn" data-ecswap="${esc(p.key)}">swap</button></div>`;
    };
    const problems = c.problems.map((p) => {
      let act = '';
      const s = p.suggest && byKey.get(p.suggest);
      if (s) act = `<p class="esub"><b>${esc(s.name)}</b> is in the same room and isn't counted (${esc(wattsText(s.w))} now). If it is the new plug, or the same plug through another integration, count ${esc(p.name)} by it.${p.integral || p.generator ? ` Its counter${p.integral ? ', an Integral helper,' : ''} then counts from ${esc(s.name)}'s power and carries on, its history kept.` : s.energy && !s.cloud ? '' : ` Mosaic makes it a counter here at home, from ${esc(s.name)}'s power reading${s.cloud ? ', rather than counting by its cloud total' : ''}.`}</p>`;
      if (can && p.choices.length) act += pickOf(p);
      else act += '<p class="esub">Fix it in Home Assistant\'s Energy dashboard settings.</p>';
      return `<div class="placerow"><div class="placehead"><span class="ename">${esc(p.name)}</span></div><small class="eid">${esc(p.id)}</small><p class="esub">${esc(p.why[0].toUpperCase() + p.why.slice(1))}.</p>${act}</div>`;
    }).join('');
    const day = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(hass.language || undefined, { day: 'numeric', month: 'short' }); };
    const offline = c.offline.map((o) => `<div class="placerow off"><div class="placehead"><span class="ename">${esc(o.name)}</span><span class="evalue">offline</span></div><small class="eid">${esc(o.id)}${o.since && day(o.since) ? ` · since ${esc(day(o.since))}` : ''}</small><p class="esub">Its plug isn't answering: unplugged, switched off at the wall or out of reach. Its counter is still there, so it counts again when the plug is back.${can && o.choices.length ? ' If the plug has been replaced, count it by the new one.' : ''}</p>${can && o.choices.length ? pickOf(o) : ''}</div>`).join('');
    const insideOpts = [...named].map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');
    const missing = c.missing.map((m) => {
      const where = m.area && areas[m.area] ? areas[m.area].name : 'no room';
      let act = '';
      if (m.like && m.pair) act = `<p class="esub">It adds up to <b>${esc(m.like)}</b>, which are counted: one machine on two feeds, most likely. Leave it out.</p>`;
      else if (m.like) act = `<p class="esub">It reads the same as <b>${esc(m.like)}</b>, which is counted: probably the same plug through a second integration. Leave it out.</p>`;
      else if (m.replaces) act = `<p class="esub">In the same room as <b>${esc(m.replaces)}</b>, whose sensors have stopped. If it is that one's new plug, swap it in above, so what is set inside ${esc(m.replaces)} moves with it.</p>`;
      else if (m.cloud) act = `<p class="esub">Its total only comes through the cloud. ${can ? 'Added, it is counted here at home instead, by a counter Mosaic makes from its power reading (an <i>Integral</i> helper, counting from then).' : 'An admin can count it here at home, from its power reading.'}</p>`;
      else if (!m.energy) act = `<p class="esub">It only reports power. ${can ? 'Added, it is counted by a counter Mosaic makes from that (an <i>Integral</i> helper, counting from then).' : 'Home Assistant needs an energy sensor to count it: an <i>Integral</i> helper on this power sensor.'}</p>`;
      if (can && !m.like && !m.replaces) act += `<div class="ecact"><label class="esub">inside <select data-ecin="${esc(m.key)}"><option value="">nothing</option>${insideOpts}</select></label><button class="pbtn" data-ecadd="${esc(m.key)}">add to the Energy dashboard</button></div>`;
      const by = m.energy && !m.cloud ? ` · counts by ${esc(m.energy)}` : m.energy ? ` · cloud total ${esc(m.energy)}` : '';
      return `<div class="placerow"><div class="placehead"><span class="ename">${esc(m.name)}</span><span class="evalue">${esc(wattsText(m.w))}</span></div><small class="eid">${esc(m.power)}${by} · ${esc(where)}</small>${act}</div>`;
    }).join('');
    const html = `${c.problems.length ? `<h3 class="echead">not working</h3>${problems}` : ''}${c.missing.length ? `<h3 class="echead">not counted</h3><p class="esub">These use power, but nothing in the Energy dashboard counts them.</p>${missing}` : ''}${!c.problems.length && !c.missing.length ? '<p class="esub">Everything that uses power is counted, and every sensor the Energy dashboard uses is working.</p>' : ''}${c.offline.length ? `<h3 class="echead">offline</h3>${offline}` : ''}`;
    if (page.dataset.html === html) return;
    // What was chosen in a list stays chosen when the page is drawn again.
    const kept = [...page.querySelectorAll('select')].map((x) => [(x.outerHTML.match(/data-[a-z]+="[^"]*"/) || [])[0], x.value]).filter(([a, v]) => a && v);
    page.dataset.html = html;
    page.innerHTML = html;
    for (const [attr, v] of kept) {
      const x = page.querySelector(`select[${attr}]`);
      if (x && [...x.options].some((o) => o.value === v)) x.value = v;
    }
  },

  async _energyAdd(key) {
    const hass = this._hass;
    const m = this._echeck().missing.find((x) => x.key === key);
    if (!m || (!m.energy && !m.power)) return;
    const pick = [...this.shadowRoot.querySelectorAll('select[data-ecin]')].find((x) => x.dataset.ecin === key);
    const inside = (pick && pick.value) || null;
    const outer = inside && ((this._energyPrefs.device_consumption || []).find((d) => d.stat_consumption === inside) || {}).name;
    const make = !m.energy || m.cloud;
    const by = make ? `a new energy counter made from ${m.power} here at home (an Integral helper, counting from now${m.cloud ? `, rather than the cloud total ${m.energy}` : ''})` : m.energy;
    this._ask({ title: `Count ${m.name}?`, text: `Adds it to Home Assistant's Energy dashboard as a device, counted by ${by}${m.power ? `, its power from ${m.power}` : ''}${inside ? `, inside ${outer || inside}` : ''}.`, yes: 'add', then: async () => {
      const energy = make ? await this._makeCounter(m.power, `${m.name} energy`, m.area).catch((err) => { this._toast(`Not added: ${(err && err.message) || err}`); return null; }) : m.energy;
      if (energy) this._saveDevices((fresh) => withDevice(fresh, { energy, power: m.power, name: m.name, inside }), `${m.name} is counted now`, 'Not added');
    } });
  },

  // A broken entry counted by another plug's sensors instead.
  async _energySwap(key) {
    const hass = this._hass;
    const c = this._echeck();
    const p = c.problems.find((x) => x.key === key) || c.offline.find((x) => x.key === key);
    const pick = [...this.shadowRoot.querySelectorAll('select[data-ecpick]')].find((x) => x.dataset.ecpick === key);
    const m = p && pick && c.missing.find((x) => x.key === pick.value);
    if (!m || (!m.energy && !m.power)) return this._toast('Choose what to count it by first');
    const done = `${p.name} counts by ${m.name} now`;
    const fail = (err) => { this._toast(`Not swapped: ${(err && err.message) || err}`); return null; };
    // Its counter is an Integral helper, or an Energy Sensor Generator one
    // new enough to move: point that at the new plug's power, and it carries
    // on where it stopped.
    const movable = m.power && (p.integral || (p.generator && await this._generatorMoves()));
    if (movable) {
      const kind = p.integral ? 'an Integral helper' : 'from Energy Sensor Generator';
      this._ask({ title: `Count ${p.name} by ${m.name}?`, text: `${p.name}'s energy counter, ${p.key} (${kind}), counts from ${m.power} from now on, carrying on where it stopped, so its history is kept and nothing else in the Energy dashboard changes.`, yes: 'swap', then: async () => {
        const moved = p.integral ? this._repointCounter(p.key, m.power) : this._repointGenerator(p.key, m.power);
        if (await moved.then(() => true, fail)) this._saveDevices((fresh) => repointDevice(fresh, key, m.power), done, 'Not swapped');
      } });
      return undefined;
    }
    const make = !m.energy || m.cloud;
    const inner = ((this._energyPrefs.device_consumption) || []).filter((d) => d.included_in_stat === key).map((d) => d.name || d.stat_consumption);
    const by = make ? `a new energy counter made from ${m.power} here at home (an Integral helper${m.cloud ? `, rather than the cloud total ${m.energy}` : ''})` : m.energy;
    const history = make
      ? `The new counter starts now, so ${p.name}'s earlier days stop showing in the Energy dashboard; they stay recorded under the old counter.${p.generator ? ' (Energy Sensor Generator 0.2.1 or later would move its counter instead, keeping them: update it, and swap then.)' : ''}`
      : `Its earlier days then show ${m.energy}'s history, which is that plug's, whatever it was plugged into; the old counter's stays recorded.`;
    this._ask({ title: `Count ${p.name} by ${m.name}?`, text: `${p.name} keeps its name and place in the Energy dashboard, counted by ${by}${m.power ? `, its power from ${m.power}` : ''}.${inner.length ? ` ${inner.join(', ')}, set inside it, ${inner.length > 1 ? 'move' : 'moves'} with it.` : ''} ${history}`, yes: 'swap', then: async () => {
      // In the room of what it replaces, so that stays where it was.
      const room = [p.key, p.id].map((id) => areaOf(hass, id)).find(Boolean);
      const energy = make ? await this._makeCounter(m.power, `${m.name} energy`, (room && room.area_id) || m.area).catch(fail) : m.energy;
      if (energy) this._saveDevices((fresh) => swapDevice(fresh, key, { energy, power: m.power }), done, 'Not swapped');
    } });
    return undefined;
  },

  // An Integral helper counting a plug's power in kWh, made as Home
  // Assistant's own helper flow would, and put in a room: its new sensor's
  // entity id. (It joins the plug's device, which may have no room.)
  async _makeCounter(power, name, area = null) {
    const hass = this._hass;
    const base = 'config/config_entries/flow';
    let step = await hass.callApi('POST', base, { handler: 'integration', show_advanced_options: false });
    if (step.type === 'form') step = await hass.callApi('POST', `${base}/${step.flow_id}`, counterInput(name, power));
    if (step.type !== 'create_entry') {
      if (step.flow_id) hass.callApi('DELETE', `${base}/${step.flow_id}`).catch(() => {});
      throw new Error(`the counter wasn't made${step.errors ? ` (${Object.values(step.errors).join(', ')})` : ''}`);
    }
    const entry = step.result && step.result.entry_id;
    for (let i = 0; i < 10; i++) {
      const list = await hass.callWS({ type: 'config/entity_registry/list' });
      const made = list.find((e) => e.config_entry_id === entry);
      if (made) {
        if (area) await hass.callWS({ type: 'config/entity_registry/update', entity_id: made.entity_id, area_id: area }).catch(() => {});
        return made.entity_id;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error('the counter was made but has no sensor yet; add it from the check in a minute');
  },

  // Whether the Energy Sensor Generator installed can move a source to
  // another power sensor (0.2.1 and later).
  async _generatorMoves() {
    try {
      const m = await this._hass.callWS({ type: 'manifest/get', integration: 'energy_sensor_generator' });
      const [a, b, c] = String(m.version || '0').split('.').map((x) => parseInt(x, 10) || 0);
      return a > 0 || b > 2 || (b === 2 && c >= 1);
    } catch (_) {
      return false;
    }
  },

  // An Energy Sensor Generator counter moved to another power sensor, through
  // its source's Edit dialog: everything else about it as it was.
  async _repointGenerator(counter, power) {
    const hass = this._hass;
    const reg = await hass.callWS({ type: 'config/entity_registry/get', entity_id: counter });
    if (!reg || !reg.config_entry_id || !reg.config_subentry_id) throw new Error(`${counter} has no source to move`);
    const base = 'config/config_entries/subentries/flow';
    let step = await hass.callApi('POST', base, { handler: [reg.config_entry_id, 'power_sensor'], subentry_id: reg.config_subentry_id, show_advanced_options: false });
    const fields = step.data_schema || [];
    if (!fields.some((f) => f.name === 'source_entity_id')) {
      if (step.flow_id) hass.callApi('DELETE', `${base}/${step.flow_id}`).catch(() => {});
      throw new Error('this Energy Sensor Generator can\'t move a counter yet: update it to 0.2.1');
    }
    const keep = {};
    for (const f of fields) {
      const v = f.description && f.description.suggested_value !== undefined ? f.description.suggested_value : f.default;
      if (v !== undefined && v !== null && v !== '') keep[f.name] = v;
    }
    step = await hass.callApi('POST', `${base}/${step.flow_id}`, { ...keep, source_entity_id: power });
    if (step.type !== 'abort' || step.reason !== 'reconfigure_successful') {
      if (step.flow_id && step.type === 'form') hass.callApi('DELETE', `${base}/${step.flow_id}`).catch(() => {});
      throw new Error(`its counter wasn't moved${step.errors ? ` (${Object.values(step.errors).join(', ')})` : step.reason ? ` (${step.reason})` : ''}`);
    }
  },

  // An Integral helper set to count from another power sensor, everything
  // else about it as it was.
  async _repointCounter(counter, power) {
    const hass = this._hass;
    const reg = await hass.callWS({ type: 'config/entity_registry/get', entity_id: counter });
    if (!reg || !reg.config_entry_id) throw new Error(`${counter} has no settings to change`);
    const base = 'config/config_entries/options/flow';
    let step = await hass.callApi('POST', base, { handler: reg.config_entry_id });
    const keep = {};
    for (const f of step.data_schema || []) {
      const v = f.description && f.description.suggested_value;
      if (v !== undefined && v !== null) keep[f.name] = v;
    }
    step = await hass.callApi('POST', `${base}/${step.flow_id}`, { ...keep, source: power });
    if (step.type !== 'create_entry') {
      if (step.flow_id) hass.callApi('DELETE', `${base}/${step.flow_id}`).catch(() => {});
      throw new Error(`its counter wasn't changed${step.errors ? ` (${Object.values(step.errors).join(', ')})` : ''}`);
    }
  },

  // Saves the Energy dashboard's devices, changed from what it has now.
  async _saveDevices(change, done, fail) {
    const hass = this._hass;
    try {
      const fresh = await hass.callWS({ type: 'energy/get_prefs' });
      await hass.callWS({ type: 'energy/save_prefs', device_consumption: change(fresh) });
      this._energyPrefs = await hass.callWS({ type: 'energy/get_prefs' });
      this._powerAt = null;
      this._toast(done);
      this._fillEnergyCheck();
      this._energyStats(true);
    } catch (err) {
      this._toast(`${fail}: ${(err && err.message) || err}`);
    }
  },

  _energyClick(e) {
    const range = e.target.closest('[data-erange]');
    if (range) return this._setEnergyRange(range.dataset.erange);
    const room = e.target.closest('[data-enroom]');
    if (room) return this._openApp({ kind: 'room', area: room.dataset.enroom, pivot: 'power' });
    if (e.target.closest('[data-unplaced]')) return this._openUnplaced();
    if (e.target.closest('[data-echeck]')) return this._openEnergyCheck();
    return undefined;
  },

  // What uses power but has no room: each with a room to give it (an admin
  // only; it is the device's room, or the entity's when it has no device).
  _openUnplaced() {
    this._overlay = { kind: 'unplaced' };
    this._layer().innerHTML = `<div class="overlay app unplaced" role="dialog" aria-label="not in a room">
      <div class="apptitle"><button class="back" aria-label="back">&larr;</button><span>not in a room</span></div>
      <div class="ppage unplacedpage"></div>
    </div>`;
    const app = this._layer().firstElementChild;
    app.querySelector('.back').addEventListener('click', () => this._close());
    app.addEventListener('change', (e) => {
      const sel = e.target.closest('select[data-place]');
      if (sel && sel.value) this._placeEntity(sel.dataset.place, sel.value);
    });
    this._fillUnplaced();
  },

  _fillUnplaced() {
    const page = this.shadowRoot.querySelector('.unplacedpage');
    if (!page) return;
    const hass = this._hass;
    const items = this._power().elsewhere;
    const can = this._canEdit();
    const areas = Object.values(hass.areas || {}).sort((a, b) => a.name.localeCompare(b.name));
    const options = `<option value="">give it a room…</option>${areas.map((a) => `<option value="${esc(a.area_id)}">${esc(a.name)}</option>`).join('')}`;
    const row = (i) => {
      const entry = hass.entities && hass.entities[i.id];
      const place = !can ? '' : entry ? `<select class="placesel" data-place="${esc(i.id)}" aria-label="room for ${esc(i.name)}">${options}</select>` : '<small class="enote">Home Assistant can’t give this a room: it has no unique ID. Set its area where it is defined.</small>';
      return `<div class="placerow"><div class="placehead"><span class="ename">${esc(i.name)}</span><span class="evalue">${esc(wattsText(i.w))}</span></div><small class="eid">${esc(i.id)}${entry && entry.device_id && hass.devices && hass.devices[entry.device_id] ? ` · device ${esc(hass.devices[entry.device_id].name_by_user || hass.devices[entry.device_id].name || '')}` : ''}</small>${place}</div>`;
    };
    const html = items.length
      ? `<p class="esub">These use power, but Home Assistant doesn’t know which room they are in, so the plan can’t show them.${can ? ' Give one a room and it joins that room’s total.' : ' An admin can give them rooms.'}</p>${items.map(row).join('')}`
      : '<p class="esub">Everything that uses power is in a room.</p>';
    if (page.dataset.html === html) return;
    // What was chosen in a list stays chosen when the page is drawn again.
    const kept = [...page.querySelectorAll('select')].map((x) => [(x.outerHTML.match(/data-[a-z]+="[^"]*"/) || [])[0], x.value]).filter(([a, v]) => a && v);
    page.dataset.html = html;
    page.innerHTML = html;
    for (const [attr, v] of kept) {
      const x = page.querySelector(`select[${attr}]`);
      if (x && [...x.options].some((o) => o.value === v)) x.value = v;
    }
  },

  async _placeEntity(id, areaId) {
    const hass = this._hass;
    const entry = hass.entities && hass.entities[id];
    if (!entry) return;
    const area = hass.areas && hass.areas[areaId];
    try {
      if (entry.device_id) await hass.callWS({ type: 'config/device_registry/update', device_id: entry.device_id, area_id: areaId });
      else await hass.callWS({ type: 'config/entity_registry/update', entity_id: id, area_id: areaId });
      this._toast(`${nameOf(hass, id)} is in ${area ? area.name : 'that room'} now`);
      this._powerAt = null;
    } catch (err) {
      this._toast(`Not moved: ${(err && err.message) || err}`);
    }
  },
};
