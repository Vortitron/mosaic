// Settings mode for a page (a room or a device opened as an app): the cog in
// its title, or holding a row, shows each thing's entity id (tap to copy),
// a handle to drag it up or down, and a switch to hide it from the page.
// The order and what is hidden are kept in the dashboard: a room's under
// rooms.<area> (order, hide), a device's under device_pages.<device id>.
// Admins only, as the rest of the dashboard's settings are.

import { mdiCog, mdiDragVertical, mdiEye, mdiEyeOff } from '@mdi/js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// Ids in the page's order (ones not in it keep theirs, after), the hidden
// left out unless `all`.
export function arrange(ids, conf, all = false) {
  const order = (conf && conf.order) || [];
  const hide = new Set((conf && conf.hide) || []);
  const at = new Map(order.map((id, i) => [id, i]));
  const sorted = ids.map((id, i) => [id, i]).sort(([x, i], [y, j]) => (at.has(x) ? at.get(x) : order.length + i) - (at.has(y) ? at.get(y) : order.length + j)).map(([id]) => id);
  return all ? sorted : sorted.filter((id) => !hide.has(id));
}

// The page's whole order after one pivot's rows were rearranged: the ids
// that pivot shows take the places they had, in their new order.
export function reorder(all, shown) {
  const set = new Set(shown);
  const queue = [...shown];
  return all.map((id) => (set.has(id) ? queue.shift() : id));
}

export const pageSettingsMethods = {
  // Which page a settings key belongs to: "room:kitchen", "device:abc".
  _settKey(o) {
    return o && (o.kind === 'room' ? `room:${o.area}` : o.kind === 'device' ? `device:${o.device}` : null);
  },

  _settOn(o = this._overlay) {
    return !!this._sett && this._sett === this._settKey(o);
  },

  _pageConf(o) {
    if (!o) return {};
    if (o.kind === 'room') return (this._config.rooms && this._config.rooms[o.area]) || {};
    if (o.kind === 'device') return (this._config.device_pages && this._config.device_pages[o.device]) || {};
    return {};
  },

  async _savePageConf(o, conf) {
    const key = o.kind === 'room' ? 'rooms' : 'device_pages';
    const id = o.kind === 'room' ? o.area : o.device;
    const all = { ...(this._config[key] || {}) };
    const next = { ...(all[id] || {}), ...conf };
    for (const k of Object.keys(next)) if (next[k] === null || (Array.isArray(next[k]) && !next[k].length)) delete next[k];
    if (Object.keys(next).length) all[id] = next;
    else delete all[id];
    return this._saveConfig({ [key]: Object.keys(all).length ? all : null });
  },

  // The cog in an app's title (admins).
  _settButton(o) {
    if (!this._canEdit() || !this._settKey(o)) return '';
    const on = this._settOn(o);
    return `<button class="appcog${on ? ' on' : ''}" data-appcog="" aria-label="settings mode" aria-pressed="${on}">${svg(mdiCog)}</button>`;
  },

  _settToggle(on = !this._settOn()) {
    this._sett = on ? this._settKey(this._overlay) : null;
    const app = this._layer().querySelector('.overlay.app');
    if (app) {
      app.classList.toggle('sett', on);
      const b = app.querySelector('.appcog');
      if (b) {
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      }
      for (const page of app.querySelectorAll('.ppage')) page.dataset.html = '';
    }
    this._renderApp();
  },

  // A row as settings mode shows it: a handle, the name and its entity id,
  // and whether it shows on the page.
  // A part of a page that isn't one entity (an energy tile) shows the ids
  // it reads, a few at most.
  _settRow(id, name, hidden, ids = [id]) {
    const more = ids.length > 3 ? `<small class="eidmore">and ${ids.length - 3} more</small>` : '';
    return `<div class="row settrow${hidden ? ' dim' : ''}" data-entity="${esc(id)}"><span class="grip" aria-label="drag to move">${svg(mdiDragVertical)}</span>`
      + `<span class="rname"><span>${esc(name)}</span>${ids.slice(0, 3).map((x) => `<button class="eid" data-copy="${esc(x)}" aria-label="copy ${esc(x)}">${esc(x)}</button>`).join('')}${more}</span>`
      + `<button class="eye${hidden ? '' : ' on'}" aria-pressed="${!hidden}" aria-label="${hidden ? 'hidden here: show it' : 'shown here: hide it'}" data-shown="${esc(id)}">${svg(hidden ? mdiEyeOff : mdiEye)}</button></div>`;
  },

  async _copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // An insecure page (http on the home network): the old way.
      const ta = document.createElement('textarea');
      ta.value = text;
      this.shadowRoot.append(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch (err) {
        /* shown, at least */
      }
      ta.remove();
    }
    this._toast(`Copied ${text}`);
  },

  // A click in settings mode: copy an id, show or hide a row. True if done.
  // `flip` saves a row shown or hidden (an app page's by default).
  async _settClick(e, flip = null) {
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      this._copy(copy.dataset.copy);
      return true;
    }
    const shown = e.target.closest('[data-shown]');
    if (shown) {
      const id = shown.dataset.shown;
      if (flip) {
        flip(id);
        return true;
      }
      const o = this._overlay;
      const hide = new Set(this._pageConf(o).hide || []);
      if (hide.has(id)) hide.delete(id);
      else hide.add(id);
      if (await this._savePageConf(o, { hide: [...hide] })) this._renderApp();
      return true;
    }
    return !!e.target.closest('.grip');
  },

  // Dragging a row by its handle: it moves with the finger, the others make
  // way, and the new order is saved when it is let go.
  // `moved` is given the rows' new order (an app page's is saved by default).
  _settDown(e, page, moved = null) {
    const grip = e.target.closest('.grip');
    if (!grip || (!moved && !this._settOn())) return;
    const row = grip.closest('.row');
    e.preventDefault();
    // Held by the list, not the handle: the row is taken out and put back
    // as it moves, which would let go of a pointer held by its handle.
    try {
      page.setPointerCapture(e.pointerId);
    } catch (err) {
      /* a synthetic pointer */
    }
    row.classList.add('dragging');
    const move = (ev) => {
      const rows = [...page.querySelectorAll('.row.settrow')].filter((r) => r !== row);
      const after = rows.find((r) => {
        const b = r.getBoundingClientRect();
        return ev.clientY < b.top + b.height / 2;
      });
      if (after) {
        if (after.previousElementSibling !== row) after.before(row);
      } else if (rows.length && rows[rows.length - 1].nextElementSibling !== row) rows[rows.length - 1].after(row);
    };
    const up = async () => {
      page.removeEventListener('pointermove', move);
      page.removeEventListener('pointerup', up);
      page.removeEventListener('pointercancel', up);
      row.classList.remove('dragging');
      if (moved) {
        moved([...page.querySelectorAll('.row.settrow')].map((r) => r.dataset.entity));
        return;
      }
      const o = this._overlay;
      const parts = this._appParts(o, true);
      const shown = [...page.querySelectorAll('.row.settrow')].map((r) => r.dataset.entity);
      const order = reorder(parts.ids, shown);
      if (order.join() === parts.ids.join()) return;
      page.dataset.html = '';
      if (await this._savePageConf(o, { order })) this._renderApp();
    };
    page.addEventListener('pointermove', move);
    page.addEventListener('pointerup', up);
    page.addEventListener('pointercancel', up);
  },
};
