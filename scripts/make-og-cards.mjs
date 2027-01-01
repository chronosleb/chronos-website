#!/usr/bin/env node
// Make a link-preview card (Open Graph, 1200×630) for every page, in the
// brand kit's link-preview layout (chronosleb/brand,
// templates/link-preview-1200x630.svg, and TEMPLATES in its scripts/build.py):
// the homepage's red table seen from above, the page's headline lying on the
// red in cream, a small line under it and the wordmark at the bottom right. A
// link shared on WhatsApp, LinkedIn or X then says which page it leads to; the
// page's title and description show under the card there, so the card doesn't
// repeat them. The 404 page uses the home page's card. Run after
// `npm run build`, and again whenever a page's title or headline changes:
//   npm run og:cards
// Writes public/og/<page>.jpg, and src/data/og-cards.json with a short hash
// of each: Head.astro adds it to the card's address, so apps that keep a
// card by its address fetch a changed one. Commit them all.
//
// The picture, src/assets/brand/red-table-card.webp, is the part of the kit's
// templates/red-table.png that its own link preview shows, at 1200×630. Words
// never go on a person, a hand or a paper, and nothing goes over the picture.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { ROUTES } from "../src/data/routes.js";
import { KIND, PURPOSE } from "../src/data/identity.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = (p) => pathToFileURL(path.join(ROOT, p)).href;
const escape = (s) =>
  s.replace(
    /[&<>"]/g,
    (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`,
  );

/** The page's headline, from the built page, as the browser reads it. */
async function headline(page, route) {
  const html = fs.readFileSync(
    path.join(ROOT, "dist", route.path, "index.html"),
    "utf8",
  );
  const text = await page.evaluate((source) => {
    const built = new DOMParser().parseFromString(source, "text/html");
    const h1 = built.querySelector("h1");
    for (const br of h1.querySelectorAll("br")) br.replaceWith(" ");
    return h1.textContent;
  }, html);
  return text.replaceAll("'", "’").replace(/\s+/g, " ").trim();
}

/** The small line: what Chronos is, or what for if the headline says it. */
const line = (title) => (title.includes("engineering lab") ? PURPOSE : KIND);

const CREAM = "#f6f1e6";
const wordmark = fs
  .readFileSync(
    path.join(ROOT, "src/assets/brand/chronos-wordmark-white.svg"),
    "utf8",
  )
  .replace('fill="#ffffff"', `fill="${CREAM}"`);

function card(title) {
  // A second sentence starts a line ("Built around time. / Not a moment."),
  // and so does what follows a first word with a comma ("Privacy, / in plain
  // words."). A short word stays with the next ("Build a rover / in ten
  // sessions."), and a hyphenated one ("final-year") never breaks.
  const lines = escape(title)
    .replace(/([.!?]) +(?=\S)/g, "$1\n")
    .replace(/^(\S+,) (?=[^,]+$)/, "$1\n")
    .replace(/\b(an?|the|in|to|and) (?=\S)/gi, "$1&nbsp;")
    .replace(/[^\s;]+-[^\s&]+/g, (word) => `<span class="nb">${word}</span>`)
    .replaceAll("\n", "<br>");
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Bricolage; src: url(${file("src/assets/fonts/bricolage-grotesque-latin.woff2")}); font-weight: 200 800; }
@font-face { font-family: Figtree; src: url(${file("src/assets/fonts/figtree-latin.woff2")}); font-weight: 300 900; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; position: relative; overflow: hidden; color: ${CREAM}; }
.table { position: absolute; inset: 0; width: 1200px; height: 630px; }
h1 { position: absolute; left: 51px; top: 0; width: 1098px; font-family: Bricolage;
  font-weight: 800; line-height: 0.93; letter-spacing: -0.033em; text-wrap: balance; }
h1 .nb { white-space: nowrap; }
p { position: absolute; left: 52px; top: 558px; font-family: Figtree; font-weight: 600;
  font-size: 26px; line-height: 35px; white-space: nowrap; }
.word { position: absolute; left: 976px; top: 548px; width: 176px; }
.word svg { display: block; width: 100%; height: auto; }
</style>
<img class="table" src="${file("src/assets/brand/red-table-card.webp")}" alt="">
<h1>${lines}</h1><p>${escape(line(title))}</p><div class="word">${wordmark}</div>`;
}

/**
 * In the page: the largest headline that fits on the red, at most 118 px (the
 * kit's size) and 3 lines. Its last line stands at the kit's height, and no
 * letter comes near the drawing on the table, the edge or the wordmark.
 */
function fit() {
  const BASELINE = 518;
  const TOP = 318; // under the drawing, the lowest thing on the table
  const RIGHT = 1149;
  const CLEAR = 24; // beside the wordmark; half of it above
  const h1 = document.querySelector("h1");
  const word = document.querySelector(".word").getBoundingClientRect();
  const pen = document.createElement("canvas").getContext("2d");
  const texts = [];
  const walk = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) texts.push(walk.currentNode);

  /** Every letter: the line it stands on, its right side and its ink. */
  const letters = () =>
    texts.flatMap((node) =>
      [...node.data].flatMap((letter, i) => {
        if (!letter.trim()) return [];
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        const ink = pen.measureText(letter);
        const baseline = Math.round(box.top + ink.fontBoundingBoxAscent);
        return {
          baseline,
          right: box.right,
          top: baseline - ink.actualBoundingBoxAscent,
          bottom: baseline + ink.actualBoundingBoxDescent,
        };
      }),
    );

  for (let size = 118; size >= 52; size -= 1) {
    h1.style.fontSize = `${size}px`;
    pen.font = `800 ${size}px Bricolage`;
    h1.style.top = "0px";
    h1.style.top = `${BASELINE - letters().at(-1).baseline}px`;
    const all = letters();
    const lines = new Set(all.map((l) => l.baseline)).size;
    const fits = all.every(
      (l) =>
        l.top >= TOP &&
        l.right <= RIGHT &&
        (l.right < word.left - CLEAR || l.bottom < word.top - CLEAR / 2),
    );
    if (fits && lines <= 3) return { size, lines };
  }
  return null;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "og-cards-"));
const cards = new Map();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  for (const route of ROUTES) {
    const html = path.join(tmp, `${route.name}.html`);
    fs.writeFileSync(html, card(await headline(page, route)));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => document.fonts.ready);
    const fitted = await page.evaluate(fit);
    if (!fitted) throw new Error(`${route.name}: the headline is too long`);
    // Full colour detail (4:4:4): without it, cream letters blur on the red.
    const jpg = await sharp(await page.screenshot({ type: "png" }))
      .jpeg({ quality: 86, chromaSubsampling: "4:4:4", mozjpeg: true })
      .toBuffer();
    cards.set(route.name, jpg);
    console.log(
      `public/og/${route.name}.jpg: ${jpg.length} bytes, headline ${fitted.size} px, lines: ${fitted.lines}`,
    );
  }
  // Written together, once every card is drawn: cards and hashes stay a pair.
  const versions = {};
  fs.mkdirSync(path.join(ROOT, "public/og"), { recursive: true });
  for (const [name, jpg] of cards) {
    fs.writeFileSync(path.join(ROOT, "public/og", `${name}.jpg`), jpg);
    versions[name] = crypto
      .createHash("sha256")
      .update(jpg)
      .digest("hex")
      .slice(0, 8);
  }
  fs.writeFileSync(
    path.join(ROOT, "src/data/og-cards.json"),
    `${JSON.stringify(versions, null, 2)}\n`,
  );
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true });
}
