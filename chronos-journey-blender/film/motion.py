"""How things move from each picture of a film to the next, as small maps.

    python3 motion.py <folder of PNGs> <out.png> <columns> <rows>

For every pair of neighbouring pictures: a grid of `columns` x `rows` cells,
each with the way its part of the picture goes, seen from half-way between
the two. The maps are stacked top to bottom in one image. Red is the way
across and green the way down, as shares of the picture's width and height:
(value - 127) / 127 * blue / 1000. Run by scripts/make-motion.mjs; needs
OpenCV (python3-opencv).
"""

import sys
from pathlib import Path

import cv2
import numpy as np


def grey(path):
    image = cv2.imread(str(path), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    if image.shape[2] == 4:  # over mid grey, so the outline counts too
        alpha = image[..., 3:]
        image = image[..., :3] * alpha + 0.5 * (1 - alpha)
    return (cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) * 255).astype(np.uint8)


def moved(field, flow, share):
    h, w = field.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    at = x + flow[..., 0] * share, y + flow[..., 1] * share
    return cv2.remap(field, *at, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def between(a, b, flow):
    """The flow from a to b, seen from half-way."""
    there, back = flow.calc(a, b, None), flow.calc(b, a, None)
    return (moved(there, there, -0.5) - moved(back, back, -0.5)) / 2


def main(folder, out, columns, rows):
    cv2.setNumThreads(1)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    pictures = [grey(p) for p in sorted(Path(folder).glob("*.png"))]
    h, w = pictures[0].shape
    maps = [
        cv2.resize(between(a, b, flow), (columns, rows), interpolation=cv2.INTER_AREA)
        / (w, h)
        for a, b in zip(pictures, pictures[1:])
    ]
    stack = np.vstack(maps)
    most = int(min(255, max(1, np.ceil(np.abs(stack).max() * 1000))))
    code = np.clip(np.round(stack / (most / 1000) * 127), -127, 127) + 127
    image = np.full((*stack.shape[:2], 3), most, np.uint8)
    image[..., 2], image[..., 1] = code[..., 0], code[..., 1]  # OpenCV: B, G, R
    cv2.imwrite(out, image)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
