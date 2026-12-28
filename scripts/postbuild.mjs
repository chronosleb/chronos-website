#!/usr/bin/env node
// After `astro build`:
// 1. Allow exactly the site's own inline scripts in the Content-Security-Policy
//    (public/_headers): their SHA-256 hashes replace __INLINE_SCRIPT_HASHES__.
//    JSON-LD blocks are data, not scripts, so they don't need a hash.
// 2. On a preview build (SITE_ENV=preview), tell search engines not to index
//    anything, with an X-Robots-Tag header on every response.
// 3. On the homepage, name the scripts that its scripts need in turn
//    (<link rel="modulepreload">): on a line with a long way, finding out about
//    them one after the other costs a round trip each. They run in the page's
//    order, so the opening waits for the header's too.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIST = "dist";
const HEADERS = path.join(DIST, "_headers");

const htmlFiles = fs
  .readdirSync(DIST, { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .map((f) => path.join(DIST, f));
const home = path.join(DIST, "index.html");
const page = fs.readFileSync(home, "utf8");
const asset = (name) => `/_astro/${name}`;
const code = (name) => fs.readFileSync(path.join(DIST, "_astro", name), "utf8");
const imported = (name, seen = new Set()) => {
  for (const [, file] of code(name).matchAll(
    /\bimport\s*(?:[^"'`()]*?from\s*)?["'`]\.\/([^"'`]+\.js)["'`]/g,
  ))
    if (!seen.has(file)) imported(file, seen.add(file));
  return seen;
};
const entries = [
  ...page.matchAll(/<script[^>]*src="\/_astro\/([^"]+\.js)"/g),
].map(([, name]) => name);
if (!["Opening.", "Lab."].every((k) => entries.some((e) => e.startsWith(k))))
  throw new Error(
    "the homepage's opening and lab have no scripts of their own",
  );
// The film's list of pictures, for the screen's shape (home/shots.js).
const lists = fs.readdirSync(path.join(DIST, "_astro"));
const list = (shape) =>
  lists.find((f) => f.startsWith(`journey-frames-${shape}.`));
// And the machines' (home/machines.js).
const machines = lists.find((f) => f.startsWith("machine-frames."));
const all = [...entries, machines].flatMap((name) => [...imported(name)]);
const needed = [...new Set([...all, machines])].map(
  (name) => `<link rel="modulepreload" href="${asset(name)}">`,
);
for (const [shape, media] of [
  ["wide", "not all and (max-width: 760px)"],
  ["tall", "(max-width: 760px)"],
])
  for (const name of [list(shape), ...imported(list(shape))])
    needed.push(
      `<link rel="modulepreload" href="${asset(name)}" media="${media}">`,
    );
fs.writeFileSync(home, page.replace("</head>", `${needed.join("")}</head>`));

const hashes = new Set();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  // Case-insensitive, and allowing anything in the end tag (`</SCRIPT >`):
  // an inline script this misses would be blocked by the policy.
  for (const [, attrs, body] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi,
  )) {
    if (
      /\bsrc\s*=/i.test(attrs) ||
      /type\s*=\s*["']?application\/ld\+json/i.test(attrs)
    )
      continue;
    hashes.add(
      `'sha256-${crypto.createHash("sha256").update(body).digest("base64")}'`,
    );
  }
}

let headers = fs.readFileSync(HEADERS, "utf8");
if (!headers.includes("__INLINE_SCRIPT_HASHES__"))
  throw new Error(
    "public/_headers has no __INLINE_SCRIPT_HASHES__ placeholder",
  );
headers = headers.replace(
  "__INLINE_SCRIPT_HASHES__",
  [...hashes].sort().join(" "),
);
if (process.env.SITE_ENV === "preview")
  headers = `/*\n  X-Robots-Tag: noindex\n\n${headers}`;
fs.writeFileSync(HEADERS, headers);
console.log(
  `Headers: ${hashes.size} inline script hash(es) in the CSP` +
    (process.env.SITE_ENV === "preview" ? ", noindex for the preview" : ""),
);
