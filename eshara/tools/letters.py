"""The five letters of إشارة as shapes, from the site's own Arabic font.

    python3 -I eshara/tools/letters.py

Writes eshara/src/data/letters.json: for each letter, in reading order, the
form it takes in the word, as outlines in font units (y up, baseline at 0),
where it stands on the line, and its box. Word.astro draws them; word.js
lowers a letter when its finger bends. Needs fontTools with brotli.
"""

import json
import os

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "src", "assets", "fonts", "noto-kufi-arabic-bold.woff2")
OUT = os.path.join(HERE, "..", "src", "data", "letters.json")
# A letter and the shape it takes here: only the sheen joins the letter after it.
WORD = [("إ", "isol"), ("ش", "init"), ("ا", "fina"), ("ر", "isol"), ("ة", "isol")]


def substitute(font, glyph, form):
    """The glyph's form at the word's start or end, from the font's own rules."""
    if form == "isol":
        return glyph
    gsub = font["GSUB"].table
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag != form:
            continue
        for index in record.Feature.LookupListIndex:
            for table in gsub.LookupList.Lookup[index].SubTable:
                table = getattr(table, "ExtSubTable", table)
                if glyph in getattr(table, "mapping", {}):
                    return table.mapping[glyph]
    raise SystemExit(f"no {form} form for {glyph}")


def contours(glyphs, name):
    """The outline as contours of [command, x, y, ...] with one curve a command."""
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, contour = [], []
    for op, args in pen.value:
        if op == "moveTo":
            contour = [["M", *args[0]]]
        elif op == "lineTo":
            contour.append(["L", *args[0]])
        elif op == "qCurveTo":
            for i, off in enumerate(args[:-1]):
                last = i == len(args) - 2
                on = args[-1] if last else tuple((a + b) / 2 for a, b in zip(off, args[i + 1]))
                contour.append(["Q", *off, *on])
        elif op == "curveTo":
            contour.append(["C", *(n for p in args for n in p)])
        elif op in ("closePath", "endPath"):
            out.append([[c[0], *(round(n, 1) for n in c[1:])] for c in contour])
    return out


def main():
    font = TTFont(FONT)
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    letters, x = [], 0
    for char, form in WORD:
        name = substitute(font, cmap[ord(char)], form)
        x -= glyphs[name].width  # right to left
        shape = contours(glyphs, name)
        ys = [n for c in shape for cmd in c for n in cmd[2::2]]
        xs = [n for c in shape for cmd in c for n in cmd[1::2]]
        letters.append({"letter": char, "x": x, "box": [min(xs), min(ys), max(xs), max(ys)], "contours": shape})
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(letters, f, ensure_ascii=False, separators=(",", ":"))
    for item in letters:
        print(item["letter"], item["x"], item["box"], [
            (min(n for cmd in c for n in cmd[2::2]), max(n for cmd in c for n in cmd[2::2])) for c in item["contours"]])


main()
