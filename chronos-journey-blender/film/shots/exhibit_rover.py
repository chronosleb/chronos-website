"""Programs page, program 01: the rover students build, alone in a bright studio.

The lab's printed chassis with the parts it was designed for (rover-blender/chassis/),
path traced. Scrolling past the program walks the camera part of the way round it while
it rolls forward a little. Rendered with alpha, so it sits on the page's own background.
"""

import math

import bpy
from mathutils import Matrix, Vector

from kit import bench, core, props

FRAMES = 32
# How far the wheels turn over the shot (radians).
ROLL = 1.5


def _cuda(scene):
    """The rover's bevel shaders make OptiX compile a kernel at render time, which needs
    more than 3 GB of memory on this laptop; CUDA's kernels come compiled."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "CUDA"
        prefs.get_devices()
    except TypeError:
        return
    if any(d.type == "CUDA" for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == "CUDA"
        scene.cycles.device = "GPU"


def build(scene, aspect):
    _cuda(scene)
    rover = props.chassis_rover()
    lo, hi = core.bounds(rover)
    size = max(hi.x - lo.x, hi.y - lo.y)
    x, y, z = rover.location
    start = (x - (lo.x + hi.x) / 2, y - (lo.y + hi.y) / 2, z - lo.z)
    rover.location = start
    # Each wheel turns about its own axle (its local X), which points out of the rover:
    # `side` says whether that is +Y or -Y, so all four roll the same way.
    wheels = []
    for obj in rover.children_recursive:
        if obj.name.startswith("Wheel_") and "__Assembly" in obj.name:
            w_lo, w_hi = core.bounds(obj)
            axle = obj.matrix_world.to_3x3() @ Vector((1, 0, 0))
            side = 1 if axle.y > 0 else -1
            wheels.append((obj, obj.matrix_local.copy(), side, (w_hi.z - w_lo.z) / 2))
    bench.bright_studio(scene, radius=size * 0.75, strength=0.55, key=24)
    return {"camera": core.Camera(scene, lens=70), "size": size, "height": hi.z - lo.z, "rover": rover, "start": start, "wheels": wheels}


def frame(state, t, aspect):
    size, height = state["size"], state["height"]
    angle = ROLL * (t - 0.5)
    radius = state["wheels"][0][3] if state["wheels"] else 0.036
    # The rover's front is -X: it rolls that way, exactly as far as its wheels turn.
    drive = -angle * radius
    x, y, z = state["start"]
    state["rover"].location = (x + drive, y, z)
    for obj, rest, side, _ in state["wheels"]:
        obj.matrix_local = rest @ Matrix.Rotation(-side * angle, 4, "X")
    # From the side with the wordmark (-Y) round toward the front.
    yaw = math.radians(core.lerp(58, 22, t))
    distance = size * 2.55
    eye = (drive - distance * math.cos(yaw), -distance * math.sin(yaw), size * core.lerp(1.2, 1.05, t))
    target = (drive, 0, height * 0.36)
    state["camera"].set(eye, target, lens=70, focus=(drive, 0, height * 0.5), fstop=11)
