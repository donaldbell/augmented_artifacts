# Armrest Clip-On Bag Hook and Tray, Rev B

[CON-101](https://donaldbell.github.io/augmented_artifacts/specimens/SPC-017.html#CON-101) in the Field Archive. This is a design proposal. Rev B was built and tried on the real object on 1 January 2027: [what happened](#field-test). It hasn't been load-tested.

![The design on the real object, at true size](view.png)

A design proposal for a small table and bag hook that clips onto the armrest of a park chair. The tray would be flat with no rim, so a slim can, a wide bottle or a glass could all stand on it. A backpack's top loop would hang from the hook outside, off the ground.

## Parts

| Part | How | Material | Files |
| --- | --- | --- | --- |
| Clip with bag hook | 3D print | PETG or ASA. Print the one for your arm of the chair, right or left as you sit. It prints standing on its back end with no supports. Use 4 walls and 40% infill or more | [clip-right-arm.stl](files/clip-right-arm.stl) (111 × 40 × 40 mm, up to 89 g)<br>[clip-left-arm.stl](files/clip-left-arm.stl) (111 × 40 × 40 mm, up to 89 g) |
| Tray, cut | laser cut | 6 mm birch plywood. Countersink the four holes by hand and oil or varnish it. You need only one tray, cut or printed | [tray-6mm.dxf](files/tray-6mm.dxf) (90 × 100 mm)<br>[tray-6mm.svg](files/tray-6mm.svg) |
| Tray, printed | 3D print | PETG or ASA. Instead of the plywood one. The screw holes are already countersunk | [tray-printed.stl](files/tray-printed.stl) (90 × 100 × 6 mm, up to 67 g) |
| Tray top | laser cut | 2 mm cork sheet. Scissors work too. Glue it on after the screws are in | [cork-2mm.dxf](files/cork-2mm.dxf) (90 × 100 mm)<br>[cork-2mm.svg](files/cork-2mm.svg) |
| Rubber strip | buy | 2 mm self-adhesive rubber, 50 × 40 mm |  |
| 4 × Wood screws | buy | 3.5 × 12 mm, countersunk |  |

Print [fit-test.stl](files/fit-test.stl) first: a thin slice to try on the real thing before spending the plastic.

## Put it together

1. Print the fit test and slide it over the armrest. It should click past the outer edge and pull off by hand.
2. Stick the rubber strip inside the clip, under the top.
3. Screw the tray to the sloped top of the clip, with the hook sticking out past the tray's edge.
4. Glue the cork over the screws.
5. Clip it on near the middle of the armrest, thick end to the back, and slide it until the tray is level.

**On and off.** Slide it flat over the armrest from the sitter's side until it clicks past the outer edge. Pull it back toward you to remove.

**What holds it.** The lower jaw presses up against the armrest, rubber stops it creeping downhill, and a small bump behind the outer edge stops it sliding back.

## Field test

Built and tried on 1 January 2027. This was a try-out, not a load test.

**What was tried.** Assembled it with the printed tray and the cork top, then clipped it to the arm of a park bench and of a park chair. On the bench it carried a drink can and a backpack.

**What we found.** The tray's built-in angle, 15°, is a little too steep near the front end of the arm, which is where a hand naturally rests.

![On a park bench, with a drink can on the tray and a backpack on the hook](test-1.jpg)

![On a park chair, where the tray tips forward](test-2.jpg)

![The parts before assembly: cork top, printed tray, and clip with bag hook](test-3.jpg)

## Still open

- The armrest's thickness, 8 mm, is scaled off the maker's drawing. If the fit test is loose or tight, change BAR_T in build_model.py.
- How well a tall, full bottle stands on cork without a rim when the armrest gets bumped.
- Whether the tray, which reaches 25 mm past the armrest on the sitter's side, gets in the way of an elbow.

## Changed from the last revision

- The tray is a flat sheet with no rim, so any base up to 90 mm wide stands fully on it.
- A cork sheet on top does the gripping that the rim did.
- The clip and bag hook are one 3D-printed part instead of folded spring steel with a molded hook.
- The loose leveling wedge is gone. Its 15° slope is built into the clip, which comes in a right-arm and a left-arm version.

## Change it

Open `model.sc` in SolidCraft or [model.step](files/model.step) in any CAD program. Or change a size at the top of `build_model.py` and run it to remake every file.
