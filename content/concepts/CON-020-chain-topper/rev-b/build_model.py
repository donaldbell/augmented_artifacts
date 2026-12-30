#!/usr/bin/env python3
"""Chain Topper, Rev B. Writes the SolidCraft scripts, runs them and exports the files.

    python3 build_model.py            needs solidcraft-cli (SolidCraft) on this computer
    python3 build_model.py -v         also prints the measurements

Change a number below and run it again to get every file at the new size. Millimetres.
Frame: the post's middle is the Z axis and its flat top is Z = 0. Z is up.
Two printed parts: the topper (sleeve, springy fins, cone and slotted head) and the cap that locks into it.
"""
import json, math, os, shutil, subprocess, sys

# The post
RIM_D = 84.0                     # its flat top, inside a small bevel: this edge rests in the cone
# Sleeve: a plain tube round the post. It stops above the chrome band, which starts 115 to 125 down.
SLEEVE_R = 55.5                  # inside radius: room for a 100 mm post plus a folded fin
SLEEVE_T = 2.8
SLEEVE_BOTTOM = -108.0
# Four springy fins, curled inside the sleeve. They fold toward the wall as the post goes in.
FINS = 4
FIN_T, FIN_L = 3.0, 65.0         # thickness, and length measured along the curl
FIN_GAP = 1.5                    # gap to the sleeve at the fin's root
FIN_TIP_R = 41.5                 # the free tips sit on this radius, so an 85 mm post is held too
FIN_TOP = -20.0
RAMP_L, RAMP_H = 40.0, 44.0      # the lower corner of each fin is cut away, so the fins open gradually
# Cone: a 45 degree seat that centers the post's top edge, whatever its diameter
CONE_T = 3.5
# Head: four pieces of wall between four open slots
HEAD_R, HEAD_WALL, HEAD_TOP = 39.0, 5.0, 62.0
SLOT_W, SLOT_Z = 10.5, 16.0      # width takes chain up to 8 mm thick; height of the round slot bottom
# Cap lock: four lugs drop down the slots, then turn along a groove inside the head
GROOVE_R, GROOVE_Z, LUG_H = 41.5, 50.0, 3.7
LUG_W, LUG_R = 9.0, 41.1
TURN = 40.0                      # degrees clockwise to lock
BUMP = 1.4                       # step in the groove floor: lift the cap over it to unlock
LIFT = 1.8                       # room above each lug, so the cap can be lifted over the step
DOWN = 0.3                       # gap under each lug when the cap rests on the head
# Cap
CAP_R, CAP_EDGE, CAP_BEVEL, CAP_T = 44.0, 2.5, 8.0, 3.5
RING_R, RING_T = 38.5, 4.0       # ring that hangs inside the head and carries the lugs

CLI = shutil.which("solidcraft-cli") or os.path.expanduser("~/.local/bin/solidcraft-cli")
YELLOW = "#f5c211"
RIM = RIM_D / 2
OUT_R, HEAD_OUT = SLEEVE_R + SLEEVE_T, HEAD_R + HEAD_WALL
CONE_OUT = RIM + CONE_T * math.sqrt(2)          # outside of the cone is the line radius + Z = this
CAP_TOP = HEAD_TOP + CAP_EDGE + CAP_BEVEL


class Script:
    def __init__(self): self.steps = []
    def __call__(self, command, **params): self.steps.append(dict(command=command, params=params))
    def sketch(self, name, plane, shapes):
        self("sketch.create", plane=plane, name=name)
        for command, params in shapes: self(command, **params)
        self("sketch.finish")


def poly(points): return [("sketch.line", dict(closed=True, points=[list(p) for p in points]))]
def line(a, b): return ("sketch.line", dict(points=[list(a), list(b)]))
def arc(a, m, b): return ("sketch.arc.three_point", dict(start=list(a), through=list(m), end=list(b)))
def plane(origin, x_dir, y_dir): return dict(origin=list(origin), x_dir=list(x_dir), y_dir=list(y_dir))
def level(z): return plane((0, 0, z), (1, 0, 0), (0, 1, 0))


def upright(deg):
    """A plane through the post's axis, facing out at this angle. Sketch x is the radius, sketch y is Z."""
    a = math.radians(deg)
    return plane((0, 0, 0), (math.cos(a), math.sin(a), 0), (0, 0, 1))


def sector(c, name, points, mid, wide, **how):
    """Sweep a (radius, Z) outline round the post's axis, `wide` degrees centered on `mid`."""
    c.sketch(name + " outline", upright(mid), poly(points))
    c("solid.revolve", axis="y", angle=wide, symmetric=True, name=name, **how)


def fin_shape():
    """Center offset and radius of the arc a free fin follows: it leaves the root square and ends on FIN_TIP_R."""
    root = SLEEVE_R - FIN_GAP - FIN_T / 2
    def tip(rho):
        phi, x = FIN_L / rho, root - rho
        return math.hypot(x + (rho - FIN_T / 2) * math.cos(phi), (rho - FIN_T / 2) * math.sin(phi))
    lo, hi = 25.0, root
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if tip(mid) < FIN_TIP_R else (lo, mid)
    return root - lo, lo


def fins(c, bottom, top, ramp=True):
    x, rho = fin_shape()
    end = FIN_L / rho
    ri, ro, wall, g = rho - FIN_T / 2, rho + FIN_T / 2, SLEEVE_R + SLEEVE_T / 2, FIN_GAP / 2
    for i in range(FINS):
        turn = math.radians(45 + 360 / FINS * i)
        def spin(p): return (p[0] * math.cos(turn) - p[1] * math.sin(turn), p[0] * math.sin(turn) + p[1] * math.cos(turn))
        def at(r, phi): return spin((x + r * math.cos(phi), r * math.sin(phi)))
        name = f"Fin {i + 1}"
        c.sketch(name + " outline", level(bottom), [
            arc(at(ri, 0), at(ri, end / 2), at(ri, end)), arc(at(ri, end), at(rho, end + FIN_T / 2 / rho), at(ro, end)),
            arc(at(ro, end), at(ro, end / 2), at(ro, 0)),
            arc(at(ro, 0), spin((SLEEVE_R - g, -g)), spin((SLEEVE_R, 0))),
            line(spin((SLEEVE_R, 0)), spin((wall, 0))), line(spin((wall, 0)), spin((wall, -9))), line(spin((wall, -9)), at(ri, 0))])
        c("solid.extrude", distance=top - bottom, operation="new", name=name, body_name=name)
        if ramp:
            # Look square at the middle of the ramp, and slice the lower corner off toward the tip.
            phi = end - RAMP_L / 2 / rho
            a, m = turn + phi, at(rho, phi)
            half = rho * math.sin(RAMP_L / 2 / rho)
            k = RAMP_H / (2 * half)
            c.sketch(name + " ramp outline", plane((m[0] - 12 * math.cos(a), m[1] - 12 * math.sin(a), bottom), (-math.sin(a), math.cos(a), 0), (0, 0, 1)),
                     poly([(-half - 1, -k), (half + 5, -k), (half + 5, RAMP_H + 5 * k)]))
            c("solid.extrude", distance=24, operation="cut", targets=[name], name=name + " ramp")
        c("solid.combine", target="Topper", tools=[name], operation="join", name=name + " join")


def topper(c):
    c.sketch("Topper outline", upright(0), poly([
        (HEAD_R, HEAD_TOP), (HEAD_R, RIM - HEAD_R), (SLEEVE_R, RIM - SLEEVE_R), (SLEEVE_R, SLEEVE_BOTTOM), (OUT_R - 1, SLEEVE_BOTTOM),
        (OUT_R, SLEEVE_BOTTOM + 1), (OUT_R, CONE_OUT - OUT_R), (HEAD_OUT, CONE_OUT - HEAD_OUT), (HEAD_OUT, HEAD_TOP)]))
    c("solid.revolve", axis="y", operation="new", name="Topper", body_name="Topper")
    # Slots: two cuts straight through, crossing in the middle
    w, over = SLOT_W / 2, HEAD_TOP + 5
    for name, face in (("Slots along the row", plane((0, 60, 0), (1, 0, 0), (0, 0, 1))),
                       ("Slots across the row", plane((-60, 0, 0), (0, 1, 0), (0, 0, 1)))):
        c.sketch(name + " outline", face, [line((-w, SLOT_Z + w), (-w, over)), line((-w, over), (w, over)),
                 line((w, over), (w, SLOT_Z + w)), arc((w, SLOT_Z + w), (0, SLOT_Z), (-w, SLOT_Z + w))])
        c("solid.extrude", distance=120, operation="cut", targets=["Topper"], name=name)
    # Lock grooves: from each slot, clockwise. The roof slopes at 45 degrees so it prints without support.
    roof, r0 = LUG_R + GROOVE_Z + DOWN + LUG_H + LIFT, HEAD_R - 1
    half = math.degrees(LUG_W / 2 / LUG_R)
    bump0, bump1, stop = TURN - half - 4.2, TURN - half - 1.2, TURN + half + 1.0
    for i in range(4):
        for name, a, b, floor in (("Lock groove", 0, bump0, 0), ("Lock step", bump0, bump1, BUMP), ("Lock seat", bump1, stop, 0)):
            z = GROOVE_Z + floor
            sector(c, f"{name} {i + 1}", [(r0, z), (GROOVE_R, z), (GROOVE_R, roof - GROOVE_R), (r0, roof - r0)],
                   90 * i - (a + b) / 2, b - a, operation="cut", targets=["Topper"])
    fins(c, SLEEVE_BOTTOM, FIN_TOP)
    c("appearance.assign", bodies=["Topper"], color=YELLOW)


def cap(c):
    """The cap, drawn locked: its four notches line up with the four slots."""
    low, inner = GROOVE_Z + DOWN, RING_R - RING_T
    c.sketch("Cap outline", upright(0), poly([
        (0, CAP_TOP), (0, CAP_TOP - CAP_T), (inner, CAP_TOP - CAP_T), (inner, low), (RING_R, low), (RING_R, HEAD_TOP), (CAP_R, HEAD_TOP),
        (CAP_R, HEAD_TOP + CAP_EDGE), (CAP_R - CAP_BEVEL, CAP_TOP)]))
    c("solid.revolve", axis="y", operation="new", name="Cap", body_name="Cap")
    wide, mid = 2 * math.degrees(LUG_W / 2 / LUG_R), RING_R - RING_T / 2
    for i in range(4):
        sector(c, f"Lug {i + 1}", [(mid, low), (LUG_R, low), (LUG_R, low + LUG_H), (mid, low + LUG_H + LUG_R - mid)],
               90 * i - TURN, wide, operation="join", targets=["Cap"])
    r = CAP_R + 2
    c.sketch("Finger notch outline", level(HEAD_TOP - 0.5),
             [("sketch.circle.center", dict(center=p, diameter=SLOT_W)) for p in ([r, 0], [0, r], [-r, 0], [0, -r])])
    c("solid.extrude", distance=CAP_TOP - HEAD_TOP + 1, operation="cut", targets=["Cap"], name="Finger notches", profiles="all")
    c("appearance.assign", bodies=["Cap"], color=YELLOW)


def run(c, name, *args):
    c("document.inspect", measure=True)
    with open(name + ".json", "w") as f: json.dump(dict(commands=c.steps), f, indent=1)
    done = subprocess.run([CLI, "run", name + ".json", "--results", "--json-out", name + ".results.json", *args], capture_output=True, text=True, timeout=300)
    if done.returncode: sys.exit(f"{name}: {done.stderr or done.stdout}")
    if "-v" in sys.argv:
        with open(name + ".results.json") as f: got = json.load(f)
        got = got["results"] if isinstance(got, dict) else got
        last = got[-1].get("result", got[-1])
        print(name, json.dumps(last.get("bodies", last))[:3000])
    os.remove(name + ".json"); os.remove(name + ".results.json")


if __name__ == "__main__":
    os.makedirs("files", exist_ok=True)
    c = Script(); topper(c); cap(c)
    run(c, "model", "--save", "model.sc", "--out", "files/model.step", "--out", "model.glb")
    # The topper prints standing on the sleeve's open end; the cap prints upside down, on its flat top.
    edge = SLEEVE_R + SLEEVE_T / 2 - 0.5
    c = Script(); topper(c); c("body.print_face", body="Topper", point=[edge, 0, SLEEVE_BOTTOM])
    c("file.export", path="files/topper.stl", bodies=["Topper"], lay_on_print_faces=True); run(c, "topper")
    c = Script(); cap(c); c("body.print_face", body="Cap", point=[0, 0, CAP_TOP])
    c("file.export", path="files/cap.stl", bodies=["Cap"], lay_on_print_faces=True); run(c, "cap")
    # Fit test: a 10 mm ring of the sleeve with its four fins
    c = Script()
    c.sketch("Ring outline", upright(0), poly([(SLEEVE_R, 0), (OUT_R, 0), (OUT_R, 10), (SLEEVE_R, 10)]))
    c("solid.revolve", axis="y", operation="new", name="Topper", body_name="Topper")
    fins(c, 0, 10, ramp=False)
    c("body.print_face", body="Topper", point=[edge, 0, 0])
    c("file.export", path="files/fit-test.stl", bodies=["Topper"], lay_on_print_faces=True); run(c, "fit-test")
