"""Electronics & robotics: a small robot arm puts the processor on a circuit board.

Both halves of the service in one picture, doing one job: the arm lowers the
controller onto its pads, lets go and lifts away, and the board's light comes
on. The board is drawn and routed by make_board.py (its traces join the parts
that stand on it); the arm's joints are solved for each position of the tool.
The one red part is the board, the thing being made.
"""

import json
import math
import os

from mathutils import Vector

from kit import bench, core

FRAMES = 32
MM = 0.001
MADE = os.path.join(core.REPO, ".cache", "film", "made", "board")
BOARD = Vector((-15, -21, 0))  # the board's centre on the plate, mm
PLATE_TOP = 7.0
BOARD_TOP = PLATE_TOP + 7.0 + 1.6
ARM = Vector((43, 41, 0))  # the arm's axis
SHOULDER = 47.0
UPPER, FORE = 56.0, 52.0
TOOL = 42.0  # from the wrist's axis down to the tip of the nozzle


def _board_material():
    mat = bench.picture("solder mask", os.path.join(MADE, "albedo.png"), rough=0.3, spec=0.5, coat=0.35)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    b = core._bsdf(mat)
    b.inputs["Coat Roughness"].default_value = 0.16
    metal = nodes.new("ShaderNodeTexImage")
    metal.image = core._image(os.path.join(MADE, "metal.png"), False)
    links.new(metal.outputs["Color"], b.inputs["Metallic"])
    height = nodes.new("ShaderNodeTexImage")
    height.image = core._image(os.path.join(MADE, "height.png"), False)
    height.interpolation = "Cubic"
    bench._bump(mat, height.outputs["Color"], 0.55, 0.00007)
    return mat


def _parts(m, data, coll_root):
    """Every part on the board but the controller, standing on its pads."""
    out = []
    W, H = data["size"]
    add = out.append
    for q in data["parts"]:
        kind, a = q["kind"], q["a"]
        root = core.empty(q["ref"], ((q["x"] - W / 2) * MM, (q["y"] - H / 2) * MM, 0), (0, 0, a))
        mine = []
        put = mine.append
        if kind in ("res", "cap", "led"):
            l, w = q["l"] * MM, q["w"] * MM
            h = {"res": 0.32, "cap": 0.62, "led": 0.42}[kind] * w / 0.5 * (0.62 if w > 0.7 * MM else 1)
            body = {"res": m["resistor"], "cap": m["ceramic"], "led": m["led:" + q["ref"]] if kind == "led" else None}[kind]
            put(core.box("body", (l * 0.62, w * 0.96, h), (0, 0, 0.05 * MM), mat=body, bevel=0.05 * MM, base=True))
            for s in (-1, 1):
                put(core.box("end", (l * 0.22, w, h * 1.04), (s * l * 0.4, 0, 0.04 * MM), mat=m["tin"], bevel=0.06 * MM, base=True))
                put(core.prism("solder", [(0, 0), (s * l * 0.17, 0), (0, h * 0.7)], w * 0.86, (s * l * 0.5, 0, 0.03 * MM), mat=m["solder"]))
        elif kind == "module":
            put(bench.plate("module board", [bench.rounded_rect(17 * MM, 20 * MM, 0.3 * MM)], 0.8 * MM, m["module"], 0.05 * MM, (0, 0, 0.1 * MM), base=True))
            put(bench.plate("can", [bench.rounded_rect(15 * MM, 16.4 * MM, 0.9 * MM)], 2.3 * MM, m["can"], 0.28 * MM, (0, 1.0 * MM, 0.9 * MM), base=True))
            put(core.text("can text", "CH-32\nWi-Fi + BLE", 1.7 * MM, (0, 1.4 * MM, 3.225 * MM), (0, 0, 0), m["etched"], font=m["font"]))
        elif kind == "soic":
            w, h = q["w"] * MM, q["h"] * MM
            put(core.box("body", (w * 1.26, w * 0.98, 1.35 * MM), (0, 0, 0.15 * MM), mat=m["epoxy"], bevel=0.14 * MM, base=True))
            put(core.cylinder("dot", 0.3 * MM, 0.02 * MM, (-1.8 * MM, -1.2 * MM, 1.505 * MM), mat=m["etched"], verts=20))
            for i in range(4):
                for s in (-1, 1):
                    x = (i - 1.5) * 1.27 * MM
                    put(core.box("lead", (0.42 * MM, 0.8 * MM, 0.16 * MM), (x, s * 2.75 * MM, 0.04 * MM), mat=m["tin"], bevel=0.03 * MM, base=True))
                    put(core.box("lead rise", (0.42 * MM, 0.17 * MM, 0.75 * MM), (x, s * 2.28 * MM, 0.06 * MM), (s * 9, 0, 0), mat=m["tin"], base=True))
        elif kind == "jst":
            w, h = q["w"] * MM, q["h"] * MM
            put(bench.plate("shroud", [bench.rounded_rect(w, h, 0.4 * MM), bench.rounded_rect(w - 1.6 * MM, h - 2.0 * MM, 0.3 * MM, cy=0.1 * MM)], 7.4 * MM, m["nylon"], 0.16 * MM, (0, 0, 0.1 * MM), base=True))
            put(core.box("floor", (w - 1 * MM, h - 1 * MM, 1.2 * MM), (0, 0, 0.1 * MM), mat=m["nylon"], base=True))
            for i in range(4):
                put(core.box("pin", (0.64 * MM, 0.64 * MM, 5.6 * MM), ((i - 1.5) * 2.5 * MM, 0.6 * MM, 1.0 * MM), mat=m["tin"], bevel=0.12 * MM, base=True))
        elif kind == "usb":
            w, h = q["w"] * MM, q["h"] * MM
            shell = core.box("shell", (w, h, 3.2 * MM), (0, 0, 0.1 * MM), mat=m["steel"], bevel=1.35 * MM, segs=6, base=True)
            put(shell)
            put(core.box("mouth", (w * 0.86, 0.4 * MM, 2.3 * MM), (0, -h / 2, 0.55 * MM), mat=m["hole"], bevel=0.9 * MM, segs=5, base=True))
        elif kind == "inductor":
            w = q["w"] * MM
            put(core.box("inductor", (w, w, 3.6 * MM), (0, 0, 0.1 * MM), mat=m["ferrite"], bevel=0.5 * MM, base=True))
            put(core.text("value", "100", 2.6 * MM, (0, 0, 3.72 * MM), (0, 0, 0), m["etched"], font=m["font"]))
        elif kind == "sot":
            put(core.box("body", (6.5 * MM, 3.6 * MM, 1.6 * MM), (0, 0, 0.1 * MM), mat=m["epoxy"], bevel=0.16 * MM, base=True))
            for i in range(3):
                put(core.box("lead", (0.72 * MM, 1.5 * MM, 0.26 * MM), ((i - 1) * 2.3 * MM, -2.6 * MM, 0.05 * MM), mat=m["tin"], bevel=0.05 * MM, base=True))
            put(core.box("tab", (3 * MM, 1.5 * MM, 0.26 * MM), (0, 2.6 * MM, 0.05 * MM), mat=m["tin"], bevel=0.05 * MM, base=True))
        elif kind == "can":
            r = q["r"] * MM
            put(core.box("base", (r * 2.08, r * 2.08, 0.7 * MM), (0, 0, 0.1 * MM), mat=m["plastic"], bevel=0.3 * MM, base=True))
            put(core.lathe("can", [(0, 7.0 * MM), (r * 0.9, 7.0 * MM), (r * 0.97, 6.8 * MM), (r * 0.97, 2.3 * MM), (r * 0.9, 1.95 * MM), (r * 0.97, 1.6 * MM), (r * 0.97, 0.7 * MM)], mat=m["can"], segs=64))
            put(bench.plate("mark", [[(r * 0.9 * math.cos(math.radians(d)), r * 0.9 * math.sin(math.radians(d))) for d in range(140, 221, 4)]], 0.02 * MM, m["plastic"], loc=(0, 0, 7.02 * MM)))
        elif kind == "crystal":
            put(core.box("crystal", (3.2 * MM, 2.5 * MM, 0.8 * MM), (0, 0, 0.1 * MM), mat=m["can"], bevel=0.2 * MM, base=True))
        elif kind == "lga":
            w, h = q["w"] * MM, q["h"] * MM
            put(core.box("sensor", (w, h, 0.9 * MM), (0, 0, 0.1 * MM), mat=m["can"], bevel=0.12 * MM, base=True))
            put(core.cylinder("port", 0.22 * MM, 0.02 * MM, (w * 0.22, h * 0.22, 1.0 * MM), mat=m["hole"], verts=20))
        elif kind == "header":
            n = q["n"]
            put(core.box("header", (n * 2.54 * MM, 5.08 * MM, 2.5 * MM), (0, 0, 0.1 * MM), mat=m["plastic"], bevel=0.25 * MM, base=True))
            for i in range(n):
                for j in range(2):
                    put(core.box("pin", (0.64 * MM, 0.64 * MM, 8.4 * MM), ((i - (n - 1) / 2) * 2.54 * MM, (j - 0.5) * 2.54 * MM, 0.1 * MM), mat=m["gold"], bevel=0.15 * MM, base=True))
        elif kind == "button":
            put(core.box("button", (5.2 * MM, 5.2 * MM, 1.7 * MM), (0, 0, 0.1 * MM), mat=m["steel"], bevel=0.2 * MM, base=True))
            put(core.cylinder("cap", 1.6 * MM, 0.9 * MM, (0, 0, 1.8 * MM), mat=m["plastic"], bevel=0.2 * MM, base=True))
        core.parent(mine, root)
        add(root)
    return out


def _processor(m):
    root = core.empty("processor")
    body = 11.6 * MM
    parts = [
        core.box("epoxy", (body, body, 1.4 * MM), (0, 0, 0.12 * MM), mat=m["epoxy"], bevel=0.16 * MM, base=True),
        core.text("maker", "CHRONOS", 1.5 * MM, (0, 1.6 * MM, 1.53 * MM), (0, 0, 0), m["etched"], font=m["font"]),
        core.text("number", "CH-M4  2648", 1.0 * MM, (0, -2.2 * MM, 1.53 * MM), (0, 0, 0), m["etched"], font=m["font"]),
        core.cylinder("dot", 0.5 * MM, 0.02 * MM, (-4.4 * MM, -4.4 * MM, 1.525 * MM), mat=m["etched"], verts=24),
    ]
    for side in range(4):
        for i in range(16):
            u = (i - 7.5) * 0.65 * MM
            for size, y, z, tilt in (((0.26, 0.75, 0.13), 6.0, 0.75, 0), ((0.26, 0.13, 0.72), 6.42, 0.42, 8), ((0.26, 0.75, 0.13), 6.8, 0.07, 0)):
                a = math.radians(side * 90)
                x0, y0 = u, y * MM
                parts.append(
                    core.box("lead", tuple(s * MM for s in size), (x0 * math.cos(a) - y0 * math.sin(a), x0 * math.sin(a) + y0 * math.cos(a), z * MM), (tilt, 0, side * 90), mat=m["tin"])
                )
    words = [p for p in parts if p.type != "MESH"]
    joined = core.join([p for p in parts if p.type == "MESH"], "processor body")
    core.parent([joined, *words], root)
    return root


def _drum(m, name, r, width, y, z=0.0, x=0.0):
    """A joint: a short cylinder across the arm, a cap each end and a seam round its middle."""
    ends = []
    c = (x * MM, y * MM, z * MM)
    ends.append(core.cylinder(name, r * MM, width * MM, c, (90, 0, 0), m["shell"], 96, 1.6 * MM))
    for s in (-1, 1):
        ends.append(core.cylinder(name + " cap", (r - 3.0) * MM, 1.6 * MM, (c[0], c[1] + s * (width / 2) * MM, c[2]), (90, 0, 0), m["ink"], 96, 0.5 * MM))
    return ends


def _arm(m):
    """The arm, link by link. Each link hangs from an empty at its joint; X runs along the link."""
    base = core.empty("arm base", (ARM.x * MM, ARM.y * MM, PLATE_TOP * MM))
    fixed = [
        core.cylinder("foot", 23 * MM, 5 * MM, (0, 0, 0), mat=m["alloy"], verts=128, bevel=0.8 * MM, base=True),
        core.cylinder("pedestal", 17.5 * MM, 11 * MM, (0, 0, 5 * MM), mat=m["shell"], verts=128, bevel=1.4 * MM, base=True),
        core.cylinder("seam", 16.6 * MM, 1.2 * MM, (0, 0, 15.6 * MM), mat=m["ink"], verts=128, base=True),
    ]
    for i in range(4):
        a = math.radians(45 + 90 * i)
        fixed.append(bench.screw("foot bolt", 3 * MM, 6 * MM, mat=m["black"], dark=m["hole"], loc=(20.2 * MM * math.cos(a), 20.2 * MM * math.sin(a), 5 * MM)))
    core.parent(fixed, base)
    yaw = core.empty("yaw")
    yaw.parent = base
    z = SHOULDER - PLATE_TOP
    turret = [core.cylinder("turret", 14.5 * MM, (z - 3) * MM - 16.8 * MM, (0, 0, 16.8 * MM), mat=m["shell"], verts=128, bevel=1.4 * MM, base=True)]
    turret += _drum(m, "shoulder", 15.5, 34, 0, z)
    core.parent(turret, yaw)

    upper = core.empty("upper", (0, 0, z * MM))
    upper.parent = yaw
    parts = _drum(m, "upper root", 15.5, 14, -25.4)
    parts += _drum(m, "upper end", 13, 14, -25.4, x=UPPER)
    parts.append(core.cylinder("upper tube", 9 * MM, UPPER * MM, (UPPER / 2 * MM, -25.4 * MM, 0), (0, 90, 0), m["tube"], 96))
    for x in (16.6, UPPER - 14.2):
        parts.append(core.cylinder("collar", 10.2 * MM, 2.4 * MM, (x * MM, -25.4 * MM, 0), (0, 90, 0), m["ink"], 96, 0.6 * MM))
    core.parent(parts, upper)

    fore = core.empty("fore", (UPPER * MM, 0, 0))
    fore.parent = upper
    parts = _drum(m, "fore root", 13, 14, -11)
    parts += _drum(m, "fore end", 10.8, 14, -11, x=FORE)
    parts.append(core.cylinder("fore tube", 7.2 * MM, FORE * MM, (FORE / 2 * MM, -11 * MM, 0), (0, 90, 0), m["tube"], 96))
    for x in (14, FORE - 11.8):
        parts.append(core.cylinder("collar", 8.3 * MM, 2.1 * MM, (x * MM, -11 * MM, 0), (0, 90, 0), m["ink"], 96, 0.5 * MM))
    core.parent(parts, fore)

    # The wrist hangs straight down, whatever the arm does, with the nozzle on it.
    wrist = core.empty("wrist", (FORE * MM, 0, 0))
    wrist.parent = fore
    y = 1.8
    parts = _drum(m, "wrist joint", 10.8, 11, y)
    parts += [
        core.cylinder("wrist body", 8.6 * MM, 15 * MM, (0, y * MM, -13.5 * MM), mat=m["shell"], verts=96, bevel=1.0 * MM),
        core.cylinder("flange", 7.8 * MM, 2.4 * MM, (0, y * MM, -22 * MM), mat=m["ink"], verts=96, bevel=0.5 * MM),
        core.cylinder("holder", 5.2 * MM, 8 * MM, (0, y * MM, -27 * MM), mat=m["alloy"], verts=64, bevel=0.5 * MM),
        core.lathe("nozzle", [(0, -30.6 * MM), (3.4 * MM, -30.6 * MM), (3.4 * MM, -33.6 * MM), (1.5 * MM, -36.4 * MM), (1.5 * MM, -38.4 * MM), (0, -38.4 * MM)], (0, y * MM, 0), mat=m["brass"], segs=64),
        core.lathe("cup", [(0, -38 * MM), (1.7 * MM, -38 * MM), (2.1 * MM, -39.4 * MM), (1.7 * MM, -40 * MM), (3.0 * MM, -TOOL * MM), (0, -(TOOL - 0.3) * MM)], (0, y * MM, 0), mat=m["rubber"], segs=64),
        core.cylinder("fitting", 1.9 * MM, 5 * MM, (0, (y - 6.6) * MM, -27 * MM), (90, 0, 0), m["brass"], 40, 0.3 * MM),
        core.tube("air line", [(0, (y - 9) * MM, -27 * MM), (0, (y - 17) * MM, -27 * MM), (-0.004, (y - 21) * MM, -10 * MM), (-0.016, (y - 17) * MM, 14 * MM), (-0.030, (y - 15) * MM, 12 * MM)], 1.25 * MM, m["air"]),
    ]
    core.parent(parts, wrist)
    # The forward offset of the tool from the arm's plane.
    return {"yaw": yaw, "upper": upper, "fore": fore, "wrist": wrist, "side": y}


def _reach(arm, tip):
    """Solve the joints so the nozzle's tip is at `tip` (mm, in the scene)."""
    dx, dy = tip[0] - ARM.x, tip[1] - ARM.y
    far = math.hypot(dx, dy)
    side = arm["side"]
    yaw = math.atan2(dy, dx) - math.asin(side / far)
    r = math.sqrt(far * far - side * side)
    z = tip[2] + TOOL - SHOULDER
    d = min(UPPER + FORE - 0.5, math.hypot(r, z))
    lift = math.atan2(z, r) + math.acos((UPPER**2 + d * d - FORE**2) / (2 * UPPER * d))
    bend = math.pi - math.acos((UPPER**2 + FORE**2 - d * d) / (2 * UPPER * FORE))
    arm["yaw"].rotation_euler = (0, 0, yaw)
    arm["upper"].rotation_euler = (0, -lift, 0)
    arm["fore"].rotation_euler = (0, bend, 0)
    arm["wrist"].rotation_euler = (0, lift - bend, 0)
    return yaw


def build(scene, aspect):
    with open(os.path.join(MADE, "parts.json")) as f:
        data = json.load(f)
    metal = lambda n, c, r: core.principled(n, c, rough=r, metal=1.0)
    font = core.load_font(os.path.expanduser("~/.local/share/fonts/chronos/Figtree-Bold.ttf")) if os.path.isfile(os.path.expanduser("~/.local/share/fonts/chronos/Figtree-Bold.ttf")) else None
    m = {
        "alloy": bench.blasted("fixture plate", (0.60, 0.61, 0.63), rough=0.36),
        "shell": bench.moulded("arm shell", core.srgb("#dfe4e6"), rough=0.36, strength=0.03, coat=0.15),
        "tube": bench.blasted("arm tube", (0.72, 0.73, 0.75), rough=0.3),
        "ink": bench.moulded("arm caps", core.srgb("#2b4656"), rough=0.38, strength=0.04),
        "black": core.principled("black oxide", (0.028, 0.028, 0.031), rough=0.33, metal=0.75),
        "hole": core.principled("hole", (0.006, 0.006, 0.007), rough=0.7),
        "brass": metal("brass", (0.86, 0.64, 0.33), 0.2),
        "rubber": core.principled("suction cup", (0.02, 0.02, 0.022), rough=0.6),
        "air": core.principled("air line", core.srgb("#3c82a2"), rough=0.25, coat=0.4, transmission=0.25),
        "tin": metal("tin", (0.80, 0.81, 0.82), 0.24),
        "solder": metal("solder", (0.76, 0.77, 0.79), 0.16),
        "gold": metal("gold", (1.0, 0.74, 0.40), 0.2),
        "steel": metal("steel", (0.70, 0.71, 0.73), 0.2),
        "can": metal("shield", (0.74, 0.75, 0.77), 0.3),
        "epoxy": bench.moulded("epoxy", (0.017, 0.017, 0.019), rough=0.5, grain=5200, strength=0.1),
        "etched": core.principled("laser mark", (0.42, 0.43, 0.44), rough=0.6),
        "plastic": bench.moulded("black plastic", (0.014, 0.014, 0.016), rough=0.45),
        "nylon": bench.moulded("nylon", core.srgb("#e9e3d3"), rough=0.42, strength=0.03),
        "ferrite": bench.moulded("ferrite", (0.05, 0.052, 0.056), rough=0.55, strength=0.12),
        "ceramic": core.principled("ceramic", (0.46, 0.33, 0.21), rough=0.42),
        "resistor": core.principled("resistor", (0.012, 0.012, 0.014), rough=0.3),
        "module": core.principled("module board", (0.010, 0.012, 0.014), rough=0.3),
        "core": core.principled("board core", (0.42, 0.35, 0.22), rough=0.6),
        "font": font,
    }
    for i in range(3):
        m[f"led:D{i + 1}"] = core.principled(f"light {i + 1}", (0.75, 0.8, 0.72), rough=0.2, emit=(0.03, 1.0, 0.16), emit_strength=0.0)

    # The plate everything is bolted to.
    plate_holes = [bench.circle(1.7 * MM, 24, x * MM, y * MM) for x in (-70, 70) for y in (-61, 61)]
    grid = [bench.circle(1.6 * MM, 20, x * MM, y * MM) for x in (44, 56) for y in (-46, -30, -14)] + [bench.circle(1.6 * MM, 20, x * MM, y * MM) for x in (-58, -42, -26) for y in (30, 46)]
    bench.plate("fixture", [bench.rounded_rect(152 * MM, 134 * MM, 7 * MM), *plate_holes, *grid], PLATE_TOP * MM, m["alloy"], 0.7 * MM, base=True)
    W, H = data["size"]
    holes = [bench.circle(1.65 * MM, 40, (x - W / 2) * MM, (y - H / 2) * MM) for x, y in data["holes"]]
    edge = bench.rounded_rect(W * MM, H * MM, 2.5 * MM)
    board = core.empty("board", (BOARD.x * MM, BOARD.y * MM, 0))
    lying = [
        bench.plate("board core", [edge, *holes], 1.5 * MM, m["core"], 0.06 * MM, (0, 0, (BOARD_TOP - 1.6) * MM), base=True),
        bench.flat_uv(bench.plate("board face", [bench.rounded_rect((W - 0.1) * MM, (H - 0.1) * MM, 2.45 * MM), *holes], 0.1 * MM, _board_material(), 0, (0, 0, (BOARD_TOP - 0.1) * MM), base=True), W * MM, H * MM),
    ]
    for x, y in data["holes"]:
        at = ((x - W / 2) * MM, (y - H / 2) * MM)
        lying.append(core.cylinder("standoff", 2.9 * MM, 7 * MM, (*at, PLATE_TOP * MM), mat=m["brass"], verts=6, bevel=0.2 * MM, base=True))
        lying.append(bench.screw("board screw", 3 * MM, 4 * MM, mat=m["steel"], dark=m["hole"], loc=(*at, BOARD_TOP * MM)))
    core.parent(lying, board)
    top = core.empty("on the board", (0, 0, BOARD_TOP * MM))
    top.parent = board
    data["parts"] = [q for q in data["parts"] if q["kind"] != "qfp"]
    core.parent(_parts(m, data, top), top)

    # A motor lead from the last connector to the arm: the board drives it.
    jx, jy = (76.5 - W / 2) + BOARD.x, (6.2 - H / 2) + BOARD.y
    core.box("plug", (9.6 * MM, 5.0 * MM, 6.5 * MM), (jx * MM, jy * MM, (BOARD_TOP + 2.4) * MM), mat=m["nylon"], bevel=0.3 * MM, base=True)
    for i, colour in enumerate(("#b12129", "#1c1c1f", "#d8a32c", "#e8e8e4")):
        wire = core.principled(f"wire {i}", core.srgb(colour), rough=0.4)
        o = (i - 1.5) * 2.0
        core.tube(
            f"lead {i}",
            [((jx + o) * MM, jy * MM, (BOARD_TOP + 8) * MM), ((jx + o) * MM, jy * MM, (BOARD_TOP + 17) * MM), ((jx + 16 + o * 0.5) * MM, (jy - 2 + o) * MM, (BOARD_TOP + 17) * MM), ((jx + 36) * MM, (jy + 12 + o * 0.9) * MM, (PLATE_TOP + 1.5) * MM), ((ARM.x + 10 + o * 0.5) * MM, (ARM.y - 46) * MM, (PLATE_TOP + 1.2) * MM), ((ARM.x + 2 + o * 0.9) * MM, (ARM.y - 16.4) * MM, (PLATE_TOP + 9) * MM)],
            0.72 * MM,
            wire,
        )

    bench.bright_studio(scene, radius=0.17, rotate=200, strength=0.62, key=22)
    camera = core.Camera(scene, lens=85)
    camera.data.clip_start = 0.01
    return {"camera": camera, "arm": _arm(m), "chip": _processor(m), "m": m}


# The nozzle's path: how far from its place on the board (mm), at a moment.
PATH = [(0.0, (22, 17, 34)), (0.34, (3, 2.4, 15)), (0.5, (0, 0, 8.5)), (0.66, (0, 0, 0)), (0.74, (0, 0, 0)), (1.0, (9, 8, 27))]


def frame(state, t, aspect):
    for (t0, a), (t1, b) in zip(PATH, PATH[1:]):
        if t <= t1:
            k = (t - t0) / (t1 - t0)
            offset = core.lerp(a, b, core.ease(k) if t0 >= 0.5 else k)
            break
    home = (BOARD.x + 1.0, BOARD.y + 1.0, BOARD_TOP + 1.52)
    tip = tuple(h + o for h, o in zip(home, offset))
    _reach(state["arm"], tip)
    held = t < 0.7
    at = tip if held else home
    state["chip"].location = (at[0] * MM, at[1] * MM, (at[2] - 1.52) * MM)
    state["chip"].rotation_euler = (0, 0, math.radians(core.lerp(16, 0, core.ease(min(1, t / 0.5)))))
    for i in range(3):
        glow = core.ease(min(1.0, max(0.0, (t - 0.74 - i * 0.05) / 0.06)))
        core._bsdf(state["m"][f"led:D{i + 1}"]).inputs["Emission Strength"].default_value = 2.6 * glow
    around = math.radians(core.lerp(-118, -106, t))
    up = math.radians(core.lerp(31, 35, t))
    centre = (0.0, 0.004, 0.040)
    distance = 0.66
    eye = (
        centre[0] + distance * math.cos(up) * math.cos(around),
        centre[1] + distance * math.cos(up) * math.sin(around),
        centre[2] + distance * math.sin(up),
    )
    state["camera"].set(eye, centre, lens=85, focus=(BOARD.x * MM, BOARD.y * MM, BOARD_TOP * MM), fstop=14)
