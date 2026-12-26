#!/usr/bin/env node
// Make a link-preview card (Open Graph, 1200×630) for every page, in the
// brand kit's link-preview layout (chronosleb/brand,
// templates/link-preview-1200x630.svg): the white wordmark, the page's label
// by a red square, its headline white on red bands (one a line), the red mark on the
// right, and the address and purpose under a rule. A link shared on
// WhatsApp, LinkedIn or X then says which page it leads to; the page's
// description shows under the card there, so the card doesn't repeat it.
// The 404 page uses the home page's card. Run after `npm run build`, and
// again whenever a page's title or headline changes:
//   npm run og:cards
// Writes public/og/<page>.jpg, and src/data/og-cards.json with a short hash
// of each: Head.astro adds it to the card's address, so apps that keep a
// card by its address fetch a changed one. Commit them all.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { programs } from "../src/data/programs.js";
import { ROUTES } from "../src/data/routes.js";
import { SITE_NAME, pageMeta } from "../src/data/seo.js";
import { KIND, PURPOSE } from "../src/data/identity.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = (p) => pathToFileURL(path.join(ROOT, p)).href;
const escape = (s) =>
  s.replace(
    /[&<>"]/g,
    (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`,
  );

/** The page's headline as lines of [text, red] parts, from the built page. */
function headline(route) {
  const program = programs.find((p) => p.n === route.program);
  // A program card uses the program's theme: Program 01's page opens on the
  // rover story's first chapter instead.
  if (program)
    return [
      [
        [program.theme.replace(/\.$/, ""), false],
        [".", true],
      ],
    ];
  const html = fs.readFileSync(
    path.join(ROOT, "dist", route.path, "index.html"),
    "utf8",
  );
  const h1 = html.slice(html.indexOf("<h1"), html.indexOf("</h1>"));
  const inner = h1.slice(h1.indexOf(">") + 1);
  // The old home page's headline is one span per line, the accent one red.
  // The redesigned one is plain text ("Build it here"): it falls through to
  // the lines below.
  const spans = [...inner.matchAll(/<span([^>]*)>(.*?)<\/span>/gs)];
  if (route.name === "home" && spans.length)
    return spans.map((m) => [
      [m[2].replace(/<[^>]*>/g, ""), m[1].includes("accent")],
    ]);
  return inner
    .split(/<br\s*\/?>/)
    .map((line) =>
      line
        .split(/(<em[^>]*>.*?<\/em>)/s)
        .map((part) => [
          part
            .replace(/<[^>]*>/g, "")
            .replace(/&nbsp;|\u00a0/g, " ")
            .replace(/\s+/g, " "),
          part.startsWith("<em"),
        ])
        .filter(([text]) => text.trim()),
    )
    .filter((line) => line.length);
}

/** The small label above the headline. */
function label(route) {
  const program = programs.find((p) => p.n === route.program);
  if (program) return `Program ${program.n} · ${program.title}`;
  if (route.name === "home") return KIND;
  // A film's title is its headline.
  if (route.film) return "Film";
  return pageMeta(route)
    .title.replace(` — ${SITE_NAME}`, "")
    .replace(`${SITE_NAME} — `, "");
}

function card(route) {
  // On the red band, an accent the page sets in red is set in the serif
  // italic instead (as the site does); a red full stop is just a full stop.
  // A second sentence starts a line ("Expertise. / Put to work."), and a
  // hyphenated word ("final-year") never breaks at its hyphen.
  const words = (text) =>
    escape(text).replace(/\S+-\S+/g, (w) => `<span class="nb">${w}</span>`);
  const lines = headline(route)
    .map((line) =>
      line
        .map(([text, red]) =>
          red && /\w/.test(text) ? `<em>${words(text)}</em>` : words(text),
        )
        .join("")
        .trim()
        .replace(/([.!?]) +(?=\S)/g, "$1<br>"),
    )
    .join("<br>");
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Bricolage; src: url(${file("src/assets/fonts/bricolage-grotesque-latin.woff2")}); font-weight: 200 800; }
@font-face { font-family: Figtree; src: url(${file("src/assets/fonts/figtree-latin.woff2")}); font-weight: 300 900; }
@font-face { font-family: Newsreader; src: url(${file("src/assets/fonts/newsreader-italic-latin.woff2")}); font-style: italic; font-weight: 200 800; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; position: relative; overflow: hidden;
  background: #0b161d; font-family: Figtree; }
.word { position: absolute; left: 72px; top: 64px; width: 220px; }
.mark { position: absolute; left: 864px; top: 100px; width: 291px; opacity: 0.9; }
main { position: absolute; left: 72px; top: 164px; width: 760px; height: 350px;
  display: flex; flex-direction: column; justify-content: center; }
.label { display: flex; gap: 12px; align-items: baseline; margin-bottom: var(--gap);
  font-weight: 800; font-size: 18px; line-height: 1.3; letter-spacing: 0.12em;
  text-transform: uppercase; color: #9db0ba; }
.label i { flex: none; width: 11px; height: 11px; background: #b12129; }
h1 { font-family: Bricolage; font-weight: 800; font-size: var(--size);
  line-height: 1.46; letter-spacing: -0.035em; color: #fff; text-wrap: balance; }
h1 .band { padding: 0.03em 0.3em 0.11em; background: #9c3231;
  -webkit-box-decoration-break: clone; box-decoration-break: clone; }
h1 .nb { white-space: nowrap; }
h1 em { font-family: Newsreader; font-style: italic; font-weight: 600;
  letter-spacing: -0.01em; }
footer { position: absolute; left: 72px; right: 72px; top: 530px; padding-top: 22px;
  border-top: 2px solid #34505f; display: flex; justify-content: space-between;
  font-size: 20px; line-height: 1.3; }
footer b { font-weight: 700; color: #e3ecef; }
footer span { font-weight: 500; color: #9db0ba; }
</style>
<img class="word" src="${file("src/assets/brand/chronos-wordmark-white.svg")}" alt="">
<img class="mark" src="${file("src/assets/brand/chronos-mark-red.svg")}" alt="">
<main><p class="label"><i></i>${escape(label(route))}</p><h1><span class="band">${lines}</span></h1></main>
<footer><b>chronosleb.com</b><span>${escape(PURPOSE)}.</span></footer>`;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "og-cards-"));
const versions = {};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  fs.mkdirSync(path.join(ROOT, "public/og"), { recursive: true });
  for (const route of ROUTES) {
    const html = path.join(tmp, `${route.name}.html`);
    fs.writeFileSync(html, card(route));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => document.fonts.ready);
    // The largest headline that fits beside the mark: at most 3 lines, each
    // on its own band with a gap between them, no line wider than the
    // column, label and headline within the space between the wordmark and
    // the rule.
    await page.evaluate(() => {
      const main = document.querySelector("main");
      const h1 = document.querySelector("h1");
      const band = h1.querySelector(".band");
      for (let size = 118; size >= 52; size -= 2) {
        h1.style.setProperty("--size", `${size}px`);
        main.style.setProperty("--gap", `${Math.round(size * 0.36)}px`);
        const rects = [...band.getClientRects()];
        const fits =
          rects.length <= 3 &&
          rects.every((r) => r.right <= main.getBoundingClientRect().right) &&
          main.scrollHeight <= main.clientHeight;
        if (fits) break;
      }
    });
    const out = path.join(ROOT, "public/og", `${route.name}.jpg`);
    await page.screenshot({ path: out, type: "jpeg", quality: 88 });
    versions[route.name] = crypto
      .createHash("sha256")
      .update(fs.readFileSync(out))
      .digest("hex")
      .slice(0, 8);
    console.log(`public/og/${route.name}.jpg: ${fs.statSync(out).size} bytes`);
  }
  fs.writeFileSync(
    path.join(ROOT, "src/data/og-cards.json"),
    `${JSON.stringify(versions, null, 2)}\n`,
  );
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true });
}
