# Mosaic

A live-tile Start screen for Home Assistant, after Windows Phone 10.

**[Try it on a demo home →](https://housefly.vome.io/mosaic)** No account needed: the link signs you in as a guest on a simulated house hosted by [Vome](https://vome.io), so tap away. It works best on a phone.

<p>
<img src="docs/start.jpg" width="190" alt="Start: live tiles for the date, the assistant, the weather, people, what's playing and each room, with start, house and settings along the top">
<img src="docs/back.jpg" width="190" alt="The Hallway tile turned over: a gauge set to 21 degrees, the room at 20.5, with warmer and cooler buttons">
<img src="docs/house.jpg" width="190" alt="The house tab on a phone: each floor drawn flat, rooms lit where the lights are on">
<img src="docs/climate.jpg" width="190" alt="A room opened like an app, on its climate pivot: a large gauge with steps, and the thermostat underneath">
</p>
<p>
<img src="docs/claude.jpg" width="190" alt="Asking Claude what is left on downstairs">
<img src="docs/customise.jpg" width="190" alt="Customising Start: a tile resized, with its unpin and resize handles">
<img src="docs/energy-phone.jpg" width="190" alt="The energy tab on a phone: dials for the power drawn from the grid now (with the sun's and the battery's under it) and today's price, the last 24 hours of power, the spot price by hour, today's use and cost, and what the sun made today">
<img src="docs/check.jpg" width="190" alt="The energy check: a lamp whose plug was replaced, with the new plug in the same room offered to count it by, and an aquarium whose Integral counter can be pointed at its new plug">
<img src="docs/clock-phone.jpg" width="190" alt="The clock tab on a phone, in the light theme, with the day ahead on: 13 to 24 inside the 1 to 12, the spot price and the temperature as coloured rings (the morning outside the rim, the afternoon inside), a wedge from the minute hand for the school run in 15 minutes, and under it the price now, the cheapest and dearest hours, and the coldest and warmest">
</p>
<img src="docs/people.jpg" width="780" alt="The house tab on a desktop: the floors stacked and tilted, showing who is where: a person with their picture, a set of keys, and a radar seeing someone in the office">
<img src="docs/energy.jpg" width="780" alt="The energy tab on a desktop, for a house with solar panels and a battery: dials for power now and the price now, the last 24 hours, the spot price, today's use, what the sun made and where it went, the battery 64% full and charging, today against yesterday hour by hour, this year by month with last year's months behind, rooms by power now and each device's use today">
<img src="docs/clock.jpg" width="780" alt="The clock tab on a desktop: a dark face with roman numerals and the minutes numbered round the edge, the school run fifteen minutes off as a wedge from the minute hand, the time in digits and words, and countdowns beside it: a pasta timer, the dentist, and Christmas in 29 days, 30 sleeps">
<img src="docs/calendar.jpg" width="780" alt="The calendar tab on a desktop: the agenda of the coming weeks beside the month, each calendar in its own colour">
<img src="docs/settings.jpg" width="780" alt="Settings, device first: devices grouped by room, with a search and a button to add a helper">
<img src="docs/desktop.jpg" width="780" alt="On a desktop: the device list beside the tiles, in the light theme with a magenta accent">

- **Live tiles:** small, medium, wide and large tiles in one accent colour. They flip or peek between faces: a room turns over to its temperature or what's playing, the date to your next event, a camera tile shows its picture.
- **Tiles turn over:** tap a tile and it flips to its controls: a lamp's switch and brightness, a room's lights and plugs, play/pause and volume, a thermostat's setpoint, a blind's open/stop/close. Tap the face again to go in. (`tap: act` brings back one-tap toggling.)
- **Heating on the back:** a room you can heat turns over to a gauge: what it is set to, large, with the room's temperature on the arc, and a step warmer or cooler beside it (quick taps add up and go as one change). It uses a thermostat in the room, or whatever you pick on the room's settings page (a water heater, or a setpoint helper an automation heats to); the same page picks which of the room's own sensors give its temperature and humidity. A thermostat whose setting an automation drives from a *desired temperature* helper (`input_number.<thermostat>_desired_temperature`) is set through that helper, so your automation doesn't undo it. A thermostat's own tile turns over to the same gauge, and a room's climate pivot opens on it, with the name of what it sets above it; tap either for Home Assistant's dialog.
- **Plan the day's heating:** under the gauge in a room's climate pivot, *plan the day* (folded until you tap it, with what is planned under its name) opens a bar for each of the next 24 hours, as long as the warmth wanted then, like a graphic equaliser with time for frequency. Drag a finger across the bars and each one it crosses comes to where your finger is; the first part of a bar is *auto* (no plan for that hour). A line over the bars shows where the room is *likely* to be: warming early enough to reach a planned hour, then drifting down towards where it settles with the heating off. Mosaic learns the room from its last ten days of history (Home Assistant's hourly means of the room's thermometer, an outdoor one and, where there is one, the heating's power): how fast it warms, how fast it loses heat, and the temperature it settles at, which follows the outdoor forecast (a hall inside a house settles well above the outdoor temperature). A heating that holds the room (a thermostat, a frost guard) answers it hour by hour, so the losses are learnt from the hours the heating was at its lowest or the room clearly fell, the warming from the hours it was well on, and how the resting temperature follows the outdoors from what it took to hold the room. Between plans it is taken to be left unheated but kept above what it is usually kept at (a frost guard); with too little history to learn from, it is taken to sit there. Beside each hour is its spot price as a bar (teal cheap, orange dear), with a scale under it. An admin's cog shows what was learnt and from which entities (and which thermometer and outdoor sensor it learns from), and sets what the plan follows: the room's heating, the prices, how fast the room warms (degrees an hour) and cools (its time constant, in hours), learnt, a number, or read from a helper of your own that learns them, and what it is kept at between plans. Folded, it shows the day as a strip of little bars and what is planned, briefly. The plan is kept in a text helper beside the setpoint, `input_text.<setpoint>_plan` (an admin makes it with one tap), as `2026-11-28T09:00/60/20,20,20,,18`: the first hour, the minutes in each step, then a temperature for each (empty: no plan). Mosaic only writes it: your heating automation reads it, and can start warming early, on the cheapest hours, to be warm by a planned hour. In a template, the temperature wanted now is:

  ```jinja
  {% set p = states('input_text.bio2_desired_temperature_plan').split('/') %}
  {% if p | count == 3 %}
    {% set i = ((now().timestamp() - as_timestamp(p[0] ~ ':00')) / (p[1] | int * 60)) | int %}
    {% set v = p[2].split(',') %}
    {{ v[i] | float(none) if 0 <= i < v | count else none }}
  {% endif %}
  ```
- **Tabs:** *start*, *house*, *energy*, *calendar*, *clock* and *settings* along the top, as pivot headers (on a phone the row slides). Tap the one you're on to go back to its top.
- **Energy:** a Start screen for the house's power, in live tiles. Dials for what it is drawing from the grid now and where today's price sits between its cheapest and dearest; the last 24 hours of power; the spot prices for today and tomorrow, with the cheapest hour still to come; today's use and cost against yesterday by the same time, hour by hour with yesterday's behind; with solar panels, what the sun made today and where it went (the house, the battery, back to the grid) and how self-sufficient the house was; with a battery, how full it is, whether it is charging or giving and how much, and what went in and out today; the history, as the last 30 days, this year by month with last year's months behind (and how this year stands against last year by the same day), or every year the recorder has kept (each screen keeps its choice); rooms by power now; and each device's use today, with devices counted inside another shown under it. Hover (or touch) a chart for its figures. It reads Home Assistant's own Energy dashboard setup and statistics, so its numbers agree with that dashboard. *not in a room* lists what uses power with no room set, and lets an admin give each one a room. The *check* tile finds what the Energy dashboard has lost (a power sensor renamed or gone, an energy counter that has stopped, something counting more than what it is set inside) and what uses power that nothing counts. A plug seen through two integrations (its power locally, its total through the cloud) is put together, and one that reads the same as something already counted is flagged rather than offered. An admin can add one in a tap, set inside another if it is plugged in behind it; and when a counted device's plug has been replaced, swap the new one in, keeping its name and moving what is set inside it along (the uncounted plug in the same room is offered first). Local before cloud: a plug whose power is read at home but whose total only comes through the cloud, or one that reports only power, is counted by an *Integral* helper Mosaic makes from its power reading (the same helper you would make by hand), not by the cloud total; and an entry already counted by an Integral helper, or by [Energy Sensor Generator](https://github.com/Vortitron/energy-sensor-generator) 0.2.1 or later, is pointed at the new plug's power, so it carries on with its history. A device whose plug isn't answering (unplugged, most likely) is shown as *offline*, not broken: its counter is still there and counts again when it is back.
- **The clock:** a large analogue clock to learn the time from, with the time in digits and the date under it. Numbers 1–12, roman numerals or none; *minutes* marks every minute and numbers them 5, 10 … 60 round the edge; *words* says it ("quarter to nine in the morning", "twenty-three minutes past four in the afternoon"). Each screen keeps its own choice. **Countdowns** to a day ("Christmas: 29 days, 30 sleeps") or to a time every day or on chosen days (bedtime, the school run), quick timers (1 to 60 minutes, which ring on the screen that started them), Home Assistant's own timers, and each calendar's next event. The nearest is drawn on the face as a wedge from the hand that measures it, the minute hand within the hour and the hour hand within twelve, so the time left can be seen going; tap another to show that one. An admin's countdowns are saved in the dashboard for every screen; anyone else's stay on their screen. *Full screen* keeps the screen awake, a clock for the wall. **The day ahead:** *13–24* puts the afternoon's hours inside the 1 to 12, as on a railway clock; *prices* (the Energy dashboard's spot price, or any Nord Pool–style entity with the day's prices) and *temperature* (a weather entity's hourly forecast) lay the next 24 hours round the face as coloured rings: the morning outside the rim by the 1 to 12, the afternoon inside by the 13 to 24, a line across where now is. Prices go from teal (cheap for the day) through grey to orange (dear), temperatures from blue (frost) through grey to red; underneath, the price now, the cheapest and dearest hours, the coldest and warmest. They show only when the home has them.
- **The calendar:** an agenda of the month ahead and a month you can page through (side by side on a desktop), each calendar in its own colour; tap the chips to choose which show (each viewer's choice is kept). Tap an event for its details, and delete it where the calendar allows; *+ event* adds one to a calendar that takes them (Local Calendar, Google, CalDAV and others). The date tile opens it.
- **The house, drawn:** the *house* tab is your floor plan, coloured by which lights are on, the temperature or the humidity. On a wide screen the floors are stacked and tilted, and pointing at one lifts it; on a phone they sit flat, one above the other, as big as the screen allows. Pinch (or use the wheel) to zoom in on a small room and drag to move about; *fit* puts it back. A *people* view shows who is where (see below). The *cameras* view lays each room's camera stills (and the artwork of whatever is playing) on its floor, refreshed every ten seconds; pinch in to look closer. Cameras whose room isn't drawn are in a row under the plan. The *energy* view colours each room by the power it is using now, with the rooms listed under the plan, most first. It takes its devices from Home Assistant's Energy dashboard when you have set that up (each counted once, even where one is inside another), and otherwise from the power sensors in each room, leaving out grid meters, limits and forecasts. Tap a room to open it.
- **Rooms are apps:** tap a room tile for a full-screen room with pivots (lights, power, climate, media, security...) that you swipe between. Tapping a name opens Home Assistant's own dialog. A camera's still fades in over the last one and says when it is from (for a snapshot camera that hasn't changed, *same since …*); tap it for the live view.
- **Settings mode, page by page:** in a room or a device opened as an app, an admin's cog (or holding a row) shows each thing's entity id, tap to copy it; a handle to drag it up or down; and an eye to hide it from the page. The order and what is hidden are saved in the dashboard.
- **Settings mode on every tab:** the cog at the end of the tab headers. On Start it is customising (as holding a tile is), and each tile shows what it shows by id: tap that to copy it or to show something else. On energy (or hold a tile) it lists the tiles with the entity ids each reads, to copy, drag into order or hide; on the calendar, the calendars, likewise (hidden for everyone). On the clock (or hold the face) it is what the clock reads, the weather and the prices, and how every screen's face starts. On the house it opens the plan editor. A change is saved straight away and settings mode stays open.
- **The A–Z list:** swipe left (on a desktop it sits beside the tiles) for everything in the house, with search and a letter jump list. It lists **devices** (a smart plug is one row, not five sensors; tap it to open it like a room) or every **entity**: switch at the top, and each viewer's choice is remembered.
- **Numbers read as bars:** in the A–Z list, a number with a range (a setpoint, a fade time, a battery or humidity in %) shades its row as far as its value.
- **An assistant where Cortana was:** a tile and the search box talk to your home's Assist agent. If that agent is Claude (the Anthropic integration), the tile says Claude. When the Assist pipeline has speech-to-text there is a microphone too, and with text-to-speech, spoken questions get spoken answers. It all goes through Home Assistant's own pipeline (Whisper, Home Assistant Cloud, whatever you set up there), never a browser speech service.
- **Settings, device first:** admins get a *settings* tab (and tile) that replaces Home Assistant's Integrations, Devices, Entities and Helpers pages. Find the thing first, not the integration it came from: devices by room (newly found ones at the top), every integration A–Z with its logo, rooms by floor, and what needs you (failed set-ups, repairs, updates). Rename, move, hide, add helpers and integrations without a page load.
- **Made for a phone:** the address keeps the tab, room and pivot you are on (`#mosaic=start/room/kitchen/climate`), so a reload or a bookmark opens there; everything you tap is thumb-sized, the tabs fit a narrow screen, the phone's back button closes the room or event you have open rather than leaving the dashboard, and a swipe turns the calendar's month.
- **No setup:** with no config, Mosaic lays your home out from its floors and areas.
- **Customise it like a phone:** hold a tile and Start comes loose. Drag tiles to move them (drag to the top or bottom edge and Start scrolls), tap ↘ to resize, ✕ to unpin, type over a group's name to rename it, *+ group* for a new one, then *done*. Hold anything in the list to *pin to start*. *automatic* goes back to the layout Mosaic picks. Changes are saved into the dashboard, so only admins can make them.

<!-- ha-marketplace:exclude-start -->
## Install

**Home Assistant 2026.11 and later:** open Settings → Marketplace, search for **Mosaic** and install it.

**Earlier versions, with HACS:** open HACS, search for **Mosaic** and download it.

Either way the card's resource is registered for you.

**From the repository, if the search doesn't find it** (an older HACS catalogue, say): add `https://github.com/Vortitron/mosaic` as a custom repository of type *Dashboard* in the Marketplace or HACS, then install Mosaic from there. On the Marketplace, custom repositories need GitHub connected, and only get update checks while it is.

**By hand:** download `mosaic.js` from the [latest release](https://github.com/Vortitron/mosaic/releases/latest) into `/config/www/mosaic/`, and add `/local/mosaic/mosaic.js` as a JavaScript module resource (Settings → Dashboards → ⋮ → Resources).

<!-- ha-marketplace:exclude-end -->

## Make a Mosaic dashboard

Settings → Dashboards → *Add dashboard* → *New dashboard from scratch*. Open it, choose ⋮ → *Raw configuration editor*, and replace everything with:

```yaml
strategy:
  type: custom:mosaic
```

From then on the pencil (*Edit dashboard*) opens Mosaic's settings: accent colour, theme, the assistant and the rest. To change the tiles, hold one on the dashboard itself.

Or add a *Mosaic Start* card to a view of your own; panel views suit it best.

## Options

```yaml
type: custom:mosaic-start
accent: cobalt          # lime green emerald teal cyan cobalt indigo violet pink magenta
                        # crimson red orange amber yellow brown olive steel mauve taupe, or '#rrggbb'
theme: auto             # dark | light | auto (follows Home Assistant)
columns: 6              # small-tile columns on a phone: 6 (three medium tiles across) or 8
list: devices           # what the A–Z list starts on: devices | entities
light_colours: false    # true: a lit lamp's tile takes the lamp's colour
wallpaper: /local/me.jpg  # or an image.* / camera.* entity: seen through the tiles, as on Windows Phone 10
assistant:              # false hides the assistant
  agent_id: conversation.claude   # default: your preferred Assist pipeline's agent
  name: Claude
  voice: true                    # the microphone, when the pipeline can hear
  speak: true                    # spoken answers to spoken questions
tap: flip               # flip: a tap shows the controls on the back | act: a tap toggles or opens
tile_style: soft        # soft (a gentle wash) | flat (solid accent, the old look)
rooms:                  # per room (set from the room's settings page and its settings mode)
  office:
    heating: input_number.office_setpoint   # what the room tile turns over to
    order: [light.desk, light.ceiling]      # its things in this order (the rest after)
    hide: [sensor.desk_plug_voltage]        # left out of the room
device_pages:           # the same order and hide for a device opened as an app, by device id
energy:                 # the energy tab's tiles (set from its settings mode)
  order: [now, prices, today]   # now power pricenow prices today sun battery hours days (the history) rooms devices check
  hide: [check]
calendar:               # the calendars (set from its settings mode)
  order: [calendar.family]
  hide: [calendar.holidays_se]  # never shown, to anyone
settings: true          # false hides the settings tab and tile (they are only ever shown to admins)
brand_icons: true       # false: integrations get a letter instead of their logo from brands.home-assistant.io
show_plan: true         # false: no house tab
show_calendar: true     # false: no calendar tab (it shows when the home has calendars)
show_energy: true       # false: no energy tab (it shows when the home has an Energy dashboard or power sensors)
show_clock: true        # false: no clock tab
clock:                  # the clock's defaults (each screen can change its own)
  numbers: arabic       # arabic (1–12) | roman (I–XII) | none
  minutes: false        # true: every minute marked, and 5, 10 … 60 round the edge
  words: false          # true: the time in words under it
  seconds: true         # false: no second hand
  hours24: false        # true: 13–24 inside the 1–12
  prices: false         # true: the spot price over the day ahead, round the face
  temperatures: false   # true: the hourly forecast's temperatures, round the face
  price_entity: sensor.nordpool_kwh_se3_sek   # optional: which prices (else the Energy dashboard's)
  weather_entity: weather.home                # optional: which forecast (else the best with an hourly one)
  calendars: true       # false: the calendars' next events aren't counted down to
  countdowns:           # made from the clock tab's + countdown (admins), or written here
    - { name: Christmas, date: '2026-12-24' }            # a day (time: '15:00' for a time on it)
    - { name: Bedtime, time: '19:30' }                   # every day
    - { name: School run, time: '08:15', days: [1, 2, 3, 4, 5] }   # 1 = Monday
back_button: true       # false: no round back button on a phone (its own back gesture still closes things)
price_entity: sensor.nordpool_kwh_se3_sek   # optional: the spot prices the clock and heating plans use (else the Energy dashboard's)
heat_plans:             # set from a plan's cog: per setpoint, how the room warms and cools
  input_number.bio2_desired_temperature:
    warm: input_number.bio_heat_rate     # degrees an hour, a number or an entity (default: learnt, else 2)
    cool: input_number.bio_thermal_tau   # time constant in hours, a number or an entity (default: learnt, else 4)
    idle: 13                             # held at between plans (default: learnt, unheated above a frost guard; else what it is set to now)
    room_sensor: sensor.bio_hall_temperature   # what it learns from (default: the room's thermometer)
    outdoor: sensor.outdoor_temperature        # (default: an outdoor thermometer, the one nearest the weather's reading)
    prices: false                        # no prices beside this plan
plan_view: stack        # stack (floors tilted on top of each other, on wide screens) | flat
floorplan_from: my-plan # a dashboard whose config holds a floor plan (see below)
floorplan:              # or the plan itself; false turns plans off
groups:                 # leave out to have Mosaic lay the home out itself
  - name: downstairs
    tiles:
      - area: kitchen     # a room tile; tap opens the room
        size: wide        # small | medium | wide | large
      - entity: light.sofa
      - entity: camera.garden
        size: wide
      - type: clock       # clock | assistant | media (whatever is playing) | settings
        calendars: [calendar.family]   # the date tile's next event: only these calendars
```

Tap a tile to turn it over to its controls, and tap its face again to open it. Holding a tile customises Start (admins), or opens Home Assistant's dialog for it (everyone else; `editable: false` makes that the rule for admins too). Locks, alarms and climate never act on a tap; they open the dialog instead. A switch that looks like it runs the house (servers, a fridge, a boiler, an EV charger and the like) asks before it switches.

## The floor plan

With no plan, Mosaic sketches one from your floors and areas: each floor a block of rooms, sized by how much is in them, with gardens down one side. It says it is a sketch. An admin taps *draw it properly* to open the editor:

- drag rooms to move them, drag a corner to resize, *+ part* for L-shaped rooms, and pick which Home Assistant area each room is;
- add a backdrop (a photo or scan of your plan, uploaded to Home Assistant) and trace over it;
- or *import* a plan as JSON, in [house.wad](https://github.com/Vortitron/house.wad)'s format.

*Save* writes the plan into this dashboard's config. Nothing goes in `/config/www`, which anyone can read without signing in.

A plan looks like this (metres; `rects` are `[x1, y1, x2, y2]`):

```yaml
floorplan:
  levels:
    up: { floor: 2.7 }
  rooms:
    - { id: kitchen, name: Kitchen, area: kitchen, rects: [[0, 0, 4, 3.5]] }
    - { id: bedroom, name: Bedroom, area: bedroom, level: up, rects: [[0, 0, 4, 4]] }
  scanners:              # optional: where each Bluetooth listener is (by its name in Bermuda)
    Kitchen Proxy: [3.8, 0.2]
  radars:                # optional: mmWave presence sensors, by entity prefix
    - { radar: office_radar, at: [5.2, 0.2], facing: 45, level: up }   # facing: degrees
```

### Who is where

The plan's *people* view puts people and things in the room they're in:

- **People** are shown with their picture from Home Assistant, or their initials.
- **Phones** that broadcast a beacon (the companion app's *BLE transmitter* sensor) and are followed by [Bermuda](https://github.com/agittins/bermuda) are shown as the person whose phone it is, placed by their distance to each listener. Listeners the plan doesn't place count as the middle of their device's room. The room is held for a minute and a half when the reading drops out.
- **Things** with a Bermuda or `mqtt_room` area sensor (car keys, a tag on the dog) are shown as diamonds. Tap one in the list underneath to find it.
- **Radar presence sensors** (LD2410, LD2450) listed under `radars:` show where someone is. If a phone is in that room, it's them; if not, a *?* says someone is there.

People tiles say which room they're in too, plan or no plan.

## Let Claude lay it out

The auto layout is a start. If Claude can reach your home (the Vome MCP, or any Home Assistant MCP server that can save dashboards), ask it something like *"Make me a Mosaic start screen: the rooms I use most as wide tiles, the kettle and the front door on the first screen."* It writes the `groups:` above and saves the dashboard. Nothing in the card needs to change for that.

## Privacy

Mosaic makes no requests outside your Home Assistant. Its typeface (Selawik) is bundled inside the card, and the assistant goes through Home Assistant's Assist, so the only AI that hears you is the one you set up there.

## Credits

- Typeface: [Selawik](https://github.com/microsoft/Selawik), © Microsoft, SIL Open Font License 1.1 (`fonts/OFL.txt`). It is Segoe UI's open-source stand-in; where Segoe UI is installed, it is used instead.
- Prior art: [Metrology](https://github.com/Madelena/Metrology-for-Hass) by Madelena, the Metro theme for Home Assistant.

Mosaic is not affiliated with Microsoft. Windows Phone and Cortana are Microsoft trademarks.

<!-- ha-marketplace:exclude-start -->
## Developing

```sh
npm install
npm run build        # dist/mosaic.js
npm test             # the model, in node
python3 -m http.server 18766   # then open /tools/harness/ (fake home; ?theme=light&accent=lime&cols=8)
```

`tools/hatest.cjs`, `tools/listtest.cjs` and `tools/haedittest.cjs` drive a real Home Assistant with Playwright (login, room toggle, Assist, the device list, saving a customised Start). `tools/edittest.cjs` runs the customising against the harness, `tools/touchtest.cjs` the phone gestures (pinch, drag, back, swipe) with real touch events, `tools/camtest.cjs` the cameras and energy views and a camera's still fading in without moving the page, `tools/clocktest.cjs` the clock (its options, countdowns, a timer running out, the day's prices and forecast round the face, full screen, a phone) at a fixed time, `tools/heatplantest.cjs` a room's heating (the gauge's name and dialog, the back button, the address kept over a reload, the day's plan folded, made, dragged, the room learnt from its history and where it is likely to be, its prices and its cog, kept open over a redraw), `tools/pagesettingstest.cjs` a room's settings mode (ids copied, a row dragged and hidden, held to turn it on), `tools/tabsettingstest.cjs` the tabs' settings mode (energy's tiles with their ids, one hidden and one dragged, held to turn it on; a calendar hidden; the clock's choices; Start's tiles by id, one changed), `tools/energytest.cjs` the energy tiles (the history by day, month and year among them), the check (a swap and an add) and giving something a room, `tools/solartest.cjs` the sun and battery tiles (the harness with `?solar`), `tools/embedtest.cjs` the demo on Home Assistant's embed.js (`tools/embed/`, needs the network), and `tools/editortest.cjs` opens the settings in a real Home Assistant. `tools/readme-shots.cjs` remakes these screenshots from the harness, and `tools/readme-settings-shot.cjs` the settings one from a real Home Assistant (the harness has no device registry). The local Home Assistant serves its own copy of the card (`config/www/mosaic/mosaic.js`): copy `dist/mosaic.js` there before running the tests against it, or they test an old build. `tools/voicetest.cjs` speaks to a real pipeline through Chromium's fake microphone; it needs a speech-to-text engine that takes mono audio (Home Assistant's demo one only takes stereo, which Assist never sends).
<!-- ha-marketplace:exclude-end -->
