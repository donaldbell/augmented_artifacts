# Armrest Clip-On Bag Hook and Tray, Rev C

[CON-101](https://donaldbell.github.io/augmented_artifacts/specimens/SPC-017.html#CON-101) in the Field Archive. This is a design proposal. Nobody has built or load-tested it yet.

![The design on the real object, at true size](view.png)

A design proposal for a small table and bag hook that would clip onto a park chair's armrest, near the front, where the tray would sit level. The tray would be flat with no rim, so a slim can, a wide bottle or a glass could all stand on it. A backpack's top loop would hang from the hook outside.

## Parts

| Part | How | Material | Files |
| --- | --- | --- | --- |
| Clip with bag hook | 3D print | PETG or ASA. Print the one for your arm of the chair, right or left as you sit. It is the only part that differs from Rev B. It prints standing on its back end with no supports. Use 4 walls and 40% infill or more | [clip-right-arm.stl](files/clip-right-arm.stl) (111 × 40 × 40 mm, up to 89 g)<br>[clip-left-arm.stl](files/clip-left-arm.stl) (111 × 40 × 40 mm, up to 89 g) |
| Tray, cut | laser cut | 6 mm birch plywood. Countersink the four holes by hand and oil or varnish it. You need only one tray, cut or printed, and a Rev B tray fits too | [tray-6mm.dxf](files/tray-6mm.dxf) (90 × 100 mm)<br>[tray-6mm.svg](files/tray-6mm.svg) |
| Tray, printed | 3D print | PETG or ASA. Instead of the plywood one. The screw holes are already countersunk. You need only one tray, and a Rev B tray fits too | [tray-printed.stl](files/tray-printed.stl) (90 × 100 × 6 mm, up to 67 g) |
| Tray top | laser cut | 2 mm cork sheet. Scissors work too. Glue it on after the screws are in. A Rev B one fits too | [cork-2mm.dxf](files/cork-2mm.dxf) (90 × 100 mm)<br>[cork-2mm.svg](files/cork-2mm.svg) |
| Rubber strip | buy | 2 mm self-adhesive rubber, 50 × 40 mm |  |
| 4 × Wood screws | buy | 3.5 × 12 mm, countersunk |  |

Print [fit-test.stl](files/fit-test.stl) first: a thin slice to try on the real thing before spending the plastic.

## Put it together

1. Print the fit test and slide it on near the front of the armrest, just behind the bend, with the tall ends of its two rails to the back. On the left arm, slide it on from the outside.
2. It should click past the far edge and pull off by hand. Lay the tray or a phone across the rails: it should look level. Then print the clip for your arm.
3. Stick the rubber strip inside the clip, under the top.
4. If you are reusing a Rev B tray, peel back its cork and take out the four screws.
5. Screw the tray to the sloped top of the clip, with the hook sticking out past the tray's edge.
6. Glue the cork over the screws.
7. Clip it on near the front of the armrest, just behind the bend, thick end to the back. Slide it a little forward or back until the tray is level.

**On and off.** Slide it flat over the armrest from the sitter's side until it clicks past the outer edge. Pull it back toward you to remove.

**What holds it.** The lower jaw presses up against the armrest, rubber stops it creeping downhill, and a small bump behind the outer edge stops it sliding back.

## Still open

- The 12° comes from the maker's drawing, not from a real chair. If the fit test doesn't look level, change SLOPE in build_model.py.
- How much weight the hook can take. Rev B carried a backpack on a park bench, but its weight wasn't noted.
- How well a tall, full bottle stands on cork without a rim when the armrest gets bumped. Rev B was tried with a drink can.
- Whether the tray gets in the way of a hand or elbow, now that it sits near the front where a hand rests.

## Changed from the last revision

- The tray's built-in angle is 12° instead of 15°, because the Rev B tray tipped forward near the front of the arm.
- The design now sits near the front of the arm, where the maker's drawing shows a slope of 11 to 12°.
- The fit test now has the sloped top, so one small print shows both the fit and the angle.
- The steps now say to clip it near the front of the arm.
- The grip, hook, tray, cork and screw holes keep their Rev B sizes, so the Rev B tray and cork would still screw on.

## Change it

Open `model.sc` in SolidCraft or [model.step](files/model.step) in any CAD program. Or change a size at the top of `build_model.py` and run it to remake every file.
