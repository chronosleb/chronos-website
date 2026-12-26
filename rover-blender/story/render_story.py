"""Render the rover story at the top of the Pre-University Program page.

Blender 5.1 or newer (Cycles, on the graphics card), from the repository root:
  blender --background --python-exit-code 1 --python rover-blender/story/render_story.py
Options: --shots 0,40,t9 (story frames, and turntable frames with a t),
--scale 50 (drafts), --samples 128, --out FOLDER.

The rover is $CHRONOS_ROVER_BLEND, as for the ten sessions (see
../curriculum/README.md): its printed parts are not published here. The story
starts as a line drawing of the finished rover, which comes apart; then part
after part turns solid and moves to its place, in the order the lab builds it.
A turntable of the finished rover follows. Written to <out>/story and
<out>/turn, one finished frame at a time (the same command continues where it
stopped), with <out>/story.json: the scroll progress of every frame, and where
the rover and its labelled parts are in it. encode.mjs turns them into what
the site ships.
"""
import argparse
import hashlib
import json
import math
import runpy
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--shots", default="")
parser.add_argument("--scale", type=int, default=100)
parser.add_argument("--samples", type=int, default=128)
parser.add_argument("--out", type=Path, default=ROOT / ".cache/rover-story/frames")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
args.out = args.out.resolve()

# The curriculum's rover, studio and drawing helpers.
SCENES = ROOT / "rover-blender/curriculum/render_scenes.py"
saved = sys.argv
sys.argv = [__file__, "--", "--session", "10", "--validate"]
helpers = runpy.run_path(str(SCENES))
sys.argv = saved
for name in ("MODEL", "Rover", "studio", "own_materials", "hologram_shader", "sweep", "emissive", "smooth", "lerp", "render_frame", "continue_with", "BLUE", "ICE"):
    globals()[name] = helpers[name]
helpers["args"].samples = args.samples

WIDTH, HEIGHT = 1280, 1024
FILL_X, FILL_Y = 0.86, 0.82  # how much of the picture the rover's outline takes
TURNS = 36
SPIN = Vector((0.0, -0.0085, 0.0))  # the turntable's axis: the middle of the rover


def smoother(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


# The scroll's path: how far it is put together, how solid the seated parts
# are, and the camera (angles in radians, the lens in degrees).
KEYS = [
    # at, assembly, solid, yaw, elevation, lens
    (0.00, 1.00, 0.0, 0.72, 0.42, 32),
    (0.05, 1.00, 0.0, 0.67, 0.43, 32),
    (0.16, 0.00, 0.0, 0.72, 0.46, 33),
    (0.20, 0.00, 0.5, 0.74, 0.46, 33),
    (0.34, 0.25, 1.0, 0.87, 0.37, 32),
    (0.47, 0.46, 1.0, 1.02, 0.28, 30),
    (0.64, 0.68, 1.0, 0.62, 0.36, 32),
    (0.73, 0.82, 1.0, 0.76, 0.63, 34),
    (0.86, 0.93, 1.0, 0.67, 0.52, 33),
    (0.93, 1.00, 1.0, 0.62, 0.43, 32),
]
# Where the story's frames are: closer together where more moves.
SPANS = [(0.05, 2), (0.16, 16), (0.20, 3), (0.34, 11), (0.47, 11), (0.64, 14), (0.73, 9), (0.86, 12), (0.93, 9)]
PROGRESS = [0.0]
for end, count in SPANS:
    start = PROGRESS[-1]
    PROGRESS += [round(start + (end - start) * (i + 1) / count, 5) for i in range(count)]


def state(p):
    i = max(0, max(k for k, key in enumerate(KEYS) if key[0] <= p))
    a, b = KEYS[i], KEYS[min(i + 1, len(KEYS) - 1)]
    t = smoother((p - a[0]) / (b[0] - a[0])) if b[0] > a[0] else 0
    return [lerp(x, y, t) for x, y in zip(a[1:], b[1:])]


def plan(name):
    """When a part moves (in the assembly's own time) and its way in, in mm from its place."""
    side = -1 if "_FL" in name or "_RL" in name else 1
    front = -1 if "_FL" in name or "_FR" in name else 1  # the front is -y
    turn = next((i for i, tag in enumerate(("_FL", "_FR", "_RL", "_RR")) if tag in name), 0)
    if name.startswith("Chassis"):
        return 0.0, 0.08, [(0, 0, 8), (0, 0, 0)], None
    if name.startswith("SensorMount"):
        return 0.10, 0.20, [(0, -34, 40), (0, -8, 26), (0, 0, 0)], [0, 0.4, 1]
    if name.startswith("Motor_"):  # up into the chassis, which is printed with their brackets
        return 0.25 + turn * 0.02, 0.38 + turn * 0.02, [(side * 44, front * 12, -50), (side * 16, 0, -44), (0, 0, 0)], [0, 0.4, 1]
    if name.startswith("MotorMount"):  # their screws, from outside
        return 0.40 + turn * 0.015, 0.47 + turn * 0.015, [(side * 60, 0, 0), (side * 50, 0, 0), (0, 0, 0)], [0, 0.2, 1]
    if name.startswith("Wheel"):
        return 0.50 + turn * 0.025, 0.60 + turn * 0.025, [(side * 74, front * 8, 0), (side * 48, 0, 0), (0, 0, 0)], [0, 0.28, 1]
    if name.startswith("BatteryPack"):
        return 0.68, 0.72, [(0, 8, 36), (0, 0, 24), (0, 0, 0)], [0, 0.3, 1]
    if name.startswith("FourChannel_Driver"):
        return 0.70, 0.74, [(0, -4, 44), (0, 0, 28), (0, 0, 0)], [0, 0.3, 1]
    if name.startswith("UpperPlate"):
        return 0.73, 0.77, [(0, 8, 76), (0, 0, 44), (0, 0, 0)], [0, 0.3, 1]
    if name.startswith(("Breadboard", "Regulator")):
        return 0.745, 0.785, [(0, 8, 96), (0, 0, 52), (0, 0, 0)], [0, 0.3, 1]
    if name.startswith("ESP32"):
        return 0.77, 0.815, [(-8, 6, 122), (0, 0, 40), (0, 0, 0)], [0, 0.3, 1]
    if name.startswith("Clips"):  # from below, through the chassis
        return 0.80, 0.84, [(0, 0, -44), (0, 0, -38), (0, 0, 0)], [0, 0.2, 1]
    if name.startswith("ClipPins"):
        return 0.83, 0.865, [(0, 0, 104), (0, 0, 45), (0, 0, 0)], [0, 0.4, 1]
    if name.startswith("UltrasonicSensor"):
        return 0.86, 0.895, [(0, -66, 36), (0, -30, 0), (0, 0, 0)], [0, 0.45, 1]
    if name.startswith("TopCover_Front"):
        return 0.94, 0.97, [(0, -14, 105), (0, 0, 45), (0, 0, 0)], [0, 0.35, 1]
    if name.startswith("TopCover_Top"):
        return 0.955, 0.985, [(0, 6, 120), (0, 0, 55), (0, 0, 0)], [0, 0.35, 1]
    raise SystemExit(f"No plan for {name}")


# Wires don't travel: they grow from the floor up, between these two times.
WIRES = {"WiringHarness": (0.89, 0.93), "WiringMotors": (0.89, 0.93), "WiringSensor": (0.895, 0.93), "WiringCovered": (0.985, 1.0)}
UNPLUG = (0.93, 0.945)  # the sensor's open wires go before the cover comes

# What the page's labels and list point at.
PARTS = {
    "chassis": "Chassis", "support": "SensorMount", "bracket": "MotorMount_FR", "motor": "Motor_FR", "wheel": "Wheel_FR",
    "battery": "BatteryPack", "driver": "FourChannel_Driver", "controller": "ESP32_Controller", "sensor": "UltrasonicSensor", "wiring": "WiringHarness",
}


def along(path, stops, t):
    stops = stops or [i / (len(path) - 1) for i in range(len(path))]
    i = next((k for k in range(len(stops) - 1) if t <= stops[k + 1]), len(stops) - 2)
    u = smooth((t - stops[i]) / (stops[i + 1] - stops[i]))
    return Vector(path[i]).lerp(Vector(path[i + 1]), u) * 0.001


def drawing(group, objs, mat, angle=25, shortest=0.0004, radius=0.00016):
    """The edges a drawing would show, as thin round lines that travel with the part."""
    inverse = group.matrix_world.inverted()
    points = []
    for o in objs:
        m = np.array(inverse @ o.matrix_world)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.000005)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(angle):
                points += [(*v.co, 1.0) for v in e.verts]
        bm.free()
        if points and len(points[-1]) == 4:
            k = next(i for i, p in enumerate(points) if len(p) == 4)
            points[k:] = [tuple(p) for p in (np.array(points[k:]) @ m.T)[:, :3]]
    if not points:
        return None, 0
    co = np.array(points, dtype=np.float32).reshape(-1, 2, 3)
    co = co[np.linalg.norm(co[:, 0] - co[:, 1], axis=1) > shortest]
    data = bpy.data.hair_curves.new(f"{group.name} drawing")
    data.add_curves([2] * len(co))
    data.position_data.foreach_set("vector", co.ravel())
    width = data.attributes.get("radius") or data.attributes.new("radius", "FLOAT", "POINT")
    width.data.foreach_set("value", np.full(len(co) * 2, radius, dtype=np.float32))
    data.materials.append(mat)
    obj = bpy.data.objects.new(data.name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = group
    obj.visible_shadow = False
    return obj, len(co)


def two_states(mat, dissolves):
    """Mix a part's material with its drawing (dark, with blue edges); returns the two values that set it."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    mix = nt.nodes.new("ShaderNodeMixShader")
    solid = nt.nodes.new("ShaderNodeValue")
    nt.links.new(solid.outputs[0], mix.inputs[0])
    nt.links.new(hologram_shader(nt), mix.inputs[1])
    nt.links.new(out.inputs["Surface"].links[0].from_socket, mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    if not dissolves:
        return solid.outputs[0], None
    there = nt.nodes.new("ShaderNodeValue")
    fade = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(there.outputs[0], fade.inputs[0])
    nt.links.new(nt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], fade.inputs[1])
    nt.links.new(mix.outputs[0], fade.inputs[2])
    nt.links.new(fade.outputs[0], out.inputs["Surface"])
    return solid.outputs[0], there.outputs[0]


class Story:
    def __init__(self):
        self.rover = rover = Rover()
        for o in rover.meshes():
            if o.data.users > 1:
                o.data = o.data.copy()
        self.lights = studio(floor_radius=0.42)
        scene = bpy.context.scene
        scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
        scene.render.resolution_percentage = args.scale
        scene.cycles_curves.shape = "THICK"
        data = bpy.data.cameras.new("Story camera")
        data.sensor_fit, data.sensor_width, data.clip_start = "HORIZONTAL", 36, 0.01
        self.cam = bpy.data.objects.new("Story camera", data)
        scene.collection.objects.link(self.cam)
        scene.camera = self.cam
        nt = self.lights["floor"].data.materials[0].node_tree  # the floor is fainter under the drawing
        mix = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"].links[0].from_node
        self.floor = nt.nodes.new("ShaderNodeMath")
        self.floor.operation = "MULTIPLY"
        nt.links.new(mix.inputs[0].links[0].from_socket, self.floor.inputs[0])
        nt.links.new(self.floor.outputs[0], mix.inputs[0])

        self.parts, self.wires, total = {}, {}, 0
        for name, group in rover.groups.items():
            objs = rover.meshes(name)
            kind = name.split("__")[0]
            mats = own_materials(objs, kind)
            cover = kind.startswith("TopCover")
            values = [two_states(m, cover) for m in mats]
            if kind in WIRES:
                cuts = [sweep(m, "Z", m.node_tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0], BLUE, glow=1.2) for m in mats]
                self.wires[kind] = (objs, values, cuts)
                continue
            ink = emissive(f"{kind} drawing", (0.50, 0.80, 0.95), 1.5, alpha=0.99)
            lines, count = drawing(group, objs, ink)
            total += count
            corners = np.array([o.matrix_world @ Vector(c) for o in objs for c in o.bound_box])
            self.parts[kind] = {"group": group, "plan": plan(kind), "values": values, "lines": lines, "ink": ink, "corners": corners, "cover": cover}
        print(f"STORY {len(self.parts)} parts, {total} lines", flush=True)
        self.anchors = {key: np.array(rover.centre(name)[0]) for key, name in PARTS.items()}
        self.turntable = self.fit_turntable()

    # The camera: far enough for the outline to fit, and aimed at its middle.
    def view(self, yaw, elevation, lens):
        tan_x = math.tan(math.radians(lens / 2)) * WIDTH / HEIGHT
        d = np.array((math.sin(yaw) * math.cos(elevation), -math.cos(yaw) * math.cos(elevation), math.sin(elevation)))
        r = np.array((math.cos(yaw), math.sin(yaw), 0.0))
        return d, r, np.cross(d, r), tan_x

    def fit(self, sets, centre, view):
        d, r, u, tan_x = view
        tan_y = tan_x * HEIGHT / WIDTH
        q = [((s - centre) @ r / tan_x, (s - centre) @ u / tan_y, (s - centre) @ d) for s in sets]

        def extents(distance):
            low, high = np.full(2, np.inf), np.full(2, -np.inf)
            for x, y, depth in q:
                e = np.stack((x, y)) / (distance - depth)
                low, high = np.minimum(low, e.min(axis=1)), np.maximum(high, e.max(axis=1))
            return low, high

        near, far = max(depth.max() for _, _, depth in q) + 0.002, 6.0
        for _ in range(40):
            middle = (near + far) / 2
            low, high = extents(middle)
            if high[0] - low[0] > 2 * FILL_X or high[1] - low[1] > 2 * FILL_Y:
                near = middle
            else:
                far = middle
        low, high = extents(far)
        return far, (low + high) / 2

    def fit_turntable(self):
        view = self.view(*KEYS[-1][3:])
        all_points = np.concatenate([p["corners"] for p in self.parts.values()])
        axis = np.array(SPIN)
        sets = []
        for k in range(TURNS):
            m = np.array(Matrix.Rotation(-math.tau * k / TURNS, 3, "Z"))
            sets.append((all_points - axis) @ m.T + axis)
        centre = np.array((SPIN.x, SPIN.y, 0.052))
        return (*self.fit(sets, centre, view), centre)

    def pose(self, p, turn=0):
        a, reveal, yaw, elevation, lens = state(p)
        self.rover.reset()
        moved = {}
        for name, part in self.parts.items():
            start, end, path, stops = part["plan"]
            t = max(0.0, min(1.0, (a - start) / (end - start)))
            moved[name] = (along(path, stops, t), t)
        # The lowest part stands on the floor.
        lift = -min(part["corners"][:, 2].min() + moved[n][0].z for n, part in self.parts.items() if not part["cover"])
        seen = 1.0
        for name, part in self.parts.items():
            offset, t = moved[name]
            solid = reveal * smoother(t)
            there = smooth(t / 0.5) if part["cover"] else 1.0
            if name == "TopCover_Top":
                seen = there
            part["group"].location += offset
            if name.startswith("Wheel"):
                part["group"].rotation_euler.x += 0.48 * (1 - smoother(t))
            for value, alpha in part["values"]:
                value.default_value = solid
                if alpha:
                    alpha.default_value = there
            for o in part["group"].children_recursive:
                o.hide_render = there < 0.002
            if part["lines"]:
                ink = (1 - solid) * there
                part["lines"].hide_render = ink < 0.004
                part["ink"].node_tree.nodes["Alpha"].inputs[0].default_value = ink * 0.85
        for kind, (objs, values, cuts) in self.wires.items():
            start, end = WIRES[kind]
            grown = smooth((a - start) / (end - start))
            if kind == "WiringSensor":
                grown *= 1 - smooth((a - UNPLUG[0]) / (UNPLUG[1] - UNPLUG[0]))
            for o in objs:
                o.hide_render = grown < 0.002
            for value, _ in values:
                value.default_value = reveal
            for cut in cuts:
                cut.default_value = lift + 0.024 + 0.095 * grown
        self.floor.inputs[1].default_value = 0.3 + 0.7 * reveal

        # Where the camera goes: around the parts, and at the end where the turntable needs it.
        up = np.array((0, 0, lift))
        body = [part["corners"] + np.array(moved[n][0]) + up for n, part in self.parts.items() if not part["cover"]]
        whole = body + [part["corners"] + np.array(moved[n][0]) + up for n, part in self.parts.items() if part["cover"]]
        points = np.concatenate(body)
        centre = (points.min(axis=0) + points.max(axis=0)) / 2
        view = self.view(yaw, elevation, lens)
        (d0, s0), (d1, s1) = self.fit(body, centre, view), self.fit(whole, centre, view)
        distance, shift = lerp(d0, d1, seen), lerp(s0, s1, seen)
        end = smoother((p - 0.86) / 0.07)
        final, final_shift, final_centre = self.turntable
        distance, shift, centre = lerp(distance, final, end), lerp(shift, final_shift, end), lerp(centre, final_centre, end)
        d, r, u, tan_x = view
        self.cam.matrix_world = Matrix((*zip(r, u, d, centre + d * distance), (0, 0, 0, 1)))
        self.cam.data.lens = 18 / tan_x
        self.cam.data.shift_x, self.cam.data.shift_y = shift[0] / 2, shift[1] / 2 * HEIGHT / WIDTH

        rotation = Matrix.Rotation(-math.tau * turn / TURNS, 4, "Z")
        around = Matrix.Translation(SPIN) @ rotation @ Matrix.Translation(-SPIN)
        self.rover.asset.matrix_world = Matrix.Translation((0, 0, lift)) @ around
        bpy.context.view_layer.update()

        def on_picture(point):
            q = np.array(around @ Vector(point)) + up - centre
            depth = distance - q @ d
            return [
                round(float(0.5 + (q @ r / tan_x / depth - shift[0]) / 2), 4),
                round(float(0.5 - (q @ u / (tan_x * HEIGHT / WIDTH) / depth - shift[1]) / 2), 4),
            ]

        names = {v: k for k, v in PARTS.items()}
        places = {names[n]: on_picture(self.anchors[names[n]] + np.array(moved[n][0])) for n in self.parts if n in names}
        places["wiring"] = on_picture(self.anchors["wiring"])
        outline = np.array([on_picture(c) for s in (whole if seen > 0.5 else body) for c in s - up])
        box = [*outline.min(axis=0).round(4).tolist(), *outline.max(axis=0).round(4).tolist()]
        return {"box": box, "parts": places}


story = Story()
sources = {
    "scale": args.scale,
    "samples": args.samples,
    "renderer_sha256": hashlib.sha256(Path(__file__).read_bytes() + SCENES.read_bytes()).hexdigest(),
    "model_sha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(),
    "blender": bpy.app.version_string,
}
shots = args.shots.split(",") if args.shots else [str(i) for i in range(len(PROGRESS))] + [f"t{i}" for i in range(TURNS)]
record = {
    "size": [WIDTH, HEIGHT],
    "progress": PROGRESS,
    "story": [story.pose(p) for p in PROGRESS],
    "turn": [story.pose(PROGRESS[-1], k) for k in range(TURNS)],
}
for folder in ("story", "turn"):
    continue_with(args.out / folder, sources, folder)
(args.out / "story.json").write_text(json.dumps(record), encoding="utf-8")
print("STORY boxes", [min(f["box"][k] for f in record["story"] + record["turn"]) for k in (0, 1)], [max(f["box"][k] for f in record["story"] + record["turn"]) for k in (2, 3)], flush=True)
for n, shot in enumerate(shots):
    turning = shot.startswith("t")
    k = int(shot.lstrip("t"))
    path = args.out / ("turn" if turning else "story") / f"{k:03}.png"
    if path.exists():
        continue
    story.pose(PROGRESS[-1] if turning else PROGRESS[k], k if turning else 0)
    print(f"STORY frame {shot} ({n + 1}/{len(shots)}) {render_frame(path):.1f} s", flush=True)
