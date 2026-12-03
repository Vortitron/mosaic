// Mosaic: a live-tile Start screen for Home Assistant, after Windows Phone.
//
// type: custom:mosaic-start
// accent: cobalt          # a Windows Phone accent name, or '#rrggbb'
// theme: auto             # dark | light | auto (follows Home Assistant)
// columns: 6              # small-tile columns on a phone (6 or 8)
// list: devices           # what the A-Z list starts on: devices | entities (each viewer can switch)
// editable: true          # admins hold a tile to customise Start; false: hold opens the dialog
// settings: true          # admins get a settings tile: devices, integrations, what needs fixing
// tap: flip               # flip: a tap turns a tile over to its controls; act: a tap toggles straight away
// floorplan_from: house-wad   # a dashboard whose config holds a floor plan (house.wad's format); or floorplan: {...}
// show_plan: true         # the live floor plan beside the tiles
// tile_style: soft        # soft: a little light across each tile; flat: pure Metro
// brand_icons: true       # integration logos (from brands.home-assistant.io, as Home Assistant's own pages)
// light_colours: false    # true: a lit lamp's tile takes the lamp's colour
// back_button: true       # false: on a phone, no round back button (the phone's own back still closes things)
// wallpaper: /local/me.jpg  # or camera.x / image.x: seen through the tiles, as on Windows Phone 10
// assistant:              # false hides it
//   agent_id: conversation.claude   # default: the home's preferred Assist pipeline
//   name: Claude
//   voice: true                     # a microphone, when the pipeline has speech-to-text
//   speak: true                     # answers to spoken questions are spoken back (text-to-speech)
// groups:                 # leave out and the card lays the home out itself
//   - name: downstairs
//     tiles:
//       - area: kitchen          # a room: tap opens it
//         size: wide             # small | medium | wide | large
//       - entity: light.sofa
//       - type: clock | assistant | media

import { CSS as STYLES } from './styles.js';
import { installFonts } from './fonts.js';
import {
  ACCENTS, accentColour, allList, alphabet, areaClimate, langOf, autoGroups, canToggle, deviceList, deviceName, domainOf, entitiesByArea,
  nameOf, pivotsFor, serviceFor, shortName, spanOf, stateText, tapAction, tileModel,
} from './model.js';
import { Conversation, agentName, resolveAgent } from './assistant.js';
import { MosaicStartEditor } from './editor.js';
import { VoiceRun, canListen } from './voice.js';
import { ManageStore } from './manage-store.js';
import { attention } from './manage-model.js';
import { settingsMethods } from './settings.js';
import { HEAT_DOMAINS, backOf, heatControl, heatingOf } from './backs.js';
import { artMethods } from './art.js';
import { planEditMethods } from './plan-edit.js';
import { locate } from './locator.js';
import { gaugeSvg } from './gauge.js';
import { calendarMethods } from './calendar.js';
import { refreshCams, shapeOf } from './cams.js';
import { energyMethods } from './energy.js';
import { clockMethods } from './clock.js';
import { uiFromHash, uiToHash } from './url.js';
import { heatPlanMethods } from './heatplan.js';
import { arrange, pageSettingsMethods } from './pagesettings.js';
import { tabSettingsMethods } from './tabsettings.js';

const VERSION = '0.7.1-beta.31';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ON = ['on', 'open', 'opening', 'unlocked', 'playing', 'home', 'heat', 'cool', 'heat_cool', 'auto', 'cleaning'];

// Material Design's microphone (Pictogrammers, Apache-2.0).
const MIC = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 12,14A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z"/></svg>';
const ringSvg = (cls = '') => `<svg class="ring ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle class="outer" cx="50" cy="50" r="40"/><circle class="inner" cx="50" cy="50" r="27"/></svg>`;

function faceHtml(f) {
  const icon = (id, cls = '') => (id ? `<ha-state-icon class="${cls}" data-entity="${esc(id)}"></ha-state-icon>` : '');
  switch (f.kind) {
    case 'icon':
      return `<div class="face f-icon">${f.mdi ? `<ha-icon icon="${esc(f.mdi)}"></ha-icon>` : icon(f.icon)}</div>`;
    case 'big':
      return `<div class="face f-big"><div class="big">${esc(f.big)}</div><div class="sub">${esc(f.sub)}</div>${icon(f.icon, 'bicon')}</div>`;
    case 'image':
      return `<div class="face f-img"><img alt="" src="${esc(f.url)}">${f.cap ? `<div class="cap">${esc(f.cap)}</div>` : ''}</div>`;
    case 'text':
      return `<div class="face f-text"><div class="t1">${esc(f.t1)}</div><div class="t2">${esc(f.t2)}</div>${f.t3 ? `<div class="t3">${esc(f.t3)}</div>` : ''}</div>`;
    case 'date':
      return `<div class="face f-date"><div class="day">${esc(f.day)}</div><div class="wd">${esc(f.wd)}<br>${esc(f.month)}</div></div>`;
    case 'ring':
      return `<div class="face f-ring">${ringSvg()}</div>`;
    default:
      return '<div class="face"></div>';
  }
}

// A number with a range shades its row like a bar filled to its value: a
// number or input_number between its min and max, or a percentage (a battery,
// humidity). Returns the class and style to add to the row, or ''.
function rangeStyle(st) {
  if (!st) return '';
  const v = Number(st.state);
  if (st.state === '' || st.state === null || !Number.isFinite(v)) return '';
  const a = st.attributes || {};
  const d = st.entity_id.split('.')[0];
  let lo;
  let hi;
  if ((d === 'number' || d === 'input_number') && Number.isFinite(Number(a.min)) && Number.isFinite(Number(a.max))) {
    lo = Number(a.min);
    hi = Number(a.max);
  } else if (d === 'sensor' && a.unit_of_measurement === '%') {
    lo = 0;
    hi = 100;
  } else return '';
  if (!(hi > lo)) return '';
  const pct = Math.round(Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * 1000) / 10;
  return ` ranged" style="--pct:${pct}%`;
}

// Is this history state Mosaic's "something is open" entry, as it is or as
// Home Assistant has wrapped it under one of its dialogs?
function ownEntry(state, depth = 0) {
  if (!state || typeof state !== 'object' || depth > 4) return false;
  return !!state.mosaicOpen || ownEntry(state.oldState, depth + 1);
}

// The card being previewed in Home Assistant's card editor: not the page.
function inEditor(el) {
  let n = el;
  for (let i = 0; i < 12 && n; i++) {
    if (n.closest && n.closest('hui-card-preview, hui-dialog-edit-card, hui-card-element-editor')) return true;
    const root = n.getRootNode && n.getRootNode();
    n = root && root.host;
  }
  return false;
}

// Config keys that change what is shown, not how: filled in where it is.
const LIGHT_KEYS = ['rooms', 'groups', 'tiles', 'floorplan', 'floorplan_from', 'brand_icons', 'calendars'];

const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));

// The top-level keys whose value differs between two configs.
function configChanges(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter((k) => stable((a || {})[k]) !== stable((b || {})[k]));
}

// Saving the dashboard can make Home Assistant build a new card: a note, a
// few seconds long, lets that card open where this one was.
const RESUME_KEY = 'mosaic.resume';
function leaveResume(state) {
  try {
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ ...state, at: Date.now(), path: location.pathname }));
  } catch (e) {
    /* not kept, then */
  }
}
function takeResume() {
  try {
    const raw = sessionStorage.getItem(RESUME_KEY);
    sessionStorage.removeItem(RESUME_KEY);
    const r = raw && JSON.parse(raw);
    return r && Date.now() - r.at < 15000 && r.path === location.pathname ? r : null;
  } catch (e) {
    return null;
  }
}

// Bring a live list row from oldHtml to newHtml by changing only what changed:
// attributes in place, and an element swapped only where its own content did.
// The icon stays the same element (a new one draws blank first, so it
// flashes). False when the rows aren't alike, to replace the row whole.
function patchRow(el, oldHtml, newHtml) {
  const parse = (h) => {
    const t = document.createElement('div');
    t.innerHTML = h;
    return t.firstElementChild;
  };
  const morph = (live, was, now) => {
    if (was.outerHTML === now.outerHTML) return true;
    if (was.tagName !== now.tagName || live.tagName !== now.tagName) return false;
    const n = now.children.length;
    if (was.children.length !== n || live.children.length !== n) return false;
    if (!n && was.innerHTML !== now.innerHTML) return false;
    for (const a of [...was.attributes]) if (!now.hasAttribute(a.name)) live.removeAttribute(a.name);
    for (const a of [...now.attributes]) if (was.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
    [...now.children].forEach((child, i) => {
      if (!morph(live.children[i], was.children[i], child)) live.children[i].replaceWith(child.cloneNode(true));
    });
    return true;
  };
  const was = parse(oldHtml);
  const now = parse(newHtml);
  return !!(was && now && morph(el, was, now));
}

class MosaicStart extends HTMLElement {
  static getStubConfig() {
    return { accent: 'cobalt' };
  }

  static getConfigElement() {
    return document.createElement('mosaic-start-editor');
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._tiles = new Map(); // key -> { spec, model, el, face, nextFlip, sig, busy }
    this._conv = new Conversation();
    this._agent = null;
    this._overlay = null; // { kind: 'room' | 'assist' | 'jump' | 'msg', ... }
    this._filter = '';
  }

  setConfig(config) {
    if (config.assistant !== undefined && config.assistant !== false && typeof config.assistant !== 'object') throw new Error('assistant: false, or { agent_id, name }');
    const prev = this._config;
    const next = { theme: 'auto', light_colours: false, ...config };
    this._config = next;
    this._layoutSig = null;
    if (!this._hass) return;
    const shown = this.shadowRoot.querySelector('.root');
    if (shown && prev) {
      // Home Assistant hands back what Mosaic itself just saved (a room's
      // heating, a moved tile): nothing to redraw. And a change to what is
      // shown, not how, is filled in where it is, so an open room stays open.
      const changed = configChanges(prev, next);
      if (!changed.length) return;
      if (changed.every((k) => LIGHT_KEYS.includes(k))) {
        if (changed.some((k) => k === 'floorplan' || k === 'floorplan_from')) this._loadPlan();
        if (!this._edit) this._fillGroups();
        this._fillHub();
        this._refresh();
        if (this._overlay && (this._overlay.kind === 'room' || this._overlay.kind === 'device')) this._renderApp();
        return;
      }
    }
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._agentAsked && this._config.assistant !== false) {
      this._agentAsked = true;
      resolveAgent(hass, this._config.assistant || {}).then((a) => {
        this._agent = a;
        this._refresh();
      });
    }
    if (!this.shadowRoot.querySelector('.root')) this._render();
    else this._schedule();
    // The registries are big on a real home: read them once the dashboard
    // has painted, not before.
    if (!this._store && !this._storeSoon && this._canManage()) this._storeSoon = setTimeout(() => this._ensureStore(), 2500);
    if (!this._planAsked) {
      this._planAsked = true;
      setTimeout(() => this._loadPlan(), 1500);
    }
  }

  _ensureStore() {
    clearTimeout(this._storeSoon);
    if (this._store || !this._canManage() || !this._hass) return;
    this._store = new ManageStore(() => this._onStore());
    this._store.start(this._hass);
  }

  _onStore() {
    this._settingsInfo = null;
    this._refreshTiles();
    if (this._tab === 'settings') this._renderSettings();
    const o = this._overlay;
    if (!o) return;
    if (o.kind === 'integration') this._renderIntegration();
    if (o.kind === 'device' || o.kind === 'room') this._renderApp();
    if (o.kind === 'rooms') this._renderRooms();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: 'full', rows: 'auto' };
  }

  connectedCallback() {
    installFonts();
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this);
    this._tick = setInterval(() => this._flipSome(), 1000);
    this._minute = setInterval(() => this._refresh(), 30000);
    // Camera stills move on every ten seconds, state changes or not.
    this._cams = setInterval(() => {
      if (this._hass && document.visibilityState === 'visible') refreshCams(this.shadowRoot, this._hass);
    }, 10000);
    this._onKey = (e) => this._key(e);
    // The phone's back button (or gesture) closes what is open on top
    // (a room, an event, a menu) instead of leaving the dashboard.
    this._onPop = () => {
      if (this._histSkip) {
        this._histSkip = false;
        this._syncUrl();
        return;
      }
      if (!this._histPushed) return;
      // Still on Mosaic's own entry: something above it was closed (Home
      // Assistant's dialog over a room, which keeps the entry under it in
      // oldState while it is open). Only leaving the entry closes the room.
      if (ownEntry(history.state)) return;
      this._histPushed = false;
      const layer = this.shadowRoot.querySelector('.layer');
      if (layer && layer.children.length) this._close();
    };
    window.addEventListener('popstate', this._onPop);
    window.addEventListener('keydown', this._onKey);
    if (this._hass && this._config) this._render();
  }

  disconnectedCallback() {
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    clearInterval(this._tick);
    clearInterval(this._minute);
    clearInterval(this._cams);
    clearTimeout(this._clkTimer);
    if (this._clkLock) this._clkLock.release().catch(() => {});
    this._clkLock = null;
    if (this._clockForecast) this._clockForecast(false);
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('popstate', this._onPop);
    if (this._layerWatch) this._layerWatch.disconnect();
    clearTimeout(this._storeSoon);
    this._storeSoon = null;
    if (this._store) this._store.stop();
    this._store = null;
  }

  // --- layout ------------------------------------------------------------------

  _groups() {
    const c = this._config;
    if (c.groups) return c.groups.map((g) => ({ name: g.name || '', tiles: g.tiles || [] }));
    if (c.tiles) return [{ name: '', tiles: c.tiles }];
    return autoGroups(this._hass, { assistant: c.assistant !== false, settings: this._canManage() });
  }

  _dark() {
    const t = this._config.theme;
    if (t === 'dark' || t === 'light') return t === 'dark';
    const themes = this._hass && this._hass.themes;
    if (themes && typeof themes.darkMode === 'boolean') return themes.darkMode;
    return matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // One history entry stands for "something is open on top": made when the
  // layer fills, taken back when it empties by any other way (the round back
  // button, Escape), so the browser's own back always has one thing to close.
  _watchLayer(layer) {
    if (this._layerWatch) this._layerWatch.disconnect();
    if (!layer || !('MutationObserver' in window)) return;
    this._layerWatch = new MutationObserver(() => {
      const open = layer.children.length > 0;
      if (open && !this._histPushed) {
        try {
          history.pushState({ ...(history.state || {}), mosaicOpen: true }, '');
          this._histPushed = true;
        } catch (e) {
          /* a sandboxed frame: the back button stays the browser's */
        }
      } else if (!open && this._histPushed) {
        this._histPushed = false;
        if (ownEntry(history.state)) {
          this._histSkip = true;
          history.back();
        }
      }
    });
    this._layerWatch.observe(layer, { childList: true });
  }

  // Where the viewer is: the tab, and the room or device app with its pivot.
  // Where the viewer is: the tab, and the room or device app with its pivot;
  // and, for a redraw or a save (not the address), how far down each was
  // scrolled and what was open in it, so a change of setting doesn't land
  // them back at the top with it folded away.
  _uiState() {
    const o = this._overlay;
    const root = this.shadowRoot;
    const app = o && (o.kind === 'room' || o.kind === 'device') ? { kind: o.kind, area: o.area, device: o.device, pivot: this._appPivot || null } : null;
    const scroll = {};
    const keep = (key, el) => {
      if (el && el.scrollTop > 0) scroll[key] = el.scrollTop;
    };
    if (app && app.pivot) keep('app', root.querySelector(`.layer .ppage[data-pivot="${CSS.escape(app.pivot)}"]`));
    const pane = root.querySelector('.tabpane.on');
    if (pane) {
      keep('pane', pane);
      const scrollers = [...pane.querySelectorAll('.page, .ppage, .app.clock, .app.calendar, .elist, .tabsett')];
      scrollers.forEach((el, i) => keep(`pane${i}`, el));
    }
    return { tab: this._tab || 'start', app, scroll, cog: this._hpCog || null, sett: this._sett || null, settingsPivot: this._tab === 'settings' ? this._settingsPivot || null : null };
  }

  _restoreUi(state) {
    if (!state) return;
    if (state.cog) this._hpCog = state.cog;
    if (state.sett) this._sett = state.sett;
    // A tab that comes once its data has loaded (energy, say) is waited for.
    if (state.tab && state.tab !== 'start') {
      if (this._tabs().includes(state.tab)) this._goTab(state.tab, state.settingsPivot || undefined);
      else this._wantTab = state.tab;
    }
    if (state.app) this._openApp({ ...state.app, under: null });
    const scroll = state.scroll || {};
    if (!Object.keys(scroll).length) return;
    // Put back once the page has its content (a tab may fill a moment later).
    const put = () => {
      const root = this.shadowRoot;
      if (scroll.app !== undefined && state.app && state.app.pivot) {
        const page = root.querySelector(`.layer .ppage[data-pivot="${CSS.escape(state.app.pivot)}"]`);
        if (page) page.scrollTop = scroll.app;
      }
      const pane = root.querySelector('.tabpane.on');
      if (pane) {
        if (scroll.pane !== undefined) pane.scrollTop = scroll.pane;
        [...pane.querySelectorAll('.page, .ppage, .app.clock, .app.calendar, .elist, .tabsett')].forEach((el, i) => {
          if (scroll[`pane${i}`] !== undefined) el.scrollTop = scroll[`pane${i}`];
        });
      }
    };
    requestAnimationFrame(put);
    setTimeout(put, 400);
  }

  // The address follows the viewer (see uiToHash), replaced rather than
  // added to, so the back button is not filled with tabs. Done just after,
  // once the back button's own entry (see _watchLayer) is in place.
  _syncUrl() {
    clearTimeout(this._urlSoon);
    this._urlSoon = setTimeout(() => {
      if (!this.isConnected || inEditor(this)) return;
      const hash = uiToHash(this._uiState());
      if (location.hash === hash) return;
      try {
        history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
      } catch (e) {
        /* a sandboxed frame: not kept */
      }
    }, 0);
  }

  _render() {
    if (!this._hass || !this._config) return;
    // A rebuild (a new accent, say) keeps the viewer where they were; so does
    // a new card Home Assistant makes after a save (see _saveConfig).
    const keep = this.shadowRoot.querySelector('.root') ? this._uiState() : takeResume() || uiFromHash(location.hash);
    this._edit = null;
    this.classList.toggle('light', !this._dark());
    this.classList.toggle('flat', this._config.tile_style === 'flat');
    this.style.setProperty('--accent', accentColour(this._config.accent));
    this.shadowRoot.innerHTML = `<style>${STYLES}</style>
      <div class="root">
        <nav class="hub" role="tablist" aria-label="mosaic"></nav>
        <div class="tabpane start on">
        <div class="pan">
          <div class="page start">
            <div class="groups"></div>
            <button class="tolist" aria-label="all things">all <span class="arrow">&rarr;</span></button>
          </div>
          <div class="page list">
            <div class="listmodes" role="tablist" aria-label="list">
              <button role="tab" data-mode="devices">devices</button><button role="tab" data-mode="entities">entities</button>
            </div>
            <input class="search" type="search" placeholder="search" aria-label="search" value="${esc(this._filter)}">
            <div class="listbody"></div>
          </div>
        </div>
        </div>
        <div class="tabpane house"></div>
        <div class="tabpane energy"></div>
        <div class="tabpane calendar"></div>
        <div class="tabpane clock"></div>
        <div class="tabpane settings"></div>
        <div class="editbar" role="toolbar" aria-label="customise start">
          <button data-done="save">done</button><button data-done="auto">automatic</button><button data-done="cancel">cancel</button>
        </div>
        <div class="toast" role="status" aria-live="polite"></div>
        <div class="layer"></div>
      </div>`;
    const root = this.shadowRoot;
    this._watchLayer(root.querySelector('.layer'));
    this._tab = 'start';
    this._wireTiles(root.querySelector('.groups'));
    root.querySelector('.hub').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]');
      if (b) {
        this._wantTab = null;
        this._goTab(b.dataset.tab);
      }
    });
    root.querySelector('.tabpane.house').addEventListener('click', (e) => {
      const pe = e.target.closest && e.target.closest('[data-planedit]');
      if (pe) return this._openPlanEditor(pe.dataset.planedit || undefined);
      this._planClick(e);
    });
    if (!this._hoverWired) {
      this._hoverWired = true;
      root.addEventListener('pointermove', (e) => this._planHover(e));
      this.addEventListener('pointerleave', (e) => this._planHover({ pointerType: 'mouse', target: this }));
    }
    root.querySelector('.layer').addEventListener('click', (e) => this._planClick(e));
    for (const b of root.querySelectorAll('.editbar button')) b.addEventListener('click', () => this._finishEdit(b.dataset.done));
    const groupsBox = root.querySelector('.groups');
    groupsBox.addEventListener('input', (e) => {
      const input = e.target.closest('.gname');
      if (input && this._edit) this._edit.groups[Number(input.dataset.g)].name = input.value;
    });
    groupsBox.addEventListener('click', (e) => {
      if (!e.target.closest('.addgroup') || !this._edit) return;
      this._edit.groups.push({ name: '', tiles: [] });
      this._fillGroups();
      const inputs = groupsBox.querySelectorAll('.gname');
      inputs[inputs.length - 1].focus();
    });
    root.querySelector('.tolist').addEventListener('click', () => {
      const pan = root.querySelector('.pan');
      pan.scrollTo({ left: pan.clientWidth, behavior: reduced() ? 'auto' : 'smooth' });
    });
    const search = root.querySelector('.search');
    search.addEventListener('input', () => {
      this._filter = search.value;
      this._renderList();
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this._filter.trim() && this._config.assistant !== false) this._openAssist(this._filter.trim());
    });
    root.querySelector('.listbody').addEventListener('click', (e) => this._listClick(e));
    this._wireHold(root.querySelector('.listbody'), '.row[data-entity], .row[data-device]', (row) => this._listHold(row));
    for (const b of root.querySelectorAll('.listmodes button')) b.addEventListener('click', () => this._setListMode(b.dataset.mode));
    // The list is long on a real home: it is only kept up to date while it is
    // on screen (on a phone it is a swipe away).
    if (this._io) this._io.disconnect();
    this._listVisible = true;
    this._listRows = null;
    if ('IntersectionObserver' in window) {
      this._io = new IntersectionObserver((entries) => {
        this._listVisible = entries.some((e) => e.isIntersecting);
        if (this._listVisible) this._renderList();
      }, { root: root.querySelector('.pan'), threshold: 0.01 });
      this._io.observe(root.querySelector('.page.list'));
    }
    this._setListMode(this._listMode(), false);
    this._wallpaper();
    this._fit();
    this._fillHub();
    this._fillGroups();
    this._refresh();
    if (keep) requestAnimationFrame(() => this._restoreUi(keep));
  }

  // --- tabs: start, the house, settings ---------------------------------------

  _tabs() {
    const tabs = ['start'];
    // The plan loads just after the first paint; until then a home with rooms
    // will have at least a sketch, so the tab is there from the start.
    const planComing = !this._planLoaded && this._hass && Object.keys(this._hass.areas || {}).length > 0;
    if ((this._plan || planComing) && this._config.show_plan !== false) tabs.push('house');
    if (this._hasEnergy()) tabs.push('energy');
    if (this._config.show_calendar !== false && this._hass && Object.keys(this._hass.states).some((id) => id.startsWith('calendar.'))) tabs.push('calendar');
    if (this._config.show_clock !== false) tabs.push('clock');
    if (this._canManage()) tabs.push('settings');
    return tabs;
  }

  // The headers along the top, Metro pivots: only when there is more than Start.
  _fillHub() {
    const hub = this.shadowRoot.querySelector('.hub');
    if (!hub) return;
    const tabs = this._tabs();
    if (this._wantTab && tabs.includes(this._wantTab)) {
      const want = this._wantTab;
      this._wantTab = null;
      this._goTab(want);
    }
    if (!tabs.includes(this._tab)) this._goTab('start');
    const html = tabs.length > 1 ? tabs.map((t) => `<button role="tab" data-tab="${t}" aria-selected="${t === this._tab}" class="${t === this._tab ? 'on' : ''}">${t}</button>`).join('') : '';
    if (hub.dataset.html !== html) {
      hub.dataset.html = html;
      hub.innerHTML = html;
    }
    this.shadowRoot.querySelector('.root').classList.toggle('hubbed', tabs.length > 1);
    this._hubCog();
  }

  // Show a tab. Tapping the one that is showing goes back to its start
  // (Start scrolls to the top; settings to needs you).
  _goTab(tab, pivot) {
    const root = this.shadowRoot;
    if (this._edit && tab !== 'start') return;
    if (tab !== 'start' && !this._tabs().includes(tab)) return;
    const again = this._tab === tab;
    this._tab = tab;
    // Settings mode is the tab's own: another tab shows as it is.
    if (this._sett && this._sett.startsWith('tab:') && !this._tabSettOn(tab)) this._sett = null;
    for (const p of root.querySelectorAll('.tabpane')) p.classList.toggle('on', p.classList.contains(tab));
    for (const b of root.querySelectorAll('.hub button')) {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    }
    // More tabs than a phone is wide: the row slides, the chosen one in sight.
    const hub = root.querySelector('.hub');
    const on = hub && hub.querySelector('button.on');
    if (on && hub.scrollWidth > hub.clientWidth) {
      const r = hub.getBoundingClientRect();
      const o = on.getBoundingClientRect();
      if (o.left < r.left || o.right > r.right) hub.scrollTo({ left: hub.scrollLeft + o.left - r.left - (r.width - o.width) / 2, behavior: reduced() ? 'auto' : 'smooth' });
    }
    this._unflip && this._unflip();
    if (tab === 'start') {
      if (again) {
        const page = root.querySelector('.page.start');
        if (page) page.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
      }
      this._fit();
      this._wallpaper();
    } else if (tab === 'house') {
      this._fillHouse();
    } else if (tab === 'energy') {
      this._fillEnergy();
    } else if (tab === 'calendar') {
      this._fillCalendar();
    } else if (tab === 'clock') {
      this._fillClock();
    } else if (tab === 'settings') {
      if (!root.querySelector('.tabpane.settings .app.settings')) this._buildSettings(pivot || 'attention');
      else if (pivot || again) this._showSettingsPivot(pivot || 'attention');
    }
    this._fillTabSett();
    this._syncUrl();
  }

  // The tiles themselves. Called on render, when the automatic layout
  // changes (a new room), and on every move while customising.
  _fillGroups() {
    const box = this.shadowRoot.querySelector('.groups');
    if (!box || !this._hass) return;
    const groups = this._edit ? this._edit.groups : this._groups();
    if (!this._edit) this._layoutSig = JSON.stringify(groups);
    const sel = this._edit && this._edit.sel;
    const handles = this._edit ? '<button class="ebtn unpin" data-edit="unpin" aria-label="unpin">&#x2715;</button><button class="ebtn resize" data-edit="resize" aria-label="resize">&#x2198;</button>' : '';
    // While customising, a group's heading is a box to type its name in, and
    // an empty group is a space to drag tiles into.
    const heading = (g, gi) => (this._edit
      ? `<h2><input class="gname" data-g="${gi}" value="${esc(g.name)}" placeholder="name this group" aria-label="group name"></h2>`
      : `<h2>${esc(g.name)}</h2>`);
    box.innerHTML = groups
      .map((g, gi) => `<section class="group" data-g="${gi}">${heading(g, gi)}<div class="grid${g.tiles.length ? '' : ' empty'}">${g.tiles
        .map((spec, ti) => {
          const size = ['small', 'medium', 'wide', 'large'].includes(spec.size) ? spec.size : 'medium';
          const key = `${gi}.${ti}`;
          // While customising, what each tile shows, by id: tap to copy or change it.
          const tid = this._edit && this._tileId(spec) ? `<button class="tid" data-tid="" aria-label="${esc(this._tileId(spec))}: copy or change">${esc(this._tileId(spec))}</button>` : '';
          return `<div class="tile ${size}${key === sel ? ' sel' : ''}" role="button" tabindex="0" data-key="${key}"><div class="faces"></div><div class="label"></div><div class="badge"></div>${handles}${tid}</div>`;
        })
        .join('')}</div></section>`)
      .join('') + (this._edit ? '<button class="addgroup">+ group</button>' : '');
    this._tiles = new Map();
    for (const el of box.querySelectorAll('.tile')) {
      const [gi, ti] = el.dataset.key.split('.').map(Number);
      this._tiles.set(el.dataset.key, { spec: groups[gi].tiles[ti], el, face: 0, nextFlip: Date.now() + 3000 + Math.random() * 6000, sig: null });
    }
    this._refreshTiles();
    requestAnimationFrame(() => this._placeWall());
  }

  // Hold to act, on any list of rows (and right-click with a mouse).
  _wireHold(container, selector, onHold) {
    let timer = null;
    let start = null;
    let mouse = false;
    container.addEventListener('pointerdown', (e) => {
      mouse = e.pointerType === 'mouse';
      const el = e.target.closest(selector);
      if (!el || e.target.closest('button')) return;
      start = [e.clientX, e.clientY];
      timer = setTimeout(() => {
        // The click the release makes is the hold's, not a tap; one that
        // never comes (released over something else) mustn't eat the next.
        this._suppressClick = true;
        this.shadowRoot.addEventListener('pointerdown', () => { this._suppressClick = false; }, { once: true, capture: true });
        onHold(el);
      }, 550);
    });
    const stop = () => clearTimeout(timer);
    container.addEventListener('pointermove', (e) => {
      if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) stop();
    });
    container.addEventListener('pointerup', stop);
    container.addEventListener('pointercancel', stop);
    container.addEventListener('contextmenu', (e) => {
      const el = e.target.closest(selector);
      if (!el) return;
      e.preventDefault();
      if (mouse) onHold(el);
    });
  }

  // Windows Phone 10's "tiles show the background": one picture behind the
  // whole Start screen, seen only through the tiles. Each tile shows its own
  // piece of it, so it works where background-attachment: fixed does not (iOS).
  _wallpaper() {
    const w = this._config.wallpaper;
    const st = w && /^(camera|image)\./.test(w) ? this._hass.states[w] : null;
    const url = st ? st.attributes.entity_picture : w || null;
    this._wallUrl = url;
    const root = this.shadowRoot.querySelector('.root');
    root.classList.toggle('wall', !!url);
    if (!url) return;
    this.style.setProperty('--wall', `url("${String(url).replace(/["\\]/g, '')}")`);
    const img = new Image();
    img.onload = () => {
      this._wallSize = [img.naturalWidth, img.naturalHeight];
      this._placeWall();
    };
    img.src = url;
  }

  _placeWall() {
    const groups = this.shadowRoot.querySelector('.groups');
    if (!this._wallUrl || !groups || !this._wallSize) return;
    const [iw, ih] = this._wallSize;
    const W = groups.scrollWidth;
    const H = Math.max(groups.scrollHeight, this.clientHeight);
    const s = Math.max(W / iw, H / ih);
    this.style.setProperty('--wall-size', `${Math.ceil(iw * s)}px ${Math.ceil(ih * s)}px`);
    for (const t of this._tiles.values()) {
      if (!t.el) continue;
      t.el.style.backgroundPosition = `${-t.el.offsetLeft}px ${-t.el.offsetTop}px`;
    }
  }

  _fit() {
    const root = this.shadowRoot.querySelector('.root');
    if (!root) return;
    if (this._tab === 'house') {
      const pane = this.shadowRoot.querySelector('.tabpane.house');
      if (pane && (pane.clientHeight > pane.clientWidth * 1.15) !== this._houseTall) this._fillHouse();
    }
    const W = this.clientWidth || window.innerWidth;
    const wide = W >= 900;
    root.classList.toggle('desk', wide);
    root.classList.toggle('noback', this._config.back_button === false);
    if (this._tab === 'energy') this._energySize();
    if (this._tab === 'clock') this._clockSize();
    let cols;
    let unit;
    const gap = 5;
    if (wide) {
      cols = 6;
      unit = 62;
    } else {
      cols = this._config.columns || (W < 600 ? 6 : 8);
      unit = Math.floor((W - 24 - (cols - 1) * gap) / cols);
    }
    this.style.setProperty('--cols', cols);
    this.style.setProperty('--unit', `${unit}px`);
    // Fill the screen below Home Assistant's header, and no more: each page
    // scrolls on its own, like a phone.
    const top = Math.max(0, this.getBoundingClientRect().top + (window.scrollY || 0));
    const h = Math.max(420, window.innerHeight - top);
    this.style.setProperty('--h', `${h}px`);
    requestAnimationFrame(() => this._placeWall());
  }

  // --- updates -------------------------------------------------------------------

  _schedule() {
    if (this._pending) return;
    this._pending = true;
    setTimeout(() => {
      this._pending = false;
      this._refresh();
    }, 200);
  }

  _refresh() {
    if (!this._hass || !this.shadowRoot.querySelector('.root')) return;
    const dark = this._dark();
    if (this.classList.contains('light') === dark) this.classList.toggle('light', !dark);
    if (!this._edit && !this._config.groups && !this._config.tiles && JSON.stringify(this._groups()) !== this._layoutSig) this._fillGroups();
    else this._refreshTiles();
    this._renderList();
    this._calCheck();
    if (this._tab === 'energy') this._energyRefresh();
    if (this._overlay && this._overlay.kind === 'unplaced') this._fillUnplaced();
    if (this._overlay && this._overlay.kind === 'echeck') this._fillEnergyCheck();
    if (this._overlay && (this._overlay.kind === 'room' || this._overlay.kind === 'device')) this._renderApp();
  }

  _settingsSummary() {
    if (!this._store || !this._store.data.ready) return null;
    if (this._settingsInfo && this._settingsInfo.states === this._hass.states) return this._settingsInfo;
    // Devices that stopped answering are listed, not counted: on a real home
    // there are dozens (switched-off machines, unplugged gadgets).
    const items = attention(this._store.data, this._hass).filter((i) => i.kind !== 'offline');
    this._settingsInfo = { states: this._hass.states, count: items.length, first: items[0] ? items[0].title : '' };
    return this._settingsInfo;
  }

  // Which room each person is in, from the locator (phones Bermuda follows),
  // for their tiles; worked out once per state update, plan or no plan.
  _personRooms() {
    if (this._roomsAt === this._hass.states) return this._roomsMap;
    const hasPeople = [...this._tiles.values()].some((t) => t.spec.entity && t.spec.entity.startsWith('person.'));
    const map = new Map();
    if (hasPeople) {
      this._tileMem = this._tileMem || new Map();
      for (const w of locate(this._hass, this._plan || null, this._tileMem)) {
        if (w.person && w.areaId && this._hass.areas[w.areaId]) map.set(w.person, this._hass.areas[w.areaId].name);
      }
    }
    this._roomsAt = this._hass.states;
    this._roomsMap = map;
    return map;
  }

  _refreshTiles() {
    const now = Date.now();
    const rooms = this._personRooms();
    const settings = this._settingsSummary();
    // Until Assist answers which agent it is, a configured agent is named straight away.
    const conf = this._config.assistant;
    const assistant = this._agent ? { name: this._agent.name, last: this._conv.last } : conf && conf.agent_id ? { name: conf.name || agentName(this._hass, conf.agent_id, null), last: null } : null;
    for (const t of this._tiles.values()) {
      const m = tileModel(this._hass, t.spec, now, assistant, settings, rooms);
      const sig = JSON.stringify(m);
      t.model = m;
      if (sig === t.sig) continue;
      t.sig = sig;
      if (t.face >= m.faces.length) t.face = 0;
      this._paintTile(t);
    }
    this._refreshPlans();
    for (const t of this._tiles.values()) {
      if (!t.flipped) continue;
      const back = backOf(this._hass, t.spec, t.model, { rooms: this._config.rooms });
      if (back) {
        t.back = back;
        this._paintBack(t);
      }
    }
  }

  _paintTile(t) {
    const { el, model: m } = t;
    if (!el) return;
    el.classList.toggle('off', !m.active);
    if (m.mood) el.dataset.mood = m.mood;
    else delete el.dataset.mood;
    el.classList.toggle('missing', !!m.missing);
    const rgb = this._config.light_colours && m.rgb;
    el.style.backgroundColor = rgb && !this._wallUrl ? `rgb(${m.rgb.join(',')})` : '';
    el.querySelector('.label').textContent = m.label || '';
    el.querySelector('.badge').textContent = m.badge || '';
    el.setAttribute('aria-label', [m.label, m.badge].filter(Boolean).join(', ') || 'tile');
    if (!t.busy) this._setFace(t, false);
  }

  _setFace(t, animate) {
    const f = t.model.faces[t.face] || t.model.faces[0];
    const box = t.el.querySelector('.faces');
    t.el.classList.toggle('over', f.kind === 'image');
    const html = faceHtml(f);
    const cur = box.firstElementChild;
    // A camera still that has only moved on: swap the picture once the new
    // one has loaded, so the tile never blinks.
    if (!animate && cur && f.kind === 'image' && cur.classList.contains('f-img') && box.dataset.kind === 'image') {
      const img = cur.querySelector('img');
      if (img && img.getAttribute('src') !== f.url) {
        const pre = new Image();
        pre.onload = () => img.setAttribute('src', f.url);
        pre.src = f.url;
      }
      const cap = cur.querySelector('.cap');
      if (cap) cap.textContent = f.cap || '';
      return;
    }
    if (!animate) {
      if (box.dataset.html !== html) {
        box.innerHTML = html;
        box.dataset.html = html;
        box.dataset.kind = f.kind;
      }
      this._hydrate(box);
      return;
    }
    // A live tile turning over: flip on its horizontal axis, or, for a
    // picture, the new face peeks up from below.
    t.busy = true;
    const next = document.createElement('div');
    next.innerHTML = html;
    const face = next.firstElementChild;
    const done = () => {
      box.dataset.html = html;
      box.dataset.kind = f.kind;
      t.busy = false;
    };
    if (f.kind === 'image' || (cur && cur.classList.contains('f-img'))) {
      face.style.transform = 'translateY(100%)';
      box.append(face);
      this._hydrate(box);
      const o = { duration: 700, easing: 'cubic-bezier(.1,.9,.2,1)', fill: 'forwards' };
      if (cur) cur.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], o);
      face.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], o).finished.then(() => {
        if (cur) cur.remove();
        face.style.transform = '';
        done();
      });
    } else {
      box.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], { duration: 230, easing: 'ease-in' }).finished.then(() => {
        box.replaceChildren(face);
        this._hydrate(box);
        return box.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0deg)' }], { duration: 300, easing: 'cubic-bezier(.1,.9,.2,1)' }).finished;
      }).then(done, done);
    }
  }

  _flipSome() {
    if (document.hidden || this._overlay || this._edit || !this._hass || reduced()) return;
    const now = Date.now();
    let turned = 0;
    for (const t of this._tiles.values()) {
      if (!t.model || t.busy || t.flipped || t.model.faces.length < 2 || t.nextFlip > now) continue;
      t.nextFlip = now + 5000 + Math.random() * 9000;
      if (turned++ >= 2) continue; // no more than a couple at once, like the real thing
      t.face = (t.face + 1) % t.model.faces.length;
      this._setFace(t, true);
    }
  }

  // Waiting: Windows Phone's dots along the top of a container.
  _waiting(container, on) {
    if (!container) return;
    let dots = container.querySelector(':scope > .dots');
    if (on && !dots) {
      dots = document.createElement('div');
      dots.className = 'dots';
      dots.setAttribute('aria-hidden', 'true');
      dots.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      container.prepend(dots);
    } else if (!on && dots) dots.remove();
  }

  // Icons in long lists get their state only when they come near the screen,
  // and only those near it are kept up to date.
  _hydrateLazy(root) {
    if (!this._iconIO) {
      this._iconIO = new IntersectionObserver((entries) => {
        for (const e of entries) {
          const el = e.target;
          el.dataset.live = e.isIntersecting ? '1' : '';
          if (e.isIntersecting && this._hass) {
            el.hass = this._hass;
            el.stateObj = this._hass.states[el.dataset.entity];
          }
        }
      }, { rootMargin: '400px 0px' });
    }
    for (const el of root.querySelectorAll('ha-state-icon[data-entity]')) {
      if (el.dataset.watched) continue;
      el.dataset.watched = '1';
      this._iconIO.observe(el);
    }
  }

  // ha-state-icon picks the right icon for a state, but only once it has
  // hass and the state as properties.
  _hydrate(root) {
    for (const el of root.querySelectorAll('ha-state-icon[data-entity]')) {
      el.hass = this._hass;
      el.stateObj = this._hass.states[el.dataset.entity];
    }
  }

  // --- tapping -------------------------------------------------------------------

  // Tiles are wired once, on the .groups element, so re-filling the groups
  // (which editing does on every move) keeps the listeners and any drag.
  _wireTiles(container) {
    let hold = null;
    let start = null;
    let held = false;
    let dragging = false;
    let last = null;
    let scroller = null;
    // By the event's path, fixed when it fired: a control that redraws the
    // back it sits on (a setpoint step) is detached by the time the next
    // listener asks, and "not in a tile" turned the tile back over.
    const tileOf = (e) => (e.composedPath ? e.composedPath() : [e.target]).find((n) => n.classList && n.classList.contains('tile')) || null;
    // Dragging near the top or bottom of Start scrolls it, so a tile can go
    // to a group that is off screen.
    const autoscroll = () => {
      scroller = null;
      if (!dragging || !last) return;
      const page = this.shadowRoot.querySelector('.page.start');
      const r = page.getBoundingClientRect();
      // The edit bar covers the bottom of the page: its top is the edge.
      const bar = this.shadowRoot.querySelector('.editbar').getBoundingClientRect();
      const bottom = Math.min(r.bottom, bar.height ? bar.top : r.bottom);
      const edge = 70;
      const dy = last[1] < r.top + edge ? -Math.ceil((r.top + edge - last[1]) / 4) : last[1] > bottom - edge ? Math.ceil((last[1] - (bottom - edge)) / 4) : 0;
      if (dy) {
        const before = page.scrollTop;
        page.scrollTop += dy;
        if (page.scrollTop !== before) this._dragTo(last[0], last[1]);
      }
      scroller = requestAnimationFrame(autoscroll);
    };
    const cancel = () => {
      clearTimeout(hold);
      for (const el of container.querySelectorAll('.pressed')) el.classList.remove('pressed');
    };
    container.addEventListener('pointerdown', (e) => {
      const el = tileOf(e);
      if (!el) return;
      held = false;
      dragging = false;
      start = [e.clientX, e.clientY];
      if (this._edit) {
        if (e.target.closest('.ebtn, .tid')) return;
        e.preventDefault(); // no text selection while dragging with a mouse
        if (this._edit.sel !== el.dataset.key) {
          this._edit.sel = el.dataset.key;
          this._fillGroups();
        }
        return;
      }
      el.classList.add('pressed');
      hold = setTimeout(() => {
        held = true;
        el.classList.remove('pressed');
        this._hold(this._tiles.get(el.dataset.key));
      }, 550);
    });
    container.addEventListener('pointermove', (e) => {
      if (!start) return;
      const far = Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10;
      if (this._edit && this._edit.sel && (dragging || far) && e.buttons) {
        // Keep the drag even when the pointer crosses the edit bar or leaves Start.
        if (!dragging && container.setPointerCapture) container.setPointerCapture(e.pointerId);
        dragging = true;
        last = [e.clientX, e.clientY];
        this._dragTo(e.clientX, e.clientY);
        if (!scroller) scroller = requestAnimationFrame(autoscroll);
        return;
      }
      if (far) cancel();
    });
    const up = () => {
      cancel();
      start = null;
      dragging = false;
      last = null;
    };
    container.addEventListener('pointerup', up);
    container.addEventListener('pointercancel', up);
    container.addEventListener('pointerleave', cancel);
    container.addEventListener('contextmenu', (e) => {
      if (tileOf(e)) e.preventDefault();
    });
    container.addEventListener('click', (e) => {
      const el = tileOf(e);
      if (!el) return;
      if (this._edit) {
        // A drag never starts on a handle, so a click on one is always meant.
        const b = e.target.closest('.ebtn');
        if (b) this._editAction(b.dataset.edit, el.dataset.key);
        else if (e.target.closest('.tid')) this._tileIdMenu(el.dataset.key);
        return;
      }
      if (held) return;
      const t = this._tiles.get(el.dataset.key);
      if (t && t.flipped) return this._backClick(t, e);
      this._tap(t);
    });
    // A tap anywhere that isn't a tile turns any turned tile back; a room on
    // the plan opens it.
    container.addEventListener('click', (e) => {
      if (tileOf(e) || this._edit) return;
      const pe = e.target.closest && e.target.closest('[data-planedit]');
      if (pe) return this._openPlanEditor(pe.dataset.planedit || undefined);
      if (this._planClick(e)) return;
      this._unflip();
    });
    container.addEventListener('keydown', (e) => {
      const el = tileOf(e);
      if (!el || this._edit) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this._tap(this._tiles.get(el.dataset.key));
      }
    });
  }

  _tap(t) {
    if (!t || !t.model) return;
    if (this._config.tap !== 'act') {
      const back = backOf(this._hass, t.spec, t.model, { rooms: this._config.rooms });
      if (back) return this._flip(t, back);
    }
    const a = t.model.tap;
    if (a.action === 'room') return this._openApp({ kind: 'room', area: a.area });
    if (a.action === 'calendar') return this._goTab('calendar');
    if (a.action === 'assistant') return this._openAssist();
    if (a.action === 'settings') return this._openSettings();
    if (a.action === 'more-info') return this._moreInfo(a.entity);
    if (a.action === 'none') return;
    this._act(a.action, a.entity);
  }

  _hold(t) {
    if (!t || !t.model) return;
    if (this._canEdit()) return this._startEdit(t.el.dataset.key);
    const id = t.model.entity || (t.model.tap && t.model.tap.entity);
    if (id) this._moreInfo(id);
    else if (t.model.tap.action === 'room') this._openApp({ kind: 'room', area: t.model.tap.area });
  }

  // --- customising Start --------------------------------------------------------
  //
  // As on the phone: hold a tile and Start comes loose. Drag a tile to move
  // it, tap the arrow to resize it, the cross to unpin it. "done" saves the
  // layout into the dashboard (the strategy's options, or this card's config),
  // which is why only an admin gets this; everyone else's hold opens the
  // details dialog as before.

  _canEdit() {
    const user = this._hass && this._hass.user;
    return !!(user && user.is_admin) && this._config.editable !== false;
  }

  // Where the layout gets written: a strategy dashboard keeps it in the
  // strategy's options, any other in this card's own config. A YAML
  // dashboard can't be written from here at all.
  async _saveTarget() {
    const seg = location.pathname.split('/')[1] || 'lovelace';
    const urlPath = seg === 'lovelace' ? null : seg;
    let config;
    try {
      config = await this._hass.callWS({ type: 'lovelace/config', url_path: urlPath });
    } catch (e) {
      return { error: 'Mosaic could not read this dashboard to change it.' };
    }
    // A patch: each key set, or taken out when null (groups also retire the
    // older tiles key).
    const withPatch = (obj, patch) => {
      const out = { ...obj };
      if ('groups' in patch) delete out.tiles;
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined) delete out[k];
        else out[k] = v;
      }
      return out;
    };
    if (config.strategy) {
      if (config.strategy.type !== 'custom:mosaic') return { error: 'This dashboard is built by another strategy.' };
      return { urlPath, build: (patch) => ({ ...config, strategy: withPatch(config.strategy, patch) }) };
    }
    // Find this card in the views. Two Mosaic cards on one dashboard: we
    // can't tell which one is us, so say so rather than guess.
    const paths = [];
    const walk = (node, path) => {
      if (Array.isArray(node)) node.forEach((n, i) => walk(n, [...path, i]));
      else if (node && typeof node === 'object') {
        if (node.type === 'custom:mosaic-start') paths.push(path);
        for (const [k, v] of Object.entries(node)) if (v && typeof v === 'object') walk(v, [...path, k]);
      }
    };
    walk(config, []);
    if (paths.length !== 1) return { error: 'There is more than one Mosaic card on this dashboard; change the layout in its card settings.' };
    const path = paths[0];
    return {
      urlPath,
      build: (patch) => {
        const copy = JSON.parse(JSON.stringify(config));
        let parent = copy;
        for (const k of path.slice(0, -1)) parent = parent[k];
        const last = path[path.length - 1];
        parent[last] = withPatch(parent[last], patch);
        return copy;
      },
    };
  }

  _save(groups, done) {
    return this._saveConfig({ groups: groups || null }, done);
  }

  // Write some of this card's settings into the dashboard (null takes one out).
  async _saveConfig(patch, done) {
    const target = await this._saveTarget();
    if (target.error) {
      this._toast(target.error);
      return false;
    }
    leaveResume(this._uiState());
    try {
      await this._hass.callWS({ type: 'lovelace/config/save', url_path: target.urlPath, config: target.build(patch) });
    } catch (e) {
      this._toast(`Not saved: ${(e && e.message) || e}`);
      return false;
    }
    // Home Assistant reloads the dashboard with the saved config; show it
    // straight away rather than wait for that.
    const next = { ...this._config };
    if ('groups' in patch) delete next.tiles;
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined) delete next[k];
      else next[k] = v;
    }
    this._config = next;
    if (done) this._toast(done);
    return true;
  }

  async _startEdit(key) {
    const target = await this._saveTarget();
    if (target.error) return this._toast(target.error);
    this._edit = { groups: JSON.parse(JSON.stringify(this._groups())), sel: key };
    this._goTab('start');
    this.shadowRoot.querySelector('.root').classList.add('editing');
    this._fillGroups();
    this._hubCog();
  }

  _endEdit() {
    this._edit = null;
    this.shadowRoot.querySelector('.root').classList.remove('editing');
    this._fillGroups();
    this._hubCog();
  }

  async _finishEdit(mode) {
    if (mode === 'cancel') return this._endEdit();
    const groups = mode === 'auto' ? null : this._edit.groups.filter((g) => g.tiles.length || g.name);
    const ok = await this._save(groups, mode === 'auto' ? 'Start is back to the automatic layout' : 'Start saved');
    if (ok) this._endEdit();
  }

  _specAt(key) {
    const [g, t] = key.split('.').map(Number);
    return [g, t];
  }

  _editAction(kind, key) {
    const e = this._edit;
    const [g, t] = this._specAt(key);
    const tiles = e.groups[g].tiles;
    if (kind === 'unpin') {
      tiles.splice(t, 1);
      e.sel = null;
    } else if (kind === 'resize') {
      const order = ['small', 'medium', 'wide', 'large'];
      const spec = tiles[t];
      spec.size = order[(order.indexOf(spec.size || 'medium') + 1) % order.length];
    }
    this._fillGroups();
  }

  // Dragging: whenever the pointer is over another tile, the dragged one
  // takes its place; over the empty end of a group, it goes last there.
  _dragTo(x, y) {
    const e = this._edit;
    if (!e || !e.sel) return;
    const under = this.shadowRoot.elementFromPoint(x, y);
    if (!under) return;
    const [g, t] = this._specAt(e.sel);
    const overTile = under.closest('.tile');
    let to;
    if (overTile && overTile.dataset.key !== e.sel) to = this._specAt(overTile.dataset.key);
    else if (!overTile && under.closest('.group')) {
      // Past a group's last tile (below it, or beside it on its row): last
      // there. The gutter between two tiles is not "past": crossing it on
      // the way to a tile must not throw the tile to the end.
      const group = under.closest('.group');
      const gi = Number(group.dataset.g);
      const tiles = group.querySelectorAll('.tile');
      const last = tiles.length ? tiles[tiles.length - 1].getBoundingClientRect() : null;
      const past = !last || y > last.bottom || (y >= last.top && x > last.right);
      if (past && (gi !== g || t !== e.groups[gi].tiles.length - 1)) to = [gi, e.groups[gi].tiles.length];
    }
    if (!to) return;
    const [spec] = e.groups[g].tiles.splice(t, 1);
    let [tg, tt] = to;
    tt = Math.min(tt, e.groups[tg].tiles.length);
    e.groups[tg].tiles.splice(tt, 0, spec);
    e.sel = `${tg}.${tt}`;
    this._fillGroups();
  }

  // Pin a thing from the list to the end of the first group.
  async _pin(entityId) {
    const groups = JSON.parse(JSON.stringify(this._groups()));
    if (!groups.length) groups.push({ name: '', tiles: [] });
    if (groups.some((g) => g.tiles.some((s) => s.entity === entityId))) return this._toast('Already on Start');
    groups[0].tiles.push({ entity: entityId, size: 'medium' });
    if (await this._save(groups, `${nameOf(this._hass, entityId)} pinned to Start`)) this._fillGroups();
  }

  _toast(text) {
    const el = this.shadowRoot.querySelector('.toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('on'), 3500);
  }

  // A Windows Phone context menu: a plain list of what you can do, over a dim page.
  _menu(title, items) {
    const under = this._overlay;
    this._overlay = { kind: 'menu', under };
    const div = document.createElement('div');
    div.className = 'overlay msg';
    div.innerHTML = `<div class="box menu" role="menu" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${items.map((it, i) => `<button role="menuitem" data-i="${i}">${esc(it.label)}</button>`).join('')}</div>`;
    this._layer().append(div);
    const finish = (i) => {
      div.remove();
      this._overlay = under;
      if (i !== null && items[i]) items[i].run();
    };
    div.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) finish(Number(b.dataset.i));
      else if (e.target === div) finish(null);
    });
    const first = div.querySelector('button');
    if (first) first.focus();
  }

  _listHold(row) {
    const hass = this._hass;
    const id = row.dataset.entity || (row.querySelector('ha-state-icon') && row.querySelector('ha-state-icon').dataset.entity);
    if (!id) return;
    const title = row.querySelector('.rname span').textContent;
    const items = [];
    if (this._canEdit()) items.push({ label: 'pin to start', run: () => this._pin(id) });
    if (row.dataset.device) items.push({ label: 'open', run: () => this._openApp({ kind: 'device', device: row.dataset.device }) });
    items.push({ label: 'details', run: () => this._moreInfo(id) });
    this._menu(title || nameOf(hass, id), items);
  }

  _act(action, id) {
    if (action === 'confirm') {
      const on = ON.includes(this._hass.states[id] && this._hass.states[id].state);
      return this._ask({
        title: `${on ? 'turn off' : 'turn on'} ${nameOf(this._hass, id)}?`,
        text: 'This looks like it runs part of the house, so Mosaic asks first.',
        yes: on ? 'turn off' : 'turn on',
        then: () => this._call(serviceFor(this._hass, 'toggle', id)),
      });
    }
    this._call(serviceFor(this._hass, action, id));
  }

  _call(svc) {
    if (!svc) return;
    this._hass.callService(...svc).catch((e) => this._ask({ title: "that didn't work", text: (e && e.message) || String(e), yes: 'ok', noCancel: true }));
  }

  _moreInfo(entityId, view) {
    const detail = view ? { entityId, view } : { entityId };
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail, bubbles: true, composed: true }));
  }

  _key(e) {
    if (e.key !== 'Escape') return;
    if (this._overlay && this._overlay.kind === 'planedit') this._peLeave();
    else if (this._overlay) this._close();
    else if (this._edit) this._endEdit();
    else this._unflip();
  }

  // --- the back of a tile -------------------------------------------------------

  _flip(t, back) {
    this._unflip(t);
    t.flipped = true;
    t.back = back;
    const el = t.el;
    const turn = () => {
      el.classList.add('flipped');
      this._paintBack(t);
    };
    this._turn(el, turn);
    this._armUnflip(t);
  }

  // Turned tiles go back by themselves after a while.
  _armUnflip(t) {
    clearTimeout(t.unflipTimer);
    t.unflipTimer = setTimeout(() => this._unflip(), 12000);
  }

  _unflip(except) {
    for (const t of this._tiles.values()) {
      if (!t.flipped || t === except) continue;
      t.flipped = false;
      clearTimeout(t.unflipTimer);
      this._turn(t.el, () => t.el.classList.remove('flipped'));
    }
  }

  // Over on the vertical axis (the live faces flip on the horizontal one).
  _turn(el, midway) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !el.animate) return midway();
    // Lifted a little, turned edge-on (darkening as it goes), then the other
    // side comes round: slow enough to read as a card turning over.
    el.style.zIndex = '3';
    el.animate([
      { transform: 'perspective(900px) rotateY(0deg) scale(1)', filter: 'brightness(1)' },
      { transform: 'perspective(900px) rotateY(90deg) scale(.92)', filter: 'brightness(.6)' },
    ], { duration: 260, easing: 'cubic-bezier(.55,0,1,.45)' }).finished.then(() => {
      midway();
      return el.animate([
        { transform: 'perspective(900px) rotateY(-90deg) scale(.92)', filter: 'brightness(.6)' },
        { transform: 'perspective(900px) rotateY(0deg) scale(1)', filter: 'brightness(1)' },
      ], { duration: 380, easing: 'cubic-bezier(.15,.85,.3,1)' }).finished;
    }).catch(() => midway()).finally(() => (el.style.zIndex = ''));
  }

  _paintBack(t) {
    const b = t.back;
    let box = t.el.querySelector('.tback');
    if (!box) {
      box = document.createElement('div');
      box.className = 'tback';
      t.el.append(box);
    }
    const iconFor = (c) => (c.entity ? `<ha-state-icon data-entity="${esc(c.entity)}"></ha-state-icon>` : `<ha-icon icon="${esc(c.icon)}"></ha-icon>`);
    let body = '';
    if (b.heat) body += this._heatHtml(b.heat, b.title, 'data-back="h:up"', 'data-back="h:down"');
    if (b.kind === 'room') {
      body += `<div class="chips">${b.chips.map((c, i) => `<button class="chip ${c.on ? 'on' : ''}" data-back="c:${i}" aria-label="${esc(c.label)}" aria-pressed="${!!c.on}">${iconFor(c)}<span>${esc(c.label)}</span></button>`).join('')}</div>`;
    } else {
      body += b.controls.map((c, i) => {
        if (c.kind === 'switch') return `<button class="toggle ${c.on ? 'on' : ''}" role="switch" aria-checked="${c.on}" aria-label="${esc(b.title)}" data-back="k:${i}"></button>`;
        if (c.kind === 'step') return `<div class="bstep"><button data-back="k:${i}:down" aria-label="less">&minus;</button><span>${esc(c.label)}</span><button data-back="k:${i}:up" aria-label="more">+</button></div>`;
        return `<div class="bbtns">${c.buttons.map((x, j) => `<button class="${x.on ? 'on' : ''}" data-back="k:${i}:${j}" aria-label="${esc(x.label)}"><ha-icon icon="${esc(x.icon)}"></ha-icon></button>`).join('')}</div>`;
      }).join('');
    }
    const html = `<div class="bhead"><span class="btitle">${esc(b.title)}</span><span class="bopen" aria-hidden="true">&#8599;</span></div>${b.sub ? `<div class="bsub">${esc(b.sub)}</div>` : ''}<div class="bbody">${body}</div>`;
    if (box.dataset.html === html) return;
    box.dataset.html = html;
    box.innerHTML = html;
    this._hydrate(box);
  }

  _backClick(t, e) {
    this._armUnflip(t);
    const b = t.back;
    const hit = e.target.closest('[data-back]');
    const call = (svc, asks, title) => {
      if (!asks) return this._call(svc);
      this._ask({ title: `${title}?`, text: 'This looks like it runs part of the house, so Mosaic asks first.', yes: title.split(' ')[0] === 'unlock' ? 'unlock' : 'yes', then: () => this._call(svc) });
    };
    if (!hit) {
      // Anywhere else on the back: further in.
      this._unflip();
      if (b.open.action === 'room') return this._openApp({ kind: 'room', area: b.open.area });
      return this._moreInfo(b.open.entity);
    }
    const [kind, i, j] = hit.dataset.back.split(':');
    if (kind === 'h') return this._stepHeat(t, i === 'up' ? 1 : -1);
    if (kind === 'c') {
      const c = b.chips[Number(i)];
      if (c.kind === 'more') {
        this._unflip();
        return this._openApp({ kind: 'room', area: b.area });
      }
      if (c.asks) return this._act('confirm', c.entity);
      return this._call(c.call);
    }
    const c = b.controls[Number(i)];
    if (c.kind === 'switch') return c.asks ? this._act('confirm', c.entity) : this._call(serviceFor(this._hass, 'toggle', c.entity));
    if (c.kind === 'step') return this._call(j === 'down' ? c.down : c.up);
    const x = c.buttons[Number(j)];
    return call(x.call, x.asks, `${x.label} ${b.title}`);
  }

  // A setpoint as a gauge with a step either side: on a tile's back and at the
  // top of a room's climate pivot. up/down: the attribute each button carries.
  _heatHtml(heatIn, title, up, down, cls = '') {
    const heat = this._heatShown(heatIn);
    // Under the setting: what the room reads, or a thermostat's mode; a
    // plain number has neither (its state is the setting itself).
    const small = heat.current !== null ? `${heat.current}${heat.unit} now` : /^(climate|water_heater)\./.test(heat.entity) ? heat.mode : '';
    // In a room's climate pivot: what the gauge sets, by name, and a tap on
    // either opens Home Assistant's dialog for it, as a row's does.
    const app = cls === 'pheat';
    const name = app ? `<button class="hname" data-more="${esc(heat.entity)}">${esc(nameOf(this._hass, heat.entity))}<small>${esc(heat.entity)}</small></button>` : '';
    return `${name}<div class="bheat${cls ? ` ${cls}` : ''}"><div class="bgauge"${app ? ` data-more="${esc(heat.entity)}" role="button" tabindex="0" aria-label="${esc(nameOf(this._hass, heat.entity))}: details"` : ''}>${gaugeSvg({ value: heat.current, target: heat.target, min: heat.min, max: heat.max, big: `${heat.target}${heat.unit}`, small, state: heat.heating ? 'heating' : '', label: `${title}: set to ${heat.target}${heat.unit}` })}</div>`
      + `<div class="hsteps"><button ${up} aria-label="warmer">+</button><button ${down} aria-label="cooler">&minus;</button></div></div>`;
  }

  // The heating a room (or a device) app shows at the top of its climate pivot.
  _appHeat(o, parts) {
    const hass = this._hass;
    let id = null;
    let reading = null;
    if (o.kind === 'room') {
      id = heatingOf(hass, o.area, this._config.rooms);
      const area = hass.areas && hass.areas[o.area];
      reading = area ? areaClimate(hass, area).temp : null;
    } else id = parts.ids.find((x) => HEAT_DOMAINS.includes(domainOf(x)));
    return id ? heatControl(hass, id, reading) : null;
  }

  // The app's pivots; a room with heating always has a climate one for it.
  _appPivots(o, parts) {
    const pivots = pivotsFor(this._hass, parts.ids);
    if (this._appHeat(o, parts) && !pivots.some(([p]) => p === 'climate')) pivots.push(['climate', []]);
    return pivots;
  }

  // A setpoint being changed: shown at once, sent once the taps stop, so five
  // quick taps are five steps and one call (not five calls from a stale value).
  _heatShown(heat) {
    const p = this._pendingHeat && this._pendingHeat.get(heat.entity);
    if (!p) return heat;
    // Home Assistant has caught up, or gave up: show what it says again.
    if (p.target === heat.target || Date.now() - p.at > 8000) {
      this._pendingHeat.delete(heat.entity);
      return heat;
    }
    return { ...heat, target: p.target };
  }

  _stepHeat(t, dir) {
    if (!t.back || !t.back.heat) return;
    this._stepHeatOn(t.back.heat, t.back.title, () => this._paintBack(t), dir);
  }

  _stepHeatOn(heat, title, repaint, dir) {
    if (!heat) return;
    // Something that runs part of the house asks once, then steps freely
    // while you are at it.
    this._heatOk = this._heatOk || new Map();
    if (heat.asks && !(Date.now() - (this._heatOk.get(heat.entity) || 0) < 5 * 60000)) {
      return this._ask({ title: `Change ${title}?`, text: `${nameOf(this._hass, heat.entity)} looks like it runs part of the house, so Mosaic asks before changing its setting.`, yes: 'change it', then: () => {
        this._heatOk.set(heat.entity, Date.now());
        this._stepHeatOn(heat, title, repaint, dir);
      } });
    }
    this._pendingHeat = this._pendingHeat || new Map();
    const shown = this._heatShown(heat);
    const target = +Math.min(heat.max, Math.max(heat.min, shown.target + dir * heat.step)).toFixed(2);
    const p = { target, at: Date.now(), timer: null };
    const prev = this._pendingHeat.get(heat.entity);
    if (prev) clearTimeout(prev.timer);
    p.timer = setTimeout(() => {
      const [domain, service, data] = heat.up;
      const key = Object.keys(data).find((k) => k !== 'entity_id');
      this._call([domain, service, { ...data, [key]: target }]);
    }, 550);
    this._pendingHeat.set(heat.entity, p);
    repaint();
  }

  // --- overlays --------------------------------------------------------------

  _layer() {
    return this.shadowRoot.querySelector('.layer');
  }

  _close() {
    if (this._voice) this._voice.cancel();
    // A heating plan held the forecast; the clock holds its own.
    if (this._tab !== 'clock' && this._clockForecast) this._clockForecast(false);
    const prev = this._overlay && this._overlay.under;
    this._overlay = null;
    this._layer().innerHTML = '';
    if (prev) {
      // A question asked from inside a room goes back to the room.
      if (prev.kind === 'room' || prev.kind === 'device') this._openApp(prev);
      else if (prev.kind === 'assist') this._openAssist();
      else if (prev.kind === 'settings') this._goTab('settings', prev.pivot);
      else if (prev.kind === 'integration') this._openIntegration(prev.domain, prev.under || null);
      else if (prev.kind === 'rooms') this._openRooms(null, prev.under || null);
    }
    this._syncUrl();
  }

  _ask({ title, text, yes, then, noCancel }) {
    const under = this._overlay && this._overlay.kind !== 'msg' ? this._overlay : null;
    this._overlay = { kind: 'msg', under };
    const layer = this._layer();
    const div = document.createElement('div');
    div.className = 'overlay msg';
    div.innerHTML = `<div class="box" role="alertdialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="btns"><button class="yes">${esc(yes)}</button>${noCancel ? '' : '<button class="no">cancel</button>'}</div></div>`;
    // The question sits over whatever was open, without closing it.
    layer.append(div);
    const finish = (ok) => {
      div.remove();
      this._overlay = under;
      if (ok && then) then();
    };
    div.querySelector('.yes').addEventListener('click', () => finish(true));
    const no = div.querySelector('.no');
    if (no) no.addEventListener('click', () => finish(false));
    div.addEventListener('click', (e) => {
      if (e.target === div) finish(false);
    });
    div.querySelector('.yes').focus();
  }

  // A room or a device, opened like a Windows Phone app: its title small at
  // the top, pivots underneath, one swipeable page per pivot.
  // In the page's own order, without what it hides (all: with it, as
  // settings mode shows them; see pagesettings.js).
  _appParts(spec, all = false) {
    const hass = this._hass;
    const mine = (ids) => arrange(ids, this._pageConf(spec), all || this._settOn(spec));
    if (spec.kind === 'room') {
      const area = hass.areas && hass.areas[spec.area];
      return area && { title: area.name, within: area, ids: mine(entitiesByArea(hass).get(spec.area) || []) };
    }
    const dev = hass.devices && hass.devices[spec.device];
    if (!dev) return null;
    const row = deviceList(hass).flatMap(([, rows]) => rows).find((r) => r.device === spec.device);
    const sub = [dev.manufacturer, dev.model].filter(Boolean).join(' ');
    return { title: deviceName(dev), within: dev, ids: mine(row ? row.ids : []), sub };
  }

  _openApp(spec) {
    const parts = this._appParts(spec);
    if (!parts) return;
    // Where back goes: settings, or the integration this device was opened from.
    const prev = this._overlay;
    const under = spec.under !== undefined ? spec.under
      : prev && (prev.kind === 'settings' || prev.kind === 'integration') ? { ...prev, under: undefined, pivot: prev.kind === 'settings' ? 'devices' : prev.pivot }
      : null;
    this._overlay = { kind: spec.kind, area: spec.area, device: spec.device, under };
    const pivots = this._appPivots(this._overlay, parts);
    if ((spec.kind === 'device' || spec.kind === 'room') && this._canManage()) {
      this._ensureStore();
      pivots.push(['settings', []]);
    }
    const layer = this._layer();
    // Settings mode stays on for the page it was turned on for.
    if (this._sett && this._sett !== this._settKey(this._overlay)) this._sett = null;
    layer.innerHTML = `<div class="overlay app ${this.shadowRoot.querySelector('.root').classList.contains('desk') ? 'wideapp' : ''}${this._settOn() ? ' sett' : ''}" role="dialog" aria-label="${esc(parts.title)}">
      <div class="apptitle"><button class="back" aria-label="back">&larr;</button><span>${esc(parts.title)}${parts.sub ? `<small>${esc(parts.sub)}</small>` : ''}</span>${this._settButton(this._overlay)}</div>
      <div class="pivots" role="tablist">${pivots.map(([p], i) => `<button role="tab" data-i="${i}" class="${i ? '' : 'on'}">${esc(p)}</button>`).join('')}</div>
      <div class="ppages">${pivots.map(([p], i) => `<div class="ppage" data-i="${i}" data-pivot="${esc(p)}"></div>`).join('') || '<div class="ppage"><div class="empty">nothing here yet</div></div>'}</div>
      <div class="art" aria-hidden="true"></div>
    </div>`;
    const app = layer.firstElementChild;
    app.querySelector('.back').addEventListener('click', () => this._close());
    const cog = app.querySelector('.appcog');
    if (cog) cog.addEventListener('click', () => this._settToggle());
    const pages = app.querySelector('.ppages');
    // Holding a row (an admin) turns settings mode on; in it, a row's handle drags it.
    if (this._canEdit()) this._wireHold(pages, '.ppage .row[data-entity]', () => this._settOn() || this._settToggle(true));
    pages.addEventListener('pointerdown', (e) => {
      const page = e.target.closest('.ppage');
      if (page) this._settDown(e, page);
    });
    const heads = [...app.querySelectorAll('.pivots button')];
    heads.forEach((b) => b.addEventListener('click', () => pages.scrollTo({ left: pages.children[b.dataset.i].offsetLeft - pages.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' })));
    pages.addEventListener('scroll', () => {
      const i = Math.round(pages.scrollLeft / Math.max(1, pages.children[0].clientWidth));
      heads.forEach((b, j) => b.classList.toggle('on', j === i));
      if (heads[i]) heads[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const was = this._appPivot;
      this._appPivot = pivots[i] ? pivots[i][0] : null;
      if (was !== this._appPivot) this._syncUrl();
    });
    // Start on the pivot asked for (the one the last room was on, say), if
    // this room has it.
    const startAt = Math.max(0, pivots.findIndex(([p]) => p === spec.pivot));
    this._appPivot = pivots[startAt] ? pivots[startAt][0] : null;
    if (startAt) {
      heads.forEach((b, j) => b.classList.toggle('on', j === startAt));
      requestAnimationFrame(() => pages.scrollTo({ left: pages.children[startAt].offsetLeft - pages.offsetLeft, behavior: 'auto' }));
    }
    pages.addEventListener('click', async (e) => {
      if (this._suppressClick) {
        this._suppressClick = false;
        return;
      }
      if (e.target.closest('.ppage[data-pivot="settings"]')) {
        await this._deviceSettingsEvent(e);
        return;
      }
      if (this._settOn() && (await this._settClick(e))) return;
      this._roomClick(e);
    });
    pages.addEventListener('change', (e) => {
      if (e.target.closest('.ppage[data-pivot="settings"]')) this._deviceSettingsEvent(e);
    });
    pages.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('fname')) e.target.blur();
    });
    this._renderApp();
    this._paintArt();
    this._syncUrl();
  }

  _renderApp() {
    const o = this._overlay;
    const app = this._layer().querySelector('.app');
    if (!o || !app) return;
    const parts = this._appParts(o);
    if (!parts) return;
    const pivots = this._appPivots(o, parts);
    const heat = this._appHeat(o, parts);
    for (const page of app.querySelectorAll('.ppage[data-pivot]')) {
      let html;
      if (page.dataset.pivot === 'settings') {
        // Never redraw under someone typing a name.
        if (page.contains(this.shadowRoot.activeElement)) continue;
        html = o.kind === 'room' ? this._roomSettingsHtml(o.area) : this._deviceSettingsHtml(o.device);
      } else {
        const ids = (pivots.find(([p]) => p === page.dataset.pivot) || [null, []])[1];
        // Never redraw under a finger setting the plan.
        if (this._hpDrag && page.contains(this._hpDrag.el)) continue;
        html = (page.dataset.pivot === 'climate' && heat ? this._heatHtml(heat, parts.title, 'data-heatstep="up"', 'data-heatstep="down"', 'pheat') + this._hpHtml(heat, o.kind === 'room' ? o.area : '') : '')
          + ids.map((id) => this._roomRow(id, parts.within)).join('');
      }
      if (page.dataset.html === html) continue;
      page.dataset.html = html;
      page.innerHTML = html;
      this._hydrate(page);
    }
    this._fillHeatPlans(app);
    refreshCams(app, this._hass);
  }

  _roomRow(id, within) {
    const hass = this._hass;
    if (this._settOn()) return this._settRow(id, shortName(hass, id, within), (this._pageConf(this._overlay).hide || []).includes(id));
    const st = hass.states[id];
    const d = domainOf(id);
    const on = ON.includes(st.state);
    const action = tapAction(hass, id).action;
    let control = '';
    if (action === 'play_pause') control = `<button class="play" data-act="play_pause" aria-label="play or pause">${st.state === 'playing' ? '&#10074;&#10074;' : '&#9654;'}</button>`;
    else if (canToggle(hass, id)) control = `<button class="toggle ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(nameOf(hass, id))}" data-act="${action}"></button>`;
    else if (action === 'run') control = `<button class="play" data-act="run" aria-label="run">&#9654;</button>`;
    // A camera: a box of a fixed shape that refreshCams fills and fades the
    // next still into, so nothing below it moves. Its url is not in here, so
    // a new still (or a new token) does not redraw the page. Tap: live view.
    const pic = d === 'camera' && st.state !== 'unavailable' ? `<button class="rcam" data-cam="${esc(id)}" data-more="${esc(id)}" aria-label="${esc(nameOf(hass, id))}: live view" style="aspect-ratio:${shapeOf(id)}"></button>` : '';
    let sub = stateText(hass, id);
    if (d === 'light' && on && st.attributes.brightness) sub += ` · ${Math.round((st.attributes.brightness / 255) * 100)}%`;
    if (d === 'media_player' && st.attributes.media_title) sub += ` · ${st.attributes.media_title}`;
    return `${pic}<div class="row" data-entity="${esc(id)}"><span class="rname"><span>${esc(shortName(hass, id, within))}</span><small>${esc(sub)}</small></span>${control}</div>`;
  }

  _roomClick(e) {
    const step = e.target.closest('[data-heatstep]');
    if (step && this._overlay) {
      const parts = this._appParts(this._overlay);
      const heat = parts && this._appHeat(this._overlay, parts);
      if (heat) this._stepHeatOn(heat, parts.title, () => this._renderApp(), step.dataset.heatstep === 'up' ? 1 : -1);
      return;
    }
    const cam = e.target.closest('[data-more]');
    if (cam) {
      this._moreInfo(cam.dataset.more);
      return;
    }
    const row = e.target.closest('.row');
    if (!row) return;
    const id = row.dataset.entity;
    const btn = e.target.closest('[data-act]');
    if (btn) this._act(btn.dataset.act, id);
    else this._moreInfo(id);
  }

  _listMode() {
    try {
      const m = localStorage.getItem('mosaic.list');
      if (m === 'devices' || m === 'entities') return m;
    } catch (e) {
      /* private window: fall back to the card's setting */
    }
    return this._config.list === 'entities' ? 'entities' : 'devices';
  }

  _setListMode(mode, remember = true) {
    this._mode = mode;
    if (remember) {
      try {
        localStorage.setItem('mosaic.list', mode);
      } catch (e) {
        /* fine: it just won't be remembered */
      }
    }
    for (const b of this.shadowRoot.querySelectorAll('.listmodes button')) {
      b.classList.toggle('on', b.dataset.mode === mode);
      b.setAttribute('aria-selected', String(b.dataset.mode === mode));
    }
    this._listRows = null;
    this._renderList();
  }

  _listGroups() {
    return this._mode === 'entities' ? allList(this._hass, this._filter) : deviceList(this._hass, this._filter);
  }

  _listRow(r) {
    const hass = this._hass;
    const st = hass.states[r.id];
    const off = st && ON.includes(st.state) ? '' : 'off';
    if (r.kind === 'device') {
      const more = r.ids.length > 1 ? `${r.ids.length} things` : '';
      const sub = [r.area, stateText(hass, r.id), more].filter(Boolean).join(' · ');
      const action = tapAction(hass, r.id).action;
      const control = canToggle(hass, r.id) && action !== 'play_pause'
        ? `<button class="toggle ${off ? '' : 'on'}" role="switch" aria-checked="${!off}" aria-label="${esc(r.name)}" data-act="${action}" data-entity="${esc(r.id)}"></button>` : '';
      return `<div class="row${rangeStyle(st)}" data-device="${esc(r.device)}"><span class="ricon ${off}"><ha-state-icon data-entity="${esc(r.id)}"></ha-state-icon></span><span class="rname"><span>${esc(r.name)}</span><small>${esc(sub)}</small></span>${control}</div>`;
    }
    const sub = [r.area, stateText(hass, r.id)].filter(Boolean).join(' · ');
    return `<div class="row${rangeStyle(st)}" data-entity="${esc(r.id)}"><span class="ricon ${off}"><ha-state-icon data-entity="${esc(r.id)}"></ha-state-icon></span><span class="rname"><span>${esc(r.name)}</span><small>${esc(sub)}</small></span></div>`;
  }

  // Rows are keyed, so a sensor ticking over repaints its own row and nothing
  // else; only a change in what is listed rebuilds the lot.
  _renderList() {
    const body = this.shadowRoot.querySelector('.listbody');
    if (!body || !this._hass) return;
    if (!this._listVisible && this._listRows) return;
    const groups = this._listGroups();
    const items = [];
    for (const [l, rows] of groups) {
      items.push({ key: `L:${l}`, html: `<button class="letter" data-letter="${esc(l)}" aria-label="jump to a letter">${esc(l)}</button>` });
      for (const r of rows) items.push({ key: r.key, html: this._listRow(r), id: r.id });
    }
    const q = this._filter.trim();
    if (q && this._config.assistant !== false && this._agent) {
      items.push({ key: `ask:${q}`, html: `<div class="row askrow" data-ask="${esc(q)}"><span class="ricon">${ringSvg()}</span><span class="rname"><span>ask ${esc(this._agent.name)}</span><small>"${esc(q)}"</small></span></div>` });
    } else if (!groups.length) items.push({ key: 'empty', html: '<div class="empty">nothing by that name</div>' });
    const prev = this._listRows;
    const sameKeys = prev && prev.length === items.length && prev.every((p, i) => p.key === items[i].key);
    // Still adding the last build a slice at a time: patch when it is in.
    if (sameKeys && this._listBuilding) return;
    if (!sameKeys) {
      // A few hundred rows go in at once; thousands go in in slices, the
      // first ones straight away, the rest while the dots run.
      const token = (this._listToken = {});
      const FIRST = 120;
      const SLICE = 400;
      body.innerHTML = items.slice(0, FIRST).map((it) => it.html).join('');
      items.slice(0, FIRST).forEach((it, i) => (it.el = body.children[i]));
      this._hydrateLazy(body);
      const page = body.closest('.page');
      this._listBuilding = items.length > FIRST;
      if (items.length > FIRST) {
        this._waiting(page, true);
        let at = FIRST;
        const more = () => {
          if (token !== this._listToken) return;
          const part = items.slice(at, at + SLICE);
          const tmp = document.createElement('div');
          tmp.innerHTML = part.map((it) => it.html).join('');
          const start = body.children.length;
          body.append(...tmp.childNodes);
          part.forEach((it, i) => (it.el = body.children[start + i]));
          this._hydrateLazy(body);
          at += SLICE;
          if (at < items.length) (window.requestIdleCallback || ((f) => setTimeout(f, 16)))(more);
          else {
            this._listBuilding = false;
            this._waiting(page, false);
          }
        };
        (window.requestIdleCallback || ((f) => setTimeout(f, 16)))(more);
      }
    } else {
      items.forEach((it, i) => {
        it.el = prev[i].el;
        if (!it.el) return; // still being added, a slice at a time
        // The icon can change with the state: only near the screen.
        const freshIcon = () => {
          if (!it.id || prev[i].state === this._hass.states[it.id]) return;
          const ic = it.el.querySelector('ha-state-icon');
          if (ic && ic.dataset.live) {
            ic.hass = this._hass;
            ic.stateObj = this._hass.states[it.id];
          }
        };
        if (prev[i].html === it.html) return freshIcon();
        // Words changed: swap only the parts that did, so the icon (which
        // would draw blank and come back) stays put and doesn't flash.
        if (patchRow(it.el, prev[i].html, it.html)) {
          freshIcon();
          this._hydrateLazy(it.el);
          return;
        }
        const tmp = document.createElement('div');
        tmp.innerHTML = it.html;
        const fresh = tmp.firstElementChild;
        it.el.replaceWith(fresh);
        it.el = fresh;
        this._hydrateLazy(fresh.parentNode || body);
      });
    }
    for (const it of items) it.state = it.id ? this._hass.states[it.id] : null;
    this._listRows = items;
  }

  _listClick(e) {
    if (this._suppressClick) {
      this._suppressClick = false;
      return;
    }
    const letter = e.target.closest('.letter');
    if (letter) return this._openJump();
    const ask = e.target.closest('[data-ask]');
    if (ask) return this._openAssist(ask.dataset.ask);
    const btn = e.target.closest('[data-act]');
    if (btn) return this._act(btn.dataset.act, btn.dataset.entity);
    const row = e.target.closest('.row');
    if (!row) return;
    if (row.dataset.device) this._openApp({ kind: 'device', device: row.dataset.device });
    else this._moreInfo(row.dataset.entity);
  }

  // The jump list: every letter, the ones with nothing under them greyed out.
  // have: the letters with something under them; scope: where their headings are.
  _openJump(have = new Set(this._listGroups().map(([l]) => l)), scope = this.shadowRoot.querySelector('.listbody')) {
    const under = this._overlay;
    this._overlay = { kind: 'jump', under };
    const letters = ['#', ...alphabet(langOf(this._hass))];
    const jump = document.createElement('div');
    jump.className = 'overlay jump';
    jump.setAttribute('role', 'dialog');
    jump.setAttribute('aria-label', 'jump to a letter');
    jump.innerHTML = `<div class="letters">${letters.map((l) => `<button data-l="${l}" ${have.has(l) ? '' : 'disabled'}>${l}</button>`).join('')}</div>`;
    this._layer().append(jump);
    jump.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      jump.remove();
      this._overlay = under;
      if (!b) return;
      const target = scope && scope.querySelector(`.letter[data-letter="${CSS.escape(b.dataset.l)}"]`);
      if (target) target.scrollIntoView({ block: 'start' });
    });
    const first = jump.querySelector('button:not([disabled])');
    if (first) first.focus();
  }

  _openAssist(prefill) {
    if (this._config.assistant === false) return;
    this._overlay = { kind: 'assist' };
    const name = (this._agent && this._agent.name) || 'Assist';
    this._layer().innerHTML = `<div class="overlay assist" role="dialog" aria-label="${esc(name)}">
      <div class="apptitle"><button class="back" aria-label="back">&larr;</button>${esc(name)}</div>
      <div class="talk" aria-live="polite"></div>
      <form class="askbar"><input type="text" enterkeyhint="send" autocomplete="off" placeholder="ask me anything" aria-label="ask ${esc(name)}">${this._agent && this._agent.listens && canListen() ? `<button type="button" class="mic" aria-label="speak to ${esc(name)}" aria-pressed="false">${MIC}</button>` : ''}<button type="submit" aria-label="send">&rarr;</button></form>
    </div>`;
    const ov = this._layer().firstElementChild;
    ov.querySelector('.back').addEventListener('click', () => this._close());
    const input = ov.querySelector('input');
    ov.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || this._conv.busy) return;
      input.value = '';
      this._send(text);
    });
    const mic = ov.querySelector('.mic');
    if (mic) mic.addEventListener('click', () => (this._voice ? this._voice.stop() : this._listen()));
    this._renderTalk();
    if (prefill) this._send(prefill);
    else input.focus();
  }

  // A spoken question: Assist hears it, answers it, and says the answer.
  _listen() {
    const conv = this._conv;
    const voice = new VoiceRun(this._hass, {
      pipeline: this._agent.pipelineId,
      conversationId: conv.id,
      speak: this._agent.speaks,
      on: {
        state: (s) => {
          this._voiceState = s;
          this._renderTalk();
        },
        heard: (text) => {
          conv.turns.push({ who: 'me', text });
          this._renderTalk();
        },
        reply: (text, id) => {
          conv.id = id || conv.id;
          conv.turns.push({ who: 'it', text });
          this._renderTalk();
          this._refresh();
        },
        error: (text) => {
          conv.turns.push({ who: 'it', text, error: true });
          this._renderTalk();
        },
        done: () => {
          if (this._voice === voice) this._voice = null;
          this._renderTalk();
        },
      },
    });
    this._voice = voice;
    voice.start();
  }

  async _send(text) {
    const pending = this._conv.ask(this._hass, this._agent || { agentId: null }, text);
    this._renderTalk();
    await pending;
    this._renderTalk();
    this._refresh(); // the assistant tile shows the last answer on its back
  }

  _renderTalk() {
    const talk = this._layer().querySelector('.assist .talk');
    if (!talk) return;
    const name = (this._agent && this._agent.name) || 'Assist';
    const v = this._voice ? this._voiceState : 'idle';
    const busy = this._conv.busy || v === 'thinking';
    const ring = v === 'listening' ? 'listening' : busy ? 'thinking' : '';
    const hello = v === 'listening' ? 'Listening…' : this._conv.turns.length ? '' : 'What can I do for you?';
    const hero = `<div class="hero">${ringSvg(ring)}${hello ? `<div class="hello">${hello}</div>` : ''}</div>`;
    const mic = this._layer().querySelector('.assist .mic');
    if (mic) {
      mic.classList.toggle('on', v === 'listening');
      mic.setAttribute('aria-pressed', String(v === 'listening'));
    }
    talk.innerHTML = hero + this._conv.turns.map((t) => `<div class="turn ${t.who} ${t.error ? 'err' : ''}">${esc(t.text)}</div>`).join('') + (busy ? `<div class="turn it" aria-label="${esc(name)} is thinking">…</div>` : '');
    talk.scrollTop = talk.scrollHeight;
  }
}

Object.assign(MosaicStart.prototype, settingsMethods, artMethods, planEditMethods, calendarMethods, energyMethods, clockMethods, heatPlanMethods, pageSettingsMethods, tabSettingsMethods);

class MosaicStrategy extends HTMLElement {
  // The same settings for a whole Mosaic dashboard ("Edit dashboard").
  static async getConfigElement() {
    return document.createElement('mosaic-start-editor');
  }

  // Home Assistant 2026.12 makes a strategy's dashboard again whenever the
  // areas, devices or entities change, unless the strategy says not to.
  // Mosaic's comes from its options alone (the card reads the registries
  // itself, live), and making it again throws the card away: a room, a
  // settings page or an integration being added, gone mid-way.
  static shouldRegenerate() {
    return false;
  }

  // strategy: { type: custom:mosaic, accent: ..., ... } -> one Start screen.
  static async generate(config) {
    const { type, ...card } = config || {};
    return {
      title: 'Start',
      views: [{ title: 'Start', path: 'start', icon: 'mdi:view-grid', type: 'panel', cards: [{ type: 'custom:mosaic-start', ...card }] }],
    };
  }
}

if (!customElements.get('mosaic-start')) {
  customElements.define('mosaic-start', MosaicStart);
  customElements.define('ll-strategy-dashboard-mosaic', MosaicStrategy);
  customElements.define('mosaic-start-editor', MosaicStartEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'mosaic-start', name: 'Mosaic Start', description: 'A live-tile Start screen for the whole home, after Windows Phone.', preview: false });
  window.customStrategies = window.customStrategies || [];
  window.customStrategies.push({ type: 'mosaic', strategyType: 'dashboard', name: 'Mosaic', description: 'A live-tile Start screen, laid out from your rooms.' });
  console.info(`%c MOSAIC %c ${VERSION} `, `background:${ACCENTS.cobalt};color:#fff`, 'background:#000;color:#fff');
}
