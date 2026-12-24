"""The rest of the model's set: the runway, the port, the coast road, and the workbench it all stands on."""

import math
import random

from mathutils import Vector

from . import core, model, props


def bulbs(name, points, colour, strength, radius=0.0005, light=None):
    """Grain-of-wheat bulbs, the kind model makers wire in."""
    mat = core.emission(name, colour, strength)
    if not light:
        mat.cycles.emission_sampling = "NONE"
    first = None
    out = []
    for p in points:
        if first is None:
            first = core.sphere(name, radius, p, mat, segs=12)
            out.append(first)
        else:
            obj = core._link(first.copy())
            obj.location = p
            out.append(obj)
    return out, mat


def runway(kit, lit=1.0):
    """The strip on the water: paper asphalt, painted lines, lights along both edges."""
    z = model.DATA["t"]
    y0, y1 = -0.352, -0.262
    yc = (y0 + y1) / 2
    core.box("grass", (0.85, 0.108, 0.0006), (0.868, -0.3045, z + 0.0003), mat=kit.sage[1])
    core.box("strip", (0.83, 0.052, 0.0004), (0.872, yc, z + 0.0008), mat=kit.asphalt)
    top = z + 0.00105
    for i in range(20):
        core.box("dash", (0.020, 0.0009, 0.00006), (0.50 + i * 0.041, yc, top), mat=kit.white)
    for k in range(8):
        y = yc - 0.021 + k * 0.006
        core.box("bar", (0.024, 0.0026, 0.00006), (0.476, y, top), mat=kit.white)
    for s in (-1, 1):
        core.box("edge", (0.80, 0.0007, 0.00006), (0.875, yc + s * 0.0245, top), mat=kit.white)
    points = [(0.47 + i * 0.030, yc + s * 0.0275, z + 0.0018) for i in range(28) for s in (-1, 1)]
    bulbs("edge light", points, core.kelvin(3300), 60.0 * lit, 0.00055)
    bulbs("threshold light", [(0.462, yc - 0.022 + k * 0.0044, z + 0.0016) for k in range(11)], (0.05, 1.0, 0.35), 24.0 * lit, 0.0005)
    return yc, top


def road(kit, lit=1.0, cars=0):
    """The coast road and its lamps. Returns the cars with their path."""
    pts = [Vector((x, y, 0)) for x, y in model.DATA["road"]]
    import bmesh

    bm = bmesh.new()
    prev = None
    rows = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((-d.y, d.x, 0))
        z = max(model.ground(p.x + n.x * k, p.y + n.y * k) for k in (-0.011, 0, 0.011)) + 0.0004
        rows.append((p, n, z))
    for p, n, z in rows:
        row = [bm.verts.new((*(p + n * k).xy, z)) for k in (-0.0115, 0.0115)]
        if prev:
            bm.faces.new((prev[0], row[0], row[1], prev[1]))
        prev = row
    core._finish("coast road", bm, kit.asphalt, (0, 0, 0), (0, 0, 0), False, None)
    posts = []
    for i in range(1, len(rows) - 1, 3):
        p, n, z = rows[i]
        q = p + n * -0.0135
        core.tube("lamp post", [(q.x, q.y, z), (q.x, q.y, z + 0.016), (q.x + n.x * 0.003, q.y + n.y * 0.003, z + 0.0190)], 0.00025, kit.brass, res=3)
        posts.append((q.x + n.x * 0.0032, q.y + n.y * 0.0032, z + 0.0186))
    bulbs("street light", posts, core.kelvin(2500), 130.0 * lit, 0.0007, light=True)
    fleet = []
    rng = random.Random(2)
    mats = [kit.print, kit.print_grey, kit.dark, kit.warm]
    for k in range(cars):
        c = model.car(kit, mats[k % 4], k)
        fleet.append((c, k / cars + rng.uniform(-0.03, 0.03), 1 if k % 2 else -1))
    return rows, fleet


def drive(rows, fleet, t, laps=0.25):
    for c, start, way in fleet:
        u = (start + way * t * laps) % 1.0
        f = u * (len(rows) - 1)
        i = min(len(rows) - 2, int(f))
        (p, n, z), (q, _, w) = rows[i], rows[i + 1]
        k = f - i
        at = p.lerp(q, k) + n * (0.0055 * -way)
        d = (q - p) * way
        c.location = (at.x, at.y, max(z, w))
        c.rotation_euler = (0, 0, math.atan2(d.y, d.x))


def forecourt(kit):
    """The street in front of the workshop."""
    z = 2 * model.DATA["t"]
    core.box("street", (0.262, 0.040, 0.0005), (-0.02, -0.058, z + 0.00025), mat=kit.asphalt)
    core.box("kerb", (0.262, 0.0165, 0.0011), (-0.02, -0.0287, z + 0.00055), mat=kit.white, bevel=0.0002)
    core.box("kerb", (0.262, 0.010, 0.0011), (-0.02, -0.0835, z + 0.00055), mat=kit.white, bevel=0.0002)
    for i in range(11):
        core.box("dash", (0.010, 0.0007, 0.00006), (-0.135 + i * 0.023, -0.058, z + 0.00055), mat=kit.white)


def workbench(kit, z=-0.0425):
    """The bench the model stands on, and what's been used to make it."""
    beech = model.ply("beech top", face="#b98d5e", dark="#93683f", edge="#7a5230", strata="#8d633c", sheet=0.04)
    core.box("bench top", (4.0, 2.7, 0.05), (0, 0.0, z - 0.025), mat=beech, bevel=0.004, segs=3)
    mat_green = model.card("cutting mat", "#27433f", rough=0.7, grain=500, strength=0.05)
    core.box("cutting mat", (0.62, 0.32, 0.003), (-0.93, -1.10, z + 0.0015), (0, 0, 4), mat=mat_green, bevel=0.001)
    pale = core.principled("mat line", core.srgb("#7f9d92"), rough=0.7)
    a = math.radians(4)
    for i in range(12):
        u = -0.275 + i * 0.05
        core.box("rule", (0.0008, 0.29, 0.0001), (-0.93 + u * math.cos(a), -1.10 + u * math.sin(a), z + 0.00305), (0, 0, 4), mat=pale)
    for i in range(6):
        u = -0.125 + i * 0.05
        core.box("rule", (0.58, 0.0008, 0.0001), (-0.93 - u * math.sin(a), -1.10 + u * math.cos(a), z + 0.00305), (0, 0, 4), mat=pale)
    # Steel rule, scalpel, pencil, glue, tape.
    core.box("steel rule", (0.50, 0.030, 0.001), (-0.05, -1.13, z + 0.0005), (0, 0, -7), mat=kit.steel, bevel=0.0003)
    knife = core.empty("scalpel", (-0.78, -1.06, z + 0.008), (0, 0, 38))
    core.parent([core.cylinder("handle", 0.0045, 0.12, (0, 0, 0), (0, 90, 0), mat=kit.steel, verts=20, bevel=0.0008), core.box("blade", (0.035, 0.0006, 0.007), (0.075, 0, -0.001), (0, 0, 0), mat=kit.steel)], knife)
    wood = core.principled("pencil", core.srgb("#b3201f"), rough=0.4, coat=0.4)
    tip = core.principled("pencil wood", core.srgb("#d8b184"), rough=0.7)
    pencil = core.empty("pencil", (0.42, -1.10, z + 0.0042), (0, 0, 24))
    core.parent([core.cylinder("barrel", 0.0040, 0.15, (0, 0, 0), (0, 90, 0), mat=wood, verts=6), core.lathe("cone", [(0.004, 0), (0.0009, 0.017), (0, 0.020)], (0.075, 0, 0), (0, 90, 0), mat=tip, segs=18)], pencil)
    glue = core.empty("glue", (0.95, -1.09, z), (0, 0, 15))
    core.parent([core.lathe("bottle", [(0, 0), (0.030, 0), (0.032, 0.004), (0.032, 0.095), (0.026, 0.110), (0.012, 0.118), (0.012, 0.124), (0, 0.124)], mat=kit.print, segs=48), core.lathe("cap", [(0.012, 0.122), (0.013, 0.126), (0.0045, 0.160), (0.003, 0.172), (0, 0.172)], mat=kit.dark, segs=32), core.cylinder("label", 0.0323, 0.055, (0, 0, 0.050), mat=kit.kraft, verts=48)], glue)
    # Offcuts of the same plywood, a few spare buildings, spare containers.
    rng = random.Random(12)
    for i in range(5):
        s = [(0.13, 0.09), (0.16, 0.05), (0.09, 0.09), (0.20, 0.04), (0.11, 0.07)][i]
        core.box("offcut", (*s, 0.006), (0.98 + rng.uniform(-0.1, 0.1) + 0.2, -1.12 + rng.uniform(-0.04, 0.05), z + 0.003 + 0.006 * i), (0, 0, rng.uniform(-40, 40)), mat=kit.ply, bevel=0.0003)
    for i, (x, y, f) in enumerate(((-1.02, -1.05, 7), (-1.10, -1.12, 4), (-0.90, -1.14, 9))):
        b = model.block(f"spare {i}", 0.044, 0.038, f, 60 + i, kit)
        b.location = (x, y, z + 0.033)
        b.rotation_euler = (0, 0, rng.uniform(-0.6, 0.6))
        b.color = (0, 0, 0, 1)
    return z


def anglepoise(kit, at=(-1.55, 0.35), z=-0.0425, reach=(-0.55, 0.0, 0.95), power=9.0, colour=None):
    """The bench lamp: a heavy foot, two sprung arms and a shade over the model."""
    foot = Vector((*at, z))
    head = Vector(reach)
    knee = foot + Vector((0.12, 0.05, 0.95))
    paint = core.principled("lamp paint", core.srgb("#20363f"), rough=0.35, coat=0.5)
    core.cylinder("lamp foot", 0.11, 0.028, (*foot.xy, z + 0.014), mat=paint, verts=64, bevel=0.006)
    for off in (-0.012, 0.012):
        side = Vector((0, off, 0))
        core.tube("arm", [foot + side + Vector((0, 0, 0.03)), knee + side], 0.005, paint, smooth_path=False)
        core.tube("arm", [knee + side, head + side + Vector((0, 0, 0.05))], 0.005, paint, smooth_path=False)
    core.sphere("joint", 0.020, knee, paint)
    aim = Vector((0.0, 0.05, 0.0)) - head
    shade = core.lathe("lamp shade", [(0.026, 0.075), (0.030, 0.060), (0.045, 0.045), (0.085, -0.045), (0.083, -0.045), (0.043, 0.042), (0.024, 0.056)], mat=paint, segs=64)
    shade.location = head
    shade.rotation_euler = (-aim).to_track_quat("Z", "Y").to_euler()
    glow = core.sphere("lamp bulb", 0.026, head, core.emission("lamp glow", colour or core.kelvin(2900), 60.0))
    glow.visible_diffuse = False
    light = core.spot_light("lamp", head + aim.normalized() * 0.03, (0.0, 0.05, 0.0), power, angle=112, blend=0.55, colour=colour or core.kelvin(3000), radius=0.045)
    return light


def lab(kit):
    """The room behind the bench, out of focus: a wall, a tool board, shelves."""
    wall = core.principled("lab wall", core.srgb("#13262f"), rough=0.9)
    core.box("wall", (9, 0.1, 4), (0, 2.6, 1.0), mat=wall)
    core.box("floor", (9, 8, 0.1), (0, 0, -1.0), mat=core.principled("lab floor", core.srgb("#1a2a31"), rough=0.6))
    wood = kit.walnut
    for zz in (0.62, 1.02):
        core.box("shelf", (3.2, 0.24, 0.03), (0.75, 2.42, zz), mat=wood)
        rng = random.Random(int(zz * 100))
        x = -0.75
        while x < 2.2:
            w = rng.uniform(0.05, 0.22)
            h = rng.uniform(0.09, 0.28)
            core.box("thing", (w, 0.16, h), (x + w / 2, 2.42, zz + 0.015 + h / 2), mat=rng.choice((kit.kraft, kit.white, kit.print_grey, kit.warm, kit.dark, kit.print)), bevel=0.004)
            x += w + rng.uniform(0.01, 0.12)


def port(kit):
    """The quay: a printed deck with painted bays, two cranes and the lamps that work it at night."""
    z = model.DATA["t"]
    deck = core.principled("quay deck", core.srgb("#4b5357"), rough=0.28, spec=0.5)
    core.add_noise_roughness(deck, scale=60, amount=0.22)
    core.box("quay", (0.578, 0.225, 0.0016), (-0.72, -0.196, z + 0.0008), mat=deck, bevel=0.0002)
    core.box("quay edge", (0.578, 0.0035, 0.0030), (-0.72, -0.3095, z + 0.0008), mat=kit.white, bevel=0.0002)
    top = z + 0.0016
    for k in range(13):
        core.box("bay line", (0.0006, 0.100, 0.00005), (-0.985 + k * 0.0435, -0.150, top + 0.00003), mat=kit.white)
    for i in range(9):
        core.cylinder("bollard", 0.0014, 0.0030, (-0.98 + i * 0.065, -0.304, top + 0.0015), mat=kit.dark, verts=16, bevel=0.0003)
    return top


def crane(kit, at, turn=180.0, height=1.0):
    """A quay crane cut from steel-coloured print, its boom over the water."""
    c = props.quay_crane("Crane", colour=(0.05, 0.12, 0.2))
    body = core.principled("crane print", core.srgb("#c9ced0"), rough=0.5)
    lamp = core.emission("crane lamp", core.kelvin(4200), 40.0)
    model.repaint(c, {"_steel": body, "_dark": kit.dark, "_lamp": lamp, "_red": core.emission("beacon", (1, 0.05, 0.03), 30.0)})
    c.scale = (model.S * height,) * 3
    c.location = at
    c.rotation_euler = (0, 0, math.radians(turn))
    return c


def world(kit, lit=0.3, glow=1.0, lamps=1.0, cars=0, trees=1.0):
    """The whole model, ready to light."""
    model.terrain(kit)
    buildings = model.town(kit, lit=lit, glow=glow)
    model.trees(kit, thin=trees)
    yc, top = runway(kit, lamps)
    rows, fleet = road(kit, lamps, cars)
    forecourt(kit)
    return {"town": buildings, "runway": (yc, top), "road": rows, "cars": fleet, "quay": port(kit)}
