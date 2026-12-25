"""Close-up stills of the Ishara glove, in the exhibit film's studio.

    blender -b --factory-startup --python glove-blender/render_previews.py -- [--views hero,wrist,card,palm] [--samples 160] [--out DIR]

writes one PNG a view, on a transparent ground, to glove-blender/previews/
unless --out says otherwise:
- hero (1600 x 1200): the hand raised, three-quarters from the thumb side;
- wrist (1600 x 1200): the wrist unit and its display, close;
- card (2560 x 1600): the whole glove, for a project's picture (16:10);
- palm (2560 x 1600): the same, turned round to show the palm and the
  fingertip force pads, in the same light.

Next to each PNG, a JSON file gives where the glove's parts are in the
picture (pixels from the top left) and whether each one is in sight, for
labelling them.
"""

import argparse
import math
import os
import sys

import json

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "chronos-journey-blender", "film"))

import build_ishara as ishara  # noqa: E402
from kit import core  # noqa: E402

VIEWS = {
    # yaw round the hand (0: in front of its back), height, distance (hand sizes), lens, what to look at, closure, size, palm towards the camera
    "hero": (-28, 0.5, 2.55, 85, "centre", 0.18, (1600, 1200), False),
    "wrist": (-16, 0.35, 0.62, 100, "Ishara_display", 0.18, (1600, 1200), False),
    "card": (-24, 0.5, 4.4, 85, "centre", 0.15, (2560, 1600), False),
    "palm": (-20, 0.35, 4.4, 85, "centre", 0.08, (2560, 1600), True),
}

# The parts a label can point at: a name for the label, and the object.
PARTS = {
    "motion sensor": "Ishara_motion_sensor",
    "wrist unit (display)": "Ishara_display",
    "microphone": "Ishara_microphone_0",
    "usb-c port": "Ishara_usb_c",
    "pull loop": "Ishara_pull_loop",
    **{f"flex sensor ({f})": f"Ishara_flex_{f}" for f in ("thumb", "index", "middle", "ring", "little")},
    **{f"force pad ({f})": f"Ishara_pad_{f}" for f in ("thumb", "index", "middle", "ring", "little")},
}


def place_glove(root, rig, palm):
    """Raise the hand, its back (or, turned round on its own axis, its palm) to the camera."""
    turn = Matrix.Rotation(math.pi, 3, "Y") if palm else Matrix.Identity(3)
    raise_ = Matrix.Rotation(math.radians(-12), 3, "Z") @ Matrix.Rotation(math.radians(58), 3, "X")
    root.rotation_euler = (raise_ @ turn).to_euler()
    root.location = (0, 0, 0)
    ishara.pose(rig, 0.0)
    lo, hi = core.bounds(root)
    root.location = (-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, 0.035 - lo.z)
    return core.bounds(root)


def landmarks(scene, camera):
    """Where each part is in the picture, and whether the camera sees it."""
    deps = bpy.context.evaluated_depsgraph_get()
    w, h = scene.render.resolution_x, scene.render.resolution_y
    eye = camera.matrix_world.translation
    out = {}
    for label, name in PARTS.items():
        if name not in bpy.data.objects:
            continue
        c = centre_of(name)
        p = world_to_camera_view(scene, camera, c)
        ray = c - eye
        hit, _, _, _, obj, _ = scene.ray_cast(deps, eye, ray.normalized(), distance=ray.length + 0.004)
        out[label] = {"x": round(p.x * w), "y": round((1 - p.y) * h), "visible": bool(hit and obj.name == name)}
    return out


def centre_of(name):
    obj = bpy.data.objects[name]
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = obj.evaluated_get(deps).to_mesh()
    c = sum((obj.matrix_world @ v.co for v in mesh.vertices), Vector()) / len(mesh.vertices)
    obj.evaluated_get(deps).to_mesh_clear()
    return c


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--views", default=",".join(VIEWS))
    parser.add_argument("--samples", type=int, default=160)
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--out", default=os.path.join(HERE, "previews"))
    args = parser.parse_args(argv)

    scene = core.reset()
    core.setup_render(scene, int(1600 * args.scale), int(1200 * args.scale), samples=args.samples, noise=0.02, transparent=True)
    scene.render.image_settings.color_depth = "8"  # stills to look at, not masters to encode
    root, rig = ishara.build()
    lo, hi = place_glove(root, rig, palm=False)
    size = max(hi.x - lo.x, hi.z - lo.z)
    ishara.clear_screen(core.studio(scene, radius=size * 1.3, **ishara.STUDIO))
    core.shadow_catcher(size * 8)
    camera = core.Camera(scene, lens=85)
    os.makedirs(args.out, exist_ok=True)
    for name in args.views.split(","):
        yaw, height, distance, lens, target, closure, (w, h), palm = VIEWS[name]
        scene.render.resolution_x, scene.render.resolution_y = int(w * args.scale), int(h * args.scale)
        lo, hi = place_glove(root, rig, palm)
        ishara.pose(rig, closure)
        centre = (lo + hi) / 2 if target == "centre" else centre_of(target)
        a = math.radians(yaw)
        d = size * distance
        eye = (centre.x + d * math.sin(a), centre.y - d * math.cos(a), centre.z + size * height)
        camera.set(eye, centre, lens=lens, focus=centre, fstop=8 if name != "wrist" else 5.6)
        scene.render.filepath = os.path.join(args.out, f"{name}.png")
        bpy.ops.render.render(write_still=True)
        bpy.context.view_layer.update()
        with open(os.path.join(args.out, f"{name}.json"), "w") as f:
            json.dump(landmarks(scene, camera.obj), f, indent=1)
        print("[ishara] preview", name)


main()
