"""The space: what the lab has, as a cutaway model in card and plywood, at 1:25.

Three printers, seven soldering stations, a table with a rover on it, a desk
for design and code, and the tool wall (src/data/equipment.js). It says what
is in the lab, not where it stands. The bench lamps come on one after
another, the printers print, and the camera walks round the corner.
"""

import math
import random

from kit import bench, core, model

FRAMES = 32
K = 1 / 25
W, D, H = 7.0, 4.8, 2.7  # the room, in real metres


def _m(*v):
    return tuple(c * K for c in v)


def build(scene, aspect):
    kit = model.Kit()
    rng = random.Random(21)
    box = lambda name, size, loc, mat, rot=(0, 0, 0), bevel=0.0: core.box(name, _m(*size), _m(*loc), rot, mat, bevel=bevel * K)
    rod = lambda name, r, h, loc, mat, rot=(0, 0, 0), verts=24: core.cylinder(name, r * K, h * K, _m(*loc), rot, mat, verts=verts)

    red = kit.print_red
    # The base, the floor and two walls; the other two are cut away.
    core.box("base", _m(W + 0.5, D + 0.5, 0.40), _m(0.05, -0.05, -0.23), mat=kit.base, bevel=0.0008)
    box("floor", (W, D, 0.06), (0, 0, -0.0), kit.grey)
    boards = core.principled("floor line", core.srgb("#868c8f"), rough=0.9)
    for i in range(1, 7):
        box("joint", (0.012, D, 0.002), (-W / 2 + i, 0, 0.031), boards)
    for i in range(1, 5):
        box("joint", (W, 0.012, 0.002), (0, -D / 2 + i * 0.96, 0.031), boards)

    def wall(name, length, holes, loc, rot_z):
        outline = [(-length / 2, 0), (length / 2, 0), (length / 2, H), (-length / 2, H)]
        cut = [[(a, c), (b, c), (b, d), (a, d)] for a, b, c, d in holes]
        scale = lambda ring: [(x * K, y * K) for x, y in ring]
        return bench.plate(name, [scale(outline), *[scale(h) for h in cut]], 0.12 * K, kit.white, rot=(90, 0, rot_z), loc=_m(*loc), sharp=20)

    wall("back wall", W + 0.12, [(-2.9, -1.3, 1.25, 2.30), (-0.9, 0.7, 1.25, 2.30), (1.1, 2.7, 1.25, 2.30)], (-0.06, D / 2 + 0.06, 0.03), 0)
    wall("side wall", D, [], (-W / 2 - 0.06, 0, 0.03), 90)
    for x0, x1 in ((-2.96, -1.36), (-0.96, 0.64), (1.04, 2.64)):  # glazing bars
        c = (x0 + x1) / 2 - 0.0
        box("bar", (0.04, 0.05, 1.05), (c, D / 2 + 0.06, 1.805), kit.bass)
        box("bar", (1.6, 0.05, 0.04), (c, D / 2 + 0.06, 1.95), kit.bass)
        box("sill", (1.70, 0.22, 0.04), (c, D / 2 + 0.02, 1.26), kit.bass)
    # The Chronos name on the side wall.
    model.wordmark(1.7 * K, 0.05 * K, red, loc=_m(-W / 2 + 0.03, -1.2, 1.95), rot=(90, 0, 90))

    def table(x, y, w, d, h=0.90, turn=0.0, shelf=True):
        root = core.empty("table", _m(x, y, 0.03), (0, 0, turn))
        parts = [box("top", (w, d, 0.05), (0, 0, h - 0.025), kit.bass, bevel=0.006)]
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(box("leg", (0.07, 0.07, h - 0.05), (sx * (w / 2 - 0.08), sy * (d / 2 - 0.08), (h - 0.05) / 2), kit.white))
        if shelf:
            parts.append(box("shelf", (w - 0.16, d - 0.16, 0.03), (0, 0, 0.22), kit.bass))
        core.parent(parts, root)
        return root

    def stool(x, y):
        rod("seat", 0.18, 0.05, (x, y, 0.80), kit.walnut, verts=36)
        rod("ring", 0.17, 0.02, (x, y, 0.35), kit.steel, verts=36)
        for a in range(4):
            t = math.radians(45 + 90 * a)
            core.tube("leg", [_m(x + 0.11 * math.cos(t), y + 0.11 * math.sin(t), 0.78), _m(x + 0.21 * math.cos(t), y + 0.21 * math.sin(t), 0.03)], 0.013 * K, kit.steel, smooth_path=False)

    # ---- Seven soldering stations along the windows.
    bulbs = []
    for k in range(3):
        table(-1.95 + k * 1.95, 2.02, 1.93, 0.72)
    dark, board = kit.dark, core.principled("small board", core.srgb("#2f6b4d"), rough=0.5)
    for i in range(7):
        x = -2.65 + i * 0.82
        z = 0.93
        box("station", (0.17, 0.20, 0.14), (x - 0.20, 2.20, z + 0.07), dark, bevel=0.012)
        box("display", (0.10, 0.006, 0.045), (x - 0.20, 2.098, z + 0.095), core.emission(f"display {i}", core.srgb("#ff5a3c"), 1.6))
        rod("knob", 0.018, 0.02, (x - 0.20, 2.092, z + 0.04), kit.white, (90, 0, 0), 16)
        core.lathe("holder", [(0.012 * K, 0), (0.032 * K, 0.02 * K), (0.036 * K, 0.13 * K), (0.033 * K, 0.13 * K), (0.010 * K, 0.005 * K)], _m(x + 0.03, 2.22, z + 0.04), (-28, 0, 0), kit.steel, 20)
        rod("iron", 0.013, 0.20, (x + 0.03, 2.13, z + 0.19), red if i % 2 else kit.print_grey, (-28, 0, 0), 14)
        core.tube("lead", [_m(x + 0.03, 2.07, z + 0.28), _m(x + 0.02, 2.00, z + 0.33), _m(x - 0.10, 2.08, z + 0.20), _m(x - 0.16, 2.11, z + 0.05)], 0.006 * K, dark)
        box("mat", (0.42, 0.28, 0.006), (x - 0.02, 1.86, z + 0.003), kit.print_grey)
        box("board", (0.16, 0.10, 0.008), (x - 0.02, 1.86, z + 0.012), board, (0, 0, rng.uniform(-15, 15)))
        for _ in range(4):
            box("chip", (0.026, 0.018, 0.012), (x - 0.02 + rng.uniform(-0.05, 0.05), 1.86 + rng.uniform(-0.03, 0.03), z + 0.022), dark)
        # Its lamp.
        foot = (x + 0.22, 2.26, z)
        knee = (x + 0.24, 2.20, z + 0.42)
        head = (x + 0.06, 1.98, z + 0.50)
        rod("lamp foot", 0.06, 0.02, (foot[0], foot[1], z + 0.01), kit.brass, verts=28)
        core.tube("lamp arm", [_m(*foot), _m(*knee), _m(*head)], 0.009 * K, kit.brass, smooth_path=False)
        core.lathe("lamp shade", [(0.018 * K, 0.07 * K), (0.030 * K, 0.06 * K), (0.075 * K, -0.02 * K), (0.072 * K, -0.02 * K), (0.026 * K, 0.055 * K)], _m(*head), mat=kit.white, segs=32)
        glow = core.principled(f"lamp glow {i}", (1, 1, 1), rough=0.4, emit=core.kelvin(3000), emit_strength=0.0)
        core.sphere("bulb", 0.028 * K, _m(head[0], head[1], head[2] + 0.005), glow, segs=14)
        light = core.spot_light("lamp", _m(head[0], head[1], head[2] - 0.01), _m(x - 0.02, 1.86, z), 0.0, angle=120, blend=0.8, colour=core.kelvin(3000), radius=0.02 * K)
        bulbs.append((light, glow))
        if i not in (2, 5):
            stool(x - 0.02, 1.36)

    # ---- Three printers with their filament, on the side wall.
    table(-3.02, 0.0, 0.78, 3.0)
    printers = []
    colours = ["#b3201f", "#e9e6df", "#33566a", "#c9a14e"]
    for i, y in enumerate((-0.98, 0.0, 0.98)):
        x, z = -3.02, 0.93
        root = core.empty("printer", _m(x, y, z), (0, 0, 90))
        parts = [
            box("base", (0.40, 0.44, 0.085), (0, 0, 0.0475), kit.print, bevel=0.02),
            box("front", (0.16, 0.012, 0.05), (0.10, -0.222, 0.052), dark, bevel=0.004),
        ]
        for sx in (-1, 1):
            parts.append(box("column", (0.045, 0.06, 0.44), (sx * 0.215, 0.10, 0.25), kit.print, bevel=0.01))
        parts.append(box("top", (0.475, 0.05, 0.04), (0, 0.10, 0.475), kit.print, bevel=0.01))
        for c in range(4):  # the four spools
            sx, sz = -0.13 + 0.26 * (c % 2), 0.60 + 0.21 * (c // 2)
            m = core.principled(f"filament {c}", core.srgb(colours[c]), rough=0.45)
            parts.append(rod("spool", 0.088, 0.050, (sx, 0.13, sz), m, (90, 0, 0), 36))
            for f in (-1, 1):
                parts.append(rod("flange", 0.098, 0.006, (sx, 0.13 + f * 0.030, sz), kit.print_grey, (90, 0, 0), 36))
            parts.append(rod("core", 0.030, 0.075, (sx, 0.13, sz), dark, (90, 0, 0), 20))
        parts.append(box("spool stand", (0.05, 0.05, 0.42), (0, 0.13, 0.68), kit.print, bevel=0.01))
        bed = box("bed", (0.30, 0.30, 0.012), (0, 0, 0.108), kit.brass, bevel=0.003)
        beam = box("beam", (0.40, 0.035, 0.035), (0, 0.075, 0.2), kit.print_grey, bevel=0.005)
        head = box("head", (0.085, 0.075, 0.10), (0, 0.035, 0.2), kit.print, bevel=0.012)
        nozzle = core.lathe("nozzle", [(0.0, -0.066 * K), (0.012 * K, -0.05 * K), (0.012 * K, -0.045 * K)], mat=kit.brass, segs=16)
        nozzle.parent = head
        # Each prints something red: a gear, a bracket, a rover wheel.
        ring = [bench.involute_gear(16, 0.0095 * K, steps=4), bench.circle(0.022 * K, 40)] if i == 0 else [bench.rounded_rect(0.17 * K, 0.10 * K, 0.02 * K), bench.circle(0.018 * K, 24, 0.045 * K, 0), bench.circle(0.018 * K, 24, -0.045 * K, 0)] if i == 1 else [bench.circle(0.085 * K, 72), bench.circle(0.055 * K, 60)]
        part = bench.plate("print", ring, K * 0.1, red, base=True, sharp=25)
        part.location = _m(0, 0, 0.114)
        core.parent([*parts, bed, beam, head, part], root)
        printers.append((bed, beam, head, part, (0.045, 0.030, 0.075)[i], i))

    # ---- The table in the middle, with a rover and the tools to build it.
    table(0.35, -0.35, 2.1, 1.05)
    z = 0.93
    rover = core.empty("rover", _m(0.35, -0.30, z))
    tyre, rim = dark, red
    body = [
        box("chassis", (0.36, 0.20, 0.025), (0, 0, 0.085), kit.print_grey, bevel=0.006),
        box("battery box", (0.16, 0.13, 0.055), (0.05, 0, 0.125), dark, bevel=0.006),
        box("controller", (0.09, 0.055, 0.010), (0.05, 0, 0.160), board),
        box("sensor", (0.012, 0.095, 0.045), (-0.165, 0, 0.140), board),
    ]
    wheels = []
    for sx in (-0.115, 0.115):
        for sy in (-0.135, 0.135):
            hub = core.empty("wheel", _m(sx, sy, 0.068), (90, 0, 0))
            core.parent([bench.plate("tyre", [bench.involute_gear(26, 0.0052 * K, steps=2), bench.circle(0.047 * K, 48)], 0.055 * K, tyre, sharp=30), bench.plate("rim", [bench.circle(0.047 * K, 48), *[bench.circle(0.0105 * K, 16, 0.029 * K * math.cos(a), 0.029 * K * math.sin(a)) for a in (2 * math.pi * j / 6 for j in range(6))]], 0.045 * K, rim, sharp=30)], hub)
            wheels.append(hub)
    for sy in (-0.022, 0.022):
        body.append(rod("eye", 0.015, 0.022, (-0.178, sy, 0.142), kit.steel, (0, 90, 0), 24))
    core.parent(body + wheels, rover)
    # Tools and parts on the table.
    for x, y, w, h, a, m in ((-0.42, -0.55, 0.20, 0.02, 25, kit.steel), (-0.35, -0.68, 0.16, 0.02, -10, red), (0.95, -0.62, 0.22, 0.025, 60, kit.steel), (1.10, -0.50, 0.15, 0.02, 80, kit.brass)):
        rod("tool", 0.012, w, (x, y, z + h), m, (0, 90, a), 12)
    for x, y, s, a in ((-0.45, -0.08, 0.20, 8), (1.10, -0.10, 0.24, -12)):
        box("tray", (s, s * 0.7, 0.05), (x, y, z + 0.025), kit.kraft, (0, 0, a), bevel=0.004)
        for _ in range(6):
            box("part", (0.03, 0.03, 0.03), (x + rng.uniform(-s, s) * 0.32, y + rng.uniform(-s, s) * 0.2, z + 0.06), rng.choice((red, kit.white, kit.print_grey, kit.brass)), (rng.uniform(0, 90), 0, rng.uniform(0, 90)), bevel=0.003)

    # ---- Design and code, on the right.
    table(2.75, -0.75, 0.85, 1.9)
    screens = core.principled("monitor light", (0.02, 0.03, 0.04), rough=0.3, emit=core.srgb("#9fc4d6"), emit_strength=1.0)
    for y in (-1.20, -0.30):
        box("screen", (0.035, 0.62, 0.36), (2.98, y, z + 0.38), dark, bevel=0.008)
        box("picture", (0.004, 0.58, 0.32), (2.961, y, z + 0.38), screens)
        for j in range(7):
            box("line", (0.003, rng.uniform(0.10, 0.34), 0.012), (2.958, y + 0.24 - rng.uniform(0.05, 0.17), z + 0.50 - j * 0.036), kit.white if j % 3 else red)
        box("neck", (0.03, 0.05, 0.20), (3.0, y, z + 0.10), kit.print_grey)
        box("stand", (0.18, 0.24, 0.015), (2.98, y, z + 0.0075), kit.print_grey, bevel=0.004)
        box("keyboard", (0.13, 0.40, 0.02), (2.60, y, z + 0.01), kit.white, bevel=0.004)
        stool(2.12, y)

    # ---- The tool wall, over the printers.
    panel = [bench.rounded_rect(1.5 * K, 0.95 * K, 0.02 * K)]
    for a in range(17):
        for b in range(10):
            panel.append(bench.circle(0.010 * K, 8, (-0.64 + a * 0.08) * K, (-0.36 + b * 0.08) * K))
    bench.plate("pegboard", panel, 0.02 * K, kit.bass, rot=(90, 0, 90), loc=_m(-W / 2 + 0.03, 1.05, 1.95), sharp=20)
    for j in range(8):
        y, m = 0.46 + j * 0.165, (kit.steel, red, kit.steel, kit.brass, red, kit.dark, kit.steel, red)[j]
        L = (0.42, 0.30, 0.50, 0.34, 0.38, 0.30, 0.46, 0.26)[j]
        box("tool", (0.022, 0.030, L * 0.55), (-W / 2 + 0.065, y, 2.28 - L * 0.275), kit.steel, bevel=0.004)
        box("handle", (0.034, 0.046, L * 0.5), (-W / 2 + 0.065, y, 2.28 - L * 0.55 - L * 0.22), m, bevel=0.012)

    # ---- People: printed figures, one of them in red.
    def person(pose, x, y, turn, mat, up=0.03):
        fig = model.figure(pose, mat)
        fig.scale = (K / (model.S * 1.18),) * 3
        fig.location = _m(x, y, up)
        fig.rotation_euler = (0, 0, math.radians(turn))
        return fig

    person("sit", -1.03, 1.33, 180, kit.print)
    person("sit", 1.43, 1.33, 180, kit.print_grey)
    person("work", 0.30, -1.12, 180, red)
    person("point", 1.05, 0.42, -20, kit.print)
    person("sit", 2.10, -1.20, 90, kit.warm)
    person("stand", -2.15, -0.35, -80, kit.print_grey)

    bench.bright_studio(scene, radius=0.17, strength=0.5, key=24)
    core.area_light("window sun", (-0.10, 0.62, 0.42), (0.02, 0.0, 0.0), 2.2, 0.10, core.kelvin(4300))
    cam = core.Camera(scene)
    return {"camera": cam, "bulbs": bulbs, "printers": printers, "rover": rover, "wheels": wheels}


def frame(state, t, aspect):
    for i, (light, glow) in enumerate(state["bulbs"]):
        on = core.ease(model.span(t, 0.06 + 0.075 * i, 0.12 + 0.075 * i))
        light.data.energy = 0.020 * on
        core._bsdf(glow).inputs["Emission Strength"].default_value = 24 * on
    for bed, beam, head, part, tall, i in state["printers"]:
        h = tall * (0.18 + 0.82 * t)
        part.scale = (1, 1, h / 0.1)
        z = 0.114 + h + 0.066
        beam.location.z = head.location.z = z * K
        head.location.x = 0.09 * math.sin(t * 34 + i * 2.1) * K
        bed.location.y = part.location.y = 0.05 * math.sin(t * 21 + i) * K
    drive = 0.16 * (t - 0.5)
    state["rover"].location.x = (0.35 - drive) * K
    around = math.radians(core.lerp(-34, -62, t))
    up = math.radians(core.lerp(33, 29, t))
    centre = (0.004, 0.006, 0.030)
    distance = 1.30
    eye = (centre[0] + distance * math.cos(up) * math.cos(around), centre[1] + distance * math.cos(up) * math.sin(around), centre[2] + distance * math.sin(up))
    state["camera"].set(eye, centre, lens=105, focus=(0.0, 0.0, 0.03), fstop=18)
