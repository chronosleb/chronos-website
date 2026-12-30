#!/usr/bin/env node
// After `astro build`:
// 1. Allow exactly the site's own inline scripts in the Content-Security-Policy
//    (public/_headers): their SHA-256 hashes replace __INLINE_SCRIPT_HASHES__.
//    JSON-LD blocks are data, not scripts, so they don't need a hash.
// 2. On a preview build (SITE_ENV=preview), tell search engines not to index
//    anything, with an X-Robots-Tag header on every response.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIST = "dist";
const HEADERS = path.join(DIST, "_headers");

const htmlFiles = fs
  .readdirSync(DIST, { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .map((f) => path.join(DIST, f));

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
