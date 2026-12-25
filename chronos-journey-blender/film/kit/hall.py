"""The workshop in the middle of the model: a saw-tooth hall in basswood and card, and what works inside it.

It comes as separate parts, the way it's cut, so a shot can put it together
(assemble) or run it (run). Its front is left open, like a section model.
"""

import math
import random

from mathutils import Vector

from . import bench, core, model

AT = (-0.02, 0.035, 0.012)  # where it stands on the model
W, D = 0.190, 0.100
BAYS = 5
BAY = W / BAYS
EAVE, PEAK = 0.0360, 0.0505
FLOOR = 0.0015
BELT_Y, BELT_Z = -0.004, 0.0052
PITCH = 0.019
STATIONS = (-0.0475, 0.0095)  # where the two robots work, multiples of the pitch apart
CYCLES = 3  # products made in one loop


class Hall:
    def __init__(self, kit, coll=None):
        self.kit = kit
        self.root = core.empty("Hall", AT)
        self.parts = []  # [object, home, (dx, dy, dz) it comes from, start, end]
        self.lamps = []  # [light, power]
        self.build()

    def part(self, obj, away, start, end):
        obj.parent = self.root
        self.parts.append([obj, obj.location.copy(), Vector(away), start, end])
        return obj

    def group(self, name, objs, away, start, end):
        root = core.empty(name)
        core.parent(objs, root)
        return self.part(root, away, start, end)

    def floor(self):
        """Polished concrete, in tinted acrylic: it takes the light from the windows."""
        mat = core.principled("hall floor", core.srgb("#6f777b"), rough=0.32, spec=0.5)
        core.add_noise_roughness(mat, scale=90, amount=0.16)
        return mat

    # ---- The building

    def build(self):
        kit, hw, hd = self.kit, W / 2, D / 2
        floor = core.box("hall floor", (W + 0.012, D + 0.012, FLOOR), (0, 0, FLOOR / 2), mat=self.floor(), bevel=0.0002)
        lines = [core.box("line", (W - 0.004, 0.0005, 0.00004), (0, y, FLOOR + 0.00003), mat=kit.white) for y in (-0.018, 0.014)]
        self.group("slab", [floor, *lines], (0, -0.09, 0.0), 0.00, 0.14)
        # Portal frames: two posts and a lattice beam, cut from one sheet.
        for i in range(BAYS + 1):
            x = -hw + i * BAY
            outer = [(-hd - 0.0012, 0), (-hd + 0.0012, 0), (-hd + 0.0012, EAVE - 0.0045), (hd - 0.0012, EAVE - 0.0045), (hd - 0.0012, 0), (hd + 0.0012, 0), (hd + 0.0012, EAVE), (-hd - 0.0012, EAVE)]
            holes = []
            n = 14
            span = D - 0.007
            for k in range(n):
                a = -span / 2 + span * k / n + 0.0006
                b = -span / 2 + span * (k + 1) / n - 0.0006
                lo, hi = EAVE - 0.0037, EAVE - 0.0008
                holes.append([(a, lo), (b, lo), ((a + b) / 2, hi)] if k % 2 else [(a, hi), ((a + b) / 2, lo), (b, hi)])
            frame = bench.plate(f"portal {i}", [outer, *holes], 0.0016, kit.bass, rot=(90, 0, 90), loc=(x, 0, FLOOR), sharp=20)
            self.part(frame, (0, 0, 0.13 + 0.01 * i), 0.12 + 0.035 * i, 0.32 + 0.035 * i)
        # Walls with tall windows: the back and the two ends.
        def wall(length, bays, name):
            outline = [(-length / 2, 0), (length / 2, 0), (length / 2, EAVE), (-length / 2, EAVE)]
            holes = []
            step = length / bays
            for k in range(bays):
                c = -length / 2 + (k + 0.5) * step
                for a, b in ((0.0095, 0.0205), (0.0215, 0.0315)):
                    for s in (-1, 1):
                        x0, x1 = sorted((c + s * 0.0004, c + s * step * 0.36))
                        holes.append([(x0, a), (x1, a), (x1, b), (x0, b)])
            return bench.plate(name, [outline, *holes], 0.001, kit.white, rot=(90, 0, 0), sharp=20)

        back = wall(W, BAYS * 2, "back wall")
        back.location = (0, hd + 0.0018, FLOOR)
        self.part(back, (0, 0.05, 0.11), 0.34, 0.52)
        for s, begin in ((-1, 0.40), (1, 0.44)):
            end = wall(D, 5, "end wall")
            end.rotation_euler = (math.radians(90), 0, math.radians(90))
            end.location = (s * (hw + 0.0018), 0, FLOOR)
            self.part(end, (s * 0.12, 0, 0.03), begin, begin + 0.18)
        # The saw-tooth roof, one tooth at a time.
        self.glazing = core.principled("north light", core.srgb("#dfe6e6"), rough=0.5, spec=0.4)
        for i in range(BAYS):
            x0, x1 = -hw + i * BAY, -hw + (i + 1) * BAY
            z0, z1 = EAVE + FLOOR + 0.0003, PEAK + FLOOR
            slope = math.degrees(math.atan2(z1 - z0, BAY - 0.0016))
            run = math.hypot(z1 - z0, BAY - 0.0016)
            sheet = core.box("roof sheet", (run + 0.002, D + 0.008, 0.0009), ((x0 + x1) / 2 - 0.0004, 0, (z0 + z1) / 2 + 0.0005), (0, -slope, 0), mat=kit.white, bevel=0.0001)
            ribs = [core.box("rib", (run + 0.002, 0.0007, 0.0007), ((x0 + x1) / 2 - 0.0004, y, (z0 + z1) / 2 + 0.0012), (0, -slope, 0), mat=kit.white) for y in [(-D / 2 + k * D / 12) for k in range(13)]]
            mullions = [core.box("mullion", (0.0009, 0.0008, z1 - z0), (x1 - 0.0008, -D / 2 + k * D / 10, (z0 + z1) / 2), mat=kit.bass) for k in range(11)]
            cheeks = []
            for y in (-hd, hd):
                cheeks.append(bench.plate("cheek", [[(x0 + 0.001, z0), (x1 - 0.0012, z0), (x1 - 0.0012, z1 - 0.0006)]], 0.0012, kit.bass, rot=(90, 0, 0), loc=(0, y, 0), sharp=20))
            self.group(f"roof {i}", [sheet, *ribs, *mullions, *cheeks], (0, 0.01 * (-1) ** i, 0.15), 0.50 + 0.045 * i, 0.68 + 0.045 * i)
        # The sign, on its little scaffold over the open front.
        self.sign_mat = core.principled("sign red", core.srgb("#b3161b"), rough=0.4, emit=core.srgb("#e0221f"), emit_strength=0.0)
        self.sign = model.wordmark(0.066, 0.0012, self.sign_mat, "Sign", loc=(0, 0, 0.0088))
        posts = [core.box("post", (0.0007, 0.0007, 0.026), (x, 0.0014, 0.0020), mat=kit.steel) for x in (-0.026, -0.009, 0.009, 0.026)]
        rails = [core.box("rail", (0.060, 0.0006, 0.0006), (0, 0.0012, z), mat=kit.steel) for z in (0.003, 0.0145)]
        sign = self.group("sign", [self.sign, *posts, *rails], (0, -0.05, 0.10), 0.72, 0.88)
        sign.location = (0.0, -hd - 0.0020, EAVE + 0.0165)
        self.parts[-1][1] = sign.location.copy()
        # Pendant lamps between the frames.
        self.bulb = core.principled("bulb", core.srgb("#fff1d6"), rough=0.4, emit=core.kelvin(2900), emit_strength=0.0)
        for i in range(BAYS):
            for y in (-0.024, 0.022):
                x = -hw + (i + 0.5) * BAY
                shade = core.lathe("shade", [(0.0005, 0.0022), (0.0012, 0.0019), (0.0026, 0.0002), (0.0025, 0.0001), (0.0010, 0.0016), (0.0, 0.0018)], mat=kit.dark, segs=24)
                ball = core.sphere("bulb", 0.0009, (0, 0, 0.0007), self.bulb, segs=12)
                wire = core.cylinder("flex", 0.00015, 0.010, (0, 0, 0.0070), mat=kit.dark, verts=6)
                lamp = self.group("lamp", [shade, ball, wire], (0, 0, 0.12), 0.56 + 0.03 * i, 0.74 + 0.03 * i)
                lamp.location = (x, y, 0.0275)
                self.parts[-1][1] = lamp.location.copy()
                light = core.spot_light("pendant", (0, 0, -0.0002), (0, 0, -1), 1.0, angle=150, blend=0.9, colour=core.kelvin(3000), radius=0.0016)
                light.parent = lamp
                self.lamps.append(light)

    def assemble(self, t):
        """Put the building together: every part comes in from its own side and settles."""
        for obj, home, away, start, end in self.parts:
            u = model.span(t, start, end)
            k = 1 - model.settle(u)
            obj.location = home + away * k
            tilt = 0.10 * k * (1 if (start * 1000) % 2 < 1 else -1)
            base = obj.get("turn")
            if base is None:
                obj["turn"] = list(obj.rotation_euler)
                base = obj["turn"]
            obj.rotation_euler = (base[0] + tilt * 0.6, base[1] + tilt, base[2])
            obj.hide_render = u <= 0
            for child in obj.children_recursive:
                child.hide_render = u <= 0

    def lights(self, level, power=0.012, sign=1.0):
        """Turn the lamps up, one pair after another: `level` runs from 0 to 1."""
        n = len(self.lamps)
        for i, light in enumerate(self.lamps):
            light.data.energy = power * core.ease(model.span(level * 1.4, 0.4 * i / n, 0.4 * i / n + 0.5))
        core._bsdf(self.bulb).inputs["Emission Strength"].default_value = 30 * level
        core._bsdf(self.sign_mat).inputs["Emission Strength"].default_value = 1.1 * level * sign

    # ---- What works inside

    def equip(self):
        kit = self.kit
        rng = random.Random(6)
        fixed = []
        # The line: a belt on legs, with rollers showing at both ends.
        L = W - 0.012
        fixed.append(core.box("belt", (L, 0.0066, 0.0005), (0, BELT_Y, BELT_Z - 0.00025), mat=kit.dark))
        for s in (-1, 1):
            fixed.append(core.box("rail", (L + 0.002, 0.0006, 0.0013), (0, BELT_Y + s * 0.0038, BELT_Z - 0.0003), mat=kit.steel, bevel=0.0001))
            fixed.append(core.cylinder("drum", 0.0007, 0.0068, (s * L / 2, BELT_Y, BELT_Z - 0.0008), (90, 0, 0), mat=kit.steel, verts=20))
        for k in range(10):
            x = -L / 2 + 0.004 + k * (L - 0.008) / 9
            for s in (-1, 1):
                fixed.append(core.box("leg", (0.0005, 0.0005, BELT_Z - FLOOR), (x, BELT_Y + s * 0.0036, (BELT_Z + FLOOR) / 2 - 0.0004), mat=kit.steel))
        # The products: a base, a red gear, a cap. Which parts are there depends on how far along they are.
        def gear(name, mat, r=0.0030, h=0.0013):
            outline = bench.involute_gear(14, 2 * r / 16, steps=3)
            return bench.plate(name, [outline, bench.circle(r * 0.28, 24)], h, mat, bevel=0.00008, sharp=25)

        self.gear_mesh = gear("gear", kit.print_red)
        self.items = []
        n = int(L / PITCH) + 3
        for i in range(n):
            base = core.cylinder("base", 0.0029, 0.0012, (0, 0, 0.0006), mat=kit.print_grey, verts=40, bevel=0.0001)
            pin = core.cylinder("pin", 0.0007, 0.0034, (0, 0, 0.0018), mat=kit.steel, verts=16)
            g = core._link(self.gear_mesh.copy())
            g.location = (0, 0, 0.0019)
            cap = core.cylinder("cap", 0.0022, 0.0008, (0, 0, 0.0030), mat=kit.white, verts=36, bevel=0.0001)
            item = core.empty("item")
            core.parent([base, pin, g, cap], item)
            item.parent = self.root
            self.items.append((item, g, cap))
        self.gear_mesh.hide_render = True
        # Two robots, each with its tray of parts behind it.
        self.robots = []
        for k, x in enumerate(STATIONS):
            carried = core._link(self.gear_mesh.copy()) if k == 0 else core.cylinder("cap", 0.0022, 0.0008, mat=kit.white, verts=36, bevel=0.0001)
            carried.hide_render = False
            self.robots.append(Robot(kit, self.root, (x, BELT_Y + 0.0135, FLOOR), carried))
            tray = [core.box("tray", (0.0125, 0.0095, 0.0006), (x + 0.0125, BELT_Y + 0.0145, FLOOR + 0.0042), mat=kit.bass, bevel=0.0001), core.box("stand", (0.010, 0.0075, 0.0042), (x + 0.0125, BELT_Y + 0.0145, FLOOR + 0.0021), mat=kit.white, bevel=0.0001)]
            for a in (-1, 0, 1):
                for b in (-1, 1):
                    piece = core._link(carried.copy())
                    piece.location = (x + 0.0125 + a * 0.0040, BELT_Y + 0.0145 + b * 0.0022, FLOOR + 0.0052)
                    piece.scale = (0.62,) * 3
                    tray.append(piece)
            fixed += tray
        # Printers along the back wall, each with a red part growing in its light.
        self.heads = []
        lit = core.principled("printer light", (0.9, 0.9, 0.88), rough=0.6, emit=core.kelvin(5200), emit_strength=2.0)
        for c in range(5):
            for r in range(2):
                x, y, z = 0.040 + c * 0.0098, 0.0415, FLOOR + 0.0036 + r * 0.0102
                s = 0.0042
                box = [
                    core.box("printer base", (0.0086, 0.0084, 0.0014), (x, y, z), mat=kit.dark, bevel=0.0002),
                    core.box("printer top", (0.0086, 0.0084, 0.0009), (x, y, z + 0.0080), mat=kit.dark, bevel=0.0002),
                    core.box("printer back", (0.0086, 0.0004, 0.0076), (x, y + s - 0.0002, z + 0.0040), mat=lit),
                ]
                for sx in (-1, 1):
                    box.append(core.box("post", (0.0006, 0.0006, 0.0076), (x + sx * 0.0039, y - s + 0.0005, z + 0.0040), mat=kit.dark))
                    box.append(core.box("side", (0.0003, 0.0080, 0.0076), (x + sx * 0.0041, y, z + 0.0040), mat=kit.dark))
                h = rng.uniform(0.0010, 0.0040)
                box.append(bench.plate("printed part", [bench.involute_gear(10, 0.0004, steps=2)], h, kit.print_red, loc=(x, y, z + 0.0007 + h / 2), rot=(0, 0, rng.uniform(0, 90)), sharp=25))
                head = core.box("head", (0.0016, 0.0016, 0.0013), (x, y, z + 0.0007 + h + 0.0011), mat=kit.steel, bevel=0.0002)
                gantry = core.box("gantry", (0.0078, 0.0005, 0.0005), (x, y, z + 0.0007 + h + 0.0014), mat=kit.steel)
                head.parent = gantry.parent = self.root
                self.heads.append((head, gantry, x, y, rng.uniform(0, 6.28)))
                fixed += box
            fixed.append(core.box("rack", (0.0098, 0.0088, 0.0007), (0.040 + c * 0.0098, 0.0415, FLOOR + 0.0026), mat=kit.bass))
            fixed.append(core.box("rack", (0.0098, 0.0088, 0.0007), (0.040 + c * 0.0098, 0.0415, FLOOR + 0.0128), mat=kit.bass))
        for x in (0.0352, 0.0842):
            for y in (0.0375, 0.0455):
                fixed.append(core.box("rack post", (0.0007, 0.0007, 0.0235), (x, y, FLOOR + 0.0117), mat=kit.bass))
        # A machining centre, its window lit.
        x, y = -0.066, 0.0385
        fixed += [
            core.box("machine", (0.024, 0.0135, 0.0150), (x, y, FLOOR + 0.0075), mat=kit.print, bevel=0.0006, segs=3),
            core.box("machine head", (0.010, 0.0085, 0.0050), (x - 0.003, y + 0.001, FLOOR + 0.0170), mat=kit.print_grey, bevel=0.0004),
            core.box("machine window", (0.0115, 0.0003, 0.0072), (x - 0.0025, y - 0.0068, FLOOR + 0.0092), mat=lit),
            core.box("machine frame", (0.0127, 0.0004, 0.0084), (x - 0.0025, y - 0.00665, FLOOR + 0.0092), mat=kit.dark),
            core.box("panel", (0.0036, 0.0006, 0.0050), (x + 0.0088, y - 0.0070, FLOOR + 0.0095), mat=kit.dark, bevel=0.0002),
            core.box("skirt", (0.0245, 0.0140, 0.0016), (x, y, FLOOR + 0.0008), mat=kit.dark),
        ]
        self.spindle = core.cylinder("spindle", 0.0006, 0.0030, (x - 0.0025, y - 0.0071, FLOOR + 0.0110), mat=kit.steel, verts=16)
        self.spindle.parent = self.root
        self.spindle_x = x - 0.0025
        # Shelves of stock, benches, crates.
        for sx in (-0.030, -0.008, 0.014):
            for sz in (0.0005, 0.0065, 0.0125, 0.0185):
                fixed.append(core.box("shelf", (0.0200, 0.0062, 0.0005), (sx, 0.0440, FLOOR + sz), mat=kit.bass))
                u = -0.0085
                while u < 0.0075 and sz < 0.018:
                    w = rng.uniform(0.0022, 0.0044)
                    h = rng.uniform(0.0018, 0.0044)
                    if rng.random() < 0.85:
                        fixed.append(core.box("stock", (w, 0.0045, h), (sx + u + w / 2, 0.0440, FLOOR + sz + 0.00025 + h / 2), (0, 0, rng.gauss(0, 2)), mat=rng.choice((kit.kraft, kit.white, kit.warm, kit.print_grey)), bevel=0.0001))
                    u += w + 0.0004
            for ex in (-0.0098, 0.0098):
                for ey in (0.0412, 0.0468):
                    fixed.append(core.box("upright", (0.0005, 0.0005, 0.0190), (sx + ex, ey, FLOOR + 0.0095), mat=kit.bass))
        for x, y in ((0.012, -0.036), (0.062, -0.036)):
            fixed.append(core.box("bench top", (0.026, 0.0085, 0.0007), (x, y, FLOOR + 0.0041), mat=kit.bass, bevel=0.0001))
            for ex in (-0.0122, 0.0122):
                for ey in (-0.0035, 0.0035):
                    fixed.append(core.box("bench leg", (0.0007, 0.0007, 0.0038), (x + ex, y + ey, FLOOR + 0.0019), mat=kit.bass))
            for k in range(4):
                w = rng.uniform(0.0015, 0.0034)
                fixed.append(core.box("tool", (w, rng.uniform(0.0012, 0.0026), rng.uniform(0.0008, 0.0026)), (x - 0.009 + k * 0.006, y + rng.uniform(-0.002, 0.002), FLOOR + 0.0054), (0, 0, rng.uniform(-20, 20)), mat=rng.choice((kit.white, kit.print_grey, kit.dark, kit.kraft)), bevel=0.0001))
        big = gear("big gear", kit.print_red, r=0.0046, h=0.0014)
        big.location = (0.066, -0.0355, FLOOR + 0.0056)
        big.rotation_euler = (math.radians(12), 0, 0.3)
        fixed.append(big)
        for x, y, w, h in ((0.0845, -0.0085, 0.0062, 0.0050), (0.0845, -0.0085, 0.0052, 0.0095), (0.0840, 0.012, 0.0060, 0.0048)):
            fixed.append(core.box("crate", (w, w, 0.0042), (x, y, FLOOR + h - 0.0020), (0, 0, rng.uniform(-8, 8)), mat=kit.kraft, bevel=0.0001))
        # The overhead crane.
        for y in (-0.0445, 0.0345):
            fixed.append(core.box("crane rail", (W - 0.003, 0.0009, 0.0011), (0, y, 0.0302), mat=kit.steel))
        beam = core.box("crane beam", (0.0022, 0.081, 0.0024), (0, -0.005, 0.0318), mat=kit.brass, bevel=0.0002)
        trolley = core.box("trolley", (0.0046, 0.0046, 0.0018), (0, 0.012, 0.0300), mat=kit.dark, bevel=0.0003)
        cable = core.cylinder("cable", 0.00012, 0.0105, (0, 0.012, 0.0240), mat=kit.steel, verts=6)
        load = core.box("load", (0.0095, 0.0060, 0.0044), (0, 0.012, 0.0165), mat=kit.bass, bevel=0.0001)
        slings = [core.tube("sling", [(0, 0.012, 0.0188), (s * 0.0045, 0.012, 0.0187 - 0.0002)], 0.0001, kit.steel, smooth_path=False) for s in (-1, 1)]
        self.crane = core.empty("crane")
        core.parent([beam, trolley, cable, load, *slings], self.crane)
        self.crane.parent = self.root
        core.parent(fixed, self.root)
        self.fixed = fixed
        # People. One of them is the one in red.
        self.people = []
        def stand(pose, x, y, turn, mat, **kw):
            fig = model.figure(pose, mat, **kw)
            fig.parent = self.root
            fig.location = (x, y, FLOOR)
            fig.rotation_euler = (0, 0, math.radians(turn))
            return fig
        g, w, d, r = kit.print_grey, kit.print, kit.dark, kit.hero
        stand("work", -0.0235, BELT_Y - 0.0085, 172, r)
        stand("work", 0.0345, BELT_Y + 0.0080, 0, g)
        stand("work", 0.0075, -0.0285, 0, w)
        stand("point", 0.0190, -0.0290, 20, d)
        stand("work", 0.0590, -0.0282, 0, g)
        stand("stand", -0.0590, 0.0265, 175, w)
        stand("point", 0.0560, 0.0300, 160, w)
        stand("stand", 0.0660, 0.0290, 200, g)
        self.walkers = [(stand("carry", 0, 0, 90, w), -0.0225, 0.075, 0.0), (stand("walk", 0, 0, -90, g), 0.0215, -0.068, 0.35)]

    def run(self, t):
        """Everything at work. t = 0 and t = 1 are the same moment, so it loops."""
        cycle = t * CYCLES
        c = cycle % 1.0
        step = core.ease(min(1.0, c / 0.42))
        moved = (math.floor(cycle + 1e-9) + step) * PITCH
        L = W - 0.012
        n = len(self.items)
        for i, (item, g, cap) in enumerate(self.items):
            # Stations sit on whole pitches from the start of the belt.
            x = (i * PITCH + moved) % (n * PITCH) - 6 * PITCH
            x += STATIONS[1] - round(STATIONS[1] / PITCH) * PITCH
            item.location = (x, BELT_Y, BELT_Z)
            inside = -L / 2 + 0.003 < x < L / 2 - 0.003
            for child in item.children:
                child.hide_render = not inside
            here = lambda s: abs(x - s) < PITCH * 0.02
            for part, s in ((g, STATIONS[0]), (cap, STATIONS[1])):
                placed = x > s + PITCH * 0.02 or (here(s) and c >= 0.78)
                part.hide_render = not (inside and placed)
        for k, robot in enumerate(self.robots):
            robot.cycle(c, 0.0019 if k == 0 else 0.0030, BELT_Y, BELT_Z)
        for head, gantry, x, y, phase in self.heads:
            a = 2 * math.pi * (4 * t) + phase
            head.location.x = x + 0.0018 * math.sin(a)
            head.location.y = y + 0.0016 * math.cos(a * 1.0)
            gantry.location.y = head.location.y
        self.spindle.location.x = self.spindle_x + 0.0036 * math.sin(2 * math.pi * 2 * t)
        self.crane.location = (0.030 + 0.034 * math.sin(2 * math.pi * t - 0.6), 0, 0)
        for fig, y, reach, phase in self.walkers:
            # There and back, turning round at each end, a small hop per step.
            u = (t + phase) % 1.0
            there = core.ease(min(1.0, u * 2)) - core.ease(max(0.0, u * 2 - 1))
            hop = 0.00022 * abs(math.sin(math.pi * 10 * there))
            fig.location = (-reach + 2 * reach * there, y, FLOOR + hop)
            about = model.span(u, 0.46, 0.54) + model.span(u, 0.96, 1.0) * 0.5 - model.span(u, 0.0, 0.04) * -0.5 - 0.5
            fig.rotation_euler = (0, 0, math.radians(math.copysign(90, reach) + 180 * about))

    def moving(self):
        """What run() moves, for the motion blur."""
        out = [i for i, _, _ in self.items] + [h for h, *_ in self.heads] + [g for _, g, *_ in self.heads]
        out += [self.spindle, self.crane] + [w for w, *_ in self.walkers]
        for r in self.robots:
            out += [r.turn, r.shoulder, r.elbow, r.wrist, r.carried]
        return out

    def switching(self):
        """What appears and disappears."""
        out = []
        for item, *_ in self.items:
            out += list(item.children)
        return out + [r.carried for r in self.robots]


class Robot:
    """A six-axis arm in white print, 16 mm tall, that takes a part from its tray and puts it on the line."""

    L1, L2, HAND = 0.0085, 0.0090, 0.0030

    def __init__(self, kit, root, at, carried):
        self.at = Vector(at)
        self.base = core.empty("robot", at)
        self.base.parent = root
        self.turn = core.empty("turn")
        self.shoulder = core.empty("shoulder", (0, 0, 0.0044))
        self.elbow = core.empty("elbow", (self.L1, 0, 0))
        self.wrist = core.empty("wrist", (self.L2, 0, 0))
        self.turn.parent, self.shoulder.parent, self.elbow.parent, self.wrist.parent = self.base, self.turn, self.shoulder, self.elbow
        w, g, d = kit.print, kit.print_grey, kit.dark
        core.parent([core.cylinder("foot", 0.0028, 0.0010, (0, 0, 0.0005), mat=d, verts=36, bevel=0.0001), core.cylinder("column", 0.0021, 0.0022, (0, 0, 0.0020), mat=w, verts=36, bevel=0.0002)], self.base)
        core.parent([core.box("yoke", (0.0030, 0.0030, 0.0024), (0, 0, 0.0040), mat=w, bevel=0.0006, segs=3), core.cylinder("axis", 0.0013, 0.0042, (0, 0, 0.0044), (90, 0, 0), mat=g, verts=28)], self.turn)
        core.parent([core.box("upper", (self.L1, 0.0019, 0.0021), (self.L1 / 2, 0, 0), mat=w, bevel=0.0007, segs=3), core.cylinder("axis", 0.0012, 0.0031, (self.L1, 0, 0), (90, 0, 0), mat=g, verts=28)], self.shoulder)
        core.parent([core.box("fore", (self.L2, 0.0014, 0.0015), (self.L2 / 2, 0, 0), mat=w, bevel=0.0005, segs=3), core.cylinder("axis", 0.0009, 0.0022, (self.L2, 0, 0), (90, 0, 0), mat=g, verts=24)], self.elbow)
        core.parent([core.cylinder("hand", 0.0006, self.HAND - 0.0008, (0, 0, -(self.HAND - 0.0008) / 2), mat=g, verts=20), core.cylinder("cup", 0.0010, 0.0006, (0, 0, -self.HAND + 0.0006), mat=d, verts=20)], self.wrist)
        self.carried = carried
        carried.parent = self.wrist
        carried.location = (0, 0, -self.HAND - 0.0004)

    def reach(self, target):
        """Point the hand straight down at `target` (in the hall's own space)."""
        d = Vector(target) - self.at
        yaw = math.atan2(d.y, d.x)
        r = math.hypot(d.x, d.y)
        z = d.z + self.HAND - 0.0044
        dist = min(self.L1 + self.L2 - 1e-5, math.hypot(r, z))
        up = math.atan2(z, r) + math.acos((self.L1**2 + dist**2 - self.L2**2) / (2 * self.L1 * dist))
        bend = math.pi - math.acos((self.L1**2 + self.L2**2 - dist**2) / (2 * self.L1 * self.L2))
        self.turn.rotation_euler = (0, 0, yaw)
        self.shoulder.rotation_euler = (0, -up, 0)
        self.elbow.rotation_euler = (0, bend, 0)
        self.wrist.rotation_euler = (0, up - bend, 0)

    def cycle(self, c, height, belt_y, belt_z):
        x, y, z = self.at
        put = (x, belt_y, belt_z + height + 0.0004)
        take = (x + 0.0085, belt_y + 0.0145, z + 0.0058)
        lift = 0.0052
        path = [(0.00, put, lift), (0.22, take, lift), (0.30, take, 0.0002), (0.38, take, lift), (0.62, put, lift), (0.76, put, 0.0), (0.80, put, 0.0), (1.00, put, lift)]
        for (a, p, h), (b, q, k) in zip(path, path[1:]):
            if a <= c <= b:
                u = core.ease((c - a) / (b - a))
                m = [p[i] + (q[i] - p[i]) * u for i in range(3)]
                self.reach((m[0], m[1], m[2] + h + (k - h) * u))
                break
        self.carried.hide_render = not (0.30 <= c < 0.78)
