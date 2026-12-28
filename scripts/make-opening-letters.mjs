#!/usr/bin/env node
// Writes the outlines of the opening's words (src/data/opening-letters.js),
// drawn from the site's own headline font. The page draws "Build it here" with
// them before any font, script or picture is here (Opening.astro), and the film
// uses the same outlines (src/scripts/home/opening.js), so nothing moves when it
// takes over.
//
//   node scripts/make-opening-letters.mjs   (needs Playwright's Chromium)
//
// Run it again only when the words or the font change.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { create } from "fontkitten";

const GAP = 0.012; // the space between letters, in ems
const LINES = ["BUILD IT", "HERE", "BUILD", "IT", "LEAVE", "BUY", "STAY"];

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(
  root,
  "src/assets/fonts/bricolage-grotesque-latin.woff2",
);
const data = fs.readFileSync(file);
// The font's default is its boldest weight and its largest optical size: how
// a headline of 96 px or more is drawn.
const font = create(data);

// Where each letter stands, kerning included, as the browser sets it.
const browser = await chromium.launch();
const page = await browser.newPage();
const widths = await page.evaluate(
  async ([source, lines, gap]) => {
    const face = new FontFace("Letters", `url(${source})`, {
      weight: "600 800",
    });
    document.fonts.add(await face.load());
    const c = document.createElement("canvas").getContext("2d");
    c.font = "800 1000px Letters";
    c.letterSpacing = `${gap * 1000}px`;
    const wide = (text) => c.measureText(text).width;
    return lines.map((line) => ({
      width: wide(line),
      // The letter starts where the text up to and with it ends, less itself.
      starts: [...line].map((l, i) => wide(line.slice(0, i + 1)) - wide(l)),
      ends: [...line].map((_, i) => wide(line.slice(0, i + 1))),
    }));
  },
  [`data:font/woff2;base64,${data.toString("base64")}`, LINES, GAP],
);
await browser.close();

// In thousandths of an em, y down from the baseline, x from the line's middle.
const letters = {};
for (const [k, line] of LINES.entries()) {
  const { width, starts } = widths[k];
  let d = "";
  for (const [i, letter] of [...line].entries()) {
    if (letter === " ") continue;
    const dx = starts[i] - width / 2 + (GAP * 1000) / 2;
    const { commands } = font.glyphForCodePoint(letter.codePointAt(0)).path;
    for (const { command, args } of commands) {
      const at = args.map((v, j) => Math.round(j % 2 ? -v : v + dx));
      const code = {
        moveTo: "M",
        lineTo: "L",
        quadraticCurveTo: "Q",
        bezierCurveTo: "C",
        closePath: "Z",
      }[command];
      d += code + at.join(" ");
    }
  }
  letters[line] = { width: Math.round(width), d };
}
// The film opens up around the stem of STAY's T: where it is.
const stay = widths[LINES.indexOf("STAY")];
letters.STAY.stem = Math.round(
  (stay.ends[0] + stay.ends[1]) / 2 - stay.width / 2,
);
fs.writeFileSync(
  path.join(root, "src/data/opening-letters.js"),
  `// The opening's words as outlines, in thousandths of an em around each line's
// middle. Written by scripts/make-opening-letters.mjs: don't edit it.
export default ${JSON.stringify(letters, null, 2)};\n`,
);
console.log(`${JSON.stringify(letters).length} bytes`);
