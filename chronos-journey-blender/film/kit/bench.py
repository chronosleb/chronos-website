"""What the service exhibits share: a bright product studio, machined parts and their materials.

The services sit on a white page, so they are lit like product photographs:
a large soft light above, a studio's reflections in the metal and a small soft
shadow under the object. Everything mechanical here is built to real
proportions: involute gear teeth that mesh, socket-head screws, ball bearings.
"""

import math

import bmesh
import bpy

from . import core

RED = core.srgb("#b12129")  # the brand's red
INK = core.srgb("#243b49")


# --------------------------------------------------------------------------
# Light
# --------------------------------------------------------------------------


def bright_studio(scene, radius=0.2, hdri="monochrome_studio_02", strength=0.55, rotate=0.0, key=26.0, shadow=True):
    """A high-key product studio around the origin, sized by `radius` (metres)."""
    core.world_hdri(scene, hdri, strength=strength, rotate=rotate, saturation=0.25)
    r = radius
    lights = [
        core.area_light("key", (-1.6 * r, -1.2 * r, 3.4 * r), (0, 0, 0.2 * r), key * r * r * 4, 2.6 * r, core.kelvin(5600)),
        core.area_light("strip", (2.9 * r, 0.6 * r, 1.7 * r), (0, 0, 0.3 * r), key * r * r * 1.5, 0.7 * r, core.kelvin(7000), size_y=3.4 * r),
        core.area_light("front", (0.4 * r, -4.2 * r, 1.3 * r), (0, 0, 0.3 * r), key * r * r * 0.9, 3.0 * r, core.kelvin(5200)),
    ]
    for light in lights[:2]:
        light.visible_glossy = True
    if shadow:
        core.shadow_catcher(radius * 14)
    scene.view_settings.exposure = 0.2
    return lights


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------


def _bump(mat, height_socket, strength, distance, chain=None):
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    links.new(height_socket, bump.inputs["Height"])
    links.new(bump.outputs[0], core._bsdf(mat).inputs["Normal"])
    return bump


def blasted(name, colour=(0.62, 0.63, 0.64), rough=0.36, metal=1.0, grain=2600.0):
    """Bead-blasted, anodised metal: matte, with a very fine even grain."""
    mat = core.principled(name, colour, rough=rough, metal=metal)
    nodes = mat.node_tree.nodes
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain
    noise.inputs["Detail"].default_value = 2
    mat.node_tree.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    _bump(mat, noise.outputs["Fac"], 0.12, 0.00006)
    return mat


def turned(name, colour=(0.66, 0.66, 0.67), rough=0.24, pitch=0.00035, metal=1.0):
    """Metal faced on a lathe: fine concentric rings round the part's own Z axis."""
    mat = core.principled(name, colour, rough=rough, metal=metal)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    coord = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = "RINGS"
    wave.rings_direction = "Z"
    wave.inputs["Scale"].default_value = 0.314 / pitch
    wave.inputs["Distortion"].default_value = 0.6
    wave.inputs["Detail"].default_value = 1.0
    links.new(coord.outputs["Object"], wave.inputs["Vector"])
    _bump(mat, wave.outputs["Fac"], 0.10, 0.00005)
    return mat


def moulded(name, colour, rough=0.42, grain=900.0, strength=0.06, coat=0.0):
    """Injection-moulded plastic with a light spark-eroded texture."""
    mat = core.principled(name, colour, rough=rough, spec=0.45, coat=coat, coat_rough=0.25)
    nodes = mat.node_tree.nodes
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain
    noise.inputs["Detail"].default_value = 3
    mat.node_tree.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    _bump(mat, noise.outputs["Fac"], strength, 0.0001)
    return mat


def picture(name, path, rough=0.5, spec=0.5, emit=0.0, coat=0.0, interpolation="Cubic", colour=True, gamma=1.0):
    """A material that shows an image on a surface with UVs (a label, a screen)."""
    mat = core.principled(name, rough=rough, spec=spec, coat=coat)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = core._image(path, colour)
    tex.interpolation = interpolation
    tex.extension = "EXTEND"
    b = core._bsdf(mat)
    if emit:
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        # A little gamma keeps a screen's dark text dark through the film's tone curve.
        curve = nodes.new("ShaderNodeGamma")
        curve.inputs["Gamma"].default_value = gamma
        links.new(tex.outputs["Color"], curve.inputs["Color"])
        links.new(curve.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    else:
        links.new(tex.outputs["Color"], b.inputs["Base Color"])
    return mat


# --------------------------------------------------------------------------
# Shapes
# --------------------------------------------------------------------------


def flat_uv(obj, w, h):
    """Map a picture w x h across a flat part, centred on its origin."""
    layer = obj.data.uv_layers.new(name="UVMap")
    for loop in obj.data.loops:
        x, y, _ = obj.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (x / w + 0.5, y / h + 0.5)
    return obj


def circle(radius, n=96, cx=0.0, cy=0.0, phase=0.0):
    return [
        (cx + radius * math.cos(2 * math.pi * i / n + phase), cy + radius * math.sin(2 * math.pi * i / n + phase))
        for i in range(n)
    ]


def rounded_rect(w, h, r, n=10, cx=0.0, cy=0.0):
    pts = []
    for qx, qy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(start + 90 * i / n)
            pts.append((cx + qx * (w / 2 - r) + r * math.cos(a), cy + qy * (h / 2 - r) + r * math.sin(a)))
    return pts


def plate(name, outlines, thickness, mat=None, bevel=0.0, loc=(0, 0, 0), rot=(0, 0, 0), base=False, sharp=32, segs=2, coll=None):
    """Extrude flat outlines (the first the edge, the rest holes) into a plate along Z, its edges broken by `bevel`."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = max(1e-7, thickness / 2 - bevel)
    curve.bevel_depth = bevel
    curve.bevel_resolution = segs
    curve.offset = -bevel
    for outline in outlines:
        spline = curve.splines.new("POLY")
        spline.points.add(len(outline) - 1)
        for p, (x, y) in zip(spline.points, outline):
            p.co = (x, y, 0, 1)
        spline.use_cyclic_u = True
    temp = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(temp)
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(graph))
    bpy.data.objects.remove(temp)
    bpy.data.curves.remove(curve)
    mesh.name = name
    if base:
        for v in mesh.vertices:
            v.co.z += thickness / 2
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7)
    bm.to_mesh(mesh)
    bm.free()
    while mesh.uv_layers:  # the curve's own mapping; flat parts get theirs from flat_uv
        mesh.uv_layers.remove(mesh.uv_layers[0])
    mesh.materials.clear()
    if mat:
        mesh.materials.append(mat)
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(sharp))
    obj = core._link(bpy.data.objects.new(name, mesh), coll)
    normals = obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    normals.keep_sharp = True
    return core._place(obj, loc, rot)


def involute_gear(teeth, module, pressure=20.0, backlash=0.03, steps=7, addendum=1.0, dedendum=1.2, phase=0.0):
    """The outline of a spur gear with true involute flanks, a tooth centred on angle `phase` (degrees)."""
    rp = teeth * module / 2
    rb = rp * math.cos(math.radians(pressure))
    ra = rp + addendum * module
    rf = rp - dedendum * module
    inv = lambda a: math.tan(a) - a
    half = math.pi / (2 * teeth) - backlash / (2 * rp / module) / 2 + inv(math.radians(pressure))
    flank = []
    start = max(rb, rf)
    for i in range(steps + 1):
        r = start + (ra - start) * i / steps
        a = math.acos(min(1.0, rb / r))
        flank.append((r, half - inv(a)))
    pts = []
    for k in range(teeth):
        centre = 2 * math.pi * k / teeth + math.radians(phase)
        side = []
        if rf < rb:
            side.append((rf, flank[0][1] + 0.12 * math.pi / teeth))
        side += flank
        for r, a in side:
            pts.append((r * math.cos(centre - a), r * math.sin(centre - a)))
        for r, a in reversed(side):
            pts.append((r * math.cos(centre + a), r * math.sin(centre + a)))
    return pts


def screw(name, d, length, head="socket", mat=None, dark=None, loc=(0, 0, 0), rot=(0, 0, 0), coll=None):
    """A socket-head cap screw, its head's underside at the origin and its shank down -Z."""
    root = core.empty(name, loc, rot, coll)
    hd, hh = d * 1.5, d
    hexagon = circle(d * 0.48, 6)
    parts = [
        plate(name + " head", [circle(hd / 2, 40), hexagon], hh * 0.55, mat, bevel=d * 0.07, loc=(0, 0, hh * 0.725), coll=coll),
        core.cylinder(name + " head base", hd / 2, hh * 0.5, (0, 0, hh * 0.25), mat=mat, verts=40, coll=coll),
        core.cylinder(name + " socket floor", d * 0.5, hh * 0.02, (0, 0, hh * 0.5), mat=dark or mat, verts=24, coll=coll),
    ]
    # The thread: a lathe profile of ridges reads right at this size.
    pitch = d * 0.16
    n = max(4, int(length / pitch))
    profile = [(0.0, 0.0)]
    for i in range(n):
        z = -i * pitch
        profile += [(d * 0.5, z - pitch * 0.12), (d * 0.5, z - pitch * 0.3), (d * 0.425, z - pitch * 0.72)]
    profile += [(d * 0.4, -length), (0.0, -length)]
    parts.append(core.lathe(name + " shank", profile, mat=mat, segs=28, coll=coll))
    core.parent(parts, root)
    return root


def bearing(name, od, bore, width, steel, race, cage, loc=(0, 0, 0), rot=(0, 0, 0), balls=11, coll=None):
    """A deep-groove ball bearing with an open face: two races, the balls and their cage."""
    root = core.empty(name, loc, rot, coll)
    t = (od - bore) / 2
    mid = (od + bore) / 4
    ball = t * 0.29
    parts = [
        plate(name + " outer", [circle(od / 2, 96), circle(od / 2 - t * 0.27, 96)], width, race, bevel=width * 0.06, coll=coll),
        plate(name + " inner", [circle(bore / 2 + t * 0.27, 96), circle(bore / 2, 72)], width, race, bevel=width * 0.06, coll=coll),
        plate(name + " cage", [circle(mid + t * 0.1, 72), circle(mid - t * 0.1, 72)], width * 0.44, cage, coll=coll),
    ]
    for i in range(balls):
        a = 2 * math.pi * i / balls
        parts.append(core.sphere(name + " ball", ball, (mid * math.cos(a), mid * math.sin(a), 0), steel, segs=24, coll=coll))
    core.parent(parts, root)
    return root
