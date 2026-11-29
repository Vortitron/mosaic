// The day ahead for a room's heating, as a graphic equaliser with time for
// frequency: a bar for each of the next 24 hours, as long as the
// temperature wanted then. Drag a finger over the bars and each one it
// crosses comes to where the finger is. Behind each bar, faint, is where the
// room is likely to be (warmed early enough for a planned hour, cooling
// after), and beside it the hour's spot price. Folded until tapped open; an
// admin's cog shows what it follows (the heating, the prices, how fast the
// room warms and cools). The plan is kept in a text helper beside the
// setpoint (input_text.<setpoint>_plan) for the heating automation to follow;
// Mosaic only writes it (see heatplan-model.js for the format).

import { mdiChevronDown, mdiCog } from '@mdi/js';
import {
  fracOf, hourPrices, hourStart, parsePlan, planEntityFor, planRange, planRows, planSummary, planText, predict, priceScale, readNum, valueAt, PLAN_MAX,
} from './heatplan-model.js';
import { extremes, forecastSlots, median, priceStep } from './clock-model.js';
import { CHEAP, DEAR, stepColour } from './clock.js';
import { HEAT_DOMAINS, heatingOf } from './backs.js';
import { priceSeries } from './power.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const HOURS = 24;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmt = (v) => `${Math.round(v * 10) / 10}°`;
const hh = (d) => String(d.getHours()).padStart(2, '0');
const OPEN_KEY = 'mosaic.hplan';
// How fast a room warms and cools when nothing says: a heat pump in a
// house, roughly. The cog sets them, or reads them from a model that learns.
const WARM = 2;
const COOL = 4;

const isNum = (id) => /^(input_number|number)\./.test(id);

export const heatPlanMethods = {
  // The place for a setpoint's plan, filled by _fillHeatPlans once the page
  // is drawn. `area`: the room it is in (its heating can be chosen here).
  _hpHtml(heat, area = '') {
    return `<div class="hplan" data-setpoint="${esc(heat.entity)}" data-area="${esc(area)}" data-now="${heat.current ?? ''}"></div>`;
  },

  // Open or folded, per screen.
  _hpOpenSet() {
    if (!this._hpOpenIds) {
      try {
        this._hpOpenIds = new Set(JSON.parse(localStorage.getItem(OPEN_KEY) || '[]'));
      } catch (e) {
        this._hpOpenIds = new Set();
      }
    }
    return this._hpOpenIds;
  },

  _hpToggle(setpoint) {
    const set = this._hpOpenSet();
    if (set.has(setpoint)) set.delete(setpoint);
    else set.add(setpoint);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...set]));
    } catch (e) {
      /* not remembered, then */
    }
  },

  // The plan's own settings, kept in the dashboard by setpoint.
  _hpConf(setpoint) {
    return (this._config.heat_plans && this._config.heat_plans[setpoint]) || {};
  },

  // A plan being saved shows at once, as a setpoint step does.
  _hpText(entity) {
    const st = this._hass.states[entity];
    const p = this._hpPending && this._hpPending.get(entity);
    if (p && (!st || st.state !== p.text) && Date.now() - p.at < 8000) return p.text;
    if (p) this._hpPending.delete(entity);
    return st ? st.state : '';
  },

  _fillHeatPlans(root) {
    for (const el of root.querySelectorAll('.hplan')) {
      if (this._hpDrag && this._hpDrag.el === el) continue;
      // Never redraw under someone choosing a setting.
      if (el.contains(this.shadowRoot.activeElement) && this.shadowRoot.activeElement.tagName === 'SELECT') continue;
      const html = this._hpInner(el);
      if (el._html === html) continue;
      el._html = html;
      el.innerHTML = html;
      if (!el._wired) {
        el._wired = true;
        el.addEventListener('pointerdown', (e) => this._hpDown(e, el));
        el.addEventListener('click', (e) => this._hpClick(e, el));
        el.addEventListener('change', (e) => this._hpChange(e, el));
      }
    }
  },

  // The prices the plan is shaded by: the dashboard's choice, else the
  // clock's, else the Energy dashboard's; none if the cog says so.
  _hpPrice(setpoint) {
    if (this._hpConf(setpoint).prices === false) return null;
    if (this._config.price_entity) return priceSeries(this._hass, this._config.price_entity);
    return this._clockPrice ? this._clockPrice() : null;
  },

  // Everything the bars need, worked out once per draw (and per finger move).
  _hpModel(el) {
    const hass = this._hass;
    const setpoint = el.dataset.setpoint;
    const sp = hass.states[setpoint];
    const entity = planEntityFor(setpoint);
    const now = new Date();
    const rows = planRows(parsePlan(this._hpText(entity)), now, HOURS);
    const a = sp.attributes;
    const [lo, hi] = planRange(Number(isNum(setpoint) ? a.min : a.min_temp), Number(isNum(setpoint) ? a.max : a.max_temp), a.unit_of_measurement || '°');
    const conf = this._hpConf(setpoint);
    const setNow = Number(isNum(setpoint) ? sp.state : a.temperature);
    const idle = readNum(hass.states, conf.idle, Number.isFinite(setNow) ? setNow : lo);
    // Outdoors: the hourly forecast while it is held, else the weather now.
    const fc = this._clockForecast ? this._clockForecast(true) : null;
    const slots = fc && fc.list ? forecastSlots(fc.list) : [];
    const wid = this._clockWeatherId ? this._clockWeatherId() : null;
    const outNow = wid && hass.states[wid] ? Number(hass.states[wid].attributes.temperature) : NaN;
    const outdoor = (t) => {
      const s = slots.find((x) => t >= x.start && t < x.end);
      return s ? s.value : Number.isFinite(outNow) ? outNow : 5;
    };
    const roomNow = el.dataset.now === '' ? NaN : Number(el.dataset.now);
    const params = { now, start: Number.isFinite(roomNow) ? roomNow : null, rate: readNum(hass.states, conf.warm, WARM), tau: readNum(hass.states, conf.cool, COOL), idle, outdoor };
    const series = this._hpPrice(setpoint);
    const prices = hourPrices(rows, series ? series.slots : []);
    return { setpoint, entity, rows, lo, hi, params, series, prices };
  },

  _hpInner(el) {
    const hass = this._hass;
    const setpoint = el.dataset.setpoint;
    if (!hass.states[setpoint]) return '';
    const entity = planEntityFor(setpoint);
    const made = !!hass.states[entity];
    const open = this._hpOpenSet().has(setpoint);
    const admin = this._canEdit();
    const cog = admin && (this._hpCog === setpoint || !made);
    // Folded, only what is planned is needed (for the line under the title).
    const m = made && open ? this._hpModel(el) : null;
    const rows = m ? m.rows : made ? planRows(parsePlan(this._hpText(entity)), new Date(), HOURS) : [];
    const said = planSummary(rows, (d) => `${hh(d)}:00`);
    const sum = !made ? 'not set up' : said || 'nothing planned';
    const head = `<div class="hphead"><button class="hptoggle" data-hptoggle="" aria-expanded="${open}"><span class="hpt">plan the day</span><span class="hps">${esc(sum)}</span>${svg(mdiChevronDown, `hpchev${open ? ' up' : ''}`)}</button>`
      + `${open && made && said ? '<button class="clkchip" data-planclear="">clear</button>' : ''}`
      + `${open && admin && made ? `<button class="hpcog${cog ? ' on' : ''}" data-hpcog="" aria-label="plan settings" aria-pressed="${cog}">${svg(mdiCog)}</button>` : ''}</div>`;
    if (!open) return head;
    let body = '';
    if (!made) {
      body += admin
        ? `<div class="hpmake"><span>Plans are kept in a helper.</span><button class="pbtn" data-planmake="">make it</button></div>`
        : '<div class="hpmake"><span>Not set up yet: an admin can do it here.</span></div>';
    }
    if (cog) body += this._hpSettingsHtml(el);
    if (m) body += this._hpBarsHtml(m);
    return head + body;
  },

  _hpBarsHtml(m) {
    const { rows, lo, hi, params, series, prices } = m;
    const likely = predict({ rows, ...params });
    const ex = series ? extremes(series.slots, params.now) : null;
    const mid = ex ? median(ex.values) : null;
    const colour = (p) => (p === null || !ex ? 'transparent' : stepColour(priceStep(p, ex.lo.value, mid, ex.hi.value), CHEAP, DEAR));
    const ps = series ? priceScale(prices) : null;
    const at = (v) => ((v - ps.lo) / (ps.hi - ps.lo)) * 100;
    const label = (d, i) => (i === 0 || d.getHours() === 0 ? `${DAYS[d.getDay()]} ${hh(d)}` : hh(d));
    const bars = rows.map((r, i) => {
      const p = prices[i];
      const price = ps ? `<span class="hpr" title="${esc(p === null ? 'no price yet' : `${p.toFixed(2)} ${series.unit}`)}">${p === null ? '' : `<s style="left:${Math.min(at(0), at(p)).toFixed(1)}%;width:${Math.abs(at(p) - at(0)).toFixed(1)}%;background:${colour(p)}"></s>`}</span>` : '';
      return `<div class="hrow${i === 0 ? ' now' : ''}${r.value === null ? ' auto' : ''}" data-i="${i}">`
        + `<span class="hlab">${esc(label(r.start, i))}</span>`
        + `<span class="hbar"><u style="width:${(fracOf(likely[i], lo, hi) * 100).toFixed(1)}%"></u><i style="width:${(fracOf(r.value, lo, hi) * 100).toFixed(1)}%"></i><b>${r.value === null ? `~${fmt(likely[i])}` : fmt(r.value)}</b></span>`
        + `${price}</div>`;
    }).join('');
    const tick = (pos, text, cls = '') => `<span${cls ? ` class="${cls}"` : ''} style="left:${pos.toFixed(1)}%">${esc(text)}</span>`;
    const tmid = Math.round((lo + hi) / 2);
    // "auto" under the part of each bar that is no plan, the lowest
    // temperature just after it, both reading from their left.
    const tscale = tick(0, 'auto') + tick(fracOf(lo, lo, hi) * 100, fmt(lo), 'from') + [tmid, hi].map((v) => tick(fracOf(v, lo, hi) * 100, fmt(v))).join('');
    const pscale = ps ? ps.ticks.map((v) => tick(at(v), String(Math.round(v * 100) / 100))).join('') : '';
    const unit = series ? String(series.unit).replace(/^SEK/, 'kr').replace(/^EUR/, '€').replace(/^NOK|^DKK/, 'kr') : '';
    return `<div class="hbars${ps ? ' priced' : ''}" data-lo="${lo}" data-hi="${hi}">${bars}`
      + `<div class="hrow hscale"><span class="hlab"></span><span class="hsc">${tscale}</span>${ps ? `<span class="hsc hpsc">${pscale}</span>` : ''}</div></div>`
      + `<div class="hkey"><span><i class="kw"></i>wanted</span><span><i class="kl"></i>likely</span>${ps ? `<span><i class="kp"></i>price, ${esc(unit)}</span>` : ''}</div>`;
  },

  // The cog: what the plan follows, each a choice (an admin's).
  _hpSettingsHtml(el) {
    const hass = this._hass;
    const setpoint = el.dataset.setpoint;
    const area = el.dataset.area;
    const conf = this._hpConf(setpoint);
    const all = Object.keys(hass.states);
    const opt = (v, text, chosen) => `<option value="${esc(v)}"${String(v) === String(chosen ?? '') ? ' selected' : ''}>${esc(text)}</option>`;
    const name = (id) => (hass.states[id] && hass.states[id].attributes.friendly_name) || id;
    const unitOf = (id) => String(hass.states[id].attributes.unit_of_measurement || '');
    let html = '<div class="hpset">';
    if (area) {
      const heaters = all.filter((id) => HEAT_DOMAINS.includes(id.split('.')[0]) && (['climate', 'water_heater'].includes(id.split('.')[0]) || /°/.test(unitOf(id)))).sort((x, y) => name(x).localeCompare(name(y)));
      const rooms = this._config.rooms || {};
      const chosen = (rooms[area] && rooms[area].heating) || '';
      const auto = heatingOf(hass, area, null);
      html += `<label class="field"><span>heating</span><select data-hpk="heating">${opt('', auto ? `automatic: ${name(auto)}` : 'none', chosen)}${heaters.map((id) => opt(id, name(id), chosen)).join('')}</select></label>`;
    }
    const priced = all.filter((id) => id.startsWith('sensor.') && Array.isArray(hass.states[id].attributes.raw_today));
    const pChosen = conf.prices === false ? 'none' : this._config.price_entity || '';
    const autoP = !this._config.price_entity && this._clockPrice ? this._clockPrice() : null;
    html += `<label class="field"><span>prices</span><select data-hpk="prices">${opt('', autoP ? `automatic: ${name(autoP.id)}` : 'automatic', pChosen)}${opt('none', 'none', pChosen)}${priced.map((id) => opt(id, name(id), pChosen)).join('')}</select></label>`;
    const learnt = (re, words) => all.filter((id) => /^(input_number|number|sensor)\./.test(id) && (re.test(unitOf(id)) || false) && words.test(`${id} ${name(id)}`));
    const warms = learnt(/^°.?\/h$|^K\/h$/, /./);
    html += `<label class="field"><span>warms by</span><select data-hpk="warm">${warms.map((id) => opt(id, `${name(id)} (${hass.states[id].state}${unitOf(id)})`, conf.warm ?? WARM)).join('')}${[1, 1.5, 2, 3, 4].map((v) => opt(v, `${v}° an hour`, conf.warm ?? WARM)).join('')}</select></label>`;
    const cools = learnt(/^h$/, /tau|thermal|time.?constant|cool/i);
    html += `<label class="field"><span>cools, time constant</span><select data-hpk="cool">${cools.map((id) => opt(id, `${name(id)} (${hass.states[id].state} h)`, conf.cool ?? COOL)).join('')}${[2, 3, 4, 6, 8, 12].map((v) => opt(v, `${v} hours`, conf.cool ?? COOL)).join('')}</select></label>`;
    const sp = hass.states[setpoint];
    const [lo, hi] = planRange(Number(isNum(setpoint) ? sp.attributes.min : sp.attributes.min_temp), Number(isNum(setpoint) ? sp.attributes.max : sp.attributes.max_temp));
    const nums = [];
    for (let v = Math.ceil(lo); v <= hi; v++) nums.push(v);
    html += `<label class="field"><span>between plans</span><select data-hpk="idle">${opt('', `as set now (${fmt(Number(isNum(setpoint) ? sp.state : sp.attributes.temperature))})`, conf.idle)}${nums.map((v) => opt(v, fmt(v), conf.idle)).join('')}</select></label>`;
    return `${html}</div>`;
  },

  async _hpChange(e, el) {
    const t = e.target.closest('select[data-hpk]');
    if (!t) return;
    const setpoint = el.dataset.setpoint;
    const k = t.dataset.hpk;
    const v = t.value;
    if (k === 'heating') {
      const rooms = { ...(this._config.rooms || {}) };
      const room = { ...(rooms[el.dataset.area] || {}) };
      if (v) room.heating = v;
      else delete room.heating;
      if (Object.keys(room).length) rooms[el.dataset.area] = room;
      else delete rooms[el.dataset.area];
      if (await this._saveConfig({ rooms: Object.keys(rooms).length ? rooms : null }, 'Saved')) this._renderApp();
      return;
    }
    const plans = { ...(this._config.heat_plans || {}) };
    const conf = { ...(plans[setpoint] || {}) };
    const patch = {};
    if (k === 'prices') {
      if (v === 'none') conf.prices = false;
      else {
        delete conf.prices;
        patch.price_entity = v || null;
      }
    } else if (v === '') delete conf[k];
    else conf[k] = Number.isFinite(Number(v)) ? Number(v) : v;
    if (Object.keys(conf).length) plans[setpoint] = conf;
    else delete plans[setpoint];
    patch.heat_plans = Object.keys(plans).length ? plans : null;
    if (await this._saveConfig(patch, 'Saved')) {
      el._html = null;
      this._fillHeatPlans(el.parentElement);
    }
  },

  _hpClick(e, el) {
    const setpoint = el.dataset.setpoint;
    const redraw = () => {
      el._html = null;
      this._fillHeatPlans(el.parentElement);
    };
    if (e.target.closest('[data-hptoggle]')) {
      this._hpToggle(setpoint);
      return redraw();
    }
    if (e.target.closest('[data-hpcog]')) {
      this._hpCog = this._hpCog === setpoint ? null : setpoint;
      return redraw();
    }
    if (e.target.closest('[data-planmake]')) return this._hpMake(setpoint);
    if (e.target.closest('[data-planclear]')) {
      const rows = planRows(null, new Date(), HOURS);
      return this._hpSave(setpoint, rows.map(() => null), el);
    }
    return undefined;
  },

  // A finger (or the mouse) down on the bars: each bar it crosses takes the
  // temperature where it is, and keeps it until the finger lifts.
  _hpDown(e, el) {
    const box = el.querySelector('.hbars');
    if (!box || !e.target.closest('.hbar')) return;
    e.preventDefault();
    const m = this._hpModel(el);
    const drag = { el, box, m, orig: m.rows.map((r) => r.value), set: new Map(), lo: m.lo, hi: m.hi, last: null };
    this._hpDrag = drag;
    try {
      box.setPointerCapture(e.pointerId);
    } catch (err) {
      /* a synthetic pointer */
    }
    const move = (ev) => this._hpMove(ev, drag);
    const up = () => {
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', up);
      box.removeEventListener('pointercancel', up);
      this._hpDrag = null;
      this._hpSave(el.dataset.setpoint, this._hpValues(drag), el);
    };
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    this._hpMove(e, drag);
  },

  _hpMove(e, drag) {
    const rowsEl = [...drag.box.querySelectorAll('.hrow:not(.hscale)')];
    if (!rowsEl.length) return;
    // Which hour: the row under the finger (held to the first and last).
    const first = rowsEl[0].getBoundingClientRect();
    const last = rowsEl[rowsEl.length - 1].getBoundingClientRect();
    const span = last.bottom - first.top;
    const i = Math.max(0, Math.min(rowsEl.length - 1, Math.floor(((e.clientY - first.top) / span) * rowsEl.length)));
    // How warm: how far along the bar.
    const bar = rowsEl[i].querySelector('.hbar').getBoundingClientRect();
    const v = valueAt(Math.max(0, Math.min(1, (e.clientX - bar.left) / bar.width)), drag.lo, drag.hi);
    // A quick swipe skips rows: those between take the way between.
    if (drag.last && Math.abs(i - drag.last.i) > 1) {
      const [a, b] = [drag.last, { i, v }];
      const dir = b.i > a.i ? 1 : -1;
      for (let j = a.i + dir; j !== b.i; j += dir) {
        const t = (j - a.i) / (b.i - a.i);
        drag.set.set(j, a.v === null || b.v === null ? (t < 0.5 ? a.v : b.v) : Math.round((a.v + (b.v - a.v) * t) * 2) / 2);
      }
    }
    drag.set.set(i, v);
    drag.last = { i, v };
    this._hpPaint(drag);
  },

  // What the bars say now: the ones crossed as set, the rest as they were.
  _hpValues(drag) {
    const out = [...drag.orig];
    for (const [i, v] of drag.set) out[i] = v;
    return out;
  },

  // Repainted under the finger, where the room is likely to be with it.
  _hpPaint(drag) {
    const vals = this._hpValues(drag);
    const rows = drag.m.rows.map((r, i) => ({ ...r, value: vals[i] }));
    const likely = predict({ rows, ...drag.m.params });
    drag.box.querySelectorAll('.hrow:not(.hscale)').forEach((row, i) => {
      const v = vals[i];
      row.classList.toggle('auto', v === null);
      row.querySelector('i').style.width = `${(fracOf(v, drag.lo, drag.hi) * 100).toFixed(1)}%`;
      row.querySelector('u').style.width = `${(fracOf(likely[i], drag.lo, drag.hi) * 100).toFixed(1)}%`;
      row.querySelector('b').textContent = v === null ? `~${fmt(likely[i])}` : fmt(v);
    });
  },

  async _hpSave(setpoint, values, el) {
    const entity = planEntityFor(setpoint);
    const start = hourStart(new Date());
    const text = planText({ start, mins: 60, values });
    if (text.length > PLAN_MAX) return this._toast('That plan is too long to keep');
    if (!this._hpPending) this._hpPending = new Map();
    this._hpPending.set(entity, { text, at: Date.now() });
    el._html = null;
    this._fillHeatPlans(el.parentElement);
    try {
      await this._hass.callService('input_text', 'set_value', { entity_id: entity, value: text });
    } catch (e) {
      this._hpPending.delete(entity);
      this._toast(`Plan not saved: ${(e && e.message) || e}`);
    }
    return undefined;
  },

  // An admin makes the helper: a text helper long enough for a day, then
  // given the name the plan goes by (its id comes from its name at first).
  async _hpMake(setpoint) {
    const hass = this._hass;
    const entity = planEntityFor(setpoint);
    const name = `${(hass.states[setpoint] && hass.states[setpoint].attributes.friendly_name) || setpoint} plan`;
    try {
      const made = await hass.callWS({ type: 'input_text/create', name, min: 0, max: PLAN_MAX, mode: 'text', icon: 'mdi:chart-timeline-variant' });
      const was = `input_text.${made.id}`;
      if (was !== entity) await hass.callWS({ type: 'config/entity_registry/update', entity_id: was, new_entity_id: entity });
      this._toast(`Made ${entity}`);
    } catch (e) {
      this._toast(`Couldn't make the helper: ${(e && e.message) || e}`);
    }
  },
};
