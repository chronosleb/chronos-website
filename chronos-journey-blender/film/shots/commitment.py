"""Commitment. Night, an empty plot in the middle of the town: a workshop goes up around the one who stayed.

The parts come in the way they were cut: floor, frames, walls, roof, lamps, the sign. Then the lights go on.
"""

import math

from kit import core, hall, model, places

FRAMES = 40

VIEW = {
    "wide": ((-0.166, -0.316, 0.0880), (-0.062, 0.030, 0.0470), (-0.150, -0.268, 0.0640), (-0.060, 0.030, 0.0480), 34, 28),
    "tall": ((-0.080, -0.400, 0.1380), (-0.018, 0.030, 0.0400), (-0.060, -0.345, 0.1000), (-0.018, 0.030, 0.0420), 58, 28),
}


def build(scene, aspect):
    model.load()
    kit = model.Kit()
    places.world(kit, lit=0.30, glow=0.9, lamps=0.8)
    shed = hall.Hall(kit)
    x, y, z = hall.AT
    # The outline pencilled on the plot, before anything stands there.
    line = core.principled("pencil line", core.srgb("#3c4448"), rough=0.8)
    for dx, dy, w, d in ((0, -0.056, 0.202, 0.0006), (0, 0.056, 0.202, 0.0006), (-0.101, 0, 0.0006, 0.112), (0.101, 0, 0.0006, 0.112)):
        core.box("outline", (w, d, 0.00008), (x + dx, y + dy, z + 0.00004), mat=line)
    red = model.figure("stand", kit.hero)
    red.location = (x + 0.0105, y - 0.030, z + hall.FLOOR)
    red.rotation_euler = (0, 0, math.radians(12))
    # The suitcase is still here, put down.
    case = model.suitcase(kit.hero, kit.dark)
    case.location = (x + 0.0150, y - 0.0275, z + hall.FLOOR)
    case.rotation_euler = (0, 0, math.radians(-25))
    others = []
    for pose, mat, start, end, turn, a, b in (
        ("carry", kit.print, (-0.115, -0.052), (-0.036, 0.004), 95, 0.52, 0.86),
        ("walk", kit.print_grey, (0.110, -0.054), (0.024, -0.004), -100, 0.56, 0.90),
        ("walk", kit.dark, (0.135, -0.060), (0.046, -0.016), -98, 0.62, 0.98),
        ("carry", kit.warm, (-0.150, -0.057), (-0.062, -0.020), 92, 0.60, 0.98),
    ):
        fig = model.figure(pose, mat)
        others.append((fig, start, end, turn, a, b))

    model.sky(scene, core.srgb("#2f4d63"), core.srgb("#0b1a26"), 0.7, light=0.50, falloff=0.42)
    core.area_light("moon", (-1.3, -0.5, 1.7), (0, 0, 0), 30.0, 1.2, core.srgb("#94b9e0"))
    core.area_light("rim", (0.9, 1.0, 0.9), (0, 0, 0.02), 14.0, 0.8, core.srgb("#7fa8d2"))
    core.area_light("figure", (x - 0.045, y - 0.110, z + 0.050), (x + 0.0105, y - 0.030, z + 0.004), 0.030, 0.03, core.kelvin(4600))
    core.bloom(scene, 0.32, 1.3, 0.5, mist=(0.45, 1.6, core.srgb("#22384a"), 0.45))
    scene.view_settings.exposure = 0.45

    cam = core.Camera(scene)
    cam.data.clip_start = 0.004
    motion = model.Motion()
    motion.add(cam.obj, *[p[0] for p in shed.parts], *[o[0] for o in others], red)
    motion.add(cam.data.dof, paths=("focus_distance",))
    hidden = []
    for p in shed.parts:
        hidden += [p[0], *p[0].children_recursive]
    motion.add(*hidden, paths=("hide_render",))
    motion.add(*[light.data for light in shed.lamps], paths=("energy",))
    motion.add(core._bsdf(shed.bulb).inputs["Emission Strength"], core._bsdf(shed.sign_mat).inputs["Emission Strength"], paths=("default_value",))
    return {"cam": cam, "shed": shed, "others": others, "red": red, "motion": motion, "case": case}


def frame(s, t, aspect):
    s["shed"].assemble(t * 1.02)
    s["shed"].lights(model.span(t, 0.72, 0.97), power=0.042, sign=0.9)
    for fig, a, b, turn, start, end in s["others"]:
        u = model.span(t, start, end)
        k = core.ease(u)
        hop = 0.00025 * abs(math.sin(math.pi * 7 * k))
        fig.location = (hall.AT[0] + a[0] + (b[0] - a[0]) * k, hall.AT[1] + a[1] + (b[1] - a[1]) * k, hall.AT[2] + (hall.FLOOR if b[1] + (a[1] - b[1]) * (1 - k) > -0.054 else 0.0011) + hop)
        fig.rotation_euler = (0, 0, math.radians(turn + (hall.AT[0] * 0)))
    s["red"].location.z = hall.AT[2] + hall.FLOOR * core.ease(model.span(t, 0.06, 0.13))
    s["case"].location.z = s["red"].location.z
    e0, t0, e1, t1, lens, stop = VIEW[aspect]
    u = core.ease(t)
    s["cam"].set(core.lerp(e0, e1, u), core.lerp(t0, t1, u), lens=lens, focus=(hall.AT[0], hall.AT[1] - 0.02, 0.018), fstop=stop)
