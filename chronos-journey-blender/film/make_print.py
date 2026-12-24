#!/usr/bin/env python3
"""Slice the gear in the 3D printing exhibit: every bead of plastic the printer lays down.

    python3 chronos-journey-blender/film/make_print.py

A herringbone gear (22 teeth, their slant reversing half way up), sliced as a
slicer would: three walls round the teeth and the bore, gyroid infill between
them, solid layers at the bottom and top. Writes the lines of every layer, in
millimetres, to .cache/film/made/print/layers.npz for shots/exhibit_print.py.
Needs numpy, scipy and contourpy.
"""
import math
import os

import contourpy
import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), ".cache", "film", "made", "print")
TEETH, MODULE = 22, 5.6
HEIGHT, LAYER, LINE = 46.0, 0.92, 1.35
BORE = 15.0
TWIST = 15.5  # degrees each half turns
SOLID = 3
CELL = 19.0  # the gyroid's period

rp = TEETH * MODULE / 2
rb = rp * math.cos(math.radians(20))
ra, rf = rp + MODULE, rp - 1.2 * MODULE
inv = lambda a: math.tan(a) - a
half = math.pi / (2 * TEETH) - 0.008 + inv(math.radians(20))
outline = []
for k in range(TEETH):
    c = 2 * math.pi * k / TEETH
    side = [(rf, half - inv(0) + 0.02)] if rf < rb else []
    start = max(rf, rb)
    for i in range(12):
        r = start + (ra - start) * i / 11
        side.append((r, half - inv(math.acos(min(1, rb / r)))))
    outline += [(r * math.cos(c - a), r * math.sin(c - a)) for r, a in side]
    outline += [(r * math.cos(c + a), r * math.sin(c + a)) for r, a in reversed(side)]
outline = np.array(outline)

# The distance to the gear's edge, on a grid: its level lines are the walls.
RES = 0.125
reach = ra + 3
axis = np.arange(-reach, reach + RES, RES)
gx, gy = np.meshgrid(axis, axis)
from PIL import Image, ImageDraw  # noqa: E402

big = Image.new("L", (len(axis) * 2, len(axis) * 2), 0)
ImageDraw.Draw(big).polygon([((x + reach) / RES * 2 + 1, (y + reach) / RES * 2 + 1) for x, y in outline], fill=255)
inside = np.asarray(big) > 127
sdf = (ndimage.distance_transform_edt(inside) - ndimage.distance_transform_edt(~inside)) * RES / 2
sdf = ndimage.gaussian_filter(sdf, 1.6)[::2, ::2]
bore = np.hypot(gx, gy) - BORE


def lines(field, level, least=2.0, step=1):
    found = contourpy.contour_generator(gx, gy, field).lines(level)
    out = []
    for p in found:
        if np.hypot(*np.diff(p, axis=0).T).sum() > least:
            keep = p[::step]
            closed = np.allclose(p[0], p[-1])
            out.append((keep[:-1] if closed and np.allclose(keep[0], keep[-1]) else keep, closed))
    return out


walls = [w for i in range(3) for w in lines(sdf, LINE * (i + 0.5) * 0.93, step=3)]
angles = np.linspace(0, 2 * math.pi, 120, endpoint=False)
rings = [(np.stack([np.cos(angles), np.sin(angles)], 1) * (BORE + LINE * (i + 0.5) * 0.93), True) for i in range(3)]

layers = round(HEIGHT / LAYER)
data = {"meta": np.array([layers, LAYER, LINE, TWIST, ra, BORE])}


def store(name, items):
    data[name + "_xy"] = np.concatenate([p for p, _ in items]).astype(np.float32) if items else np.zeros((0, 2), np.float32)
    data[name + "_n"] = np.array([len(p) * (1 if closed else -1) for p, closed in items], np.int32)


store("walls", walls)
store("bore", rings)
turns = []
for i in range(layers):
    z = (i + 0.5) * LAYER
    f = z / HEIGHT
    turn = math.radians(TWIST * (1 - abs(2 * f - 1)))
    turns.append(turn)
    c, s = math.cos(-turn), math.sin(-turn)
    u, v = (gx * c - gy * s + reach) / RES, (gx * s + gy * c + reach) / RES
    room = np.minimum(ndimage.map_coordinates(sdf, [v, u], order=1, mode="nearest"), bore) - LINE * 2.75
    if i < SOLID or i >= layers - SOLID:
        # Solid: straight lines side by side, turned a quarter every layer.
        across = (gx + gy if i % 2 else gx - gy) / math.sqrt(2)
        items = []
        pitch = LINE * 0.96
        along = (gx - gy if i % 2 else gx + gy) / math.sqrt(2)
        for k in np.arange(-reach, reach, pitch):
            d = np.arange(-reach, reach, 0.25)
            x = (k + d) / math.sqrt(2) if i % 2 else (k + d) / math.sqrt(2)
            y = (k - d) / math.sqrt(2) if i % 2 else (d - k) / math.sqrt(2)
            ok = ndimage.map_coordinates(room, [(y + reach) / RES, (x + reach) / RES], order=1, cval=-1) > 0
            edges = np.flatnonzero(np.diff(np.concatenate([[0], ok.astype(int), [0]])))
            for a, b in zip(edges[::2], edges[1::2]):
                if b - a > 6:
                    items.append((np.array([[x[a], y[a]], [x[b - 1], y[b - 1]]]), False))
    else:
        w = 2 * math.pi / CELL
        g = np.sin(w * gx) * np.cos(w * gy) + np.sin(w * gy) * math.cos(w * z) + math.sin(w * z) * np.cos(w * gx)
        items = lines(np.ma.masked_where(room < 0, g), 0.0, step=4)
    store(f"fill{i}", items)
data["turns"] = np.array(turns)
os.makedirs(OUT, exist_ok=True)
np.savez_compressed(os.path.join(OUT, "layers.npz"), **data)
print(f"{layers} layers -> {OUT}")
