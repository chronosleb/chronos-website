"""Blender 5.2: three educational application films using the original rover.

Run from the repository root; see README.md here. Sources are read, never saved
over. The generated .blend files contain editable geometry and keyed motion.
These are illustrative configurations, not hardware validation or telemetry.
"""
import argparse
import hashlib
import json
import math
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import motion
parser = argparse.ArgumentParser()
parser.add_argument("--track", choices=("line", "avoid", "env", "all"), default="all")
parser.add_argument("--preview", action="store_true")
parser.add_argument("--validate", action="store_true")
parser.add_argument("--samples", type=int, default=24)
parser.add_argument("--width", type=int, default=800)
parser.add_argument("--out", type=Path, default=ROOT / ".cache/application-rover/masters")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
args.out = args.out.resolve()

# Reuse the existing source-model loader, palette, machined-part helpers and
# studio lighting without changing the ten curriculum films or their hashes.
saved_argv = sys.argv
sys.argv = [__file__, "--", "--session", "10", "--validate"]
helpers = runpy.run_path(str(ROOT / "rover-blender/curriculum/render_scenes.py"))
sys.argv = saved_argv
for name in ("Rover", "Camera", "studio", "box", "cylinder", "line", "material", "srgb"):
    globals()[name] = helpers[name]

FRAMES, FPS = 96, 16


def parent(part, rover):
    part.parent = rover.asset
    return part


def noise_finish(mat, scale=280, strength=0.12, distance=0.0002):
    nt = mat.node_tree
    shader = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 3
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], shader.inputs["Normal"])


def setup():
    rover = Rover()
    lights = studio(floor=False)
    scene = bpy.context.scene
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width * 0.7)
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = args.samples
    scene.eevee.shadow_ray_count = 1
    scene.eevee.shadow_step_count = 8
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = 1, FRAMES
    # Palette-derived materials, with physical roughness rather than neon.
    mats = {
        "night": material("Midnight powder coat", srgb("243b49"), 0.3, 0.48),
        "floor": material("Dark laboratory worktop", srgb("0b161d"), 0.05, 0.64),
        "mat": material("Off-white rubber test mat", srgb("e3ecef"), 0.0, 0.72),
        "tape": material("Matte black track tape", srgb("0b161d"), 0.0, 0.85),
        "metal": material("Brushed aluminium", srgb("71787d"), 0.85, 0.29),
        "red": material("Chronos red paint", srgb("9c3231"), 0.25, 0.38),
        "pcb": material("Blue solder mask", srgb("243b49"), 0.18, 0.48),
        "plastic": material("Sensor package", srgb("e3ecef"), 0.0, 0.5),
    }
    for key in ("floor", "mat", "metal"):
        noise_finish(mats[key])
    box("Laboratory worktop", (0, 0, -0.024), (4, 4, 0.04), mats["floor"], 0.005)
    box("Physical test mat", (0, 0, -0.002), (1.08, 0.76, 0.004), mats["mat"], 0.012, 5)
    # The source rig illuminates a tabletop rover. Broaden the key to light
    # the surrounding test area while retaining readable tyres and electronics.
    lights["key"].data.energy = 36
    lights["top"].data.energy = 18
    lights["fill"].data.energy = 7
    lights["rim"].data.energy = 32
    lights["accent"].data.energy = 12
    camera = Camera(lens=65)
    return rover, camera, mats


def mounted_board(rover, mats, name, loc, size):
    board = parent(box(name, loc, size, mats["pcb"], 0.0007), rover)
    for x in (-size[0] / 2 + 0.003, size[0] / 2 - 0.003):
        for y in (-size[1] / 2 + 0.003, size[1] / 2 - 0.003):
            parent(cylinder(name + " mounting screw", (loc[0] + x, loc[1] + y, loc[2] + 0.002), 0.0014, 0.002, mats["metal"], 16), rover)
    return board


def ir_array(rover, mats):
    # An illustrative five-channel IR reflectance array below the nose, with
    # its optical faces close to the mat. It is not added to the source rover.
    for x in (-0.026, 0.026):
        parent(box("IR vertical bracket", (x, -0.105, 0.040), (0.009, 0.004, 0.038), mats["metal"]), rover)
        parent(box("IR nose bracket", (x, -0.126, 0.021), (0.009, 0.049, 0.004), mats["metal"]), rover)
        parent(cylinder("IR bracket spacer", (x, -0.144, 0.015), 0.003, 0.014, mats["metal"], 24), rover)
    mounted_board(rover, mats, "Illustrative IR array", (0, -0.145, 0.008), (0.073, 0.018, 0.0016))
    for i in range(5):
        x = (i - 2) * 0.012
        parent(box("IR emitter receiver package", (x, -0.145, 0.0056), (0.006, 0.007, 0.003), mats["tape"], 0.0005), rover)
        parent(box("IR channel resistor", (x, -0.143, 0.0092), (0.003, 0.0015, 0.001), mats["metal"], 0.0001), rover)
    parent(line("IR signal harness", [(0.025, -0.142, 0.010), (0.04, -0.115, 0.025), (0.04, -0.075, 0.09), (0.02, -0.015, 0.11)], mats["night"], 0.0012), rover)


def environment_module(rover, mats):
    for x in (-0.032, 0.032):
        for y in (0.041, 0.073):
            parent(cylinder("Environmental module standoff", (x, y, 0.095), 0.0025, 0.072, mats["metal"], 24), rover)
    mounted_board(rover, mats, "Illustrative environmental sensor board", (0, 0.057, 0.132), (0.073, 0.044, 0.0016))
    parent(box("Temperature humidity ventilated housing", (-0.02, 0.055, 0.141), (0.014, 0.021, 0.015), mats["plastic"], 0.001), rover)
    for i in range(6):
        parent(box("Temperature humidity vent", (-0.02, 0.047 + i * 0.003, 0.149), (0.010, 0.0013, 0.0005), mats["tape"], 0.0002), rover)
    parent(cylinder("Gas sensor metal can", (0.006, 0.057, 0.139), 0.0085, 0.012, mats["metal"], 48), rover)
    parent(cylinder("Gas sensor dark mesh backing", (0.006, 0.057, 0.1452), 0.007, 0.0006, mats["tape"], 40), rover)
    for i in range(-5, 6):
        x = i * 0.0011
        half = math.sqrt(max(0, 0.0065 ** 2 - x ** 2))
        parent(line("Gas sensor woven grille", [(0.006 + x, 0.057 - half, 0.1457), (0.006 + x, 0.057 + half, 0.1457)], mats["metal"], 0.00018), rover)
        parent(line("Gas sensor woven grille", [(0.006 - half, 0.057 + x, 0.1459), (0.006 + half, 0.057 + x, 0.1459)], mats["metal"], 0.00018), rover)
    parent(box("Light sensor optical package", (0.025, 0.052, 0.135), (0.008, 0.008, 0.004), mats["tape"], 0.0008), rover)
    parent(box("Light sensor window", (0.025, 0.052, 0.1373), (0.0045, 0.0045, 0.0007), mats["metal"], 0.0004), rover)
    for x in (-0.01, -0.004, 0.002, 0.008):
        parent(box("Environmental signal connector", (x, 0.076, 0.136), (0.004, 0.005, 0.006), mats["tape"], 0.0005), rover)
    parent(line("Environmental module loom", [(0, 0.076, 0.14), (-0.025, 0.09, 0.12), (-0.04, 0.055, 0.095), (-0.02, 0, 0.11)], mats["red"], 0.0011), rover)
    led = helpers["emissive"]("Environmental acquisition LED", srgb("9c3231"), 0)
    parent(cylinder("Environmental acquisition LED", (0.025, 0.067, 0.134), 0.0013, 0.001, led, 20), rover)
    return led


def line_pose(t):
    # Only line following uses this oval. The other applications have their
    # own explicit stop/turn/acquire sequences in motion.py.
    u = t * 2 * math.pi - 2.0
    x, y = 0.20 * math.cos(u), 0.13 * math.sin(u)
    dx, dy = -0.20 * math.sin(u), 0.13 * math.cos(u)
    yaw = math.atan2(dy, dx) + math.pi / 2
    return Vector((x, y, 0)), yaw, Vector((dx, dy, 0)).normalized()


def tape_path(mats):
    points = []
    for i in range(256):
        p, _, forward = line_pose(i / 256)
        points.append(p + forward * 0.145)
    verts, faces = [], []
    for i, p in enumerate(points):
        tangent = (points[(i + 1) % len(points)] - points[(i - 1) % len(points)]).normalized()
        normal = Vector((-tangent.y, tangent.x, 0)) * 0.009
        verts.extend([tuple(p - normal + Vector((0, 0, 0.0004))), tuple(p + normal + Vector((0, 0, 0.0004)))])
    for i in range(len(points)):
        j = (i + 1) % len(points)
        faces.append((i * 2, j * 2, j * 2 + 1, i * 2 + 1))
    mesh = bpy.data.meshes.new("Continuous eighteen millimetre tape")
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("Physical black line track", mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mats["tape"])


def build(kind):
    rover, camera, mats = setup()
    frames = FRAMES if kind == "line" else motion.FRAMES
    scene = bpy.context.scene
    scene.frame_end = frames
    led = None
    if kind == "line":
        ir_array(rover, mats)
        tape_path(mats)
    elif kind == "avoid":
        mat = bpy.data.objects["Physical test mat"]
        mat.scale.x = 1.14 / 1.08
        mat.scale.y = 0.88 / 0.76
        concrete = material("Fine cast obstacle surface", srgb("71787d"), 0, 0.83)
        noise_finish(concrete, 180, 0.35, 0.0006)
        x, y, sx, sy, sz = motion.OBSTACLE
        box("Obstacle rounded cast block", (x, y, sz / 2), (sx, sy, sz), concrete, 0.004, 4)
        box("Obstacle red identification stripe", (x, y, sz - 0.028), (sx + 0.0006, sy + 0.0006, 0.012), mats["red"], 0.001)
    else:
        led = environment_module(rover, mats)
        for index, (x, y) in enumerate(motion.STATIONS, 1):
            for side in (-1, 1):
                box(f"Station {index} registration", (x + side * 0.15, y, 0.0003), (0.006, 0.045, 0.0004), mats["red"], 0)
            helpers["text"](f"Printed station {index}", f"0{index}", 0.015, [mats["night"]], (x + 0.16, y - 0.01, 0.0006))

    readouts, states = [], []
    travel = left = right = 0.0
    last = previous = None
    for frame in range(frames + 1):
        t = frame / frames
        if kind == "line":
            p, yaw, forward = line_pose(t)
            state = None
        else:
            state = motion.sample(kind, frame / FPS)
            p, yaw = Vector((state["x"], state["y"], 0)), state["yaw"]
            if previous is not None:
                dl, dr = motion.wheel_step(previous, state)
                left, right = left + dl, right + dr
            previous = state
        if last is not None:
            travel += (p - last).length
        last = p.copy()
        scene.frame_set(frame + 1)
        rover.asset.location = p
        rover.asset.rotation_euler.z = yaw
        rover.asset.keyframe_insert("location")
        rover.asset.keyframe_insert("rotation_euler")
        angles = {k: travel / 0.036 if kind == "line" else (left if k.endswith("L") else right) for k in ("FL", "FR", "RL", "RR")}
        rover.spin_wheels(angles)
        for group in rover.groups.values():
            if group.name.startswith("Wheel_"):
                group.keyframe_insert("rotation_euler")
        target = p * (0.70 if kind == "avoid" else 0.45) + Vector((0, 0, 0.055))
        camera.place(target, 1.50 if kind == "avoid" else 1.38, -58, 38)
        camera.obj.keyframe_insert("location")
        camera.obj.keyframe_insert("rotation_euler")
        if led:
            strength = led.node_tree.nodes["Emission"].inputs["Strength"]
            strength.default_value = (3.0 if (frame // 3) % 2 else 0.2) if state["phase"] == "sampling" else 0.0
            strength.keyframe_insert("default_value")
        if kind == "line":
            readout = "Simulated IR 0 0 1 0 0 \u00b7 following the marked line"
        else:
            readout = motion.readout(kind, state)
            if frame < frames:
                states.append({**state, "left_wheel": left, "right_wheel": right})
        if frame < frames:
            readouts.append(readout)
    scene.frame_set(1)
    out = args.out / kind
    out.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(out) + "/"
    if args.preview:
        for frame in (1, 20, 54, 88):
            scene.frame_set(frame)
            scene.render.filepath = str(out / f"preview-{frame:04}.png")
            bpy.ops.render.render(write_still=True)
    elif args.validate:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{kind}.blend"))
    else:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{kind}.blend"))
        bpy.ops.render.render(animation=True)
    print(f"APPLICATION {kind} {'prepared' if args.validate else 'rendered'}", flush=True)
    if not args.preview:
        (out / "manifest.json").write_text(json.dumps({
            "track": kind, "frames": frames, "fps": FPS,
            "rendered": not args.validate,
            "width": args.width, "height": round(args.width * 0.7),
            "renderer_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "motion_sha256": hashlib.sha256((Path(__file__).parent / "motion.py").read_bytes()).hexdigest(),
            "helpers_sha256": hashlib.sha256((ROOT / "rover-blender/curriculum/render_scenes.py").read_bytes()).hexdigest(),
            "model_sha256": hashlib.sha256((ROOT / "rover-blender/chronos_rover.blend").read_bytes()).hexdigest(),
            "blender": bpy.app.version_string, "readouts": readouts, "states": states,
        }, indent=2, ensure_ascii=False), encoding="utf-8")


for track in ("line", "avoid", "env") if args.track == "all" else (args.track,):
    build(track)
