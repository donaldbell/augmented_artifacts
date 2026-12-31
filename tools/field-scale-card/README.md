# Field Scale Card

A ruler the size of a bank card. Keep it in your wallet and put it next to things when you photograph them, so that people, and AI models like Claude, can work out how big they are.

It's also an example of a neat trick: **printing more than one color within a single layer, on a printer with one nozzle, by swapping filament by hand.**

![Two printed cards. The top one has raised black markings, the bottom one has flush markings](printed.jpg)

*Printed on a Prusa MK4S. Top: an earlier version with raised markings, swapped between layers. Bottom: black and white in the same layer. The lettering has been made bigger since this photo.*

> **Status:** printed, and it works. OpenCV found the marker in this photo, and measured against that marker, the ruler's bars are within about 0.5 mm of where they should be. The smallest lettering smudged, so "30 mm" could look like "80 mm". The files here have bigger lettering to fix that, and that change hasn't been printed yet. Nobody has checked a card with calipers either, so measure yours.

## The trick: several colors in one layer

A filament swap on a single-nozzle printer usually happens *between* layers, so each layer is all one color. To get a second color on the face, you have to raise it, where it can snag and peel, or sink it, where it collects dirt.

Here the swap happens *partway through* a layer. The printer lays down all the black in layer 1, stops for the swap, then prints the white in the same layer around it. Both colors sit side by side and the face is flat.

![Three steps: black markings printed on the bed, white printed around them, then solid white on top](how-it-prints.png)

1. The card prints **face down**. The black markings go straight onto the bed, 0.2 mm thick: exactly one layer.
2. The printer pauses for a filament swap, still on layer 1. White fills in around the black.
3. White carries on for three more layers and bonds to the back of the black, which holds it in.

The face takes on the texture of the print sheet, and the whole card is 0.8 mm thick. A bank card is 0.76 mm.

People have been doing manual multicolor in [PrusaSlicer](https://forum.prusa3d.com/forum/prusaslicer/manual-multicolor/paged/5/) for years. What makes it easy here is keeping the extra color to the first layer only, so there's just one swap, and letting the slicer place it.

### Use it for your own design

It suits signs, labels, badges, panels and dials: anything flat with colored markings.

1. **Model two parts that fit together.** The markings are exactly as thick as your first layer. The body has matching pockets, with no gap between them.
2. **Turn it face down.** Rotate it, don't mirror it. It will look reversed on the bed, which is right.
3. **Load both parts as one object** in PrusaSlicer. Give the markings extruder 1 and the body extruder 2.
4. **Tell PrusaSlicer you'll swap by hand.** In Printer Settings, set 2 extruders and turn on *Single Extruder Multi Material*. In Custom G-code, set *Tool change G-code* to:
   ```
   {if previous_extruder>=0}M600 ; swap filament
   G1 E0.3 F1500 ; prime{endif}
   ```
   The `if` skips the swap at the very start. `M600` is the filament change command on Prusa printers. Others may use a different one.
5. **Turn off the wipe tower** in Print Settings. The swap has its own purge.
6. **Remove the leftover tool commands.** PrusaSlicer also writes `T1`, which means "use tool 1", and a single-nozzle printer has no such tool. In the G-code substitutions, find `^T[1-9]$` as a regular expression and replace it with `; tool change removed`.
7. **Check before printing.** Open the G-code in a text editor. After the settings at the top there should be one line that starts with `M600`, before the second `;Z:` line, and none that start with `T1`.

### More than two colors

The same setup takes more colors. Make each color its own part, give each one its own extruder number, and give the body the last number. If all the colored parts are one layer thick, you need **one swap fewer than the number of colors**: three colors take two swaps, all in layer 1.

A three-color version of this card slices that way, with both swaps in layer 1. It hasn't been printed.

### Good to know

- Use the same kind of plastic for both colors, so they bond and run at the same temperature.
- One 0.2 mm layer of black is enough to look solid black over white, as the photo shows. Lighter colors may need more, and each extra layer of inlay needs more swaps.
- With a 0.4 mm nozzle, the 1 mm teeth and the 4.4 mm bold capitals printed clearly. The 3.4 mm lettering smudged, so it's now 5 mm.

## Print the card

For a **Prusa MK4S with the 0.4 mm high-flow nozzle, in PLA**. About 12 minutes plus the swap, and 5 g of plastic.

1. Copy [field-scale-card-mk4s-pla.gcode](files/field-scale-card-mk4s-pla.gcode) to the printer's USB drive.
2. Load **black** and start the print.
3. When it asks for a filament change, load **white** and purge until it runs clean. Clear any drips without touching the black.
4. Measure it: the card is 85.6 mm wide and the square marker is 30.0 mm. If it's off, the photos will be too.

**Don't run that G-code on another printer.** Use the parts instead: [black.stl](files/black.stl) and [white.stl](files/white.stl), loaded together as one object, with the steps above.

A textured or satin sheet gives a matte face with less glare. PLA is stiff and can crack if it's bent a lot; PETG is tougher.

| File | What it is |
| --- | --- |
| [field-scale-card-mk4s-pla.gcode](files/field-scale-card-mk4s-pla.gcode) | Ready to print on the MK4S |
| [field-scale-card-mk4s-pla.3mf](files/field-scale-card-mk4s-pla.3mf) | PrusaSlicer project with all the settings above |
| [black.stl](files/black.stl), [white.stl](files/white.stl) | The two parts, face down |
| [model.step](files/model.step), [model.sc](model.sc) | CAD, face up (STEP and SolidCraft) |

## Take the photo

- Lay the card flat, level with the surface you're measuring. If it's closer to the camera, the object will look smaller than it is.
- Keep the whole black square and its white border in view. Hold the card by the lettering.
- Make the card at least a fifth of the photo's width.

## What's on it

- **Outline:** 85.60 × 53.98 mm, the standard bank-card size.
- **Rulers:** 80 mm and 50 mm, from the bottom-left corner. The bars are 10 mm. From 10 mm on, the fine teeth mark every millimeter.
- **Marker:** a 30 mm [ArUco](https://docs.opencv.org/4.x/d5/dae/tutorial_aruco_detection.html) square (`DICT_4X4_50`, ID 23). Software such as OpenCV can find it, correct for the camera angle and calculate sizes.
- **The marker's size in words,** "TAG 30 mm", so a photo explains itself.

In 320 simulated photos, tilted up to 60°, with blur and noise, OpenCV found the marker every time. The card's size in the photo made the difference to measuring a 140 × 90 mm object:

| Card width in the photo | Typical error |
| --- | --- |
| 300 pixels or more | about 1% or less |
| 150 pixels | 1 to 4% |
| 80 pixels | roughly 10 to 60%: too small to use |

Real photos add lens distortion and uneven light, so expect somewhat worse. The photo at the top is the only real one tested so far.

## Change it

Lettering, sizes and thickness are in [build_model.py](build_model.py), which needs SolidCraft's command-line tool. [make_project.py](make_project.py) then packs the PrusaSlicer project, with the settings in [slicer.config](slicer.config). Slice it again afterwards: the G-code isn't rebuilt for you.

## License

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), like the rest of the [Field Archive](../../README.md). Credit: "Field Scale Card" by Maker Project Lab.
