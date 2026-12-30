#!/usr/bin/env node
// Size budgets for the built site (refactor plan, section 8). Run after a
// build: `npm run test:budgets`. Sizes are gzip, as browsers download them.
//
// - JavaScript: 20 KB or less; on the page with the rover story, with what
//   the story loads: 40 KB or less.
// - CSS: one stylesheet per page, 25 KB or less.
// - The rover story's pictures: 4.5 MB or less, turntable included.
// - The homepage's scripts: with the list of the lab's pictures 25 KB or less,
//   and no picture packed into them.
// - The homepage asks for nothing but its fonts ahead of time: anything else
//   would make the opening's words late.
// - The opening's picture: 115 KB or less on a phone, 220 KB on a wide screen.
// - The logo: 15 KB or less. Not enforced yet: getting there needs an SVG or
//   an approved re-encode (docs/GO-LIVE.md), so it only warns.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const DIST = "dist";
const KB = 1000;
const gzText = (data) => zlib.gzipSync(data, { level: 9 }).length;
const gz = (file) => gzText(fs.readFileSync(file));
const fmt = (bytes) => `${(bytes / KB).toFixed(1)} KB`;

const problems = [];
const warnings = [];
const rows = [];

// The JavaScript a page loads: its module scripts and everything they import.
// Dynamic imports count on the page with the rover story (that's what it loads).
function chunks(entry, withDynamic, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const code = fs.readFileSync(path.join(DIST, entry), "utf8");
  const dir = path.posix.dirname(entry);
  const imports = [
    ...code.matchAll(
      /\bimport\s*(?:[^"'`()]*?from\s*)?["'`]([^"'`]+\.js)["'`]/g,
    ),
  ].map((m) => m[1]);
  if (withDynamic)
    imports.push(
      ...[...code.matchAll(/\bimport\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)].map(
        (m) => m[1],
      ),
    );
  for (const spec of imports)
    chunks(path.posix.normalize(path.posix.join(dir, spec)), withDynamic, seen);
  return seen;
}

const pages = fs
  .readdirSync(DIST, { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .sort();
for (const page of pages) {
  const html = fs.readFileSync(path.join(DIST, page), "utf8");
  const hasStory = html.includes("rover-narrative");
  const scripts = [...html.matchAll(/<script[^>]*\bsrc="\/([^"]+)"/g)].map(
    (m) => m[1],
  );
  const js = new Set();
  for (const s of scripts) for (const c of chunks(s, hasStory)) js.add(c);
  // Scripts Astro inlined into the page count too (not JSON-LD data).
  const inline = [
    ...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi),
  ]
    .filter(([, attrs, body]) => body.trim() && !/\bsrc\s*=|json/i.test(attrs))
    .reduce((sum, [, , body]) => sum + gzText(body), 0);
  const jsBytes =
    inline + [...js].reduce((sum, f) => sum + gz(path.join(DIST, f)), 0);
  const css = [
    ...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="\/([^"]+)"/g),
  ].map((m) => m[1]);
  const cssBytes = css.reduce((sum, f) => sum + gz(path.join(DIST, f)), 0);
  const jsLimit = hasStory ? 40 * KB : 20 * KB;
  rows.push([
    `/${page.replace(/index\.html$/, "")}`,
    hasStory ? "yes" : "",
    fmt(jsBytes),
    fmt(cssBytes),
  ]);
  if (jsBytes > jsLimit)
    problems.push(
      `${page}: ${fmt(jsBytes)} of JavaScript (budget ${fmt(jsLimit)})`,
    );
  if (css.length !== 1)
    problems.push(`${page}: ${css.length} stylesheets (budget: 1)`);
  if (cssBytes > 25 * KB)
    problems.push(`${page}: ${fmt(cssBytes)} of CSS (budget 25 KB)`);
}

const assets = fs.readdirSync(path.join(DIST, "_astro"));

// What the homepage needs before its lab can be scrolled, and before its first
// words are there.
{
  const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const files = assets.filter((f) => f.startsWith("machine-frames."));
  if (files.length !== 1)
    problems.push("homepage: the list of the lab's pictures isn't one file");
  const scripts = new Set(files.map((f) => `_astro/${f}`));
  for (const [, entry] of html.matchAll(/<script[^>]*\bsrc="\/([^"]+)"/g))
    for (const file of chunks(entry, false)) scripts.add(file);
  for (const file of scripts)
    if (/data:image\/avif/.test(fs.readFileSync(path.join(DIST, file), "utf8")))
      problems.push(`homepage: ${file} has pictures packed into it`);
  const bytes = [...scripts].reduce(
    (sum, f) => sum + gz(path.join(DIST, f)),
    0,
  );
  rows.push(["/ scripts, with the lab's list", "", fmt(bytes), ""]);
  if (bytes > 25 * KB)
    problems.push(`homepage: ${fmt(bytes)} of scripts (budget 25 KB)`);
  for (const [link] of html.matchAll(
    /<link[^>]*rel="(?:module)?preload"[^>]*>/g,
  ))
    if (!/as="font"/.test(link))
      problems.push(`homepage: asks for more than its fonts early: ${link}`);
}

// The opening's picture is the first thing a visitor waits for.
for (const [shape, limit] of [
  ["phone", 115 * KB],
  ["short", 115 * KB],
  ["wide-2120", 130 * KB],
  ["wide-3180", 220 * KB],
]) {
  const file = assets.find((f) => f.startsWith(`table-${shape}.`));
  const size = file && fs.statSync(path.join(DIST, "_astro", file)).size;
  rows.push([`the opening's picture, ${shape}`, "", fmt(size ?? 0), ""]);
  if (!size) problems.push(`the opening's picture, ${shape}: not in the build`);
  else if (size > limit)
    problems.push(
      `the opening's picture, ${shape}: ${fmt(size)} (budget ${fmt(limit)})`,
    );
}

// The rover story's pictures: the build ships them as they are.
const story = fs
  .globSync("src/assets/rover-story/{story,turn}/*.avif")
  .reduce((sum, file) => sum + fs.statSync(file).size, 0);
rows.push(["src/assets/rover-story/", "yes", fmt(story), ""]);
if (story > 4500 * KB)
  problems.push(`rover story: ${fmt(story)} of pictures (budget 4500 KB)`);

for (const [pattern, limit, label, enforced] of [
  [/^chronos-logo\./, 15 * KB, "logo", false],
]) {
  for (const file of assets.filter((f) => pattern.test(f))) {
    const size = fs.statSync(path.join(DIST, "_astro", file)).size;
    rows.push([`_astro/${file}`, "", fmt(size), ""]);
    if (size > limit)
      (enforced ? problems : warnings).push(
        `${label}: ${fmt(size)} (budget ${fmt(limit)})`,
      );
  }
}

console.log(["Page or file", "Story", "JS (gzip)", "CSS (gzip)"].join("\t"));
for (const row of rows) console.log(row.join("\t"));
for (const w of warnings) console.warn(`warning: ${w}`);
if (problems.length) {
  console.error(`\nOver budget:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log("\nAll budgets met.");
