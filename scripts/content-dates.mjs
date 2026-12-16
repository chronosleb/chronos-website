// The date each page's content last changed, for the sitemap's <lastmod>.
//
// A page's content is its own file in src/pages/ and the src/data/ modules it
// uses, directly or through its components. Layout, styling and site-wide
// modules don't count: Google asks for the date of the last significant change
// to the page's content, not of a new footer or stylesheet. The date is that
// of the last commit that touched any of those files; deploys check out the
// whole history (deploy.yml, fetch-depth: 0) so it is the real one.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

// Modules every page loads that hold no page's content: addresses, titles
// and descriptions, robots.txt, font metrics.
const SITE_WIDE = ["routes.js", "seo.js", "robots.js", "space-grotesk.js"].map(
  (f) => path.join(ROOT, "src", "data", f),
);
const DATA = path.join(ROOT, "src", "data") + path.sep;

/** The file in src/pages/ that builds the page at `urlPath`. */
export function pageFile(urlPath) {
  const pages = path.join(ROOT, "src", "pages");
  const clean = urlPath.replace(/^\/|\/$/g, "");
  const candidates = [
    path.join(pages, clean, "index.astro"),
    path.join(pages, `${clean}.astro`),
    path.join(pages, path.dirname(clean), "[slug].astro"),
  ];
  return candidates.find((f) => fs.existsSync(f));
}

const IMPORT =
  /^\s*import\s+(?:[^"';]+?\s+from\s+)?["'](\.{1,2}\/[^"'?]+)["']/gm;

/** The page's file and every src/data module it reaches through its imports. */
export function contentFiles(urlPath) {
  const start = pageFile(urlPath);
  if (!start) return [];
  const seen = new Set();
  const data = new Set();
  const visit = (file) => {
    if (seen.has(file) || SITE_WIDE.includes(file) || !fs.existsSync(file))
      return;
    seen.add(file);
    if (file.startsWith(DATA)) data.add(file);
    for (const [, spec] of fs.readFileSync(file, "utf8").matchAll(IMPORT)) {
      const target = path.resolve(path.dirname(file), spec);
      if (/\.(astro|m?js)$/.test(target)) visit(target);
    }
  };
  visit(start);
  // Return repository identifiers; filesystem traversal above stays native.
  return [start, ...data].map((f) =>
    path.relative(ROOT, f).split(path.sep).join("/"),
  );
}

/** The ISO date of the last commit that changed the page's content, if git knows it. */
export function contentDate(urlPath) {
  const files = contentFiles(urlPath);
  if (!files.length) return undefined;
  try {
    const date = execFileSync(
      "git",
      ["log", "-1", "--format=%cI", "--", ...files],
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    return date || undefined;
  } catch {
    return undefined; // no git (a source archive): leave lastmod out
  }
}
