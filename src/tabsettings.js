// Settings mode for the tabs, as for a room's page (see pagesettings.js):
// the cog at the end of the tab headers, or holding something on the tab,
// turns it on. Start comes loose to customise, each tile showing what it
// shows (tap to copy or change it); the house opens its plan editor; the
// energy tab and the calendar list their parts, each with the entity ids it
// reads (tap to copy), a handle to drag it up or down and an eye to hide it;
// the clock lists what it reads and how it starts. Saved in the dashboard,
// so it is the same on every screen: an admin's.

import { mdiCog } from '@mdi/js';
import { arrange, reorder } from './pagesettings.js';
import { batteryIds, batteryLevel, energySources, meterPower } from './power.js';
import { calendarsOf } from './calendar-model.js';
import { bestWeather } from './model.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// The tabs that have a settings mode.
const TABS = ['start', 'house', 'energy', 'calendar', 'clock'];

// A dashboard setting as a choice: '' is always "as it comes", and the
// words for it say what that is.
const field = (label, key, options, chosen) => `<label class="field"><span>${esc(label)}</span><select data-tsk="${esc(key)}">${options
  .map(([v, text]) => `<option value="${esc(v)}"${String(v) === String(chosen ?? '') ? ' selected' : ''}>${esc(text)}</option>`)
  .join('')}</select></label>`;

// '' takes a setting out; "true"/"false" are kept as such.
export function settingValue(v) {
  if (v === '' || v === undefined || v === null) return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

// A key like "clock.numbers" set in the config, as a patch of top-level keys.
export function settingPatch(config, key, value) {
  const [top, sub] = key.split('.');
  if (!sub) return { [top]: value };
  const obj = { ...((config[top] && typeof config[top] === 'object') ? config[top] : {}) };
  if (value === null) delete obj[sub];
  else obj[sub] = value;
  return { [top]: Object.keys(obj).length ? obj : null };
}

export const tabSettingsMethods = {
  _tabSettable(tab = this._tab) {
    if (!this._canEdit() || !TABS.includes(tab)) return false;
    return tab !== 'calendar' || calendarsOf(this._hass).length > 0;
  },

  _tabSettOn(tab = this._tab) {
    return this._sett === `tab:${tab}`;
  },

  // The cog at the end of the tab headers: on the tab showing, if it has a
  // settings mode. Not while Start is loose (its bar says done).
  _hubCog() {
    const root = this.shadowRoot.querySelector('.root');
    if (!root) return;
    let cog = root.querySelector('.hubcog');
    const want = root.classList.contains('hubbed') && this._tabSettable();
    if (!want) {
      if (cog) cog.remove();
      root.classList.remove('hascog');
      return;
    }
    if (!cog) {
      cog = document.createElement('button');
      cog.className = 'hubcog';
      cog.innerHTML = svg(mdiCog);
      cog.addEventListener('click', () => this._tabSettToggle());
      root.querySelector('.hub').after(cog);
    }
    const on = this._tabSettOn() || (this._tab === 'start' && !!this._edit);
    cog.classList.toggle('on', on);
    cog.setAttribute('aria-pressed', String(on));
    cog.setAttribute('aria-label', `${this._tab} settings`);
    root.classList.add('hascog');
  },

  _tabSettToggle(on = !this._tabSettOn()) {
    const tab = this._tab;
    if (tab === 'start') {
      if (this._edit) this._finishEdit('cancel');
      else this._startEdit(null);
      return;
    }
    if (tab === 'house') {
      this._openPlanEditor();
      return;
    }
    this._sett = on ? `tab:${tab}` : null;
    this._fillTabSett();
  },

  // The sheet over the tab: drawn when settings mode is on, taken away when
  // it is off or another tab shows.
  _fillTabSett() {
    const root = this.shadowRoot;
    for (const old of root.querySelectorAll('.tabsett')) {
      if (!this._tabSettOn(old.dataset.tab) || old.dataset.tab !== this._tab) old.remove();
    }
    this._hubCog();
    if (!this._tabSettOn()) return;
    const pane = root.querySelector(`.tabpane.${this._tab}`);
    if (!pane) return;
    let sheet = pane.querySelector('.tabsett');
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.className = 'tabsett';
      sheet.dataset.tab = this._tab;
      sheet.addEventListener('click', (e) => this._tabSettClick(e, sheet));
      sheet.addEventListener('change', (e) => this._tabSettChange(e));
      sheet.addEventListener('pointerdown', (e) => {
        const list = e.target.closest('.tsrows');
        if (list) this._settDown(e, list, (shown) => this._tabSettMoved(sheet.dataset.tab, shown));
      });
      pane.append(sheet);
    }
    const html = this._tabSettHtml(this._tab);
    if (sheet.dataset.html !== html) {
      const top = sheet.scrollTop;
      sheet.dataset.html = html;
      sheet.innerHTML = html;
      sheet.scrollTop = top;
    }
  },

  // The parts a tab lists, each [key, name, ids], in the tab's order.
  _tabParts(tab) {
    const hass = this._hass;
    if (tab === 'energy') {
      const src = energySources(this._energyPrefs || null);
      const meters = src.grid.flatMap((g) => [g.from, g.to]).filter(Boolean);
      const power = [...src.grid.map((g) => meterPower(hass, g.from, g.rate)), ...src.solar.map((s) => s.rate)].filter(Boolean);
      const prices = this._etPrice ? this._etPrice().prices : [];
      const devices = ((this._energyPrefs && this._energyPrefs.device_consumption) || []).map((d) => d.stat_consumption);
      const sun = src.solar.flatMap((x) => [x.from, x.rate]).filter(Boolean);
      const battery = src.battery.flatMap((b) => {
        const level = batteryLevel(hass, b);
        return [level && level.id, ...batteryIds(b)].filter(Boolean);
      });
      const ids = { now: [...power, ...battery.filter((id) => /power|rate/.test(id))], power, pricenow: prices, prices, today: meters, sun: [...sun, ...meters], battery, hours: meters, days: meters, devices };
      return this._energyTiles(true).map(([key, html]) => {
        const title = /<h3>(.*?)<\/h3>/.exec(html);
        // The history's heading follows its range; here it is one thing.
        const name = key === 'days' ? 'history' : title ? title[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&') : key;
        return [key, name, ids[key] || []];
      });
    }
    if (tab === 'calendar') {
      return this._calAll(true).map((id) => [id, (hass.states[id] && hass.states[id].attributes.friendly_name) || id, [id]]);
    }
    return [];
  },

  _tabSettHtml(tab) {
    const conf = this._config[tab] || {};
    const hide = new Set(conf.hide || []);
    const parts = this._tabParts(tab);
    const head = `<div class="tshead"><span>${esc(tab)} settings</span><button class="pbtn" data-tsdone="">done</button></div>`;
    const rows = parts.length
      ? `<div class="tsrows">${parts.map(([key, name, ids]) => this._settRow(key, name, hide.has(key), ids)).join('')}</div>`
      : '';
    const what = { energy: 'tiles', calendar: 'calendars' }[tab];
    const list = rows ? `<h4 class="ghead">${what}</h4>${rows}` : '';
    if (tab === 'clock') return head + this._clockSettHtml();
    if (tab === 'energy') return `${head}${list}<div class="tsnote">What the tiles read comes from Home Assistant's Energy dashboard.</div>`;
    return head + list;
  },

  // The clock: what it reads, and the face every screen starts with (a
  // screen's own choices, along its top, win).
  _clockSettHtml() {
    const hass = this._hass;
    const c = this._config.clock || {};
    const name = (id) => (hass.states[id] && hass.states[id].attributes.friendly_name) || id;
    const all = Object.keys(hass.states);
    const weathers = all.filter((id) => id.startsWith('weather.'));
    const autoW = bestWeather(hass);
    const priced = all.filter((id) => id.startsWith('sensor.') && Array.isArray(hass.states[id].attributes.raw_today));
    const now = this._clockPrice ? this._clockPrice() : null;
    const onOff = (dflt) => (dflt ? [['', 'on'], ['false', 'off']] : [['', 'off'], ['true', 'on']]);
    const b = (v) => (v === undefined ? '' : String(v));
    let html = '<h4 class="ghead">reads</h4><div class="tsfields">';
    html += field('weather', 'clock.weather_entity', [['', autoW ? `automatic: ${name(autoW)}` : 'automatic'], ...weathers.map((id) => [id, name(id)])], c.weather_entity);
    html += field('prices', 'clock.price_entity', [['', !c.price_entity && now ? `automatic: ${name(now.id)}` : 'automatic'], ...priced.map((id) => [id, name(id)])], c.price_entity);
    html += field('countdowns from calendars', 'clock.calendars', onOff(true), b(c.calendars));
    const used = [c.weather_entity || (this._clockWeatherId && this._clockWeatherId()), now && now.id].filter(Boolean);
    html += `</div>${used.length ? `<div class="tsids">${used.map((id) => `<button class="eid" data-copy="${esc(id)}" aria-label="copy ${esc(id)}">${esc(id)}</button>`).join('')}</div>` : ''}`;
    html += '<h4 class="ghead">every screen starts with</h4><div class="tsfields">';
    html += field('numbers', 'clock.numbers', [['', 'arabic'], ['roman', 'roman'], ['none', 'none']], c.numbers === 'arabic' ? '' : c.numbers);
    html += field('seconds hand', 'clock.seconds', onOff(true), b(c.seconds));
    html += field('minute marks', 'clock.minutes', onOff(false), b(c.minutes));
    html += field('the time in words', 'clock.words', onOff(false), b(c.words));
    html += field('13 to 24', 'clock.hours24', onOff(false), b(c.hours24));
    html += field('prices round the face', 'clock.prices', onOff(false), b(c.prices));
    html += field('temperatures round the face', 'clock.temperatures', onOff(false), b(c.temperatures));
    return `${html}</div>`;
  },

  async _tabSettClick(e, sheet) {
    if (this._suppressClick) {
      this._suppressClick = false;
      return;
    }
    if (e.target.closest('[data-tsdone]')) return this._tabSettToggle(false);
    const tab = sheet.dataset.tab;
    await this._settClick(e, (key) => {
      const hide = new Set((this._config[tab] && this._config[tab].hide) || []);
      if (hide.has(key)) hide.delete(key);
      else hide.add(key);
      this._saveTabConf(tab, { hide: [...hide] });
    });
  },

  _tabSettMoved(tab, shown) {
    const all = this._tabParts(tab).map(([key]) => key);
    const order = reorder(all, shown);
    if (order.join() !== all.join()) this._saveTabConf(tab, { order });
  },

  async _saveTabConf(tab, conf) {
    const next = { ...(this._config[tab] || {}), ...conf };
    for (const k of Object.keys(next)) if (next[k] === null || (Array.isArray(next[k]) && !next[k].length)) delete next[k];
    if (await this._saveConfig({ [tab]: Object.keys(next).length ? next : null })) this._tabSettRedraw(tab);
  },

  async _tabSettChange(e) {
    const t = e.target.closest('select[data-tsk]');
    if (!t) return;
    if (await this._saveConfig(settingPatch(this._config, t.dataset.tsk, settingValue(t.value)), 'Saved')) this._tabSettRedraw(this._tab);
  },

  // The tab under the sheet, and the sheet, drawn again with the new settings.
  _tabSettRedraw(tab) {
    if (tab === 'energy') {
      this._energySig = null;
      this._energyRefresh();
    } else if (tab === 'calendar') {
      this._calShownSet = null;
      this._calRender();
    } else if (tab === 'clock') {
      this._clockFace(true);
      this._clockTick();
    }
    this._fillTabSett();
  },

  // --- Start: a tile's id, to copy or change -----------------------------

  // What a tile shows, as an id: its entity, its room, else what kind it is.
  _tileId(spec) {
    return spec.entity || (spec.area ? `area: ${spec.area}` : spec.type || '');
  },

  _tileIdMenu(key) {
    const [g, t] = key.split('.').map(Number);
    const spec = this._edit && this._edit.groups[g] && this._edit.groups[g].tiles[t];
    if (!spec) return;
    const hass = this._hass;
    const items = [];
    const id = spec.entity || spec.area;
    if (id) items.push({ label: 'copy id', run: () => this._copy(id) });
    const put = (patch) => {
      this._edit.groups[g].tiles[t] = { ...spec, ...patch };
      this._fillGroups();
    };
    if (spec.entity) {
      items.push({
        label: 'show something else',
        run: () => this._pick({
          title: 'show',
          current: spec.entity,
          choices: Object.keys(hass.states).sort().map((x) => [x, (hass.states[x].attributes.friendly_name) || x, x]),
          then: (v) => put({ entity: v }),
        }),
      });
    } else if (spec.area) {
      items.push({
        label: 'show another room',
        run: () => this._pick({
          title: 'room',
          current: spec.area,
          choices: Object.values(hass.areas || {}).map((a) => [a.area_id, a.name, a.area_id]),
          then: (v) => put({ area: v }),
        }),
      });
    }
    if (items.length) this._menu(this._tileId(spec), items);
  },

  // A list to choose one from, with a box to search it: [value, name, small].
  _pick({ title, current, choices, then }) {
    const under = this._overlay;
    this._overlay = { kind: 'menu', under };
    const div = document.createElement('div');
    div.className = 'overlay msg';
    div.innerHTML = `<div class="box pick" role="dialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3><input class="search" type="search" placeholder="search" aria-label="search"><div class="picklist"></div></div>`;
    this._layer().append(div);
    const list = div.querySelector('.picklist');
    const input = div.querySelector('input');
    const draw = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = choices.filter(([v, n, s]) => words.every((w) => `${v} ${n} ${s}`.toLowerCase().includes(w))).slice(0, 80);
      list.innerHTML = hits.map(([v, n, s]) => `<button class="row${v === current ? ' on' : ''}" data-v="${esc(v)}"><span class="rname"><span>${esc(n)}</span>${s && s !== n ? `<small>${esc(s)}</small>` : ''}</span></button>`).join('') || '<div class="empty">nothing matches</div>';
    };
    const finish = (v) => {
      div.remove();
      this._overlay = under;
      if (v !== null) then(v);
    };
    input.addEventListener('input', draw);
    div.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (b) finish(b.dataset.v);
      else if (e.target === div) finish(null);
    });
    draw();
    input.focus();
  },
};
