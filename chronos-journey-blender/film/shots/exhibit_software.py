"""Software development: a tool for a workshop, from its code to people using it.

A laptop and a phone running one invented product, an order book for a
furniture workshop (screens/software.html, photographed frame by frame by
make_screens.mjs). Scrolling turns the laptop's code into the running app;
on the phone someone finishes the last tables, and the order's bar on the
laptop fills with it. The red thing is what is live.
"""

import math
import os

import bpy

from kit import bench, core

FRAMES = 32
MM = 0.001
MADE = os.path.join(core.REPO, ".cache", "film", "made", "screens")


def _screen(name, strength):
    mat = bench.picture(name, os.path.join(MADE, f"{name}-000.png"), rough=0.06, spec=0.35, emit=strength * 0.85, gamma=1.28)
    return mat, next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")


def _laptop():
    w, d, r = 304.0, 212.0, 11.0
    shell = bench.blasted("laptop shell", (0.60, 0.61, 0.63), rough=0.33)
    well = bench.blasted("keyboard well", (0.42, 0.43, 0.45), rough=0.4)
    key = bench.moulded("key", (0.016, 0.017, 0.019), rough=0.5)
    pad = bench.blasted("trackpad", (0.63, 0.64, 0.66), rough=0.26)
    foot = core.principled("foot", (0.02, 0.02, 0.022), rough=0.7)
    glass = core.principled("bezel", (0.004, 0.004, 0.005), rough=0.07, spec=0.45)
    root = core.empty("laptop")
    keys = [bench.rounded_rect(262 * MM, 98 * MM, 4 * MM, cy=34 * MM)]
    parts = [
        bench.plate("base", [bench.rounded_rect(w * MM, d * MM, r * MM)], 10.6 * MM, shell, 1.6 * MM, (0, 0, 1.6 * MM), base=True, segs=4),
        bench.plate("well", keys, 0.12 * MM, well, 0, (0, 0, 12.16 * MM), base=True),
        bench.plate("trackpad", [bench.rounded_rect(118 * MM, 72 * MM, 5 * MM, cy=-60 * MM)], 0.14 * MM, pad, 0.05 * MM, (0, 0, 12.16 * MM), base=True),
    ]
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(core.cylinder("foot", 6 * MM, 1.7 * MM, (sx * 128 * MM, sy * 86 * MM, 0), mat=foot, base=True))
    rows = [([1] * 13, 9.0), ([1] * 12 + [1.55], 15.2), ([1.55] + [1] * 12, 15.2), ([1.85] + [1] * 11 + [1.75], 15.2), ([2.35] + [1] * 10 + [2.3], 15.2), ([1, 1, 1, 1.25, 5.9, 1.25, 1, 1, 1], 15.2)]
    y = 34 + 47.4
    for units, height in rows:
        gap = 2.4
        unit = (258 - gap * (len(units) - 1)) / sum(units)
        x = -129.0
        for u in units:
            kw = u * unit
            parts.append(bench.plate("key", [bench.rounded_rect(kw * MM, (height - gap) * MM, 1.5 * MM, 4)], 1.1 * MM, key, 0.25 * MM, ((x + kw / 2) * MM, (y - height / 2 + gap / 2) * MM, 12.2 * MM), base=True, segs=1))
            x += kw + gap
        y -= height + 0.45
    core.parent(parts, root)
    hinge = core.empty("hinge", (0, 101 * MM, 12.6 * MM))
    hinge.parent = root
    mat, tex = _screen("laptop", 1.9)
    lid_h = 206.0
    lid = [
        bench.plate("lid", [bench.rounded_rect(w * MM, lid_h * MM, r * MM, cy=lid_h / 2 * MM)], 4.6 * MM, shell, 1.3 * MM, (0, 0, 0), segs=4),
        bench.plate("bezel", [bench.rounded_rect((w - 3) * MM, (lid_h - 3) * MM, (r - 1.6) * MM, cy=lid_h / 2 * MM)], 0.3 * MM, glass, 0.08 * MM, (0, 0, 2.3 * MM)),
        core.plane("display", (291 * MM, 291 / 1.6 * MM), (0, (lid_h / 2 + 3.0) * MM, 2.5 * MM), mat=mat),
        core.cylinder("hinge bar", 4.4 * MM, 236 * MM, (0, 1.0 * MM, -0.6 * MM), (0, 90, 0), foot, 40),
    ]
    core.parent(lid, hinge)
    return root, hinge, tex


def _phone():
    w, h, r = 73.0, 153.0, 12.5
    frame = bench.blasted("phone frame", (0.30, 0.31, 0.33), rough=0.24)
    glass = core.principled("phone glass", (0.004, 0.004, 0.005), rough=0.05, spec=0.5)
    button = bench.blasted("phone button", (0.36, 0.37, 0.39), rough=0.24)
    root = core.empty("phone")
    mat, tex = _screen("phone", 1.9)
    sw = w - 5.0
    sh = sw * 1690 / 780
    face = bench.plate("phone display", [bench.rounded_rect(sw * MM, sh * MM, (r - 2.4) * MM, 14)], 0.02 * MM, mat, 0, (0, 0, 8.32 * MM))
    bench.flat_uv(face, sw * MM, sh * MM)
    parts = [
        bench.plate("phone body", [bench.rounded_rect(w * MM, h * MM, r * MM, 16)], 7.9 * MM, frame, 1.5 * MM, base=True, segs=5),
        bench.plate("phone front", [bench.rounded_rect((w - 1.8) * MM, (h - 1.8) * MM, (r - 0.9) * MM, 16)], 0.5 * MM, glass, 0.2 * MM, (0, 0, 7.8 * MM), base=True),
        face,
        core.cylinder("camera", 1.9 * MM, 0.02 * MM, (0, (h / 2 - 7.2) * MM, 8.36 * MM), mat=glass, verts=40),
        core.box("side button", (1.2 * MM, 18 * MM, 2.6 * MM), (w / 2 * MM, 22 * MM, 3.9 * MM), mat=button, bevel=0.5 * MM),
    ]
    core.parent(parts, root)
    return root, tex


def build(scene, aspect):
    laptop, hinge, screen = _laptop()
    laptop.location = (-26 * MM, 20 * MM, 0)
    laptop.rotation_euler = (0, 0, math.radians(9))
    hinge.rotation_euler = (math.radians(180 - 74), 0, 0)
    # The phone leans on a small milled stand, in front and to the right.
    phone, phone_screen = _phone()
    stand = core.empty("stand", (140 * MM, -78 * MM, 0), (0, 0, -13))
    alloy = bench.blasted("stand", (0.62, 0.63, 0.65), rough=0.3)
    pad = core.principled("stand pad", (0.02, 0.02, 0.022), rough=0.6)
    lean = 22.0
    core.parent(
        [
            bench.plate("stand foot", [bench.rounded_rect(62 * MM, 78 * MM, 10 * MM, cy=22 * MM)], 5 * MM, alloy, 0.8 * MM, base=True, segs=3),
            core.box("stand lip", (46 * MM, 5 * MM, 12 * MM), (0, -13.0 * MM, 4 * MM), mat=alloy, bevel=1.4 * MM, base=True),
            core.box("stand back", (40 * MM, 5 * MM, 92 * MM), (0, 27.0 * MM, 46 * MM), (-lean, 0, 0), mat=alloy, bevel=1.4 * MM),
            core.box("stand pad", (38 * MM, 1.2 * MM, 60 * MM), (0, 24.2 * MM, 58 * MM), (-lean, 0, 0), mat=pad, bevel=0.4 * MM),
        ],
        stand,
    )
    phone.parent = stand
    phone.rotation_euler = (math.radians(90 - lean), 0, 0)
    up = 153 / 2
    phone.location = (0, (-2.6 + up * math.sin(math.radians(lean))) * MM, (5.6 + 1.6 + up * math.cos(math.radians(lean))) * MM)
    bench.bright_studio(scene, radius=0.32, rotate=120, strength=0.62, key=21)
    camera = core.Camera(scene, lens=70)
    camera.data.clip_start = 0.01
    return {"camera": camera, "screens": {"laptop": screen, "phone": phone_screen}}


def frame(state, t, aspect):
    index = round(t * (FRAMES - 1))
    for name, tex in state["screens"].items():
        old = tex.image
        tex.image = bpy.data.images.load(os.path.join(MADE, f"{name}-{index:03d}.png"), check_existing=True)
        if old and old != tex.image and not old.users:
            bpy.data.images.remove(old)
    around = math.radians(core.lerp(-99, -86, t))
    up = math.radians(core.lerp(15, 18, t))
    centre = (0.012, 0.0, 0.092)
    distance = 0.95
    eye = (
        centre[0] + distance * math.cos(up) * math.cos(around),
        centre[1] + distance * math.cos(up) * math.sin(around),
        centre[2] + distance * math.sin(up),
    )
    state["camera"].set(eye, centre, lens=70, focus=(0.03, 0.02, 0.1), fstop=16)
