// Where the viewer is, in the address after a #, so a reload (or a link
// kept from it) opens there again: #mosaic=clock, #mosaic=start/room/kitchen/climate,
// #mosaic=settings/device/<id>.
const URL_KEY = 'mosaic';
export function uiToHash(state) {
  const parts = [state.tab || 'start'];
  if (state.app) {
    parts.push(state.app.kind, state.app.kind === 'room' ? state.app.area : state.app.device);
    if (state.app.pivot) parts.push(state.app.pivot);
  }
  return `#${URL_KEY}=${parts.map((p) => encodeURIComponent(p || '')).join('/')}`;
}
export function uiFromHash(hash) {
  const m = new RegExp(`^#${URL_KEY}=(.+)$`).exec(hash || '');
  if (!m) return null;
  const [tab, kind, id, pivot] = m[1].split('/').map((p) => decodeURIComponent(p));
  const app = (kind === 'room' || kind === 'device') && id ? { kind, [kind === 'room' ? 'area' : 'device']: id, pivot: pivot || null } : null;
  return { tab: tab || 'start', app };
}

