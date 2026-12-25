# Research: how an automatic mechanical watch works

Notes gathered before any modelling. The layout reference is a documented Swiss
calibre family (ETA 2801-2 / 2824-2 / 2826-2 / 2836-2). It was used for *what
parts exist, how they stack and in what order they are fitted*. This watch has
its own gear layout, bridge shapes and dial, and copies none of that design.

## 1. Reference calibre facts

| Fact | Value | Source |
|---|---|---|
| Diameter | 25.60 mm (11½ lignes) | [1] |
| Height | 6.20 mm (2826-2, with calendar), 4.6 mm (2824-2) | [1], [3] |
| Frequency | 28,800 vibrations per hour (4 Hz) | [1], [3] |
| Balance lift angle | 50° | [1], [3] |
| Power reserve | 38 h | [1], [3] |
| Jewels | 25 | [1], [3] |

## 2. Power flow

    rotor → reversing wheels → reduction wheel → driving wheel ┐
    crown → stem → sliding pinion → winding pinion → crown wheel ┤
                                                                 ↓
      ratchet wheel (held by click) → barrel arbor → MAINSPRING → barrel
                                                                 ↓
      center wheel → third wheel → fourth wheel → escape wheel → pallet fork
            │                          │                              ⇅
      cannon pinion              small seconds              balance + hairspring
            ↓
      minute wheel → hour wheel

The energy source and the regulator sit at opposite ends. The barrel pushes;
the balance decides when the train may move.

## 3. Swiss lever escapement

* One vibration has four parts: unlocking against the draw face, impulse from
  the tooth tip on the pallet stone, impulse from the stone on the tooth's own
  slope, then drop onto the other stone. [5]
* 20-tooth wheel, 4 Hz: 18° per tooth, about 8° of impulse per pallet at the
  wheel, leaving 1–2° of drop. Geometric efficiency about 88 %. [5]
* Classic drafting values: lock 1½°, run ¼–½°, total fork travel 10–10½°, lift
  split about 3° on the tooth and 5½° on the pallet, draw 12° on each pallet,
  tooth locking face undercut 24°. Wheel, pallet and balance centres in a
  straight line. Tooth width about ¾ of the pallet width. [6]
* Pallets are planted on the tangents to the wheel, which fixes the centre
  distance: `R / cos(half span)`. [6]
* A 15-tooth wheel spans 2½ tooth spaces (60°). [6] The same rule for 20 teeth
  gives 3½ spaces = 63°, the value used here (design inference).
* Double roller: the ruby roller jewel works in the fork notch. A smaller safety
  roller with a crescent works with the guard pin ("dart"), so a knock cannot
  unlock the fork. [6]
* Draw holds the fork against its banking while the balance swings free. [7]

## 4. Automatic winding

* An off-centre weight turns on a ball bearing and drives a gear ring. [2]
* Two meshed reversing wheels turn opposite ways. Each has pawls that grip in
  one direction only, so either rotor direction winds the spring. [8]
* Textbook ratio: 110–180 rotor turns per turn of the ratchet wheel. [8]
* The automatic mechanism is a separate module: framework, two reversing wheels,
  reduction wheel, ratchet-driving wheel, lower bridge, then the rotor. [2]
* An automatic mainspring is not hooked rigidly to the barrel. A sliding bridle
  lets it slip when full, so the rotor cannot overwind it (general horological
  knowledge; not stated in the sources below).

## 5. Keyless works (winding and hand setting)

* The sliding pinion rides on the square of the stem. One end carries sloped
  one-way ("wolf" or Breguet) teeth that face the winding pinion. The other end
  carries straight teeth for setting. [9]
* Crown in, turned forwards: sloped teeth lock and drive the winding pinion and
  crown wheel. Turned backwards: they ride over each other. [9]
* Crown out: the stem swings the setting lever, which pushes the yoke, which
  slides the pinion inwards into the setting wheel. [9]
* The setting-lever jumper has notches that hold each crown position. [9]
* The cannon pinion is a friction fit on the centre arbor. The hands can
  therefore be set without disturbing the going train.

## 6. Gear teeth

* Watch wheels traditionally use cycloidal or ogival teeth (NIHS tables). Swiss
  makers have also used modified involute profiles. [10]
* Wheels drive pinions of 6–12 leaves. Standard involute pinions this small are
  undercut, so they need profile shift: at 20° pressure angle, at least
  `(17 − z)/17` modules.
* Train loss is about 3–5 % per mesh. [10]

## 7. Real assembly order

From the ETA sheets, "parts listed in order of assembly" [1], [2]:

1. **Hand-setting mechanism:** sliding pinion, winding pinion, stem, setting
   lever, yoke, yoke spring, setting-lever jumper, screw.
2. **Basic movement:** train wheels, train bridge and 2 screws, barrel, stop
   lever, barrel bridge and 3 screws, click and spring, crown wheel and screw,
   ratchet wheel and screw, pallet fork, pallet bridge and 2 screws, balance with
   its cock, 1 screw.
3. **Self-winding mechanism:** framework, reversing wheels, reduction wheels,
   lower bridge, screws, oscillating weight, screw.
4. **Dial side:** cannon pinion, minute wheel, hour wheel, minute-train bridge,
   dial support, dial, hands.
5. **Casing:** the stem is released, the movement goes into the case, the stem
   and crown go back in, then clamps, gasket and caseback.

## 8. Finishing

* **Côtes de Genève:** parallel bands with a fine curved grain, on bridges. [11]
* **Perlage:** overlapping small circular spots, usually on the main plate. [11]
* **Anglage:** a polished bevel along every bridge edge. [11]
* **Snailing / sunray:** circular or radial grain on barrel and ratchet wheels.
* **Blued screws:** heated until the oxide layer turns deep blue. [11]
* **Black polish:** steel so flat it looks either white or black. [11]

## Sources

1. ETA SA, *Technical Communication 2826-2*, 14.09.2015 — <https://www.beco-technic.com/media/2e/74/35/1619813415/eta_2826-2_en_es_it.pdf>
2. ETA SA, *Technical Communication 2801-2 … 2836-2*, 18.07.2006 — <https://www.cousinsuk.com/PDF/categories/29_ETA2801.2-ETA2836.2.pdf>
3. Caliber Corner, *ETA Caliber 2824-2* — <https://calibercorner.com/eta-caliber-2824-2/>
4. Eternal Tools, *Swiss ETA watch movement parts* (part names) — <https://eternaltools.com/blog/swiss-eta-watch-movement-parts>
5. D. Ichim, *The Geometric Efficiency of Escapements*, SJX — <https://watchesbysjx.com/2024/08/geometric-efficiency-escapements.html>
6. H. R. Playtner, *An Analysis of the Lever Escapement* — <https://www.gutenberg.org/ebooks/21978>
7. Wikipedia, *Lever escapement* — <https://en.wikipedia.org/wiki/Lever_escapement>
8. D. Ichim, *Bidirectional versus Unidirectional Winding*, SJX — <https://watchesbysjx.com/2026/07/automatic-winding-efficiency.html>
9. D. Ichim, *The Keyless Works*, SJX — <https://watchesbysjx.com/2026/08/keyless-works-explained.html>
10. D. Ichim, *The Science of Gear Tooth Profiles*, SJX — <https://watchesbysjx.com/2026/08/insight-watch-gears-and-profiles.html>
11. Monochrome, *Movement decorations in watchmaking* — <https://monochrome-watches.com/guide-movement-decorations-in-watchmaking-abcs-of-time/> (read as a search summary only)

Statements without a number are general horological knowledge or arithmetic.
