# Field Scale Card

A ruler the size of a bank card and half as thick. Keep it in your wallet and put it next to things when you photograph them, so that people, and AI models like Claude, can work out how big they are.

It's also an example of a neat trick: **printing several colors within a single layer, on a printer with one nozzle, by swapping filament by hand.**

![The printed card: white, with a red title, black rulers along two edges and a square black marker](printed.jpg)

*Printed on a Prusa MK4S. Red, black and white are all in the same 0.2 mm layer.*

> **Status:** printed, and it works. On this card the 0 of the lower "50" came loose while printing, which also left a small bump on the back. See [If something comes loose](#if-something-comes-loose). The marker measures 30.00 mm with calipers, as designed. Printers vary, so measure yours too.

## The trick: several colors in one layer

A filament swap on a single-nozzle printer usually happens *between* layers, so each layer is all one color. To get a second color on the face, you have to raise it, where it can snag and peel, or sink it, where it collects dirt.

Here the swaps happen *partway through* a layer. The printer lays down everything red in layer 1, stops for a swap, prints everything black in the same layer, stops again, then fills in the white around them. The colors sit side by side and the face is flat.

![Four steps: red title on the bed, black markings added, white filled in around them, then a solid white layer on top](how-it-prints.png)

The card prints **face down**, so it looks reversed on the bed. One more layer of white bonds to the back of the colors and holds them together. The whole card is two layers: 0.4 mm. The face takes on the texture of the print sheet.

If all the colored parts are one layer thick, you need **one swap fewer than the number of colors**. Three colors take two swaps.

People have been doing manual multicolor in [PrusaSlicer](https://forum.prusa3d.com/forum/prusaslicer/manual-multicolor/paged/5/) for years. What makes it easy here is keeping the colors to the first layer, so there are few swaps, and letting the slicer place them.

### Use it for your own design

It suits signs, labels, badges, panels and dials: anything flat with colored markings.

1. **Model one part per color.** The markings are exactly as thick as your first layer. The body has matching pockets, with no gap between them.
2. **Turn it face down.** Rotate it, don't mirror it.
3. **Load the parts as one object** in PrusaSlicer. Give each color its own extruder number, in the order you want them to print, with the body last. Red before black needs less purging than black before red.
4. **Tell PrusaSlicer you'll swap by hand.** In Printer Settings, set the number of extruders to the number of colors and turn on *Single Extruder Multi Material*.
5. **Make the swap happen away from the print.** This matters most. See below.
6. **Turn off the wipe tower** in Print Settings.
7. **Remove the leftover tool commands.** PrusaSlicer also writes `T1` and `T2`, which mean "use tool 1" and "use tool 2", and a single-nozzle printer has no such tools. In the G-code substitutions, find `^T[1-9]$` as a regular expression and replace it with `; tool change removed`.
8. **Check before printing.** Open the G-code in a text editor. After the settings at the top there should be one line starting with `M600` for each swap, all before the second `;Z:` line, and none starting with `T1` or `T2`.

### Swap away from the print

After a swap, the printer goes back to where it paused. If that's on top of your print, leftover filament drips right there. An earlier version did exactly that: it paused on the last red letter and dropped a black blob on it.

So move to an empty part of the bed first, and purge and wipe there. The purge line catches the first plastic out of the nozzle, with any strings, bits of the last color or partial clogs, before it reaches the print. The card in the photo had one after each swap, on top of the printer's usual one at the start, and came out much cleaner. Other settings changed at the same time, so the purge lines may not deserve all the credit. This goes in *Tool change G-code*, under Custom G-code in Printer Settings:

```
{if previous_extruder>=0}; swap color, away from the print
G1 E-0.7 F2100 ; retract
G1 Z5 F720 ; lift clear
G1 X5 Y{next_extruder*6-2} F9000 ; go to the empty front-left corner
M600 ; swap filament. The printer comes back here
G1 Z0.25 F720
G1 E0.7 F1500
G1 X30 E8 F500 ; purge line
G1 X44 E2 F800 ; thinner
G1 X47 Z0.05 F8000 ; wipe the tip on the bed
G1 X50 Z0.2 F8000
G1 Z1.5 F720 ; travel back above the print
{endif}
```

**The positions are for a Prusa MK4S** with a small print in the middle of the bed. `Z0.05` brings the nozzle almost onto the sheet, so check the numbers for your printer. `M600` is the filament change command on Prusa printers; others may use a different one.

### Good to know

- Use the same kind of plastic for every color, so they bond and run at the same temperature.
- Lift the nozzle on travel moves. The MK4S preset ramps up gently, so on short moves it skims the print and can pick up bits of the other colors. Here it goes straight up 0.4 mm instead (*Lift height* 0.4, *ramping lift* off).
- Slow the first layer down. This one runs at 25 to 40 mm/s, at 220 °C.
- With a 0.4 mm nozzle, 4.4 mm bold capitals and 1 mm ruler teeth print clearly. Lettering at 3.4 mm smudged until "30" could be read as "80", so that text is now 5 mm.

## Print the card

For a **Prusa MK4S with the 0.4 mm high-flow nozzle, in PLA**. About 14 minutes plus two swaps, and 2.4 g of plastic.

1. Wash the print sheet with dish soap and dry it. Small numbers need a clean sheet to grip.
2. Copy [field-scale-card-mk4s-pla.gcode](files/field-scale-card-mk4s-pla.gcode) to the printer's USB drive.
3. Load **red** and start the print.
4. At the first filament change, load **black**. At the second, load **white**, and purge until it runs clean. Each time, clear any plastic hanging from the nozzle while it's away from the card.
5. Let the sheet cool, then flex it to release the card. Throw away the purge lines at the front of the bed.
6. Measure it: the card is 85.6 mm wide and the square marker is 30.0 mm. If it's off, the photos will be too.

**Don't run that G-code on another printer.** Use the parts instead, loaded together as one object, with the steps above.

**Only two colors?** In the [PrusaSlicer project](files/field-scale-card-mk4s-pla.3mf), change the red part's extruder from 1 to 2. Then it prints black first, with one swap to white.

| File | What it is |
| --- | --- |
| [field-scale-card-mk4s-pla.gcode](files/field-scale-card-mk4s-pla.gcode) | Ready to print on the MK4S. The card in the photo came from this file |
| [field-scale-card-mk4s-pla.3mf](files/field-scale-card-mk4s-pla.3mf) | PrusaSlicer project with all the settings above |
| [red.stl](files/red.stl), [black.stl](files/black.stl), [white.stl](files/white.stl) | The three parts, face down |
| [model.step](files/model.step), [model.sc](model.sc) | CAD, face up (STEP and SolidCraft) |

### If something comes loose

The numbers beside the rulers are the smallest separate shapes, so they're the likeliest to let go of the sheet. The marker and the bars are what software measures, so a missing number doesn't spoil the card. If it happens, wash the sheet and try the first layer 5 to 10 °C hotter. If a blob lands on a letter during a swap, leave it: picking at it can pull the letter off.

## Take the photo

- Lay the card flat, level with the surface you're measuring. If it's closer to the camera, the object will look smaller than it is.
- Keep the whole black square and its white border in view. Hold the card by the lettering.
- Make the card at least a fifth of the photo's width. Go closer on dark objects: the card is thin enough that the white can look gray.

## What's on it

- **Outline:** 85.60 × 53.98 mm, the standard bank-card size.
- **Rulers:** 80 mm and 50 mm, from the bottom-left corner. The bars are 10 mm. From 10 mm on, the fine teeth mark every millimeter.
- **Marker:** a 30 mm [ArUco](https://docs.opencv.org/4.x/d5/dae/tutorial_aruco_detection.html) square (`DICT_4X4_50`, ID 23). Software such as OpenCV can find it, correct for the camera angle and calculate sizes.
- **The marker's size in words,** "TAG 30 mm", so a photo explains itself.

This is the photo from the top of the page after OpenCV found the marker and flattened the picture. Measured against the marker, the bars along the bottom are within 0.3 mm of where they should be, and the ones up the side within 0.8 mm.

![The same card, flattened so it looks as if it was photographed from straight above](flattened.jpg)

That only works if the marker itself is the right size. On this card, calipers lined up with its edges read 30.00 mm along the card's long side. The short side hasn't been measured.

![Digital calipers lined up with the edges of the marker, reading 30.00 mm](calipers.jpg)

In 320 simulated photos, tilted up to 60°, with blur and noise, OpenCV found the marker every time. The card's size in the photo made the difference to measuring a 140 × 90 mm object:

| Card width in the photo | Typical error |
| --- | --- |
| 300 pixels or more | about 1% |
| 150 pixels | 1 to 4% |
| 80 pixels | roughly 10 to 60%: too small to use |

With the white dimmed a lot, to copy a thin card on something dark, the error at 300 pixels or more went up to about 3%. Real photos add lens distortion and uneven light too.

## Change it

Lettering, sizes and thickness are in [build_model.py](build_model.py), which needs SolidCraft's command-line tool. For a stiffer card, set `CARD_T` to 0.8, about as thick as a bank card. [make_project.py](make_project.py) then packs the PrusaSlicer project, with the settings in [slicer.config](slicer.config). Slice it again afterwards: the G-code isn't rebuilt for you.

## License

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), like the rest of the [Field Archive](../../README.md). Credit: "Field Scale Card" by Maker Project Lab.
