"""Render a shot of the homepage film, or one of the exhibits.

    blender -b --python chronos-journey-blender/film/render.py -- --shot departure

Options (after the `--`):
    --shot NAME       departure, consumption, commitment, production or society
    --aspect wide     wide (16:9, desktops), tall (9:16, phones) or exhibit
    --frames all      "all", or a list such as 0,12,23
    --preview         a quarter of the pixels and fewer samples, for composing
    --out DIR         where the PNG frames go (default .cache/film/frames)
    --blend           also save the built scene as a .blend, to open and edit

Add --factory-startup before --python, so your own Blender settings stay out of it.
A shot builds its scene once and then moves the camera, and whatever else
moves in it, per frame. A shot of the film also says what moves
(state["motion"], a kit.model.Motion): it's sampled into keyframes first, so
a real shutter blurs it.
"""

import argparse
import importlib
import os
import sys
import time

import bpy

FILM = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(FILM))
sys.path.insert(0, FILM)

from kit import core  # noqa: E402

# The masters the site's frames are encoded from.
# "exhibit" is the Programs page: one subject, alone, on a transparent ground.
SIZES = {"wide": (1600, 900), "tall": (720, 1280), "exhibit": (1200, 840)}


def bake(scene, shot, state, motion, count, aspect):
    """Sample the shot's movement into keyframes, one per frame, for motion blur."""
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    previous = {}
    for index in range(count):
        shot.frame(state, index / (count - 1), aspect)
        for obj, paths in motion.items:
            if "rotation_euler" in paths:
                turn = obj.rotation_euler.copy()
                if obj in previous:
                    turn.make_compatible(previous[obj])
                    obj.rotation_euler = turn
                previous[obj] = turn
        motion.key(index)
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = getattr(shot, "SHUTTER", 0.45)


def shown_in(scene, motion, frames):
    """For each frame, which of the things that come and go are there."""
    switches = [obj for obj, paths in motion.items if "hide_render" in paths] if motion else []
    out = []
    for index in frames:
        if switches:
            scene.frame_set(index)
        out.append(tuple(obj.hide_render for obj in switches))
    return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--shot", required=True)
    parser.add_argument("--aspect", default="wide", choices=SIZES)
    parser.add_argument("--frames", default="all")
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--scale", type=float, default=None)
    parser.add_argument("--samples", type=int, default=None)
    parser.add_argument("--out", default=os.path.join(REPO, ".cache", "film", "frames"))
    parser.add_argument("--blend", action="store_true")
    args = parser.parse_args(argv)

    started = time.time()
    shot = importlib.import_module("shots." + args.shot)
    scene = core.reset()
    width, height = SIZES[args.aspect]
    scale = args.scale or (0.6 if args.preview else 1.0)
    core.setup_render(
        scene,
        int(width * scale),
        int(height * scale),
        samples=args.samples or (64 if args.preview else 160),
        noise=0.06 if args.preview else 0.025,
        transparent=args.aspect == "exhibit",
    )
    state = shot.build(scene, args.aspect)
    print(f"[film] built {args.shot} in {time.time() - started:.1f}s")

    count = shot.FRAMES
    frames = (
        range(count) if args.frames == "all" else [int(f) for f in args.frames.split(",")]
    )
    folder = os.path.join(args.out, args.shot, args.aspect + ("-preview" if args.preview else ""))
    os.makedirs(folder, exist_ok=True)
    # A shot can describe itself for the page (the network's label positions).
    if hasattr(shot, "sidecar"):
        import json

        with open(os.path.join(folder, "sidecar.json"), "w") as f:
            json.dump(shot.sidecar(state, args.aspect), f, separators=(",", ":"))
    if args.blend:
        shot.frame(state, 0.5, args.aspect)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, args.shot + ".blend"))
    motion = state.get("motion") if isinstance(state, dict) else None
    if motion:
        bake(scene, shot, state, motion, count, args.aspect)
    todo = []
    for index in frames:
        path = os.path.join(folder, f"{index:03d}.png")
        if os.path.isfile(path) and not args.preview and args.frames == "all":
            continue  # resume an interrupted render
        todo.append((index, path))
    shown = shown_in(scene, motion, [index for index, _ in todo])
    for n, (index, path) in enumerate(todo):
        # Keeping the scene in memory between frames is faster, but whatever
        # shares a mesh turns black in the frame where something appears or
        # disappears: before one of those, let the scene go.
        scene.render.use_persistent_data = shown[n] == (shown[n + 1] if n + 1 < len(todo) else None)
        t = index / (count - 1) if count > 1 else 0.0
        if motion:
            scene.frame_set(index)
        else:
            shot.frame(state, t, args.aspect)
        scene.render.filepath = path
        tick = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[film] {args.shot} {args.aspect} frame {index}: {time.time() - tick:.1f}s")
    print(f"[film] done in {time.time() - started:.1f}s -> {folder}")


main()
