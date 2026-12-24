#!/usr/bin/env python3
"""Draw the circuit board in the Electronics & robotics exhibit: place its parts, route its copper.

    python3 chronos-journey-blender/film/make_board.py

A small autorouter (A* on a 0.25 mm grid, 45-degree corners, two layers) joins
the parts' pads, then a ground pour fills what is left, as on a real board. So
the traces in the render go somewhere. Writes to .cache/film/made/board/:
albedo.png, height.png, metal.png (3840 x 2560) and parts.json (what
shots/exhibit_robot.py stands on the pads). Needs numpy, scipy and Pillow.
"""
import heapq
import json
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, ".cache", "film", "made", "board")
W, H = 96.0, 64.0  # millimetres
PX = 40  # pixels per millimetre
STEP = 0.25
rng = random.Random(12)

parts, pads, silk = [], [], []  # pads: (x, y, w, h, net, round)


def rot(x, y, a):
    c, s = round(math.cos(math.radians(a)), 6), round(math.sin(math.radians(a)), 6)
    return x * c - y * s, x * s + y * c


def part(kind, ref, x, y, a=0, **more):
    parts.append(dict(kind=kind, ref=ref, x=x, y=y, a=a, **more))

    def pad(px, py, w, h, net=None, round_=False):
        qx, qy = rot(px, py, a)
        if a % 180:
            w, h = h, w
        pads.append([x + qx, y + qy, w, h, net, round_])

    return pad


def two(kind, ref, x, y, a, nets, size):
    """A two-terminal chip part: 0402, 0603, 0805 or 1206."""
    length, width = size
    pad = part(kind, ref, x, y, a, l=length, w=width)
    for s, net in zip((-1, 1), nets):
        pad(s * length * 0.47, 0, length * 0.42, width * 1.1, net)


R0402, R0603, R0805 = (1.0, 0.5), (1.6, 0.8), (2.0, 1.25)

# The controller, the part the arm is placing: 64 gull-wing leads, 0.65 mm apart.
U1 = (49.0, 33.0)
pad = part("qfp", "U1", *U1, body=11.6, pitch=0.65, n=16)
mcu = {}
for side in range(4):
    for i in range(16):
        u = (i - 7.5) * 0.65
        px, py = rot(u, -6.95, side * 90)
        horizontal = side % 2
        name = f"M{side}_{i}"
        mcu[(side, i)] = name
        pads.append([U1[0] + px, U1[1] + py, 1.5 if horizontal else 0.36, 0.36 if horizontal else 1.5, name, False])

# A radio module at the left edge, its aerial over the edge of the ground.
pad = part("module", "U2", 13.4, 41.0, 0, w=17.0, h=20.0)
for i in range(12):
    pad(8.6, -8.2 + i * 1.27, 1.5, 0.8, f"M3_{15 - i}" if i < 9 else "GND")
for i in range(10):
    pad(-6 + i * 1.27, -10.0, 0.8, 1.5, f"M0_{i}" if i < 4 else "GND")

# Four motor drivers and their connectors along the front edge.
for k in range(4):
    x = 25.5 + k * 17.0
    pad = part("soic", f"U{3 + k}", x, 17.2, 0, w=3.9, h=4.9, n=4, pitch=1.27)
    for i in range(4):
        px = (i - 1.5) * 1.27
        pad(px, 2.75, 0.6, 1.5, f"M0_{4 + k * 3 + i}" if i < 3 else "VCC")
        pad(px, -2.75, 0.6, 1.5, f"J{k}_{i}")
    pad = part("jst", f"J{k + 1}", x, 6.2, 0, w=11.6, h=7.4, n=4)
    for i in range(4):
        pad((i - 1.5) * 2.5, 0.6, 1.6, 2.0, f"J{k}_{i}", True)
    two("cap", f"C{k + 1}", x + 5.0, 17.4, 90, ("VCC", "GND"), R0805)
    two("cap", f"C{k + 11}", x - 4.6, 18.4, 90, ("VCC", "GND"), R0603)
    two("res", f"R{k + 1}", x - 4.6, 15.2, 90, (f"J{k}_0", "GND"), R0603)

# Power: a jack, an inductor, a regulator, bulk capacitors.
pad = part("usb", "J5", 91.0, 45.5, 90, w=9.0, h=7.4)
for i in range(6):
    pad((i - 2.5) * 0.8, 4.4, 0.45, 1.2, ("GND", "VBUS", f"M1_{5}", f"M1_{6}", "VBUS", "GND")[i])
pad = part("inductor", "L1", 76.5, 54.5, 0, w=7.0)
pad(-2.6, 0, 2.0, 5.4, "SW")
pad(2.6, 0, 2.0, 5.4, "VCC")
pad = part("sot", "U7", 66.6, 54.5, 0, w=6.5, h=3.6)
for i in range(3):
    pad((i - 1) * 2.3, -3.1, 1.1, 1.7, ("GND", "SW", "VBUS")[i])
pad(0, 3.1, 3.3, 1.7, "GND")
for k, (x, y) in enumerate(((84.6, 57.2), (57.6, 55.0))):
    pad = part("can", f"C{20 + k}", x, y, 0, r=3.15 if k else 2.6)
    pad(0, -2.4, 1.2, 2.2, "VCC" if k == 0 else "VBUS")
    pad(0, 2.4, 1.2, 2.2, "GND")

# Around the controller: its crystal, decoupling and pull-ups.
pad = part("crystal", "Y1", 34.5, 26.6, 0, w=3.2, h=2.5)
for px, py, net in ((-1.1, -0.8, "M3_1"), (1.1, 0.8, "M3_2"), (1.1, -0.8, "GND"), (-1.1, 0.8, "GND")):
    pad(px, py, 1.2, 1.0, net)
two("cap", "C30", 31.2, 26.6, 90, ("M3_1", "GND"), R0402)
two("cap", "C31", 37.8, 26.6, 90, ("M3_2", "GND"), R0402)
for i, (x, y, a) in enumerate(((42.0, 44.2, 0), (46.2, 44.2, 0), (50.4, 44.2, 0), (54.6, 44.2, 0), (59.6, 39.8, 90), (59.6, 35.8, 90), (59.6, 31.0, 90), (59.6, 27.0, 90))):
    side = 2 if i < 4 else 1
    n = (13 - (i % 4) * 3) if side == 2 else (12 - (i % 4) * 3)
    two("cap", f"C{40 + i}", x, y, a, (mcu[(side, n)], "GND"), R0402)

# Sensors on the right, on their own bus, and a header behind.
pad = part("lga", "U8", 71.5, 40.0, 0, w=3.0, h=3.0)
for i in range(5):
    pad((i - 2) * 0.55, -1.35, 0.3, 0.6, f"M1_{7 + i}" if i < 4 else "GND")
    pad((i - 2) * 0.55, 1.35, 0.3, 0.6, "VCC" if i == 2 else "GND")
pad = part("lga", "U9", 71.5, 31.0, 0, w=4.0, h=4.0)
for i in range(6):
    pad((i - 2.5) * 0.6, -1.85, 0.32, 0.7, f"M1_{i}" if i < 5 else "GND")
    pad((i - 2.5) * 0.6, 1.85, 0.32, 0.7, "GND" if i % 2 else "VCC")
for k in range(3):
    two("res", f"R{20 + k}", 77.2, 37.0 + k * 2.0, 0, (f"M1_{7 + k}", "VCC"), R0402)
    two("cap", f"C{50 + k}", 77.2, 28.6 + k * 2.0, 0, ("VCC", "GND"), R0402)
pad = part("header", "J6", 40.4, 57.8, 0, n=8)
for i in range(8):
    for j in range(2):
        pad((i - 3.5) * 2.54, (j - 0.5) * 2.54, 1.7, 1.7, (f"M2_{i + 2}" if j == 0 else ("VCC", "GND")[i % 2]) , True)

# Lights and a button at the right edge.
for k in range(3):
    two("led", f"D{k + 1}", 87.6, 33.4 - k * 4.0, 0, (f"L{k}", "GND"), R0603)
    two("res", f"R{30 + k}", 83.0, 33.4 - k * 4.0, 0, (f"M1_{13 + k}" if k < 3 else "GND", f"L{k}"), R0402)
pad = part("button", "SW1", 89.0, 16.6, 0, w=5.2)
for sx in (-1, 1):
    for sy in (-1, 1):
        pad(sx * 3.2, sy * 1.9, 1.4, 1.1, "M0_15" if sy > 0 else "GND")

HOLES = [(4.2, 4.2), (W - 4.2, 4.2), (4.2, H - 4.2), (W - 4.2, H - 4.2)]
AERIAL = (4.9, 51.0, 21.9, 58.6)  # no copper here

# --------------------------------------------------------------------- routing
nx, ny = int(W / STEP) + 1, int(H / STEP) + 1
net_ids = {}


def nid(net):
    return net_ids.setdefault(net, len(net_ids) + 1)


grid = np.zeros((2, ny, nx), dtype=np.int32)  # 0 free, -1 blocked, else a net's id


def claim(x0, y0, x1, y1, value, layers=(0,), grow=0.0):
    a, b = max(0, math.ceil((x0 - grow) / STEP)), min(nx - 1, math.floor((x1 + grow) / STEP))
    c, d = max(0, math.ceil((y0 - grow) / STEP)), min(ny - 1, math.floor((y1 + grow) / STEP))
    for layer in layers:
        block = grid[layer, c : d + 1, a : b + 1]
        block[(block != 0) & (block != value)] = -1
        block[block == 0] = value


for x, y in HOLES:
    claim(x - 3.4, y - 3.4, x + 3.4, y + 3.4, -1, (0, 1))
claim(*AERIAL, -1, (0, 1))
for x, y, w, h, net, round_ in pads:
    claim(x - w / 2, y - h / 2, x + w / 2, y + h / 2, nid(net) if net else -1, (0, 1) if round_ else (0,), grow=0.2)
grid[:, :4] = grid[:, -4:] = grid[:, :, :4] = grid[:, :, -4:] = -1

MOVES = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]


def route(a, b, me):
    """A* from cell a to cell b (both on the top layer): straight runs, 45-degree turns, a via costs 7."""
    start = (0, a[1], a[0], -1)
    goal = (b[1], b[0])
    best = {start: 0.0}
    came = {}
    queue = [(0.0, start)]
    seen = 0
    while queue:
        _, node = heapq.heappop(queue)
        layer, y, x, d = node
        if (y, x) == goal and layer == 0:
            path = [node]
            while node in came:
                node = came[node]
                path.append(node)
            return path[::-1]
        cost = best[node]
        seen += 1
        if seen > 160000:
            return None
        options = []
        for i, (dx, dy) in enumerate(MOVES):
            if d >= 0 and min((i - d) % 8, (d - i) % 8) > 1:
                continue
            q, p = y + dy, x + dx
            if not (0 <= q < ny and 0 <= p < nx) or grid[layer, q, p] not in (0, me):
                continue
            options.append(((layer, q, p, i), (1.414 if dx and dy else 1.0) + (0.6 if d >= 0 and i != d else 0)))
        area = grid[:, max(0, y - 1) : y + 2, max(0, x - 1) : x + 2]
        if np.isin(area, (0, me)).all():
            options.append(((1 - layer, y, x, -1), 7.0))
        for nxt, extra in options:
            c = cost + extra
            if c < best.get(nxt, 1e9):
                best[nxt] = c
                came[nxt] = node
                dx, dy = abs(nxt[2] - goal[1]), abs(nxt[1] - goal[0])
                heapq.heappush(queue, (c + max(dx, dy) + 0.414 * min(dx, dy), nxt))
    return None


groups = {}
for x, y, w, h, net, round_ in pads:
    if net and net != "GND":
        groups.setdefault(net, []).append((round(x / STEP), round(y / STEP)))
links = []
for net, cells in groups.items():
    joined, rest = [cells[0]], cells[1:]
    while rest:
        a, b = min(((p, q) for p in joined for q in rest), key=lambda pq: math.dist(*pq))
        links.append((math.dist(a, b), net, a, b))
        joined.append(b)
        rest.remove(b)
links.sort(key=lambda l: (l[1] in ("VCC", "VBUS", "SW"), l[0]))
tracks, vias, failed = [], [], 0
for _, net, a, b in links:
    me = nid(net)
    path = route(a, b, me)
    if not path:
        failed += 1
        continue
    width = 0.55 if net in ("VBUS", "SW") else 0.4 if net == "VCC" or net.startswith("J") else 0.2
    for (l0, y0, x0, _), (l1, y1, x1, _) in zip(path, path[1:]):
        if l0 != l1:
            vias.append((x0 * STEP, y0 * STEP))
            claim(x0 * STEP, y0 * STEP, x0 * STEP, y0 * STEP, me, (0, 1), grow=0.5)
        else:
            tracks.append((l0, x0 * STEP, y0 * STEP, x1 * STEP, y1 * STEP, width))
    for l, y, x, _ in path:
        claim(x * STEP, y * STEP, x * STEP, y * STEP, me, (l,), grow=0.3 if width < 0.3 else 0.42)
print(f"{len(links) - failed} of {len(links)} links routed, {len(vias)} vias")

# --------------------------------------------------------------------- drawing
SW, SH = int(W * PX), int(H * PX)
P = lambda x, y: (x * PX, SH - y * PX)


def canvas():
    image = Image.new("L", (SW, SH), 0)
    return image, ImageDraw.Draw(image)


track_img, td = canvas()
under_img, ud = canvas()
for layer, x0, y0, x1, y1, w in tracks:
    d = ud if layer else td
    d.line([P(x0, y0), P(x1, y1)], fill=255, width=round(w * PX))
    for x, y in ((x0, y0), (x1, y1)):
        cx, cy = P(x, y)
        r = w * PX / 2
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
own, od = canvas()  # pads that aren't ground
gnd, gd = canvas()
open_, pd = canvas()  # solder-mask openings
for x, y, w, h, net, round_ in pads:
    box = [*P(x - w / 2, y + h / 2), *P(x + w / 2, y - h / 2)]
    for d in ((gd if net == "GND" else od), pd):
        (d.ellipse if round_ and w == h else d.rounded_rectangle)(box, *(() if round_ and w == h else (min(w, h) * PX * 0.22,)), fill=255)
hole_img, hd = canvas()
ring_img, rd = canvas()
for x, y in HOLES:
    for r, d in ((3.0, rd), (1.65, hd)):
        rd_box = [*P(x - r, y + r), *P(x + r, y - r)]
        d.ellipse(rd_box, fill=255)
via_img, vd = canvas()
via_hole, vh = canvas()
stitch = []
for _ in range(900):
    x, y = rng.uniform(3, W - 3), rng.uniform(3, H - 3)
    c, r = round(y / STEP), round(x / STEP)
    if (grid[:, max(0, c - 3) : c + 4, max(0, r - 3) : r + 4] == 0).all() and all(math.dist((x, y), s) > 3.2 for s in stitch):
        stitch.append((x, y))
for x, y in vias + stitch:
    for r, d in ((0.3, vd), (0.14, vh)):
        d.ellipse([*P(x - r, y + r), *P(x + r, y - r)], fill=255)

A = lambda image: np.asarray(image) > 127
signal = A(track_img) | A(own) | (A(via_img) & ~A(gnd))
gap = ndimage.distance_transform_edt(~signal) > 0.22 * PX
pour = gap.copy()
edge = int(0.6 * PX)
pour[:edge] = pour[-edge:] = pour[:, :edge] = pour[:, -edge:] = False
x0, y0 = P(AERIAL[0], AERIAL[3])
x1, y1 = P(AERIAL[2], AERIAL[1])
pour[int(y0) : int(y1), int(x0) : int(x1)] = False
# Ground pads sit in the pour on thermal spokes: clear a moat, leave a cross.
moat = (ndimage.distance_transform_edt(~A(gnd)) < 0.2 * PX) & ~A(gnd)
spoke, sd = canvas()
for x, y, w, h, net, round_ in pads:
    if net == "GND":
        sd.line([P(x - w / 2 - 0.4, y), P(x + w / 2 + 0.4, y)], fill=255, width=round(0.22 * PX))
        sd.line([P(x, y - h / 2 - 0.4), P(x, y + h / 2 + 0.4)], fill=255, width=round(0.22 * PX))
pour &= ~moat | A(spoke)
copper = signal | pour | A(gnd) | A(ring_img)
bare = (A(open_) | A(ring_img)) & ~A(hole_img)

# Silkscreen: outlines, names, the lab's mark and the board's name.
silk_img, s = canvas()
font = lambda size: ImageFont.truetype(os.path.expanduser("~/.local/share/fonts/chronos/Figtree-Bold.ttf") if os.path.isfile(os.path.expanduser("~/.local/share/fonts/chronos/Figtree-Bold.ttf")) else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(size * PX))
small = font(1.15)
line = round(0.14 * PX)
for q in parts:
    x, y = q["x"], q["y"]
    if "body" in q:
        r = q["body"] / 2 - 0.3
        s.rectangle([*P(x - r, y + r), *P(x + r, y - r)], outline=255, width=line)
        s.ellipse([*P(x - r + 0.5, y - r + 1.6), *P(x - r + 1.6, y - r + 0.5)], fill=255)
        s.text(P(x, y), "U1", font=font(2.4), fill=255, anchor="mm")
        continue
    if q["kind"] in ("res", "cap", "led"):
        if q["ref"] in ("C40", "C41", "C42", "C43"):
            s.text(P(x, y + 1.35), q["ref"], font=small, fill=255, anchor="mm")
        elif q["a"] == 0:
            s.text(P(x, y - 1.35), q["ref"], font=small, fill=255, anchor="mm")
        continue
    w, h = q.get("w", 6.4), q.get("h", q.get("w", 6.4))
    if q["kind"] == "header":
        w, h = 21.2, 5.9
    if q["kind"] == "can":
        w = h = q["r"] * 2 + 0.6
    if q["a"] % 180:
        w, h = h, w
    s.rectangle([*P(x - w / 2 - 0.25, y + h / 2 + 0.25), *P(x + w / 2 + 0.25, y - h / 2 - 0.25)], outline=255, width=line)
    if q["kind"] in ("soic", "lga", "inductor"):
        s.text(P(x + w / 2 + 0.7, y + h / 2 - 0.5), q["ref"], font=small, fill=255, anchor="lm")
for k in range(4):
    s.text(P(25.5 + k * 17.0, 11.6), f"MOTOR {k + 1}", font=font(1.35), fill=255, anchor="mm")
s.text(P(24.4, 48.6), "CHRONOS", font=font(3.0), fill=255, anchor="lm")
s.text(P(24.4, 46.2), "MOTION CONTROL REV B", font=font(1.1), fill=255, anchor="lm")
printed = A(silk_img) & ~A(open_) & ~A(via_img)

# A copper aerial, printed under the mask.
aerial, ad = canvas()
pts, x, up = [], 6.2, True
pts.append((x, 51.4))
for i in range(9):
    pts += [(x, 57.6 if up else 53.0)]
    x += 1.7
    pts += [(x, 57.6 if up else 53.0)]
    up = not up
ad.line([P(*p) for p in pts], fill=255, width=round(0.6 * PX), joint="curve")
copper |= A(aerial)

soft = lambda m, sigma: ndimage.gaussian_filter(m.astype(np.float32), sigma)
mask_on_copper = np.array([172, 32, 37], np.float32)  # the brand's red, as a solder mask over copper
mask_on_board = np.array([104, 14, 19], np.float32)
c = soft(copper, 0.9)[..., None]
u = soft(A(under_img), 2.0)[..., None]
albedo = mask_on_board * (1 - c) + mask_on_copper * c + 9 * u * (1 - c)
gold = np.array([226, 178, 106], np.float32)
b = soft(bare, 0.7)[..., None]
albedo = albedo * (1 - b) + gold * b
v = soft(A(via_img) & ~bare, 0.7)[..., None]
albedo = albedo * (1 - 0.55 * v) + np.array([168, 60, 45]) * 0.55 * v
albedo[A(via_hole) & ~bare] = (38, 8, 10)
w = soft(printed, 0.6)[..., None]
albedo = albedo * (1 - w) + np.array([240, 238, 232]) * w
os.makedirs(OUT, exist_ok=True)
Image.fromarray(np.clip(albedo, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "albedo.png"))
height = 0.45 * soft(copper, 1.6) + 0.18 * soft(printed, 0.8) - 0.4 * soft(A(via_hole) & ~bare, 1.0) - 0.12 * soft(bare, 1.0) + 0.45
Image.fromarray(np.clip(height * 190, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "height.png"))
Image.fromarray((soft(bare, 0.7) * 255).astype(np.uint8)).save(os.path.join(OUT, "metal.png"))
with open(os.path.join(OUT, "parts.json"), "w") as f:
    json.dump(dict(size=[W, H], holes=HOLES, parts=parts, pads=[p[:4] for p in pads]), f)
print("wrote", OUT)
