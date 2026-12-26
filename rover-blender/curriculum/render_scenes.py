"""Render the curriculum's ten rover scenes with the lab's own rover.

Blender 5.1 or newer (Cycles, on the graphics card), from the repository root:
  blender --background --python-exit-code 1 --python rover-blender/curriculum/render_scenes.py -- --scale 75
Options: --session N (default: all ten), --frames 24, --frame K (one frame),
--shots 4:23,6:3 (session:frame, several in one start), --preview (the last
frame only), --scale 50 (resolution percentage for drafts), --samples 128.

The rover is $CHRONOS_ROVER_BLEND: the lab's printed parts in their exact shape,
which are not published here (see README.md). Each scene opens it fresh and
changes it only in memory. PNG masters go to .cache/curriculum-rover/frames/NN/,
one finished file at a time: running the same command again continues where it
stopped. encode.mjs turns them into the WebP atlases and posters the site
ships. Everything added around the rover (studio, printer, phone, sonar,
obstacle) is an illustration, and the captions in
src/data/curriculum-journey.js say so. The rover carries an ultrasonic sensor
only: no other sensor is drawn on it.
"""
import argparse
import hashlib
import json
import math
import os
import sys
import time
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
if not os.environ.get("CHRONOS_ROVER_BLEND"):
    sys.exit("Set CHRONOS_ROVER_BLEND to the lab's rover (rover-blender/curriculum/README.md)")
MODEL = Path(os.environ["CHRONOS_ROVER_BLEND"]).expanduser()
parser = argparse.ArgumentParser()
parser.add_argument("--session", type=int, default=0)
parser.add_argument("--frames", type=int, default=24)
parser.add_argument("--frame", type=int, default=-1)
parser.add_argument("--preview", action="store_true")
parser.add_argument("--scale", type=int, default=100)
parser.add_argument("--samples", type=int, default=128)
parser.add_argument("--out", type=Path, default=ROOT / ".cache/curriculum-rover/frames")
parser.add_argument("--validate", action="store_true")
parser.add_argument("--shots", default="", help="session:frame, comma-separated")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
args.out = args.out if args.out.is_absolute() else ROOT / args.out

WHEEL = 0.0325  # our wheels: 65 mm across
WIDTH, HEIGHT = 1600, 1120  # rendered at twice the 800 x 560 the site shows


def srgb(hex_colour):
    """The team palette's sRGB hex, as linear RGB for Blender."""
    out = []
    for i in (0, 2, 4):
        c = int(hex_colour[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


NIGHT = srgb("0b161d")
NIGHT_2 = srgb("132430")
ICE = srgb("e3ecef")
MUTED = srgb("9db0ba")
BLUE = srgb("3c82a2")
CORAL = srgb("ff6f6a")
BRAND = srgb("9c3231")


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def span(t, start, end):
    """0 before start, 1 after end, eased in between."""
    return smooth((t - start) / (end - start))


def lerp(a, b, t):
    return a + (b - a) * t


# Materials -----------------------------------------------------------------


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def material(name, colour, metallic=0.0, roughness=0.4, emission=None, strength=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    b = principled(mat)
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Emission Color"].default_value = (*(emission or colour), 1)
    b.inputs["Emission Strength"].default_value = strength
    return mat


def emissive(name, colour, strength, alpha=1.0):
    """Pure light, for lines, rings and screens. Its strength is node 'Strength'."""
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.name = "Emission"
    em.inputs["Color"].default_value = (*colour, 1)
    em.inputs["Strength"].default_value = min(strength, 2.0)
    if alpha < 1:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.name = "Alpha"
        mix.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    else:
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def set_strength(mat, value):
    mat.node_tree.nodes["Emission"].inputs["Strength"].default_value = min(value, 2.0)


def add_rim(mat, colour):
    """Give a (copied) material a fresnel glow; returns the node that sets it."""
    nt = mat.node_tree
    b = principled(mat)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.45
    value = nt.nodes.new("ShaderNodeValue")
    value.outputs[0].default_value = 0.0
    base = nt.nodes.new("ShaderNodeMath")
    base.operation = "MULTIPLY_ADD"
    base.inputs[1].default_value = 1.0
    base.inputs[2].default_value = 0.25
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(lw.outputs["Facing"], base.inputs[0])
    nt.links.new(base.outputs[0], mul.inputs[0])
    nt.links.new(value.outputs[0], mul.inputs[1])
    b.inputs["Emission Color"].default_value = (*colour, 1)
    nt.links.new(mul.outputs[0], b.inputs["Emission Strength"])
    return value.outputs[0]


def own_materials(objs, tag):
    """Give these meshes their own copies of their materials; return the copies."""
    copies = {}
    for o in objs:
        for i, m in enumerate(o.data.materials):
            if m is None:
                continue
            if m.name not in copies:
                copies[m.name] = m.copy()
                copies[m.name].name = f"{m.name} ({tag})"
            o.data.materials[i] = copies[m.name]
    return list(copies.values())


def sweep(mat, axis, other, glow_colour, glow=18.0, below_is_original=True):
    """Mix a material with `other` across a plane on `axis`; returns its value."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    original = out.inputs["Surface"].links[0].from_socket
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    value = nt.nodes.new("ShaderNodeValue")
    value.outputs[0].default_value = -1.0
    above = nt.nodes.new("ShaderNodeMath")
    above.operation = "GREATER_THAN"
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(geo.outputs["Position"], sep.inputs[0])
    nt.links.new(sep.outputs[axis], above.inputs[0])
    nt.links.new(value.outputs[0], above.inputs[1])
    nt.links.new(above.outputs[0], mix.inputs[0])
    first, second = (original, other) if below_is_original else (other, original)
    nt.links.new(first, mix.inputs[1])
    nt.links.new(second, mix.inputs[2])
    # A bright line where the plane crosses the surface.
    dist = nt.nodes.new("ShaderNodeMath")
    dist.operation = "SUBTRACT"
    absd = nt.nodes.new("ShaderNodeMath")
    absd.operation = "ABSOLUTE"
    line = nt.nodes.new("ShaderNodeMath")
    line.operation = "LESS_THAN"
    line.inputs[1].default_value = 0.0009
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*glow_colour, 1)
    em.inputs["Strength"].default_value = min(glow, 1.5)
    add = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(sep.outputs[axis], dist.inputs[0])
    nt.links.new(value.outputs[0], dist.inputs[1])
    nt.links.new(dist.outputs[0], absd.inputs[0])
    nt.links.new(absd.outputs[0], line.inputs[0])
    nt.links.new(line.outputs[0], add.inputs[0])
    nt.links.new(mix.outputs[0], add.inputs[1])
    nt.links.new(em.outputs[0], add.inputs[2])
    nt.links.new(add.outputs[0], out.inputs["Surface"])
    return value.outputs[0]


def hologram_shader(nt):
    """A dark glass body with blue glowing edges: the rover as a digital model."""
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (0.006, 0.016, 0.026, 1)
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Roughness"].default_value = 0.45
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.3
    power = nt.nodes.new("ShaderNodeMath")
    power.operation = "MULTIPLY_ADD"
    power.inputs[1].default_value = 0.7
    power.inputs[2].default_value = 0.03
    b.inputs["Emission Color"].default_value = (*BLUE, 1)
    nt.links.new(lw.outputs["Fresnel"], power.inputs[0])
    nt.links.new(power.outputs[0], b.inputs["Emission Strength"])
    return b.outputs[0]


# Geometry ------------------------------------------------------------------


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, loc, dims, mat, bevel=0.0008, segments=3):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh))
    obj.scale = dims
    obj.location = loc
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.select_set(False)
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def cylinder(name, loc, radius, depth, mat, verts=64, bevel=0.0006):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=radius, radius2=radius, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location = loc
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def cone(name, loc, r1, r2, depth, mat, verts=48):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r1, radius2=r2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location = loc
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def sphere(name, loc, radius, mat):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=radius)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh))
    obj.location = loc
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def line(name, points, mat, radius=0.00035):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 3
    data.use_fill_caps = True
    spline = data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, co in zip(spline.points, points):
        point.co = (*co, 1)
    data.materials.append(mat)
    obj = link(bpy.data.objects.new(name, data))
    obj.visible_shadow = False
    return obj


FONT = {}


def font():
    if "mono" not in FONT:
        path = Path(r"C:\Windows\Fonts\CascadiaMono.ttf")  # SIL Open Font License
        if not path.exists():
            path = Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf")
        FONT["mono"] = bpy.data.fonts.load(str(path)) if path.exists() else None
    return FONT["mono"]


def text(name, body, size, mats, loc, rot=(0, 0, 0), align="LEFT"):
    data = bpy.data.curves.new(name, "FONT")
    data.body = body
    data.size = size
    data.align_x = align
    data.align_y = "CENTER"
    if font():
        data.font = font()
    for m in mats:
        data.materials.append(m)
    obj = link(bpy.data.objects.new(name, data))
    obj.location = loc
    obj.rotation_euler = rot
    obj.visible_shadow = False
    return obj


def colour_text(obj, body, indices):
    obj.data.body = body
    for i, ch in enumerate(obj.data.body_format):
        ch.material_index = indices[i] if i < len(indices) else 0


# The rover -------------------------------------------------------------------


class Rover:
    def __init__(self):
        bpy.ops.wm.open_mainfile(filepath=str(MODEL))
        FONT.clear()  # opening the file removed the previous scene's font
        self.asset = bpy.data.objects["ROVER_ASSET"]
        self.groups = {o.name: o for o in self.asset.children_recursive if o.get("assembly_component")}
        assert sum(n.startswith(("Wheel_", "Motor_", "MotorMount_")) for n in self.groups) == 12, list(self.groups)
        self.origins = {o: o.location.copy() for o in self.groups.values()}
        self.rotations = {o: o.rotation_euler.copy() for o in self.groups.values()}
        for o in bpy.data.collections["Studio"].objects:
            o.hide_render = True
        self.cover(True)

    def show(self, on, *names):
        for name, group in self.groups.items():
            if name.startswith(names):
                for o in group.children_recursive:
                    o.hide_render = not on

    def cover(self, on):
        """With the cover the sensor's wires run over its roof; without it, over the open electronics."""
        self.show(on, "TopCover", "WiringCovered")
        self.show(not on, "WiringSensor")

    def meshes(self, *names):
        out = []
        for name, group in self.groups.items():
            if not names or name.startswith(names):
                out += [o for o in group.children_recursive if o.type == "MESH"]
        return out

    def show_only(self, *names):
        for name, group in self.groups.items():
            visible = name.startswith(names)
            for o in group.children_recursive:
                if o.type == "MESH":
                    o.hide_render = not visible

    def centre(self, *names):
        pts = [o.matrix_world @ Vector(c) for o in self.meshes(*names) if not o.hide_render for c in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        return (lo + hi) / 2, lo, hi

    def reset(self):
        for o in self.groups.values():
            o.location = self.origins[o]
            o.rotation_euler = self.rotations[o]
        self.asset.location = (0, 0, 0)
        self.asset.rotation_euler = (0, 0, 0)

    def spin_wheels(self, angles):
        for name, o in self.groups.items():
            if name.startswith("Wheel_"):
                side = name.split("_")[1]
                o.rotation_euler.x = self.rotations[o].x + angles.get(side, 0.0)


# The studio ------------------------------------------------------------------


def studio(floor=True, grid=False, floor_radius=0.5):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"  # OptiX needs 3 GB of memory to compile the bevel shader
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "CUDA"
    c = scene.cycles
    c.device = "GPU"
    c.samples = args.samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.015
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_use_gpu = True
    c.max_bounces = 6
    c.transparent_max_bounces = 16
    c.caustics_reflective = c.caustics_refractive = False
    scene.render.use_persistent_data = False
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.resolution_percentage = args.scale
    scene.render.film_transparent = True
    scene.render.use_motion_blur = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except TypeError:
        pass
    scene.view_settings.exposure = 0.12

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.55, 0.72, 0.9, 1)
    bg.inputs["Strength"].default_value = 0.10

    def area(name, loc, size, energy, colour, target=(0, 0, 0.04), shape="RECTANGLE", size_y=None):
        light = bpy.data.lights.new(name, "AREA")
        light.shape = shape
        light.size = size
        light.size_y = size_y or size
        light.energy = energy
        light.color = colour
        obj = link(bpy.data.objects.new(name, light))
        obj.location = loc
        aim(obj, target)
        return obj

    # A black rover on an almost black page: shape it with reflections, not with
    # colour. Long softboxes draw bright edges on the black plastic, and a pool
    # of light on the floor sets the tyres off. Lamps straight behind the rover
    # would mirror in its roof and wash the red lines out: the two rims stand to
    # the sides, low, where only edges, slopes and tyres catch them.
    lights = {
        "key": area("Key softbox", (-0.35, -0.95, 0.85), 0.6, 44, (1.0, 0.98, 0.95)),
        "top": area("Overhead softbox", (0.15, 0.05, 1.2), 1.2, 12, (0.95, 0.98, 1.0), size_y=0.6),
        "fill": area("Fill card", (0.95, -0.45, 0.50), 0.7, 20, (0.95, 0.98, 1.0), size_y=0.5),
        "rim": area("Blue rim", (0.85, 0.80, 0.22), 1.0, 40, (0.72, 0.87, 1.0), size_y=0.4),
        "accent": area("Cool rim", (-0.95, 0.25, 0.22), 0.8, 26, (0.80, 0.90, 1.0), size_y=0.3),
    }

    if floor:
        mesh = bpy.data.meshes.new("Studio floor")
        receivers = bpy.data.collections.new("Rim light receivers")
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=2.0)
        bm.to_mesh(mesh)
        bm.free()
        obj = link(bpy.data.objects.new("Studio floor", mesh))
        mat = bpy.data.materials.new("Studio floor")
        if mat.node_tree is None:
            mat.use_nodes = True
        nt = mat.node_tree
        b = principled(mat)
        b.inputs["Base Color"].default_value = (*[c * 0.9 for c in NIGHT], 1)
        b.inputs["Roughness"].default_value = 0.4
        b.inputs["Specular IOR Level"].default_value = 0.16
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 140.0
        noise.inputs["Detail"].default_value = 6.0
        rough = nt.nodes.new("ShaderNodeMapRange")
        rough.inputs["To Min"].default_value = 0.34
        rough.inputs["To Max"].default_value = 0.58
        nt.links.new(noise.outputs["Fac"], rough.inputs["Value"])
        nt.links.new(rough.outputs["Result"], b.inputs["Roughness"])
        # Fade to nothing: the page's own background takes over seamlessly.
        tex = nt.nodes.new("ShaderNodeTexCoord")
        length = nt.nodes.new("ShaderNodeVectorMath")
        length.operation = "LENGTH"
        fade = nt.nodes.new("ShaderNodeMapRange")
        fade.interpolation_type = "SMOOTHSTEP"
        fade.inputs["From Min"].default_value = floor_radius * 0.12
        fade.inputs["From Max"].default_value = floor_radius
        fade.inputs["To Min"].default_value = 1.0
        fade.inputs["To Max"].default_value = 0.0
        nt.links.new(tex.outputs["Object"], length.inputs[0])
        nt.links.new(length.outputs["Value"], fade.inputs["Value"])
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        shader = b.outputs[0]
        if grid:
            shader = grid_emission(nt, shader, fade)
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(fade.outputs["Result"], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(shader, mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
        mesh.materials.append(mat)
        receivers.objects.link(obj)
        receivers.collection_objects[0].light_linking.link_state = "EXCLUDE"
        for name in ("rim", "accent"):
            lights[name].light_linking.receiver_collection = receivers
        lights["floor"] = obj
    return lights


def grid_emission(nt, shader, fade):
    """A technical drawing grid, 1 cm minor and 5 cm major, glowing faintly."""
    tex = nt.nodes.new("ShaderNodeTexCoord")
    total = None
    for spacing, width, strength in ((0.01, 0.03, 0.12), (0.05, 0.016, 0.38)):
        scale = nt.nodes.new("ShaderNodeVectorMath")
        scale.operation = "SCALE"
        scale.inputs["Scale"].default_value = 1 / spacing
        frac = nt.nodes.new("ShaderNodeVectorMath")
        frac.operation = "FRACTION"
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tex.outputs["Object"], scale.inputs[0])
        nt.links.new(scale.outputs[0], frac.inputs[0])
        nt.links.new(frac.outputs[0], sep.inputs[0])
        lines = None
        for axis in ("X", "Y"):
            # distance to the nearest grid line, in cells
            sub = nt.nodes.new("ShaderNodeMath")
            sub.operation = "SUBTRACT"
            sub.inputs[1].default_value = 0.5
            nt.links.new(sep.outputs[axis], sub.inputs[0])
            ab = nt.nodes.new("ShaderNodeMath")
            ab.operation = "ABSOLUTE"
            nt.links.new(sub.outputs[0], ab.inputs[0])
            edge = nt.nodes.new("ShaderNodeMath")
            edge.operation = "GREATER_THAN"
            edge.inputs[1].default_value = 0.5 - width
            nt.links.new(ab.outputs[0], edge.inputs[0])
            if lines is None:
                lines = edge
            else:
                mx = nt.nodes.new("ShaderNodeMath")
                mx.operation = "MAXIMUM"
                nt.links.new(lines.outputs[0], mx.inputs[0])
                nt.links.new(edge.outputs[0], mx.inputs[1])
                lines = mx
        weighted = nt.nodes.new("ShaderNodeMath")
        weighted.operation = "MULTIPLY"
        weighted.inputs[1].default_value = strength
        nt.links.new(lines.outputs[0], weighted.inputs[0])
        if total is None:
            total = weighted
        else:
            mx = nt.nodes.new("ShaderNodeMath")
            mx.operation = "MAXIMUM"
            nt.links.new(total.outputs[0], mx.inputs[0])
            nt.links.new(weighted.outputs[0], mx.inputs[1])
            total = mx
    faded = nt.nodes.new("ShaderNodeMath")
    faded.operation = "MULTIPLY"
    faded.inputs[1].default_value = 1.0
    nt.links.new(total.outputs[0], faded.inputs[0])
    edge = nt.nodes.new("ShaderNodeMath")
    edge.operation = "MULTIPLY"
    nt.links.new(faded.outputs[0], edge.inputs[0])
    nt.links.new(fade.outputs["Result"], edge.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*BLUE, 1)
    nt.links.new(edge.outputs[0], em.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(shader, add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    return add.outputs[0]


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


class Camera:
    def __init__(self, lens=85, fstop=8.0):
        data = bpy.data.cameras.new("Curriculum camera")
        data.lens = lens
        data.sensor_width = 36
        # Keep small electronics and fabrication details legible. Blurring a
        # dithered transparent floor also creates distracting bokeh artefacts.
        data.dof.use_dof = False
        data.dof.aperture_fstop = fstop
        data.clip_start = 0.01
        self.obj = link(bpy.data.objects.new("Curriculum camera", data))
        bpy.context.scene.camera = self.obj

    def place(self, target, dist, azimuth, pitch, focus=None):
        a, p = math.radians(azimuth), math.radians(pitch)
        target = Vector(target)
        self.obj.location = target + dist * Vector((math.cos(p) * math.cos(a), math.cos(p) * math.sin(a), math.sin(p)))
        aim(self.obj, target)
        self.obj.data.dof.focus_distance = (Vector(focus or target) - self.obj.location).length


# Scenes ----------------------------------------------------------------------
# Each builds its set around the rover and returns animate(t), t from 0 to 1.
# The last frame is the poster: every scene ends on a composed, resting image.


def scene_01(rover):
    """Programming: the rover as a digital model, then code makes it real."""
    lights = studio(grid=False)
    lights["accent"].data.energy = 30
    cam = Camera(lens=75, fstop=12)
    mats = own_materials(rover.meshes(), "digital")
    sweeps = [sweep(m, "Z", hologram_shader(m.node_tree), ICE, glow=24) for m in mats]
    # The code: one line per phase, typed in turn, syntax-coloured.
    panel_mat = material("Matte programming study", [c * 0.9 for c in NIGHT], 0.0, 0.85)
    principled(panel_mat).inputs["Specular IOR Level"].default_value = 0.0
    panel_mat.diffuse_color = (0, 0, 0, 1)
    edge = emissive("Code panel edge", BLUE, 2.2)
    origin = Vector((-0.1, 0.15, 0.142))
    yaw = math.radians(40)
    rot = (math.radians(90), 0, yaw)
    panel = box("Code panel", (0, 0, 0), (0.25, 0.004, 0.125), panel_mat, bevel=0.002)
    frame = box("Code panel edge", (0, 0, 0), (0.2525, 0.0025, 0.1275), edge, bevel=0.002)
    frame.hide_render = True
    for o in (panel, frame):
        o.rotation_euler = (0, 0, yaw)
        o.location = origin
        o.visible_shadow = False
    bright = [
        emissive("Code text", ICE, 5.0),
        emissive("Code keyword", CORAL, 6.0),
        emissive("Code value", (0.35, 0.72, 0.9), 6.0),
        emissive("Code muted", MUTED, 2.0),
    ]
    dim = [emissive(f"{m.name} dim", m.node_tree.nodes["Emission"].inputs["Color"].default_value[:3], 0.9) for m in bright]
    code = [
        ("int speed = 120;", "1100000000222220"),
        ("if (clear) drive(speed);", "110000000000000000000000"),
        ("while (running) sense();", "111110000000000000000000"),
        ("void drive(int speed);", "11110000000111000000000"),
    ]
    lines = []
    normal = Vector((math.sin(yaw), -math.cos(yaw), 0)) * -0.0026
    right = Vector((math.cos(yaw), math.sin(yaw), 0))
    for i in range(4):
        loc = origin + normal * -1 + right * -0.105 + Vector((0, 0, 0.038 - i * 0.026))
        num = text(f"Line number {i}", f"0{i + 1}", 0.0105, [bright[3]], loc, rot)
        body = text(f"Code line {i}", "", 0.0118, bright + dim, loc + right * 0.022, rot)
        lines.append((num, body))
    cursor = box("Cursor", (0, 0, 0), (0.0065, 0.0012, 0.0118), bright[1], bevel=0)
    cursor.rotation_euler = (0, 0, yaw)

    def animate(t):
        cam.place((-0.02, 0.02, 0.092), 1.26 - 0.08 * smooth(t), -52 + 8 * smooth(t), 19)
        phase = min(3, int(t * 4))
        for i, (num, body) in enumerate(lines):
            source, colours = code[i]
            typed = span(t, i * 0.25, i * 0.25 + 0.17)
            n = len(source) if t >= 0.999 else int(round(len(source) * typed))
            active = i == phase
            colour_text(body, source[:n], [int(c) + (0 if active or t > 0.98 else 4) for c in colours[:n]])
            num.hide_render = n == 0
        source = code[phase][0]
        typed = span(t, phase * 0.25, phase * 0.25 + 0.17)
        n = int(round(len(source) * typed))
        _, body = lines[phase]
        cursor.location = body.location + right * (n * 0.0118 * 0.4 + 0.004)
        cursor.hide_render = t > 0.98
        # Functions organise behaviour: a scan line turns the model into the real rover.
        z = -0.01 + 0.135 * span(t, 0.76, 0.985)
        for value in sweeps:
            value.default_value = z

    return animate


def feature_edges(name, objs, mat, angle=25, radius=0.00013):
    """The edges a drawing would show, where two faces meet at an angle, as thin lines."""
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 1
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.000005)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(angle):
                spline = data.splines.new("POLY")
                spline.points.add(1)
                for point, vert in zip(spline.points, e.verts):
                    point.co = (*(o.matrix_world @ vert.co), 1)
        bm.free()
    data.materials.append(mat)
    obj = link(bpy.data.objects.new(name, data))
    obj.visible_shadow = False
    return obj


def scene_02(rover):
    """CAD: the actual chassis, from engineering edges to a solid design."""
    rover.show_only("Chassis")
    lights = studio(grid=True, floor_radius=0.45)
    cam = Camera(lens=80, fstop=10)
    chassis = rover.meshes("Chassis")
    centre, lo, hi = rover.centre("Chassis")
    wire = emissive("Engineering edges", (0.55, 0.85, 1.0), 3.5)
    drawing = feature_edges("Chassis engineering edges", chassis, wire)
    mats = own_materials(chassis, "cad")
    nothing = []
    for m in mats:
        tr = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
        nothing.append(sweep(m, "X", tr.outputs[0], (0.55, 0.85, 1.0), glow=30))
    # Dimension lines with the model's true sizes.
    ink = emissive("Dimension ink", ICE, 2.6)
    label = emissive("Dimension label", ICE, 3.2)
    width = round((hi.x - lo.x) * 1000)
    length = round((hi.y - lo.y) * 1000)
    yd, xd, z = lo.y - 0.03, hi.x + 0.03, 0.0006
    dims = [
        line("Width dimension", [(lo.x, yd, z), (hi.x, yd, z)], ink, 0.00028),
        line("Width extension L", [(lo.x, lo.y - 0.004, z), (lo.x, yd - 0.006, z)], ink, 0.0002),
        line("Width extension R", [(hi.x, lo.y - 0.004, z), (hi.x, yd - 0.006, z)], ink, 0.0002),
        line("Length dimension", [(xd, lo.y, z), (xd, hi.y, z)], ink, 0.00028),
        line("Length extension F", [(hi.x + 0.004, lo.y, z), (xd + 0.006, lo.y, z)], ink, 0.0002),
        line("Length extension B", [(hi.x + 0.004, hi.y, z), (xd + 0.006, hi.y, z)], ink, 0.0002),
    ]
    labels = [
        text("Width label", f"{width} mm", 0.0135, [label], ((lo.x + hi.x) / 2, yd - 0.013, z), (0, 0, 0), "CENTER"),
        text("Length label", f"{length} mm", 0.0135, [label], (xd + 0.013, (lo.y + hi.y) / 2, z), (0, 0, math.radians(90)), "CENTER"),
    ]

    def animate(t):
        cam.place((0.014, -0.026, 0.02), 0.80, -58 + 10 * smooth(t), 38 - 6 * smooth(t))
        draw = span(t, 0.0, 0.22)
        for d in dims:
            d.data.bevel_factor_end = max(0.001, draw)
        for lab in labels:
            lab.hide_render = draw < 0.9
        # Locate the mounting holes: the drawing pulses brighter.
        pulse = 1 + 1.6 * math.sin(math.pi * span(t, 0.25, 0.5))
        set_strength(wire, 3.5 * pulse * (1 - 0.85 * span(t, 0.86, 1.0)))
        x = lo.x - 0.01 + (hi.x - lo.x + 0.02) * span(t, 0.5, 0.86)
        for value in nothing:
            value.default_value = x

    return animate


def scene_03(rover):
    """3D printing: an illustrative FDM build of the rover's own chassis."""
    rover.show_only("Chassis")
    part = rover.meshes("Chassis")
    lights = studio(floor_radius=0.55)
    cam = Camera(lens=85, fstop=6.3)
    centre, lo, hi = rover.centre("Chassis")
    bed_top = 0.03
    # Deck down on the bed, as the part would be printed: turn it over (about Y).
    lift = bed_top + hi.z
    lo_z, hi_z = bed_top, bed_top + (hi.z - lo.z)

    def place_part():
        rover.asset.rotation_euler = (0, math.pi, 0)
        rover.asset.location = (0, 0, lift)

    place_part()
    # The model's own printed plastic, with a glowing, freshly laid layer.
    hots = []
    for m in own_materials(part, "printing"):
        nt = m.node_tree
        b = principled(m)
        coord = nt.nodes.new("ShaderNodeNewGeometry")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(coord.outputs["Position"], sep.inputs[0])
        hot = nt.nodes.new("ShaderNodeValue")
        near = nt.nodes.new("ShaderNodeMath")
        near.operation = "SUBTRACT"
        glow = nt.nodes.new("ShaderNodeMapRange")
        glow.inputs["From Min"].default_value = -0.0014
        glow.inputs["From Max"].default_value = 0.0
        glow.inputs["To Max"].default_value = 0.5
        nt.links.new(sep.outputs["Z"], near.inputs[0])
        nt.links.new(hot.outputs[0], near.inputs[1])
        nt.links.new(near.outputs[0], glow.inputs["Value"])
        b.inputs["Emission Color"].default_value = (1.0, 0.36, 0.12, 1)
        nt.links.new(glow.outputs["Result"], b.inputs["Emission Strength"])
        hots.append(hot)
    # What is printed so far: the part, cut at the current layer and closed there.
    whole = {}
    for o in part:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.000005)
        whole[o] = bm

    def print_up_to(layer):
        bpy.context.view_layer.update()
        for o, source in whole.items():
            bm = source.copy()
            to_local = o.matrix_world.inverted()
            up = (to_local.to_3x3() @ Vector((0, 0, 1))).normalized()
            cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7,
                                         plane_co=to_local @ Vector((0, 0, layer)), plane_no=up, clear_outer=True)
            rim = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            if rim:
                bmesh.ops.triangle_fill(bm, use_beauty=True, edges=rim, normal=up)
            bm.to_mesh(o.data)
            bm.free()

    # The printer: a textured spring-steel sheet on its carrier, a V-slot gantry
    # and a hotend (brass nozzle, heater block in a silicone sock, heat break,
    # finned heatsink and fan), moving as one assembly.
    pei = material("Textured PEI sheet", (0.16, 0.095, 0.035), 0.55, 0.5)
    pn = pei.node_tree
    noise = pn.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1400
    noise.inputs["Detail"].default_value = 4
    speck = pn.nodes.new("ShaderNodeMapRange")
    speck.inputs["To Min"].default_value = 0.7
    speck.inputs["To Max"].default_value = 1.25
    tint = pn.nodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0
    tint.inputs["A"].default_value = (0.16, 0.095, 0.035, 1)
    pbump = pn.nodes.new("ShaderNodeBump")
    pbump.inputs["Strength"].default_value = 0.5
    pbump.inputs["Distance"].default_value = 0.00008
    pn.links.new(noise.outputs["Fac"], speck.inputs["Value"])
    pn.links.new(speck.outputs["Result"], tint.inputs["B"])
    pn.links.new(tint.outputs["Result"], principled(pei).inputs["Base Color"])
    pn.links.new(noise.outputs["Fac"], pbump.inputs["Height"])
    pn.links.new(pbump.outputs["Normal"], principled(pei).inputs["Normal"])
    alu = material("Machined aluminium", (0.6, 0.63, 0.66), 1.0, 0.28)
    anodised = material("Black anodised aluminium", (0.02, 0.025, 0.03), 0.9, 0.35)
    black = material("Black polymer", (0.01, 0.013, 0.016), 0.0, 0.5)
    brass = material("Brass nozzle", (0.8, 0.55, 0.22), 1.0, 0.22)
    steel = material("Dark steel", (0.12, 0.13, 0.14), 1.0, 0.35)
    sock = material("Silicone sock", BRAND, 0.0, 0.62)
    box("Bed carrier", (0, 0, bed_top - 0.012), (0.29, 0.3, 0.016), anodised, bevel=0.002)
    box("PEI sheet", (0, 0, bed_top - 0.0018), (0.27, 0.28, 0.0036), pei, bevel=0.0012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cylinder("Bed knob", (sx * 0.13, sy * 0.135, bed_top - 0.026), 0.009, 0.012, black)
    head = link(bpy.data.objects.new("Hotend", None))
    parts = [
        cone("Nozzle tip", (0, 0, 0.002), 0.0006, 0.0032, 0.004, brass),
        cylinder("Nozzle hex", (0, 0, 0.0055), 0.0042, 0.003, brass, verts=6, bevel=0.0003),
        box("Heater block", (0.002, 0, 0.0118), (0.018, 0.014, 0.0098), alu, bevel=0.0006),
        box("Silicone sock", (0.002, 0, 0.0118), (0.0196, 0.0156, 0.0104), sock, bevel=0.0018),
        cylinder("Heat break", (0, 0, 0.0195), 0.0016, 0.005, steel, verts=24),
        cylinder("Heatsink core", (0, 0, 0.032), 0.0042, 0.02, alu, verts=32),
        box("Fan shroud", (0, -0.0155, 0.031), (0.03, 0.009, 0.03), black, bevel=0.003),
        box("Carriage plate", (0, 0.013, 0.044), (0.046, 0.006, 0.054), anodised, bevel=0.0015),
        box("Part cooling duct", (0, -0.012, 0.012), (0.02, 0.012, 0.008), black, bevel=0.002),
    ]
    parts += [cylinder(f"Heatsink fin {i}", (0, 0, 0.0235 + i * 0.0021), 0.0115, 0.0009, alu, verts=48, bevel=0.0002) for i in range(9)]
    fan = cylinder("Fan", (0, -0.0205, 0.031), 0.0115, 0.0016, steel, verts=48)
    fan.rotation_euler = (math.radians(90), 0, 0)
    hub = cylinder("Fan hub", (0, -0.0214, 0.031), 0.0042, 0.0012, black, verts=32)
    hub.rotation_euler = (math.radians(90), 0, 0)
    parts += [fan, hub]
    for sx in (-1, 1):
        for sz in (-1, 1):
            bolt = cylinder("Carriage bolt", (sx * 0.017, 0.0098, 0.044 + sz * 0.021), 0.0018, 0.0012, steel, verts=6)
            bolt.rotation_euler = (math.radians(90), 0, 0)
            parts.append(bolt)
    for p in parts:
        p.parent = head
    beam = link(bpy.data.objects.new("Gantry", None))
    beam_parts = [box("Gantry beam", (0, 0, 0), (0.44, 0.02, 0.02), alu, bevel=0.001)]
    for dz in (-0.0101, 0.0101):
        beam_parts.append(box("V-slot groove", (0, 0, dz), (0.441, 0.006, 0.0022), steel, bevel=0))
    for dy in (-0.0101, 0.0101):
        beam_parts.append(box("V-slot groove", (0, dy, 0), (0.441, 0.0022, 0.006), steel, bevel=0))
    for p in beam_parts:
        p.parent = beam
    hw, hl = (hi.x - lo.x) / 2 - 0.003, (hi.y - lo.y) / 2 - 0.003
    perimeter = 4 * (hw + hl)

    def path(s):
        d = (s % 1.0) * perimeter
        for (x0, y0), (dx, dy), length in (
            ((-hw, -hl), (1, 0), 2 * hw),
            ((hw, -hl), (0, 1), 2 * hl),
            ((hw, hl), (-1, 0), 2 * hw),
            ((-hw, hl), (0, -1), 2 * hl),
        ):
            if d <= length:
                return x0 + dx * d, centre.y + y0 + dy * d
            d -= length
        return -hw, centre.y - hl

    def animate(t):
        place_part()
        grow = span(t, 0.02, 0.9)
        layer = lo_z + (hi_z - lo_z + 0.0006) * grow
        print_up_to(layer)
        for hot in hots:
            hot.outputs[0].default_value = layer if t < 0.9 else 10.0
        x, y = path(t * 9.0)
        park = span(t, 0.9, 1.0)
        x, y = lerp(x, -0.03, park), lerp(y, 0.02, park)
        tip = layer + 0.0004 + 0.045 * park
        head.location = (x, y, tip)
        beam.location = (0, y + 0.034, tip + 0.052)
        focus = Vector((x, y, layer))
        cam.place((0.0, -0.01, bed_top + 0.022), 0.98, -38 + 6 * smooth(t), 25, focus=focus.lerp(Vector((0, 0, bed_top + 0.01)), park))

    return animate


def scene_04(rover):
    """Electronics: battery, controller, motor driver and wiring, in turn."""
    order = ["BatteryPack", "ESP32_Controller", "FourChannel_Driver", "WiringHarness"]
    on_plate = ("UpperPlate", "Breadboard", "Regulator", "ESP32_Controller")
    rover.show_only("Chassis", "SensorMount", "UltrasonicSensor", "WiringSensor", "Clip", *on_plate, *order)
    studio(floor_radius=0.45)
    cam = Camera(lens=85, fstop=5.6)
    wires = own_materials(rover.meshes("WiringHarness", "WiringSensor"), "wires")
    rims = {}
    for name in order:
        mats = wires if name.startswith("Wiring") else own_materials(rover.meshes(name), name)
        rims[name] = [add_rim(m, CORAL) for m in mats]
    clear = []
    for m in wires:
        tr = m.node_tree.nodes.new("ShaderNodeBsdfTransparent")
        clear.append(sweep(m, "Z", tr.outputs[0], CORAL, glow=1.0))
    centres = [rover.centre(name)[0] for name in order]

    def animate(t):
        # Without motors and wheels the chassis stands on its brackets.
        rover.asset.location.z = -0.018
        # Our battery sits under the upper plate: the plate, with all it carries, comes down onto it.
        lift = 0.048 * (1 - span(t, 0.14, 0.28))
        # Then the clips come up from below through the chassis, and their pins go in from above.
        rover.groups["Clips__Assembly"].location.z -= 0.040 * (1 - span(t, 0.26, 0.34))
        rover.groups["ClipPins__Assembly"].location.z += 0.045 * (1 - span(t, 0.32, 0.40))
        rover.show(t > 0.26, "Clips")
        rover.show(t > 0.32, "ClipPins")
        for name, group in rover.groups.items():
            if name.startswith(on_plate):
                group.location.z += lift
        for value in clear:
            value.default_value = 0.0 + 0.11 * span(t, 0.70, 0.88)
        phase = min(3, int(t * 4))
        local = t * 4 - phase
        for i, name in enumerate(order):
            on = 1.0 if i == phase else 0.0
            if i == phase:
                on = 0.35 + 0.65 * math.sin(math.pi * min(1, local * 1.4)) ** 2 if t < 0.97 else 0.0
            for r in rims[name]:
                r.default_value = GLOW * on
        prev = centres[max(0, phase - 1)]
        focus = prev.lerp(centres[phase], smooth(local * 2))
        cam.place((0.004, -0.014, 0.043), 0.86 - 0.22 * smooth(t), -62 + 10 * smooth(t), 36, focus=focus)

    return animate


GLOW = 0.4  # the coral light on the part a session talks about


def chevron(name, loc, angle, mat, size=0.018):
    s = size
    pts = [(-s, -s * 0.6, 0), (0, s * 0.4, 0), (s, -s * 0.6, 0)]
    obj = line(name, pts, mat, 0.0016)
    obj.scale = (1, 1, 0.12)
    obj.location = loc
    obj.rotation_euler = (0, 0, angle)
    return obj


def scene_05(rover):
    """Drive commands: forward, reverse, a differential turn, a lower speed."""
    lights = studio(floor_radius=0.55)
    lights["accent"].data.energy = 4  # from this side it would mirror in the roof
    cam = Camera(lens=75, fstop=8)
    ahead = [emissive(f"Ahead chevron {i}", CORAL, 0.0) for i in range(3)]
    behind = [emissive(f"Behind chevron {i}", CORAL, 0.0) for i in range(3)]
    turn = emissive("Turn arc", CORAL, 0.0)
    slow = emissive("Slow chevrons", (0.4, 0.75, 0.95), 0.0)
    for i in range(3):
        chevron(f"Ahead {i}", (0, -0.16 - i * 0.04, 0.0008), math.pi, ahead[i])
        chevron(f"Behind {i}", (0, 0.15 + i * 0.04, 0.0008), 0, behind[i])
    arc = [(0.19 * math.sin(a), 0.19 * -math.cos(a), 0.0008) for a in [math.radians(d) for d in range(-50, 51, 4)]]
    arc_obj = line("Turn arc", arc, turn, 0.0016)
    arc_obj.scale = (1, 1, 0.12)
    head = chevron("Turn arrowhead", arc[-1], math.radians(40) + math.pi, turn)
    slow_marks = [chevron(f"Slow {i}", (0, -0.17 - i * 0.07, 0.0008), math.pi, slow, 0.014) for i in range(2)]

    def animate(t):
        phase = min(3, int(t * 4))
        local = t * 4 - phase
        y = -0.03 * span(t, 0.0, 0.25) + 0.03 * span(t, 0.25, 0.5) - 0.012 * span(t, 0.75, 1.0)
        yaw = 0.32 * span(t, 0.5, 0.75)
        rover.asset.location = (0, y, 0)
        rover.asset.rotation_euler = (0, 0, yaw)
        roll = 4.0 * span(t, 0.0, 0.25) - 4.0 * span(t, 0.25, 0.5)
        diff = 2.5 * span(t, 0.5, 0.75)
        slow_roll = 1.2 * span(t, 0.75, 1.0)
        rover.spin_wheels({
            "FL": -roll + diff - slow_roll, "RL": -roll + diff - slow_roll,
            "FR": -roll - diff - slow_roll, "RR": -roll - diff - slow_roll,
        })
        for i in range(3):
            wave = max(0.0, math.sin(math.pi * min(1, max(0, local * 1.6 - i * 0.25))))
            set_strength(ahead[i], max(0.25, 9 * wave) if phase == 0 else 0.25)
            set_strength(behind[i], max(0.25, 9 * wave) if phase == 1 else 0.25)
        set_strength(turn, max(0.25, 8 * math.sin(math.pi * min(1, local * 1.3))) if phase == 2 else 0.25)
        set_strength(slow, 4.5 if phase == 3 else 0.0)
        for m in slow_marks:
            m.hide_render = phase != 3
        cam.place((0.0, -0.05, 0.045), 1.0, -36 + 6 * smooth(t), 22)

    return animate


def scene_06(rover):
    """Assembly: motors, their screws and the wheels move onto the chassis."""
    # Our brackets are printed with the chassis: it comes down over the motors, then the screws and wheels follow.
    rover.show_only("Chassis", "MotorMount", "Motor_", "Wheel_")
    studio(floor_radius=0.55)
    cam = Camera(lens=70, fstop=9)
    guide = emissive("Assembly guide", (0.45, 0.8, 1.0), 2.4, alpha=0.9)
    guides = {}
    for name, group in rover.groups.items():
        if name.startswith("Wheel_"):
            c = rover.centre(name)[0]
            side = -1 if "_FL" in name or "_RL" in name else 1
            pts = [(c.x - side * 0.012 + side * 0.0035 * i, c.y, c.z) for i in range(0, 32)]
            guides[name] = line(f"Guide {name}", pts, guide, 0.0003)

    def animate(t):
        seat, screw, wheel = span(t, 0.0, 0.40), span(t, 0.30, 0.62), span(t, 0.52, 0.94)
        for name, o in rover.groups.items():
            side = -1 if "_FL" in name or "_RL" in name else 1
            if name.startswith("Chassis"):
                o.location.z += 0.058 * (1 - seat)
            elif name.startswith("Motor_"):
                o.location.x += side * 0.016 * (1 - seat)
            elif name.startswith("MotorMount"):
                o.location.x += side * 0.052 * (1 - screw)
            elif name.startswith("Wheel_"):
                o.location.x += side * 0.092 * (1 - wheel)
            if name in guides:
                guides[name].hide_render = wheel > 0.98
                guides[name].data.bevel_factor_end = max(0.01, 1 - wheel)
        # Let the wheels approach before tightening the camera.
        cam.place((0.0, -0.005, 0.045), 1.04 - 0.24 * span(t, 0.35, 1.0), -58 + 8 * smooth(t), 24)

    return animate


def sonar(count, colour, name):
    """Wavefronts as the classic ))) : an arc in the vertical plane, per ring."""
    rings = []
    for i in range(count):
        data = bpy.data.curves.new(f"{name} {i}", "CURVE")
        data.dimensions = "3D"
        data.bevel_resolution = 2
        data.use_fill_caps = True
        for _ in (0,):
            pts = [(0.0, -math.cos(math.radians(ph)), math.sin(math.radians(ph))) for ph in range(-32, 33, 2)]
            spline = data.splines.new("POLY")
            spline.points.add(len(pts) - 1)
            for point, co in zip(spline.points, pts):
                point.co = (*co, 1)
        mat = emissive(f"{name} {i}", colour, 6.0, alpha=0.99)
        data.materials.append(mat)
        obj = link(bpy.data.objects.new(f"{name} {i}", data))
        obj.visible_shadow = False
        rings.append((obj, mat))
    return rings


def place_rings(rings, origin, u, reach, strength=1.0, direction=-1):
    for i, (ring, mat) in enumerate(rings):
        r = ((u + i / len(rings)) % 1.0) * reach
        visible = u > 0 and strength > 0 and r > 0.012
        ring.hide_render = not visible
        if not visible:
            continue
        ring.location = origin
        ring.scale = (r, r, r)
        ring.rotation_euler = (0, 0, 0 if direction < 0 else math.pi)
        ring.data.bevel_depth = 0.00042 / r
        k = strength * (1 - r / reach) ** 1.2
        set_strength(mat, 9.0 * k)
        mat.node_tree.nodes["Alpha"].inputs[0].default_value = min(1.0, 1.4 * k)


def scene_07(rover):
    """Sensors: the fitted ultrasonic sensor, its wiring, a distance reading."""
    studio(floor_radius=0.5)
    cam = Camera(lens=85, fstop=5.6)
    sensor_rims = [add_rim(m, CORAL) for m in own_materials(rover.meshes("UltrasonicSensor"), "sensor")]
    link_rims = [add_rim(m, BLUE) for m in own_materials(rover.meshes("ESP32_Controller", "WiringHarness"), "link")]
    sensor, s_lo, s_hi = rover.centre("UltrasonicSensor")
    whole = rover.centre()[0]
    rings = sonar(5, (0.45, 0.8, 1.0), "Sonar wavefront")
    origin = Vector((sensor.x, s_lo.y - 0.002, sensor.z))

    def animate(t):
        phase = min(3, int(t * 4))
        for r in sensor_rims:
            r.default_value = 0.6 * (1 - span(t, 0.45, 0.6)) if t < 0.6 else 0.0
        for r in link_rims:
            r.default_value = 2.2 * math.sin(math.pi * span(t, 0.22, 0.52))
        u = max(0.0, (t - 0.5) * 2.2)
        place_rings(rings, origin, u, 0.2, 1.0 if t > 0.5 else 0)
        pull = smooth(t)
        target = sensor.lerp(whole, pull)
        cam.place(target, lerp(0.42, 1.02, pull), lerp(-68, -50, pull), lerp(12, 22, pull), focus=sensor.lerp(whole, pull * 0.8))

    return animate


def cardboard():
    mat = material("Corrugated cardboard", (0.34, 0.21, 0.1), 0.0, 0.82)
    nt = mat.node_tree
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 260
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = 0.85
    ramp.inputs["To Max"].default_value = 1.1
    tint = nt.nodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0
    tint.inputs["A"].default_value = (0.34, 0.21, 0.1, 1)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs["Result"], tint.inputs["B"])
    nt.links.new(tint.outputs["Result"], principled(mat).inputs["Base Color"])
    return mat


def scene_08(rover):
    """Obstacle avoidance: read distance, compare, stop before the obstacle."""
    lights = studio(floor_radius=0.7)
    lights["accent"].data.energy = 4  # from this side it would mirror in the roof
    cam = Camera(lens=70, fstop=8)
    box_y = -0.43
    obstacle = box("Cardboard box", (0.0, box_y, 0.055), (0.2, 0.11, 0.11), cardboard(), bevel=0.0025)
    tape = material("Packing tape", (0.55, 0.42, 0.24), 0.0, 0.25)
    box("Packing tape", (0.0, box_y, 0.1102), (0.2, 0.035, 0.0012), tape, bevel=0)
    obstacle.rotation_euler.z = math.radians(4)
    stop_mat = emissive("Stop line", CORAL, 0.0)
    face = box_y + 0.055
    stop_y = face + 0.115
    dashes = [line(f"Stop dash {i}", [(-0.15 + i * 0.03, stop_y, 0.0007), (-0.135 + i * 0.03, stop_y, 0.0007)], stop_mat, 0.0011) for i in range(11)]
    for d in dashes:
        d.scale = (1, 1, 0.15)
    out_rings = sonar(3, (0.55, 0.85, 1.0), "Outgoing ping")
    back_rings = sonar(3, CORAL, "Returning echo")
    sensor, s_lo, _ = rover.centre("UltrasonicSensor")
    start_y, end_y = 0.0, stop_y - (s_lo.y - 0.003)

    def animate(t):
        go = span(t, 0.0, 0.68)
        y = lerp(start_y, end_y, 1 - (1 - go) ** 2)
        rover.asset.location = (0, y, 0)
        roll = (y - start_y) / WHEEL
        rover.spin_wheels({k: roll for k in ("FL", "FR", "RL", "RR")})
        origin = Vector((sensor.x, s_lo.y + y - 0.002, sensor.z))
        gap = origin.y - face
        u = t * 6.0
        place_rings(out_rings, origin, u, gap, 1.0 if t < 0.97 else 0.0)
        echo = Vector((sensor.x, face + 0.004, sensor.z))
        place_rings(back_rings, echo, u + 0.5, gap, 0.8 if 0.06 < t < 0.97 else 0.0, direction=1)
        lit = span(t, 0.25, 0.4)
        set_strength(stop_mat, 6.0 * lit)
        for d in dashes:
            d.hide_render = lit < 0.05
        cam.place((0.0, -0.205, 0.05), 1.27, -22 + 6 * smooth(t), 18)

    return animate


def scene_09(rover):
    """A conceptual mobile control interface beside the same rover."""
    studio(floor_radius=0.6)
    cam = Camera(lens=70, fstop=8)
    body = material("Phone frame", (0.03, 0.05, 0.07), 0.85, 0.3)
    glass = material("Phone glass", (0.0, 0.0, 0.0), 0.0, 0.05, coat=1.0)
    phone_loc = Vector((-0.22, -0.11, 0.09))
    yaw = math.radians(40)
    phone = box("Phone", (0, 0, 0), (0.072, 0.0085, 0.148), body, bevel=0.009, segments=8)
    screen = box("Phone screen", (0, 0, 0), (0.066, 0.001, 0.141), glass, bevel=0.007, segments=8)
    stand = material("Phone stand", (0.015, 0.02, 0.026), 0.8, 0.4)
    base = box("Phone stand", (phone_loc.x + 0.01, phone_loc.y + 0.02, 0.004), (0.07, 0.07, 0.008), stand, bevel=0.003)
    base.rotation_euler.z = yaw
    forward = Vector((math.sin(yaw), -math.cos(yaw), 0))
    right = Vector((math.cos(yaw), math.sin(yaw), 0))
    up = Vector((0, 0, 1))
    for o in (phone, screen):
        o.rotation_euler = (math.radians(-14), 0, yaw)
        o.location = phone_loc
    screen.location = phone_loc + forward * 0.0048
    # The interface: drawn with light, in the site's palette.
    face_rot = (math.radians(90 - 14), 0, yaw)

    def on_screen(dx, dz):
        lean = math.radians(14)
        return phone_loc + forward * 0.0058 + right * dx + (up * math.cos(lean) + forward * -math.sin(lean)) * dz
    ui_ice = emissive("UI text", ICE, 3.0)
    ui_muted = emissive("UI muted", MUTED, 1.6)
    ui_coral = emissive("UI coral", CORAL, 3.5)
    ui_btn = emissive("UI button", CORAL, 2.0)
    ui_btn_off = emissive("UI button off", NIGHT_2, 1.0)
    text("UI brand", "CHRONOS ROVER", 0.0052, [ui_ice], on_screen(0, 0.055), face_rot, "CENTER")
    text("UI note", "concept interface", 0.0036, [ui_muted], on_screen(0, 0.047), face_rot, "CENTER")
    status = text("UI status", "READY", 0.0058, [ui_coral], on_screen(0, 0.028), face_rot, "CENTER")
    btn_f = box("UI forward button", (0, 0, 0), (0.05, 0.0006, 0.016), ui_btn, bevel=0.0035, segments=6)
    btn_s = box("UI stop button", (0, 0, 0), (0.05, 0.0006, 0.016), ui_btn_off, bevel=0.0035, segments=6)
    for btn, dz in ((btn_f, -0.005), (btn_s, -0.028)):
        btn.rotation_euler = (math.radians(-14), 0, yaw)
        btn.location = on_screen(0, dz) - forward * 0.0002
    text("UI forward", "FORWARD", 0.0052, [ui_ice], on_screen(0, -0.005) + forward * 0.0006, face_rot, "CENTER")
    text("UI stop", "STOP", 0.0052, [ui_ice], on_screen(0, -0.028) + forward * 0.0006, face_rot, "CENTER")
    # The link: a dotted arc of light between phone and rover.
    dots = []
    controller = rover.centre("ESP32_Controller")[0]
    a = on_screen(0, 0.075)
    c = Vector((controller.x, controller.y, controller.z + 0.03))
    mid = (a + c) / 2 + Vector((0, 0, 0.09))
    for i in range(12):
        s = (i + 0.5) / 12
        p = a.lerp(mid, s).lerp(mid.lerp(c, s), s)
        m = emissive(f"Signal {i}", (0.55, 0.85, 1.0), 0.0)
        dots.append((sphere(f"Signal dot {i}", p, 0.0026, m), m, s))
    for d, _, _ in dots:
        d.visible_shadow = False

    def animate(t):
        phase = min(3, int(t * 4))
        local = t * 4 - phase
        status.data.body = ["READY", "SENDING", "MOVING", "READY"][phase]
        set_strength(ui_btn, 2.0 + 4.0 * math.sin(math.pi * local) ** 2 if phase == 0 else 2.0)
        for d, m, s in dots:
            if phase == 1:
                k = math.exp(-((s - local * 1.2) ** 2) / 0.006)
                set_strength(m, 0.6 + 9.0 * k)
                m.node_tree.nodes["Emission"].inputs["Color"].default_value = (1.0, 0.45, 0.42, 1)
            elif phase == 2:
                k = math.exp(-((s - (1 - local * 1.2)) ** 2) / 0.006)
                set_strength(m, 0.6 + 7.0 * k)
                m.node_tree.nodes["Emission"].inputs["Color"].default_value = (0.55, 0.85, 1.0, 1)
            else:
                set_strength(m, 0.6)
        move = span(t, 0.5, 0.75)
        rover.asset.location = (0, -0.03 * move, 0)
        rover.spin_wheels({k: 0.03 * move / WHEEL for k in ("FL", "FR", "RL", "RR")})
        cam.place((-0.05, -0.045, 0.07), 1.28, -58 + 6 * smooth(t), 18)

    return animate


def scene_10(rover):
    """Showcase: the actual rover, grounded on the same quiet studio surface."""
    studio(floor_radius=0.5)
    cam = Camera(lens=75, fstop=11)

    def animate(t):
        cam.place((0.0, -0.008, 0.050), 0.76 - 0.025 * smooth(t), -62 + 12 * smooth(t), 27)

    return animate


SCENES = [scene_01, scene_02, scene_03, scene_04, scene_05, scene_06, scene_07, scene_08, scene_09, scene_10]


def finish(part, path):
    """A frame counts only once it is on disk in full: flush it, then give it its name."""
    with open(part, "rb+") as f:
        os.fsync(f.fileno())
    os.replace(part, path)


def render_frame(path):
    part = path.with_suffix(".part.png")
    bpy.context.scene.render.filepath = str(part)
    began = time.time()
    bpy.ops.render.render(write_still=True)
    finish(part, path)
    return time.time() - began


LOCKS = []


def own_folder(out):
    """One render at a time writes to a folder. The system frees the lock when Blender ends, also after a crash."""
    lock = open(out / "lock", "w")
    try:
        try:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except ImportError:  # Windows
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
    except OSError:
        sys.exit(f"Another render is writing to {out}")
    LOCKS.append(lock)


def recorded(record):
    """What the frames in a folder were made from, or None if that isn't known."""
    try:
        return json.loads(record.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def continue_with(out, sources, label):
    """Keep the frames of an interrupted run, unless the scripts, the model or the settings changed since."""
    out.mkdir(parents=True, exist_ok=True)
    own_folder(out)
    record = out / "sources.json"
    if recorded(record) != sources:
        old = [f for f in out.iterdir() if f.suffix == ".png" and f.stem.isdigit()]
        for f in old:
            f.unlink()
        if old:
            print(f"{label}: {len(old)} frames of an earlier version removed", flush=True)
        part = record.with_suffix(".part")
        part.write_text(json.dumps(sources), encoding="utf-8")
        finish(part, record)


def render(session, only=None):
    rover = Rover()
    animate = SCENES[session - 1](rover)
    if args.validate:
        for t in (0.0, 0.5, 1.0):
            rover.reset()
            animate(t)
            bpy.context.view_layer.update()
        print(f"VALIDATED SCENE {session:02}", flush=True)
        return
    out = args.out / f"{session:02}"
    sources = {
        "width": round(WIDTH * args.scale / 100),
        "height": round(HEIGHT * args.scale / 100),
        "samples": args.samples,
        "film_frames": args.frames,  # a frame's moment in the scene depends on how many there are
        "renderer_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "model_sha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(),
        "blender": bpy.app.version_string,
    }
    continue_with(out, sources, f"{session:02}")
    frames = range(args.frames)
    if args.preview:
        frames = [args.frames - 1]
    if args.frame >= 0:
        frames = [args.frame]
    if only is not None:
        frames = only
    for frame in frames:
        if (out / f"{frame:03}.png").exists():
            continue
        rover.reset()
        animate(frame / (args.frames - 1))
        bpy.context.view_layer.update()
        seconds = render_frame(out / f"{frame:03}.png")
        print(f"CURRICULUM {session:02} frame {frame + 1}/{args.frames} {seconds:.1f} s", flush=True)
    done = [f for f in range(args.frames) if (out / f"{f:03}.png").exists()]
    (out / "manifest.json").write_text(json.dumps({"session": session, "frames": done, **sources}, indent=2), encoding="utf-8")


if args.shots:
    wanted = {}
    for shot in args.shots.split(","):
        n, f = shot.split(":")
        wanted.setdefault(int(n), []).append(int(f))
    for session, frames in wanted.items():
        render(session, frames)
else:
    for session in [args.session] if args.session else range(1, 11):
        render(session)
