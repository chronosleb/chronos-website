"""Draw the Ishara glove's two printed pictures, for build_ishara.py:

- textures/ishara-display.png, what the wrist display shows: a sign just
  translated. It lies under the display's cover glass, its top towards the
  fingers. The glass is 36.2 x 30.2 mm; the OLED panel inside it is
  28 x 15 mm, centred; the rest stays black.
- textures/chronos-mark.png, the Chronos mark printed on the motion sensor's
  pod (19 x 15 mm; the mark 6.5 mm tall), white on black: the print's mask.

    python3 -I glove-blender/make_display.py

Fonts: Space Grotesk from the site (src/assets/fonts/) and Noto Sans Arabic
(fonts-noto on Debian and Ubuntu). Needs Pillow built with libraqm, for the
Arabic.
"""

import os
import re

from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
GROTESK = os.path.join(REPO, "src", "assets", "fonts", "space-grotesk-latin.woff2")
ARABIC = "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf"
OUT = os.path.join(HERE, "textures", "ishara-display.png")
MARK = os.path.join(REPO, "src", "assets", "brand", "chronos-mark-white.svg")
MARK_OUT = os.path.join(HERE, "textures", "chronos-mark.png")
POD = (19.0, 15.0)

PX = 24  # pixels a millimetre
GLASS = (36.2, 30.2)
PANEL = (28.0, 15.0)
INK = (234, 246, 255)
DIM = (120, 146, 162)


def grotesk(size, weight):
    font = ImageFont.truetype(GROTESK, size)
    font.set_variation_by_axes([weight])
    return font


def main():
    w, h = round(GLASS[0] * PX), round(GLASS[1] * PX)
    img = Image.new("RGB", (w, h), (0, 0, 0))
    draw = ImageDraw.Draw(img)
    pw, ph = round(PANEL[0] * PX), round(PANEL[1] * PX)
    x0, y0 = (w - pw) // 2, (h - ph) // 2
    pad = round(1.1 * PX)

    # The top line: the name, and the battery.
    small = grotesk(round(1.5 * PX), 500)
    draw.text((x0 + pad, y0 + pad), "E - S H A R A", font=small, fill=DIM, anchor="lt")
    bw, bh = round(2.6 * PX), round(1.25 * PX)
    bx, by = x0 + pw - pad - bw, y0 + pad
    draw.rounded_rectangle((bx, by, bx + bw, by + bh), radius=5, outline=DIM, width=3)
    draw.rectangle((bx + bw + 2, by + bh // 3, bx + bw + 6, by + 2 * bh // 3), fill=DIM)
    draw.rectangle((bx + 6, by + 6, bx + 6 + int((bw - 12) * 0.78), by + bh - 6), fill=DIM)

    # The sign, in Arabic, and in English beneath it.
    arabic = ImageFont.truetype(ARABIC, round(5.0 * PX))
    draw.text((w // 2, y0 + ph * 0.5), "مرحبا", font=arabic, fill=INK, anchor="mm", direction="rtl", language="ar")
    latin = grotesk(round(2.0 * PX), 400)
    draw.text((w // 2, y0 + ph - pad), "Hello", font=latin, fill=DIM, anchor="mb")

    # Five bars, bottom left: how far each finger's sensor is bent.
    bar, gap = round(0.32 * PX), round(0.28 * PX)
    for i, level in enumerate((0.35, 0.9, 0.85, 0.8, 0.75)):
        x = x0 + pad + i * (bar + gap)
        top = y0 + ph - pad - round(level * 1.6 * PX)
        draw.rectangle((x, top, x + bar, y0 + ph - pad), fill=DIM)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    img.save(OUT, optimize=True)
    print("wrote", OUT, img.size)
    mark()


def mark(height_mm=6.5, px=40):
    """The mark's paths filled even-odd (its ring has a hole), centred on the pod."""
    svg = open(MARK).read()
    vw, vh = map(float, re.search(r'viewBox="([^"]+)"', svg).group(1).split()[2:])
    d = re.search(r'\sd="([^"]+)"', svg).group(1)
    w, h = round(POD[0] * px), round(POD[1] * px)
    scale = height_mm * px / vh
    out = Image.new("L", (w, h), 0)
    for part in d.split("Z"):
        nums = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", part)]
        pts = [(w / 2 + (nums[i] - vw / 2) * scale, h / 2 + (nums[i + 1] - vh / 2) * scale) for i in range(0, len(nums) - 1, 2)]
        if len(pts) < 3:
            continue
        layer = Image.new("L", (w * 4, h * 4), 0)
        ImageDraw.Draw(layer).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
        out = ImageChops.logical_xor(out.convert("1"), layer.resize((w, h), Image.LANCZOS).convert("1")).convert("L")
    out.save(MARK_OUT, optimize=True)
    print("wrote", MARK_OUT, out.size)


if __name__ == "__main__":
    main()
