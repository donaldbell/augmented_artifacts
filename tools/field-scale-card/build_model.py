"""Field Scale Card: a wallet-size photo scale with a flush two-colour face, printed face down.

  python3 build_model.py     needs solidcraft-cli; writes model.sc and files/model.step (readable side up)
                             and files/black.stl + files/white.stl (face down, readable side on the bed)

The black markings are inlaid in the face: layer 1 holds black and white side by side, the rest is solid white.
Origin is the card's lower-left corner, the zero of both scales. All sizes in mm.
"""
import json, math, os, struct, subprocess
from concurrent.futures import ThreadPoolExecutor

W, H, R = 85.60, 53.98, 3.18      # ISO/IEC 7810 ID-1, the bank-card outline
CARD_T, INK_T = 0.8, 0.2          # a bank card is 0.76; the ink is exactly the first printed layer
TOOTH, SPINE, BAR = 2.6, 0.8, 3.6 # depth of the 1 mm teeth, the line joining them, the 10 mm blocks
X_END, Y_END = 80, 50             # scale lengths
MARK, MX, MY = 30.0, 50.6, 17.2   # ArUco size and lower-left corner
FONT = "Arial"
TITLE = ["FIELD", "ARCHIVE"]
# ArUco DICT_4X4_50 id 23, '#' = black. No two cells meet only at a corner, so it prints as one clean piece.
MARKER = ["######", "#..#.#", "#..#.#", "#.####", "###.##", "######"]

cmds = []
def c(command, **params): cmds.append({"command": command, "params": params})

def poly(pts):
    c("sketch.line", points=[[round(x, 4), round(y, 4)] for x, y in pts], closed=True)

def outline(rows, cell, x0, y0):
    """Closed outlines around the black cells of a grid (outer edge and holes)."""
    n = len(rows); black = lambda i, j: 0 <= i < n and 0 <= j < n and rows[n - 1 - j][i] == "#"
    nxt = {}
    for i in range(n):
        for j in range(n):
            if not black(i, j): continue
            for (di, dj), a, b in (((0, -1), (i, j), (i + 1, j)), ((1, 0), (i + 1, j), (i + 1, j + 1)),
                                   ((0, 1), (i + 1, j + 1), (i, j + 1)), ((-1, 0), (i, j + 1), (i, j))):
                if not black(i + di, j + dj):
                    assert a not in nxt, "cells meet only at a corner"
                    nxt[a] = b
    loops = []
    while nxt:
        start = p = next(iter(nxt)); loop = []
        while p in nxt:
            loop.append(p); p = nxt.pop(p)
        m = len(loop)
        loop = [q for k, q in enumerate(loop) if not (
            (loop[k - 1][0] == q[0] == loop[(k + 1) % m][0]) or (loop[k - 1][1] == q[1] == loop[(k + 1) % m][1]))]
        loops.append([(x0 + x * cell, y0 + y * cell) for x, y in loop])
    return loops

def edge_side(end):   # outer edge from 10 to `end`: teeth fill 11-12, 13-14 ... so every tooth edge is a whole mm
    pts = [(10, 0), (10, TOOTH)]
    for t in range(11, end, 2): pts += [(t, TOOTH), (t, 0), (t + 1, 0), (t + 1, TOOTH)]
    return pts[:-1] if end % 2 == 0 else pts
def bar_side(end):    # inner side, back from `end` to 10: blocks fill 20-30, 40-50, 60-70
    a, b = TOOTH + SPINE, TOOTH + SPINE + BAR
    pts = [(end, a)]
    for t in range((end - 1) // 20 * 20, 10, -20):
        pts += [(min(t + 10, end), a), (min(t + 10, end), b), (t, b), (t, a)]
    pts += [(10, a), (10, b)]
    return [p for k, p in enumerate(pts) if k == 0 or p != pts[k - 1]]

# --- base
c("sketch.create", plane="XY", name="Card outline")
def rrect_arc(cx, cy, a0):
    p = lambda a: [cx + R * math.cos(math.radians(a)), cy + R * math.sin(math.radians(a))]
    c("sketch.arc.three_point", start=p(a0), through=p(a0 + 45), end=p(a0 + 90))
for a, b in (((R, 0), (W - R, 0)), ((W, R), (W, H - R)), ((W - R, H), (R, H)), ((0, H - R), (0, R))):
    c("sketch.line", points=[a, b])
rrect_arc(W - R, R, 270); rrect_arc(W - R, H - R, 0); rrect_arc(R, H - R, 90); rrect_arc(R, R, 180)
c("sketch.finish")
c("solid.extrude", sketch="Card outline", distance=CARD_T, name="Base", body_name="Card (white)")

# --- ink
c("sketch.create", plane="XY", offset=str(round(CARD_T - INK_T, 4)), name="Ink")
b = TOOTH + SPINE + BAR
bottom = [(R, 0)] + edge_side(X_END) + bar_side(X_END)
left = [(y, x) for x, y in edge_side(Y_END) + bar_side(Y_END)][::-1]
path = bottom + [(b, b)] + left + [(0, R)]
c("sketch.line", points=[[round(x, 4), round(y, 4)] for x, y in path])
rrect_arc(R, R, 180)
for loop in outline(MARKER, MARK / 6, MX, MY): poly(loop)

def text(s, x, y, h, align="left", sp=0.0, v="baseline"):
    c("sketch.text", text=s, at=[x, y], height=h, font=FONT, bold=True, align=align, letter_spacing=sp, vertical_align=v)
NUM = 3.6
for x in range(20, X_END + 1, 10): text(str(x), x, b + 1.2, NUM, "center", 0.15)
for y in range(20, Y_END + 1, 10): text(str(y), b + 1.2, y, NUM, "left", 0.15, "middle")
text("10", b + 1.2, b + 1.2, NUM, "left", 0.15)            # shared by both scales
TX = 15.8                                                  # text column; must end >= 4 mm left of the marker
# Rows sit midway between the 20/30/40/50 labels, so a label is never read as part of a line of text.
text(TITLE[0], TX, 45, 4.4, sp=0.2, v="middle"); text(TITLE[1], TX, 35, 4.4, sp=0.2, v="middle")
text("TAG", TX, 25, 5.0, sp=0.4, v="middle")               # the marker's size. Lettering under about 4 mm smudged
text("30 mm", TX, 15.6, 5.0, sp=0.5, v="middle")           # in the first print, and "30" could be read as "80".
c("sketch.finish")

HERE = os.path.dirname(os.path.abspath(__file__)); FILES = os.path.join(HERE, "files")
def cli(*a): return subprocess.run(["solidcraft-cli", *a], cwd=HERE, check=True, capture_output=True, text=True).stdout
def script(fn, cs): json.dump({"commands": cs}, open(os.path.join(HERE, fn), "w"), indent=1); return fn
def ext(op, **k): return {"command": "solid.extrude", "params": {"sketch": "Ink", "distance": INK_T, "name": "Ink " + op, "operation": op, **k}}

def face_down(src, dst):
    """Turn the mesh over about the card's vertical centre line (a rotation, so the lettering is not mirrored)."""
    b = open(src, "rb").read(); n = struct.unpack("<I", b[80:84])[0]; out = bytearray(b[:84])
    for i in range(n):
        v = list(struct.unpack("<12f", b[84 + i * 50:132 + i * 50]))
        v[0], v[2] = -v[0], -v[2]
        for k in (3, 6, 9): v[k], v[k + 2] = W - v[k], CARD_T - v[k + 2]
        out += struct.pack("<12f", *v) + b"\0\0"
    open(dst, "wb").write(out); os.remove(src)

def job(kind):
    pocket, fill = ext("cut", targets=["Card (white)"]), ext("new", body_name="Ink (black)")
    if kind == "design":
        d = "model.sc"
        cli("run", script("design.tmp.json", cmds + [pocket, fill]), "--save", d, "--quiet")
        bodies = json.loads(cli("eval", "--in", d))["bodies"]
        paint = [{"command": "appearance.assign", "params": {"bodies": [b["name"] for b in bodies if b["name"].startswith(n)], "color": col}} for n, col in (("Card", "#f4f4f0"), ("Ink", "#151515"))]
        cli("run", script("colours.tmp.json", paint), "--in", d, "--save", d, "--out", "files/model.step", "--quiet")
        for t in ("design.tmp.json", "colours.tmp.json"): os.remove(os.path.join(HERE, t))
        return "volume, white + black: %.2f + %.2f mm3" % tuple(sum(b["volume_mm3"] for b in bodies if b["name"].startswith(n)) for n in ("Card", "Ink"))
    steps = cmds + [pocket] if kind == "white" else [c for c in cmds if c["params"].get("name") != "Base" and c["command"] != "appearance.assign"] + [fill]
    f = os.path.join(HERE, kind + ".tmp.json"); json.dump({"commands": steps}, open(f, "w"))
    cli("run", f, "--out", kind + ".tmp.stl", "--quiet"); os.remove(f)
    face_down(os.path.join(HERE, kind + ".tmp.stl"), os.path.join(FILES, kind + ".stl"))
    return "files/" + kind + ".stl"

with ThreadPoolExecutor() as ex:          # the three builds are independent
    for r in [ex.submit(job, k) for k in ("design", "white", "black")]: print(r.result())
