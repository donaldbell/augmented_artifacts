# Bollard LED Ring

CON-103, an idea for the [Common Barcelona Pylon/Bollard (Fabregas)](https://donaldbell.github.io/augmented_artifacts/specimens/SPC-016.html#CON-103) in the Field Archive.

**The firmware, circuit boards and order files are in their own repository: [donaldbell/bollard-led-ring](https://github.com/donaldbell/bollard-led-ring).** It has its own [licenses](https://github.com/donaldbell/bollard-led-ring/blob/main/LICENSE), and the Maker Project Lab logo on the boards isn't covered by them.

![The holder pulled apart above a bollard: translucent head, circuit board and dark skirt](art.jpg)

*3D render of the two-part holder on the post, pulled apart: the head, the circuit board and the skirt. The colors are a frame from the real firmware.*

## Idea

A ring of 24 lights for the top of a bollard that reacts to people. It glows softly on its own, and a rainbow starts to circle when somebody comes near. Swipe a hand over it and the lights spin like a wheel.

## Design

A round circuit board, 84 mm across, just under the width of the post. Two distance sensors see a hand or a person within 70 cm. Which one sees the hand first sets the direction of the spin, and the time between them sets the speed. It runs from a rechargeable battery under the board. A two-part 3D-printed holder keeps it on the post: a translucent head holds the board and spreads the light, and twists onto a skirt that clips into the post's steel band.

## Challenge

Make a street post playful without altering it or wiring anything to the city's power.

## Blocks

Prototype boards run the lights and sensors. The holder is still being test-printed, and its files aren't in the repository yet. Keeping rain out, theft, battery life and permission to put it on city furniture are all open.

## Materials

Custom circuit board with an ESP32-C3, 24 RGBW LEDs, two VL53L0X distance sensors and an 18650 battery, in a 3D-printed holder. The firmware, board files and parts lists are open source.
