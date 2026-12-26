"""Blender 5.1 or newer: three educational application films with the lab's rover.

Run from the repository root; see README.md here. The rover is
$CHRONOS_ROVER_BLEND, as for the curriculum's scenes. Sources are read, never
saved over. The generated .blend files contain editable geometry and keyed
motion. These are illustrative configurations, not hardware validation or
telemetry.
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
parser.add_argument("--shots", default="", help="only these frames, comma-separated")
parser.add_argument("--samples", type=int, default=96)
parser.add_argument("--width", type=int, default=1200)
parser.add_argument("--out", type=Path, default=ROOT / ".cache/application-rover/masters")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
args.out = args.out.resolve()

# Reuse the existing source-model loader, palette, machined-part helpers and
# studio lighting without changing the ten curriculum films or their hashes.
saved_argv = sys.argv
sys.argv = [__file__, "--", "--session", "10", "--validate"]
helpers = runpy.run_path(str(ROOT / "rover-blender/curriculum/render_scenes.py"))
sys.argv = saved_argv
for name in ("Rover", "Camera", "studio", "box", "cylinder", "line", "material", "srgb", "render_frame", "continue_with"):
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
    scene.cycles.samples = args.samples
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = 1, FRAMES
    # Palette-derived materials, with physical roughness rather than neon.
    mats = {
        "night": material("Midnight powder coat", srgb("243b49"), 0.3, 0.48),
        "floor": material("Dark laboratory worktop", srgb("0b161d"), 0.05, 0.64),
        "mat": material("Off-white rubber test mat", srgb("cbcdce"), 0.0, 0.8),
        "tape": material("Matte black track tape", srgb("0b161d"), 0.0, 0.85),
        "metal": material("Brushed aluminium", srgb("71787d"), 0.85, 0.29),
        "red": material("Chronos red paint", srgb("8c1512"), 0.0, 0.5),
        "pcb": material("Blue solder mask", srgb("243b49"), 0.18, 0.48),
        "plastic": material("Sensor package", srgb("e3ecef"), 0.0, 0.5),
        "holder": bpy.data.materials["PLA black (parts)"],
    }
    for key in ("floor", "mat", "metal"):
        noise_finish(mats[key])
    next(n for n in mats["floor"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Specular IOR Level"].default_value = 0.15
    box("Laboratory worktop", (0, 0, -0.024), (4, 4, 0.04), mats["floor"], 0.005)
    box("Physical test mat", (0, 0, -0.002), (1.08, 0.76, 0.004), mats["mat"], 0.012, 5)
    # The curriculum's rig lights one dark rover. Here the key stands further
    # back, so that it lights the whole mat evenly, and the rims step back.
    lights["key"].location *= 1.8
    lights["key"].data.energy = 150
    lights["top"].data.energy = 24
    lights["fill"].data.energy = 7
    lights["rim"].data.energy = 9
    lights["accent"].data.energy = 3
    # A white mat needs plain colours: AgX would turn it grey and the paint pale.
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -1.1
    camera = Camera(lens=65)
    return rover, camera, mats


def mounted_board(rover, mats, name, loc, size):
    board = parent(box(name, loc, size, mats["pcb"], 0.0007), rover)
    for x in (-size[0] / 2 + 0.003, size[0] / 2 - 0.003):
        for y in (-size[1] / 2 + 0.003, size[1] / 2 - 0.003):
            parent(cylinder(name + " mounting screw", (loc[0] + x, loc[1] + y, loc[2] + 0.002), 0.0014, 0.002, mats["metal"], 16), rover)
    return board


def line_sensors(rover, mats):
    """The line follower: four reflectance sensors in front, no servo and no distance sensor."""
    rover.show(False, "SensorMount", "UltrasonicSensor", "WiringCovered")
    # An illustrative, simplified holder in the empty servo opening: a cap on
    # the deck, an arm forward under it, and a bar just above the mat.
    parent(box("Line sensor cap", (0, -0.086, 0.0515), (0.018, 0.032, 0.0035), mats["holder"], 0.0008), rover)
    parent(cylinder("Line sensor cap screw", (0, -0.086, 0.0542), 0.0028, 0.0022, mats["metal"], 24), rover)
    parent(box("Line sensor arm", (0, -0.100, 0.0435), (0.014, 0.052, 0.006), mats["holder"], 0.0008), rover)
    parent(box("Line sensor upright", (0, -0.1265, 0.0315), (0.014, 0.006, 0.030), mats["holder"], 0.0008), rover)
    parent(box("Line sensor bar", (0, -0.1265, 0.0175), (0.062, 0.011, 0.005), mats["holder"], 0.0008), rover)
    for i, x in enumerate((-0.0225, -0.0075, 0.0075, 0.0225)):
        parent(box("Line sensor board", (x, -0.1255, 0.0142), (0.0125, 0.032, 0.0016), mats["pcb"], 0.0003), rover)
        parent(cylinder("Line sensor screw", (x, -0.1265, 0.0206), 0.0024, 0.0018, mats["metal"], 24), rover)
        parent(box("Line sensor package", (x, -0.1375, 0.0098), (0.0102, 0.0058, 0.007), mats["tape"], 0.0005), rover)
        lit = helpers["emissive"](f"Line sensor light {i}", srgb("ff3b30"), 1.6 if i in (1, 2) else 0.12)
        parent(box("Line sensor light", (x + 0.003, -0.1385, 0.0155), (0.0018, 0.0012, 0.0009), lit, 0.0002), rover)
        parent(line("Line sensor lead", [(x, -0.111, 0.0155), (x * 0.9, -0.104, 0.026), (x * 0.7, -0.092, 0.041), (x * 0.6, -0.070, 0.0445)], mats["tape"], 0.0009), rover)


def environment_module(rover, mats):
    """An illustrative sensor board on short posts, on the roof of the rover's cover."""
    top = 0.1090  # the roof
    y0, z0 = 0.045, top + 0.0128
    for x in (-0.029, 0.029):
        for y in (-0.0165, 0.0165):
            parent(cylinder("Environmental module standoff", (x, y0 + y, top + 0.006), 0.0025, 0.012, mats["metal"], 24), rover)
    mounted_board(rover, mats, "Illustrative environmental sensor board", (0, y0, z0), (0.068, 0.042, 0.0016))
    parent(box("Temperature humidity ventilated housing", (-0.02, y0 - 0.002, z0 + 0.009), (0.014, 0.021, 0.015), mats["plastic"], 0.001), rover)
    for i in range(6):
        parent(box("Temperature humidity vent", (-0.02, y0 - 0.0095 + i * 0.003, z0 + 0.017), (0.010, 0.0013, 0.0005), mats["tape"], 0.0002), rover)
    parent(cylinder("Gas sensor metal can", (0.006, y0, z0 + 0.007), 0.0085, 0.012, mats["metal"], 48), rover)
    parent(cylinder("Gas sensor dark mesh backing", (0.006, y0, z0 + 0.0132), 0.007, 0.0006, mats["tape"], 40), rover)
    for i in range(-5, 6):
        d = i * 0.0011
        half = math.sqrt(max(0, 0.0065 ** 2 - d ** 2))
        parent(line("Gas sensor woven grille", [(0.006 + d, y0 - half, z0 + 0.0137), (0.006 + d, y0 + half, z0 + 0.0137)], mats["metal"], 0.00018), rover)
        parent(line("Gas sensor woven grille", [(0.006 - half, y0 + d, z0 + 0.0139), (0.006 + half, y0 + d, z0 + 0.0139)], mats["metal"], 0.00018), rover)
    parent(box("Light sensor optical package", (0.025, y0 - 0.005, z0 + 0.003), (0.008, 0.008, 0.004), mats["tape"], 0.0008), rover)
    parent(box("Light sensor window", (0.025, y0 - 0.005, z0 + 0.0053), (0.0045, 0.0045, 0.0007), mats["metal"], 0.0004), rover)
    for x in (-0.01, -0.004, 0.002, 0.008):
        parent(box("Environmental signal connector", (x, y0 + 0.0175, z0 + 0.004), (0.004, 0.005, 0.006), mats["tape"], 0.0005), rover)
    # The leads run down the back of the cover, to the plate.
    parent(line("Environmental module loom", [(-0.001, y0 + 0.020, z0 + 0.004), (-0.001, 0.074, z0 + 0.003), (-0.001, 0.083, 0.112), (-0.001, 0.0905, 0.095), (-0.001, 0.0925, 0.084)], mats["red"], 0.0013), rover)
    led = helpers["emissive"]("Environmental acquisition LED", srgb("9c3231"), 0)
    parent(cylinder("Environmental acquisition LED", (0.025, y0 + 0.010, z0 + 0.0015), 0.0013, 0.001, led, 20), rover)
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
        points.append(p + forward * 0.1375)  # under the sensors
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
        line_sensors(rover, mats)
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
        angles = {k: travel / helpers["WHEEL"] if kind == "line" else (left if k.endswith("L") else right) for k in ("FL", "FR", "RL", "RR")}
        rover.spin_wheels(angles)
        for group in rover.groups.values():
            if group.name.startswith("Wheel_"):
                group.keyframe_insert("rotation_euler")
        target = p * (0.70 if kind == "avoid" else 0.45) + Vector((0, 0, 0.055))
        camera.place(target, 1.34 if kind == "avoid" else 1.24, -58, 38)
        camera.obj.keyframe_insert("location")
        camera.obj.keyframe_insert("rotation_euler")
        if led:
            strength = led.node_tree.nodes["Emission"].inputs["Strength"]
            strength.default_value = (3.0 if (frame // 3) % 2 else 0.2) if state["phase"] == "sampling" else 0.0
            strength.keyframe_insert("default_value")
        if kind == "line":
            readout = "Simulated IR 0 1 1 0 \u00b7 following the marked line"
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
    if args.validate or not (args.preview or args.shots):
        bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{kind}.blend"))
    sha = lambda path: hashlib.sha256(Path(path).read_bytes()).hexdigest()
    sources = {
        "width": args.width, "height": round(args.width * 0.7), "samples": args.samples,
        "renderer_sha256": sha(__file__),
        "motion_sha256": sha(Path(__file__).parent / "motion.py"),
        "helpers_sha256": sha(ROOT / "rover-blender/curriculum/render_scenes.py"),
        "model_sha256": sha(helpers["MODEL"]),
        "blender": bpy.app.version_string,
    }
    if not args.validate:
        continue_with(out, sources, kind)
        wanted = [int(f) for f in args.shots.split(",")] if args.shots else (1, 20, 54, 88) if args.preview else range(1, frames + 1)
        for frame in wanted:
            path = out / f"{frame:04}.png"
            if not path.exists():
                scene.frame_set(frame)
                print(f"APPLICATION {kind} frame {frame}/{frames} {render_frame(path):.1f} s", flush=True)
    # Preparing a project says nothing about the frames that may lie beside it.
    rendered = not args.validate and all((out / f"{i:04}.png").exists() for i in range(1, frames + 1))
    print(f"APPLICATION {kind} {'rendered' if rendered else 'prepared'}", flush=True)
    (out / "manifest.json").write_text(json.dumps({
        "track": kind, "frames": frames, "fps": FPS, "rendered": rendered, **sources,
        "readouts": readouts, "states": states,
    }, indent=2, ensure_ascii=False), encoding="utf-8")


for track in ("line", "avoid", "env") if args.track == "all" else (args.track,):
    build(track)
