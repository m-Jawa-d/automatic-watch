# Plan

Units are millimetres. The origin is the movement centre. +X points at 3 o'clock
(the crown), +Y at 12 o'clock, +Z out through the dial towards the wearer. The
dial face of the main plate is z = 0, so the bridges sit at negative z.

## 1. Checking the brief's numbers

| Item | Check | Result |
|---|---|---|
| Center 80 → third pinion 10, third 75 → fourth pinion 10 | 8 × 7.5 = 60 | Correct: fourth wheel turns once a minute |
| Fourth 96 → escape pinion 8 | 12 | Correct: escape wheel turns once in 5 s |
| 20 teeth, 2 vibrations each | 40 per 5 s = 8/s = 28,800/h | Correct: 4 Hz |
| Cannon 12, minute wheel 36, minute pinion 10, hour wheel 40 | 3 × 4 = 12 | Ratio correct, **one constraint**, see below |
| Barrel 96 → center pinion 12 | 8 h per barrel turn, 40 h = 5 turns | Correct, spring must give at least 5 turns |
| "Meshing gears turn in opposite directions" | True for wheels in one plane | The winding pinion / crown wheel and the setting pair mesh at 90°, so "opposite" does not apply there |

No number had to be changed. Four needed care:

1. **Motion works.** Both pairs share one centre distance, so
   `(12 + 36)·m₁ = (10 + 40)·m₂`. Equal modules cannot work. Used m₁ = 0.125 and
   m₂ = 0.120, which both give 3.000 mm.
2. **Small pinions.** Standard 20° involute teeth are undercut below 17 leaves.
   Pinions get a positive profile shift and their wheels the matching negative
   shift, which leaves centre distances unchanged.
3. **Fourth wheel module.** The fourth wheel must miss the third arbor, so its
   module is held to 0.070.
4. **Mainspring.** 0.155 mm strip in a 5.2 mm drum gives more than 5 turns between
   "against the wall" and "round the arbor". The strip is thicker than a real one
   so the coils can be seen.

Added numbers: escape wheel spans 3½ tooth spaces; lift angle 50°; automatic
ratio 135 rotor turns per ratchet turn (textbooks: 110–180); crown 2.57 turns
per ratchet turn.

## 2. Gear layout

| Axis | Position (x, y) | Wheels, pinions (module) |
|---|---|---|
| C centre | 0, 0 | center wheel 80 (.095), center pinion 12 (.12), cannon pinion 12 (.125), hour wheel 40 (.12), rotor |
| T third | 2.196, −3.668 | third wheel 75 (.09), pinion 10 (.095) |
| F fourth | 0, −6.800 | fourth wheel 96 (.07), pinion 10 (.09), small seconds hand |
| E escape | −3.605, −6.293 | escape wheel 20 (R 2.7), pinion 8 (.07) |
| P pallet | −5.546, −3.791 | pallet fork |
| W balance | −7.936, −0.710 | balance, roller, hairspring |
| B barrel | 2.811, 5.838 | barrel 96 (.12), ratchet wheel 54 (.145) |
| K crown wheel | 6.600, 0 | crown wheel 42 (.145), face teeth 28 (.2) |
| S setting | 5.350, 0 | setting wheel 20 (.125) |
| M minute | 2.371, −1.838 | minute wheel 36 (.125), minute pinion 10 (.12) |
| Stem | y 0, z −2.25 | winding pinion 14 (.2), sliding pinion 14 (.125) |
| Auto | upper left | rotor gear 36, two reversers 30/8, reduction 60/10, driving 40/10 |

E, P and W are in a straight line, as the drafting method requires.

### Heights (z), dial side to back

| z | Layer |
|---|---|
| 3.6 … 5.3 | sapphire crystal |
| 2.9 / 2.45 / 2.15 | minute, hour, seconds hands |
| 1.6 … 1.9 | dial |
| 0.1 … 1.2 | motion works, cover |
| −0.45 … 0 | keyless levers (in a recess) |
| −0.9 … 0 | main plate floor |
| −1.30 … −1.08 | center wheel |
| −1.35 … −1.15 | escape wheel |
| −1.62 … −1.42 | pallet fork |
| −2.95 … −1.50 | barrel |
| −2.25 … −2.05 | third wheel |
| −2.85 … −2.65 | fourth wheel |
| −2.95 … −2.45 | balance rim |
| −3.42 … −3.22 | hairspring |
| −3.90 … −3.10 | train bridge, barrel bridge |
| −4.15 … −3.60 | balance cock |
| −4.25 … −3.98 | ratchet wheel, crown wheel, click |
| −4.95 … −4.55 | automatic lower bridge |
| −5.85 … −5.01 | reversers, reduction and driving wheels |
| −6.40 … −5.95 | automatic upper bridge |
| −7.00 … −6.55 | rotor (its rim reaches down to −4.85 outside the module) |
| below −7.4 | caseback crystal |

## 3. Parts

Every line is one or more separate named objects.

* **Case:** middle case with lugs, bezel, sapphire crystal, crystal gasket, case
  tube, crown, crown gasket, caseback ring, caseback crystal, caseback gasket,
  casing clamps and screws.
* **Display:** dial support, skeleton dial, hour markers, hour, minute and seconds
  hands.
* **Structure:** main plate, train bridge, barrel bridge, pallet bridge, balance
  cock, minute-work cover, jewels, shock settings, screws.
* **Power:** barrel drum, barrel cover, barrel arbor, mainspring, ratchet wheel,
  click, click spring.
* **Gear train:** center, third, fourth and escape wheels with pinions.
* **Regulator:** pallet fork with stones, balance wheel, roller with jewel,
  hairspring, regulator and stud carrier.
* **Automatic winding:** lower and upper bridges, two reversing wheels, reduction
  wheel, driving wheel, ball bearing, rotor.
* **Hand drive and setting:** cannon pinion, minute wheel, hour wheel, setting
  wheel, winding stem, winding pinion, sliding pinion, crown wheel, setting lever,
  yoke, yoke spring, setting-lever jumper.

Added from research: click spring, barrel cover and arbor, pallet bridge, shock
settings, regulator, driving wheel, setting-lever jumper, yoke spring,
minute-work cover, dial support, case tube, casing clamps.

## 4. Assembly order

1. Main plate, dial side up: pinions, stem, setting lever, yoke, yoke spring,
   jumper, screw.
2. Turn over: center wheel, barrel, third, escape, fourth, train bridge, screws,
   barrel bridge, screws.
3. Crown wheel, click and spring, ratchet wheel, screws.
4. Pallet fork, pallet bridge, screws. Balance, hairspring, cock, screw.
5. Automatic lower bridge, driving, reduction and reversing wheels, upper bridge,
   screws.
6. Turn over: cannon pinion, setting wheel, minute wheel, hour wheel, cover,
   dial support, dial, hands.
7. Release the stem, case the movement, refit stem and crown, clamps.
8. Rotor and screw, gasket, caseback. Turn dial up. The crown winds the spring and
   the watch starts.

Two orders differ from the reference sheets because of this layout. The barrel
goes in before the train bridge, since that bridge reaches over it. The rotor
goes on after casing.

## 5. Software design

* `src/spec.js` holds every number once. Geometry, motion and tests all read it.
* Geometry is built in code: 2D outlines (boolean operations and offsets) become
  bevelled solids. The same meshes are drawn and collision-tested.
* `src/mech/` is pure logic with no graphics. One state (`train time`, `hand
  offset`, `ratchet angle`, `crown angle`, `rotor angle`) gives every part's pose.
* The escapement is *solved*, not animated by hand. The wheel pushes forward until
  a tooth touches a pallet stone, for every fork angle. The result is a table.
* The device clock is the only time source. A stopped watch falls behind. When it
  is wound, the train runs on to the right second while the cannon pinion slips the
  hands to the right minute.
* Assembly and exploded views are pure functions of one progress value. GSAP only
  drives that value, so every moment can be tested.
* **Later: shake to wind.** `Winding.swingRotor()` takes an angular acceleration.
  A phone sensor or a drag handler only has to call it.

## 6. Stages

1. Gear train. 2. Escapement. 3. Power and winding. 4. Keyless works.
5. Finishing and case. 6. Parts, Assemble and Inspect.

After each: automated tests, screenshots, fixes, commit.

## 7. Tests

* Ratios, directions and timing against the clock.
* Gear spacing: outlines of each meshing pair over a full tooth pitch must never
  overlap and must stay within a hair of touching.
* Escapement: 40 vibrations per turn, locked between impulses, no overlap.
* Whole-watch collision: real triangle meshes, every pair of parts, in many
  running positions, along every assembly path and through the exploded view.
