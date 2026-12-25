"""E-Shara (once Ishara), the sign-language glove, as a finished product.

Rami, 2026-12-17: "a very realistic, elegant, nice, detailed, high quality
model" of the glove in the Ishara photos, made "neat, not cheap like a
prototype, no ugly wires ... like a real product". So the parts are the
prototype's (a flex sensor along each finger, a motion sensor on the back of
the hand, force pads on the fingertips, the controller, microphone and OLED
display at the wrist), and the wiring runs inside the fabric.

The hand is the CC0 MakeHuman base mesh (its right hand, cut a few
centimetres up the forearm, chronos-journey-blender/human-story/third-party/),
rigged here from the mesh's own joint markers. Everything else is built from
code: the knit shell, the sensor channels laid on the finger backs by ray
casting, the force pads, the motion-sensor pod and the wrist unit, all bound
to the rig so the fingers can close.

    blender -b --factory-startup --python glove-blender/build_ishara.py -- --blend

saves glove-blender/ishara_glove.blend. The exhibit film
(chronos-journey-blender/film/shots/exhibit_glove.py) imports this module and
calls build() and pose() itself.

Units are metres. The hand's frame: the wrist joint at the origin, +Y from
the elbow towards the fingers, +Z out of the back of the hand, the thumb on
-X (a right hand).
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
OBJ = os.path.join(
    REPO, "chronos-journey-blender", "human-story", "third-party", "makehuman-base.obj"
)
DISPLAY = os.path.join(HERE, "textures", "ishara-display.png")
MARK = os.path.join(HERE, "textures", "chronos-mark.png")  # make_display.py draws both
ROOT = "ISHARA_GLOVE"

FINGERS = ["thumb", "index", "middle", "ring", "little"]  # MakeHuman's finger-1 … finger-5
CUFF = 0.072  # how far the glove reaches up the forearm past the wrist joint
BAND = (-0.047, -0.017)  # the wrist band, along the forearm (y)
POD_Y = -0.031  # the wrist unit's centre
# The film studio (kit/core.py studio()) is set for lighter subjects; a black
# glove takes less key light, or it greys over and its gloss turns white.
STUDIO = {"key": 260, "rim": 1000, "fill": 55}


# --------------------------------------------------------------------------
# Reading the base mesh
# --------------------------------------------------------------------------


def read_obj(path):
    """Vertices (metres, Blender's Z up) and each group's faces, by vertex index."""
    verts, groups, current = [], {}, None
    with open(path) as f:
        for line in f:
            if line.startswith("v "):
                x, y, z = map(float, line.split()[1:4])
                verts.append(Vector((x * 0.1, -z * 0.1, y * 0.1)))  # decimetres, Y up
            elif line.startswith("g "):
                current = line.split()[1]
            elif line.startswith("f "):
                face = [int(t.split("/")[0]) - 1 for t in line.split()[1:]]
                groups.setdefault(current, []).append(face)
    return verts, groups


def centroid(verts, faces):
    idx = {i for f in faces for i in f}
    return sum((verts[i] for i in idx), Vector()) / len(idx)


def hand_frame(J):
    """The matrix that takes MakeHuman's coordinates into the hand's frame."""
    wrist = J["wrist"]
    Y = (wrist - J["elbow"]).normalized()
    n = (J["index1"] - wrist).cross(J["little1"] - wrist)
    # The thumb sits in front of the palm: the back of the hand faces away from it.
    if n.dot(J["thumb4"] - wrist) > 0:
        n = -n
    Z = (n - Y * n.dot(Y)).normalized()
    X = Y.cross(Z)
    rot = Matrix((X, Y, Z))  # rows: world -> local
    return rot.to_4x4() @ Matrix.Translation(-wrist)


def joints(verts, groups):
    side = "r"
    J = {
        "wrist": centroid(verts, groups[f"joint-{side}-hand"]),
        "elbow": centroid(verts, groups[f"joint-{side}-elbow"]),
    }
    for n, name in enumerate(FINGERS, start=1):
        for k in range(1, 5):
            J[f"{name}{k}"] = centroid(verts, groups[f"joint-{side}-finger-{n}-{k}"])
    return J


def hand_mesh(verts, groups, M, J):
    """The right hand and the end of the forearm, as a bmesh in the hand's frame."""
    bm = bmesh.new()
    made = {}
    for face in groups["body"]:
        vs = []
        for i in face:
            if i not in made:
                made[i] = bm.verts.new(M @ verts[i])
            vs.append(made[i])
        try:
            bm.faces.new(vs)
        except ValueError:
            pass
    bm.verts.ensure_lookup_table()
    # Cut across the forearm, then keep only what is joined to the hand.
    bmesh.ops.bisect_plane(
        bm,
        geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
        plane_co=(0, -CUFF, 0),
        plane_no=(0, 1, 0),
        clear_inner=True,
    )
    tip = M @ J["middle4"]
    seed = min(bm.verts, key=lambda v: (v.co - tip).length)
    keep, todo = {seed}, [seed]
    while todo:
        v = todo.pop()
        for e in v.link_edges:
            o = e.other_vert(v)
            if o not in keep:
                keep.add(o)
                todo.append(o)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------


def _mat(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    return mat, nodes, mat.node_tree.links, bsdf


def _set(bsdf, **values):
    for key, value in values.items():
        name = key.replace("_", " ")
        if isinstance(value, tuple) and len(value) == 3:
            value = (*value, 1.0)
        bsdf.inputs[name].default_value = value


def _bump(nodes, links, bsdf, height, strength, distance):
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    links.new(height, bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return bump


def _math(nodes, links, op, a, b=None, clamp=False):
    node = nodes.new("ShaderNodeMath")
    node.operation = op
    node.use_clamp = clamp
    for i, value in enumerate((a, b)):
        if value is None:
            continue
        if isinstance(value, (int, float)):
            node.inputs[i].default_value = value
        else:
            links.new(value, node.inputs[i])
    return node.outputs[0]


def knit_material(lo, size):
    """The glove: a fine black technical knit, its fuzz catching the light at the edges.

    Every pattern is drawn on the glove's undeformed shape (Generated
    coordinates, turned back into metres with its bounds lo and size), so the
    knit stays put on the fabric as the fingers bend. The wales (the knit's
    columns) run along the fingers. The cuff past the wrist band is a rib
    knit: ribs along the arm, made from the angle round the forearm (the Y
    axis), so there is no seam.
    """
    mat, nodes, links, bsdf = _mat("ishara knit")
    _set(
        bsdf,
        Base_Color=(0.006, 0.0062, 0.0068),
        Roughness=0.92,
        Specular_IOR_Level=0.15,
        Sheen_Weight=0.32,
        Sheen_Roughness=0.4,
        Sheen_Tint=(0.5, 0.53, 0.58),
    )
    tex = nodes.new("ShaderNodeTexCoord")
    metres = nodes.new("ShaderNodeVectorMath")
    metres.operation = "MULTIPLY_ADD"
    links.new(tex.outputs["Generated"], metres.inputs[0])
    metres.inputs[1].default_value = tuple(size)
    metres.inputs[2].default_value = tuple(lo)
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(metres.outputs[0], sep.inputs[0])
    # The knit's loops, too small to see one by one: a fine, slightly stretched grain.
    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 2400
    grain.inputs["Detail"].default_value = 3
    grain.inputs["Roughness"].default_value = 0.55
    links.new(metres.outputs[0], grain.inputs["Vector"])
    fibre = nodes.new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value = 700
    fibre.inputs["Detail"].default_value = 2
    links.new(metres.outputs[0], fibre.inputs["Vector"])
    # Rib knit on the cuff: 72 ribs round the arm, from just past the band.
    angle = _math(nodes, links, "ARCTAN2", sep.outputs["Z"], sep.outputs["X"])
    ribs = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", angle, 72.0))
    ribs = _math(nodes, links, "ABSOLUTE", ribs)
    ribs = _math(nodes, links, "POWER", ribs, 0.6)
    cuff = _math(nodes, links, "LESS_THAN", sep.outputs["Y"], BAND[0] - 0.0015)
    rib_height = _math(nodes, links, "MULTIPLY", ribs, cuff)
    height = _math(
        nodes,
        links,
        "ADD",
        _math(nodes, links, "MULTIPLY", grain.outputs["Fac"], 0.35),
        _math(nodes, links, "MULTIPLY", fibre.outputs["Fac"], 0.12),
    )
    height = _math(nodes, links, "ADD", height, _math(nodes, links, "MULTIPLY", rib_height, 1.4))
    # Fine creases across the finger joints, irregular like real cloth.
    crease = nodes.new("ShaderNodeAttribute")
    crease.attribute_name = "crease"
    along = nodes.new("ShaderNodeAttribute")
    along.attribute_name = "along"
    wobble = nodes.new("ShaderNodeTexNoise")
    wobble.inputs["Scale"].default_value = 260
    links.new(metres.outputs[0], wobble.inputs["Vector"])
    patchy = nodes.new("ShaderNodeTexNoise")
    patchy.inputs["Scale"].default_value = 90
    links.new(metres.outputs[0], patchy.inputs["Vector"])
    phase = _math(nodes, links, "ADD", _math(nodes, links, "MULTIPLY", along.outputs["Fac"], 2 * math.pi / 0.0021), _math(nodes, links, "MULTIPLY", wobble.outputs["Fac"], 8.0))
    folds = _math(nodes, links, "POWER", _math(nodes, links, "ABSOLUTE", _math(nodes, links, "SINE", phase)), 3.0)
    folds = _math(nodes, links, "MULTIPLY", folds, _math(nodes, links, "POWER", patchy.outputs["Fac"], 1.5))
    height = _math(nodes, links, "SUBTRACT", height, _math(nodes, links, "MULTIPLY", _math(nodes, links, "MULTIPLY", folds, crease.outputs["Fac"]), 2.4))
    # The wales: fine columns along the fingers, drawn on whichever pair of
    # axes faces the surface (across X on the back and palm, across Z on the sides).
    geo = nodes.new("ShaderNodeNewGeometry")
    to_obj = nodes.new("ShaderNodeVectorTransform")
    to_obj.vector_type = "NORMAL"
    to_obj.convert_from = "WORLD"
    to_obj.convert_to = "OBJECT"
    links.new(geo.outputs["Normal"], to_obj.inputs["Vector"])
    nsep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(to_obj.outputs["Vector"], nsep.inputs[0])
    wale = 2 * math.pi / 0.00078
    face_z = _math(nodes, links, "ABSOLUTE", nsep.outputs["Z"])
    face_x = _math(nodes, links, "ABSOLUTE", nsep.outputs["X"])
    across_x = _math(nodes, links, "ABSOLUTE", _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", sep.outputs["X"], wale)))
    across_z = _math(nodes, links, "ABSOLUTE", _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", sep.outputs["Z"], wale)))
    wales = _math(nodes, links, "ADD", _math(nodes, links, "MULTIPLY", across_x, face_z), _math(nodes, links, "MULTIPLY", across_z, face_x))
    not_cuff = _math(nodes, links, "SUBTRACT", 1.0, cuff)
    height = _math(nodes, links, "ADD", height, _math(nodes, links, "MULTIPLY", _math(nodes, links, "MULTIPLY", wales, not_cuff), 0.45))
    _bump(nodes, links, bsdf, height, 0.42, 0.00035)
    # The ribs: their valleys a touch darker.
    shade = nodes.new("ShaderNodeMix")
    shade.data_type = "RGBA"
    links.new(_math(nodes, links, "MULTIPLY", _math(nodes, links, "SUBTRACT", 1.0, ribs), cuff), shade.inputs["Factor"])
    shade.inputs["A"].default_value = (0.0075, 0.0078, 0.0085, 1)
    shade.inputs["B"].default_value = (0.004, 0.004, 0.0045, 1)
    links.new(shade.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def band_material():
    """The wrist band: a soft-touch moulded elastomer, finer and a little smoother than the knit."""
    mat, nodes, links, bsdf = _mat("ishara band")
    _set(
        bsdf,
        Base_Color=(0.009, 0.0093, 0.01),
        Roughness=0.6,
        Specular_IOR_Level=0.35,
    )
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3800
    noise.inputs["Detail"].default_value = 2
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    _bump(nodes, links, bsdf, noise.outputs["Fac"], 0.12, 0.0001)
    return mat


def aluminium_material(name="ishara aluminium", colour=(0.07, 0.072, 0.078), rough=0.3):
    """Bead-blasted, dark anodised aluminium."""
    mat, nodes, links, bsdf = _mat(name)
    _set(bsdf, Base_Color=colour, Metallic=1.0, Roughness=rough)
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9000
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    _bump(nodes, links, bsdf, noise.outputs["Fac"], 0.05, 0.00004)
    return mat


def glass_material():
    """The display: black cover glass over an OLED panel."""
    mat, nodes, links, bsdf = _mat("ishara display")
    _set(
        bsdf,
        Base_Color=(0.0, 0.0, 0.0),
        Roughness=0.04,
        Specular_IOR_Level=0.25,
        Coat_Weight=0.4,
        Coat_Roughness=0.02,
        Emission_Strength=2.6,
    )
    if os.path.isfile(DISPLAY):
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(DISPLAY, check_existing=True)
        tex.interpolation = "Cubic"
        uv = nodes.new("ShaderNodeUVMap")
        uv.uv_map = "display"
        links.new(uv.outputs["UV"], tex.inputs["Vector"])
        links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    return mat


def sensor_material():
    """The flex-sensor channels: glossy black TPU over the sensor's copper ladder."""
    mat, nodes, links, bsdf = _mat("ishara sensor")
    _set(
        bsdf,
        Base_Color=(0.012, 0.012, 0.014),
        Roughness=0.6,
        Specular_IOR_Level=0.25,
        Coat_Weight=0.15,
        Coat_Roughness=0.35,
        Coat_IOR=1.5,
    )
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "strip"
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(uv.outputs["UV"], sep.inputs[0])
    # The ladder: rungs every 1.4 mm, inside the middle third of the strip.
    rungs = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", sep.outputs["X"], 2 * math.pi / 0.0014))
    rungs = _math(nodes, links, "GREATER_THAN", rungs, 0.35)
    across = _math(nodes, links, "ABSOLUTE", sep.outputs["Y"])
    inside = _math(nodes, links, "LESS_THAN", across, 0.42)
    rails = _math(
        nodes,
        links,
        "MULTIPLY",
        _math(nodes, links, "GREATER_THAN", across, 0.46),
        _math(nodes, links, "LESS_THAN", across, 0.56),
    )
    top_uv = nodes.new("ShaderNodeUVMap")
    top_uv.uv_map = "top"
    top_sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(top_uv.outputs["UV"], top_sep.inputs[0])
    top = _math(nodes, links, "GREATER_THAN", top_sep.outputs["X"], 0.5)  # the top face only
    ladder = _math(nodes, links, "MAXIMUM", _math(nodes, links, "MULTIPLY", rungs, inside), rails)
    ladder = _math(nodes, links, "MULTIPLY", ladder, top)
    copper = nodes.new("ShaderNodeMix")
    copper.data_type = "RGBA"
    links.new(_math(nodes, links, "MULTIPLY", ladder, 0.24), copper.inputs["Factor"])
    copper.inputs["A"].default_value = (0.012, 0.012, 0.014, 1)
    copper.inputs["B"].default_value = (0.3, 0.12, 0.05, 1)
    links.new(copper.outputs["Result"], bsdf.inputs["Base Color"])
    links.new(_math(nodes, links, "MULTIPLY", ladder, 0.3), bsdf.inputs["Metallic"])
    return mat


def pad_material():
    """The fingertip force pads: matte silicone with fine rings."""
    mat, nodes, links, bsdf = _mat("ishara pad")
    _set(bsdf, Base_Color=(0.028, 0.029, 0.032), Roughness=0.48, Specular_IOR_Level=0.5)
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "strip"
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(uv.outputs["UV"], sep.inputs[0])
    r = _math(nodes, links, "SQRT", _math(nodes, links, "ADD", _math(nodes, links, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]), _math(nodes, links, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"])))
    rings = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", r, 2 * math.pi / 0.0008))
    _bump(nodes, links, bsdf, rings, 0.12, 0.00005)
    return mat


def printed_aluminium_material():
    """The motion sensor's pod: the same aluminium, the Chronos mark pad-printed in pale grey."""
    mat = aluminium_material("ishara aluminium printed")
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    if not os.path.isfile(MARK):
        return mat
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(MARK, check_existing=True)
    tex.image.colorspace_settings.name = "Non-Color"
    tex.interpolation = "Cubic"
    tex.extension = "CLIP"
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "display"
    links.new(uv.outputs["UV"], tex.inputs["Vector"])
    # Only the top face: the mask is flat-projected, the sides would smear it.
    geo = nodes.new("ShaderNodeNewGeometry")
    up = nodes.new("ShaderNodeVectorMath")
    up.operation = "DOT_PRODUCT"
    xf = nodes.new("ShaderNodeVectorTransform")
    xf.vector_type = "NORMAL"
    xf.convert_from = "WORLD"
    xf.convert_to = "OBJECT"
    links.new(geo.outputs["Normal"], xf.inputs["Vector"])
    links.new(xf.outputs["Vector"], up.inputs[0])
    up.inputs[1].default_value = (0, 0, 1)
    face = _math(nodes, links, "GREATER_THAN", up.outputs["Value"], 0.5)
    ink = _math(nodes, links, "MULTIPLY", tex.outputs["Color"], face)
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    links.new(ink, mix.inputs["Factor"])
    mix.inputs["A"].default_value = (0.07, 0.072, 0.078, 1)
    mix.inputs["B"].default_value = (0.42, 0.43, 0.45, 1)
    links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    links.new(_math(nodes, links, "SUBTRACT", 1.0, ink), bsdf.inputs["Metallic"])
    links.new(_math(nodes, links, "ADD", 0.3, _math(nodes, links, "MULTIPLY", ink, 0.25)), bsdf.inputs["Roughness"])
    return mat


def webbing_material():
    """The pull loop at the cuff: woven webbing in the Chronos red (#b12129)."""
    mat, nodes, links, bsdf = _mat("ishara webbing")
    _set(
        bsdf,
        Base_Color=(0.26, 0.006, 0.01),
        Roughness=0.75,
        Sheen_Weight=0.25,
        Sheen_Roughness=0.4,
        Sheen_Tint=(0.9, 0.4, 0.4),
    )
    coord = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coord.outputs["Object"], sep.inputs[0])
    weave = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", sep.outputs["Y"], 2 * math.pi / 0.0007))
    warp = _math(nodes, links, "SINE", _math(nodes, links, "MULTIPLY", sep.outputs["X"], 2 * math.pi / 0.00045))
    _bump(nodes, links, bsdf, _math(nodes, links, "ADD", weave, _math(nodes, links, "MULTIPLY", warp, 0.4)), 0.35, 0.00008)
    return mat


def port_material():
    mat, nodes, links, bsdf = _mat("ishara port")
    _set(bsdf, Base_Color=(0.004, 0.004, 0.005), Roughness=0.6)
    return mat


# --------------------------------------------------------------------------
# Geometry helpers
# --------------------------------------------------------------------------


def _object(name, bm, mats, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    if smooth:
        mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    return obj


def _subsurf(obj, levels=1, render=None):
    mod = obj.modifiers.new("Subdivision", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels if render is None else render
    return mod


def sweep(points, normals, half_width, height, embed=0.0004, steps=14, power=4.0, round_ends=True):
    """A soft, flat-topped strip laid along a path on a surface, with rounded ends.

    UV "strip": x is the distance along it, y runs -1…1 across it, z is 1 on
    the top face (the material draws the sensor's ladder there).
    """
    n = len(points)
    length = [0.0]
    for i in range(1, n):
        length.append(length[-1] + (points[i] - points[i - 1]).length)
    total = length[-1]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("strip")
    rings = []
    for i in range(n):
        p, nor = points[i], normals[i]
        t = (points[min(i + 1, n - 1)] - points[max(i - 1, 0)]).normalized()
        side = t.cross(nor).normalized()
        nor = side.cross(t).normalized()
        end = min(length[i], total - length[i])
        k = 1.0
        if round_ends:
            k = math.sqrt(max(0.0, 1.0 - (1.0 - min(end / half_width, 1.0)) ** 2))
            k = max(k, 0.08)
        ring = []
        for j in range(steps + 1):
            a = math.pi * (1 - j / steps)
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / power), c)
            z = abs(s) ** (2 / power)
            pos = p + side * (x * half_width * k) + nor * (z * height * k ** 0.5)
            ring.append((bm.verts.new(pos), (length[i], x, 1.0)))
        for x in (1.0, -1.0):
            pos = p + side * (x * half_width * k) - nor * embed
            ring.append((bm.verts.new(pos), (length[i], x, 0.0)))
        rings.append(ring)
    m = len(rings[0])
    for i in range(n - 1):
        for j in range(m):
            a, b = rings[i][j], rings[i][(j + 1) % m]
            c, d = rings[i + 1][(j + 1) % m], rings[i + 1][j]
            face = bm.faces.new((a[0], b[0], c[0], d[0]))
            for loop, src in zip(face.loops, (a, b, c, d)):
                loop[uv].uv = (src[1][0], src[1][1])
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        verts = [v for v, _ in ring]
        face = bm.faces.new(list(reversed(verts)) if flip else verts)
        for loop in face.loops:
            loop[uv].uv = (0, 0)
    # The UV's z (top face or not) rides in a second map's x.
    top = bm.loops.layers.uv.new("top")
    lookup = {v: info for ring in rings for v, info in ring}
    for face in bm.faces:
        for loop in face.loops:
            loop[top].uv = (lookup.get(loop.vert, (0, 0, 0))[2], 0)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def stone(ax, ay, profile, n=4.0, segments=72, cap_rings=6, dome=0.0):
    """A rounded "superellipse" body: plan half-sizes ax, ay; `profile` is a
    list of (inset, z) from the bottom up the side and over the top edge; the
    top is closed by rings towards the centre, domed by `dome`.

    UV "display": the plan position mapped to 0…1.
    """
    bm = bmesh.new()

    def ring(inset, z, scale=1.0):
        out = []
        for j in range(segments):
            a = 2 * math.pi * j / segments
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / n), c) * (ax - inset) * scale
            y = math.copysign(abs(s) ** (2 / n), s) * (ay - inset) * scale
            out.append(bm.verts.new((x, y, z)))
        return out

    rings = [ring(i, z) for i, z in profile]
    inset, z = profile[-1]
    for k in range(1, cap_rings):
        f = 1 - k / cap_rings
        rings.append(ring(inset, z + dome * (1 - f * f), f))
    centre = bm.verts.new((0, 0, z + dome))
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(segments):
            bm.faces.new((r0[j], r0[(j + 1) % segments], r1[(j + 1) % segments], r1[j]))
    for j in range(segments):
        bm.faces.new((rings[-1][j], rings[-1][(j + 1) % segments], centre))
    bottom = bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.triangulate(bm, faces=[bottom])
    uv = bm.loops.layers.uv.new("display")
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv].uv = (0.5 + co.x / (2 * ax), 0.5 + co.y / (2 * ay))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def bend(bm, radius):
    """Wrap a part round a cylinder along Y (a wrist), its bottom on the cylinder."""
    for v in bm.verts:
        x, y, z = v.co
        a = x / radius
        v.co = Vector(((radius + z) * math.sin(a), y, (radius + z) * math.cos(a) - radius))


def surface_frame(bvh, origin, direction, along):
    """Where a ray from inside the hand leaves it, and a frame there (Z out, Y along)."""
    hit, normal, _, _ = bvh.ray_cast(origin, direction, 0.1)
    if hit is None:
        raise RuntimeError(f"no surface from {tuple(origin)} towards {tuple(direction)}")
    z = normal.normalized()
    y = (along - z * along.dot(z)).normalized()
    x = y.cross(z)
    return hit, Matrix((x, y, z)).transposed()


def place(bm, location, frame):
    m = Matrix.Translation(location) @ frame.to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=list(bm.verts))


# --------------------------------------------------------------------------
# The glove
# --------------------------------------------------------------------------


def crease_attributes(mesh, local):
    """Where the knit gathers into fine creases: across each finger joint.

    Two point attributes for the knit material: "crease" (0…1, strongest
    over a joint, more on the back of the finger than the palm side) and
    "along" (metres along the finger, so the creases run across it).
    """
    chains = {name: [local[f"{name}{k}"] for k in range(1, 5)] for name in FINGERS}
    crease = mesh.attributes.new("crease", "FLOAT", "POINT")
    along = mesh.attributes.new("along", "FLOAT", "POINT")
    for v in mesh.vertices:
        best = (1.0, None, 0.0, None)
        for name, chain in chains.items():
            run = 0.0
            for a, b in zip(chain, chain[1:]):
                ab = b - a
                t = max(0.0, min(1.0, (v.co - a).dot(ab) / ab.length_squared))
                d = (v.co - (a + ab * t)).length
                if d < best[0]:
                    best = (d, name, run + ab.length * t, ab.normalized())
                run += ab.length
        d, name, s_along, axis = best
        if name is None or d > 0.013:
            continue
        chain = chains[name]
        joints_at = [0.0, (chain[1] - chain[0]).length, (chain[1] - chain[0]).length + (chain[2] - chain[1]).length]
        if name == "thumb":
            joints_at = joints_at[1:]
        w = sum(math.exp(-(((s_along - j) / 0.0032) ** 2)) for j in joints_at)
        up = Vector((-0.75, 0.0, 0.66)) if name == "thumb" else Vector((0, 0, 1))
        up = (up - axis * up.dot(axis)).normalized()
        facing = v.normal.dot(up)
        side = max(0.0, facing) + 0.4 * max(0.0, -facing)
        crease.data[v.index].value = min(1.0, w) * side
        along.data[v.index].value = s_along


def _rig(J, M):
    """An armature from MakeHuman's joint markers: forearm, hand and three bones a finger."""
    arm = bpy.data.armatures.new("IsharaRig")
    rig = bpy.data.objects.new("IsharaRig", arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones
    forearm = eb.new("forearm")
    forearm.head, forearm.tail = (0, -CUFF - 0.02, 0), (0, 0, 0)
    hand = eb.new("hand")
    hand.head, hand.tail = (0, 0, 0), M @ J["middle1"]
    hand.parent = forearm
    hand.align_roll(Vector((0, 0, 1)))
    thumb_up = Vector((-0.75, 0.0, 0.66)).normalized()
    for name in FINGERS:
        parent = hand
        for k in range(1, 4):
            b = eb.new(f"{name}.{k}")
            b.head, b.tail = M @ J[f"{name}{k}"], M @ J[f"{name}{k + 1}"]
            b.parent = parent
            b.use_connect = k > 1
            b.align_roll(thumb_up if name == "thumb" else Vector((0, 0, 1)))
            parent = b
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


# Each finger's bend, degrees per bone (base, middle, tip), at rest and closed.
REST = {
    "thumb": (6, 8, 6),
    "index": (6, 8, 4),
    "middle": (8, 10, 5),
    "ring": (10, 12, 6),
    "little": (12, 14, 8),
}
CLOSED = {
    "thumb": (14, 22, 18),
    "index": (38, 52, 30),
    "middle": (44, 58, 34),
    "ring": (48, 62, 36),
    "little": (52, 64, 38),
}
# Fingers drawn a little together (MakeHuman's hand is spread), degrees.
SPREAD = {"thumb": -8, "index": -2.5, "middle": 0, "ring": 2.5, "little": 5}
WRIST = 14  # the hand raised a little at the wrist: MakeHuman's droops


def clear_screen(lights):
    """Keep the studio's soft boxes out of the display's reflection.

    A product photographer flags them off the screen; here light linking
    leaves the display out of their light, so its glass mirrors only the
    dark studio and the translation stays legible.
    """
    screen = bpy.data.objects.get("Ishara_display")
    if not screen:
        return
    flagged = bpy.data.collections.new("ishara screen flag")
    flagged.objects.link(screen)
    for item in flagged.collection_objects:
        item.light_linking.link_state = "EXCLUDE"
    for light in lights:
        light.light_linking.receiver_collection = flagged


def pose(rig, closure=0.0):
    """Bend the fingers: 0 is a relaxed open hand, 1 a hand closing to a loose grip.

    `closure` is one number for the whole hand, or a finger's own by its name:
    {"index": 1.0} bends the index and leaves the others open.
    """
    hand = rig.pose.bones["hand"]
    hand.rotation_mode = "XYZ"
    hand.rotation_euler = (math.radians(WRIST), 0, 0)
    for name in FINGERS:
        t = closure.get(name, 0.0) if isinstance(closure, dict) else closure
        for k in range(1, 4):
            pb = rig.pose.bones[f"{name}.{k}"]
            pb.rotation_mode = "XYZ"
            bend_deg = REST[name][k - 1] + (CLOSED[name][k - 1] - REST[name][k - 1]) * t
            spread = SPREAD[name] if k == 1 else 0
            pb.rotation_euler = (-math.radians(bend_deg), 0, math.radians(spread))
    bpy.context.view_layer.update()


def _copy_weights(target, source, source_bvh, source_mesh):
    """Give a part the glove's weights at the nearest point of the glove."""
    groups = {g.index: g.name for g in source.vertex_groups}
    for name in groups.values():
        if name not in target.vertex_groups:
            target.vertex_groups.new(name=name)
    for v in target.data.vertices:
        _, _, index, _ = source_bvh.find_nearest(v.co)
        poly = source_mesh.polygons[index]
        acc = {}
        for vi in poly.vertices:
            for g in source_mesh.vertices[vi].groups:
                acc[groups[g.group]] = acc.get(groups[g.group], 0) + g.weight / len(poly.vertices)
        for name, w in acc.items():
            if w > 0.001:
                target.vertex_groups[name].add([v.index], w, "REPLACE")


def _bind(obj, rig, bone=None):
    if bone:
        group = obj.vertex_groups.new(name=bone)
        group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    obj.modifiers.move(len(obj.modifiers) - 1, 0)  # the armature first, then any smoothing
    obj.parent = rig


def build(collection=None):
    """Build the glove under an empty named ISHARA_GLOVE. Returns (root, rig)."""
    scene = bpy.context.scene
    coll = collection or scene.collection
    verts, groups = read_obj(OBJ)
    J = joints(verts, groups)
    M = hand_frame(J)
    local = {k: M @ v for k, v in J.items()}

    # The shell: the hand, its fine detail (nails, creases) smoothed away as a
    # knit glove does, and made 1.3 mm thicker all round.
    bm = hand_mesh(verts, groups, M, J)
    boundary = [v for v in bm.verts if v.is_boundary]
    inner = [v for v in bm.verts if not v.is_boundary]
    bmesh.ops.smooth_laplacian_vert(
        bm, verts=inner, lambda_factor=0.6, lambda_border=0.0,
        use_x=True, use_y=True, use_z=True, preserve_volume=True,
    )
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * 0.0013
    for v in boundary:  # the cuff's edge stays square to the arm
        v.co.y = -CUFF
    lo = Vector((min(v.co[i] for v in bm.verts) for i in range(3)))
    hi = Vector((max(v.co[i] for v in bm.verts) for i in range(3)))
    knit = knit_material(lo, hi - lo)
    glove = _object("Ishara_knit", bm, [knit])
    coll.objects.link(glove)
    crease_attributes(glove.data, local)

    rig = _rig(J, M)
    if rig.name not in coll.objects:
        coll.objects.link(rig)
        scene.collection.objects.unlink(rig)
    # Bone heat weights, like an artist's automatic weights.
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    glove.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    if not any(len(v.groups) for v in glove.data.vertices):
        raise RuntimeError("automatic weights failed")
    _subsurf(glove, 1, 2)
    solid = glove.modifiers.new("Thickness", "SOLIDIFY")
    solid.thickness = 0.0011
    solid.offset = -1
    solid.use_rim = True

    # The rest-pose surface everything is laid on (the glove as rendered,
    # without the inside its thickness adds).
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    solid.show_viewport = False
    deps.update()
    bvh = BVHTree.FromObject(glove, deps)
    # The wrist band, cut from the glove's own surface (thickened below).
    band_bm = bmesh.new()
    band_bm.from_mesh(glove.evaluated_get(deps).to_mesh())
    glove.evaluated_get(deps).to_mesh_clear()
    solid.show_viewport = True
    src_mesh = glove.data
    src_bvh = BVHTree.FromPolygons([v.co for v in src_mesh.vertices], [p.vertices for p in src_mesh.polygons])

    parts = []

    # Flex sensors: a channel down the back of each finger, from over the
    # knuckle to just short of the tip.
    sensor = sensor_material()
    for name in FINGERS:
        chain = [local[f"{name}{k}"] for k in range(1, 5)]
        if name == "thumb":
            chain = chain[1:]
            up = Vector((-0.75, 0.0, 0.66)).normalized()
        else:
            up = Vector((0, 0, 1))
        d0 = (chain[1] - chain[0]).normalized()
        start = chain[0] - d0 * (0.004 if name != "thumb" else 0.0)
        dn = (chain[-1] - chain[-2]).normalized()
        end = chain[-1] - dn * 0.0085
        path = [start] + chain[1:-1] + [end]
        seglen = [(b - a).length for a, b in zip(path, path[1:])]
        total = sum(seglen)
        samples = 64
        pts, nors = [], []
        for i in range(samples):
            s = total * i / (samples - 1)
            j = 0
            while j < len(seglen) - 1 and s > seglen[j]:
                s -= seglen[j]
                j += 1
            a, b = path[j], path[j + 1]
            p = a + (b - a) * min(s / seglen[j], 1.0)
            d = (b - a).normalized()
            out = (up - d * up.dot(d)).normalized()
            hit, normal, _, _ = bvh.ray_cast(p, out, 0.05)
            if hit is None:
                continue
            pts.append(hit)
            nors.append(normal)
        # Smooth the path over the knuckles, then put it back on the surface.
        for _ in range(4):
            pts = [pts[0]] + [(pts[i - 1] + pts[i] * 2 + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
        laid, lnors = [], []
        for p in pts:
            hit, normal, _, _ = bvh.find_nearest(p)
            laid.append(hit + normal * 0.00015)
            lnors.append(normal)
        width = 0.0026 if name != "little" else 0.0023
        strip = _object(f"Ishara_flex_{name}", sweep(laid, lnors, width, 0.0009), [sensor])
        coll.objects.link(strip)
        parts.append(strip)

    # Force pads on the fingertips' pads (the palm side).
    pad = pad_material()
    for name in FINGERS:
        a, b = local[f"{name}3"], local[f"{name}4"]
        d = (b - a).normalized()
        up = Vector((-0.75, 0.0, 0.66)).normalized() if name == "thumb" else Vector((0, 0, 1))
        down = -(up - d * up.dot(d)).normalized()
        centre = a + (b - a) * 0.52
        hit, frame = surface_frame(bvh, centre, down, d)
        radius = 0.0046 if name != "little" else 0.0038
        disc = _pad_disc(bvh, hit, frame, radius)
        obj = _object(f"Ishara_pad_{name}", disc, [pad])
        coll.objects.link(obj)
        parts.append(obj)

    # The motion sensor: a small pod on the back of the hand, the Chronos
    # mark printed on it.
    alu = aluminium_material()
    imu_at = (local["index1"] + local["little1"]) / 2 * 0.62
    hit, frame = surface_frame(bvh, imu_at - Vector((0, 0, 0.01)), Vector((0, 0, 1)), Vector((0, 1, 0)))
    imu = stone(0.0095, 0.0075, [(0.0012, -0.0004), (0.0003, 0.0004), (0, 0.0012), (0, 0.0022), (0.0004, 0.0031), (0.0012, 0.0036)], dome=0.0003)
    bend(imu, 0.06)
    place(imu, hit, frame)
    imu_obj = _object("Ishara_motion_sensor", imu, [printed_aluminium_material()])
    coll.objects.link(imu_obj)

    # A pull loop of red webbing at the cuff's edge, on the back of the arm.
    hit, frame = surface_frame(bvh, Vector((0, -CUFF + 0.004, -0.004)), Vector((0, 0, 1)), Vector((0, 1, 0)))
    ends = [bvh.ray_cast(Vector((x, -CUFF + 0.004, -0.004)), Vector((0, 0, 1)), 0.1)[0] for x in (-0.012, 0.012)]
    loop = stone(0.0042, 0.0085, [(0.0004, -0.0003), (0.0, 0.0002), (0.0, 0.0008), (0.0004, 0.0012)], segments=48, cap_rings=3)
    bmesh.ops.transform(loop, matrix=Matrix.Translation((0, -0.0058, 0)), verts=list(loop.verts))
    bend(loop, max(0.02, min(_circle_radius(ends[0], hit, ends[1]), 0.08)))
    place(loop, hit, frame)
    loop_obj = _object("Ishara_pull_loop", loop, [webbing_material()])
    coll.objects.link(loop_obj)

    # The wrist band: the glove's surface between two cuts across the arm.
    geom = list(band_bm.verts) + list(band_bm.edges) + list(band_bm.faces)
    bmesh.ops.bisect_plane(band_bm, geom=geom, plane_co=(0, BAND[0], 0), plane_no=(0, 1, 0), clear_inner=True)
    geom = list(band_bm.verts) + list(band_bm.edges) + list(band_bm.faces)
    bmesh.ops.bisect_plane(band_bm, geom=geom, plane_co=(0, BAND[1], 0), plane_no=(0, 1, 0), clear_outer=True)
    band = _object("Ishara_band", band_bm, [band_material()])
    coll.objects.link(band)
    mod = band.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = 0.0024
    mod.offset = 1
    mod.use_rim = True
    mod.use_even_offset = True
    _subsurf(band, 2)

    # The wrist unit: controller, microphone and display in one curved pod.
    hit, frame = surface_frame(bvh, Vector((0, POD_Y, -0.005)), Vector((0, 0, 1)), Vector((0, 1, 0)))
    xs = []
    for x in (-0.016, 0.016):
        h2, _, _, _ = bvh.ray_cast(Vector((x, POD_Y, -0.005)), Vector((0, 0, 1)), 0.1)
        xs.append(h2)
    radius = _circle_radius(xs[0], hit, xs[1])
    radius = max(0.03, min(radius, 0.09))
    base = hit + frame.col[2] * 0.0021
    w, h = 0.0205, 0.0175
    housing = stone(
        w, h,
        [(0.0016, -0.0006), (0.0005, 0.0004), (0.0, 0.0016), (0.0, 0.0072), (0.00035, 0.0082), (0.0011, 0.0088), (0.0022, 0.0090), (0.0024, 0.0086)],
        n=4.2, segments=96, cap_rings=4,
    )
    bend(housing, radius)
    place(housing, base, frame)
    housing_obj = _object("Ishara_wrist_unit", housing, [alu])
    coll.objects.link(housing_obj)
    glass = stone(
        w - 0.0024, h - 0.0024,
        [(0.0, 0.0084), (0.0002, 0.00905), (0.0008, 0.0094)],
        n=4.2, segments=96, cap_rings=8, dome=0.00025,
    )
    bend(glass, radius)
    place(glass, base, frame)
    glass_obj = _object("Ishara_display", glass, [glass_material()])
    coll.objects.link(glass_obj)
    # A USB-C port on the end towards the elbow, two microphone holes on the
    # little-finger side, a button on the thumb side.
    portmat = port_material()

    def fixture(name, bm_part, rot, at, mat):
        bmesh.ops.transform(bm_part, matrix=Matrix.Translation(at) @ rot, verts=list(bm_part.verts))
        bend(bm_part, radius)
        place(bm_part, base, frame)
        obj = _object(name, bm_part, [mat])
        coll.objects.link(obj)
        fixtures.append(obj)

    fixtures = []
    fixture("Ishara_usb_c", stone(0.0042, 0.0013, [(0, 0), (0, 0.0003)], segments=32, cap_rings=2),
            Matrix.Rotation(math.radians(90), 4, "X"), (0, -h + 0.00025, 0.0044), portmat)
    for i, dy in enumerate((-0.0026, 0.0026)):
        fixture(f"Ishara_microphone_{i}", stone(0.00045, 0.00045, [(0, 0), (0, 0.0003)], segments=16, cap_rings=2),
                Matrix.Rotation(math.radians(90), 4, "Y"), (w - 0.00025, dy, 0.0044), portmat)
    fixture("Ishara_button", stone(0.0009, 0.0040, [(0.0003, 0), (0, 0.0003), (0, 0.0010), (0.0003, 0.0013)], segments=32, cap_rings=2),
            Matrix.Rotation(math.radians(-90), 4, "Y"), (-w + 0.0003, 0.0015, 0.0044),
            aluminium_material("ishara button", (0.12, 0.12, 0.13), 0.22))

    # Bind everything to the rig.
    glove.parent = rig
    for obj in parts:
        _copy_weights(obj, glove, src_bvh, src_mesh)
        _bind(obj, rig)
    _bind(imu_obj, rig, "hand")
    for obj in (band, housing_obj, glass_obj, loop_obj, *fixtures):
        _bind(obj, rig, "forearm")
    root = bpy.data.objects.new(ROOT, None)
    coll.objects.link(root)
    rig.parent = root
    pose(rig, 0.0)
    return root, rig


def _pad_disc(bvh, centre, frame, radius, height=0.0006, rings=6, segments=40):
    """A thin silicone disc that follows the fingertip's curve."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("strip")
    x, y, z = frame.col[0], frame.col[1], frame.col[2]
    grid = []
    for k in range(rings + 2):
        r = radius * min(k / rings, 1.0)
        lift = height * (1 - (r / radius) ** 6) ** 0.25 if k <= rings else -0.0004
        ring = []
        for j in range(segments if k else 1):
            a = 2 * math.pi * j / segments
            off = x * (r * math.cos(a)) + y * (r * math.sin(a))
            hit, normal, _, _ = bvh.ray_cast(centre + off + z * 0.01, -z, 0.03)
            if hit is None:
                hit, normal = centre + off, z
            v = bm.verts.new(hit + normal * (lift + 0.0001))
            ring.append((v, (r * math.cos(a), r * math.sin(a))))
        grid.append(ring)
    for j in range(segments):
        a, b = grid[1][j], grid[1][(j + 1) % segments]
        f = bm.faces.new((grid[0][0][0], a[0], b[0]))
        for loop, src in zip(f.loops, (grid[0][0], a, b)):
            loop[uv].uv = src[1]
    for k in range(1, rings + 1):
        for j in range(segments):
            quad = (grid[k][j], grid[k][(j + 1) % segments], grid[k + 1][(j + 1) % segments], grid[k + 1][j])
            f = bm.faces.new([q[0] for q in quad])
            for loop, src in zip(f.loops, quad):
                loop[uv].uv = src[1]
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def _circle_radius(a, b, c):
    """The radius of the circle through three points (in the XZ plane)."""
    ab, bc, ca = (a - b).length, (b - c).length, (c - a).length
    area = abs((b - a).cross(c - a).length) / 2
    return ab * bc * ca / (4 * area) if area > 1e-9 else 1.0


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root, rig = build()
    print("[ishara] built", root.name, len(root.children_recursive), "objects")
    if "--blend" in argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "ishara_glove.blend"), compress=True)
