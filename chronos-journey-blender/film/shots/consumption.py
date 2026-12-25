"""Consumption. The port at night: containers come down on their hoists until the wall hides the town."""

import math
import random

from kit import core, model, places

FRAMES = 36
BAY, TIER = 0.0435, 0.00868
LEFT, ROWS = -0.9632, (-0.128, -0.1375)
BAYS, TIERS = 10, 8

VIEW = {
    "wide": ((-0.803, -0.302, 0.0175), (-0.784, -0.128, 0.0345), (-0.794, -0.298, 0.0150), (-0.778, -0.128, 0.0350), 26, 32),
    "tall": ((-0.778, -0.294, 0.0170), (-0.770, -0.128, 0.0430), (-0.773, -0.286, 0.0150), (-0.768, -0.128, 0.0450), 58, 45),
}
PERSON = (-0.765, -0.212)


def build(scene, aspect):
    model.load()
    kit = model.Kit()
    world = places.world(kit, lit=0.55, glow=1.15, lamps=1.0)
    top = world["quay"]
    rng = random.Random(5)
    box = model.container_proto(kit)
    paints = model.paints()
    boxes = []
    steel = kit.steel
    for tier in range(TIERS):
        for bay in range(BAYS):
            obj = core._link(box.copy())
            for slot in obj.material_slots:
                if "grey card" in slot.material.name:
                    slot.link = "OBJECT"
                    slot.material = rng.choice(paints)
            home = (LEFT + bay * BAY + rng.gauss(0, 0.0004), ROWS[0] + rng.gauss(0, 0.0003), top + tier * TIER)
            obj.location = home
            obj.rotation_euler = (0, 0, math.radians(90 + 180 * rng.randrange(2) + rng.gauss(0, 0.5)))
            first = tier == 0 or (tier == 1 and bay not in (4, 5, 6))
            # When it lands: tier by tier, not quite in order.
            when = None if first else 0.02 + 0.80 * ((tier - 1) * BAYS + ((bay * 7 + tier * 3) % BAYS)) / ((TIERS - 1) * BAYS)
            hoist = None
            if not first:
                hoist = core.empty("hoist")
                spreader = core.box("spreader", (0.0405, 0.0070, 0.0009), (0, 0, TIER + 0.0006), mat=kit.brass, bevel=0.0002)
                lines = [core.cylinder("line", 0.00014, 0.30, (sx * 0.018, sy * 0.0028, TIER + 0.151), mat=steel, verts=6) for sx in (-1, 1) for sy in (-1, 1)]
                core.parent([spreader, *lines], hoist)
            boxes.append((obj, home, when, hoist))
    box.hide_render = True

    person = model.figure("stand", kit.hero, pack=True)
    person.location = (*PERSON, top)
    person.rotation_euler = (0, 0, math.radians(176))
    case = model.suitcase(kit.hero, kit.dark)
    case.location = (PERSON[0] + 0.0031, PERSON[1] - 0.0004, top)
    case.rotation_euler = (0, 0, math.radians(14))

    model.sky(scene, core.srgb("#33536a"), core.srgb("#0b1a26"), 0.7, light=0.26, falloff=0.42)
    # Two light masts over the yard.
    for x, y, aim, power, k in ((-0.60, -0.215, (-0.74, -0.14, 0.02), 0.70, 3300), (-0.985, -0.235, (-0.80, -0.14, 0.02), 0.62, 3700)):
        core.cylinder("mast", 0.0007, 0.095, (x, y, top + 0.0475), mat=steel, verts=16)
        core.box("lamp head", (0.010, 0.003, 0.0035), (x, y, top + 0.096), (25, 0, 0), mat=kit.dark, bevel=0.0004)
        core.box("lamp face", (0.0086, 0.0006, 0.0024), (x, y + 0.0016, top + 0.0953), (25, 0, 0), mat=core.emission("flood", core.kelvin(k), 90.0))
        core.spot_light("flood", (x, y + 0.004, top + 0.095), aim, power, angle=100, blend=0.6, colour=core.kelvin(k), radius=0.004)
    core.area_light("moon", (-1.8, 0.9, 1.6), (-0.7, 0.0, 0.0), 14.0, 1.6, core.srgb("#8fb0d0"))
    core.area_light("figure", (-0.815, -0.262, 0.060), (-0.764, -0.212, 0.010), 0.030, 0.03, core.kelvin(4300))
    core.bloom(scene, 0.3, 1.4, 0.5, mist=(0.25, 1.6, core.srgb("#2c4354"), 0.45))
    scene.view_settings.exposure = 0.3

    cam = core.Camera(scene)
    cam.data.clip_start = 0.004
    motion = model.Motion()
    motion.add(cam.obj)
    motion.add(cam.data.dof, paths=("focus_distance",))
    for obj, _, when, hoist in boxes:
        if when is not None:
            motion.add(obj, hoist, paths=("location",))
    return {"cam": cam, "boxes": boxes, "motion": motion}


def frame(s, t, aspect):
    lift = 0.13 if aspect == "wide" else 0.24  # they wait above the picture
    for obj, home, when, hoist in s["boxes"]:
        if when is None:
            continue
        u = model.span(t, when - 0.02, when + 0.16)
        drop = lift * (1 - core.ease(min(1.0, u * 1.08))) ** 1.5
        away = (lift + 0.03) * core.ease(model.span(t, when + 0.18, when + 0.34))  # the empty hoist goes back up
        sway = 0.0012 * math.sin(u * 9) * (1 - u)
        obj.location = (home[0] + sway, home[1], home[2] + drop)
        hoist.location = (home[0] + sway, home[1], home[2] + drop + away)
    e0, t0, e1, t1, lens, stop = VIEW[aspect]
    u = core.ease(t)
    s["cam"].set(core.lerp(e0, e1, u), core.lerp(t0, t1, u), lens=lens, focus=(*PERSON, 0.012), fstop=stop)
