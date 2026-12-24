"""Custom engineering: a small bottling line, with the machine that caps it.

What a factory asks for: a station built for one job, on the line it already
has. Bottles of olive oil step along a conveyor; the station stops one, a
pneumatic cylinder presses its cap on, and the line moves again. Scrolling
runs two full cycles. The red things are what the machine adds: the caps.
"""

import math
import os

import bmesh

from kit import bench, core

FRAMES = 32
MM = 0.001
MADE = os.path.join(core.REPO, ".cache", "film", "made", "screens")
BELT = 118.0  # the belt's top, mm
HALF = 322.0  # half the conveyor's length
PITCH = 72.0  # between bottles
STATION = 16.0
RADIUS, TALL = 25.0, 176.0  # a bottle
CAPPED = TALL + 3.0
FIRST = 160.0


def _slot(size, slots=1):
    """The outline of an aluminium T-slot profile, `slots` wide."""
    h = size / 2
    lip, neck, deep, wide = size * 0.135, size * 0.055, size * 0.2, size * 0.18
    face = lambda c: [(c - lip, h), (c - lip, h - neck), (c - wide, h - neck), (c - wide * 0.55, h - deep), (c + wide * 0.55, h - deep), (c + wide, h - neck), (c + lip, h - neck), (c + lip, h)]
    half_w = size * slots / 2
    pts = [(-half_w, h)]
    for i in range(slots):
        pts += face((i - (slots - 1) / 2) * size)
    pts.append((half_w, h))
    side = [(half_w - (h - y), -x) for x, y in face(0)]
    pts += side
    pts.append((half_w, -h))
    for i in reversed(range(slots)):
        pts += [(x, -y) for x, y in reversed(face((i - (slots - 1) / 2) * size))]
    pts.append((-half_w, -h))
    pts += [(-x, -y) for x, y in side]
    return [(x * MM, y * MM) for x, y in pts]


def _bar(name, size, length, loc, along, mat, slots=1, roll=0.0):
    rot = {"x": (0, 90, 0), "y": (90, 0, 0), "z": (0, 0, 0)}[along]
    c, s = round(math.cos(math.radians(roll))), round(math.sin(math.radians(roll)))
    outline = [(x * c - y * s, x * s + y * c) for x, y in _slot(size, slots)]
    return bench.plate(name, [outline], length * MM, mat, 0.25 * MM, tuple(v * MM for v in loc), rot, segs=1)


def _bottle(m):
    """A round oil bottle: its glass, the oil, a label and (hidden until it's pressed on) a cap."""
    root = core.empty("bottle")
    outer = [(0, 0.8), (19, 0.8), (22.5, 0), (24.4, 1.6), (RADIUS, 5), (RADIUS, 104), (24.2, 113), (21, 123), (15.5, 133), (12.4, 141), (11.4, 149), (11.2, 160), (13.4, 161), (13.4, 164.4), (11.6, 165.4), (11.6, TALL)]
    inner = [(9.2, TALL), (9.2, 150), (10.4, 141.5), (13.6, 134.4), (19.2, 123.6), (22.2, 113), (22.9, 104), (22.9, 7), (20, 4.6), (0, 4.2)]
    glass = core.lathe("glass", [(r * MM, z * MM) for r, z in outer + inner], mat=m["glass"], segs=96)
    oil = core.lathe("oil", [(r * MM, z * MM) for r, z in ((0, 4.0), (20.1, 4.4), (23.0, 6.9), (23.0, 104), (22.3, 113), (19.3, 123.7), (13.7, 134.5), (12.0, 138), (0, 138))], mat=m["oil"], segs=96)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    n, span = 48, math.radians(132)
    grid = []
    for i in range(n + 1):
        a = -math.pi / 2 - span / 2 + span * i / n
        grid.append([bm.verts.new((25.12 * MM * math.cos(a), 25.12 * MM * math.sin(a), z * MM)) for z in (32, 81)])
    for i in range(n):
        f = bm.faces.new((grid[i][0], grid[i + 1][0], grid[i + 1][1], grid[i][1]))
        for loop, (u, v) in zip(f.loops, ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1))):
            loop[uv].uv = (u, v)
    label = core._finish("label", bm, m["label"], (0, 0, 0), (0, 0, 0), True, None)
    core.parent([glass, oil, label], root)
    return root


def _cap(m):
    root = core.empty("cap")
    knurl = [((13.2 + 0.35 * math.cos(60 * a)) * MM * math.cos(a), (13.2 + 0.35 * math.cos(60 * a)) * MM * math.sin(a)) for a in (2 * math.pi * i / 480 for i in range(480))]
    core.parent(
        [
            bench.plate("cap", [knurl], 15 * MM, m["cap"], 0.9 * MM, (0, 0, -12 * MM), base=True, segs=3),
            bench.plate("cap band", [bench.circle(13.5 * MM, 96)], 3 * MM, m["cap"], 0.3 * MM, (0, 0, -15.4 * MM), base=True),
        ],
        root,
    )
    return root


def _conveyor(m):
    for y in (-54, 54):
        _bar("side", 30, HALF * 2 - 44, (0, y, BELT - 27), "x", m["alloy"], 2)
        for s in (-1, 1):
            bench.plate("end plate", [bench.rounded_rect(64 * MM, 62 * MM, 20 * MM)], 7 * MM, m["dark"], 0.8 * MM, (s * (HALF - 26) * MM, y * MM, (BELT - 26) * MM), (90, 0, 0))
            core.cylinder("axle", 7 * MM, 9 * MM, (s * (HALF - 20) * MM, y * 1.03 * MM, (BELT - 22) * MM), (90, 0, 0), m["steel"], 48, 0.8 * MM)
    for x in (-218, 218):
        for y in (-54, 54):
            _bar("leg", 30, BELT - 68, (x, y, (BELT - 68) / 2 + 9), "z", m["alloy"])
            core.cylinder("foot", 17 * MM, 5 * MM, (x * MM, y * MM, 0), mat=m["dark"], bevel=1.4 * MM, base=True)
            core.cylinder("foot stem", 5 * MM, 8 * MM, (x * MM, y * MM, 3 * MM), mat=m["steel"], base=True)
        _bar("cross", 30, 78, (x, 0, 38), "y", m["alloy"])
    # The drive: a gearmotor under the far end.
    core.box("gearbox", (58 * MM, 46 * MM, 50 * MM), ((HALF - 62) * MM, 84 * MM, (BELT - 30) * MM), mat=m["ink"], bevel=5 * MM, segs=4)
    core.cylinder("motor", 23 * MM, 74 * MM, ((HALF - 62) * MM, 84 * MM, (BELT - 90) * MM), mat=m["ink"], bevel=3 * MM)
    for i in range(9):
        core.cylinder("fin", 25.2 * MM, 2.0 * MM, ((HALF - 62) * MM, 84 * MM, (BELT - 116 + i * 6) * MM), mat=m["ink"], bevel=0.5 * MM)
    # Slats, round both ends: a table-top chain.
    slat = 25.4
    radius = 20.0
    straight = 2 * (HALF - 20)
    loop = 2 * straight + 2 * math.pi * radius
    count = round(loop / slat)
    slats = []
    proto = bench.plate("slat", [bench.rounded_rect((slat - 1.1) * MM, 84 * MM, 1.6 * MM, 3)], 4 * MM, m["belt"], 0.7 * MM)
    for i in range(count):
        s = proto if i == 0 else core.copy(proto)
        slats.append(s)
    # Guide rails on brackets, to keep the bottles in line.
    for y in (-37, 37):
        for z in (30, 74) if y > 0 else (30,):
            core.cylinder("guide", 3 * MM, (HALF * 2 - 70) * MM, (0, y * MM, (BELT + z) * MM), (0, 90, 0), m["polished"], 40)
        for x in (-250, -106, 106, 250):
            top = 74 if y > 0 else 30
            core.cylinder("guide post", 4 * MM, (top + 22) * MM, (x * MM, y * 1.46 * MM, (BELT - 12) * MM), mat=m["polished"], verts=32, base=True)
            for z in (30, 74) if y > 0 else (30,):
                core.box("clamp", (13 * MM, 23 * MM, 12 * MM), (x * MM, y * 1.27 * MM, (BELT + z) * MM), mat=m["dark"], bevel=2 * MM)
    return slats, (radius, straight, loop, count)


def _place_slats(slats, shape, travel):
    radius, straight, loop, count = shape
    for i, slat in enumerate(slats):
        s = (i * loop / count + travel) % loop
        half = straight / 2
        if s < straight:
            x, z, a = -half + s, radius, 0.0
        elif s < straight + math.pi * radius:
            a = (s - straight) / radius
            x, z = half + radius * math.sin(a), radius * math.cos(a)
        elif s < 2 * straight + math.pi * radius:
            x, z, a = half - (s - straight - math.pi * radius), -radius, math.pi
        else:
            a = math.pi + (s - 2 * straight - math.pi * radius) / radius
            x, z = -half + radius * math.sin(a), radius * math.cos(a)
        slat.location = (x * MM, 0, (BELT - radius - 2 + z) * MM)
        slat.rotation_euler = (0, a, 0)


def _station(m):
    """The capping station: a portal over the line, the cylinder, its chuck and what controls it."""
    x = STATION
    high = BELT + 362
    # A C-frame: one stiff column behind the line and an arm reaching over it.
    _bar("column", 30, high, (x, 96, high / 2), "z", m["alloy"], 2)
    bench.plate("column foot", [bench.rounded_rect(96 * MM, 70 * MM, 6 * MM)], 8 * MM, m["dark"], 0.9 * MM, (x * MM, 96 * MM, 0), base=True)
    _bar("arm", 30, 136, (x, 13, high - 15), "y", m["alloy"], 2)
    core.box("arm end", (60 * MM, 3 * MM, 30 * MM), (x * MM, -56.4 * MM, (high - 15) * MM), mat=m["dark"], bevel=0.8 * MM)
    core.prism("gusset", [(0, 0), (46 * MM, 0), (0, -46 * MM)], 52 * MM, (x * MM, 81 * MM, (high - 30) * MM), (0, 0, -90), m["dark"], bevel=1.5 * MM)
    bench.plate("cylinder mount", [bench.rounded_rect(56 * MM, 60 * MM, 4 * MM)], 9 * MM, m["dark"], 0.8 * MM, (x * MM, 0, (high - 35) * MM))
    bench.plate("cylinder", [_slot(42)], 46 * MM, m["body"], 0.5 * MM, (x * MM, 0, (high - 75) * MM), segs=2)
    for dz in (-46, -104):
        bench.plate("cylinder end", [bench.rounded_rect(44 * MM, 44 * MM, 5 * MM)], 13 * MM, m["dark"], 1.0 * MM, (x * MM, 0, (high + dz) * MM))
        core.cylinder("fitting", 4.6 * MM, 11 * MM, ((x + 27) * MM, 0, (high + dz) * MM), (0, 90, 0), m["brass"], 40, 0.6 * MM)
        core.cylinder("fitting ring", 5.4 * MM, 4 * MM, ((x + 33) * MM, 0, (high + dz) * MM), (0, 90, 0), m["air"], 40, 0.6 * MM)
    press = core.empty("press")
    core.parent(
        [
            core.cylinder("rod", 7 * MM, 84 * MM, (0, 0, 22 * MM), mat=m["polished"], verts=64, base=True),
            core.cylinder("coupling", 13 * MM, 14 * MM, (0, 0, 20 * MM), mat=m["steel"], verts=6, bevel=0.8 * MM, base=True),
            bench.plate("chuck", [bench.circle(20 * MM, 96)], 17 * MM, m["dark"], 1.6 * MM, (0, 0, 4 * MM), base=True, segs=3),
            bench.plate("chuck ring", [bench.circle(17.4 * MM, 96), bench.circle(13.9 * MM, 96)], 8 * MM, m["steel"], 0.8 * MM, (0, 0, -4 * MM), base=True),
        ],
        press,
    )
    press.location = (x * MM, 0, 0)
    # Caps waiting on a chute, sloping down to the chuck from behind.
    chute = core.empty("chute", ((x - 24) * MM, 0, (BELT + CAPPED + 48) * MM), (0, 27, 0))
    rails = [core.cylinder("chute rail", 2.6 * MM, 186 * MM, (-100 * MM, y * MM, -8 * MM), (0, 90, 0), m["polished"], 32) for y in (-9, 9)]
    rails += [core.cylinder("chute side", 2.6 * MM, 186 * MM, (-100 * MM, y * MM, 0), (0, 90, 0), m["polished"], 32) for y in (-17.5, 17.5)]
    for sx in (-36, -166):
        rails.append(core.box("chute bracket", (8 * MM, 46 * MM, 7 * MM), (sx * MM, 0, -15 * MM), mat=m["dark"], bevel=1.5 * MM))
    core.parent(rails, chute)
    _bar("chute post", 20, high - 88, (x - 150, 88, (high - 88) / 2), "z", m["alloy"])
    core.box("chute arm", (18 * MM, 98 * MM, 14 * MM), ((x - 150) * MM, 44 * MM, (high - 100) * MM), mat=m["dark"], bevel=2 * MM)
    bench.plate("chute foot", [bench.rounded_rect(46 * MM, 46 * MM, 4 * MM)], 6 * MM, m["dark"], 0.8 * MM, ((x - 150) * MM, 88 * MM, 0), base=True)
    # A photocell looks across the line for the bottle.
    core.box("sensor arm", (9 * MM, 26 * MM, 9 * MM), ((x + 27) * MM, -74 * MM, (BELT + 58) * MM), mat=m["dark"], bevel=1.6 * MM)
    core.box("sensor", (15 * MM, 27 * MM, 32 * MM), ((x + 27) * MM, -58 * MM, (BELT + 62) * MM), mat=m["ink"], bevel=2.2 * MM)
    core.cylinder("sensor eye", 1.7 * MM, 0.8 * MM, ((x + 27) * MM, -68 * MM, (BELT + 78.2) * MM), mat=m["amber"], verts=24)
    # The control box beside it: a screen, a stop button, a start button.
    bx, by, bz = x + 142, 78, high - 104
    _bar("box post", 20, high - 96, (bx, by + 26, (high - 96) / 2), "z", m["alloy"])
    bench.plate("box foot", [bench.rounded_rect(46 * MM, 46 * MM, 4 * MM)], 6 * MM, m["dark"], 0.8 * MM, (bx * MM, (by + 26) * MM, 0), base=True)
    at = lambda dx, dy, dz: ((bx + dx) * MM, (by + dy) * MM, (bz + dz) * MM)
    core.box("box", (118 * MM, 32 * MM, 128 * MM), at(0, 0, 0), mat=m["panel"], bevel=4 * MM, segs=4)
    core.box("screen rim", (92 * MM, 3 * MM, 62 * MM), at(0, -16.4, 22), mat=m["dark"], bevel=1.4 * MM)
    core.plane("screen", (85 * MM, 55 * MM), at(0, -18.0, 22), (90, 0, 0), m["screen"])
    for i, bh in enumerate((16, 26, 21, 33, 29, 39)):
        core.box("screen bar", (8.4 * MM, 0.2 * MM, bh * MM), at(-31 + i * 12.4, -18.3, 0), mat=m["screen red"] if i == 5 else m["screen ink"], base=True)
    core.cylinder("stop plate", 17 * MM, 2 * MM, at(-26, -16.6, -37), (90, 0, 0), m["yellow"], 64, 0.5 * MM)
    core.cylinder("stop", 12 * MM, 13 * MM, at(-26, -23, -37), (90, 0, 0), m["stop"], 64, 3.4 * MM)
    core.cylinder("start rim", 10.5 * MM, 3 * MM, at(24, -17, -37), (90, 0, 0), m["steel"], 64, 0.8 * MM)
    core.cylinder("start", 8.4 * MM, 4 * MM, at(24, -18.6, -37), (90, 0, 0), m["green"], 64, 0.8 * MM)
    core.cylinder("light stem", 4 * MM, 14 * MM, (x * MM, 96 * MM, high * MM), mat=m["steel"], base=True)
    for i, name in enumerate(("green", "lens amber", "lens red")):
        core.cylinder("light", 13 * MM, 15 * MM, (x * MM, 96 * MM, (high + 14 + i * 16) * MM), mat=m[name], verts=64, bevel=1.2 * MM, base=True)
        core.cylinder("light seam", 13.4 * MM, 1.4 * MM, (x * MM, 96 * MM, (high + 13.2 + i * 16) * MM), mat=m["dark"], verts=64, base=True)
    core.cylinder("light cap", 13.2 * MM, 5 * MM, (x * MM, 96 * MM, (high + 62) * MM), mat=m["dark"], verts=64, bevel=1.6 * MM, base=True)
    # Air: two blue lines from the box to the cylinder.
    for k, dz in enumerate((-46, -104)):
        core.tube("air line", [((x + 36) * MM, 0, (high + dz) * MM), ((x + 58) * MM, 0, (high + dz) * MM), ((x + 72 + k * 5) * MM, (22 + k * 10) * MM, (high + dz - 24 + k * 26) * MM), ((bx - 74) * MM, 60 * MM, (bz - 30 - k * 12) * MM), ((bx - 58) * MM, 74 * MM, (bz - 26 - k * 14) * MM)], 2.6 * MM, m["air"])
    return press, chute


def build(scene, aspect):
    metal = lambda n, c, r: core.principled(n, c, rough=r, metal=1.0)
    m = {
        "alloy": bench.blasted("profile", (0.66, 0.67, 0.69), rough=0.34),
        "body": bench.blasted("cylinder body", (0.72, 0.73, 0.75), rough=0.28),
        "dark": bench.moulded("dark parts", core.srgb("#26343d"), rough=0.42, strength=0.05),
        "ink": bench.moulded("ink paint", core.srgb("#2f4c5d"), rough=0.36, strength=0.05, coat=0.2),
        "panel": bench.moulded("control box", core.srgb("#dfe5e7"), rough=0.4, strength=0.08),
        "belt": bench.moulded("slats", core.srgb("#d9dfe1"), rough=0.4, strength=0.03),
        "steel": metal("steel", (0.6, 0.61, 0.62), 0.24),
        "polished": metal("polished steel", (0.8, 0.8, 0.81), 0.09),
        "brass": metal("nickel brass", (0.80, 0.74, 0.60), 0.18),
        "air": core.principled("air hose", core.srgb("#2f7ea6"), rough=0.28, coat=0.4),
        "cap": bench.moulded("cap", core.srgb("#b12129"), rough=0.32, strength=0.02, coat=0.2),
        "yellow": core.principled("yellow", core.srgb("#e5b520"), rough=0.4),
        "stop": core.principled("stop button", core.srgb("#b12129"), rough=0.3, coat=0.3),
        "green": core.principled("green light", (0.02, 0.32, 0.08), rough=0.2, emit=(0.01, 0.8, 0.12), emit_strength=0.45),
        "lens amber": core.principled("amber lens", (0.5, 0.24, 0.02), rough=0.15, coat=0.5),
        "lens red": core.principled("red lens", (0.36, 0.02, 0.02), rough=0.15, coat=0.5),
        "amber": core.principled("eye", (0.8, 0.3, 0.02), emit=(1.0, 0.35, 0.02), emit_strength=5.0),
        "screen": core.principled("panel screen", (0.0, 0.0, 0.0), rough=0.1, emit=(0.9, 0.95, 0.97), emit_strength=1.3),
        "screen ink": core.emission("screen ink", core.srgb("#3f5f70"), 1.0),
        "screen red": core.emission("screen red", core.srgb("#c3262e"), 1.4),
        "glass": core.principled("bottle glass", (0.95, 0.98, 0.95), rough=0.0, transmission=1.0, ior=1.5),
        "oil": core.principled("olive oil", (0.86, 0.66, 0.055), rough=0.0, transmission=1.0, ior=1.36),
        "label": bench.picture("label", os.path.join(MADE, "label.png"), rough=0.62, spec=0.3),
    }
    slats, shape = _conveyor(m)
    press, chute = _station(m)
    bottle = _bottle(m)
    cap = _cap(m)
    bottles, caps = [], []
    for i in range(7):
        bottles.append(bottle if i == 0 else core.copy(bottle))
        caps.append(cap if i == 0 else core.copy(cap))
    waiting = [core.copy(cap) for _ in range(7)]
    for w in waiting:
        w.parent = chute
    scene.cycles.transmission_bounces = 14
    scene.cycles.max_bounces = 16
    bench.bright_studio(scene, radius=0.42, rotate=140, strength=0.7, key=16)
    camera = core.Camera(scene, lens=80)
    camera.data.clip_start = 0.01
    return {"camera": camera, "slats": slats, "shape": shape, "press": press, "bottles": bottles, "caps": caps, "waiting": waiting}


def frame(state, t, aspect):
    # Two cycles. At a whole number of cycles the press is down on a cap;
    # half way between, the line steps on by one bottle.
    cycle = 2 * t
    whole = math.floor(cycle + 0.5)
    u = cycle - whole  # -0.5 to 0.5, 0 when pressed
    step = core.ease(min(1.0, max(0.0, ((cycle % 1.0) - 0.28) / 0.44)))
    travel = PITCH * (math.floor(cycle) + step)
    _place_slats(state["slats"], state["shape"], travel)
    down = 1 - core.ease(min(1.0, max(0.0, (abs(u) - 0.07) / 0.17)))
    seat = BELT + CAPPED + 0.0  # a cap's top when it is on
    lift = 36.0 * (1 - down)
    state["press"].location.z = (seat + lift) * MM
    for i, (bottle, cap) in enumerate(zip(state["bottles"], state["caps"])):
        x = FIRST - i * PITCH + travel
        bottle.location = (x * MM, 0, BELT * MM)
        bottle.rotation_euler.z = math.radians(14 + 3 * math.sin(i * 2.1))
        turn = i - 2  # the cycle at which this bottle is under the press
        fitted = cycle >= turn - 1e-6 or turn < 0
        with_press = not fitted and turn == whole and u < 0
        on = fitted or with_press
        cap.location = ((x if fitted else STATION) * MM, 0, (seat + (0 if fitted else lift)) * MM)
        for o in cap.children_recursive:
            o.hide_render = not on
    # The queue on the chute moves up as each cap is taken.
    shift = core.ease(min(1.0, max(0.0, ((cycle % 1.0) - 0.3) / 0.3))) + math.floor(cycle)
    for i, cap in enumerate(state["waiting"]):
        along = (i + 1 - (shift % 1.0)) * 27.4 - 10
        cap.location = (-along * MM, 0, 6.4 * MM)
        for o in cap.children_recursive:
            o.hide_render = along > 186
    around = math.radians(core.lerp(-71, -82, t))
    up = math.radians(core.lerp(14, 18, t))
    centre = (0.0, 0.0, 0.250)
    distance = 2.02
    eye = (
        centre[0] + distance * math.cos(up) * math.cos(around),
        centre[1] + distance * math.cos(up) * math.sin(around),
        centre[2] + distance * math.sin(up),
    )
    state["camera"].set(eye, centre, lens=80, focus=(STATION * MM, -0.05, 0.25), fstop=16)
