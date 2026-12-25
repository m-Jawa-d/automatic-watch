# Automatic watch

A mechanical watch in 3D that runs in the browser and keeps real time. It has 116 separate
parts, all modelled in code. You can wind it, swing it, take it apart, watch it being
assembled and look inside while it runs.

**[Try it in your browser: automatic-watch.vercel.app](https://automatic-watch.vercel.app/)**

![The watch seen from the front. The left half is a technical drawing, the right half is the finished steel watch.](public/preview.jpg)

The mechanism is calculated, not recorded. The escapement is solved from the shapes of its
parts, and every wheel follows from real tooth counts, so the gears mesh tooth by tooth from
the mainspring to the hands.

**Contents**

- [Quick start](#quick-start)
- [What you can do](#what-you-can-do)
- [Controls](#controls)
- [On a phone](#on-a-phone)
- [How the watch works](#how-the-watch-works)
- [How the code works](#how-the-code-works)
- [Project structure](#project-structure)
- [Changing the watch](#changing-the-watch)
- [Tests](#tests)
- [Build and publish](#build-and-publish)
- [Performance](#performance)
- [Saved data and privacy](#saved-data-and-privacy)
- [Known limits](#known-limits)
- [Troubleshooting](#troubleshooting)
- [License](#license)
- [Credits](#credits)

## Quick start

You need [Node.js](https://nodejs.org) (20.19 or later in version 20, 22.12 or later in
version 22, or any version from 24) and a browser with WebGL 2.

```sh
npm install
npm run dev
```

Then open the address it prints, usually `http://localhost:5173`.

| Command | What it does |
|---|---|
| `npm run dev` | starts the app for development |
| `npm run phone` | the same over https for phones in your network, with tilt and shake |
| `npm run build` | writes the finished site to `dist/` |
| `npm run preview` | serves `dist/` so you can check the build |
| `npm test` | runs the unit tests |
| `npm run shots` | drives the app in headless Chrome, checks it and saves pictures in `shots/` |
| `npm run images` | remakes the app icons and the preview picture for shared links |

## What you can do

The four buttons at the bottom are the four ways to look at the watch.

### Watch

On your first visit the watch is stopped. Its spring is empty and the hands stand at 10:09:36,
like a watch that nobody has worn yet. It waits for you to bring it to life:

- **Wind it.** One click on the crown gives about six hours of power.
- **Swing it.** Drag it quickly, or shake your phone, until the rotor has wound the spring
  enough. That gives minutes rather than hours, so wind the crown as well if you stay longer.

The watch then starts, and the hands run on to the time of your device.

![A new watch, stopped at 10:09:36, with the power gauge on empty. A hint points at the crown.](docs/first.jpg)

Pull the crown out to set the hands, or turn the watch over: the back is glass. The rotor hangs
from its bearing like a real one and swings whenever you move the watch.

![The back of the watch with the rotor, the bridges and the winding wheels. A hint points at the rotor.](docs/back.jpg)

Three short hints show how to wind, turn and swing the watch. Each one disappears once you have
tried it, and does not come back.

### Parts

Takes the watch apart and lays all 116 parts out on a watchmaker's mat, sorted by what they do.

![All parts laid out on a green mat in labelled groups: structure, jewels, gear train, regulator, power, winding, screws, dial and case.](docs/parts.jpg)

### Assemble

Puts the watch together in the order a watchmaker would, in seven stages. It takes about a
minute and a half at normal speed. A thin line points at the part being fitted. You can
pause, change the speed, drag the progress line or jump to the next stage. At the end the
crown winds the spring and the watch starts and finds the right time.

![The movement on its holder while the balance wheel is lowered into place.](docs/assemble.jpg)

### Inspect

Pulls the watch apart in the air while it keeps running. Slow it down to 1/10 or 1/50 of real
speed, look at the dial, the back or the escapement, swing the rotor, or unwind the spring to
see the watch stop.

![The exploded watch with the barrel bridge selected. A line leads to its label.](docs/label.jpg)

Click any part in Parts, Inspect or a paused Assemble to open its label. It shows what the
part does, its material, size and weight, and for wheels also the teeth and the speed. The
underlined names are the parts it works with. Click them to follow the power from the
mainspring all the way to the hands.

![Close view of the balance wheel, hairspring, pallet fork and escape wheel with the bridges removed.](docs/escapement.jpg)

## Controls

| Action | Mouse | Touch |
|---|---|---|
| Turn the watch | drag | drag with one finger |
| Move over the mat | drag | drag with one finger |
| Zoom | scroll | pinch |
| Shift the watch | drag with the right button | drag with two fingers |
| Tilt the view of the mat | drag with the right button | turn with two fingers |
| Wind | click the crown | tap the crown |
| Swing the rotor | drag quickly | drag quickly, or tilt and shake the phone |
| Open a part label | click the part | tap the part |
| Close a label or the crown panel | `Escape` or × | × |
| Leave Inspect | press Inspect again, or Watch | the same |

If your system asks for reduced motion, the moves between views are shorter and the loading
animation is calmer.

## On a phone

| The watch | A part label |
|---|---|
| <img src="docs/phone-watch.jpg" width="260" alt="The watch on a phone, with the time, the power reserve and four buttons."> | <img src="docs/phone-label.jpg" width="260" alt="The exploded watch on a phone with the label of the escape wheel below it."> |

The layout adapts to phones held upright or sideways. Phones can also move the rotor: tilt
the phone and it falls to the lower side, shake it and it winds the spring.

Browsers only share the motion sensor with https pages. The
[live site](https://automatic-watch.vercel.app/) is one. To try your own changes on a phone:

1. Run `npm run phone` and make sure the phone is in the same network.
2. Open the `https` address it prints. The page signs its own certificate, so the phone
   shows a warning first. Accept it.
3. On an iPhone, tap **Swing it with this phone** and allow the motion sensor.

## How the watch works

```text
rotor → reversing wheels → reduction wheel → driving wheel ┐
crown → stem → sliding pinion → winding pinion → crown wheel ┤
                                                             ↓
  ratchet wheel (held by the click) → barrel arbor → MAINSPRING → barrel
                                                             ↓
  center wheel → third wheel → fourth wheel → escape wheel → pallet fork
        │                          │                              ⇅
  cannon pinion              small seconds              balance + hairspring
        ↓
  minute wheel → hour wheel
```

| | |
|---|---|
| Case | 40 mm across, sapphire crystal front and back |
| Movement | 30 mm across, automatic, with small seconds at 6 o'clock |
| Beat | 4 Hz: 28,800 vibrations an hour, 8 steps a second |
| Power reserve | 40 hours, 5 turns of the barrel |
| Jewels | 25 |
| Winding | by crown or by rotor, in both directions of the rotor |

### Gear train

| Wheel | Teeth | Pinion | One turn takes |
|---|---:|---:|---|
| Barrel | 96 | | 8 hours |
| Center wheel | 80 | 12 | 1 hour |
| Third wheel | 75 | 10 | 7.5 minutes |
| Fourth wheel | 96 | 10 | 1 minute |
| Escape wheel | 20 | 8 | 5 seconds |

### Hands

| Wheel | Teeth | Pinion | One turn takes |
|---|---:|---:|---|
| Cannon pinion | 12 | | 1 hour |
| Minute wheel | 36 | 10 | 3 hours |
| Hour wheel | 40 | | 12 hours |

### Winding

The rotor turns 135 times for one turn of the ratchet wheel, which adds 8 hours of running
time. The crown needs about 2.6 turns for the same.

A stopped watch starts when its spring holds about ten minutes of power. That takes almost three
turns of the rotor, or a moment at the crown.

### Time

The watch follows the clock of your device. The mainspring goes on running down while the
page is closed, as it would in a drawer. If it runs out, the hands stay where they stopped,
also on your next visits. Wind the watch and it runs on to the right time.

You can also set the hands to another time with the crown. The watch keeps that difference
until you press **Match this device**.

## How the code works

- **One source of numbers.** Tooth counts, positions and heights are written once, in
  [src/spec.js](src/spec.js). The geometry, the motion, the labels and the tests all read them from there.
- **Geometry built in code.** There are no model files. 2D outlines become bevelled solids
  while the page loads, and the same meshes are drawn and tested for collisions.
- **A mechanism without graphics.** [src/mech/](src/mech) is pure logic. A few state values
  give the angle of every moving part, so it can be tested without a browser.
- **A solved escapement.** The wheel pushes forward until a tooth touches a pallet stone, for
  every angle of the fork. The motion follows from the shapes and is not animated by hand.
- **A rotor with weight.** It is a pendulum with the mass, balance point and inertia measured
  on the drawn part. Dragging the watch, moving the camera and shaking a phone all act on it.
- **Views as functions of progress.** Assembly and exploded view depend only on one progress
  value. Every moment can be shown, reversed and tested.
- **Facts that are derived.** Speeds on the labels come from the tooth counts, sizes from the
  mesh, and weights from its volume and the density of the material.
- **A loading screen that is a drawing.** While the parts are built, each draws its real edges
  in its real place. The finished watch then appears exactly under the lines.

[PLAN.md](PLAN.md) explains the layout, the assembly order and the design decisions.
[RESEARCH.md](RESEARCH.md) lists the sources on watchmaking.

## Project structure

```text
index.html          page, metadata and loading screen
src/
  main.js           starts the loading screen, then the app
  spec.js           every tooth count, position and height
  core/             outlines, gears, springs, bevelled solids, weighing
  mech/             escapement, levers, winding, rotor and time, as pure logic
  parts/            the 116 parts, and facts.js with what their labels say
  modes/            mat layout, assembly sequence, exploded view
  scene/            finishes, light, mat, and the rig that moves the parts
  app/              modes, camera, hand and phone motion, hints, picture quality
  ui/               panels, labels, leader line, loading drawing, styles
tests/              unit tests
tools/              browser checks and picture makers
public/             icons, web manifest, preview picture
docs/               pictures for this page
shots/              pictures from the last run of npm run shots (made on your computer, not in git)
```

It is plain JavaScript modules and CSS, without a UI framework. It uses
[Three.js](https://threejs.org) for 3D, [GSAP](https://gsap.com) for guided moves,
[clipper-lib](https://www.npmjs.com/package/clipper-lib) for 2D shapes and
[Vite](https://vite.dev) to serve and build.

## Changing the watch

| To change | Edit |
|---|---|
| Colors and finishes | `RECIPES` in [src/scene/materials.js](src/scene/materials.js) |
| Light | [src/scene/studio.js](src/scene/studio.js) |
| Tooth counts, positions, heights | [src/spec.js](src/spec.js) |
| Shape or text of a part | its entry in [src/parts/](src/parts) |
| Assembly order | `SEQUENCE` in [src/modes/assembly.js](src/modes/assembly.js) |
| Distances in the exploded view | `LEVEL` in [src/modes/explode.js](src/modes/explode.js) |
| Material and neighbours on a label | [src/parts/facts.js](src/parts/facts.js) |
| Colors and layout of the panels | [src/ui/style.css](src/ui/style.css) |

A new part needs an entry in `src/parts/`, a step in `SEQUENCE`, a level in `LEVEL` and at
least one connection in `RELATIONS` in `facts.js`.

Run `npm test` after any change to a shape or a position. The clearances are small, and the
tests name the parts that collide.

## Tests

```sh
npm test                      # all unit tests, one to two minutes
npx vitest run tests/gears    # one file
npm run shots                 # all browser checks, about three minutes
npm run shots -- crown parts  # only the named ones
```

**Unit tests** cover 161 cases. Among other things they check that:

- gear ratios, directions and speeds are right against the clock
- meshing teeth never overlap and stay within a hair of touching over a full pitch
- the escapement locks, releases and gives 40 vibrations for each turn of the escape wheel
- no part passes through another, triangle by triangle, while the watch runs, along every
  assembly path and through the exploded view
- parts that are linked on the labels really touch or nearly touch
- nothing overlaps on the mat, on wide and on narrow screens

**Browser checks** open the real app and use real clicks and drags. They wind and set the
watch, swing the rotor, build it, open the label of each part, and check that no box covers
another from 320 pixels wide up to 1920. They also check that a new watch is stopped, and that
the crown, a drag and a shaken phone each start it. They need Google Chrome on the computer.
The names are `loading`, `sizes`, `first`, `wake`, `pocket`, `hints`, `labels`, `watch`,
`crown`, `stop`, `parts`, `swing`, `build`, `phone` and `sideways`.

## Build and publish

```sh
VITE_SITE_URL=https://example.com/ npm run build
```

`dist/` is then a static site of about 1.2 MB that works on any web host, also in a subfolder.
There is no server part.

`VITE_SITE_URL` is the public address, with a slash at the end. It is only needed for the
preview picture of shared links. You can also set it in [.env](.env).

Serve the site over https if phones should be able to move the rotor.

## Performance

- The picture runs at the rate of the display: 60, 90, 120, 144 Hz or more.
- If pictures come too late, the app redraws shadows less often and lowers the resolution
  step by step. It raises them again when there is room, and remembers the result.
- Phones and computers with fewer than four processor cores start with simpler shading and
  smaller shadows.
- Nothing is drawn while the parts lie still on the mat.

Safari on an iPhone limits pages to 60 pictures a second, unless *Prefer Page Rendering Updates
near 60fps* is turned off in its feature flags.

## Saved data and privacy

The app stores three small things in the browser's local storage: the state of the mainspring and
hands, the picture quality that suited the device, and which hints were seen. It sends nothing
anywhere. Fonts and code all come from the site itself.

To see the first visit again, with a stopped watch and the hints, add `?new` to the address:
<https://automatic-watch.vercel.app/?new>.

## Known limits

- The automatic checks run in Chrome only, with phone screens simulated. Other browsers and
  real phones are not covered by them.
- Weights on the labels are estimates: the measured volume times the usual density of a
  material that was chosen as typical for that part.
- On the mat, an open label always covers a few other parts.
- On small screens a label takes the place of the panel, so close it to use the controls.
- The mainspring is thicker than a real one, so that its coils can be seen.
- The rotor swings slower than a real one, because the watch on the screen is about five times
  life size.

## Troubleshooting

**"Found another Vite dev process for this project"**: the app is already running. Open the
address in the message, or stop that process first. This also applies when you switch between
`npm run dev` and `npm run phone`.

**"This browser could not start the 3D view"**: the browser has no WebGL 2, or hardware
acceleration is off. Update the browser or turn it on in its settings.

**The watch does not run**: its spring is empty, as on the first visit. Click the crown or swing
the watch.

**The phone does not move the rotor**: the page must be open over https, and on an iPhone you
have to allow the motion sensor.

**`npm run shots` cannot start a browser**: install Google Chrome. The checks use the copy on
your computer and do not download one.

## License

The code, the watch design and the pictures are free to use under the [MIT license](LICENSE): keep
the copyright notice in copies. The libraries and the font below have their own licenses, and GSAP's
is not an open source one.

## Credits

This is an original design without real brand names or logos. A documented Swiss movement family served
as a reference for which parts exist and in what order they are fitted. The gear layout, the
bridges and the dial are its own. The sources are in [RESEARCH.md](RESEARCH.md).

| Used in the app | License |
|---|---|
| [Three.js](https://threejs.org) | MIT |
| [GSAP](https://gsap.com) | [GSAP standard license](https://gsap.com/standard-license) |
| [clipper-lib](https://www.npmjs.com/package/clipper-lib) | Boost Software License |
| [Barlow Semi Condensed](https://fontsource.org/fonts/barlow-semi-condensed) | SIL Open Font License 1.1 |
