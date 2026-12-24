"""Departure. Dusk at the edge of the runway: someone with a red suitcase watches a plane go.

As it climbs, on its steel rod, the windows of the town behind go dark, a few at a time.
"""

import math

from kit import core, model, places

FRAMES = 30

# eye, target at the start and the end; lens; f-stop
VIEW = {
    "wide": ((0.788, -0.468, 0.0180), (0.803, -0.300, 0.0385), (0.800, -0.452, 0.0165), (0.812, -0.300, 0.0370), 33, 40),
    "tall": ((0.822, -0.488, 0.0190), (0.829, -0.300, 0.0480), (0.826, -0.474, 0.0170), (0.832, -0.300, 0.0480), 64, 40),
}
PERSON = (0.836, -0.3500)


def build(scene, aspect):
    model.load()
    kit = model.Kit()
    world = places.world(kit, lit=0.62, glow=1.0, lamps=1.0)
    yc, top = world["runway"]
    z = model.DATA["t"] + 0.0006

    person = model.figure("stand", kit.hero, pack=True)
    person.location = (*PERSON, z)
    person.rotation_euler = (0, 0, math.radians(172))
    case = model.suitcase(kit.hero, kit.dark)
    case.location = (PERSON[0] + 0.0030, PERSON[1] - 0.0002, z)
    case.rotation_euler = (0, 0, math.radians(20))

    plane = model.airliner(kit)
    rod = core.cylinder("rod", 0.0007, 1.0, (0, 0, 0), mat=kit.steel, verts=20)

    # Last light behind the mountain on the right, cold sky everywhere else.
    model.sky(scene, core.srgb("#f58f4e"), core.srgb("#23527c"), 0.85, light=0.24, base=0.12, falloff=0.50, mid=core.srgb("#cf9a94"))
    core.area_light("afterglow", (2.2, 1.3, 0.55), (0.6, -0.2, 0.02), 24.0, 1.2, core.kelvin(2900))
    core.area_light("sky fill", (-0.4, -2.0, 1.4), (0.7, -0.2, 0.0), 11.0, 2.0, core.srgb("#86b4e2"))
    core.area_light("rim", (0.905, -0.285, 0.055), (0.836, -0.350, 0.010), 0.055, 0.03, core.kelvin(3600))
    core.area_light("key", (0.770, -0.455, 0.070), (0.838, -0.350, 0.009), 0.075, 0.05, core.kelvin(5200))
    core.bloom(scene, 0.24, 1.4, 0.5, mist=(0.35, 1.7, core.srgb("#8d86a4"), 0.16))
    scene.view_settings.exposure = 0.3

    cam = core.Camera(scene)
    cam.data.clip_start = 0.004
    motion = model.Motion()
    motion.add(plane, cam.obj)
    motion.add(rod, paths=("location", "scale", "rotation_euler"))
    motion.add(cam.data.dof, paths=("focus_distance",))
    motion.add(*world["town"], paths=("color",))
    return {"cam": cam, "plane": plane, "rod": rod, "town": world["town"], "track": (yc, top), "motion": motion}


def frame(s, t, aspect):
    yc, top = s["track"]
    # The run, the turn of the nose, then the climb.
    x = (0.700 if aspect == "wide" else 0.738) + 0.03 * t + 0.62 * t * t  # its nose is in the picture from the start
    up = max(0.0, t - 0.30)
    z = top + 0.42 * up**1.75
    pitch = 11 * core.ease(model.span(t, 0.22, 0.45))
    s["plane"].location = (x, yc, z)
    s["plane"].rotation_euler = (0, -math.radians(pitch), 0)
    rx, rz = x - 0.004, z + 0.009
    s["rod"].location = (rx, yc, rz / 2)
    s["rod"].scale = (1, 1, rz)
    for i, b in enumerate(s["town"]):
        go = model.span(t, 0.30 + 0.5 * ((i * 37) % 100) / 100, 0.42 + 0.5 * ((i * 37) % 100) / 100)
        b.color = (0.62 - 0.47 * go, 1.0 - 0.25 * go, 0, 1)
    e0, t0, e1, t1, lens, stop = VIEW[aspect]
    u = core.ease(t)
    s["cam"].set(core.lerp(e0, e1, u), core.lerp(t0, t1, u), lens=lens, focus=(PERSON[0], PERSON[1] + 0.012, 0.012), fstop=stop)
