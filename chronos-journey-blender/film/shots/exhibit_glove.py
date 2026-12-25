"""Programs 03, Projects and E-Shara: the sign-language glove.

The finished-product model built by glove-blender/build_ishara.py (Rami,
2026-12-17): a black knit glove with a flex sensor sealed along each finger,
a motion sensor on the back of the hand, force pads on the fingertips and the
wrist unit with its display. Held up in a dark studio, its back to the
camera; as the film plays the camera moves round the hand while the fingers
begin to close, as they do when signing.
"""

import math
import os
import sys

from kit import core

FRAMES = 32
sys.path.insert(0, os.path.join(core.REPO, "glove-blender"))

import build_ishara as ishara  # noqa: E402


def build(scene, aspect):
    root, rig = ishara.build()
    # The model lies flat, fingers towards +Y, back of the hand up. Hold it up
    # like a hand raised to show its back, a little above the floor.
    root.rotation_euler = (math.radians(58), 0, math.radians(-12))
    ishara.pose(rig, 0.0)
    lo, hi = core.bounds(root)
    root.location = (-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, 0.035 - lo.z)
    lo, hi = core.bounds(root)
    size = max(hi.x - lo.x, hi.z - lo.z)
    ishara.clear_screen(core.studio(scene, radius=size * 1.3, **ishara.STUDIO))
    core.shadow_catcher(size * 8)
    return {"camera": core.Camera(scene, lens=75), "scene": scene, "rig": rig, "size": size, "centre": (lo + hi) / 2}


def frame(state, t, aspect):
    # The fingers begin to close, eased, and the camera never stops.
    ishara.pose(state["rig"], 0.3 * core.ease(t))
    size, centre = state["size"], state["centre"]
    yaw = math.radians(core.lerp(-34, 26, t))
    distance = size * 3.0
    # Aimed a little below the middle: the cuff and its pull loop stay in the frame.
    aim = (centre.x, centre.y, centre.z - size * 0.07)
    eye = (centre.x + distance * math.sin(yaw), centre.y - distance * math.cos(yaw), centre.z + size * 0.75)
    state["camera"].set(eye, aim, lens=75, focus=centre, fstop=11)
