#!/usr/bin/env node
// Makes the E-Shara site's link-preview card (1200×630), which WhatsApp,
// LinkedIn and search show with a link: eshara/public/card.jpg. Run it again
// when the name, the glove's picture or a colour (theme.js) changes. It also
// writes the site's icon: the mark's five bars on the same ground.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { GROUND, INK } from "../eshara/src/data/theme.js";
import { LETTERS, outline } from "../eshara/src/scripts/word.js";
import { NAME } from "../src/data/eshara.js";

const root = path.resolve(import.meta.dirname, "..");
const data = (file, type) =>
  `data:${type};base64,${fs.readFileSync(path.join(root, file)).toString("base64")}`;
const word = LETTERS.map((_, i) => `<path d="${outline(i)}"/>`).join("");
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:B;src:url(${data("src/assets/fonts/bricolage-grotesque-latin.woff2", "font/woff2")});font-weight:200 800}
*{margin:0;box-sizing:border-box}
body{position:relative;width:1200px;height:630px;overflow:hidden;background:${GROUND};color:${INK};font-family:B}
svg{position:absolute;left:64px;bottom:48px;width:600px;fill:#fff}
img{position:absolute;right:72px;top:36px;width:300px}
h1{position:absolute;left:62px;top:48px;font-size:104px;line-height:1;letter-spacing:-.04em;font-weight:800}
p{position:absolute;left:66px;top:172px;width:640px;font-size:40px;line-height:1.16;letter-spacing:-.02em;font-weight:700}
</style><h1>${NAME}</h1><p>The glove that reads Lebanese Sign Language, developed in Beirut</p>
<svg viewBox="-2726 -885 2655 1180">${word}</svg>
<img src="${data("eshara/src/assets/hand/open.webp", "image/webp")}">`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode()));
});
await page.screenshot({
  path: path.join(root, "eshara", "public", "card.jpg"),
  type: "jpeg",
  quality: 88,
});
await browser.close();

// The icon: a hand held up, thumb first, as in the header (Bars.astro).
const bars = [22, 37, 42, 38, 29]
  .map(
    (h, i) =>
      `<rect x="${10 + 9.25 * i}" y="${53 - h}" width="7" height="${h}" rx="3.5"/>`,
  )
  .join("");
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${GROUND}"/><g fill="${INK}">${bars}</g></svg>\n`;
fs.writeFileSync(path.join(root, "eshara", "public", "icon.svg"), icon);
await sharp(Buffer.from(icon), { density: 216 })
  .resize(192, 192)
  .png()
  .toFile(path.join(root, "eshara", "public", "icon-192.png"));
console.log("eshara/public/: card.jpg, icon.svg, icon-192.png");
