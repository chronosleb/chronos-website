"""Society. Evening: the lights go on across the town, red containers leave the port, and the camera pulls
back until it's clear what this is: a model, built on a bench in the lab.
"""

import math
import random

from kit import core, hall, model, places

FRAMES = 40
SHUTTER = 0.15  # the pull-back is quick: a shorter shutter keeps the model sharp

VIEW = {
    # where the camera looks from (direction), distance and target at the start and at the end, lens
    "wide": ((-0.36, -0.90, 0.34), 0.42, 3.95, (-0.03, 0.02, 0.026), (-0.05, 0.0, 0.17), 42),
    "tall": ((-0.30, -0.90, 0.40), 0.62, 3.9, (-0.02, 0.02, 0.012), (0.02, 0.0, 0.08), 56),
}


def build(scene, aspect):
    model.load()
    kit = model.Kit()
    world = places.world(kit, lit=0.12, glow=1.0, lamps=1.0, cars=14)
    shed = hall.Hall(kit)
    shed.equip()
    shed.assemble(2.0)
    shed.lights(1.0, power=0.016, sign=0.9)
    x, y, z = hall.AT
    rng = random.Random(9)
    # People in the street, more of them in red now.
    crowd = {}
    for k in range(18):
        pose = rng.choice(("stand", "walk", "walk", "point", "carry"))
        mat = kit.print_red if k % 3 == 0 else rng.choice((kit.print, kit.print_grey, kit.dark, kit.warm))
        if pose not in crowd:
            crowd[pose] = model.figure(pose, mat)
            fig = crowd[pose]
        else:
            fig = core._link(crowd[pose].copy())
        fig.material_slots[0].link = "OBJECT"
        fig.material_slots[0].material = mat
        fig.location = (rng.uniform(-0.13, 0.09), rng.choice((-0.0300, -0.0255, -0.0840)) + rng.uniform(-0.003, 0.003), z + 0.0012)
        fig.rotation_euler = (0, 0, rng.uniform(0, 6.28))
    # The port, now sending: red containers on the quay and on a ship leaving.
    top = world["quay"]
    box = model.container_proto(kit)
    paints = model.paints()
    red = core.principled("container red", model.RED, rough=0.5, spec=0.4)

    def put(at, turn, mat, parent=None):
        obj = core._link(box.copy())
        obj.hide_render = False
        for slot in obj.material_slots:
            if "grey card" in slot.material.name:
                slot.link = "OBJECT"
                slot.material = mat
        obj.location = at
        obj.rotation_euler = (0, 0, math.radians(turn))
        if parent:
            obj.parent = parent

    for bay in range(9):
        for tier in range(rng.randint(1, 4)):
            put((-0.94 + bay * 0.0435, -0.118, top + tier * 0.00868), 90 + rng.gauss(0, 0.6), red if rng.random() < 0.6 else rng.choice(paints))
    box.hide_render = True
    places.crane(kit, (-0.86, -0.262, top))
    places.crane(kit, (-0.62, -0.262, top))
    ship = core.empty("ship")
    hull = [(-0.17, 0.0), (-0.165, 0.017), (0.125, 0.017), (0.165, 0.010), (0.185, 0.0), (0.165, -0.010), (0.125, -0.017), (-0.165, -0.017)]
    from kit import bench

    core.parent([
        bench.plate("hull", [hull], 0.016, kit.dark, bevel=0.001, loc=(0, 0, 0.004)),
        bench.plate("deck", [[(a * 0.985, b * 0.94) for a, b in hull]], 0.002, kit.bass, loc=(0, 0, 0.0128)),
        core.box("bridge", (0.018, 0.030, 0.034), (-0.140, 0, 0.030), mat=kit.print, bevel=0.0008),
        core.box("bridge deck", (0.012, 0.038, 0.004), (-0.138, 0, 0.044), mat=kit.print, bevel=0.0005),
        core.cylinder("funnel", 0.005, 0.014, (-0.156, 0, 0.052), mat=kit.dark, verts=24),
    ], ship)
    for bay in range(5):
        for row in (-1, 0, 1):
            for tier in range(rng.randint(1, 3)):
                put((-0.095 + bay * 0.0435, row * 0.0092, 0.0140 + tier * 0.00868), 90, red if rng.random() < 0.72 else rng.choice(paints), ship)
    plane = model.airliner(kit)
    yc, rtop = world["runway"]
    rod = core.cylinder("rod", 0.0009, 1.0, (0, 0, 0), mat=kit.steel, verts=20)

    places.workbench(kit)
    places.lab(kit)
    places.anglepoise(kit, at=(-1.62, 0.55), reach=(-0.62, 0.28, 1.02), power=40.0, colour=core.kelvin(3700))
    core.world_colour(scene, core.srgb("#1c2f3b"), 0.16)
    core.area_light("evening window", (3.4, -1.0, 1.9), (0, 0, 0), 120.0, 1.6, core.srgb("#7ea6cc"), size_y=1.3)
    core.area_light("shelf light", (0.6, 1.6, 1.9), (0.6, 2.5, 0.8), 26.0, 0.8, core.kelvin(3000))
    core.bloom(scene, 0.26, 1.4, 0.5)
    scene.view_settings.exposure = 0.25

    cam = core.Camera(scene)
    cam.data.clip_start = 0.004
    motion = model.Motion()
    motion.add(cam.obj, *shed.moving(), ship, plane, *[c[0] for c in world["cars"]])
    motion.add(rod, paths=("location", "scale", "rotation_euler"))
    motion.add(cam.data.dof, paths=("focus_distance", "aperture_fstop"))
    motion.add(*shed.switching(), paths=("hide_render",))
    motion.add(*world["town"], paths=("color",))
    return {"cam": cam, "shed": shed, "motion": motion, "town": world["town"], "road": world["road"], "cars": world["cars"], "ship": ship, "plane": plane, "rod": rod, "track": (yc, rtop)}


def frame(s, t, aspect):
    s["shed"].run((t * 1.0) % 1.0 if t < 1 else 1.0)
    places.drive(s["road"], s["cars"], t)
    s["ship"].location = (-0.62 - 0.30 * t, -0.44 - 0.06 * t, 0.0085)
    s["ship"].rotation_euler = (0, 0, math.radians(188))
    # The plane from the first chapter, coming in this time.
    yc, top = s["track"]
    u = core.ease(model.span(t, 0.0, 1.0))
    s["plane"].location = (1.42 - 0.62 * u, yc, top + 0.16 * (1 - u) ** 1.6)
    s["plane"].rotation_euler = (0, math.radians(-3 * (1 - u)), math.radians(180))
    h = s["plane"].location.z + 0.009
    s["rod"].location = (s["plane"].location.x, yc, h / 2)
    s["rod"].scale = (1, 1, h)
    # Lights spread out from the workshop.
    for b in s["town"]:
        far = math.hypot(b.location.x - hall.AT[0], b.location.y - hall.AT[1])
        on = core.ease(model.span(t, 0.05 + 0.45 * far, 0.22 + 0.45 * far))
        b.color = (0.10 + 0.55 * on, 0.9 + 0.5 * on, 0, 1)
    way, near, far, a, b, lens = VIEW[aspect]
    k = core.ease(t)
    dist = near * (far / near) ** k
    n = math.sqrt(sum(c * c for c in way))
    aim = core.lerp(a, b, k)
    lift = 0.12 * k
    eye = tuple(aim[i] + (way[i] + (lift if i == 2 else 0)) / n * dist for i in range(3))
    s["cam"].set(eye, aim, lens=lens, focus=core.lerp((-0.02, 0.0, 0.03), (0, -0.1, 0.03), k), fstop=16 * (1 - k) + 5.6 * k)
