"""The E-Shara glove standing upright, each finger bending on its own: the
hand visitors play on E-Shara's site (eshara/src/components/Word.astro).

    blender -b --factory-startup --python glove-blender/render_fingers.py -- --out .cache/film/frames/fingers

Writes open.png (the open hand, its display dark: the page writes the word on
it), rest.png (the same hand without its fingers), <finger>-<level>.png for the
LEVELS steps each finger bends, the CHECKS (whole hands, to compare the page's
own composite with), palm.png and wrist.png (the other side, and the dark
display up close), and hand.json: where the display's corners, the fingertips,
the parts and each finger's bend are, for the page.

A finger's frames are a layer: that finger alone, fading out where it joins the
hand. The other fingers are invisible to the camera, though they still catch and
block the light, and the hand hides whatever curls behind it. So the page can
lay any five bends on rest.png and get the whole hand.
"""

import argparse
import json
import math
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, "chronos-journey-blender", "film"))

import build_ishara as ishara  # noqa: E402
from kit import core  # noqa: E402

LEVELS = 14
SIZE = (1200, 1840)
# How far past the loose grip each finger goes: a finger folded down alone
# bends further than one closing on something.
REACH = {"thumb": 2.1, "index": 1.3, "middle": 1.25, "ring": 1.2, "little": 1.2}
# How much of a finger's pull on the fabric (0 to 1) makes it part of the
# finger's layer: from the first number it fades in, by the second it is all
# there. The hand without fingers keeps what is under the fade, up to KEEP. The
# thumb takes the fabric between it and the index with it (CLAIM), so its share
# starts sooner.
FADE = {"thumb": (0.01, 0.05)}
KEEP = {"thumb": 0.06}
CLAIM = {"thumb": 12.0}
USUAL = {"fade": (0.04, 0.30), "keep": 0.45, "claim": 1.0}
# Where two fingers share the fabric, the one that pulls less fades out over
# this much, so no seam shows. The other is always whole there.
SHARE = 0.2
# A finger's faintest pull, on fabric that is really its neighbour's or the
# hand's, is given to the hand: otherwise that fabric creeps as the finger folds,
# and shows a step where the layers meet.
FAINT = 0.08
# Whole hands to check the composite with, as levels: the hard ones, where
# neighbours fold together.
TOP = LEVELS - 1
CHECKS = {
    "check-thumb": {"thumb": TOP},
    "check-index": {"index": TOP},
    "check-three": {"thumb": TOP, "index": TOP},
    "check-fist": {"thumb": TOP, "index": TOP, "middle": TOP, "ring": TOP, "little": TOP},
    "check-one": {"thumb": TOP, "middle": TOP, "ring": TOP, "little": TOP},
    "check-two": {"middle": TOP, "ring": TOP, "little": TOP},
    "check-half": {"thumb": 4, "index": 6, "middle": 9, "ring": 3, "little": 7},
}


class Layers:
    """Shows the camera one finger, the hand without fingers, or everything."""

    def __init__(self, root):
        self.parts = [o for o in root.children_recursive if o.type == "MESH"]
        glove = bpy.data.objects["Ishara_knit"]
        names = {g.index: g.name.split(".")[0] for g in glove.vertex_groups}
        hand = glove.vertex_groups["hand"]
        pull = {n: glove.data.attributes.new(f"pull_{n}", "FLOAT", "POINT") for n in ishara.FINGERS}
        for v in glove.data.vertices:
            sums = dict.fromkeys(ishara.FINGERS, 0.0)
            for g in v.groups:
                if names[g.group] in sums:
                    sums[names[g.group]] += g.weight
            spare = 0.0
            for g in v.groups:
                total = sums.get(names[g.group], 0.0)
                if total:
                    kept = g.weight * max(0.0, total - FAINT) / (1 - FAINT) / total
                    spare += g.weight - kept
                    g.weight = kept
            if spare:
                hand.add([v.index], spare, "ADD")
            for finger, total in sums.items():
                pull[finger].data[v.index].value = max(0.0, total - FAINT) / (1 - FAINT)
        # Between the fabric and its material: camera rays meet the layer's own
        # rules, every other ray the fabric as it is.
        self.tree = tree = glove.data.materials[0].node_tree
        self.out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
        self.fabric = self.out.inputs["Surface"].links[0].from_socket
        self.added = []

    def _node(self, kind, *inputs, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for i, value in enumerate(inputs):
            if value is None:
                continue
            if isinstance(value, (int, float)):
                node.inputs[i].default_value = value
            else:
                self.tree.links.new(value, node.inputs[i])
        self.added.append(node)
        return node

    def _pull(self, finger):
        return self._node("ShaderNodeAttribute", attribute_name=f"pull_{finger}").outputs["Fac"]

    def show(self, layer):
        for node in self.added:
            self.tree.nodes.remove(node)
        self.added = []
        self.tree.links.new(self.fabric, self.out.inputs["Surface"])
        for part in self.parts:
            part.visible_camera = True
            part.is_holdout = False
            part.visible_shadow = part.visible_diffuse = True
        if layer == "all":
            return
        for part in self.parts:
            finger = part.name.split("_")[-1]
            if part.name == "Ishara_knit":
                continue
            if finger in ishara.FINGERS:
                part.visible_camera = finger == layer
                # What a finger carries leaves no shadow on the bare hand.
                part.visible_shadow = part.visible_diffuse = layer != "rest"
            else:
                part.is_holdout = layer != "rest"
        def claim(finger):
            by = CLAIM.get(finger, USUAL["claim"])
            return self._node("ShaderNodeMath", self._pull(finger), by, operation="MULTIPLY").outputs[0]

        most, far = 0.0, 0.0
        for finger in ishara.FINGERS:
            if finger != layer:
                past = self._node("ShaderNodeMath", self._pull(finger), KEEP.get(finger, USUAL["keep"]), operation="GREATER_THAN").outputs[0]
                most = self._node("ShaderNodeMath", claim(finger), most, operation="MAXIMUM").outputs[0]
                far = self._node("ShaderNodeMath", past, far, operation="MAXIMUM").outputs[0]
        hold = self._node("ShaderNodeHoldout").outputs[0]
        if layer == "rest":
            seen = self._node("ShaderNodeMixShader", far, self.fabric, hold).outputs[0]
        else:
            start, whole = FADE.get(layer, USUAL["fade"])
            fade = self._node(
                "ShaderNodeMapRange", self._pull(layer), start, whole, 0.0, 1.0, interpolation_type="SMOOTHSTEP"
            )
            lead = self._node("ShaderNodeMath", most, claim(layer), operation="SUBTRACT").outputs[0]
            shared = self._node("ShaderNodeMapRange", lead, 0.0, SHARE, 1.0, 0.0, interpolation_type="SMOOTHSTEP")
            fade = self._node("ShaderNodeMath", fade.outputs[0], shared.outputs[0], operation="MULTIPLY")
            seen = self._node("ShaderNodeMixShader", fade.outputs[0], hold, self.fabric).outputs[0]
        camera = self._node("ShaderNodeLightPath").outputs["Is Camera Ray"]
        mixed = self._node("ShaderNodeMixShader", camera, self.fabric, seen).outputs[0]
        self.tree.links.new(mixed, self.out.inputs["Surface"])


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default=",".join(["open", "rest", *ishara.FINGERS, *CHECKS, "palm", "wrist"]))
    parser.add_argument("--levels", default="all")
    parser.add_argument("--lit", action="store_true", help="keep the display's own words")
    parser.add_argument("--samples", type=int, default=160)
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--yaw", type=float, default=-6)
    parser.add_argument("--rise", type=float, default=0.16)
    parser.add_argument("--turn", type=float, default=-3)
    parser.add_argument("--tilt", type=float, default=80)
    parser.add_argument("--distance", type=float, default=2.3)
    parser.add_argument("--lens", type=float, default=116)
    parser.add_argument("--key", type=float, default=340)
    parser.add_argument("--rim", type=float, default=1000)
    parser.add_argument("--fill", type=float, default=90)
    parser.add_argument("--out", default=os.path.join(REPO, ".cache", "film", "frames", "fingers"))
    args = parser.parse_args(argv)

    scene = core.reset()
    w, h = (int(n * args.scale) for n in SIZE)
    core.setup_render(scene, w, h, samples=args.samples, noise=0.02, transparent=True)
    root, rig = ishara.build()
    root.rotation_euler = (
        Matrix.Rotation(math.radians(args.turn), 3, "Y") @ Matrix.Rotation(math.radians(args.tilt), 3, "X")
    ).to_euler()
    layers = Layers(root)
    ishara.pose(rig, 0.0)
    lo, hi = core.bounds(root)
    root.location = (-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, 0.035 - lo.z)
    lo, hi = core.bounds(root)
    size = max(hi.x - lo.x, hi.z - lo.z)
    ishara.clear_screen(core.studio(scene, radius=size * 1.3, key=args.key, rim=args.rim, fill=args.fill))
    # The page writes the display's words, so the render leaves it dark, unless
    # the picture is one to print (--lit).
    for material in [] if args.lit else bpy.data.materials:
        if material.name.lower().startswith("ishara") and material.use_nodes:
            for node in material.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image and "display" in node.image.filepath:
                    for link in list(node.outputs[0].links):
                        socket = link.to_socket
                        material.node_tree.links.remove(link)
                        if socket.type == "RGBA":
                            socket.default_value = (0, 0, 0, 1)
                        elif socket.type == "VALUE":
                            socket.default_value = 0
    camera = core.Camera(scene, lens=85)
    centre = (lo + hi) / 2
    a, d = math.radians(args.yaw), size * args.distance
    eye = (centre.x + d * math.sin(a), centre.y - d * math.cos(a), centre.z + size * args.rise)
    camera.set(eye, centre, lens=args.lens, focus=centre, fstop=11)
    bpy.context.view_layer.update()

    def at(point):
        p = world_to_camera_view(scene, scene.camera, point)
        return [round(p.x, 5), round(1 - p.y, 5)]

    def box_of(names):
        """The box, in the picture, of the parts that follow these fingers."""
        deps = bpy.context.evaluated_depsgraph_get()
        glove = bpy.data.objects["Ishara_knit"]
        groups = {g.index: g.name for g in glove.vertex_groups}
        mesh = glove.evaluated_get(deps).to_mesh()
        pts = []
        for v, base in zip(mesh.vertices, glove.data.vertices):
            if sum(g.weight for g in base.groups if groups[g.group].split(".")[0] in names) > 0.02:
                pts.append(at(glove.matrix_world @ v.co))
        return [min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)]

    # What the page needs to know about the picture.
    display = bpy.data.objects["Ishara_display"]
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = display.evaluated_get(deps).to_mesh()
    glass = [display.matrix_world @ v.co for v in mesh.vertices]

    def quad():
        """The display's four corners in the picture, clockwise from top left.

        The glass is a rounded rectangle, so these are the corners of the
        straight-sided one around it: where its edges would meet.
        """
        points = [at(p) for p in glass]
        w2, h2 = scene.render.resolution_x, scene.render.resolution_y
        px = [(p[0] * w2, p[1] * h2) for p in points]

        def edge(score):
            """The rim's points furthest that way."""
            return sorted(px, key=score)[-9:]

        def line(pts):
            n = len(pts)
            cx, cy = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
            xx = sum((p[0] - cx) ** 2 for p in pts)
            yy = sum((p[1] - cy) ** 2 for p in pts)
            xy = sum((p[0] - cx) * (p[1] - cy) for p in pts)
            t = 0.5 * math.atan2(2 * xy, xx - yy)
            return cx, cy, math.cos(t), math.sin(t)

        def cross(l1, l2):
            x1, y1, a1, b1 = l1
            x2, y2, a2, b2 = l2
            d = a1 * b2 - b1 * a2
            t = ((x2 - x1) * b2 - (y2 - y1) * a2) / d
            return [round((x1 + a1 * t) / w2, 5), round((y1 + b1 * t) / h2, 5)]

        top, bottom = line(edge(lambda p: -p[1])), line(edge(lambda p: p[1]))
        left, right = line(edge(lambda p: -p[0])), line(edge(lambda p: p[0]))
        return [cross(top, left), cross(top, right), cross(bottom, right), cross(bottom, left)]

    facts = {
        "size": [w, h],
        "display": quad(),
        "tips": {n: at(rig.matrix_world @ rig.pose.bones[f"{n}.3"].tail) for n in ishara.FINGERS},
        "roots": {n: at(rig.matrix_world @ rig.pose.bones[f"{n}.1"].head) for n in ishara.FINGERS},
        "parts": {o.name: at(sum((o.matrix_world @ Vector(c) for c in o.bound_box), Vector()) / 8)
                  for o in root.children_recursive if o.type == "MESH"},
        "bend": {n: [round(sum(ishara.REST[n]) + (sum(ishara.CLOSED[n]) - sum(ishara.REST[n])) * REACH[n] * k / (LEVELS - 1))
                     for k in range(LEVELS)] for n in ishara.FINGERS},
        "checks": CHECKS,
        "boxes": {},
    }

    os.makedirs(args.out, exist_ok=True)
    levels = range(LEVELS) if args.levels == "all" else [int(n) for n in args.levels.split(",")]

    def render(name, box=None):
        scene.render.use_border = bool(box)
        scene.render.use_crop_to_border = False
        if box:
            pad = 0.02
            scene.render.border_min_x = max(0, box[0] - pad)
            scene.render.border_max_x = min(1, box[2] + pad)
            scene.render.border_min_y = max(0, 1 - box[3] - pad)
            scene.render.border_max_y = min(1, 1 - box[1] + pad)
        scene.render.filepath = os.path.join(args.out, f"{name}{'-lit' if args.lit else ''}.png")
        bpy.ops.render.render(write_still=True)
        print("[fingers]", name, flush=True)

    for name in args.only.split(","):
        if name == "open":
            ishara.pose(rig, 0.0)
            render("open")
        elif name == "palm":
            # The other side of the hand, same light and lens: the fingertips' pads.
            ishara.pose(rig, 0.0)
            turned, placed = root.rotation_euler.copy(), root.location.copy()
            root.rotation_euler = (Matrix.Rotation(math.pi, 3, "Z") @ root.rotation_euler.to_matrix()).to_euler()
            bpy.context.view_layer.update()
            low, high = core.bounds(root)
            root.location += centre - (low + high) / 2
            bpy.context.view_layer.update()
            facts["pads"] = {
                o.name: at(sum((o.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world @ Vector(c) for c in o.bound_box), Vector()) / 8)
                for o in root.children_recursive if o.type == "MESH" and "pad" in o.name.lower()
            }
            render("palm")
            root.rotation_euler, root.location = turned, placed
            bpy.context.view_layer.update()
        elif name == "wrist":
            # Close on the display, for the page to write large words on.
            ishara.pose(rig, 0.0)
            middle = sum(glass, Vector()) / len(glass)
            was = scene.render.resolution_x, scene.render.resolution_y
            scene.render.resolution_x, scene.render.resolution_y = int(1400 * args.scale), int(1050 * args.scale)
            reach = size * 0.95
            b = math.radians(-9)
            near = (middle.x + reach * math.sin(b), middle.y - reach * math.cos(b), middle.z + size * 0.09)
            camera.set(near, middle, lens=130, focus=middle, fstop=16)
            bpy.context.view_layer.update()
            facts["wrist"] = {"size": [scene.render.resolution_x, scene.render.resolution_y], "display": quad()}
            render("wrist")
            scene.render.resolution_x, scene.render.resolution_y = was
            camera.set(eye, centre, lens=args.lens, focus=centre, fstop=11)
            bpy.context.view_layer.update()
        elif name == "rest":
            ishara.pose(rig, 0.0)
            layers.show("rest")
            render("rest")
            layers.show("all")
        elif name in CHECKS:
            ishara.pose(rig, {f: REACH[f] * k / TOP for f, k in CHECKS[name].items()})
            render(name)
        else:
            boxes = []
            for k in range(LEVELS):
                ishara.pose(rig, {name: REACH[name] * k / TOP})
                boxes.append(box_of([name]))
            box = [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]
            facts["boxes"][name] = [round(v, 5) for v in box]
            layers.show(name)
            for k in levels:
                ishara.pose(rig, {name: REACH[name] * k / TOP})
                render(f"{name}-{k:02d}", box)
            layers.show("all")
    if args.lit:
        return
    # A run of a few pictures keeps what the others found.
    record = os.path.join(args.out, "hand.json")
    if os.path.exists(record):
        with open(record) as f:
            before = json.load(f)
        facts = {**before, **facts, "boxes": {**before["boxes"], **facts["boxes"]}}
    with open(record, "w") as f:
        json.dump(facts, f, indent=1)


main()
