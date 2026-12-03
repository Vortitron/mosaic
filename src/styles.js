// Looks: Metro typography (big light lowercase, semilight body), square
// tiles in one accent colour, black or white behind them, no rounded corners.

export const FONT = '"Segoe UI", "Mosaic Selawik", system-ui, sans-serif';

export const CSS = `
:host {
  display: block;
  --gap: 5px;
  --pad: 12px;
  --bg: #000; --fg: #fff; --fg2: #9a9a9a; --chrome: #1f1f1f; --line: #333;
  /* the accent as text: lighter on black, darker on white, so it stays readable */
  --accent2: color-mix(in srgb, var(--accent) 62%, #fff);
  font-family: ${FONT};
  font-weight: 350;
  color: var(--fg);
  background: var(--bg);
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
}
:host(.light) { --bg: #fff; --fg: #000; --fg2: #666; --chrome: #e6e6e6; --line: #ccc; --accent2: color-mix(in srgb, var(--accent) 78%, #000); }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
.root { position: relative; height: var(--h, 640px); display: flex; flex-direction: column; }

/* --- tabs: start, the house, settings (Metro pivot headers along the top) --- */
.hub { flex: 0 0 auto; display: none; gap: 24px; padding: 10px var(--pad) 2px; overflow-x: auto; scrollbar-width: none; white-space: nowrap; }
.hub::-webkit-scrollbar { display: none; }
.hubbed .hub { display: flex; }
.hub button { font-size: 26px; font-weight: 300; text-transform: lowercase; color: var(--fg2); transition: color 200ms; line-height: 1.2; }
.hub button.on { color: var(--fg); }
.desk .hub { padding: 16px 16px 0; gap: 32px; }
.editing .hub { visibility: hidden; }
.tabpane { flex: 1 1 auto; min-height: 0; display: none; position: relative; }
.tabpane.on { display: block; }
.tabpane.settings.on, .tabpane.calendar.on, .tabpane.clock.on { display: flex; }
.app.intab { flex: 1 1 auto; min-height: 0; min-width: 0; display: flex; flex-direction: column; position: relative; }
.app.intab .pivots button { font-size: 22px; }
.desk .app.intab .pivots, .desk .app.intab .ppage { padding-left: 16px; }
.app.intab.wideapp > .art { top: 70px; }

/* --- panorama: Start and the A-Z list side by side ------------------------- */
.pan { display: flex; height: 100%; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
.pan::-webkit-scrollbar { display: none; }
.page { position: relative; flex: 0 0 100%; height: 100%; overflow-y: auto; overscroll-behavior-y: contain; scroll-snap-align: start; scrollbar-width: thin; padding: var(--pad); padding-bottom: calc(var(--pad) + env(safe-area-inset-bottom)); }
.desk .pan { scroll-snap-type: none; overflow: hidden; }
.desk .page.list { flex: 0 0 320px; order: -1; border-right: 1px solid var(--line); padding: 24px 16px; }
.desk .page.start { flex: 1 1 auto; padding: 24px 32px; }
.desk .tolist { display: none; }

/* --- Start ------------------------------------------------------------------ */
.groups { position: relative; display: flex; flex-wrap: wrap; gap: 28px 44px; align-items: flex-start; }
.group { width: calc(var(--cols) * var(--unit) + (var(--cols) - 1) * var(--gap)); }
.group h2 { margin: 6px 0 10px; font-size: 15px; font-weight: 350; text-transform: lowercase; color: var(--fg); }
.group:first-child h2:empty { display: none; }
.grid { display: grid; grid-template-columns: repeat(var(--cols), var(--unit)); grid-auto-rows: var(--unit); gap: var(--gap); grid-auto-flow: row dense; }
.tile { position: relative; overflow: hidden; background: var(--accent); color: #fff; cursor: pointer; perspective: 800px;
  user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; transition: transform 90ms ease-out, background-color 300ms; outline-offset: 2px; touch-action: manipulation; }
.tile.off { background: color-mix(in srgb, var(--accent) 34%, var(--bg)); }
:host(.light) .tile.off { background: color-mix(in srgb, var(--accent) 50%, #9a9a9a); }
/* !important beats the light theme's off tiles, but not the inline background-position each tile gets */
.wall .tile { background-color: #000 !important; background-image: var(--wall) !important; background-repeat: no-repeat !important; background-size: var(--wall-size, cover) !important; }
.wall .tile::before { content: ''; position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 42%, transparent); transition: background-color 300ms; }
.wall .tile.off::before { background: rgba(0, 0, 0, .55); }
/* Soft: a little light falls across each tile, so a wall of colour isn't a slab. */
:host(:not(.flat)) .tile:not(.over) { background-image: linear-gradient(160deg, rgba(255,255,255,.13), rgba(255,255,255,0) 48%, rgba(0,0,0,.14)); }
/* The weather tile's sky. */
.tile[data-mood="sun"] { background-image: radial-gradient(circle at 82% 18%, rgba(255,214,102,.75), rgba(255,170,60,.25) 32%, transparent 60%) !important; }
.tile[data-mood="partly"] { background-image: radial-gradient(circle at 80% 20%, rgba(255,214,102,.45), transparent 40%), radial-gradient(ellipse at 30% 75%, rgba(255,255,255,.22), transparent 55%) !important; }
.tile[data-mood="cloud"] { background-image: radial-gradient(ellipse at 70% 30%, rgba(255,255,255,.28), transparent 55%), linear-gradient(180deg, rgba(120,130,150,.35), rgba(0,0,0,.15)) !important; }
.tile[data-mood="rain"] { background-image: repeating-linear-gradient(105deg, rgba(255,255,255,.08) 0 2px, transparent 2px 14px), linear-gradient(180deg, rgba(40,50,70,.45), rgba(0,0,0,.25)) !important; }
.tile[data-mood="storm"] { background-image: linear-gradient(180deg, rgba(20,20,40,.6), rgba(0,0,0,.35)), radial-gradient(circle at 60% 20%, rgba(255,240,180,.4), transparent 30%) !important; }
.tile[data-mood="snow"] { background-image: radial-gradient(circle, rgba(255,255,255,.35) 1px, transparent 1.5px), linear-gradient(180deg, rgba(255,255,255,.18), rgba(0,0,0,.1)) !important; background-size: 14px 14px, auto !important; }
.tile[data-mood="fog"] { background-image: linear-gradient(180deg, rgba(255,255,255,.3), rgba(255,255,255,.08)) !important; }
.tile[data-mood="night"] { background-image: radial-gradient(circle at 80% 22%, rgba(255,255,230,.5) 0 6%, transparent 7%), linear-gradient(180deg, rgba(5,10,40,.55), rgba(0,0,0,.25)) !important; }
.ghead[data-room] { cursor: pointer; }
.ghead[data-room]::after { content: ' ›'; }
.brand { width: 44px; height: 44px; flex: 0 0 44px; object-fit: contain; padding: 6px; background: var(--chrome); }
.tile.missing { background: var(--chrome); color: var(--fg2); }
.tile.pressed { transform: scale(0.96); }
.tile.small { grid-column: span 1; grid-row: span 1; }
.tile.medium { grid-column: span 2; grid-row: span 2; }
.tile.wide { grid-column: span 4; grid-row: span 2; }
.tile.large { grid-column: span 4; grid-row: span 4; }
.faces { position: absolute; inset: 0; transform-origin: 50% 50%; backface-visibility: hidden; }
.face { position: absolute; inset: 0; display: flex; }
.label { position: absolute; left: 8px; bottom: 6px; right: 34px; font-size: 12.5px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
.badge { position: absolute; right: 8px; bottom: 5px; font-size: 13px; font-weight: 400; pointer-events: none; }
.over .label, .over .badge { text-shadow: 0 0 6px rgba(0,0,0,.8); }
.f-icon { align-items: center; justify-content: center; padding-bottom: 6%; }
.f-icon ha-icon, .f-icon ha-state-icon { --mdc-icon-size: calc(var(--unit) * 0.72); color: #fff; }
.small .f-icon ha-icon, .small .f-icon ha-state-icon { --mdc-icon-size: calc(var(--unit) * 0.56); }
.large .f-icon ha-icon, .large .f-icon ha-state-icon { --mdc-icon-size: calc(var(--unit) * 1.3); }
.f-big { flex-direction: column; padding: 6px 8px; }
.f-big .big { font-weight: 300; font-size: calc(var(--unit) * 0.78); line-height: 1.05; letter-spacing: -0.02em; white-space: nowrap; }
.small .f-big .big { font-size: calc(var(--unit) * 0.42); }
.f-big .sub { font-size: 13px; opacity: 0.85; text-transform: lowercase; }
.f-big .bicon { position: absolute; right: 8px; top: 8px; --mdc-icon-size: 28px; opacity: .9; }
.small .f-big .sub, .small .f-big .bicon, .medium .f-big .bicon { display: none; }
.f-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.f-img .cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px 8px 24px; font-size: 14px; font-weight: 400;
  background: linear-gradient(transparent, rgba(0,0,0,.65)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.f-text { flex-direction: column; padding: 8px 8px 26px; overflow: hidden; }
.f-text .t1 { font-size: 13px; opacity: 0.85; text-transform: lowercase; }
.f-text .t2 { font-size: 17px; font-weight: 350; line-height: 1.2; white-space: pre-line; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
.f-text .t3 { font-size: 13px; opacity: 0.85; margin-top: auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.f-date { flex-direction: column; padding: 4px 8px; }
.f-date .day { font-weight: 300; font-size: calc(var(--unit) * 1.05); line-height: 1; letter-spacing: -0.03em; }
.f-date .wd { font-size: 15px; }
.tile.wide .f-date { flex-direction: row; align-items: flex-end; gap: 12px; padding-bottom: 26px; }
.f-ring { align-items: center; justify-content: center; padding-bottom: 10%; }
.ring { width: calc(var(--unit) * 0.95); height: calc(var(--unit) * 0.95); }
.ring circle { fill: none; stroke: #fff; }
.ring .outer { stroke-width: 7; }
.ring .inner { stroke-width: 2.5; opacity: .9; }
.thinking .ring .inner, .ring.thinking .inner { animation: breathe 1.1s ease-in-out infinite alternate; transform-origin: 50% 50%; }
@keyframes breathe { from { transform: scale(0.82); opacity: .5; } to { transform: scale(1.05); opacity: 1; } }
.tolist { display: flex; align-items: center; gap: 10px; margin: 28px 0 8px auto; font-size: 15px; color: var(--fg); }
.tolist .arrow, .back { width: 36px; height: 36px; border: 2px solid currentColor; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 18px; line-height: 1; }

/* --- the A-Z list ------------------------------------------------------------ */
.listmodes { display: flex; gap: 18px; margin: 0 0 10px; }
.listmodes button { font-size: 24px; font-weight: 300; text-transform: lowercase; color: var(--fg2); }
.listmodes button.on { color: var(--fg); }
.apptitle small { display: block; font-size: 12px; font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--fg2); }
.search { width: 100%; font: inherit; font-size: 16px; padding: 8px 10px; border: 2px solid var(--line); background: var(--bg); color: var(--fg); outline: none; margin: 2px 0 14px; }
.search:focus { border-color: var(--accent); }
.letter { display: flex; align-items: flex-end; width: 44px; height: 44px; padding: 0 0 4px 6px; margin: 14px 0 8px; border: 2px solid var(--accent); color: var(--fg); font-size: 22px; font-weight: 350; line-height: 1; }
.row { display: flex; align-items: center; gap: 12px; padding: 6px 0; cursor: pointer; -webkit-tap-highlight-color: transparent; min-height: 52px; }
.row:active { opacity: .7; }
/* A number with a range: its row is a bar, filled as far as its value. */
.row.ranged { background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 30%, transparent) var(--pct), color-mix(in srgb, var(--fg) 5%, transparent) var(--pct)) 56px 0 / calc(100% - 56px) 100% no-repeat !important; }
/* On a wide page the switch stays near its name: rows are no wider than a
   phone's, with a faint band to carry the eye across. */
.ppage .row, .plist .row { max-width: 560px; }
.ppage .row:nth-of-type(even), .ipage .row:nth-of-type(even) { background: color-mix(in srgb, var(--fg) 4%, transparent); }
.ppage .row, .ipage .row { padding-left: 6px; padding-right: 6px; }
.ricon { flex: 0 0 44px; height: 44px; background: var(--accent); display: flex; align-items: center; justify-content: center; color: #fff; }
.ricon.off { background: color-mix(in srgb, var(--accent) 34%, var(--bg)); }
.ricon ha-state-icon { --mdc-icon-size: 26px; }
.rname { flex: 1 1 auto; min-width: 0; font-size: 18px; line-height: 1.2; }
.rname small { display: block; font-size: 13px; color: var(--accent2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rname span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.askrow .ricon { background: none; }
.askrow .ring circle { stroke: var(--accent); }
.empty { color: var(--fg2); font-size: 15px; padding: 12px 0; }

/* --- overlays: a room, the assistant, the jump list, a question -------------- */
.overlay { position: fixed; inset: 0; z-index: 8; background: var(--bg); display: flex; flex-direction: column; animation: enter 260ms cubic-bezier(.1,.9,.2,1); padding-top: env(safe-area-inset-top); }
/* On a phone an app's round back button sits in a bar at the bottom, under
   the thumb and clear of the status bar, as Windows Phone's app bar was.
   Forms keep theirs at the top, by their own buttons at the bottom. */
.root:not(.desk):not(.noback) .overlay.app:not(.calnew):not(.clocknew):not(.planedit):not(.pick):not(.flow) { padding-bottom: calc(64px + env(safe-area-inset-bottom)); }
.root:not(.desk):not(.noback) .overlay.app:not(.calnew):not(.clocknew):not(.planedit):not(.pick):not(.flow)::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: calc(64px + env(safe-area-inset-bottom)); background: var(--chrome); z-index: 2; }
.root:not(.desk):not(.noback) .overlay.app:not(.calnew):not(.clocknew):not(.planedit):not(.pick):not(.flow) .apptitle .back { position: absolute; left: var(--pad); bottom: calc(8px + env(safe-area-inset-bottom)); width: 48px; height: 48px; font-size: 22px; z-index: 3; }
.root.noback:not(.desk) .overlay.app:not(.calnew):not(.clocknew):not(.planedit):not(.pick):not(.flow) .apptitle .back { display: none; }
@keyframes enter { from { transform: translateY(40px) rotateX(-12deg); opacity: 0; } to { transform: none; opacity: 1; } }
.apptitle { flex: 0 0 auto; display: flex; align-items: center; gap: 14px; padding: 14px var(--pad) 0; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
.apptitle > span:not(:last-child) { flex: 1 1 auto; }
.appcog { flex: 0 0 auto; width: 44px; height: 44px; margin: -10px -8px -10px auto; display: grid; place-items: center; border: 1px solid transparent; }
.appcog svg { width: 22px; height: 22px; fill: var(--fg2); }
.appcog.on { border-color: var(--line); }
.appcog.on svg { fill: var(--accent); }
.settrow { gap: 6px; }
.settrow .grip { flex: 0 0 auto; width: 36px; align-self: stretch; display: grid; place-items: center; touch-action: none; cursor: grab; }
.settrow .grip svg { width: 22px; height: 22px; fill: var(--fg2); }
.settrow .rname { flex: 1 1 auto; min-width: 0; }
.settrow .eid { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; padding: 2px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; color: var(--accent2); }
.settrow.dim .rname > span { color: var(--fg2); text-decoration: line-through; }
.settrow .eye { flex: 0 0 auto; width: 44px; height: 44px; display: grid; place-items: center; }
.settrow .eye svg { width: 22px; height: 22px; fill: var(--fg2); }
.settrow .eye.on svg { fill: var(--fg); }
.eidmore { display: block; font-size: 12px; color: var(--fg2); }
.hubcog { position: absolute; z-index: 4; top: 2px; right: 4px; width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid transparent; }
.desk .hubcog { top: 10px; right: 10px; }
.hubcog svg { width: 22px; height: 22px; fill: var(--fg2); }
.hubcog.on { border-color: var(--line); }
.hubcog.on svg { fill: var(--accent); }
.hascog .hub { margin-right: 48px; }
.desk.hascog .hub { margin-right: 60px; }
.editing .hubcog { visibility: hidden; }
.tabsett { position: absolute; inset: 0; z-index: 5; overflow-y: auto; overscroll-behavior-y: contain; background: var(--bg); padding: 4px var(--pad) 24px; animation: drop 220ms cubic-bezier(.1,.9,.2,1); }
.tabsett > * { max-width: 640px; }
.desk .tabsett { padding: 8px 16px 32px; }
.tshead { display: flex; align-items: center; gap: 12px; margin: 6px 0 4px; }
.tshead > span { flex: 1 1 auto; font-size: 20px; font-weight: 300; }
.tsfields { max-width: 520px; }
.tsids { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: -4px 0 8px; }
.tsids .eid { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; color: var(--accent2); padding: 6px 0; }
.tsnote { margin-top: 14px; font-size: 14px; color: var(--fg2); }
.tid { display: none; position: absolute; z-index: 3; left: 0; right: 0; bottom: 0; padding: 3px 6px; background: rgba(0,0,0,.86); color: #fff; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.editing .tid { display: block; }
.editing .tile.sel .tid { right: 22px; }
.box.pick { display: flex; flex-direction: column; max-height: min(80vh, 640px); }
.box.pick .search { margin: 0 0 8px; }
.picklist { overflow-y: auto; min-height: 0; }
.picklist .row { width: 100%; text-align: left; }
.picklist .row.on .rname > span { color: var(--accent2); }
.picklist small { display: block; font-size: 12px; color: var(--fg2); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.settrow.dragging { background: color-mix(in srgb, var(--accent) 18%, transparent) !important; outline: 1px solid var(--accent); }
.pivots { flex: 0 0 auto; display: flex; gap: 22px; padding: 6px var(--pad) 8px; overflow-x: auto; scrollbar-width: none; white-space: nowrap; }
.pivots::-webkit-scrollbar { display: none; }
.pivots button { font-size: 34px; font-weight: 300; text-transform: lowercase; color: var(--fg2); transition: color 200ms; }
.pivots button.on { color: var(--fg); }
.ppages { flex: 1 1 auto; min-height: 0; display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.ppages::-webkit-scrollbar { display: none; }
.ppage { position: relative; flex: 0 0 100%; overflow-y: auto; scroll-snap-align: start; padding: 4px var(--pad) 40px; }
.wideapp .ppage, .wideapp .ipage { padding-right: max(var(--pad), calc(100% - 760px)); }
/* A desktop app shows one pivot at a time (so the headers switch) and puts
   art in the space beside it. */
.app > .art { display: none; }
.wideapp > .art { display: flex; position: absolute; right: 3vw; top: 120px; bottom: 30px; width: calc(100% - 820px); min-width: 0; align-items: center; justify-content: center; pointer-events: none; }
.wideapp > .art .liveplan { pointer-events: auto; max-height: 100%; }
.art .bigicon { --mdc-icon-size: min(42vh, 30vw); color: var(--fg); opacity: .07; }
@media (max-width: 1150px) { .wideapp > .art { display: none; } .wideapp .ppage, .wideapp .ipage { padding-right: var(--pad); } }
.rimg { width: 100%; max-width: 520px; display: block; margin-bottom: 4px; }
/* A camera on a room's page: its shape fixed before the first still arrives,
   each new one faded in over the last; tap for the live view. */
.rcam { position: relative; display: block; width: 100%; max-width: 520px; aspect-ratio: 16 / 9; margin: 4px 0 6px; padding: 0; overflow: hidden; background: color-mix(in srgb, var(--fg) 8%, transparent); cursor: pointer; }
.rcam img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.campic { transition: opacity 500ms ease; }
.camtime { position: absolute; left: 0; bottom: 0; z-index: 2; padding: 3px 7px; font-size: 12px; font-variant-numeric: tabular-nums; color: #fff; background: rgba(0,0,0,.55); pointer-events: none; }
.camtime:empty { display: none; }
.toggle { flex: 0 0 auto; width: 50px; height: 24px; border: 2px solid var(--fg); border-radius: 12px; position: relative; }
/* The switch is small to look at and big to hit. */
.toggle::before { content: ''; position: absolute; inset: -14px -10px; }
.toggle::after { content: ''; position: absolute; top: 3px; left: 4px; width: 14px; height: 14px; border-radius: 50%; background: var(--fg); transition: left 150ms; }
.toggle.on { background: var(--accent); border-color: var(--accent); }
.toggle.on::after { left: 28px; background: #fff; }
.play { flex: 0 0 auto; width: 40px; height: 40px; border: 2px solid var(--fg); border-radius: 50%; font-size: 14px; }

.assist .talk { flex: 1 1 auto; overflow-y: auto; padding: 8px var(--pad) 12px; display: flex; flex-direction: column; gap: 14px; }
.assist .hero { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; padding: 18px var(--pad) 6px; }
.assist .hero .ring { width: 84px; height: 84px; }
.assist .hero .ring circle { stroke: var(--accent); }
.assist .hero .hello { font-size: 26px; font-weight: 300; }
.turn { max-width: 640px; font-size: 18px; line-height: 1.35; white-space: pre-wrap; }
.turn.me { color: var(--fg2); align-self: flex-end; text-align: right; }
.turn.err { color: #e51400; }
.askbar { display: flex; gap: 8px; padding: 10px var(--pad) calc(10px + env(safe-area-inset-bottom)); background: var(--chrome); }
.askbar input { flex: 1 1 auto; font: inherit; font-size: 17px; padding: 8px 10px; background: var(--bg); color: var(--fg); border: 2px solid var(--line); outline: none; min-width: 0; }
.askbar input:focus { border-color: var(--accent); }
.askbar button { width: 46px; background: var(--accent); color: #fff; font-size: 20px; }
.askbar .mic { background: none; color: var(--fg); border: 2px solid var(--line); display: flex; align-items: center; justify-content: center; }
.askbar .mic.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.ring.listening .outer { animation: listen 0.9s ease-in-out infinite alternate; transform-origin: 50% 50%; }
@keyframes listen { from { stroke-width: 5; } to { stroke-width: 11; } }

.jump { background: rgba(0,0,0,.88); justify-content: center; align-items: center; }
:host(.light) .jump { background: rgba(255,255,255,.92); }
.jump .letters { display: grid; grid-template-columns: repeat(4, 72px); gap: 8px; }
.jump button { height: 72px; background: var(--accent); color: #fff; font-size: 30px; font-weight: 350; text-align: left; padding: 0 0 6px 8px; display: flex; align-items: flex-end; }
.jump button:disabled { background: var(--chrome); color: var(--fg2); cursor: default; }

.msg { background: rgba(0,0,0,.6); justify-content: flex-start; animation: none; }
.msg .box { background: var(--chrome); padding: 22px var(--pad) 18px; animation: drop 220ms cubic-bezier(.1,.9,.2,1); }
@keyframes drop { from { transform: translateY(-40px); opacity: 0; } to { transform: none; opacity: 1; } }
.msg h3 { margin: 0 0 8px; font-size: 22px; font-weight: 400; }
.msg p { margin: 0 0 18px; font-size: 15px; color: var(--fg2); }
.msg .btns { display: flex; gap: 10px; }
.msg .btns button { flex: 1 1 0; border: 2px solid var(--fg); padding: 8px; font-size: 16px; }
.msg .btns .yes { background: var(--accent); border-color: var(--accent); color: #fff; }

/* --- the floor plan -------------------------------------------------------- */
.liveplan { display: flex; flex-wrap: wrap; gap: 14px 22px; align-items: flex-start; }
.liveplan .storey { margin: 0; flex-basis: 0; min-width: 140px; }
.liveplan figcaption { font-size: 13px; color: var(--fg2); text-transform: lowercase; margin-bottom: 4px; }
.art .liveplan { flex-direction: column; flex-wrap: nowrap; width: 100%; height: 100%; overflow: hidden; }
.art .liveplan .storey { max-width: none; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.art .liveplan svg { flex: 1 1 auto; min-height: 0; height: 100%; }
.plan { width: 100%; height: auto; display: block; overflow: visible; }
.housepage { height: 100%; display: flex; flex-direction: column; padding: 8px var(--pad) var(--pad); }
.desk .housepage { padding: 14px 16px 24px; }
.housebar { flex: 0 0 auto; display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 16px; }
.housebar .planmodes { margin: 0; }
.housefill { flex: 1 1 auto; }
.sketchnote { color: var(--fg2); font-size: 13px; }
.planzoom { flex: 1 1 auto; min-height: 0; position: relative; overflow: hidden; touch-action: none; }
.planzoom.zoomed { cursor: grab; }
.planzoom > .liveplan { width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; will-change: transform; }
.planzoom > .liveplan svg { width: 100%; height: 100%; max-height: 100%; }
.housepage > .whobox { flex: 0 0 auto; }
.planzoom > .liveplan.tall { flex-direction: column; flex-wrap: nowrap; align-items: stretch; justify-content: flex-start; gap: 10px; }
.planzoom > .liveplan.tall .storey { flex: 1 1 0 !important; min-height: 0; max-width: none; display: flex; flex-direction: column; }
.planzoom > .liveplan.tall .storey svg { flex: 1 1 auto; min-height: 0; height: 100%; }
.plan .wall { fill: none; stroke: var(--fg2); stroke-width: .14; opacity: .55; }
.plan .wall.out { stroke-dasharray: .35 .25; opacity: .35; }
.plan .room rect { fill: color-mix(in srgb, var(--fg) 5%, transparent); transition: fill 300ms; }
.plan .room.out rect { fill: transparent; }
.plan .room.known { cursor: pointer; }
.plan .room.known rect { fill: color-mix(in srgb, var(--accent) 16%, var(--bg)); }
.plan .room.lit rect { fill: var(--accent); }
.plan .room.playing:not(.lit) rect { fill: color-mix(in srgb, var(--accent) 45%, var(--bg)); }
.plan .room.dim { opacity: .55; }
.plan .room.here rect { fill: var(--accent); }
.plan .room.here.dim, .plan .room.here { opacity: 1; }
/* Only where there is a pointer to hover with: on a touch screen :hover sticks to the last room tapped. */
@media (hover: hover) { .plan .room.known:hover rect { fill: color-mix(in srgb, var(--accent) 70%, var(--fg)); } }
.plan .room.known:focus-visible rect { fill: color-mix(in srgb, var(--accent) 70%, var(--fg)); }
.plan text.on { fill: #fff; stroke: rgba(0,0,0,.25); }
.plan text.outside { fill: var(--fg2); font-style: italic; }
.rooms .ppage > .liveplan { max-width: 640px; margin-bottom: 8px; }
.rooms .ppage > .liveplan svg { max-height: 46vh; }
.plan text { fill: var(--fg); text-anchor: middle; dominant-baseline: central; font-weight: 400; pointer-events: none; paint-order: stroke; stroke: var(--bg); stroke-width: .05; }

/* Temperature and humidity: each room in its own colour, the reading on it. */
.plan .room.measured rect { fill: var(--fill); }
.plan text.value { font-weight: 300; }
.planmodes { display: flex; gap: 14px; margin: -4px 0 8px; }
.planmodes button { font-size: 14px; color: var(--fg2); text-transform: lowercase; }
.planmodes button.on { color: var(--fg); border-bottom: 2px solid var(--accent); }
/* The house stacked: each floor turned and flattened, the top one highest.
   Pointing at a floor lifts it and fades the others (which floor is
   worked out from where the floors sit, not from what is under the pointer). */
.plan.stacked .lift { transition: transform 300ms cubic-bezier(.1,.9,.2,1), opacity 300ms; }
.plan.stacked.hashot .lift { opacity: .35; }
.plan.stacked .lift.hot { opacity: 1; transform: translate(0, -0.5px); }
.plan .floorname { fill: var(--fg2); text-anchor: end; dominant-baseline: central; text-transform: lowercase; }
.plan .slab { fill: color-mix(in srgb, var(--fg) 10%, var(--bg)); stroke: var(--fg2); stroke-width: .1; opacity: .9; }

/* --- the people view -------------------------------------------------------- */
.plan .room.occupied rect { fill: color-mix(in srgb, var(--accent) 55%, var(--bg)); }
.plan .who circle { fill: #fff; stroke: var(--accent); stroke-width: .1; }
.plan .who.someone circle { fill: transparent; stroke: #fff; stroke-dasharray: .12 .08; }
.plan .who.someone text.init { fill: #fff; }
.plan .who.thing rect { fill: var(--accent2); stroke: #fff; stroke-width: .06; }
.plan .who text.init { fill: var(--accent); font-weight: 600; text-anchor: middle; dominant-baseline: central; stroke: none; }
.plan .who text.whoname { fill: #fff; text-anchor: middle; dominant-baseline: hanging; paint-order: stroke; stroke: rgba(0,0,0,.6); stroke-width: .06; }
.plan .who.found circle { animation: found 1s ease-in-out infinite alternate; }
@keyframes found { from { stroke-width: .1; } to { stroke-width: .35; } }
.wholist { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 6px; }
.whochip { border: 1px solid var(--line); padding: 4px 9px; font-size: 13px; color: var(--fg2); }
.whochip b { color: var(--fg); font-weight: 400; }
.whochip.thing b::before { content: '◆ '; color: var(--accent2); }
.whochip.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, transparent); }
.whochip.quiet { opacity: .7; }

/* --- the plan editor --------------------------------------------------------- */
.planart h2 small { color: var(--fg2); font-size: 13px; }
.planedit-link { font-size: 13px; margin: -6px 0 6px; }
.pe { flex: 1 1 auto; min-height: 0; display: flex; gap: 16px; padding: 4px var(--pad) 0; }
.pecanvas { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; }
.pepanel { flex: 0 0 300px; overflow-y: auto; padding-bottom: 20px; }
.planedit .apptitle small { display: block; text-transform: none; letter-spacing: 0; font-weight: 400; color: var(--fg2); }
@media (max-width: 760px) { .pe { flex-direction: column; } .pecanvas { flex: 0 0 52vh; } .pepanel { flex: 1 1 auto; } }
.pesvg { width: 100%; height: 100%; touch-action: none; user-select: none; background: color-mix(in srgb, var(--fg) 3%, var(--bg)); }
.pesvg .grid line { stroke: var(--line); stroke-width: .02; }
.pesvg .pr rect { fill: color-mix(in srgb, var(--accent) 35%, var(--bg)); stroke: var(--fg2); stroke-width: .06; cursor: move; fill-opacity: .85; }
.pesvg .pr.out rect { fill: transparent; stroke-dasharray: .3 .2; }
.pesvg .pr.sel rect { fill: var(--accent); }
.pesvg .pr rect.part { stroke: var(--fg); stroke-width: .12; }
.pesvg .pr text { fill: var(--fg); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
.pesvg .pr.sel text { fill: #fff; }
.pesvg .ph { fill: #fff; stroke: var(--accent); stroke-width: .1; cursor: nwse-resize; }
.pesvg.movedrawing { cursor: grab; }
.pesvg.movedrawing .pr { pointer-events: none; opacity: .6; }
.pebar { display: flex; gap: 10px; padding: 10px var(--pad) calc(10px + env(safe-area-inset-bottom)); background: var(--chrome); }
.pebar button { flex: 1 1 0; border: 2px solid var(--fg); padding: 8px; font-size: 16px; }
.pebar .yes { background: var(--accent); border-color: var(--accent); color: #fff; }
.fileb { display: inline-block; margin: 4px 0 10px; cursor: pointer; }
.peimport { width: 100%; font: 13px monospace; background: var(--bg); color: var(--fg); border: 2px solid var(--line); padding: 8px; margin-bottom: 12px; }

/* --- Windows Phone's progress dots: five dots that hurry in, dawdle, hurry out */
.dots { position: absolute; left: 0; right: 0; top: 0; height: 6px; overflow: hidden; pointer-events: none; z-index: 5; }
.dots i { position: absolute; top: 1px; left: -8px; width: 4px; height: 4px; border-radius: 50%; background: var(--accent2); animation: dot 2.8s infinite; opacity: 0; }
.dots i:nth-child(2) { animation-delay: .16s; } .dots i:nth-child(3) { animation-delay: .32s; } .dots i:nth-child(4) { animation-delay: .48s; } .dots i:nth-child(5) { animation-delay: .64s; }
@keyframes dot { 0% { left: 0; opacity: 0; animation-timing-function: cubic-bezier(.1,.7,.4,1); } 8% { opacity: 1; } 35% { left: 42%; animation-timing-function: linear; } 65% { left: 58%; animation-timing-function: cubic-bezier(.6,0,.9,.3); } 92% { opacity: 1; } 100% { left: 100%; opacity: 0; } }
.waiting { color: var(--fg2); font-size: 15px; padding: 18px 0 6px; }
/* Long lists: the browser skips laying out rows far off screen. */
.listbody .row, .listbody .letter, .plist .row { content-visibility: auto; contain-intrinsic-size: auto 56px; }

/* --- the back of a tile ----------------------------------------------------- */
.tile.flipped .faces, .tile.flipped > .label, .tile.flipped > .badge { visibility: hidden; }
.tback { display: none; position: absolute; inset: 0; flex-direction: column; padding: 6px 7px 7px; background: color-mix(in srgb, var(--accent) 82%, #000); color: #fff; text-align: left; }
.wall .tback { background: color-mix(in srgb, var(--accent) 70%, rgba(0,0,0,.7)); }
.tile.flipped .tback { display: flex; }
.bhead { display: flex; align-items: baseline; gap: 6px; font-size: 13px; font-weight: 400; }
.btitle { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bopen { opacity: .8; font-size: 14px; }
.bsub { font-size: 12px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bbody { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: center; gap: 6px; min-height: 0; }
/* A setpoint on a tile's back: the gauge, a step up and down beside it. On a
   wide tile the switches sit to its right; on a large one, under it. */
.bheat { display: flex; align-items: center; gap: 4px; flex: 1 1 auto; min-height: 0; }
.bgauge { flex: 1 1 auto; min-width: 0; height: 100%; display: flex; align-items: center; justify-content: center; }
.bgauge .gauge { width: 100%; height: 100%; max-height: calc(var(--unit) * 1.75); }
.hsteps { display: flex; flex-direction: column; gap: 4px; align-self: stretch; justify-content: center; }
.hsteps button { flex: 1 1 0; max-height: 56px; width: max(32px, calc(var(--unit) * 0.5)); min-height: calc(var(--unit) * 0.5); position: relative; border: 1px solid rgba(255,255,255,.6); color: #fff; font-size: 20px; line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
.hsteps button::before { content: ''; position: absolute; inset: -2px -6px; }
.hsteps button:active { background: rgba(255,255,255,.25); }
.tile.wide .bbody:has(.bheat) { flex-direction: row; align-items: stretch; }
.tile.wide .bbody:has(.bheat) .bheat { flex: 0 0 46%; }
.tile.wide .bbody:has(.bheat) .chips { margin-top: 0; }
.tile.large .bgauge .gauge { max-height: calc(var(--unit) * 2.4); }
/* At the top of a room's climate pivot: large, in the accent. */
.bheat.pheat { max-width: 560px; height: 200px; margin: 4px 0 12px; color: var(--accent2); }
.hname { display: block; text-align: left; margin: 6px 0 0; font-size: 17px; color: var(--fg); }
.hname small { display: block; font-size: 12px; color: var(--fg2); }
.bheat.pheat .bgauge { cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* The day's plan: a bar per hour, as long as the warmth wanted then, over
   the hour's price. The labels scroll the page; the bars take the finger. */
.hplan { max-width: 560px; margin: 4px 0 18px; }
.hphead { display: flex; align-items: center; gap: 8px; margin: 10px 0 6px; }
.hptoggle { flex: 1 1 auto; display: grid; grid-template-columns: 1fr auto; align-items: center; text-align: left; min-height: 48px; padding: 0; }
.hpt { font-size: 22px; font-weight: 300; color: var(--fg); }
.hps { grid-row: 2; font-size: 15px; color: var(--fg2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hpchev { grid-row: 1 / span 2; grid-column: 2; width: 28px; height: 28px; fill: var(--fg2); transition: transform 150ms; }
.hpchev.up { transform: rotate(180deg); }
.hpcog { flex: 0 0 auto; width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid transparent; }
.hpcog svg { width: 24px; height: 24px; fill: var(--fg2); }
.hpcog.on { border-color: var(--line); }
.hpcog.on svg { fill: var(--accent); }
.hpmake { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 4px 0 10px; font-size: 17px; }
.hpmake .pbtn { margin-bottom: 0; }
.hpset { margin: 0 0 12px; padding: 2px 12px; border-left: 3px solid var(--accent); }
.hpset .field { margin: 8px 0 10px; }
.hbars { --pw: 0px; position: relative; display: flex; flex-direction: column; gap: 2px; user-select: none; -webkit-user-select: none; }
.hbars.priced { --pw: 72px; }
.hrow { display: grid; grid-template-columns: 44px 1fr var(--pw); column-gap: 8px; height: 28px; }
.hlab { font-size: 13px; color: var(--fg2); display: flex; align-items: center; touch-action: pan-y; white-space: nowrap; }
.hrow.now .hlab { color: var(--fg); font-weight: 600; }
.hbar { position: relative; touch-action: none; cursor: ew-resize; background: color-mix(in srgb, var(--fg) 4%, transparent); }
.hbar::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 14%; border-right: 1px dashed var(--line); }
.hbar i { position: absolute; left: 0; top: 9px; bottom: 9px; background: var(--accent); transition: width 80ms linear; }
.hrow.auto .hbar i { background: transparent; }
.hbar b { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); font-size: 13px; font-weight: 500; color: var(--fg); }
.hrow.auto .hbar b { color: var(--fg2); font-weight: 400; }
.hpr { position: relative; touch-action: pan-y; }
.hpr s { position: absolute; top: 7px; bottom: 7px; text-decoration: none; }
.hrow.hscale { height: 22px; margin-top: 2px; }
.hline { position: absolute; top: 0; left: 52px; width: calc(100% - 52px - var(--pw) - 8px); pointer-events: none; overflow: visible; }
.hline path { fill: none; stroke: var(--fg); stroke-width: 2; stroke-linejoin: round; opacity: .85; }
.hpmini { width: 48px; height: 12px; margin-right: 8px; vertical-align: -1px; fill: var(--accent); }
.hpmini .off { fill: var(--line); }
.hplearnt { font-size: 15px; color: var(--fg2); margin: 2px 0 8px; }
.hplearnt span { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 4px; }
.hplearnt code { font-size: 13px; color: var(--fg); user-select: all; -webkit-user-select: all; }
.hsc { position: relative; border-top: 1px solid var(--line); font-size: 12px; color: var(--fg2); }
.hsc span { position: absolute; top: 3px; transform: translateX(-50%); white-space: nowrap; }
.hsc span:first-child, .hsc span.from { transform: none; padding-left: 3px; }
.hsc span:last-child { transform: translateX(-100%); }
.hkey { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 8px 0 0 52px; font-size: 13px; color: var(--fg2); }
.hkey span { display: inline-flex; align-items: center; gap: 6px; }
.hkey i { display: inline-block; width: 18px; height: 10px; }
.hkey .kw { background: var(--accent); height: 6px; }
.hkey .kl { height: 0; border-top: 2px solid var(--fg); }
.hkey .kp { background: linear-gradient(90deg, #1fa37a, #8b9099, #e07b12); }
.bheat.pheat { gap: 18px; }
.bheat.pheat .bgauge { flex: 0 0 230px; }
.bheat.pheat .gauge { max-height: 200px; }
.bheat.pheat .hsteps button { width: 56px; height: 56px; border-color: var(--line); color: var(--fg); font-size: 26px; }
/* The gauge itself: thin, flat, in whatever colour it sits on. */
.gauge { overflow: visible; }
.gauge .gtrack { fill: none; stroke: currentColor; stroke-opacity: .28; stroke-width: 5; stroke-linecap: round; }
.gauge .gfill { fill: none; stroke: currentColor; stroke-width: 5; stroke-linecap: round; }
.gauge .gdot { fill: currentColor; }
.gauge.heating .gfill, .gauge.heating .gdot { stroke: #ffb46b; fill: #ffb46b; }
.gauge.heating .gfill { fill: none; }
.gauge .gmark { stroke: currentColor; stroke-width: 3; stroke-linecap: round; }
.gauge text { fill: currentColor; text-anchor: middle; dominant-baseline: central; }
.gauge .gbig { font-size: 21px; font-weight: 300; }
.gauge .gsmall { font-size: 11px; opacity: .9; }
.gauge .gend { font-size: 7px; opacity: .6; }
.chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--unit) * 0.82), 1fr)); grid-auto-rows: 1fr; gap: 4px; flex: 1 1 auto; margin-top: 4px; min-height: 0; }
.chip { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 2px; border: 1px solid rgba(255,255,255,.45); color: #fff; min-height: 0; overflow: hidden; }
.chip.on { background: rgba(255,255,255,.92); color: var(--accent); border-color: transparent; }
.chip ha-state-icon, .chip ha-icon { --mdc-icon-size: calc(var(--unit) * 0.34); }
.chip span { font-size: 10px; line-height: 1.1; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tback .toggle { border-color: #fff; align-self: flex-start; width: 58px; height: 28px; border-radius: 14px; }
.tback .toggle::after { background: #fff; top: 4px; left: 5px; width: 16px; height: 16px; }
.tback .toggle.on { background: #fff; border-color: #fff; }
.tback .toggle.on::after { left: 33px; background: var(--accent); }
.bstep { display: flex; align-items: center; gap: 8px; font-size: 15px; }
.bstep button, .bbtns button { width: 34px; height: 34px; border: 1px solid rgba(255,255,255,.6); color: #fff; font-size: 20px; line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
.bbtns { display: flex; gap: 6px; }
.bbtns button.on { background: #fff; color: var(--accent); }
.bbtns ha-icon { --mdc-icon-size: 20px; }

/* --- settings ----------------------------------------------------------------- */
.ghead { margin: 18px 0 6px; font-size: 14px; font-weight: 400; color: var(--accent2); text-transform: lowercase; }
.ghead small { float: right; color: var(--fg2); font-size: 12px; }
.ppage .ghead:first-child { margin-top: 4px; }
.ptools { display: flex; gap: 8px; align-items: center; max-width: 560px; } /* as wide as the rows under it */
.ptools .search { margin: 2px 0 10px; flex: 1 1 auto; min-width: 0; }
.pbtn { flex: 0 0 auto; white-space: nowrap; border: 2px solid var(--fg); padding: 7px 12px; font-size: 15px; margin-bottom: 8px; }
.mini { flex: 0 0 auto; border: 2px solid var(--line); padding: 4px 10px; font-size: 14px; margin-left: 6px; }
.mini.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.acts { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.letter-icon { font-size: 22px; font-weight: 300; text-transform: lowercase; }
.ricon.bad { background: #e51400; }
.calm { padding: 30px 0; color: var(--fg2); font-size: 15px; }
.calm .big { font-size: 40px; font-weight: 300; color: var(--fg); margin-bottom: 8px; }
.field { display: block; margin: 10px 0 14px; }
.field > span { display: block; font-size: 13px; color: var(--fg2); margin-bottom: 4px; }
.field input, .field select { width: 100%; font: inherit; font-size: 17px; padding: 8px 10px; background: var(--bg); color: var(--fg); border: 2px solid var(--line); outline: none; border-radius: 0; }
.field input:focus, .field select:focus { border-color: var(--accent); }
.finfo { color: var(--fg2); font-size: 14px; margin: 4px 0 8px; }
.links { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 6px 0 10px; }
.link { color: var(--accent2); font-size: 15px; text-decoration: none; padding: 4px 0; }
.link.danger { color: #e51400; }
.toggle.small { width: 40px; height: 20px; margin-left: 8px; }
.toggle.small::after { width: 10px; height: 10px; }
.toggle.small.on::after { left: 22px; }
.row.dim .rname { opacity: 0.5; }
.helpergrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; margin-bottom: 12px; }
.helpergrid button { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; aspect-ratio: 1; background: var(--accent); color: #fff; padding: 8px; font-size: 14px; text-align: left; }
.helpergrid ha-icon { --mdc-icon-size: 30px; }
.msg .more { font-size: 15px; color: var(--accent2); padding: 6px 0; }
.fbody { padding: 6px var(--pad) 40px; overflow-y: auto; flex: 1 1 auto; max-width: 640px; }
.ftitle { font-size: 30px; font-weight: 300; margin: 6px 0 10px; text-transform: lowercase; }
.fdesc { color: var(--fg2); font-size: 15px; white-space: pre-line; }
.ferr { color: #e51400; font-size: 15px; }
.fbody .btns { display: flex; gap: 10px; margin-top: 18px; }
.fbody .btns button { flex: 1 1 0; border: 2px solid var(--fg); padding: 8px; font-size: 16px; }
.fbody .btns .yes { background: var(--accent); border-color: var(--accent); color: #fff; }
.menuopt { display: block; width: 100%; text-align: left; font-size: 20px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.pick .ptools, .pick .plist, .integration .ipage { padding: 4px var(--pad) 40px; }
.pick .plist, .integration .ipage { overflow-y: auto; flex: 1 1 auto; }
.pick .ptools { padding-bottom: 0; }

/* --- customising Start ---------------------------------------------------- */
.editbar { display: none; position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; gap: 10px; background: var(--chrome); padding: 10px var(--pad) calc(10px + env(safe-area-inset-bottom)); }
.editing .editbar { display: flex; }
.editbar button { flex: 1 1 0; border: 2px solid var(--fg); padding: 8px; font-size: 16px; }
.editbar [data-done="save"] { background: var(--accent); border-color: var(--accent); color: #fff; }
.editing .page.start { padding-bottom: 90px; }
.editing .tolist { display: none; }
.editing .tile { transform: scale(0.9); opacity: 0.7; transition: transform 150ms, opacity 150ms; }
.editing .tile.sel { transform: none; opacity: 1; z-index: 2; overflow: visible; touch-action: none; }
.ebtn { display: none; position: absolute; z-index: 3; width: 30px; height: 30px; border-radius: 50%; background: var(--fg); color: var(--bg); font-size: 15px; align-items: center; justify-content: center; }
.editing .tile.sel .ebtn { display: flex; }
.ebtn.unpin { top: -11px; right: -11px; }
.ebtn.resize { bottom: -11px; right: -11px; }
/* Notices rise from the bottom edge, where they cover no menu or title. */
.editing .group h2 { margin: 6px 0 10px; }
.editing .groups { user-select: none; -webkit-user-select: none; }
.editing .gname { user-select: text; -webkit-user-select: text; }
.gname { font: inherit; font-size: 15px; color: var(--fg); background: transparent; border: 0; border-bottom: 2px solid var(--line); padding: 2px 0; width: 100%; outline: none; text-transform: lowercase; }
.gname:focus { border-color: var(--accent); }
.editing .grid.empty { min-height: var(--unit); outline: 2px dashed var(--line); outline-offset: 2px; }
.editing .grid.empty::after { content: 'drag tiles here'; grid-column: 1 / -1; align-self: center; color: var(--fg2); font-size: 14px; padding-left: 8px; }
.addgroup { display: block; margin: 8px 0 0; border: 2px dashed var(--line); color: var(--fg2); padding: 10px 16px; font-size: 15px; }
.toast { position: absolute; bottom: 0; left: 0; right: 0; z-index: 9; background: var(--accent); color: #fff; padding: 12px var(--pad) calc(12px + env(safe-area-inset-bottom)); font-size: 15px; transform: translateY(110%); transition: transform 250ms cubic-bezier(.1,.9,.2,1); pointer-events: none; }
.toast:not(.on) { visibility: hidden; transition: transform 250ms cubic-bezier(.1,.9,.2,1), visibility 0s 250ms; }
.toast.on { transform: none; }
.msg .menu h3 { margin-bottom: 12px; }
.msg .menu button { display: block; width: 100%; text-align: left; font-size: 20px; font-weight: 350; padding: 10px 0; }

@media (prefers-reduced-motion: reduce) { .overlay, .msg .box { animation: none; } .tile { transition: none; } }

/* --- the clock tab: a face to learn the time from, and countdowns --------- */
:host {
  --clkface1: #050609; --clkface2: #0a1517; --clkrim: #2c2c2c; --clkhalo: rgba(255,255,255,.07);
  --clkhand: #f4f4f4; --clknum: #ececec; --clkpin: #4b4b66; --clkmin: #5a5a5a;
  --clkdigital: color-mix(in srgb, var(--accent) 40%, #c9c6ff);
}
:host(.light) {
  --clkface1: #ffffff; --clkface2: #f1f4f6; --clkrim: #cfcfcf; --clkhalo: rgba(0,0,0,.08);
  --clkhand: #111; --clknum: #111; --clkpin: #777; --clkmin: #aaa;
  --clkdigital: var(--accent2);
}
.app.clock { padding: 0 var(--pad) 16px; overflow-y: auto; background: var(--bg); }
.desk .app.clock { padding: 0 16px 16px; }
.clockbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 4px 0 6px; }
.clockbar .pbtn { margin-bottom: 0; }
.clockopts { display: flex; flex-wrap: wrap; gap: 6px; }
/* A phone: the options in one row that slides, the buttons beside it. */
.root:not(.desk) .clockbar { flex-wrap: nowrap; }
.root:not(.desk) .clockopts { flex: 1 1 auto; min-width: 0; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
.root:not(.desk) .clockopts::-webkit-scrollbar { display: none; }
.root:not(.desk) .clockbar .housefill { display: none; }
.root:not(.desk) .clockbar .wordy { display: none; }
.root:not(.desk) .clockbar .pbtn { min-width: 44px; min-height: 40px; font-size: 18px; padding: 4px 10px; }
.clkchip { flex: 0 0 auto; white-space: nowrap; }
.clkgroup { display: inline-flex; }
.clkgroup .clkchip + .clkchip { border-left-width: 0; }
.clkchip { padding: 5px 10px; border: 1px solid var(--line); font-size: 13px; color: var(--fg2); min-height: 32px; }
.clkchip.on { color: var(--fg); border-color: var(--accent2); background: color-mix(in srgb, var(--accent) 22%, transparent); }
.clockbody { flex: 1 1 auto; display: flex; flex-direction: column; gap: 18px; min-height: 0; }
.desk .clockbody { flex-direction: row; align-items: stretch; }
.clockmain { flex: 1 1 auto; min-height: min(100%, 520px); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; min-width: 0; }
.root:not(.desk) .clockmain { min-height: calc(var(--h) - 110px); }
.clockdial { width: var(--clk, 320px); height: var(--clk, 320px); flex: 0 0 auto; }
.clockface { width: 100%; height: 100%; display: block; overflow: visible; }
.clockface .clkface1 { stop-color: var(--clkface1); }
.clockface .clkface2 { stop-color: var(--clkface2); }
.clkhalo { fill: none; stroke: var(--clkhalo); stroke-width: 9; }
.clkrim { stroke: var(--clkrim); stroke-width: 2.6; }
.clktick { stroke: var(--accent); stroke-width: 2.2; stroke-linecap: butt; }
.clktick.q { stroke-width: 3.2; }
.clkmin { stroke: var(--clkmin); stroke-width: .9; }
.clknum { fill: var(--clknum); font-size: 17px; font-weight: 350; text-anchor: middle; dominant-baseline: central; }
.clknum.roman { font-size: 14px; letter-spacing: .5px; font-family: Georgia, "Times New Roman", serif; }
.clkminnum { fill: var(--fg2); font-size: 9.5px; text-anchor: middle; dominant-baseline: central; }
.clknum24 { fill: var(--fg2); font-size: 8.5px; text-anchor: middle; dominant-baseline: central; font-variant-numeric: tabular-nums; }
.clkband { stroke: var(--clkface1); stroke-width: .6; }
.clkseam { stroke: var(--clkhand); stroke-width: 1.4; stroke-linecap: round; }
.clkwedge { fill: var(--accent); fill-opacity: .3; stroke: var(--accent); stroke-opacity: .7; stroke-width: .8; }
.clkwedge.hour { fill-opacity: .22; }
.clkmark { fill: var(--accent2); }
.clkhand line { stroke: var(--clkhand); stroke-linecap: round; }
.clkhand.hh line { stroke-width: 5.5; }
.clkhand.mh line { stroke-width: 2.8; }
.clkhand.sh line { stroke: var(--accent); stroke-width: 1.2; }
.clkpin { fill: var(--clkpin); }
.clockdigital { margin-top: 14px; font-size: clamp(44px, calc(var(--clk, 320px) * .19), 120px); font-weight: 300; line-height: 1; color: var(--clkdigital); font-variant-numeric: tabular-nums; letter-spacing: 1px; }
.clockdigital small { font-size: .32em; margin-left: .25em; letter-spacing: 0; }
.clockwords { font-size: clamp(17px, calc(var(--clk, 320px) * .05), 30px); color: var(--fg); margin-top: 8px; min-height: 0; }
.clockwords:empty { display: none; }
.clockdate { font-size: clamp(16px, calc(var(--clk, 320px) * .055), 30px); color: var(--clkdigital); margin-top: 8px; }
.clocknext { font-size: clamp(16px, calc(var(--clk, 320px) * .05), 28px); color: var(--accent2); margin-top: 8px; }
.clocknext:empty { display: none; }
.clockover { display: flex; flex-direction: column; gap: 3px; margin-top: 8px; font-size: clamp(13px, calc(var(--clk, 320px) * .036), 18px); color: var(--fg2); }
.clockover:empty { display: none; }
.clockover b { color: var(--fg); font-weight: 500; }
.ovkey { display: inline-block; width: 26px; height: 8px; border-radius: 4px; margin-right: 7px; vertical-align: middle; }
.clocknext.done, .cdrow.done .cdleft { animation: clkdone 900ms ease-in-out infinite alternate; }
@keyframes clkdone { from { opacity: 1; } to { opacity: .35; } }
.clockside { flex: 0 0 auto; display: flex; flex-direction: column; gap: 10px; }
.desk .clockside { width: 340px; overflow-y: auto; padding-top: 12px; }
.cdlist { display: flex; flex-direction: column; gap: 4px; }
.cdrow { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "name left" "when x"; gap: 0 12px; align-items: baseline; padding: 9px 10px 9px 12px; border-left: 4px solid var(--line); background: color-mix(in srgb, var(--fg) 4%, transparent); cursor: pointer; position: relative; }
.cdrow.on { border-left-color: var(--accent); }
.cdname { grid-area: name; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cdleft { grid-area: left; font-size: 17px; color: var(--accent2); text-align: right; white-space: nowrap; }
.cdrow small { grid-area: when; font-size: 13px; color: var(--fg2); }
.cdx { grid-area: x; justify-self: end; color: var(--fg2); font-size: 14px; padding: 4px 2px 0 10px; min-width: 32px; min-height: 28px; }
.cdnone { max-width: 340px; margin: 0; }
.cdtimers { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.cdtimers > span { font-size: 13px; color: var(--fg2); margin-right: 4px; text-transform: lowercase; }
.cdkinds { display: flex; gap: 18px; flex-wrap: wrap; }
.cddays { display: flex; gap: 6px; margin: 2px 0 8px; }
.cdwd { position: relative; }
.cdwd input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.cdwd span { display: inline-flex; width: 40px; height: 40px; align-items: center; justify-content: center; border: 2px solid var(--line); color: var(--fg2); text-transform: lowercase; cursor: pointer; }
.cdwd input:checked + span { border-color: var(--accent); color: var(--fg); background: color-mix(in srgb, var(--accent) 25%, transparent); }
.cdwd input:focus-visible + span { outline: 2px solid var(--fg); outline-offset: 2px; }
.clkexit { display: none; position: absolute; top: 10px; right: 12px; width: 44px; height: 44px; color: var(--fg2); font-size: 18px; z-index: 2; }
/* Full screen: the clock and what is counted down, nothing else. */
.app.clock.full, .app.clock:fullscreen { position: fixed; inset: 0; z-index: 9; padding: 16px; }
.app.clock.full .clockbar, .app.clock:fullscreen .clockbar, .app.clock.full .cdtimers, .app.clock:fullscreen .cdtimers, .app.clock.full .cdx, .app.clock:fullscreen .cdx { display: none; }
.app.clock.full .clkexit, .app.clock:fullscreen .clkexit { display: block; }
@media (orientation: landscape) { .app.clock.full .clockbody, .app.clock:fullscreen .clockbody { flex-direction: row; } .app.clock.full .clockside, .app.clock:fullscreen .clockside { width: min(34vw, 380px); justify-content: center; } }
@media (prefers-reduced-motion: reduce) { .clocknext.done, .cdrow.done .cdleft { animation: none; } }

/* --- the calendar tab: agenda and month, each calendar its own colour ------ */
.app.calendar { padding: 0 var(--pad) 24px; overflow-y: auto; }
.desk .app.calendar { padding: 0 16px 24px; }
.calbar { display: flex; align-items: center; gap: 12px; }
.calbar .pivots { padding-left: 0; }
.calchips { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 12px; max-width: 760px; }
.calchip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border: 1px solid var(--line); font-size: 13px; color: var(--fg2); }
.calchip i { width: 10px; height: 10px; background: var(--cal); opacity: .35; }
.calchip span { max-width: 180px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.calchip.on { color: var(--fg); border-color: var(--cal); }
.calchip.on i { opacity: 1; }
.calbody { position: relative; max-width: 560px; }
/* On a desktop there is room for both: the agenda, and the month beside it. */
.desk .calbody { display: grid; grid-template-columns: minmax(0, 560px) minmax(0, 480px); gap: 48px; max-width: none; align-items: start; }
.desk .calbody > [data-cpage] { display: block !important; }
.desk .calbar .pivots { display: none; }
.calhead { margin: 16px 0 6px; }
.calhead.today { color: var(--accent2); }
.calev { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 8px 6px 10px; border-left: 4px solid var(--cal); cursor: pointer; }
.calev:nth-of-type(even) { background: color-mix(in srgb, var(--fg) 4%, transparent); }
.calev:active { opacity: .7; }
.caltime { flex: 0 0 96px; font-size: 14px; color: var(--fg2); }
.calmhead { display: flex; align-items: center; justify-content: space-between; margin: 4px 0 8px; font-size: 22px; font-weight: 300; text-transform: lowercase; }
.calmhead button { width: 44px; height: 44px; font-size: 26px; color: var(--fg2); }
.calmonth { touch-action: pan-y; }
.calgrid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
.calwd { text-align: center; font-size: 12px; color: var(--fg2); padding-bottom: 2px; }
.calcell { aspect-ratio: 1; min-height: 40px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; padding: 4px 5px; background: color-mix(in srgb, var(--fg) 6%, transparent); text-align: left; }
.calcell span { font-size: 15px; }
.calcell b { display: flex; gap: 3px; }
.calcell b i { width: 7px; height: 7px; border-radius: 50%; }
.calcell.out { opacity: .4; }
.calcell.today { outline: 2px solid var(--accent); outline-offset: -2px; }
.calcell.sel { background: var(--accent); color: #fff; }
.calcell.sel b i { box-shadow: 0 0 0 1px #fff; }
.calevpage { padding-top: 10px; }
.caltitle { font-size: 30px; font-weight: 300; margin: 6px 0 10px; border-left: 6px solid var(--cal); padding-left: 10px; }
.calwhen { font-size: 17px; margin-bottom: 6px; }
.calwhere { color: var(--fg2); margin-bottom: 10px; }
.calnotes { white-space: pre-wrap; max-width: 560px; color: var(--fg); opacity: .9; }
.calform { display: flex; flex-direction: column; gap: 4px; max-width: 560px; }
.calform input, .calform select, .calform textarea { font: inherit; font-size: 16px; padding: 8px 10px; border: 2px solid var(--line); background: var(--bg); color: var(--fg); width: 100%; }
.calform input:focus, .calform select:focus, .calform textarea:focus { border-color: var(--accent); outline: none; }
.calform .check { display: flex; gap: 8px; align-items: center; margin: 6px 0; }
.calform .check input { width: auto; }
.caltimes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.caltimes[hidden] { display: none; }
.formbtns { margin-top: 10px; }

/* Cameras and what is playing, laid on the floors of their rooms. */
.plan .room .camtile > rect.camback { fill: rgba(0,0,0,.55); }
.plan .room.pictured text { pointer-events: none; }
.whochip.energy b { font-weight: 600; }
/* Cameras not in a room on the plan: a row of stills under it. */
.camstrip { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding-top: 8px; }
.camstrip::-webkit-scrollbar { display: none; }
.camcard { flex: 0 0 auto; width: 220px; text-align: left; padding: 0; }
.camcard .rcam { margin: 0 0 4px; max-width: none; pointer-events: none; }
.camcard small { display: block; font-size: 12px; color: var(--fg2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.camcard small b { color: var(--fg); font-weight: 400; }
.root:not(.desk) .camcard { width: 160px; }

/* The energy tab: a Start screen of live tiles in the accent colour, dials
   and charts in white on them. Tiles are 2, 4 units wide and 1-3 tall; on a
   phone the wide ones take the full width. */
.tabpane.energy.on { overflow-y: auto; overscroll-behavior-y: contain; position: relative; }
.etiles { display: grid; grid-template-columns: repeat(var(--ecols, 4), minmax(0, 1fr)); grid-auto-rows: var(--eunit, 80px); grid-auto-flow: row dense; gap: 6px; padding: 10px var(--pad) calc(40px + env(safe-area-inset-bottom)); }
.desk .etiles { padding: 16px 16px 40px; gap: 8px; }
.etile { grid-column: span 2; grid-row: span 1; background: var(--accent); color: #fff; padding: 10px 12px; position: relative; overflow: hidden; display: flex; flex-direction: column; min-width: 0; animation: etileIn 400ms cubic-bezier(.1,.9,.2,1) both; }
.etile.w4 { grid-column: span 4; }
/* A small tile on a narrow phone: the big figure smaller, so the rest fits
   (written .etile.w2 … to win over the plain rules further down). */
.etile.w2 { container-type: inline-size; }
@container (max-width: 160px) {
  .etile.w2 .ebig { font-size: 30px; }
  .etile.w2 .esunkey { font-size: 11px; gap: 0 8px; line-height: 1.25; }
  .etile.w2 .esunbar { margin: 5px 0 4px; height: 8px; }
  .etile.w2 .esub, .etile.w2 .ecap { font-size: 11px; line-height: 1.25; }
  .etile.w2 h3 { font-size: 12px; }
}
.etile.h2 { grid-row: span 2; }
.etile.h3 { grid-row: span 3; }
.etile:nth-child(2) { animation-delay: 40ms; } .etile:nth-child(3) { animation-delay: 80ms; } .etile:nth-child(4) { animation-delay: 120ms; } .etile:nth-child(n+5) { animation-delay: 160ms; }
@keyframes etileIn { from { opacity: 0; transform: perspective(800px) rotateY(-28deg) translateX(-8px); } to { opacity: 1; transform: none; } }
.etile.still { animation: none; }
@media (prefers-reduced-motion: reduce) { .etile { animation: none; } }
.etile.alert { background: color-mix(in srgb, var(--accent) 55%, #000); }
.etile[data-echeck] { cursor: pointer; }
.etile h3 { margin: 0; font-size: 13px; font-weight: 600; text-transform: lowercase; opacity: .9; flex: 0 0 auto; }
.etile .esub { font-size: 13px; opacity: .85; margin-top: 2px; }
.edial { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
.edial .gauge { width: 100%; height: 100%; max-height: 100%; color: #fff; }
.edial .gauge .gbig { font-size: 19px; }
.desk .etile h3 { font-size: 14px; }
.desk .ebig { font-size: 48px; }
.esplit { display: flex; flex-wrap: wrap; gap: 2px 12px; font-size: 12px; opacity: .9; flex: 0 0 auto; }
.esplit b, .efacts b { font-weight: 600; }
.esplit .eicon { width: 14px; height: 14px; fill: currentColor; vertical-align: -2px; margin-right: 3px; }
/* A tile's heading with a choice beside it (the history's range). */
.ehead { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: 0 0 auto; }
.erange { display: flex; gap: 2px; }
.erange button { font: inherit; font-size: 12px; color: inherit; background: none; border: 0; padding: 2px 6px; opacity: .7; cursor: pointer; text-transform: lowercase; }
.erange button[aria-pressed="true"] { opacity: 1; font-weight: 600; box-shadow: inset 0 -2px 0 currentColor; }
.erange button:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.efacts { display: flex; flex-wrap: wrap; gap: 2px 14px; font-size: 13px; opacity: .92; margin: 2px 0 4px; flex: 0 0 auto; }
.ebig { font-size: 40px; font-weight: 200; line-height: 1.05; font-variant-numeric: tabular-nums; display: flex; align-items: baseline; gap: 4px; flex-wrap: wrap; margin-top: 2px; }
.ebig small { font-size: 15px; font-weight: 400; opacity: .85; }
.ebig.ecost { font-size: 28px; }
.efill { flex: 1 1 auto; }
.ecap { text-align: center; font-size: 13px; opacity: .9; margin-top: 4px; flex: 0 0 auto; }
.root:not(.desk) .ebig.ecount { font-size: 24px; }
.root:not(.desk) .etile:not(.h2):not(.h3) .esub { font-size: 12px; }
.ebig.ecount { font-size: 30px; margin-top: 0; }
.etile:not(.h2):not(.h3) { padding: 7px 12px 6px; }
.eline1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.eparts { margin-top: 6px; line-height: 1.35; }
.etrend { font-size: 12px; opacity: .92; }
.echart { position: relative; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; margin-top: 2px; }
.echart svg { flex: 1 1 auto; min-height: 0; width: 100%; display: block; overflow: visible; }
.echart .ehit { fill: transparent; }
.echart .ebar { fill: #fff; opacity: .8; }
.echart .past .ebar { opacity: .45; }
.echart .now .ebar { opacity: 1; }
.echart .mark .ebar { fill: #fff; opacity: 1; stroke: color-mix(in srgb, var(--accent) 40%, #000); stroke-width: .4; vector-effect: non-scaling-stroke; }
.echart .eghost { fill: none; stroke: #fff; stroke-opacity: .7; stroke-width: 1; stroke-dasharray: 2 2; vector-effect: non-scaling-stroke; }
@media (hover: hover) { .echart .eslot:hover .ebar { opacity: 1; } }
.echart .earea { fill: #fff; opacity: .22; }
.echart .eline { fill: none; stroke: #fff; stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.eticks { position: relative; height: 15px; font-size: 11px; opacity: .85; font-variant-numeric: tabular-nums; flex: 0 0 auto; }
.eticks span { position: absolute; top: 2px; transform: translateX(-50%); white-space: nowrap; }
.elegend { display: flex; gap: 12px; font-size: 12px; opacity: .92; flex: 0 0 auto; margin: 2px 0 4px; }
.elegend .lk { display: inline-block; width: 10px; height: 10px; margin-right: 5px; vertical-align: -1px; }
.elegend .lk.solid { background: #fff; }
.elegend .lk.ghost { border: 1px dashed #fff; }
/* The sun's day as one bar, split where it went, with a key: white for the
   house, softer for the battery, faintest for the grid; a gap between. */
.esunbar { display: flex; gap: 2px; height: 10px; margin: 8px 0 6px; flex: 0 0 auto; }
.esunbar i { min-width: 3px; background: #fff; }
.esunbar i:first-child { border-radius: 2px 0 0 2px; }
.esunbar i:last-child { border-radius: 0 2px 2px 0; }
.esunbar .b, .esunkey .b { background: rgba(255, 255, 255, .6); }
.esunbar .c, .esunkey .c { background: rgba(255, 255, 255, .3); }
.esunkey { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 12px; opacity: .92; flex: 0 0 auto; }
.esunkey i { display: inline-block; width: 9px; height: 9px; margin-right: 4px; background: #fff; vertical-align: -1px; }
.esunkey b { font-weight: 600; }
.nowrap { white-space: nowrap; }
.elist { flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: thin; margin-right: -6px; padding-right: 6px; }
.etile .erow { display: grid; grid-template-columns: 1fr auto; gap: 0 10px; width: 100%; text-align: left; padding: 5px 0 6px calc(var(--depth, 0) * 14px); font: inherit; color: #fff; }
.etile button.erow { cursor: pointer; }
.etile .erow .ename { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
.etile .erow .evalue { font-size: 13px; opacity: .9; font-variant-numeric: tabular-nums; }
.etile .erow .ebarline { grid-column: 1 / -1; display: block; height: 3px; margin-top: 3px; background: rgba(255,255,255,.22); }
.etile .erow .ebarline::before { content: ''; display: block; height: 100%; width: var(--pct); background: #fff; }
.etile .erow.quiet .ename { opacity: .8; font-style: italic; }
.etile .erow.quiet .ebarline::before { background: rgba(255,255,255,.55); }
@media (hover: hover) { .etile button.erow:hover .ename { text-decoration: underline; } }
.etip { position: absolute; z-index: 5; pointer-events: none; background: var(--bg); color: var(--fg); border: 1px solid var(--line); padding: 4px 8px; font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.root:not(.desk) .etile.w2 { grid-column: span 2; }
.root:not(.desk) .etile.w4 { grid-column: span 4; }
.root:not(.desk) .etile.h3 { grid-row: span 4; }
.esub { font-size: 13px; color: var(--fg2); margin: 4px 0; }
.echeckpage .pbtn { margin-top: 6px; }
.echead { font-size: 15px; font-weight: 400; color: var(--fg2); text-transform: lowercase; margin: 14px 0 0; }
.unplacedpage { max-width: 620px; }
.placerow { padding: 10px 0 12px; border-bottom: 1px solid var(--line); }
.placehead { display: flex; justify-content: space-between; gap: 12px; font-size: 17px; }
.placehead .evalue { color: var(--fg2); font-variant-numeric: tabular-nums; }
.placerow .eid { display: block; color: var(--fg2); font-size: 12px; margin: 2px 0 6px; overflow-wrap: anywhere; }
.placerow.off .ename, .placerow.off .evalue { color: var(--fg2); }
.placesel { font: inherit; font-size: 16px; padding: 8px 10px; border: 2px solid var(--line); background: var(--bg); color: var(--fg); min-height: 44px; }
.enote { color: var(--fg2); }
.ecact { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 4px; }
.ecact label { display: flex; align-items: center; gap: 8px; margin: 0; }
.ecact select { font: inherit; font-size: 15px; padding: 6px 8px; border: 2px solid var(--line); background: var(--bg); color: var(--fg); max-width: 100%; min-width: 0; }
.ecact .pbtn { margin: 0; }
.root:not(.desk) .ecact select { min-height: 44px; }

/* --- phones: everything a thumb has to hit is at least about 44 px ---------- */
.root:not(.desk) .hub { gap: 0; padding: 2px calc(var(--pad) - 8px) 0; }
.root:not(.desk) .hub button { font-size: 22px; padding: 10px 8px 8px; }
.root:not(.desk) .back { width: 44px; height: 44px; }
.root:not(.desk) .apptitle { gap: 10px; padding-top: 8px; }
.root:not(.desk) .app.intab .pivots button { padding: 8px 0; }
.root:not(.desk) .planmodes { gap: 2px; margin: 0 0 2px -8px; flex: 0 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.root:not(.desk) .planmodes::-webkit-scrollbar { display: none; }
.root:not(.desk) .planmodes button { flex: 0 0 auto; white-space: nowrap; }
.root:not(.desk) .planmodes button { padding: 12px 8px 10px; }
.root:not(.desk) .planmodes button.on { border-bottom: 0; box-shadow: inset 0 -2px 0 var(--accent); }
.root:not(.desk) .housebar { flex-wrap: nowrap; align-items: center; gap: 4px; }
.root:not(.desk) .housebar .link { padding: 12px 6px; white-space: nowrap; }
.root:not(.desk) .sketchnote { display: none; }
.root:not(.desk) .whochip { padding: 10px 12px; font-size: 14px; }
.root:not(.desk) .wholist { padding-bottom: env(safe-area-inset-bottom); }
/* Many calendars: one row to slide along, not five rows of chips. */
.root:not(.desk) .calchips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-right: calc(var(--pad) * -1); padding-right: var(--pad); }
.root:not(.desk) .calchips::-webkit-scrollbar { display: none; }
.root:not(.desk) .calchip { flex: 0 0 auto; padding: 10px 12px; font-size: 14px; }
.root:not(.desk) .pbtn { min-height: 44px; padding: 9px 14px; }
.root:not(.desk) .calmhead button { width: 48px; height: 48px; }
.root:not(.desk) .calform .check { min-height: 44px; font-size: 17px; }
.root:not(.desk) .calform .check input { width: 24px; height: 24px; }
.root:not(.desk) .formbtns .pbtn { width: 100%; }
.root:not(.desk) .field input, .root:not(.desk) .field select { min-height: 44px; }
.root:not(.desk) .link { padding: 10px 0; }
.ppage, .app.calendar, .plist { overscroll-behavior-y: contain; }
.ppage { padding-bottom: calc(40px + env(safe-area-inset-bottom)); }
.calbar, .calchips { flex: 0 0 auto; }
.root:not(.desk) .housebar .link { margin: 0; align-self: center; position: static; }
.root:not(.desk) .listmodes button { padding: 8px 0; }
`;