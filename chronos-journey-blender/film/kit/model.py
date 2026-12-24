"""The film's set: one architect's scale model of the Lebanese coast, at 1:300, on a workbench.

Everything in it is what a model maker would use: plywood cut layer by layer
for the mountain, card and basswood for the buildings, tinted resin for the
sea, printed figures, dyed sponge for the trees. Nothing is quite straight,
because nothing glued by hand is. The shots light it, move its parts and film
it with a macro lens. make_terrain.py cuts the layers.
"""

import json
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from . import bench, core, props

MADE = os.path.join(core.REPO, ".cache", "film", "made", "model")
S = 1 / 300  # the model's scale
FLOOR = 0.0107  # one storey
RED = core.srgb("#b3201f")

DATA = None
SHEETS = None


def load():
    global DATA, SHEETS
    with open(os.path.join(MADE, "model.json")) as f:
        DATA = json.load(f)
    SHEETS = np.load(os.path.join(MADE, "sheets.npy"))


def ground(x, y):
    """The height of the model's surface at a point."""
    x0, _, y0, _ = DATA["board"]
    j = min(SHEETS.shape[0] - 1, max(0, round((y - y0) / 0.004)))
    i = min(SHEETS.shape[1] - 1, max(0, round((x - x0) / 0.004)))
    return float(SHEETS[j, i]) * DATA["t"]


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------


def _node(mat, kind, **values):
    node = mat.node_tree.nodes.new(kind)
    for key, value in values.items():
        if key in node.inputs:
            node.inputs[key].default_value = value
        else:
            setattr(node, key, value)
    return node


def _mix(mat, factor, a, b):
    """A colour mix; each argument is a socket or a value."""
    node = mat.node_tree.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    for socket, value in ((node.inputs[0], factor), (node.inputs[6], a), (node.inputs[7], b)):
        if hasattr(value, "links"):
            mat.node_tree.links.new(value, socket)
        else:
            socket.default_value = value if isinstance(value, (int, float)) else core._rgba(value)
    return node.outputs[2]


def _range(mat, socket, lo, hi, out_lo=0.0, out_hi=1.0):
    node = _node(mat, "ShaderNodeMapRange")
    for i, v in ((1, lo), (2, hi), (3, out_lo), (4, out_hi)):
        node.inputs[i].default_value = v
    mat.node_tree.links.new(socket, node.inputs[0])
    return node.outputs[0]


def ply(name, face="#d8b98c", dark="#c39c68", edge="#3f2412", strata="#8a5a30", sheet=0.006):
    """Laser-cut plywood: birch grain on the faces, scorched edges that show the plies."""
    mat = core.principled(name, rough=0.62, spec=0.3)
    links = mat.node_tree.links
    coord = _node(mat, "ShaderNodeTexCoord")
    info = _node(mat, "ShaderNodeObjectInfo")
    shift = _node(mat, "ShaderNodeVectorMath", operation="SCALE")
    shift.inputs[0].default_value = (3.1, 1.7, 0.9)
    links.new(info.outputs["Random"], shift.inputs["Scale"])
    moved = _node(mat, "ShaderNodeVectorMath", operation="ADD")
    links.new(coord.outputs["Object"], moved.inputs[0])
    links.new(shift.outputs[0], moved.inputs[1])
    stretch = _node(mat, "ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (5, 95, 95)
    links.new(moved.outputs[0], stretch.inputs["Vector"])
    grain = _node(mat, "ShaderNodeTexNoise", Scale=1.0, Detail=6.0, Roughness=0.62, Distortion=0.5)
    links.new(stretch.outputs[0], grain.inputs["Vector"])
    wide = _node(mat, "ShaderNodeTexNoise", Scale=9.0, Detail=2.0)
    links.new(moved.outputs[0], wide.inputs["Vector"])
    tone = _mix(mat, _range(mat, grain.outputs["Fac"], 0.36, 0.68), core.srgb(face), core.srgb(dark))
    tone = _mix(mat, _range(mat, wide.outputs["Fac"], 0.35, 0.75, 0.0, 0.35), tone, core.srgb("#e6cda6"))
    # The plies, on the cut edge.
    split = _node(mat, "ShaderNodeSeparateXYZ")
    links.new(coord.outputs["Object"], split.inputs[0])
    band = _node(mat, "ShaderNodeMath", operation="SINE")
    times = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    times.inputs[1].default_value = 2 * math.pi * 2.5 / sheet
    links.new(split.outputs[2], times.inputs[0])
    links.new(times.outputs[0], band.inputs[0])
    scorched = _mix(mat, _range(mat, band.outputs[0], -0.3, 0.9, 0.0, 0.75), core.srgb(edge), core.srgb(strata))
    geo = _node(mat, "ShaderNodeNewGeometry")
    up = _node(mat, "ShaderNodeSeparateXYZ")
    links.new(geo.outputs["Normal"], up.inputs[0])
    flat = _node(mat, "ShaderNodeMath", operation="ABSOLUTE")
    links.new(up.outputs[2], flat.inputs[0])
    links.new(_mix(mat, _range(mat, flat.outputs[0], 0.45, 0.8), scorched, tone), core._bsdf(mat).inputs["Base Color"])
    bench._bump(mat, grain.outputs["Fac"], 0.12, 0.0002)
    return mat


def card(name, colour="#efebe2", rough=0.85, grain=900.0, strength=0.10):
    """Museum board: matte, a little fibrous, slightly different sheet to sheet."""
    mat = core.principled(name, core.srgb(colour), rough=rough, spec=0.2)
    links = mat.node_tree.links
    info = _node(mat, "ShaderNodeObjectInfo")
    coord = _node(mat, "ShaderNodeTexCoord")
    noise = _node(mat, "ShaderNodeTexNoise", Scale=grain, Detail=3.0)
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    base = core.srgb(colour)
    links.new(_mix(mat, _range(mat, info.outputs["Random"], 0, 1, 0.0, 0.16), base, tuple(c * 0.45 for c in base)), core._bsdf(mat).inputs["Base Color"])
    bench._bump(mat, noise.outputs["Fac"], strength, 0.00006)
    return mat


def printed(name, colour="#e9e6df", layer=0.00016, rough=0.5, strength=0.5):
    """3D-printed plastic, its layers just visible."""
    mat = core.principled(name, core.srgb(colour) if isinstance(colour, str) else colour, rough=rough, spec=0.45)
    links = mat.node_tree.links
    coord = _node(mat, "ShaderNodeTexCoord")
    split = _node(mat, "ShaderNodeSeparateXYZ")
    links.new(coord.outputs["Object"], split.inputs[0])
    times = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    times.inputs[1].default_value = 2 * math.pi / layer
    links.new(split.outputs[2], times.inputs[0])
    wave = _node(mat, "ShaderNodeMath", operation="SINE")
    links.new(times.outputs[0], wave.inputs[0])
    bench._bump(mat, wave.outputs[0], strength, layer * 0.25)
    return mat


def window_light(name="windows", colour=None, strength=1.9):
    """Tracing paper behind the cut-out windows, with a light inside.

    The object's colour drives it: red is the share of windows that are lit,
    green how bright they are. Each window has its own number in "rnd".
    """
    mat = core.principled(name, core.srgb("#2b3338"), rough=0.22, spec=0.6)
    links = mat.node_tree.links
    info = _node(mat, "ShaderNodeObjectInfo")
    split = _node(mat, "ShaderNodeSeparateColor")
    links.new(info.outputs["Color"], split.inputs[0])
    rnd = _node(mat, "ShaderNodeAttribute", attribute_name="rnd")
    # Not every building has the same windows lit.
    add = _node(mat, "ShaderNodeMath", operation="ADD")
    links.new(rnd.outputs["Fac"], add.inputs[0])
    links.new(info.outputs["Random"], add.inputs[1])
    own = _node(mat, "ShaderNodeMath", operation="FRACT")
    links.new(add.outputs[0], own.inputs[0])
    lit = _node(mat, "ShaderNodeMath", operation="SUBTRACT")
    links.new(split.outputs[0], lit.inputs[0])
    links.new(own.outputs[0], lit.inputs[1])
    on = _range(mat, lit.outputs[0], 0.0, 0.03)
    many = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    links.new(own.outputs[0], many.inputs[0])
    many.inputs[1].default_value = 7.0
    vary = _node(mat, "ShaderNodeMath", operation="FRACT")
    links.new(many.outputs[0], vary.inputs[0])
    power = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    links.new(on, power.inputs[0])
    links.new(_range(mat, vary.outputs[0], 0, 1, 0.45 * strength, strength), power.inputs[1])
    final = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    links.new(power.outputs[0], final.inputs[0])
    links.new(split.outputs[1], final.inputs[1])
    b = core._bsdf(mat)
    warm = colour or core.kelvin(2500)
    links.new(_mix(mat, vary.outputs[0], warm, core.kelvin(3500)), b.inputs["Emission Color"])
    links.new(final.outputs[0], b.inputs["Emission Strength"])
    mat.cycles.emission_sampling = "NONE"
    return mat


def resin_sea(name="sea"):
    """The sea: tinted resin, poured in one go, teal over the shallows and nearly black further out."""
    mat = core.principled(name, rough=0.07, spec=0.6, coat=0.6, coat_rough=0.03)
    links = mat.node_tree.links
    coord = _node(mat, "ShaderNodeTexCoord")
    x0, x1, y0, y1 = DATA["board"]
    place = _node(mat, "ShaderNodeMapping")
    place.inputs["Location"].default_value = (-x0 / (x1 - x0), -y0 / (y1 - y0), 0)
    place.inputs["Scale"].default_value = (1 / (x1 - x0), 1 / (y1 - y0), 1)
    links.new(coord.outputs["Object"], place.inputs["Vector"])
    shore = _node(mat, "ShaderNodeTexImage")
    shore.image = core._image(os.path.join(MADE, "shore.png"), False)
    shore.extension = "EXTEND"
    links.new(place.outputs[0], shore.inputs["Vector"])
    ramp = _node(mat, "ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, core._rgba(core.srgb("#4f9a97"))
    e[1].position, e[1].color = 0.95, core._rgba(core.srgb("#0b2a38"))
    mid = e.new(0.38)
    mid.color = core._rgba(core.srgb("#1c5f6b"))
    links.new(shore.outputs["Color"], ramp.inputs[0])
    froth = _node(mat, "ShaderNodeTexNoise", Scale=260.0, Detail=4.0, Roughness=0.7)
    links.new(coord.outputs["Object"], froth.inputs["Vector"])
    # A thin, broken line of white where the brush followed the coast.
    line = _range(mat, shore.outputs["Color"], 0.10, 0.22, 1.0, 0.0)
    gap = _range(mat, froth.outputs["Fac"], 0.44, 0.60)
    foam = _node(mat, "ShaderNodeMath", operation="MULTIPLY")
    links.new(line, foam.inputs[0])
    links.new(gap, foam.inputs[1])
    b = core._bsdf(mat)
    links.new(_mix(mat, foam.outputs[0], ramp.outputs[0], core.srgb("#e9efee")), b.inputs["Base Color"])
    swell = _node(mat, "ShaderNodeTexNoise", Scale=75.0, Detail=5.0, Roughness=0.55, Distortion=0.4)
    links.new(coord.outputs["Object"], swell.inputs["Vector"])
    bench._bump(mat, swell.outputs["Fac"], 0.5, 0.0011)
    return mat


class Kit:
    """The model's materials, made once."""

    def __init__(self):
        self.ply = ply("birch ply")
        self.snow = ply("white ply", face="#f1f0ec", dark="#e4e2dc", edge="#7d6a55", strata="#c8baa4")
        self.base = ply("base ply", face="#cfae80", sheet=0.018)
        self.white = card("white card")
        self.warm = card("ivory card", "#e2d8c4")
        self.grey = card("grey card", "#a9aeb0")
        self.kraft = card("kraft card", "#b8916a")
        self.dark = card("dark card", "#3a4145")
        self.slab = card("slab card", "#f3f0e9")
        self.bass = ply("basswood", face="#e3c79c", dark="#d3b07e", edge="#a87c4c", strata="#c79e6a", sheet=0.002)
        self.walnut = ply("walnut", face="#6b4a33", dark="#4a3122", edge="#2a1a10", strata="#523722", sheet=0.004)
        self.windows = window_light()
        self.print = printed("white print")
        self.print_grey = printed("grey print", "#8d9498")
        self.print_red = printed("red print", RED)
        self.hero = printed("red figure", "#d02a26", strength=0.16)  # the one the film follows
        self.steel = core.principled("steel wire", (0.62, 0.63, 0.65), rough=0.25, metal=1.0)
        self.brass = core.principled("brass wire", core.srgb("#c9a14e"), rough=0.28, metal=1.0)
        self.asphalt = card("asphalt paper", "#4a4f52", rough=0.9)
        self.sage = [self._sponge("sponge a", "#6f7d52"), self._sponge("sponge b", "#59693f"), self._sponge("sponge c", "#87905f")]
        self.cedar = self._sponge("sponge dark", "#3f5136")
        self.bark = core.principled("twig", core.srgb("#6a4d38"), rough=0.9)

    def _sponge(self, name, colour):
        mat = core.principled(name, core.srgb(colour), rough=0.95, spec=0.1)
        links = mat.node_tree.links
        coord = _node(mat, "ShaderNodeTexCoord")
        noise = _node(mat, "ShaderNodeTexNoise", Scale=1400.0, Detail=3.0, Roughness=0.75)
        links.new(coord.outputs["Object"], noise.inputs["Vector"])
        base = core.srgb(colour)
        links.new(_mix(mat, _range(mat, noise.outputs["Fac"], 0.35, 0.65), tuple(c * 0.35 for c in base), tuple(min(1, c * 1.5) for c in base)), core._bsdf(mat).inputs["Base Color"])
        bench._bump(mat, noise.outputs["Fac"], 0.9, 0.0008)
        return mat


# --------------------------------------------------------------------------
# Terrain and sea
# --------------------------------------------------------------------------


def terrain(kit, coll=None):
    """Every plywood layer, each cut a hair differently, on a base board with the sea poured in front."""
    rng = random.Random(3)
    t = DATA["t"]
    out = []
    for i, polys in enumerate(DATA["layers"]):
        mat = kit.snow if i * t > DATA["snow"] else kit.ply
        for k, rings in enumerate(polys):
            jog = 0.0006 if i > 1 else 0
            out.append(
                bench.plate(f"sheet {i}.{k}", rings, t * 0.985, mat, bevel=0.0, base=True, sharp=30, coll=coll,
                            loc=(rng.uniform(-jog, jog), rng.uniform(-jog, jog), i * t))
            )
    x0, x1, y0, y1 = DATA["board"]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    out.append(core.box("base board", (x1 - x0 + 0.03, y1 - y0 + 0.03, 0.036), (cx, cy, -0.024), mat=kit.base, bevel=0.0015, coll=coll))
    sea = core.box("sea", (x1 - x0, y1 - y0, 0.0085), (0, 0, 0), mat=resin_sea(), bevel=0.0008, coll=coll)
    for v in sea.data.vertices:  # its own coordinates are the board's
        v.co += Vector((cx, cy, -0.00225))
    out.append(sea)
    return out


# --------------------------------------------------------------------------
# Buildings
# --------------------------------------------------------------------------


class _Mesh:
    """Quads by material, with a number on each window."""

    def __init__(self):
        self.v, self.f, self.m, self.r = [], [], [], []

    def quad(self, a, b, c, d, mat=0, rnd=0.0):
        n = len(self.v)
        self.v += [a, b, c, d]
        self.f.append((n, n + 1, n + 2, n + 3))
        self.m.append(mat)
        self.r.append(rnd)

    def box(self, x0, x1, y0, y1, z0, z1, mat=0, bottom=True):
        p = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)) + (((3, 2, 1, 0),) if bottom else ()):
            self.quad(*(p[i] for i in f), mat)

    def object(self, name, mats, coll=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.v, [], self.f)
        for m in mats:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", self.m)
        layer = mesh.attributes.new("rnd", "FLOAT", "FACE")
        layer.data.foreach_set("value", self.r)
        mesh.update()
        return core._link(bpy.data.objects.new(name, mesh), coll)


def _wall(m, a, b, z0, z1, cols, rng, deep=0.0006, sill=0.28, head=0.82, fill=0.62, door=False):
    """A wall from a to b with a row of cut-out windows."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    along = (b - a).normalized()
    length = (b - a).length
    into = Vector((-along.y, along.x, 0)) * deep  # walls run anticlockwise, so left is inside
    h = z1 - z0
    p = lambda s, z, back=False: tuple(a + along * s + (into if back else Vector()) + Vector((0, 0, z)))
    bay = length / cols
    zs, zh = z0 + h * (0.03 if door else sill), z0 + h * head
    m.quad(p(0, z0), p(length, z0), p(length, zs), p(0, zs))
    m.quad(p(0, zh), p(length, zh), p(length, z1), p(0, z1))
    x = 0.0
    for c in range(cols):
        w = bay * fill * rng.choice((0.7, 1.0, 1.0, 1.25))
        w = min(w, bay * 0.86)
        s0 = (c + 0.5) * bay - w / 2
        s1 = s0 + w
        m.quad(p(x, zs), p(s0, zs), p(s0, zh), p(x, zh))
        m.quad(p(s0, zs, True), p(s1, zs, True), p(s1, zh, True), p(s0, zh, True), 2, rng.random())
        m.quad(p(s0, zs), p(s1, zs), p(s1, zs, True), p(s0, zs, True))
        m.quad(p(s0, zh, True), p(s1, zh, True), p(s1, zh), p(s0, zh))
        m.quad(p(s0, zs), p(s0, zs, True), p(s0, zh, True), p(s0, zh))
        m.quad(p(s1, zs, True), p(s1, zs), p(s1, zh), p(s1, zh, True))
        x = s1
    m.quad(p(x, zs), p(length, zs), p(length, zh), p(x, zh))


def block(name, w, d, floors, seed, kit, coll=None):
    """A Beirut apartment building: slabs, deep balconies, a stair head and water tanks on the roof."""
    rng = random.Random(seed)
    m = _Mesh()
    hw, hd = w / 2, d / 2
    cols_w, cols_d = max(3, round(w / 0.0105)), max(2, round(d / 0.0115))
    deep = rng.choice((0.0035, 0.0045, 0.0055))
    front = rng.choice((0.55, 0.8, 1.0))  # how much of the front is balcony
    side = rng.random() < 0.4
    m.box(-hw, hw, -hd, hd, -0.03, 0.0, 0)  # the plinth goes down into the slope
    for i in range(floors):
        z0, z1 = i * FLOOR, (i + 1) * FLOOR - 0.0009
        ground_floor = i == 0
        corners = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        for k, cols in enumerate((cols_w, cols_d, cols_w, cols_d)):
            shop = ground_floor and k == 0
            _wall(m, corners[k], corners[(k + 1) % 4], z0, z1, max(2, cols // 2) if shop else cols, rng, fill=0.8 if shop else 0.6, head=0.86, sill=0.30, door=shop or (k in (0, 2) and i > 0))
        lip = 0.0006
        m.box(-hw - lip, hw + lip, -hd - lip, hd + lip, z1, z1 + 0.0009, 1)
        if i < floors - 1:
            for sy, share in ((-1, front), (1, 0.7)):
                bw = hw * share
                bx = (hw - bw) * (1 if seed % 2 else -1) * (sy < 0)
                y0, y1 = sorted((sy * hd, sy * (hd + deep)))
                m.box(bx - bw, bx + bw, y0, y1, z1, z1 + 0.0009, 1)
                yr = sy * (hd + deep - 0.0003)
                m.box(bx - bw, bx + bw, yr - 0.00022, yr + 0.00022, z1 + 0.0009, z1 + 0.0041, 1)
                for ex in (bx - bw + 0.0003, bx + bw - 0.0003):
                    m.box(ex - 0.00022, ex + 0.00022, y0, y1, z1 + 0.0009, z1 + 0.0041, 1)
            if side:
                m.box(hw, hw + 0.003, -hd * 0.5, hd * 0.5, z1, z1 + 0.0009, 1)
                m.box(hw + 0.0026, hw + 0.003, -hd * 0.5, hd * 0.5, z1 + 0.0009, z1 + 0.0041, 1)
    top = floors * FLOOR
    for x0, x1, y0, y1 in ((-hw, hw, -hd, -hd + 0.0006), (-hw, hw, hd - 0.0006, hd), (-hw, -hw + 0.0006, -hd, hd), (hw - 0.0006, hw, -hd, hd)):
        m.box(x0, x1, y0, y1, top, top + 0.0026, 1)
    sx, sy = rng.uniform(-0.3, 0.3) * w, rng.uniform(-0.2, 0.3) * d
    m.box(sx - 0.006, sx + 0.006, sy - 0.0045, sy + 0.0045, top, top + 0.0085, 0)
    obj = m.object(name, [kit.white, kit.slab, kit.windows], coll)
    parts = [obj]
    for k in range(rng.randint(2, 5)):  # water tanks
        tx, ty = sx + 0.010 + 0.0052 * k * (1 if sx < 0 else -1) - (0.02 if sx > 0 else 0), sy + rng.uniform(-0.001, 0.001)
        if abs(tx) < hw - 0.003:
            parts.append(core.cylinder("tank", 0.0021, 0.0046, (tx, ty, top + 0.0033), mat=kit.print, verts=16, bevel=0.0003, coll=coll))
    # Keep the windows' numbers through the join.
    for p in parts[1:]:
        p.data.attributes.new("rnd", "FLOAT", "FACE")
    return core.join(parts, name)


def house(name, w, d, floors, seed, kit, coll=None):
    """A village house: stone card walls, tall arched windows and a hipped roof in basswood."""
    rng = random.Random(seed)
    m = _Mesh()
    hw, hd = w / 2, d / 2
    m.box(-hw, hw, -hd, hd, -0.02, 0.0, 0)
    corners = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    for i in range(floors):
        for k in range(4):
            _wall(m, corners[k], corners[(k + 1) % 4], i * FLOOR, (i + 1) * FLOOR, 3 if k % 2 == 0 else 2, rng, fill=0.4, sill=0.25, head=0.8)
    z, e = floors * FLOOR, 0.0014
    a = [(-hw - e, -hd - e, z), (hw + e, -hd - e, z), (hw + e, hd + e, z), (-hw - e, hd + e, z)]
    ridge = max(0.0005, hw - hd)
    r0, r1 = (-ridge, 0, z + 0.0075), (ridge, 0, z + 0.0075)
    m.quad(a[0], a[1], r1, r0, 1)
    m.quad(a[2], a[3], r0, r1, 1)
    m.quad(a[1], a[2], r1, r1, 1)
    m.quad(a[3], a[0], r0, r0, 1)
    m.quad(a[3], a[2], a[1], a[0], 1)
    return m.object(name, [kit.warm, kit.walnut, kit.windows], coll)


def _dress(obj, mats):
    """Give one copy its own materials while it shares the mesh."""
    for slot, mat in zip(obj.material_slots, mats):
        slot.link = "OBJECT"
        slot.material = mat


def town(kit, coll=None, lit=0.35, glow=1.0):
    """All the buildings, on their layers. Each one's `color` says how many of its windows are lit."""
    rng = random.Random(8)
    protos = {}
    out = []
    looks = [(kit.white, kit.slab), (kit.white, kit.slab), (kit.warm, kit.slab), (kit.grey, kit.slab), (kit.bass, kit.slab), (kit.warm, kit.bass), (kit.white, kit.bass)]
    for x, y, z, tall, turn, d in DATA["buildings"]:
        floors = max(2, round(tall))
        shape = rng.choice(((0.046, 0.036), (0.040, 0.040), (0.050, 0.034), (0.036, 0.044)))
        key = (floors, shape, rng.randrange(3))
        if key not in protos:
            made = block(f"block {len(protos)}", *shape, floors, len(protos) + 5, kit, coll)
            protos[key] = made
            obj = made
        else:
            obj = core._link(bpy.data.objects.new("block", protos[key].data), coll)
        obj.location = (x, y, z)
        obj.rotation_euler = (0, 0, math.radians(turn + rng.choice((0, 0, 0, 180)) + rng.gauss(0, 0.7)))
        wall, slab = rng.choice(looks)
        _dress(obj, [wall, slab, kit.windows, kit.print] if len(obj.material_slots) > 3 else [wall, slab, kit.windows])
        obj.color = (lit, glow, 0, 1)
        out.append(obj)
    small = {}
    for x, y, z, tall, turn in DATA["houses"]:
        floors = max(1, min(3, round(tall)))
        kind = (floors, rng.randrange(3))
        if kind not in small:
            size = rng.choice(((0.021, 0.016), (0.018, 0.018), (0.026, 0.016)))
            small[kind] = house(f"house {len(small)}", *size, floors, 90 + len(small), kit, coll)
            obj = small[kind]
        else:
            obj = core._link(bpy.data.objects.new("house", small[kind].data), coll)
        obj.location = (x, y, z)
        obj.rotation_euler = (0, 0, math.radians(turn))
        obj.color = (lit, glow, 0, 1)
        out.append(obj)
    return out


# --------------------------------------------------------------------------
# Trees
# --------------------------------------------------------------------------


def _blob(radius, scale, seed, mat, at=(0, 0, 0), rough=0.28, segs=3, coll=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=segs, radius=radius)
    from mathutils import noise as mnoise

    for v in bm.verts:
        n = mnoise.noise(v.co / radius * 1.7 + Vector((seed * 3.1, 0, 0))) + 0.6 * mnoise.noise(v.co / radius * 4.5 + Vector((0, seed * 2.3, 0)))
        v.co *= 1 + rough * n
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(at)
    return core._finish("sponge", bm, mat, (0, 0, 0), (0, 0, 0), True, coll)


def _solid(curve):
    """A tube as a mesh, so it can be joined to one."""
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(curve.evaluated_get(graph))
    obj = core._link(bpy.data.objects.new(curve.name, mesh), curve.users_collection[0])
    bpy.data.objects.remove(curve)
    return obj


def trees(kit, coll=None, thin=1.0):
    """Umbrella pines, round trees, cedars on the heights and palms on the coast road."""
    protos = [[], [], [], []]
    for k in range(4):
        green = kit.sage[k % 3]
        pin = core.cylinder("trunk", 0.0004, 0.013, (0, 0, 0.0055), mat=kit.bark, verts=8, coll=coll)
        protos[0].append(core.join([pin, _blob(0.0062, (1.15, 1.05, 0.42), k, green, (0, 0, 0.0135), coll=coll), _blob(0.0035, (1.1, 1, 0.5), k + 9, green, (0.004, 0.002, 0.0115), coll=coll)], f"pine {k}"))
        pin = core.cylinder("trunk", 0.0004, 0.006, (0, 0, 0.002), mat=kit.bark, verts=8, coll=coll)
        protos[1].append(core.join([pin, _blob(0.0050, (1, 1, 1.12), k + 20, green, (0, 0, 0.0088), coll=coll)], f"tree {k}"))
        tiers = [core.cylinder("trunk", 0.0005, 0.014, (0, 0, 0.006), mat=kit.bark, verts=8, coll=coll)]
        for j, (r, z) in enumerate(((0.0085, 0.0048), (0.0072, 0.0080), (0.0052, 0.0110), (0.0030, 0.0135))):
            tiers.append(_blob(r, (1, 0.92, 0.16), k * 7 + j, kit.cedar, (0.0008 * math.sin(j * 2 + k), 0.0006 * math.cos(j + k), z), 0.4, coll=coll))
        protos[2].append(core.join(tiers, f"cedar {k}"))
        # A palm: a bent wire with a paper crown.
        parts = [_solid(core.tube("trunk", [(0, 0, -0.001), (0.0003, 0, 0.008), (0.0012, 0.0002, 0.0165)], 0.00042, kit.bark, res=2, coll=coll))]
        bm = bmesh.new()
        for a in range(11):
            ang = 2 * math.pi * a / 11 + k
            out, wide = Vector((math.cos(ang), math.sin(ang), 0)), Vector((-math.sin(ang), math.cos(ang), 0))
            prev = None
            for s in range(6):
                u = s / 5
                c = Vector((0.0012, 0.0002, 0.0165)) + out * 0.0072 * u + Vector((0, 0, 0.0030 * math.sin(u * 2.3) - 0.0036 * u * u))
                half = 0.0009 * math.sin(math.pi * min(1, 0.15 + u * 0.85)) + 0.00005
                row = (bm.verts.new(c - wide * half), bm.verts.new(c + Vector((0, 0, 0.0003))), bm.verts.new(c + wide * half))
                if prev:
                    bm.faces.new((prev[0], row[0], row[1], prev[1]))
                    bm.faces.new((prev[1], row[1], row[2], prev[2]))
                prev = row
        parts.append(core._finish("crown", bm, kit.sage[1], (0, 0, 0), (0, 0, 0), True, coll))
        protos[3].append(core.join(parts, f"palm {k}"))
    rng = random.Random(4)
    out, used = [], set()
    for x, y, z, size, kind in DATA["trees"]:
        if rng.random() > thin:
            continue
        kind = int(kind)
        k = rng.randrange(4)
        proto = protos[kind][k]
        obj = proto if (kind, k) not in used else core._link(bpy.data.objects.new("tree", proto.data), coll)
        used.add((kind, k))
        obj.location = (x, y, z)
        obj.rotation_euler = (math.radians(rng.gauss(0, 2.5)), math.radians(rng.gauss(0, 2.5)), rng.uniform(0, 6.28))
        obj.scale = (size,) * 3
        out.append(obj)
    for kind, group in enumerate(protos):
        for k, proto in enumerate(group):
            if (kind, k) not in used:
                proto.hide_render = True
    return out


# --------------------------------------------------------------------------
# People
# --------------------------------------------------------------------------


def _limb(bm, a, b, ra, rb, segs=14):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    side = axis.orthogonal().normalized()
    other = axis.cross(side)
    for c, r in ((a, ra), (b, rb)):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=8, radius=r, matrix=Matrix.Translation(c))
    rings = []
    for c, r in ((a, ra), (b, rb)):
        rings.append([bm.verts.new(c + (side * math.cos(t) + other * math.sin(t)) * r) for t in (2 * math.pi * i / segs for i in range(segs))])
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[1])


# Each pose: knees and feet, elbows and hands (left, right), in metres, facing -Y.
POSES = {
    "stand": dict(knee=((0.10, 0.0, 0.48), (-0.11, -0.02, 0.48)), foot=((0.11, 0.02, 0.05), (-0.14, 0.0, 0.05)), elbow=((0.27, 0.05, 1.10), (-0.27, 0.05, 1.10)), hand=((0.27, -0.04, 0.84), (-0.27, -0.04, 0.84)), lean=0.0),
    "walk": dict(knee=((0.09, -0.17, 0.50), (-0.09, 0.05, 0.47)), foot=((0.09, -0.24, 0.07), (-0.09, 0.33, 0.10)), elbow=((0.25, 0.16, 1.12), (-0.25, -0.06, 1.10)), hand=((0.24, 0.10, 0.86), (-0.22, -0.26, 0.98)), lean=0.05),
    "work": dict(knee=((0.12, -0.03, 0.48), (-0.12, 0.02, 0.48)), foot=((0.14, 0.0, 0.05), (-0.14, 0.06, 0.05)), elbow=((0.27, -0.08, 1.10), (-0.27, -0.08, 1.10)), hand=((0.13, -0.38, 1.08), (-0.13, -0.38, 1.08)), lean=0.07),
    "sit": dict(knee=((0.13, -0.42, 0.90), (-0.13, -0.42, 0.90)), foot=((0.13, -0.40, 0.46), (-0.13, -0.38, 0.46)), elbow=((0.27, -0.10, 1.12), (-0.27, -0.10, 1.12)), hand=((0.10, -0.44, 1.12), (-0.13, -0.42, 1.12)), lean=0.10),
    "point": dict(knee=((0.10, 0.0, 0.48), (-0.11, -0.02, 0.48)), foot=((0.12, 0.03, 0.05), (-0.14, -0.04, 0.05)), elbow=((0.27, 0.05, 1.10), (-0.34, -0.20, 1.34)), hand=((0.25, -0.05, 0.84), (-0.40, -0.48, 1.50)), lean=0.0),
    "carry": dict(knee=((0.09, -0.14, 0.50), (-0.09, 0.05, 0.47)), foot=((0.09, -0.18, 0.07), (-0.09, 0.28, 0.10)), elbow=((0.28, -0.02, 1.08), (-0.28, -0.02, 1.08)), hand=((0.20, -0.32, 1.00), (-0.20, -0.32, 1.00)), lean=0.0),
}


def figure(pose="stand", mat=None, name=None, height=1.0, pack=False, coll=None):
    """A printed resin figure, 1:300, about 6 mm tall, its feet at the origin, facing -Y."""
    p = POSES[pose]
    bm = bmesh.new()
    lean = p["lean"]
    hip = [(0.09, 0.02, 0.92), (-0.09, 0.02, 0.92)]
    neck = Vector((0, -lean, 1.46))
    for i in (0, 1):
        _limb(bm, hip[i], p["knee"][i], 0.105, 0.075)
        _limb(bm, p["knee"][i], p["foot"][i], 0.072, 0.055)
        f = Vector(p["foot"][i])
        _limb(bm, f + Vector((0, 0.03, -0.01)), f + Vector((0, -0.17, -0.015)), 0.055, 0.045)
        shoulder = Vector((0.20 if i == 0 else -0.20, -lean * 0.9, 1.40))
        _limb(bm, shoulder, p["elbow"][i], 0.078, 0.062)
        _limb(bm, p["elbow"][i], p["hand"][i], 0.058, 0.045)
    # A jacket: wide at the shoulders, straight to the hip.
    for z, w, d, y in ((0.90, 0.17, 0.125, 0.02), (1.05, 0.155, 0.12, 0.012), (1.22, 0.18, 0.125, -lean * 0.5), (1.38, 0.17, 0.115, -lean * 0.9)):
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=10, radius=1, matrix=Matrix.Translation((0, y, z)) @ Matrix.Diagonal((w, d, 0.13, 1)))
    _limb(bm, neck - Vector((0, 0, 0.06)), neck + Vector((0, 0, 0.08)), 0.06, 0.055)
    head = neck + Vector((0, -0.02 - lean * 0.3, 0.185))
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1, matrix=Matrix.Translation(head) @ Matrix.Diagonal((0.085, 0.10, 0.125, 1)))
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1, matrix=Matrix.Translation(head + Vector((0, 0.022, 0.03))) @ Matrix.Diagonal((0.10, 0.108, 0.115, 1)))
    if pack:
        bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, 0.20, 1.20)) @ Matrix.Diagonal((0.28, 0.17, 0.42, 1)))
    obj = core._finish(name or f"figure {pose}", bm, mat, (0, 0, 0), (0, 0, 0), True, coll)
    remesh = obj.modifiers.new("Remesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.017
    soft = obj.modifiers.new("Smooth", "SMOOTH")
    soft.factor, soft.iterations = 0.5, 3
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    obj.modifiers.clear()
    obj.data = mesh
    mesh.transform(Matrix.Scale(S * 1.18 * height, 4))
    mesh.shade_smooth()
    return obj


def suitcase(mat, dark, coll=None, name="Suitcase"):
    """A wheeled case with its handle up, standing on the origin."""
    k = S * 1.18
    parts = [
        core.box("shell", (0.44, 0.26, 0.62), (0, 0, 0.39), mat=mat, bevel=0.05, segs=4, coll=coll),
        core.box("bar", (0.03, 0.03, 0.42), (0.13, 0.09, 0.90), mat=dark, coll=coll),
        core.box("bar", (0.03, 0.03, 0.42), (-0.13, 0.09, 0.90), mat=dark, coll=coll),
        core.box("grip", (0.30, 0.045, 0.045), (0, 0.09, 1.12), mat=dark, bevel=0.015, coll=coll),
    ]
    for x in (-0.16, 0.16):
        for y in (-0.08, 0.08):
            parts.append(core.cylinder("wheel", 0.045, 0.03, (x, y, 0.045), (0, 90, 0), mat=dark, verts=16, coll=coll))
    for z in (0.24, 0.32, 0.40, 0.48, 0.56):
        parts.append(core.box("rib", (0.36, 0.01, 0.022), (0, -0.131, z), mat=mat, bevel=0.004, coll=coll))
    obj = core.join(parts, name)
    obj.data.transform(Matrix.Scale(k, 4))
    return obj


def wordmark(width, thickness, mat, name="Wordmark", loc=(0, 0, 0), rot=(90, 0, 0)):
    """The Chronos wordmark (src/assets/brand/chronos-wordmark-white.svg) as cut letters, facing -Y."""
    import re

    with open(os.path.join(core.REPO, "src", "assets", "brand", "chronos-wordmark-white.svg")) as f:
        svg = f.read()
    w, h = (float(v) for v in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg).groups())
    k = width / w
    rings = []
    for piece in re.search(r' d="([^"]+)"', svg).group(1).split("Z"):
        n = [float(v) for v in re.findall(r"-?[\d.]+", piece)]
        ring = [((x - w / 2) * k, (h / 2 - y) * k) for x, y in zip(n[::2], n[1::2])]
        if len(ring) > 2:
            rings.append(ring)
    return bench.plate(name, rings, thickness, mat, loc=loc, rot=rot, sharp=25)


# --------------------------------------------------------------------------
# Things that move
# --------------------------------------------------------------------------


def repaint(root, table, default=None):
    """Swap a prop's full-size materials for the model maker's, by the end of their names."""
    for obj in [root, *root.children_recursive]:
        for slot in getattr(obj, "material_slots", []):
            name = slot.material.name if slot.material else ""
            for key, mat in table.items():
                if key in name:
                    slot.material = mat
                    break
            else:
                if default:
                    slot.material = default


def airliner(kit, tail=None, coll=None):
    """The model airliner on its steel rod, 12.5 cm long, nose towards +X, wheels on z = 0."""
    plane = props.airliner("Airliner", tail_colour=core.srgb("#23404f"))
    body = core.principled("airliner resin", core.srgb("#eceae4"), rough=0.42, spec=0.45)
    grey = core.principled("airliner grey", core.srgb("#9aa2a6"), rough=0.5)
    repaint(plane, {"_white": body, "_grey": grey, "_lip": grey, "_tyre": kit.dark, "_strut": kit.steel})
    root = core.empty("Plane")
    plane.parent = root
    plane.rotation_euler = (0, 0, math.radians(90))
    plane.scale = (S,) * 3
    plane.location = (0.0627, 0, 3.9 * S)
    root["lights"] = dict(plane["lights"])
    return root


def container_proto(kit, coll=None):
    """One 40-foot container at 1:300, long axis on Y; copies take their own paint."""
    obj = props.container("Box", paint=kit.grey, doors_text=False)
    obj.data.transform(Matrix.Scale(S, 4))
    return obj


PAINTS = ["#33566a", "#8b959a", "#d9d5ca", "#5f7a72", "#b99a5b", "#6b7a8c", "#495a63", "#a8a294"]


def paints():
    return [core.principled(f"container {i}", core.srgb(c), rough=0.55, spec=0.35) for i, c in enumerate(PAINTS)]


def car(kit, mat, seed=0, coll=None):
    """A block of a car, 14 mm long, driving towards +X."""
    k = S
    parts = [
        core.box("body", (4.3, 1.75, 0.62), (0, 0, 0.62), mat=mat, bevel=0.16, segs=3, coll=coll),
        core.box("cabin", (2.2, 1.55, 0.55), (-0.15, 0, 1.18), mat=kit.dark, bevel=0.2, segs=3, coll=coll),
        core.box("roof", (1.7, 1.45, 0.08), (-0.15, 0, 1.46), mat=mat, bevel=0.03, coll=coll),
    ]
    for x in (-1.35, 1.35):
        for y in (-0.8, 0.8):
            parts.append(core.cylinder("wheel", 0.33, 0.2, (x, y, 0.33), (90, 0, 0), mat=kit.dark, verts=18, coll=coll))
    obj = core.join(parts, "car")
    obj.data.transform(Matrix.Scale(k, 4))
    return obj


# --------------------------------------------------------------------------
# Light, sky and motion
# --------------------------------------------------------------------------


def sky(scene, low, high, strength=1.0, light=None, falloff=0.35, base=-0.04, mid=None):
    """The paper backdrop behind the model: a soft gradient, `low` at the horizon, `high` above.

    `mid` keeps a dusk from going grey halfway; `base` lifts it over the mountains.
    """
    world = bpy.data.worlds.new("backdrop")
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    bg = nodes.new("ShaderNodeBackground")
    coord = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coord.outputs["Generated"], split.inputs[0])
    span = nodes.new("ShaderNodeMapRange")
    span.interpolation_type = "SMOOTHSTEP"
    span.inputs[1].default_value = base
    span.inputs[2].default_value = falloff
    links.new(split.outputs[2], span.inputs[0])
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = core._rgba(low)
    mix.inputs[7].default_value = core._rgba(high)
    links.new(span.outputs[0], mix.inputs[0])
    colour = mix.outputs[2]
    if mid:
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = core._rgba(low)
        ramp.color_ramp.elements[1].color = core._rgba(high)
        ramp.color_ramp.elements.new(0.42).color = core._rgba(mid)
        links.new(span.outputs[0], ramp.inputs[0])
        colour = ramp.outputs[0]
    links.new(colour, bg.inputs["Color"])
    if light is None:
        bg.inputs["Strength"].default_value = strength
    else:  # how much it lights the model, apart from how bright it looks
        path = nodes.new("ShaderNodeLightPath")
        pick = nodes.new("ShaderNodeMix")
        pick.data_type = "FLOAT"
        pick.inputs[2].default_value = light
        pick.inputs[3].default_value = strength
        links.new(path.outputs["Is Camera Ray"], pick.inputs[0])
        links.new(pick.outputs[0], bg.inputs["Strength"])
    links.new(bg.outputs[0], out.inputs["Surface"])
    scene.world = world
    return world


def span(t, a, b):
    """How far t is from a to b, 0 to 1."""
    return min(1.0, max(0.0, (t - a) / (b - a)))


def settle(u):
    """A part arriving by hand: quick, then slow and careful at the end."""
    return 1 - (1 - u) ** 3


class Motion:
    """What moves in a shot. render.py samples it into keyframes, so the camera's shutter can blur it."""

    def __init__(self):
        self.items = []

    def add(self, *objs, paths=("location", "rotation_euler")):
        for obj in objs:
            self.items.append((obj, paths))
        return objs[0] if len(objs) == 1 else objs

    def key(self, frame):
        for obj, paths in self.items:
            for path in paths:
                obj.keyframe_insert(path, frame=frame)
