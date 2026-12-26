"""Open each generated .blend and check framing, assembly and ground clearance."""
import argparse
import json
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--masters", type=Path, default=ROOT / ".cache/application-rover/masters")
parser.add_argument("--track", choices=("line", "avoid", "env", "all"), default="all")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
masters = args.masters.resolve()
reports = {}
for kind in ("line", "avoid", "env") if args.track == "all" else (args.track,):
    bpy.ops.wm.open_mainfile(filepath=str(masters / kind / f"{kind}.blend"))
    scene = bpy.context.scene
    manifest = json.loads((masters / kind / "manifest.json").read_text(encoding="utf-8"))
    asset = bpy.data.objects["ROVER_ASSET"]
    groups = [o for o in asset.children_recursive if o.get("assembly_component")]
    wheels = [o for o in groups if o.name.startswith("Wheel_")]
    scene.frame_set(1)
    wheel_origins = {o.name: o.rotation_euler.x for o in wheels}
    motors = [o for o in groups if o.name.startswith("Motor_")]
    assert len(wheels) == 4 and len(motors) == 4 and any(o.name.startswith("Chassis") for o in groups)
    meshes = [o for o in asset.children_recursive if o.type == "MESH" and not o.hide_render]
    bounds = [1.0, 1.0, 0.0, 0.0]
    for frame in range(1, scene.frame_end + 1):
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        if manifest.get("states"):
            state = manifest["states"][frame - 1]
            assert abs(asset.location.x - state["x"]) < 1e-6
            assert abs(asset.location.y - state["y"]) < 1e-6
            assert abs(asset.rotation_euler.z - state["yaw"]) < 1e-6
            for wheel in wheels:
                side = "left_wheel" if wheel.name.split("_")[1].endswith("L") else "right_wheel"
                assert abs(wheel.rotation_euler.x - wheel_origins[wheel.name] - state[side]) < 2e-5
        points = [world_to_camera_view(scene, scene.camera, o.matrix_world @ Vector(v)) for o in meshes for v in o.bound_box]
        assert all(p.z > 0 for p in points), (kind, frame, "behind camera")
        box = [min(p.x for p in points), min(p.y for p in points), max(p.x for p in points), max(p.y for p in points)]
        assert box[0] > 0.02 and box[1] > 0.02 and box[2] < 0.98 and box[3] < 0.98, (kind, frame, box)
        bounds = [min(bounds[0], box[0]), min(bounds[1], box[1]), max(bounds[2], box[2]), max(bounds[3], box[3])]
        for wheel in wheels:
            parts = [o for o in wheel.children_recursive if o.type == "MESH"]
            # Actual tyre/tread vertices, not a rotated bounding cube: a
            # spinning cube's corners would falsely appear below the mat.
            low = min((o.matrix_world @ v.co).z for o in parts for v in o.data.vertices)
            assert -0.001 < low < 0.002, (kind, frame, wheel.name, low)
    reports[kind] = {"frames": scene.frame_end, "assemblies": len(groups), "wheels": len(wheels), "camera_bounds": bounds}
    print(f"VERIFIED {kind}: four wheels, assembled, framed for all {scene.frame_end} frames", flush=True)
(masters.parent / f"verification-{args.track}.json").write_text(json.dumps(reports, indent=2), encoding="utf-8")
