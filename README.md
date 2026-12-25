# Automatic watch

A 3D automatic watch that runs in the browser: 116 separate parts, all modelled in
code and all driven by the clock of your device.

## Run it

Needs Node 20 or newer.

```sh
npm install
npm run dev        # then open the address it prints
```

| Command | What it does |
|---|---|
| `npm run build` | makes the finished site in `dist/` |
| `npm run preview` | serves `dist/` |
| `npm test` | gear, timing, collision and layout tests (about a minute) |
| `npm run shots` | drives the app in headless Chrome, checks it, saves pictures in `shots/` |

To open it on a phone in the same network, use `npm run dev -- --host`.

## Use it

* **Drag** to turn the watch, **scroll or pinch** to zoom.
* **Click the crown** to wind. Its panel also lets you pull it out and set the hands.
* **Parts** takes the watch apart and lays it out on the mat.
* **Assemble** puts it together in the real order, then winds and starts it.
* **Inspect** pulls it apart in the air. Slow it down, click a part, look at the
  escapement, swing the rotor or let the spring run down. Press Inspect again to
  go back.

The mainspring lasts 40 hours and runs down while the page is closed. If the watch
has stopped, wind it and it goes back to the right time.

## How it is made

* `src/spec.js`: every tooth count, position and height, once.
* `src/core/`: outlines, gears, springs and bevelled solids.
* `src/mech/`: the mechanism as pure logic: solved escapement, levers, winding, time.
* `src/parts/`: the parts.
* `src/scene/`: finishes, light, mat.
* `src/modes/`: mat layout, assembly sequence, exploded view.
* `src/app/`, `src/ui/`: camera, controls, page.

[RESEARCH.md](RESEARCH.md) has the sources, [PLAN.md](PLAN.md) the numbers and why some changed.

The lettering is Barlow Semi Condensed (SIL Open Font License 1.1).
