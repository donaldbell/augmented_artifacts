#!/usr/bin/env python3
"""Clip-On Dog Bag Dispenser, Rev B. Writes the SolidCraft scripts, runs them and exports the files.

    python3 build_model.py            needs solidcraft-cli (SolidCraft) on this computer

Change a number below and run it again to get every file at the new size.
Frame: X points from the post to the street, Y to the front of the bin, Z up. X = 0 is the post's outer face and
Z = 0 is the top of the post. The cigarette plate and the post run from Y = -30 to 30.
Under the plate, two more directions are used: S runs up the sloping bottom strip of the plate from the post, and
N points straight up out of that strip. S = 0, N = 0 is where the strip's underside meets the post.
"""
import json, math, os, shutil, subprocess, sys

# The bottom strip of the cigarette plate (rough sizes, scaled off photos)
LIP_LOW = (0.0, -129.0)        # its underside at the post (X, Z)
LIP_HIGH = (36.0, -108.0)      # its underside at the street end
LIP_T = 3.02                   # its thickness, measured square to the strip
# How the parts grip the strip
RUBBER_T = 2.0                 # self-adhesive rubber strip on the roof
LIP_ROOM = 5.6                 # room for strip plus rubber: a 3.6 mm strip with the rubber, 5 mm and a bit without
TOUCH = 0.03                   # hair's breadth between parts that rest on each other
# The "sheet": every wall of the folded box and door
T = 3.0
BEND_IN = 2.0                  # inside radius of the folds
X0, X1 = 0.5, 45.5             # box, from the post to the street
Z0 = -186.5                    # underside of the box
Y_BACK, Y_MOUTH = -36.0, 38.0  # outside of the back wall, and the open front end
TOP_BEND = 8.0                 # outside radius of the top street-side fold
SEAM = 0.8                     # width and depth of the shadow line where the back sheet meets the wrap
# Band: one flat strip folded into a C. The long arm goes through the loop, the short one under the roof
BAND_S0, BAND_S1 = 10.0, 26.0  # its two edges, measured up the slope
BAND_T, BAND_R = 4.0, 1.5      # thickness and inside radius of its folds
WEB_Y = 33.5                   # inside of its front fold (clears a plate up to 64 mm deep, rounded corner included)
BAND_END = -38.0               # the long arm's tip, just past the back wall
SHORT_END = 12.0               # the short arm's tip
NOTCH_Y = 31.0                 # the notch in the roof that the band drops into
RELIEF = 3.0                   # diameter of the round relief holes at the fold corners
FIT = 0.4                      # room round the band in its slot and notch
# Ear: the part of the back wall that stands up behind the plate and takes the band's tip
EAR_S1, EAR_ABOVE = 31.0, 6.0
# Door: a flat sheet with its bottom folded under the box, and a lip that sits in a slot
DOOR_GAP, DOOR_IN = 0.2, 1.0   # room under the box, inside radius of the fold
TAB_Y0, TAB_Y1, TAB_H = 22.0, 25.0, 2.7
TAB_X0, TAB_X1 = 12.0, 34.0
# Screw: M4 x 16 with an ordinary M4 nut
SCREW_X, SCREW_Z, SCREW_HOLE = 36.5, -125.0, 4.4
NUT_W, NUT_T, NUT_Y = 7.3, 3.4, 27.6   # slot for the nut; Y of the slot's back face
# Green bag slot
SLOT_Y, SLOT_Z = 1.0, -153.0   # its middle
SLOT_L, SLOT_H = 54.0, 6.0
NECK, RIM, PROUD = 3.0, 2.5, 2.0       # wall of the part inside the hole, rim beyond it, how far it stands out
SNAP, SNAP_L = 0.6, 20.0       # two small bumps that click behind the wall
HOLE_FIT = 0.2                 # gap all round in the box's hole

CLI = shutil.which("solidcraft-cli") or os.path.expanduser("~/.local/bin/solidcraft-cli")
A = math.atan2(LIP_HIGH[1] - LIP_LOW[1], LIP_HIGH[0] - LIP_LOW[0])
U, N = (math.cos(A), math.sin(A)), (-math.sin(A), math.cos(A))
band_lo = LIP_T + TOUCH                  # N of each layer, from the band down
band_hi = band_lo + BAND_T
roof_out = band_lo - LIP_ROOM
roof_in = roof_out - T
arm_hi = roof_in - TOUCH


def at(s, n):
    """X and Z of a point given up the slope (s) and out of it (n)."""
    return (LIP_LOW[0] + s * U[0] + n * N[0], LIP_LOW[1] + s * U[1] + n * N[1])


def z_at(x, n):
    """Height of the sloping line N = n at this X."""
    return LIP_LOW[1] + ((x - LIP_LOW[0]) * math.sin(A) + n) / math.cos(A)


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


def rect(x0, y0, x1, y1, r=0):
    return rounded([(x0, y0, r), (x1, y0, r), (x1, y1, r), (x0, y1, r)])


def hexagon(x, y, r):
    return rounded([(x + r * math.cos(math.radians(k)), y + r * math.sin(math.radians(k))) for k in range(0, 360, 60)])


class Script:
    def __init__(self): self.steps = []
    def __call__(self, command, **params): self.steps.append({"command": command, "params": params})
    def solid(self, name, plane, shapes, distance, operation, body, **more):
        """Draw an outline, then push it into a solid."""
        self("sketch.create", plane=plane, name=name + " outline")
        for command, params in shapes: self(command, **params)
        self("sketch.finish")
        who = dict(body_name=body) if operation == "new" else dict(targets=[body])
        self("solid.extrude", distance=distance, operation=operation, name=name, **who, **more)


def end_view(y): return {"origin": [0, y, 0], "x_dir": [1, 0, 0], "y_dir": [0, 0, 1]}      # draws X, Z; pushes to -Y
def side_view(x): return {"origin": [x, 0, 0], "x_dir": [0, 1, 0], "y_dir": [0, 0, 1]}     # draws Y, Z; pushes to +X
def plan_view(z): return {"origin": [0, 0, z], "x_dir": [1, 0, 0], "y_dir": [0, 1, 0]}     # draws X, Y; pushes up
def slope_side(s):                                                                         # draws Y, N; pushes up the slope
    x, z = at(s, 0)
    return {"origin": [x, 0, z], "x_dir": [0, 1, 0], "y_dir": [N[0], 0, N[1]]}


def wrap(d):
    """The folded wrap's outline, d mm in from its outside."""
    x0, x1, n, r = X0 + d, X1 - d, roof_out - d, BEND_IN + T - d
    return rounded([(x0, Z0 + d, r), (x1, Z0 + d, r), (x1, z_at(x1, n), TOP_BEND - d), (x0, z_at(x0, n), r)])


def box(c):
    c.solid("Wrap", end_view(Y_MOUTH), wrap(0), Y_MOUTH - Y_BACK, "new", "Box")
    c.solid("Hollow", end_view(Y_MOUTH), wrap(T), Y_MOUTH - Y_BACK - T, "cut", "Box")
    c.solid("Shadow seam", end_view(Y_BACK + T + SEAM), wrap(0) + wrap(SEAM), SEAM, "cut", "Box")
    top, post = band_hi + FIT / 2 + EAR_ABOVE, X0 + 0.5
    ear = [at(EAR_S1, roof_in), (*at(EAR_S1, top), 4), (post, z_at(post, top), 3), (post, z_at(post, roof_in) - 4)]
    c.solid("Ear", end_view(Y_BACK + T), rounded(ear), T, "join", "Box")
    across = lambda lo, hi: rounded([at(BAND_S0 - FIT, lo), at(BAND_S1 + FIT, lo), at(BAND_S1 + FIT, hi), at(BAND_S0 - FIT, hi)])
    c.solid("Band slot", end_view(Y_BACK + T + 1), across(band_lo - FIT / 2, band_hi + FIT / 2), T + 2, "cut", "Box")
    c.solid("Roof notch", end_view(Y_MOUTH + 1), across(roof_in - 1, roof_out + 1), Y_MOUTH + 1 - NOTCH_Y, "cut", "Box")
    # Round relief holes where the folds meet, as in cut sheet. They also keep the loaded corners from being sharp
    dot = lambda x, y: ("sketch.circle.center", dict(center=[x, y], diameter=RELIEF))
    c.solid("Ear relief", end_view(Y_BACK + T), [dot(*at(EAR_S1, roof_out))], T + 1, "cut", "Box")
    ox, oz = at(0, roof_in - 1)
    c.solid("Notch relief", {"origin": [ox, 0, oz], "x_dir": [U[0], 0, U[1]], "y_dir": [0, 1, 0]},
            [dot(BAND_S0 - FIT, NOTCH_Y), dot(BAND_S1 + FIT, NOTCH_Y)], T + 2, "cut", "Box", profiles="all")
    # Nut block, growing out of the street wall at 45 degrees so it prints without supports
    wall, tip = X1 - T + 0.5, SCREW_X - 6
    c.solid("Nut block", plan_view(SCREW_Z - 6.5), rounded([(wall, Y_MOUTH), (tip, Y_MOUTH), (tip, NUT_Y - 4), (wall, NUT_Y - 4 - (wall - tip))]), 13, "join", "Box")
    c.solid("Screw hole", end_view(Y_MOUTH + 1), [("sketch.circle.center", dict(center=[SCREW_X, SCREW_Z], diameter=SCREW_HOLE))], 18, "cut", "Box")
    c.solid("Nut slot", end_view(NUT_Y + NUT_T), rect(tip - 1, SCREW_Z - NUT_W / 2, SCREW_X + 4.2, SCREW_Z + NUT_W / 2), NUT_T, "cut", "Box")
    # Bag slot, door slot and two drain holes
    y, z = SLOT_L / 2 + NECK + HOLE_FIT, SLOT_H / 2 + NECK + HOLE_FIT
    c.solid("Street hole", side_view(X1 - T - 1), rect(SLOT_Y - y, SLOT_Z - z, SLOT_Y + y, SLOT_Z + z, 2), T + 2, "cut", "Box")
    c.solid("Door slot", plan_view(Z0 - 1), rect(TAB_X0 - 0.5, TAB_Y0 - 1, TAB_X1 + 0.5, TAB_Y1 + 0.5), T + 2, "cut", "Box")
    c.solid("Drain holes", plan_view(Z0 - 1), [("sketch.circle.center", dict(center=[x, -24], diameter=5)) for x in (13, 33)], T + 2, "cut", "Box", profiles="all")
    c("solid.chamfer", edges=[[(X0 + X1) / 2, Y_MOUTH, Z0]], distance=1.5, name="Door fold room", body="Box")


def band(c, s0=BAND_S0, s1=BAND_S1, jaw=arm_hi):
    """The C-shaped band. jaw is the top of the short arm; the fit test raises it to where the rubber would be."""
    r, web, low = BAND_R + BAND_T, WEB_Y + BAND_T, arm_hi - BAND_T
    c.solid("Band", slope_side(s0), rounded([
        (BAND_END, band_lo, 1.2), (WEB_Y, band_lo, BAND_R), (WEB_Y, jaw, BAND_R), (SHORT_END, jaw, 1.2), (SHORT_END, low, 1.2),
        (web, low, r), (web, band_hi, r), (BAND_END, band_hi, 1.8)]), s1 - s0, "new", "Band")


def door(c):
    y0, y1, top = Y_MOUTH, Y_MOUTH + T, Z0 - DOOR_GAP
    c.solid("Door", side_view(X0), rounded([
        (y0, -90), (y0, top, DOOR_IN), (TAB_Y1, top, 0.5), (TAB_Y1, top + TAB_H, 1.4), (TAB_Y0, top + TAB_H, 1.0),
        (TAB_Y0, top - T, 1.0), (y1, top - T, DOOR_IN + T), (y1, -90)]), X1 - X0, "new", "Door")
    zl, zr = z_at(X0, roof_out), z_at(X1, roof_out)
    c.solid("Door top", end_view(y1 + 1), rounded([(X0 - 1, zl - 3), (X0, zl - 2), (X0 + 2, z_at(X0 + 2, roof_out)), (X1, zr, TOP_BEND),
            (X1, zr - 20), (X1 + 1, zr - 20), (X1 + 1, -80), (X0 - 1, -80)]), T + 2, "cut", "Door")
    # Leave the lip only where the slot is, with 45 degree ends
    h = TAB_H + 0.5
    for name, a, b, way in (("Lip end, post side", X0 - 1, TAB_X0, 1), ("Lip end, street side", X1 + 1, TAB_X1, -1)):
        c.solid(name, end_view(TAB_Y1 + 1), rounded([(a, top), (b, top), (b + way * h, top + h), (a, top + h)]), T + 2, "cut", "Door")
    c.solid("Door screw hole", end_view(y1 + 1), [("sketch.circle.center", dict(center=[SCREW_X, SCREW_Z], diameter=SCREW_HOLE))], T + 2, "cut", "Door")


def slot(c):
    l, h, n, depth = SLOT_L / 2, SLOT_H / 2, NECK, T + 1.6
    ring = lambda e, r: rect(SLOT_Y - l - e, SLOT_Z - h - e, SLOT_Y + l + e, SLOT_Z + h + e, r)
    c.solid("Slot rim", side_view(X1), ring(n + RIM, 3), PROUD, "new", "Green slot")
    c.solid("Slot neck", side_view(X1 - depth), ring(n, 1.8), depth, "join", "Green slot")
    for way, name in ((1, "Upper snap"), (-1, "Lower snap")):
        z, x = SLOT_Z + way * (h + n), X1 - T - 0.1
        c.solid(name, end_view(SLOT_Y + SNAP_L / 2), rounded([(x, z - way), (x, z + way * SNAP), (x - 0.4, z + way * SNAP), (x - 1.4, z - way * 0.1), (x - 1.4, z - way)]), SNAP_L, "join", "Green slot")
    c.solid("Slot opening", side_view(X1 - depth - 1), ring(0, 1), depth + PROUD + 2, "cut", "Green slot")
    c("solid.chamfer", edges=[[X1 + PROUD, SLOT_Y, SLOT_Z + h]], distance=1.2, name="Soft slot edge", body="Green slot")
    c("solid.chamfer", edges=[[X1 + PROUD, SLOT_Y, SLOT_Z + h + n + RIM]], distance=0.6, name="Soft rim", body="Green slot")


def bought(c):
    c.solid("Rubber strip", slope_side(8), rect(-29, roof_out, 29, roof_out + RUBBER_T), 22, "new", "Rubber strip")
    y = Y_MOUTH + T
    c("solid.cylinder", diameter=7.6, height=2.2, base=[SCREW_X, y, SCREW_Z], axis="Y", operation="new", body_name="Screw", name="Screw head")
    c("solid.cylinder", diameter=3.9, height=16, base=[SCREW_X, y - 16, SCREW_Z], axis="Y", operation="join", targets=["Screw"], name="Screw shank")
    c.solid("Hex key hole", end_view(y + 3), hexagon(SCREW_X, SCREW_Z, 1.44), 2.3, "cut", "Screw")
    c.solid("Nut", end_view(NUT_Y + NUT_T - 0.05), hexagon(SCREW_X, SCREW_Z, 4.04), 3.2, "new", "Nut")
    c("solid.cylinder", diameter=4, height=8, base=[SCREW_X, NUT_Y - 2, SCREW_Z], axis="Y", operation="cut", targets=["Nut"], name="Nut hole")


def run(c, name, *args):
    with open(name + ".json", "w") as f: json.dump({"commands": c.steps}, f, indent=1)
    done = subprocess.run([CLI, "run", name + ".json", "--results", "--json-out", name + ".results.json", *args], capture_output=True, text=True, timeout=300)
    if done.returncode: sys.exit(f"{name}: {done.stderr or done.stdout}")
    if not os.environ.get("KEEP"): os.remove(name + ".json"); os.remove(name + ".results.json")


COLOURS = {"Box": "#3a3c3e", "Band": "#3a3c3e", "Door": "#3a3c3e", "Green slot": "#5fd02f", "Rubber strip": "#1c1c1c", "Screw": "#8c8f91", "Nut": "#8c8f91"}
if __name__ == "__main__":
    os.makedirs("files", exist_ok=True)
    c = Script(); box(c); band(c); door(c); slot(c); bought(c)
    for body, colour in COLOURS.items(): c("appearance.assign", bodies=[body], color=colour)
    c("document.inspect", measure=True)
    run(c, "model", "--save", "model.sc", "--out", "files/model.step", "--out", "model.glb")
    # The parts to print, each lying the way it should print
    side = lambda s: [at(s, 0)[0], WEB_Y + BAND_T / 2, at(s, 0)[1]]
    for name, body, make, down in (
            ("box", "Box", box, [23, Y_BACK, -160]),               # on its back wall, open end up
            ("band", "Band", band, side(BAND_S0)),                 # on its edge, so the layers follow the C
            ("door", "Door", door, [X0, Y_MOUTH + T / 2, -160]),   # on the edge that faces the post, so the layers follow the fold
            ("green-slot", "Green slot", slot, [X1 + PROUD, SLOT_Y, SLOT_Z + SLOT_H / 2 + 2.5])):
        c = Script(); make(c); c("body.print_face", body=body, point=down)
        c("file.export", path=f"files/{name}.stl", bodies=[body], lay_on_print_faces=True); run(c, "part-" + name)
    c = Script(); band(c, 10, 20, roof_out + RUBBER_T)             # solid where the roof and rubber go, so it grips like the real one
    c("body.print_face", body="Band", point=side(10))
    c("file.export", path="files/fit-test.stl", bodies=["Band"], lay_on_print_faces=True); run(c, "fit")
