"""Props the scenes share, modelled here rather than downloaded."""

import math
import os
import random

import bmesh
import bpy
from mathutils import Vector

from . import core


def mono_font():
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf",
        "/System/Library/Fonts/Menlo.ttc",
        "C:/Windows/Fonts/consolab.ttf",
    ):
        if os.path.isfile(path):
            return core.load_font(path)
    return None


# --------------------------------------------------------------------------
# An airliner (a generic twin-engine narrow-body, about 37.6 m long)
# --------------------------------------------------------------------------

_RADIUS = 1.975  # the cabin's
_NOSE = 5.6  # how far back the nose reaches full width
_TAIL = (24.0, 37.6)  # where the tail starts to narrow, and its end


def _hull(y):
    """Radius and centreline height of the fuselage at distance y from the nose.

    One smooth curve each for the nose (round, and drooping a little) and the
    tail (its top line nearly straight): any kink shows as a dent in the skin.
    """
    if y < _NOSE:
        left = 1 - y / _NOSE
        return max(0.01, _RADIUS * (1 - left * left) ** 0.55), -0.36 * left * left
    if y > _TAIL[0]:
        t = min(1.0, (y - _TAIL[0]) / (_TAIL[1] - _TAIL[0]))
        return _RADIUS - 1.86 * t**1.7, 1.08 * t**1.6
    return _RADIUS, 0.0


def _skin_point(y, angle, lift=0.0):
    """A point on the fuselage skin: angle 0 is the top, 90 the left side (+X)."""
    r, c = _hull(y)
    a = math.radians(angle)
    return Vector(((r + lift) * math.sin(a), y, c + (r + lift) * math.cos(a)))


def _patch(name, y0, y1, a0, a1, mat, lift=0.012, steps=5):
    """A panel lying on the fuselage skin (a window)."""
    return _pane(name, ((y0, a0), (y0, a1), (y1, a1), (y1, a0)), mat, lift, steps)


def _pane(name, corners, mat, lift=0.012, steps=8):
    """A four-cornered panel lying on the skin: its corners in turn, as (distance from the nose, angle)."""
    bm = bmesh.new()

    def at(u, v):
        a, b, c, d = corners
        return [(a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v for k in (0, 1)]

    grid = [[bm.verts.new(_skin_point(*at(j / steps, i / steps), lift)) for j in range(steps + 1)] for i in range(steps + 1)]
    for i in range(steps):
        for j in range(steps):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _slab(name, corners, thick, mat, bevel=0.06):
    """A wing-like slab from four planform corners [(x, y, z, thickness_scale)], given as LE/TE at root then tip."""
    bm = bmesh.new()
    top, bottom = [], []
    for x, y, z, scale in corners:
        top.append(bm.verts.new((x, y, z + thick * scale / 2)))
        bottom.append(bm.verts.new((x, y, z - thick * scale / 2)))
    order = [0, 1, 3, 2]  # root LE, root TE, tip TE, tip LE
    bm.faces.new([top[i] for i in order])
    bm.faces.new([bottom[i] for i in reversed(order)])
    for a, b in zip(order, order[1:] + order[:1]):
        bm.faces.new((top[a], bottom[a], bottom[b], top[b]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=3, profile=0.5, affect="EDGES")
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return obj


def airliner(name="Airliner", tail_colour=core.RED, cabin_lit=0.8, seed=4):
    """Nose at the origin pointing to -Y, the body running to +Y, wheels on z = -3.9.

    Returns the root empty; `root["lights"]` lists the emissive materials so a
    scene can balance them.
    """
    rng = random.Random(seed)
    white = core.principled(name + "_white", (0.78, 0.79, 0.8), rough=0.3, coat=0.5, coat_rough=0.1)
    core.add_noise_roughness(white, scale=1.5, amount=0.08)
    tail = core.principled(name + "_tail", tail_colour, rough=0.3, coat=0.5)
    lip = core.principled(name + "_lip", (0.72, 0.73, 0.75), rough=0.18, metal=1.0)
    dark = core.principled(name + "_dark", (0.01, 0.011, 0.013), rough=0.25, metal=0.6)
    glass = core.principled(name + "_cockpit", (0.004, 0.006, 0.01), rough=0.06, coat=1.0)
    tyre = core.principled(name + "_tyre", (0.012, 0.012, 0.013), rough=0.8)
    strut = core.principled(name + "_strut", (0.55, 0.56, 0.58), rough=0.3, metal=1.0)
    cabin = core.emission(name + "_cabin", core.kelvin(3600), 5.0 * cabin_lit)
    cabin_dim = core.emission(name + "_cabin_dim", core.kelvin(4200), 0.5 * cabin_lit)
    root = core.empty(name)
    parts = []

    # Fuselage: rings lofted along Y, smoothed.
    bm = bmesh.new()
    segs = 64
    rings = []
    nose = [_NOSE * (k / 28) ** 2 for k in range(29)]  # closest together at the tip, where it curves most
    tail_end = [_TAIL[0] + (_TAIL[1] - _TAIL[0]) * k / 24 for k in range(25)]
    for y in nose + tail_end:
        rings.append([bm.verts.new(_skin_point(y, 360 * i / segs)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], b[i], b[j], a[j]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("fuselage")
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    mesh.materials.append(white)
    body = bpy.data.objects.new("fuselage", mesh)
    bpy.context.scene.collection.objects.link(body)
    parts.append(body)

    # Cockpit windows: three a side, one band wrapping the nose, with thin posts between.
    for side in (1, -1):
        for pane in (
            ((1.25, 3), (2.15, 3), (2.45, 36), (1.62, 44)),
            ((1.69, 47), (2.52, 39), (3.06, 47), (2.44, 60)),
            ((2.52, 61.5), (3.13, 49.5), (3.66, 54), (3.46, 64)),
        ):
            parts.append(_pane("cockpit", [(y, side * a) for y, a in pane], glass, lift=0.014))
    # Cabin windows, most of them lit.
    y = 5.6
    while y < 27.2:
        for side in (1, -1):
            lit = rng.random() < 0.82
            parts.append(_patch("window", y, y + 0.24, side * 76.5, side * 84.5, cabin if lit else cabin_dim, lift=0.01, steps=2))
        y += 0.533

    # Wings, sharklets, engines.
    for s in (1, -1):
        parts.append(
            _slab(
                "wing",
                [(s * 1.7, 11.6, -0.95, 1.0), (s * 1.7, 18.4, -0.95, 0.75), (s * 17.0, 19.2, 0.45, 0.22), (s * 17.0, 20.85, 0.45, 0.16)],
                0.82,
                white,
                bevel=0.07,
            )
        )
        parts.append(
            _slab(
                "sharklet",
                [(s * 17.0, 19.55, 0.5, 1.0), (s * 17.0, 20.8, 0.5, 1.0), (s * 17.4, 20.75, 2.6, 0.6), (s * 17.4, 21.2, 2.6, 0.6)],
                0.12,
                white,
                bevel=0.03,
            )
        )
        nacelle = core.lathe(
            "nacelle",
            [(0.86, 0.0), (1.02, -0.06), (1.13, 0.25), (1.2, 1.4), (1.14, 3.0), (0.92, 4.15), (0.62, 4.45), (0.5, 4.4), (0.82, 3.6), (0.95, 1.0), (0.9, 0.35), (0.86, 0.0)],
            mat=white,
            segs=40,
        )
        nacelle.rotation_euler = (math.radians(-90), 0, 0)
        nacelle.location = (s * 5.75, 9.9, -2.1)
        parts.append(nacelle)
        ring = core.lathe("lip", [(0.86, 0.01), (0.97, -0.075), (1.05, 0.0), (1.06, 0.12)], mat=lip, segs=40)
        ring.rotation_euler = (math.radians(-90), 0, 0)
        ring.location = (s * 5.75, 9.89, -2.1)
        parts.append(ring)
        fan = core.cylinder("fan", 0.9, 0.05, (s * 5.75, 10.5, -2.1), (90, 0, 0), dark, verts=40)
        spinner = core.cylinder("spinner", 0.3, 0.5, (s * 5.75, 10.25, -2.1), (90, 0, 0), dark, verts=24, radius_top=0.02)
        parts += [fan, spinner]
        parts.append(core.box("pylon", (0.3, 3.4, 0.75), (s * 5.75, 12.4, -1.25), (8, 0, 0), white, bevel=0.1))
        # Main gear.
        parts.append(core.cylinder("leg", 0.1, 2.1, (s * 3.8, 17.6, -2.2), mat=strut, verts=16))
        for off in (-0.3, 0.3):
            parts.append(core.cylinder("tyre", 0.57, 0.42, (s * 3.8 + off, 17.6, -3.33), (0, 90, 0), tyre, verts=32, bevel=0.1))
        # Tailplane.
        parts.append(
            _slab(
                "stabiliser",
                [(s * 0.7, 32.6, 0.95, 1.0), (s * 0.7, 36.2, 0.95, 0.8), (s * 6.2, 36.15, 1.5, 0.4), (s * 6.2, 37.55, 1.5, 0.3)],
                0.32,
                white,
                bevel=0.05,
            )
        )
    fin = _slab(
        "fin",
        [(-1.3, 29.6, 0.0, 1.0), (-1.3, 36.6, 0.0, 0.8), (-8.3, 35.3, 0.0, 0.45), (-8.3, 37.45, 0.0, 0.35)],
        0.4,
        tail,
        bevel=0.05,
    )
    fin.rotation_euler = (0, math.radians(90), 0)  # the planform's -X becomes +Z
    parts.append(fin)

    # Nose gear and its taxi light.
    parts.append(core.cylinder("nose_leg", 0.085, 1.9, (0, 5.1, -2.55), mat=strut, verts=16))
    for off in (-0.18, 0.18):
        parts.append(core.cylinder("nose_tyre", 0.38, 0.2, (off, 5.1, -3.52), (0, 90, 0), tyre, verts=28, bevel=0.06))

    lights = {}

    def lamp(key, colour, strength, radius, loc):
        mat = core.emission(f"{name}_{key}", colour, strength)
        lights[key] = mat.name
        parts.append(core.sphere(key, radius, loc, mat, segs=12))

    lamp("taxi", core.kelvin(5600), 900.0, 0.07, (0, 4.98, -2.3))
    lamp("nav_red", (1.0, 0.02, 0.01), 260.0, 0.06, (17.42, 20.9, 2.62))
    lamp("nav_green", (0.02, 1.0, 0.25), 260.0, 0.06, (-17.42, 20.9, 2.62))
    lamp("beacon", (1.0, 0.03, 0.02), 320.0, 0.08, (0, 14.0, 2.02))
    lamp("tail_white", (1, 1, 1), 160.0, 0.05, (0, 37.7, 1.1))
    core.parent(parts, root)
    root["lights"] = lights
    return root


# --------------------------------------------------------------------------
# Port: shipping containers and a quay crane
# --------------------------------------------------------------------------


def _corrugated(bm, origin, along, up, out, length, height, pitch=0.278, depth=0.036):
    """Add a corrugated steel wall to bm: `along` and `up` span it, `out` is the way the ribs stand."""
    along, up, out = Vector(along), Vector(up), Vector(out)
    origin = Vector(origin)
    flat = pitch * 0.25
    slope = pitch * 0.25
    profile = [(0.0, 0.0)]
    x = 0.0
    while x + pitch <= length + 1e-6:
        profile += [(x + flat, 0.0), (x + flat + slope, depth), (x + 2 * flat + slope, depth), (x + pitch, 0.0)]
        x += pitch
    if profile[-1][0] < length:
        profile.append((length, 0.0))
    low = [bm.verts.new(origin + along * px + out * py) for px, py in profile]
    high = [bm.verts.new(origin + along * px + out * py + up * height) for px, py in profile]
    for i in range(len(profile) - 1):
        bm.faces.new((low[i], low[i + 1], high[i + 1], high[i]))


def container(name="Container", paint=None, length=12.19, height=2.59, doors_text=True):
    """A shipping container, long axis on Y, doors at -Y, standing on z = 0. One mesh, three materials."""
    width = 2.44
    paint = paint or core.painted_steel(name + "_paint", (0.25, 0.05, 0.04))
    steel = core.principled(name + "_bars", (0.42, 0.43, 0.45), rough=0.42, metal=1.0)
    rubber = core.principled(name + "_gasket", (0.01, 0.01, 0.011), rough=0.7)
    bm = bmesh.new()
    hw, hl = width / 2, length / 2
    inset = 0.045
    # Corrugated sides, far end and roof plate.
    _corrugated(bm, (hw - inset, -hl + 0.12, 0.14), (0, 1, 0), (0, 0, 1), (1, 0, 0), length - 0.24, height - 0.26)
    _corrugated(bm, (-hw + inset, hl - 0.12, 0.14), (0, -1, 0), (0, 0, 1), (-1, 0, 0), length - 0.24, height - 0.26)
    _corrugated(bm, (hw - 0.12, hl - inset, 0.14), (-1, 0, 0), (0, 0, 1), (0, 1, 0), width - 0.24, height - 0.26, pitch=0.25)
    mesh = bpy.data.meshes.new(name + "_walls")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(paint)
    walls = bpy.data.objects.new(name + "_walls", mesh)
    bpy.context.scene.collection.objects.link(walls)
    parts = [walls]

    def add(size, loc, mat=paint, bevel=0.006):
        parts.append(core.box("p", size, loc, mat=mat, bevel=bevel, segs=2))

    add((width - 0.2, length - 0.2, 0.03), (0, 0, height - 0.03), bevel=0)  # roof
    add((width - 0.2, length - 0.2, 0.03), (0, 0, 0.15), bevel=0)  # floor
    for sx in (-1, 1):
        add((0.11, length, 0.15), (sx * (hw - 0.055), 0, 0.075))  # bottom rail
        add((0.09, length, 0.1), (sx * (hw - 0.045), 0, height - 0.05))  # top rail
        for sy in (-1, 1):
            add((0.13, 0.16, height), (sx * (hw - 0.065), sy * (hl - 0.08), height / 2))  # corner post
            for z in (0.059, height - 0.059):
                add((0.178, 0.19, 0.118), (sx * (hw - 0.08), sy * (hl - 0.085), z), bevel=0.012)  # corner casting
    for sy in (-1, 1):
        add((width, 0.11, 0.15), (0, sy * (hl - 0.055), 0.075))
        add((width, 0.1, 0.11), (0, sy * (hl - 0.05), height - 0.055))
    # Doors: two leaves, their locking bars, hinges and seals.
    door_h = height - 0.3
    for sx in (-1, 1):
        x = sx * (width / 4 - 0.02)
        add((width / 2 - 0.1, 0.045, door_h), (x, -hl + 0.05, height / 2), bevel=0.01)
        for dz in (-0.72, 0.0, 0.72):  # pressed panels
            add((width / 2 - 0.32, 0.02, 0.52), (x, -hl + 0.022, height / 2 + dz), bevel=0.008)
        parts.append(core.box("seal", (width / 2 - 0.06, 0.03, door_h + 0.05), (x, -hl + 0.06, height / 2), mat=rubber))
        for bx in (0.17, 0.47):
            px = sx * (0.06 + bx * (width / 2 - 0.2))
            parts.append(core.cylinder("bar", 0.017, door_h + 0.2, (px, -hl - 0.012, height / 2), mat=steel, verts=12))
            for z in (0.2, height - 0.2):
                parts.append(core.box("keeper", (0.09, 0.045, 0.09), (px, -hl - 0.012, z), mat=steel, bevel=0.008))
            parts.append(core.box("handle", (0.03, 0.03, 0.38), (px + sx * 0.05, -hl - 0.04, 1.15), (0, 20 * sx, 0), mat=steel, bevel=0.006))
        for k in range(5):
            add((0.07, 0.03, 0.12), (sx * (hw - 0.14), -hl + 0.02, 0.35 + k * (door_h - 0.4) / 4), mat=steel)
    obj = core.join(parts, name)
    obj.data.set_sharp_from_angle(angle=math.radians(35))
    if doors_text:
        white = core.principled(name + "_stencil", (0.75, 0.75, 0.73), rough=0.6)
        font = mono_font()
        lines = ["MAX. GROSS   30,480 KG", "TARE          3,750 KG", "NET          26,730 KG", "CU. CAP.     67.7 CU.M"]
        for i, line in enumerate(lines):
            label = core.text("stencil", line, 0.05, (width / 4 - 0.02, -hl + 0.008, 1.55 - i * 0.085), (90, 0, 0), white, font=font)
            label.parent = obj
    return obj


def quay_crane(name="Crane", loc=(0, 0, 0), rot_z=0.0, colour=(0.05, 0.12, 0.2)):
    """A ship-to-shore gantry crane, about 75 m to the apex, boom out over the water on +Y."""
    steel = core.painted_steel(name + "_steel", colour, wear=0.3, rust=0.15)
    dark = core.principled(name + "_dark", (0.02, 0.02, 0.022), rough=0.5)
    lamp = core.emission(name + "_lamp", core.kelvin(4800), 600.0)
    red = core.emission(name + "_red", (1.0, 0.03, 0.02), 500.0)
    root = core.empty(name, loc, (0, 0, rot_z))
    parts = []

    def beam(size, at, rot=(0, 0, 0)):
        parts.append(core.box("beam", size, at, rot, steel))

    for x in (-13, 13):
        for y in (-9, 9):
            beam((1.5, 1.5, 46), (x, y, 23))
        beam((1.3, 19, 1.6), (x, 0, 46))
        beam((1.3, 19, 1.4), (x, 0, 14))
        beam((0.6, 27, 0.6), (x, 0, 30), (57, 0, 0))
    for y in (-9, 9):
        beam((27, 1.5, 1.8), (0, y, 46))
    beam((2.2, 62, 2.6), (-4.5, 33, 45))  # boom
    beam((2.2, 62, 2.6), (4.5, 33, 45))
    beam((2.2, 26, 2.6), (-4.5, -21, 45))  # back reach
    beam((2.2, 26, 2.6), (4.5, -21, 45))
    for x in (-4.5, 4.5):
        beam((1.2, 1.2, 30), (x, 0, 61), (0, 0, 0))
        beam((0.5, 66, 0.5), (x, 31, 60.5), (27, 0, 0))  # forestay
        beam((0.5, 40, 0.5), (x, -17, 61.5), (-42, 0, 0))  # backstay
    beam((10, 1.2, 1.2), (0, 0, 75.5))
    parts.append(core.box("house", (9, 14, 6), (0, -14, 50.5), mat=steel, bevel=0.1))
    parts.append(core.box("trolley", (7, 5, 2.4), (0, 24, 42.6), mat=dark, bevel=0.1))
    for y in (6, 20, 34, 48, 60):
        for x in (-4.5, 4.5):
            parts.append(core.sphere("lamp", 0.22, (x, y, 43.4), lamp, segs=8))
    for x in (-13, 13):
        parts.append(core.sphere("leg_lamp", 0.2, (x, 9.9, 18), lamp, segs=8))
    parts.append(core.sphere("beacon", 0.3, (0, 0, 76.6), red, segs=8))
    parts.append(core.sphere("beacon", 0.25, (0, 63.5, 46.6), red, segs=8))
    core.parent(parts, root)
    return root


# --------------------------------------------------------------------------
# Screens
# --------------------------------------------------------------------------


def screen_material(name, image, strength=2.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = strength
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    links.new(tex.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs[0], out.inputs["Surface"])
    return mat


# --------------------------------------------------------------------------
# The Chronos rover (the lab's own teaching robot, from rover-blender/)
# --------------------------------------------------------------------------

_rover = {}


def chassis_rover(loc=(0, 0, 0), rot_z=0.0, name="Chassis rover"):
    """The rover students build on the lab's printed chassis (rover-blender/chassis/), from code.

    Its front is -X and its wheels stand on z = 0; each wheel is a Wheel_*__Assembly
    that turns about its own local X. Render it on CUDA (see the module's docstring).
    """
    import importlib.util

    path = os.path.join(core.REPO, "rover-blender", "chassis", "chassis_rover.py")
    spec = importlib.util.spec_from_file_location("chassis_rover", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    root = module.build(name=name)
    root.location = (loc[0], loc[1], root.location.z + loc[2])
    root.rotation_euler = (0, 0, math.radians(rot_z))
    return root


# --------------------------------------------------------------------------
# Programs exhibits: a monitor and a lead-screw positioning stage
# --------------------------------------------------------------------------


def monitor(name="Monitor", image_path=None, width=0.62, loc=(0, 0, 0), rot_z=0.0, strength=1.6):
    """A desk monitor showing `image_path`, facing -Y, standing on z = 0."""
    height = width * 10 / 16
    shell = core.principled(name + "_shell", (0.02, 0.022, 0.025), rough=0.4, metal=0.6)
    stand = core.principled(name + "_stand", (0.42, 0.43, 0.45), rough=0.3, metal=1.0)
    core.add_noise_roughness(stand, scale=40, amount=0.06)
    root = core.empty(name, loc, (0, 0, rot_z))
    lift = 0.13
    parts = [core.box("panel", (width + 0.014, 0.022, height + 0.014), (0, 0, lift + height / 2), mat=shell, bevel=0.005, segs=3)]
    image = bpy.data.images.load(image_path, check_existing=True)
    parts.append(core.plane("screen", (width, height), (0, -0.0116, lift + height / 2), (90, 0, 0), screen_material(name + "_screen", image, strength)))
    # A sheet of glass over the picture, for the reflections a real panel has.
    parts.append(core.plane("glass", (width, height), (0, -0.0122, lift + height / 2), (90, 0, 0), core.glass(name + "_glass", tint=(1, 1, 1), reflect=0.12)))
    parts.append(core.box("neck", (0.06, 0.018, lift + height * 0.45), (0, 0.03, (lift + height * 0.45) / 2), mat=stand, bevel=0.004))
    parts.append(core.box("foot", (0.24, 0.17, 0.012), (0, 0.02, 0.006), mat=stand, bevel=0.005, segs=3))
    core.parent(parts, root)
    return root


def linear_stage(name="Stage", loc=(0, 0, 0), rot_z=0.0):
    """A twin-rail lead-screw positioning stage, about 0.44 m long, running along X.

    Returns (root, carriage, travel): move `carriage.location.x` within +-travel.
    """
    alu = core.principled(name + "_alu", (0.6, 0.62, 0.64), rough=0.34, metal=1.0)
    core.add_noise_roughness(alu, scale=60, amount=0.07)
    core.add_bump_noise(alu, scale=1800, strength=0.05, distance=0.00004)
    red = core.principled(name + "_red", core.RED, rough=0.36, metal=1.0)
    core.add_bump_noise(red, scale=2200, strength=0.06, distance=0.00004)
    steel = core.principled(name + "_steel", (0.75, 0.76, 0.78), rough=0.12, metal=1.0)
    black = core.principled(name + "_black", (0.012, 0.012, 0.014), rough=0.42)
    core.add_noise_roughness(black, scale=80, amount=0.08)
    brass = core.principled(name + "_brass", (0.62, 0.46, 0.2), rough=0.28, metal=1.0)
    # The lead screw: polished steel with its thread as fine relief.
    screw = core.principled(name + "_screw", (0.7, 0.71, 0.73), rough=0.22, metal=1.0)
    nodes, links = screw.node_tree.nodes, screw.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    coord = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave")
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 260.0
    wave.inputs["Distortion"].default_value = 0.0
    links.new(coord.outputs["Object"], wave.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 0.0006
    links.new(wave.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs[0], bsdf.inputs["Normal"])

    root = core.empty(name, loc, (0, 0, rot_z))
    parts = [core.box("base", (0.44, 0.12, 0.012), (0, 0, 0.006), mat=alu, bevel=0.002, segs=3)]
    for x in (-0.19, -0.06, 0.06, 0.19):
        for y in (-0.05, 0.05):
            parts.append(core.cylinder("bolt", 0.004, 0.003, (x, y, 0.0125), mat=black, verts=16))
    axis = 0.045  # height of the screw and rods above the table
    for x in (-0.135, 0.165):
        parts.append(core.box("end", (0.022, 0.1, 0.066), (x, 0, 0.012 + 0.033), mat=red, bevel=0.003, segs=3))
        for y in (-0.03, 0.03):
            parts.append(core.cylinder("clamp", 0.0085, 0.024, (x, y, axis), (0, 90, 0), black, verts=24))
        parts.append(core.cylinder("bearing", 0.011, 0.025, (x, 0, axis), (0, 90, 0), steel, verts=28, bevel=0.001))
    for y in (-0.03, 0.03):
        parts.append(core.cylinder("rod", 0.005, 0.33, (0.015, y, axis), (0, 90, 0), steel, verts=32))
    parts.append(core.cylinder("screw", 0.004, 0.31, (0.015, 0, axis), (0, 90, 0), screw, verts=32))
    # Motor: a NEMA 17 stepper, its flange, and the coupling to the screw.
    parts.append(core.box("motor", (0.04, 0.0423, 0.0423), (-0.193, 0, axis), mat=black, bevel=0.004, segs=3))
    for x in (-0.2105, -0.1755):
        parts.append(core.box("cap", (0.005, 0.0423, 0.0423), (x, 0, axis), mat=alu, bevel=0.003, segs=3))
    parts.append(core.box("bracket", (0.004, 0.06, 0.07), (-0.171, 0, 0.012 + 0.035), mat=alu, bevel=0.001))
    parts.append(core.cylinder("coupling", 0.0095, 0.022, (-0.156, 0, axis), (0, 90, 0), alu, verts=28, bevel=0.001))
    parts.append(core.box("plug", (0.012, 0.016, 0.008), (-0.193, 0, axis + 0.025), mat=core.principled(name + "_plug", (0.7, 0.7, 0.66), rough=0.5), bevel=0.001))
    parts.append(
        core.tube(
            "cable",
            [(-0.193, 0, axis + 0.03), (-0.2, 0.01, axis + 0.06), (-0.235, 0.04, 0.05), (-0.26, 0.09, 0.012), (-0.29, 0.16, 0.006), (-0.33, 0.24, 0.006)],
            0.0028,
            black,
        )
    )
    # The carriage: what the screw positions.
    carriage = core.empty(name + "_carriage", (0, 0, 0))
    moving = [core.box("carriage", (0.07, 0.1, 0.034), (0, 0, axis + 0.004), mat=alu, bevel=0.0025, segs=3)]
    moving.append(core.box("plate", (0.085, 0.085, 0.006), (0, 0, axis + 0.024), mat=alu, bevel=0.0015, segs=3))
    for x in (-0.03, 0.03):
        for y in (-0.03, 0.03):
            moving.append(core.cylinder("tap", 0.0026, 0.0012, (x, y, axis + 0.0272), mat=black, verts=16))
    for y in (-0.03, 0.03):
        moving.append(core.cylinder("bush", 0.008, 0.076, (0, y, axis), (0, 90, 0), brass, verts=24, bevel=0.0008))
    moving.append(core.cylinder("nut", 0.009, 0.08, (0, 0, axis), (0, 90, 0), brass, verts=6))
    core.parent(moving, carriage)
    core.parent(parts + [carriage], root)
    return root, carriage, 0.085
