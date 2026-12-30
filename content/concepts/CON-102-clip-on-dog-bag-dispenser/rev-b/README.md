# Clip-On Dog Bag Dispenser, Rev B

[CON-102](https://donaldbell.github.io/augmented_artifacts/specimens/SPC-020.html#CON-102) in the Field Archive. This is a design proposal: nobody has built or load-tested it yet.

![The design on the real object, at true size](view.png)

A small charcoal box for a roll of dog waste bags that would hang under the bin's cigarette plate. A flat band would pass through the plate's loop and hold the box up. Bags would pull out through a bright green slot facing the street. It would be 3D printed, with thin walls and rounded bends like folded sheet metal.

## Parts

| Part | How | Material | Files |
| --- | --- | --- | --- |
| Box | 3D print | PETG or ASA, charcoal. Print on its back wall, open end up, as the file lies. No supports, 4 walls. | [box.stl](files/box.stl) (45 × 83 × 74 mm, up to 68 g) |
| Band | 3D print | PETG or ASA, charcoal. Print on its edge, as the file lies, so the layers follow the bends. Solid, no supports. | [band.stl](files/band.stl) (17 × 76 × 16 mm, up to 9 g) |
| Door | 3D print | PETG or ASA, charcoal. Print standing on its edge, as the file lies, with a 5 mm brim to keep it steady. No supports. | [door.stl](files/door.stl) (78 × 19 × 45 mm, up to 15 g) |
| Green slot | 3D print | PETG or ASA, bright green. Print face down, as the file lies. No supports. | [green-slot.stl](files/green-slot.stl) (17 × 65 × 7 mm, up to 4 g) |
| Rubber strip | buy | Self-adhesive rubber, 2 mm thick. Cut to 58 x 22 mm. Leave it off if the plate is thicker than about 3.5 mm. |  |
| Screw | buy | Stainless steel. M4 x 16 mm button head, turned with a 2.5 mm hex key. |  |
| Nut | buy | Stainless steel. Ordinary M4 hex nut, 7 mm across. |  |

Print [fit-test.stl](files/fit-test.stl) first: a thin slice to try on the real thing before spending the plastic.

## Put it together

1. Print the fit test and slide it onto the plate's bottom strip from the front.
2. Push the green slot into the box from outside until it clicks.
3. Stick the rubber on the sloping roof, between the back wall and the notch.
4. Slide the nut into its slot inside the box, near the front.
5. Hold the box up under the plate, with its tall back wall behind the plate.
6. Slide the band in from the front: long arm through the loop and into the back wall, short arm under the roof.
7. Drop in a roll of bags and feed the first one out through the green slot.
8. Hook the door's lip into the slot in the bottom, swing the door shut and tighten the screw.

**On and off.** Hold the box under the plate, slide the band through the loop, hook in the door and tighten one screw. Reverse to remove.

**What holds it.** The band rests on the plate's bottom strip and holds the box at both ends. The post stops it tipping back, and the closed door keeps the band in.

## Still open

- The plate is taken as 60 mm front to back, with room for 64 mm. The band and back wall pass just beyond its two ends, so a longer plate would not fit.
- The plate's thickness, slope and distance from the post are scaled off photos, so the grip may be loose or tight. The fit test shows which.
- The box and band have never been tried on a real bin, and nobody knows how hard a pull on a stuck bag they take.
- Bag rolls vary. This has room for one about 36 mm across and 65 mm long, and how cleanly bags pull through the slot is untried.
- The box's top corner sits just below and outside the spot where cigarettes are put out, and hot ash could mark or melt the plastic.
- The box covers a round hole in the post below the plate, and nobody knows yet if the cleaning crew uses it.
- One hex key opens the door, so it won't stop someone determined to take the bags.

## Changed from the last revision

- Everything is now 3D printed without supports, instead of cut and folded from aluminum.
- It still looks like folded sheet: 3 mm walls, rounded bends, a shadow line where the back sheet meets the box, and small round holes at the fold corners.
- The band and hidden key are now one strip, 4 mm thick, because it takes fewer parts and its layers can follow the bends.
- The box's back wall now stands up behind the plate and holds the far end of the band, so that wall prints flat and strong.
- The door hooks into a slot in the bottom and closes with one ordinary screw, so there is no hinge or special lock to buy.
- The green slot is now one piece that clicks into the box, with softened edges so bags don't snag.
- The rubber moved from above the plate's bottom strip to below it, so the band slides in easily.
- Two drain holes in the bottom let rain out.

## Change it

Open `model.sc` in SolidCraft or [model.step](files/model.step) in any CAD program. Or change a size at the top of `build_model.py` and run it to remake every file.
