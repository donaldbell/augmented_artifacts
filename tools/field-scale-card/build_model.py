"""Field Scale Card: a wallet-size photo scale with red, black and white side by side in one printed layer.

  python3 build_model.py     needs solidcraft-cli; writes model.sc and files/model.step (readable side up)
                             and files/red.stl, black.stl, white.stl (face down, readable side on the bed)

The markings are inlaid in the face: layer 1 holds all the colours, the rest is solid white.
Origin is the card's lower-left corner, the zero of both scales. All sizes in mm.
"""
import json, math, os, struct, subprocess
from concurrent.futures import ThreadPoolExecutor

W, H, R = 85.60, 53.98, 3.18      # ISO/IEC 7810 ID-1, the bank-card outline
CARD_T, INK_T = 0.4, 0.2          # one layer of colour, one of white. 0.8 is about a bank card. Use multiples of 0.2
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
TITLE_AT = len(cmds)
text(TITLE[0], TX, 45, 4.4, sp=0.2, v="middle"); text(TITLE[1], TX, 35, 4.4, sp=0.2, v="middle")
TITLE_END = len(cmds)
text("TAG", TX, 25, 5.0, sp=0.4, v="middle")               # the marker's size. Lettering under about 4 mm smudged
text("30 mm", TX, 15.6, 5.0, sp=0.5, v="middle")           # in the first print, and "30" could be read as "80".
c("sketch.finish")


HERE = os.path.dirname(os.path.abspath(__file__))
def sketch(name, title):                  # the ink sketch with only the title, or everything but the title
    k = next(i for i, c in enumerate(cmds) if c["params"].get("name") == "Ink")
    head = {"command": "sketch.create", "params": {**cmds[k]["params"], "name": name}}
    body = cmds[TITLE_AT:TITLE_END] if title else cmds[k + 1:TITLE_AT] + cmds[TITLE_END:-1]
    return [head] + body + [{"command": "sketch.finish", "params": {}}]
def ext(sk, op, **p): return {"command": "solid.extrude", "params": {"sketch": sk, "distance": INK_T, "name": sk + " " + op, "operation": op, **p}}

def face_down(src, dst):
    """Turn the mesh over about the card's vertical centre line (a rotation, so the lettering is not mirrored)."""
    b = open(src, "rb").read(); n = struct.unpack("<I", b[80:84])[0]; out = bytearray(b[:84])
    for i in range(n):
        v = list(struct.unpack("<12f", b[84 + i * 50:132 + i * 50])); v[0], v[2] = -v[0], -v[2]
        for k in (3, 6, 9): v[k], v[k + 2] = W - v[k], CARD_T - v[k + 2]
        out += struct.pack("<12f", *v) + b"\0\0"
    open(dst, "wb").write(out); os.remove(src)

def cli(*a): return subprocess.run(["solidcraft-cli", *a], cwd=HERE, check=True, capture_output=True, text=True).stdout
def job(kind):
    def script(steps): json.dump({"commands": steps}, open(os.path.join(HERE, kind + ".tmp.json"), "w")); return kind + ".tmp.json"
    red, black = sketch("Red", True), sketch("Black", False)
    if kind == "red": steps = red + [ext("Red", "new")]
    elif kind == "black": steps = black + [ext("Black", "new")]
    else:
        base = cmds[:next(i for i, c in enumerate(cmds) if c["params"].get("name") == "Ink")]
        steps = base + red + [ext("Red", "cut", targets=["Card (white)"])] + black + [ext("Black", "cut", targets=["Card (white)"])]
        if kind == "design":
            col = lambda b, h: {"command": "appearance.assign", "params": {"bodies": b, "color": h}}
            steps += [ext("Red", "new", body_name="Red"), ext("Black", "new", body_name="Black")]
            cli("run", script(steps), "--save", "model.sc", "--quiet")
            names = [b["name"] for b in json.loads(cli("eval", "--in", "model.sc"))["bodies"]]
            cli("run", script([col([n for n in names if n.startswith(k)], h) for k, h in (("Card", "#f4f4f0"), ("Red", "#c8281e"), ("Black", "#151515"))]),
                "--in", "model.sc", "--save", "model.sc", "--out", "files/model.step", "--quiet")
            os.remove(os.path.join(HERE, "design.tmp.json")); return kind
    cli("run", script(steps), "--out", kind + ".tmp.stl", "--quiet"); os.remove(os.path.join(HERE, kind + ".tmp.json"))
    face_down(os.path.join(HERE, kind + ".tmp.stl"), os.path.join(HERE, "files", kind + ".stl")); return kind

if __name__ == "__main__":                # the four builds are independent
    with ThreadPoolExecutor() as ex: print(*ex.map(job, ("red", "black", "white", "design")))
