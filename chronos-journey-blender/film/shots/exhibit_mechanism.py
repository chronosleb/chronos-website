"""Mechanical design: a planetary gearbox that puts itself together.

A 4:1 planetary reducer on its motor, drawn as an engineer would explain it:
taken apart along its axis, every part in order. Scrolling closes it up while
it runs. The gears are real: involute teeth, module 1.1, an 18-tooth sun and
three 18-tooth planets inside a 54-tooth ring, turning at the ratios those
numbers give (18 + 2 x 18 = 54, and 1 + 54/18 = 4 to 1).
The one red part, the planet carrier, is the one that carries the load out.
"""

import math

from mathutils import Vector

from kit import bench, core

FRAMES = 32
MM = 0.001
M = 1.1 * MM  # the gears' module
SUN, PLANET, RING = 18, 18, 54
ORBIT = (SUN + PLANET) * M / 2  # the planets' centres
BODY = 39 * MM  # the housing's radius
BOLT = 34.6 * MM  # the bolts' circle


def _ring(radius, count, hole, phase=0.0):
    return [
        bench.circle(hole, 28, radius * math.cos(a), radius * math.sin(a))
        for a in (math.radians(phase + 360 * i / count) for i in range(count))
    ]


def _lobed(radius, lobes, depth, n=240):
    """The housing's outline: round, with a shallow scallop between each pair of bolts."""
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        wave = max(0.0, -math.cos(lobes * a)) ** 1.6
        r = radius - depth * wave
        pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


def build(scene, aspect):
    alloy = bench.blasted("housing", (0.66, 0.67, 0.69), rough=0.34)
    face = bench.turned("machined face", (0.7, 0.71, 0.72), rough=0.2)
    steel = bench.turned("gear steel", (0.5, 0.5, 0.51), rough=0.22, pitch=0.0005)
    dark_steel = bench.turned("ring steel", (0.3, 0.31, 0.33), rough=0.26, pitch=0.0005)
    brass = bench.turned("planet bronze", (0.83, 0.58, 0.27), rough=0.22, pitch=0.0005)
    polished = core.principled("polished steel", (0.78, 0.78, 0.79), rough=0.07, metal=1.0)
    race = bench.turned("bearing race", (0.74, 0.74, 0.75), rough=0.12, pitch=0.0006)
    cage = core.principled("bearing cage", (0.55, 0.36, 0.13), rough=0.35, metal=1.0)
    red = bench.blasted("red anodised", (0.52, 0.022, 0.028), rough=0.3)
    black = core.principled("black oxide", (0.028, 0.028, 0.031), rough=0.33, metal=0.75)
    hole = core.principled("inside", (0.01, 0.01, 0.011), rough=0.7)
    stack = bench.moulded("motor stack", (0.018, 0.019, 0.022), rough=0.5, strength=0.12)
    cable = bench.moulded("cable", (0.02, 0.02, 0.022), rough=0.55)

    root = core.empty("gearbox")
    groups = {}

    def group(name):
        groups[name] = core.empty(name)
        groups[name].parent = root
        return groups[name]

    outline = _lobed(BODY, 6, 2.6 * MM)

    # The motor: laminations between two cast ends, its shaft and the sun gear.
    motor = group("motor")
    square = bench.rounded_rect(56 * MM, 56 * MM, 6 * MM)
    parts = [
        bench.plate("rear end", [square], 9 * MM, alloy, 0.7 * MM, (0, 0, -60 * MM), base=True),
        bench.plate("front end", [square], 9 * MM, alloy, 0.7 * MM, (0, 0, -23 * MM), base=True),
        core.cylinder("boss", 19 * MM, 1.6 * MM, (0, 0, -14 * MM), mat=face, verts=96, base=True),
        core.cylinder("shaft", 4 * MM, 26 * MM, (0, 0, -18 * MM), mat=polished, verts=48, bevel=0.4 * MM, base=True),
    ]
    core_outline = bench.rounded_rect(55 * MM, 55 * MM, 9 * MM)
    for i in range(14):
        parts.append(bench.plate("lamination", [core_outline], 1.9 * MM, stack, 0.22 * MM, (0, 0, (-51 + i * 2) * MM), base=True, segs=1))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(bench.screw("motor screw", 3 * MM, 4 * MM, mat=black, dark=hole, loc=(sx * 23.5 * MM, sy * 23.5 * MM, -14 * MM)))
    parts.append(core.box("connector", (16 * MM, 7 * MM, 9 * MM), (0, 30 * MM, -55 * MM), mat=stack, bevel=0.8 * MM))
    core.parent(parts, motor)
    sun = group("sun")
    core.parent(
        [
            bench.plate("sun gear", [bench.involute_gear(SUN, M), bench.circle(4 * MM, 40)], 13 * MM, steel, 0.25 * MM, (0, 0, 2 * MM)),
            bench.plate("sun hub", [bench.circle(6.4 * MM, 48), bench.circle(4 * MM, 40)], 4 * MM, steel, 0.3 * MM, (0, 0, -6.6 * MM)),
        ],
        sun,
    )

    # The plate between motor and gears.
    adapter = group("adapter")
    core.parent(
        [
            bench.plate("adapter", [outline, bench.circle(19.2 * MM, 96), *_ring(BOLT, 6, 2.2 * MM), *_ring(33.2 * MM, 4, 1.8 * MM, 45)], 8 * MM, alloy, 0.6 * MM, (0, 0, -10 * MM)),
            bench.plate("adapter lip", [bench.circle(31 * MM, 128), bench.circle(26 * MM, 128)], 1.2 * MM, face, 0.2 * MM, (0, 0, -5.6 * MM)),
        ],
        adapter,
    )

    # The ring gear: 54 teeth, cut inwards, in dark hardened steel.
    ring = group("ring")
    inner = bench.involute_gear(RING, M, addendum=1.15, dedendum=1.0, backlash=-0.03, phase=360 / RING / 2)
    ring_body = bench.plate("ring gear", [outline, inner, *_ring(BOLT, 6, 2.2 * MM)], 16 * MM, dark_steel, 0.4 * MM, (0, 0, 2 * MM))
    core.parent([ring_body], ring)

    # Three planets, each with its needle bearing's bore.
    planets = []
    for i in range(3):
        a = 2 * math.pi * i / 3
        planet = core.empty(f"planet {i}", (ORBIT * math.cos(a), ORBIT * math.sin(a), 0))
        core.parent(
            [
                bench.plate("planet gear", [bench.involute_gear(PLANET, M, phase=180 / PLANET), bench.circle(4.6 * MM, 48), ], 12 * MM, brass, 0.25 * MM, (0, 0, 2 * MM)),
                bench.plate("bush", [bench.circle(4.6 * MM, 48), bench.circle(3.1 * MM, 40)], 12.6 * MM, polished, 0.2 * MM, (0, 0, 2 * MM)),
            ],
            planet,
        )
        planets.append(planet)
    planet_group = group("planets")
    core.parent(planets, planet_group)

    # The carrier: red, three pins behind, the output shaft in front.
    carrier = group("carrier")
    arm = []
    for i in range(240):
        a = 2 * math.pi * i / 240
        r = (25.4 + 2.2 * math.cos(3 * a)) * MM
        arm.append((r * math.cos(a), r * math.sin(a)))
    windows = [
        bench.circle(4.2 * MM, 40, 17.5 * MM * math.cos(a), 17.5 * MM * math.sin(a))
        for a in (math.radians(60 + 120 * i) for i in range(3))
    ]
    parts = [
        bench.plate("carrier", [arm, *windows], 5 * MM, red, 0.7 * MM, (0, 0, 13 * MM)),
        bench.plate("carrier boss", [bench.circle(13 * MM, 96)], 2.4 * MM, red, 0.5 * MM, (0, 0, 16.4 * MM)),
        core.cylinder("output shaft", 10 * MM, 24 * MM, (0, 0, 17 * MM), mat=polished, verts=96, bevel=0.8 * MM, base=True),
        core.cylinder("shaft centre", 2 * MM, 0.1 * MM, (0, 0, 41 * MM), mat=hole, verts=32),
        core.box("key", (4 * MM, 14 * MM, 5.4 * MM), (0, 8.6 * MM, 34 * MM), (90, 0, 0), mat=black, bevel=0.4 * MM),
    ]
    for i in range(3):
        a = 2 * math.pi * i / 3
        x, y = ORBIT * math.cos(a), ORBIT * math.sin(a)
        parts.append(core.cylinder("pin", 3 * MM, 20 * MM, (x, y, -4.6 * MM), mat=polished, verts=40, bevel=0.4 * MM, base=True))
        parts.append(core.cylinder("pin end", 3.6 * MM, 0.5 * MM, (x, y, 15.6 * MM), mat=polished, verts=40, bevel=0.15 * MM))
    core.parent(parts, carrier)

    out_bearing = group("bearing")
    core.parent([bench.bearing("output bearing", 42 * MM, 20 * MM, 11 * MM, polished, race, cage, (0, 0, 24 * MM))], out_bearing)

    # The front housing, with a stepped nose that holds the bearing.
    housing = group("housing")
    core.parent(
        [
            bench.plate("housing flange", [outline, bench.circle(28 * MM, 128), *_ring(BOLT, 6, 2.3 * MM)], 9 * MM, alloy, 0.7 * MM, (0, 0, 14.6 * MM)),
            bench.plate("housing nose", [bench.circle(29.5 * MM, 160), bench.circle(21 * MM, 128)], 13 * MM, alloy, 1.0 * MM, (0, 0, 24.5 * MM)),
            bench.plate("housing lip", [bench.circle(24.5 * MM, 160), bench.circle(21 * MM, 128)], 1.0 * MM, face, 0.2 * MM, (0, 0, 31.3 * MM)),
        ],
        housing,
    )
    cap = group("cap")
    core.parent(
        [
            bench.plate("cap", [bench.circle(27.4 * MM, 160), bench.circle(11.6 * MM, 96), *_ring(23 * MM, 6, 1.4 * MM, 30)], 2.6 * MM, black, 0.4 * MM, (0, 0, 33.2 * MM)),
            bench.plate("seal", [bench.circle(11.6 * MM, 96), bench.circle(10.1 * MM, 96)], 2.0 * MM, cable, 0.3 * MM, (0, 0, 33.0 * MM)),
        ],
        cap,
    )
    screws = group("screws")
    core.parent(
        [
            bench.screw("bolt", 4 * MM, 30 * MM, mat=black, dark=hole, loc=(BOLT * math.cos(a), BOLT * math.sin(a), 19.1 * MM), rot=(0, 0, 17 * i))
            for i, a in enumerate(math.radians(60 * i) for i in range(6))
        ],
        screws,
    )

    # The axis runs from the motor, back right, to the output, front left.
    bench.bright_studio(scene, radius=0.17, rotate=70, strength=0.6, key=24)
    camera = core.Camera(scene, lens=85)
    camera.data.clip_start = 0.01
    return {"camera": camera, "groups": groups, "planets": planets, "root": root}


# How far each part stands off when the gearbox is open, in millimetres.
APART = {
    "motor": -70, "sun": -47, "adapter": -39, "ring": -14, "planets": 9,
    "carrier": 28, "bearing": 50, "housing": 90, "cap": 112, "screws": 134,
}


def frame(state, t, aspect):
    # Open at first, closing from the inside out, whole by the end.
    for i, (name, apart) in enumerate(APART.items()):
        lag = 0.10 * abs(apart) / 134
        k = core.ease(min(1.0, max(0.0, (t - 0.14 - lag) / 0.68)))
        state["groups"][name].location = (0, 0, apart * MM * (1 - k))
    turn = 300 * t  # degrees the motor turns
    carrier = turn / (1 + RING / SUN)
    planet = carrier - (turn - carrier) * SUN / PLANET
    state["groups"]["sun"].rotation_euler.z = math.radians(turn)
    state["groups"]["carrier"].rotation_euler.z = math.radians(carrier)
    state["groups"]["planets"].rotation_euler.z = math.radians(carrier)
    for p in state["planets"]:
        p.rotation_euler.z = math.radians(planet - carrier)
    k = core.ease(min(1.0, max(0.0, (t - 0.14) / 0.78)))
    # Open, it floats; closed, it comes to rest on the table, on its housing and
    # the motor's back edge.
    # The axis runs from the motor, back right, to the output, front left.
    axis = Vector(core.lerp((-0.74, -0.6, -0.2), (-0.77, -0.62, 0.137), k)).normalized()
    root = state["root"]
    root.rotation_euler = axis.to_track_quat("Z", "Y").to_euler()
    root.location = (0, 0, core.lerp(0.086, 0.0392, k))
    centre = core.lerp((-0.016, 0.0, 0.074), (0.010, 0.004, 0.036), k)
    distance = core.lerp(0.80, 0.47, k)
    around = math.radians(core.lerp(-96, -84, t))
    up = math.radians(core.lerp(20, 24, t))
    eye = (
        centre[0] + distance * math.cos(up) * math.cos(around),
        centre[1] + distance * math.cos(up) * math.sin(around),
        centre[2] + distance * math.sin(up),
    )
    state["camera"].set(eye, centre, lens=85, focus=(centre[0], centre[1] - 0.012, centre[2]), fstop=11)
