"""3D printing: a gear growing on the printer's bed, line by line.

A compact bed-slinger, the kind the lab prints on, part-way through a
herringbone gear. Every bead of plastic is there: make_print.py slices the
gear into walls, gyroid infill and solid skins, and scrolling lays the layers
down. The head follows the walls it is printing while the bed slides under it.
The red thing is the part.
"""

import math
import os

import bpy
import numpy as np

from kit import bench, core

FRAMES = 32
MM = 0.001
MADE = os.path.join(core.REPO, ".cache", "film", "made", "print", "layers.npz")
BED_TOP = 62.0
DEEP = 9  # layers of infill to keep under the one being printed


def _beads(name, items, width, height, mat, turn=0.0):
    """Lines of plastic: each a flattened round bead along its path."""
    ring = [(math.cos(a), math.sin(a)) for a in (2 * math.pi * k / 8 + math.pi / 8 for k in range(8))]
    flat = [(max(-0.5, min(0.5, 0.62 * u)) * width, max(-0.5, min(0.5, 0.62 * v)) * height) for u, v in ring]
    verts, faces = [], []
    c, s = math.cos(turn), math.sin(turn)
    count = 0
    for pts, closed in items:
        pts = np.stack([pts[:, 0] * c - pts[:, 1] * s, pts[:, 0] * s + pts[:, 1] * c], 1)
        n = len(pts)
        if n < 2:
            continue
        if closed:
            tangent = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
        else:
            tangent = np.gradient(pts, axis=0)
        tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
        side = np.stack([-tangent[:, 1], tangent[:, 0]], 1)
        block = np.zeros((n, 8, 3), np.float32)
        for k, (u, v) in enumerate(flat):
            block[:, k, :2] = pts + side * u
            block[:, k, 2] = v
        verts.append(block.reshape(-1, 3))
        i = np.arange(n if closed else n - 1)
        j = (i + 1) % n
        for k in range(8):
            q = (k + 1) % 8
            faces.append(np.stack([i * 8 + k, i * 8 + q, j * 8 + q, j * 8 + k], 1) + count)
        if not closed:
            for end, order in ((0, range(8)), (n - 1, range(7, -1, -1))):
                ks = list(order)
                faces.append(np.array([[end * 8 + ks[0], end * 8 + ks[a], end * 8 + ks[a + 1], end * 8 + ks[a + 2]] for a in (1, 3, 5)]) + count)
        count += n * 8
    if not verts:
        return None
    v = np.concatenate(verts) * MM
    f = np.concatenate(faces).astype(np.int32)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(v))
    mesh.vertices.foreach_set("co", v.ravel())
    mesh.loops.add(f.size)
    mesh.loops.foreach_set("vertex_index", f.ravel())
    mesh.polygons.add(len(f))
    mesh.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.shade_smooth()
    mesh.materials.append(mat)
    return core._link(bpy.data.objects.new(name, mesh))


def _load(data, name):
    xy, counts = data[name + "_xy"], data[name + "_n"]
    out, at = [], 0
    for n in counts:
        out.append((xy[at : at + abs(n)], n > 0))
        at += abs(n)
    return out


def _printer(m):
    """The machine: a low base, the sliding bed, two posts, the beam and the head."""
    base = [
        bench.plate("base", [bench.rounded_rect(262 * MM, 226 * MM, 22 * MM)], 34 * MM, m["body"], 3.0 * MM, (0, 14 * MM, 5 * MM), base=True, segs=4),
        bench.plate("base seam", [bench.rounded_rect(259 * MM, 223 * MM, 21 * MM)], 1.6 * MM, m["dark"], 0, (0, 14 * MM, 15 * MM), base=True),
        core.box("rail bed", (74 * MM, 214 * MM, 4 * MM), (0, 14 * MM, 38 * MM), mat=m["dark"], bevel=1.4 * MM, base=True),
        core.box("panel", (62 * MM, 1.6 * MM, 17 * MM), (74 * MM, -99.4 * MM, 24 * MM), mat=m["glass"], bevel=0.6 * MM),
    ]
    for x in (-1, 1):
        base.append(core.cylinder("rod", 4 * MM, 208 * MM, (x * 27 * MM, 14 * MM, 44.6 * MM), (90, 0, 0), m["polished"], 48))
        for y in (-1, 1):
            base.append(core.cylinder("foot", 10 * MM, 5.5 * MM, (x * 108 * MM, (14 + y * 90) * MM, 0), mat=m["dark"], base=True))
    for x in (-1, 1):
        base.append(bench.plate("post", [bench.rounded_rect(27 * MM, 38 * MM, 7 * MM)], 206 * MM, m["body"], 1.8 * MM, (x * 146 * MM, 56 * MM, 5 * MM), base=True, segs=3))
        base.append(core.box("post slot", (6 * MM, 1 * MM, 176 * MM), (x * 146 * MM, 36.9 * MM, 112 * MM), mat=m["dark"], bevel=0.3 * MM))
        base.append(core.box("post foot", (34 * MM, 46 * MM, 9 * MM), (x * 146 * MM, 56 * MM, 0), mat=m["dark"], bevel=2.0 * MM, base=True))
    base.append(core.box("post bridge", (300 * MM, 24 * MM, 14 * MM), (0, 62 * MM, 5 * MM), mat=m["dark"], bevel=2.0 * MM, base=True))

    bed = core.empty("bed")
    sheet = bench.rounded_rect(180 * MM, 180 * MM, 7 * MM)
    tab = [(x + 0.0, y) for x, y in sheet]
    parts = [
        bench.plate("bed plate", [bench.rounded_rect(182 * MM, 182 * MM, 7 * MM)], 4.4 * MM, m["bed"], 0.6 * MM, (0, 0, (BED_TOP - 6.2) * MM), base=True),
        bench.plate("bed insulation", [bench.rounded_rect(170 * MM, 170 * MM, 5 * MM)], 4 * MM, m["dark"], 0.4 * MM, (0, 0, (BED_TOP - 10.4) * MM), base=True),
        bench.plate("spring steel", [tab], 1.2 * MM, m["pei"], 0.25 * MM, (0, 0, (BED_TOP - 1.2) * MM), base=True),
        bench.plate("pull tab", [bench.rounded_rect(46 * MM, 16 * MM, 5 * MM, cy=-94 * MM)], 1.2 * MM, m["pei"], 0.25 * MM, (0, 0, (BED_TOP - 1.2) * MM), base=True),
        core.box("carriage", (84 * MM, 96 * MM, 8 * MM), (0, 0, (BED_TOP - 17.5) * MM), mat=m["dark"], bevel=1.4 * MM),
    ]
    core.parent(parts, bed)

    beam = core.empty("beam")
    parts = [
        bench.plate("beam", [bench.rounded_rect(276 * MM, 24 * MM, 5 * MM)], 20 * MM, m["body"], 1.6 * MM, (0, 47 * MM, 26 * MM), (0, 0, 0), segs=3),
        core.box("beam rail", (252 * MM, 5 * MM, 7 * MM), (0, 33.6 * MM, 26 * MM), mat=m["polished"], bevel=0.8 * MM),
    ]
    for x in (-1, 1):
        parts.append(core.box("beam end", (36 * MM, 46 * MM, 38 * MM), (x * 146 * MM, 53 * MM, 26 * MM), mat=m["dark"], bevel=5 * MM, segs=4))
    core.parent(parts, beam)

    # The head's nozzle tip is its origin.
    head = core.empty("head")
    parts = [
        core.box("head shell", (45 * MM, 48 * MM, 58 * MM), (0, 3 * MM, 45 * MM), mat=m["body"], bevel=8 * MM, segs=6),
        core.box("head face", (33 * MM, 2.4 * MM, 34 * MM), (0, -20.8 * MM, 48 * MM), mat=m["glass"], bevel=1.1 * MM),
        core.box("head light", (10 * MM, 0.6 * MM, 1.6 * MM), (0, -22.1 * MM, 37 * MM), mat=m["light"], bevel=0.3 * MM),
        core.box("duct", (36 * MM, 24 * MM, 9 * MM), (0, 6 * MM, 14.5 * MM), mat=m["dark"], bevel=3 * MM, segs=4),
        core.box("hot block", (15 * MM, 13 * MM, 8 * MM), (0, 0, 9.6 * MM), mat=m["sock"], bevel=1.4 * MM),
        core.lathe("nozzle", [(0, 0), (0.9 * MM, 0), (3.2 * MM, 3.0 * MM), (3.2 * MM, 6.2 * MM), (0, 6.2 * MM)], mat=m["brass"], segs=48),
        core.cylinder("collar", 4.4 * MM, 7 * MM, (0, 6 * MM, 73 * MM), mat=m["dark"], bevel=0.8 * MM, base=True),
    ]
    core.parent(parts, head)
    return bed, beam, head


def build(scene, aspect):
    data = np.load(MADE)
    count, layer, line, twist, reach, bore = data["meta"]
    count = int(count)
    m = {
        "body": bench.moulded("printer body", core.srgb("#dde3e6"), rough=0.4, strength=0.05),
        "dark": bench.moulded("printer dark", core.srgb("#26343d"), rough=0.45, strength=0.05),
        "glass": core.principled("panel glass", (0.006, 0.008, 0.01), rough=0.08),
        "polished": core.principled("rods", (0.78, 0.78, 0.79), rough=0.1, metal=1.0),
        "bed": bench.blasted("bed alloy", (0.55, 0.56, 0.58), rough=0.36),
        # Powder-coated spring steel: gold, rough and sparkling.
        "pei": bench.blasted("textured sheet", (0.62, 0.44, 0.20), rough=0.46, metal=0.85, grain=1500),
        "sock": bench.moulded("silicone sock", core.srgb("#3a4a54"), rough=0.6),
        "brass": core.principled("brass", (0.86, 0.62, 0.30), rough=0.18, metal=1.0),
        "light": core.principled("head light", (0.8, 0.8, 0.8), emit=(1, 1, 1), emit_strength=3.0),
        "tube": core.principled("feed tube", (0.9, 0.92, 0.93), rough=0.25, alpha=0.42),
    }
    core._bsdf(m["pei"]).inputs["Normal"].links[0].from_node.inputs["Strength"].default_value = 0.4
    plastic = core.principled("filament", core.srgb("#a5252b"), rough=0.36, spec=0.45, coat=0.1, coat_rough=0.3)
    b = core._bsdf(plastic)
    b.inputs["Subsurface Weight"].default_value = 0.12
    b.inputs["Subsurface Radius"].default_value = (0.0016, 0.0004, 0.0003)
    m["filament"] = plastic

    bed, beam, head = _printer(m)
    # The layers. The walls are one shape turned by the teeth's slant; the
    # infill under the top is only needed where it can be seen.
    walls, rings = _load(data, "walls"), _load(data, "bore")
    layers = []
    for i in range(count):
        z = (BED_TOP + (i + 0.5) * layer) * MM
        turn = float(data["turns"][i])
        skin = [_beads(f"wall {i}", walls, line, layer * 1.06, plastic, turn), _beads(f"bore {i}", rings, line, layer * 1.06, plastic)]
        fill = _beads(f"fill {i}", _load(data, f"fill{i}"), line * (1.04 if i < 3 or i >= count - 3 else 0.72), layer * 1.06, plastic)
        for o in (*skin, fill):
            if o:
                o.location = (0, 0, z)
                o.parent = bed
        layers.append((skin, fill))
    feed = core.tube("feed", [(0, 0, 0)] * 6, 2.0 * MM, m["tube"])
    strand = core.tube("strand", [(0, 0, 0)] * 6, 0.9 * MM, plastic)
    bench.bright_studio(scene, radius=0.27, rotate=160, strength=0.55, key=20)
    camera = core.Camera(scene, lens=80)
    camera.data.clip_start = 0.01
    return {"camera": camera, "bed": bed, "beam": beam, "head": head, "layers": layers, "layer": float(layer), "reach": float(reach), "tubes": (feed, strand)}


def frame(state, t, aspect):
    count = len(state["layers"])
    done = min(1.0, t / 0.9)
    top = max(2, round(4 + (count - 4) * done))  # layers laid down
    for i, (skin, fill) in enumerate(state["layers"]):
        for o in skin:
            o.hide_render = i >= top
        if fill:
            fill.hide_render = i >= top or i < top - DEEP
    height = BED_TOP + top * state["layer"]
    # Printing the outer wall: once round the gear over the film. When the part
    # is finished the head rises off it and the bed brings it forward.
    a = math.radians(-150 + 300 * done)
    r = state["reach"] * 0.93
    x, y = r * math.cos(a), r * math.sin(a)
    away = core.ease(min(1.0, max(0.0, (t - 0.9) / 0.1)))
    x = core.lerp(x, 62, away)
    y = core.lerp(-y * 0.55, -34, away)
    state["bed"].location = (0, y * MM, 0)
    nozzle = (x * MM, (y + r * math.sin(a) * 1.0) * MM if away == 0 else core.lerp((y + r * math.sin(a)) * MM, 6 * MM, away), (height + 14 * away) * MM)
    # The gantry's depth is fixed: the head rides the beam at y = 0.
    state["bed"].location.y = state["bed"].location.y - nozzle[1] if away == 0 else state["bed"].location.y
    nozzle = (nozzle[0], 0.0, nozzle[2])
    state["head"].location = nozzle
    state["beam"].location = (0, 0, nozzle[2])
    hx, hz = nozzle[0], nozzle[2]
    path = [(hx, 0.006, hz + 0.076), (hx, 0.006, hz + 0.115), (hx * 0.7 + 0.03, 0.02, hz + 0.158), (hx * 0.35 + 0.085, 0.045, hz + 0.150), (0.135, 0.064, max(0.235, hz + 0.09)), (0.146, 0.068, 0.205)]
    for tube in state["tubes"]:
        for p, co in zip(tube.data.splines[0].points, path):
            p.co = (*co, 1)
    around = math.radians(core.lerp(-112, -100, t))
    up = math.radians(core.lerp(27, 31, t))
    centre = (0.004, 0.0, 0.114)
    distance = 1.15
    eye = (
        centre[0] + distance * math.cos(up) * math.cos(around),
        centre[1] + distance * math.cos(up) * math.sin(around),
        centre[2] + distance * math.sin(up),
    )
    state["camera"].set(eye, centre, lens=80, focus=(0, -0.05, 0.08), fstop=16)
