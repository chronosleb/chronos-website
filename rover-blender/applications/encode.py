"""Encode the rendered PNG sequences using Blender's built-in H.264 encoder."""
import argparse
import json
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--masters", type=Path, default=ROOT / ".cache/application-rover/masters")
parser.add_argument("--width", type=int, default=800)  # the masters are larger, for sharper films
parser.add_argument("--tracks", nargs="+", choices=("line", "avoid", "env"), default=("line", "avoid", "env"))
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
masters = args.masters.resolve()
for name in args.tracks:
    folder = masters / name
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    frames = manifest["frames"]
    assert all((folder / f"{i + 1:04}.png").is_file() for i in range(frames))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width * manifest["height"] / manifest["width"])
    scene.render.resolution_percentage = 100
    scene.render.fps = manifest["fps"]
    scene.frame_start, scene.frame_end = 1, frames
    # PNG masters have already been transformed with AgX. Treat them as sRGB
    # display images and use Standard here to avoid applying AgX a second time.
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    strip = scene.sequence_editor_create().strips.new_image(
        name, filepath=str(folder / "0001.png"), channel=1, frame_start=1, fit_method="FIT",
    )
    strip.colorspace_settings.name = "sRGB"
    for i in range(1, frames):
        strip.elements.append(f"{i + 1:04}.png")
    strip.left_handle_offset = 0
    strip.right_handle_offset = 0
    assert strip.right_handle == frames + 1, "Sequence must include every rendered frame"
    scene.render.use_sequencer = True
    scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.ffmpeg.gopsize = manifest["fps"]
    scene.render.ffmpeg.audio_codec = "NONE"
    scene.render.filepath = str(folder / f"application-{name}.mp4")
    bpy.ops.render.render(animation=True)
    print(f"ENCODED {name}", flush=True)
