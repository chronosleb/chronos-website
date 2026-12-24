"""Production. Morning inside the workshop: robots put red gears on the line, printers print, people work.

Everything in it comes back to where it started, so the landing can play it on a loop.
"""

import math

from kit import core, hall, model, places

FRAMES = 48
SHUTTER = 0.4

VIEW = {
    # Inside, over the start of the line, looking along it.
    "wide": ((-0.108, 0.0120, 0.0360), (-0.066, 0.0440, 0.0210), 32, 45),
    "tall": ((-0.100, 0.0100, 0.0330), (-0.040, 0.0400, 0.0220), 40, 45),
}


def build(scene, aspect):
    model.load()
    kit = model.Kit()
    places.world(kit, lit=0.0, glow=0.0, lamps=0.0)
    shed = hall.Hall(kit)
    shed.equip()
    shed.assemble(2.0)
    shed.lights(0.6, power=0.004, sign=0.3)

    # Morning: low sun across the floor from the open side, the posts throwing long shadows.
    model.sky(scene, core.srgb("#e9d9c2"), core.srgb("#9fb9c9"), 0.95, light=0.30, falloff=0.4)
    core.sun_light("sun", (-0.66, 0.60, -0.40), 7.5, core.kelvin(4300), 1.0)
    # What comes down through the roof lights, soft and cooler.
    x, y, z = hall.AT
    for i in range(hall.BAYS):
        core.area_light("roof light", (x - hall.W / 2 + (i + 0.5) * hall.BAY, y, z + 0.0365), (x - hall.W / 2 + (i + 0.4) * hall.BAY, y, z), 0.0075, 0.030, core.kelvin(7200), size_y=0.09)
    core.bloom(scene, 0.22, 1.5, 0.45, mist=(0.3, 1.6, core.srgb("#dccdb8"), 0.35))
    scene.view_settings.exposure = 0.0

    cam = core.Camera(scene)
    cam.data.clip_start = 0.004
    motion = model.Motion()
    motion.add(cam.obj, *shed.moving())
    motion.add(cam.data.dof, paths=("focus_distance",))
    motion.add(*shed.switching(), paths=("hide_render",))
    return {"cam": cam, "shed": shed, "motion": motion}


def frame(s, t, aspect):
    s["shed"].run(t)
    eye, target, lens, stop = VIEW[aspect]
    a = 2 * math.pi * t
    eye = (eye[0] + 0.0030 * math.sin(a), eye[1] + 0.0014 * math.cos(a), eye[2] + 0.0007 * math.sin(a + 1))
    s["cam"].set(eye, target, lens=lens, focus=(-0.052, 0.034, 0.020), fstop=stop)
