#!/usr/bin/env python3
"""CON-101 Armrest Clip-On Bag Hook and Tray, Rev C. Writes the SolidCraft scripts, runs them and exports the files.

    python3 build_model.py            needs solidcraft-cli (SolidCraft) on this computer

Change a number below and run it again to get every file at the new size.
Frame: the armrest lies flat along Y. X points away from the sitter, Y to the front of the chair, Z up. The top of
the armrest is Z = 0 and its middle is X = 0. The clip is drawn for the sitter's RIGHT arm; the left one is its mirror.
"""
import json, math, os, shutil, subprocess, sys

# The armrest (Fabregas chair MODO08-0700). Width is from the maker's sheet; thickness is scaled off the maker's side view.
BAR_W, BAR_T = 53.0, 8.0
# Level: the armrest climbs toward the front, about 22 degrees at the back and 11 to 12 near the front, where this goes.
SLOPE = 12.0
# Clip
DEPTH = 40.0          # length along the armrest
PAD_T = 2.0           # self-adhesive rubber strip between the armrest and the clip
SPINE = 8.0           # thickness of the back of the clip, on the sitter's side
SIDE_GAP, UNDER_GAP = 1.0, 0.5
PINCH = 1.0           # how far the lower jaw springs down once the clip is on
JAW_T = 5.0
LATCH = 2.2           # height of the bump that clicks past the outer edge, above the jaw
SEAT_Z = 15.0         # height of the tray's underside over the middle of the armrest
# Bag hook
HOOK_D, HOOK_T, SADDLE = 25.0, 10.0, 30.0   # width along the armrest, thickness, room for the strap
NOSE_T, NOSE_H = 7.0, 12.0
# Tray: a flat sheet with no rim
TRAY_X, TRAY_Y, TRAY_T, TRAY_R = 90.0, 100.0, 6.0, 12.0
TRAY_OUT = 38.0       # outer edge of the tray
CORK_T = 2.0
SCREWS = [(-18.0, -12.0), (-18.0, 12.0), (22.0, -12.0), (22.0, 12.0)]
SCREW_D, PILOT_D, PILOT_L, HEAD_D = 4.0, 2.8, 8.0, 7.5   # 3.5 x 12 mm countersunk wood screws
# Fit test: a thin slice of the clip at the front end, and two rails running back from it at the tray's angle
TEST_DEPTH = 10.0     # length of the slice along the armrest
TEST_SEAT = 10.0      # height of the sloped top over the armrest; lower than the real one, to save plastic
RAIL_W, RAIL_X = 5.0, 23.0   # width of a rail, and how far its middle is from the middle of the armrest

CLI = shutil.which("solidcraft-cli") or os.path.expanduser("~/.local/bin/solidcraft-cli")
A = math.radians(SLOPE)
top_jaw, x_in, x_back = PAD_T, -BAR_W / 2 - SIDE_GAP, -BAR_W / 2 - SIDE_GAP - SPINE
under, crest = -BAR_T - UNDER_GAP, -BAR_T + PINCH
edge = BAR_W / 2


def rounded(points):
    """Lines and arcs round a closed outline. Each point is (x, y) or (x, y, radius)."""
    n, corners = len(points), []
    for i, p in enumerate(points):
        a, b, r = points[i - 1], points[(i + 1) % n], (p[2] if len(p) > 2 else 0)
        if not r: corners.append((p[:2], None, p[:2])); continue
        ua, ub = [((q[0] - p[0]) / math.dist(q[:2], p[:2]), (q[1] - p[1]) / math.dist(q[:2], p[:2])) for q in (a, b)]
        half = math.acos(max(-1, min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2
        t, mid = r / math.tan(half), (ua[0] + ub[0], ua[1] + ub[1])
        k = (r / math.sin(half) - r) / math.hypot(*mid)
        corners.append(((p[0] + ua[0] * t, p[1] + ua[1] * t), (p[0] + mid[0] * k, p[1] + mid[1] * k), (p[0] + ub[0] * t, p[1] + ub[1] * t)))
    out = []
    for i, (start, through, end) in enumerate(corners):
        if through: out.append(("sketch.arc.three_point", dict(start=start, through=through, end=end)))
        nxt = corners[(i + 1) % n][0]
        if math.dist(end, nxt) > 1e-6: out.append(("sketch.line", dict(points=[end, nxt])))
    return out


class Script:
    def __init__(self): self.steps = []
    def __call__(self, command, **params): self.steps.append({"command": command, "params": params})
    def sketch(self, name, plane, shapes, **more):
        self("sketch.create", plane=plane, name=name, **more)
        for command, params in shapes: self(command, **params)
        self("sketch.finish")


def across(y, s):
    """A plane across the armrest at Y = y. Sketch x is X, sketch y is Z."""
    return {"origin": [0, y * s, 0], "x_dir": [1, 0, 0], "y_dir": [0, 0, 1]}   # its normal is -Y


def seat(s):
    """The level plane the tray sits on. Sketch y runs along the tray, to the front."""
    return {"origin": [0, 0, SEAT_Z], "x_dir": [1, 0, 0], "y_dir": [0, math.cos(A), -s * math.sin(A)]}


def level_cut(c, s, seat_z):
    """Slope the top, so the tray sits level on an armrest that climbs to the front."""
    far, z = DEPTH, lambda y: seat_z - s * y * math.tan(A)
    c.sketch("Level cut", {"origin": [x_back - 5, 0, 0], "x_dir": [0, 1, 0], "y_dir": [0, 0, 1]},
             [("sketch.line", dict(closed=True, points=[[-far, z(-far)], [far, z(far)], [far, 60], [-far, 60]]))])
    c("solid.extrude", distance=TRAY_OUT - x_back + 10, operation="cut", targets=["Clip"], name="Level cut")


def grip(c, y_front, depth, high, top_jaw):
    """The C that slides on from the sitter's side, running from Y = y_front toward the back."""
    outline = [(x_back, high), (x_back, under - JAW_T - 0.5, 6), (x_in + 14, under - JAW_T - 0.5, 20), (edge - 6, crest - JAW_T, 20), (edge + 15.5, crest - JAW_T - 4.5, 1.5),
               (edge + 15.5, crest - 5.5, 1), (edge + 5.5, crest + LATCH, 1.5), (edge + 1 + LATCH, crest + LATCH, 0.8), (edge + 1, crest, 0.8), (edge - 8, crest, 8),
               (x_in + 15, under, 8), (x_in, under, 2), (x_in, top_jaw, 1.5), (TRAY_OUT, top_jaw), (TRAY_OUT, high)]
    c.sketch("Clip outline", across(y_front, 1), rounded(outline))
    c("solid.extrude", distance=depth, operation="new", name="Clip", body_name="Clip")


def clip(c, s):
    """The clip, with the bag hook on the outer side and a sloped top for the tray."""
    grip(c, DEPTH / 2, DEPTH, SEAT_Z + DEPTH / 2 * math.tan(A) + 3, top_jaw)
    level_cut(c, s, SEAT_Z)
    x0, x1 = TRAY_OUT - 12, TRAY_OUT + SADDLE
    saddle = top_jaw + HOOK_T
    arm = [(x0, top_jaw + 0.0), (x1 + NOSE_T, top_jaw, 9), (x1 + NOSE_T, saddle + NOSE_H, 3.4), (x1, saddle + NOSE_H, 3.4), (x1, saddle, 5), (x0, saddle)]
    y_far = -DEPTH / 2 + HOOK_D if s > 0 else DEPTH / 2
    c.sketch("Hook outline", across(y_far, 1), rounded(arm))
    c("solid.extrude", distance=HOOK_D, operation="join", targets=["Clip"], name="Bag hook")
    c.sketch("Screw pilots", seat(s), [("sketch.circle.center", dict(center=list(p), diameter=PILOT_D)) for p in SCREWS])
    c("solid.extrude", distance=PILOT_L, direction="negative", operation="cut", targets=["Clip"], name="Screw pilots", profiles="all")


def fit_test(c):
    """A slice of the grip with the tray's slope on top. The rails are as long as the real clip, so the angle is easy to see."""
    high = TEST_SEAT + DEPTH / 2 * math.tan(A) + 3
    grip(c, DEPTH / 2, TEST_DEPTH, high, 0)      # solid where the rubber goes, so it grips like the real one
    for side, x in (("inner", -RAIL_X), ("outer", RAIL_X)):
        c("solid.box", length=RAIL_W, width=DEPTH, height=high, center=[x, 0, high / 2], operation="join", targets=["Clip"], name=f"Rail, {side}")
    level_cut(c, 1, TEST_SEAT)


def tray(c, s, sink):
    """The tray and its cork. sink=True countersinks the screws, for the printed tray; a cut one is countersunk by hand."""
    x0, x1, y1 = TRAY_OUT - TRAY_X, TRAY_OUT, TRAY_Y / 2
    outline = rounded([(x0, -y1, TRAY_R), (x1, -y1, TRAY_R), (x1, y1, TRAY_R), (x0, y1, TRAY_R)])
    c.sketch("Tray cut", seat(s), outline + [("sketch.circle.center", dict(center=list(p), diameter=SCREW_D)) for p in SCREWS])
    c("solid.extrude", distance=TRAY_T, operation="new", name="Tray", body_name="Tray")
    if sink:
        d = (HEAD_D - SCREW_D) / 2
        for i, (x, y) in enumerate(SCREWS):
            at = lambda h: [x, y * math.cos(A) + s * h * math.sin(A), SEAT_Z - s * y * math.sin(A) + h * math.cos(A)]
            c.sketch(f"Countersink {i + 1}", {"origin": at(TRAY_T), "x_dir": [1, 0, 0], "y_dir": [0, s * math.sin(A), math.cos(A)]},
                     [("sketch.line", dict(closed=True, points=[[0, 0.5], [HEAD_D / 2 + 0.5, 0.5], [SCREW_D / 2 - 0.5, -d - 0.5], [0, -d - 0.5]]))])
            c("solid.revolve", axis="y", operation="cut", targets=["Tray"], name=f"Countersink {i + 1}")
    top = seat(s); top["origin"] = [0, s * TRAY_T * math.sin(A), SEAT_Z + TRAY_T * math.cos(A)]
    c.sketch("Cork cut", top, outline)
    c("solid.extrude", distance=CORK_T, operation="new", name="Cork", body_name="Cork")


def run(c, name, *args):
    with open(name + ".json", "w") as f: json.dump({"commands": c.steps}, f, indent=1)
    done = subprocess.run([CLI, "run", name + ".json", "--results", "--json-out", name + ".results.json", *args], capture_output=True, text=True, timeout=300)
    if done.returncode: sys.exit(f"{name}: {done.stderr or done.stdout}")
    os.remove(name + ".json"); os.remove(name + ".results.json")


COLOURS = {"Clip": "#f28c28", "Tray": "#d8b98a", "Cork": "#a9784a", "Rubber strip": "#2b2b2b"}
if __name__ == "__main__":
    os.makedirs("files", exist_ok=True)
    bed = lambda s: [0, -s * DEPTH / 2, 6]        # the clip prints standing on its back end, so its layers follow the C
    # Everything together, for the right arm
    c = Script(); clip(c, 1); tray(c, 1, False)
    c("solid.box", length=BAR_W - 3, width=DEPTH, height=PAD_T, center=[0, 0, PAD_T / 2], operation="new", body_name="Rubber strip", name="Rubber strip")
    for body, colour in COLOURS.items(): c("appearance.assign", bodies=[body], color=colour)
    c("sketch.export_dxf", sketch="Tray cut", path="files/tray-6mm.dxf", layers="roles", join=True)
    c("sketch.export_dxf", sketch="Cork cut", path="files/cork-2mm.dxf", layers="roles", join=True)
    c("document.inspect", measure=True)
    run(c, "model", "--save", "model.sc", "--out", "files/model.step", "--out", "model.glb")
    # The parts to print, each lying the way it should print
    for name, s in (("right", 1), ("left", -1)):
        c = Script(); clip(c, s); c("body.print_face", body="Clip", point=bed(s))
        c("file.export", path=f"files/clip-{name}-arm.stl", bodies=["Clip"], lay_on_print_faces=True)
        run(c, "clip-" + name)
    c = Script(); tray(c, 1, True); c("body.print_face", body="Tray", point=[-40, 0, SEAT_Z])
    c("file.export", path="files/tray-printed.stl", bodies=["Tray"], lay_on_print_faces=True); run(c, "tray")
    # One fit test does both arms: on the left arm it slides on from the outside, so its slope still faces the right way
    c = Script(); fit_test(c)
    c("body.print_face", body="Clip", point=[0, DEPTH / 2, 3])   # stands on its front end, rails up
    c("file.export", path="files/fit-test.stl", bodies=["Clip"], lay_on_print_faces=True); run(c, "fit")
