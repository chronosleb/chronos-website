#!/usr/bin/env python3
"""The film's scale model, as flat sheets: the coast and the mountain cut into contour layers.

    python3 chronos-journey-blender/film/make_terrain.py

The film is one architect's model of a piece of the Lebanese coast on a
workbench, at 1:300: a headland, a port, a runway on the water, a town and
the mountain behind it, cut from 6 mm plywood layer by layer. This works out
the outline of every layer and where the buildings and trees stand, and
writes them to .cache/film/made/model/. Needs numpy, contourpy and Pillow.
"""

import json
import os

import numpy as np
from contourpy import contour_generator
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", ".cache", "film", "made", "model")

# The board, in metres: x along the coast, y from the sea to the mountain.
X0, X1, Y0, Y1 = -1.3, 1.3, -0.85, 0.95
T = 0.006  # one sheet of plywood
STEP = 0.004
SNOW = 0.262  # above this the sheets are white card


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(x, y, scale, seed, octaves=4):
    """Smooth value noise, the same at every resolution."""
    out = np.zeros(np.broadcast(x, y).shape)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        rng = np.random.default_rng(seed + o)
        grid = rng.random((64, 64))
        u, v = x / scale + 7.3 * o + 20, y / scale + 3.1 * o + 20
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        fu, fv = u - i, v - j
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
        g = lambda a, b: grid[(j + b) % 64, (i + a) % 64]
        out += amp * ((g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv)
        total += amp
        amp *= 0.5
        scale *= 0.5
    return out / total


def coast(x):
    """Where the land starts: the headland in the middle, a bay for the port on its left."""
    y = -0.20 - 0.25 * np.exp(-(((x - 0.02) / 0.34) ** 2))
    y += 0.05 * np.exp(-(((x + 0.62) / 0.2) ** 2))
    return y + 0.022 * (noise(x, x * 0 + 1.7, 0.11, 5, 3) - 0.5) * 2


# Level pads: (x0, x1, y0, y1, height in sheets, soft edge)
PLOT = (-0.02, 0.0)  # the middle of the workshop's plot
PADS = [
    (-0.16, 0.12, -0.115, 0.095, 2, 0.05),  # the workshop and the street in front of it
    (-1.02, -0.42, -0.30, -0.06, 1, 0.03),  # the port
    (0.44, 1.24, -0.37, -0.19, 1, 0.03),  # the airport
]
RUNWAY = (0.44, 1.30, -0.36, -0.245)
QUAY = (-1.02, -0.42, -0.31, -0.08)


def heights(x, y):
    d = y - coast(x)
    ridge = noise(x, y, 0.42, 11, 5)
    fold = np.abs(noise(x, y, 0.30, 23, 4) - 0.5) * 2  # valleys running down to the sea
    inland = np.minimum(d, y + 0.21)  # the headland stays low: the mountain keeps its line
    h = 0.0065 + 0.022 * smooth(0.02, 0.42, inland)
    climb = smooth(0.42, 1.12, inland + 0.10 * (ridge - 0.5))
    h += climb**1.25 * (0.20 + 0.23 * ridge + 0.09 * fold)
    # Hills behind the town, lower and nearer.
    h += 0.045 * np.exp(-(((x + 0.55) / 0.22) ** 2 + ((y - 0.24) / 0.13) ** 2))
    h += 0.055 * np.exp(-(((x - 0.62) / 0.26) ** 2 + ((y - 0.27) / 0.15) ** 2))
    for x0, x1, y0, y1, sheets, soft in PADS:
        away = np.hypot(np.maximum(0, np.maximum(x0 - x, x - x1)), np.maximum(0, np.maximum(y0 - y, y - y1)))
        k = 1 - smooth(0, soft, away)
        h = h * (1 - k) + (sheets - 0.5) * T * k
    sea = d < 0
    made = np.zeros_like(sea)
    for x0, x1, y0, y1 in (RUNWAY, QUAY):  # reclaimed land
        made |= (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1 + 0.06)
    h = np.where(sea & ~made, -0.004 + d * 0.05, h)
    return h


def polygons(h, xs, ys, level):
    """The outlines of the land at or above `level`: [[outer, hole, …], …]."""
    gen = contour_generator(xs, ys, h, fill_type="OuterOffset")
    points, offsets = gen.filled(level, 10.0)
    out = []
    for p, o in zip(points, offsets):
        rings = [p[a : b - 1] for a, b in zip(o, o[1:])]
        area = lambda r: abs(np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1])) / 2
        if area(rings[0]) < 1.2e-4:
            continue
        keep = [rings[0]] + [r for r in rings[1:] if area(r) > 0.8e-4]
        out.append([soften(r) for r in keep])
    return out


def soften(ring):
    """A cutter's path: evenly spaced points, a little smoother than the data."""
    closed = np.vstack([ring, ring[:1]])
    seg = np.hypot(*np.diff(closed, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    n = max(12, int(s[-1] / 0.0045))
    q = np.linspace(0, s[-1], n, endpoint=False)
    p = np.column_stack([np.interp(q, s, closed[:, 0]), np.interp(q, s, closed[:, 1])])
    edge = (np.abs(p[:, 0] - X0) < 1e-6) | (np.abs(p[:, 0] - X1) < 1e-6) | (np.abs(p[:, 1] - Y1) < 1e-6)
    for _ in range(2):
        s = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
        p = np.where(edge[:, None], p, s)
    return p


def main():
    os.makedirs(OUT, exist_ok=True)
    xs = np.arange(X0, X1 + STEP / 2, STEP)
    ys = np.arange(Y0, Y1 + STEP / 2, STEP)
    gx, gy = np.meshgrid(xs, ys)
    h = heights(gx, gy)
    layers = []
    top = int(np.ceil(h.max() / T))
    for i in range(top):
        # Sheet i fills from i*T to (i+1)*T wherever the land rises into it.
        level = 0.0 if i == 0 else i * T + T * 0.45
        polys = polygons(h, xs, ys, level)
        layers.append([[r.round(5).tolist() for r in rings] for rings in polys])
    sheets = np.where(h <= 0, 0, np.maximum(1, np.floor((h - 0.45 * T) / T).astype(int) + 1))

    # The sea: how far from the shore, for its colour and the foam line.
    from scipy.ndimage import distance_transform_edt

    away = distance_transform_edt(sheets == 0) * STEP
    shore = np.clip(away / 0.25, 0, 1)
    Image.fromarray((shore[::-1] ** 0.5 * 65535).astype(np.uint16)).save(os.path.join(OUT, "shore.png"))

    rng = np.random.default_rng(42)

    def at(x, y):
        return int(sheets[np.clip(int(round((y - Y0) / STEP)), 0, len(ys) - 1), np.clip(int(round((x - X0) / STEP)), 0, len(xs) - 1)])

    def clear(x, y, r):
        """Room for something `r` across: on land, off the pads."""
        for x0, x1, y0, y1, *_ in [*PADS, (*RUNWAY, 0), (*QUAY, 0)]:
            if x0 - r < x < x1 + r and y0 - r < y < y1 + r:
                return False
        for a in np.linspace(0, 2 * np.pi, 8, endpoint=False):
            if at(x + r * np.cos(a), y + r * np.sin(a)) == 0:
                return False
        return X0 + r < x < X1 - r and y < Y1 - r

    # The town: blocks on a street grid that bends with the coast, thinning
    # out up the hill into villages.
    buildings = []
    cell = 0.071
    for r in range(-9, 13):
        for c in range(-20, 21):
            x = c * cell + 0.035 * (r % 2) * 0.4 + rng.normal(0, 0.003)
            y = r * cell * 0.95 + 0.05 * np.sin(x * 2.2) + rng.normal(0, 0.003)
            if not clear(x, y, 0.031):
                continue
            d = float(y - coast(np.array(x)))
            # The coast road, and the park in front of the workshop, stay open.
            if d < 0.072 or (abs(x + 0.02) < 0.185 and y < -0.08):
                continue
            z = at(x, y) * T
            inland = min(d, y + 0.21)
            dense = 0.98 if inland < 0.40 else 0.80 if inland < 0.52 else 0.0
            if abs(x) > 0.75:
                dense *= 0.8
            if rng.random() > dense:
                continue
            tall = np.clip(rng.gamma(5.0, 1.15) + 1.6 * np.exp(-((x / 0.4) ** 2)) - 5.0 * smooth(0.3, 0.55, inland), 2, 13)
            turn = 6 * np.sin(x * 2.4 + 0.4) + rng.normal(0, 1.2)
            buildings.append([round(float(v), 4) for v in (x, y, z, tall, turn, d)])
    # Villages on the slopes: small houses in clusters.
    houses = []
    for vx, vy, n in ((-0.92, 0.42, 16), (-0.38, 0.50, 18), (0.22, 0.46, 20), (0.66, 0.52, 18), (1.05, 0.40, 14), (-0.05, 0.62, 12), (-0.7, 0.62, 10)):
        for _ in range(n * 6):
            if n <= 0:
                break
            x, y = vx + rng.normal(0, 0.07), vy + rng.normal(0, 0.035)
            if not clear(x, y, 0.014) or any(np.hypot(x - p[0], y - p[1]) < 0.034 for p in houses) or any(np.hypot(x - p[0], y - p[1]) < 0.052 for p in buildings):
                continue
            houses.append([round(float(v), 4) for v in (x, y, at(x, y) * T, rng.uniform(1, 3.4), rng.uniform(0, 90))])
            n -= 1
    trees = []
    for _ in range(9000):
        x, y = rng.uniform(X0, X1), rng.uniform(-0.45, Y1)
        z = at(x, y) * T
        if not clear(x, y, 0.007) or z > SNOW + 0.01:
            continue
        d = float(y - coast(np.array(x)))
        park = abs(x + 0.02) < 0.17 and y < -0.13
        if d < 0.055:
            continue
        p = 0.8 * float(smooth(0.40, 0.55, noise(np.array(x), np.array(y), 0.09, 77, 3))) if park else 0.10 if min(d, y + 0.21) < 0.42 else 0.75 * float(smooth(0.36, 0.6, noise(np.array(x), np.array(y), 0.16, 71, 3)))
        if rng.random() > p:
            continue
        if any(np.hypot(x - q[0], y - q[1]) < 0.046 for q in buildings) or any(np.hypot(x - q[0], y - q[1]) < 0.024 for q in houses):
            continue
        if any(np.hypot(x - q[0], y - q[1]) < 0.013 for q in trees):
            continue
        kind = 2 if z > 0.17 else (0 if rng.random() < 0.45 else 1)  # cedars high up, umbrella pines and round trees below
        trees.append([round(float(v), 4) for v in (x, y, z, rng.uniform(0.75, 1.3), kind)])
    # Palms along the coast road.
    road = [[round(float(x), 4), round(float(coast(np.array(x))) + 0.036, 4)] for x in np.arange(-0.40, 0.44, 0.012)]
    for x in np.arange(-0.38, 0.42, 0.034):
        y = float(coast(np.array(x))) + 0.017
        trees.append([round(float(v), 4) for v in (x, y, at(x, y) * T, rng.uniform(0.9, 1.15), 3)])
    with open(os.path.join(OUT, "model.json"), "w") as f:
        json.dump({"layers": layers, "buildings": buildings, "houses": houses, "trees": trees, "road": road, "t": T, "snow": SNOW, "board": [X0, X1, Y0, Y1]}, f, separators=(",", ":"))
    np.save(os.path.join(OUT, "sheets.npy"), sheets.astype(np.int16))
    print(f"{len(layers)} sheets, {sum(len(l) for l in layers)} pieces, {len(buildings)} buildings, {len(houses)} houses, {len(trees)} trees")
    # A plan, to look at.
    plan = Image.fromarray((np.clip(sheets / max(1, sheets.max()), 0, 1)[::-1] * 255).astype(np.uint8)).convert("RGB")
    plan = plan.resize((plan.width * 2, plan.height * 2), 0)
    from PIL import ImageDraw

    pen = ImageDraw.Draw(plan)
    px = lambda x, y: ((x - X0) / STEP * 2, (Y1 - y) / STEP * 2)
    for b in buildings:
        a = px(b[0], b[1])
        pen.rectangle([a[0] - 9, a[1] - 9, a[0] + 9, a[1] + 9], outline=(255, 160, 60))
    for b in houses:
        a = px(b[0], b[1])
        pen.rectangle([a[0] - 3, a[1] - 3, a[0] + 3, a[1] + 3], outline=(255, 90, 90))
    for b in trees:
        a = px(b[0], b[1])
        pen.point([a, (a[0] + 1, a[1])], fill=(80, 220, 120))
    plan.save(os.path.join(OUT, "plan.png"))


main()
