#!/usr/bin/env node
// Photographs the screens of the Software development exhibit, one picture for
// every frame of the film, and the Custom engineering exhibit's label: node chronos-journey-blender/film/make_screens.mjs
// Writes .cache/film/made/screens/{laptop,phone}-NNN.png and label.png.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const FRAMES = 32;
const here = import.meta.dirname;
const out = path.resolve(here, "../../.cache/film/made/screens");
const page_ = pathToFileURL(path.join(here, "screens/software.html")).href;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, width, height] of [
  ["laptop", 1600, 1000],
  ["phone", 780, 1690],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  for (let i = 0; i < FRAMES; i++) {
    await page.goto("about:blank");
    await page.goto(`${page_}#${name},${i / (FRAMES - 1)}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(out, `${name}-${String(i).padStart(3, "0")}.png`),
    });
  }
}
const label = await browser.newPage({
  viewport: { width: 1200, height: 1000 },
});
await label.goto(pathToFileURL(path.join(here, "screens/label.html")).href);
await label.evaluate(() => document.fonts.ready);
await label.screenshot({ path: path.join(out, "label.png") });
await browser.close();
console.log(`wrote ${out}`);
