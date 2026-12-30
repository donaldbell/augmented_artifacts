# Chain Topper, Rev B

[CON-020](https://donaldbell.github.io/augmented_artifacts/specimens/SPC-016.html#CON-020) in the Field Archive. This is a design proposal: nobody has built or load-tested it yet.

![The design on the real object, at true size](view.png)

A yellow topper that would drop over a Barcelona bollard and hold barrier chain. Four slots each take one link on edge; the next link lies flat inside and can't pull back through. A cap turns to lock over the slots. Springy fins inside the sleeve would grip posts from 85 to 100 mm wide.

## Parts

| Part | How | Material | Files |
| --- | --- | --- | --- |
| Topper | 3D print | Yellow PETG or ASA, about 315 g. Print standing on the wide open end, as the file lies, with no supports. Use 4 walls. Layers follow the curl of the fins. One topper per post. | [topper.stl](files/topper.stl) (117 × 117 × 170 mm, up to 315 g) |
| Cap | 3D print | Yellow PETG or ASA, about 50 g. Print upside down on its flat top, as the file lies, with no supports. | [cap.stl](files/cap.stl) (88 × 88 × 22 mm, up to 51 g) |
| Plastic barrier chain | buy | Plastic, 6 or 8 mm thick, in a bright color. Buy it a little longer than the gap between the posts, so it hangs in a gentle curve. Links up to 34 mm wide fit under the cap. |  |

Print [fit-test.stl](files/fit-test.stl) first: a thin slice to try on the real thing before spending the plastic.

## Put it together

1. Push a topper down onto each post until it stops.
2. Turn it so a slot faces the next post.
3. Drop a link on edge into the slot, with the next link lying flat inside the head.
4. Do the same at the other post, picking the link that gives the sag you want.
5. Set the cap on with its four lugs in the slots.
6. Lift the cap slightly and turn it clockwise until it drops and its notches line up with the slots.
7. To open it, lift the cap slightly and turn it back.

**On and off.** Set it over the post and push down until it stops. To remove it, unhook the chain and pull straight up with both hands.

**What holds it.** The cone sits on the post's top edge, the sleeve reaches 108 mm down, and four springy fins press on the sides.

## Still open

- Post width is rough: 85 to 100 mm on the street. The fins are drawn for that whole range, but a 100 mm post would be a stiff push. Print the fit test first.
- Chain link sizes differ between makers. Chain thicker than 8 mm won't fit the slots.
- Two chain ends should fit in the head with room to spare. Four ends of 8 mm chain would be a tight pile.
- How hard a pull the topper takes before it tips or lifts off is untested. It is meant for hanging chain, not for leaning or sitting on.
- A chain across a street can catch people on bikes or on foot, above all at night. Bright chain and something reflective would help, and it may need the city's permission.
- The cap lock stops chain jumping out, but anyone who knows the trick can open it.
- How long the fins keep their spring in summer sun is unknown.

## Changed from the last revision

- Drawn to scale for the first time, as two 3D printed parts with no screws or glue.
- The slots are 10.5 mm wide and open at the top, so ordinary plastic chain up to 8 mm thick drops in at any link.
- The cap comes off, so chain goes in quickly, and it locks with a lift and a small turn so chain can't jump out.
- Four springy fins inside the sleeve take up the difference between narrow and wide posts.
- A cone inside rests on the post's top edge and centers the topper, whatever the post's width.
- The sleeve is wider than in the picture, to leave room for the fins on a 100 mm post.
- The dome is now a flat top with a sloped edge, so the cap prints without supports.

## Change it

Open `model.sc` in SolidCraft or [model.step](files/model.step) in any CAD program. Or change a size at the top of `build_model.py` and run it to remake every file.
