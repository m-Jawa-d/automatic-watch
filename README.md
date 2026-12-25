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
| `npm run phone` | serves it to phones in the same network, with tilt and shake |
| `npm run build` | makes the finished site in `dist/` |
| `npm run preview` | serves `dist/` |
| `npm test` | gear, timing, collision and layout tests (one to two minutes) |
| `npm run images` | remakes the app icons and the picture for shared links |
| `npm run shots` | drives the app in headless Chrome, checks it, saves pictures in `shots/` |

If you publish it, build with its address so that shared links show the preview picture:
`VITE_SITE_URL=https://example.com/ npm run build`.

On a phone, use `npm run phone` and open the `https` address it prints. Phones only
share their motion with https pages, and this one signs its own certificate, so the
phone shows a warning first. An iPhone also asks after you tap
**Swing it with this phone**.

## Use it

* **Drag** to turn the watch, **scroll or pinch** to zoom.
* **Move it quickly** and the rotor swings, as in a hand. Look at the back to see it. It
  also winds the watch a little, and can start an empty one.
* **Click the crown** to wind. Its panel also lets you pull it out and set the hands.
* **Watch** goes straight back to the finished watch, from anywhere.
* **Parts** takes the watch apart and lays it out on the mat.
* **Assemble** puts it together in the real order, then winds and starts it.
* **Inspect** pulls it apart in the air. Slow it down, click a part, look at the
  escapement, swing the rotor or let the spring run down. Press Inspect again to
  go back.

The picture runs at the rate of your display, also at 120 Hz and above. Safari on an iPhone
limits every page to 60 unless you turn off *Prefer Page Rendering Updates near 60fps* in
its feature flags.

The mainspring lasts 40 hours and runs down while the page is closed. If the watch
has stopped, wind it and it goes back to the right time.

## How it is made

* `src/spec.js`: every tooth count, position and height, once.
* `src/core/`: outlines, gears, springs and bevelled solids.
* `src/mech/`: the mechanism as pure logic: solved escapement, levers, winding, rotor, time.
* `src/parts/`: the parts.
* `src/scene/`: finishes, light, mat.
* `src/modes/`: mat layout, assembly sequence, exploded view.
* `src/app/`, `src/ui/`: camera, hand and phone motion, controls, page.

[RESEARCH.md](RESEARCH.md) has the sources, [PLAN.md](PLAN.md) the numbers and why some changed.

The lettering is Barlow Semi Condensed (SIL Open Font License 1.1).
