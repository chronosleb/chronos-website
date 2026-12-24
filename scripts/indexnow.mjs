#!/usr/bin/env node
// Tells the search engines that share IndexNow (Bing, Yandex, Seznam, Naver
// and others) that the site's pages changed, so they recrawl them now
// instead of whenever they next pass by. Bing's index also feeds ChatGPT
// search, Copilot and DuckDuckGo. The production deploy runs it after every
// release (.github/workflows/deploy.yml).
//
//   SITE_URL=https://chronosleb.com node scripts/indexnow.mjs            send
//   SITE_URL=https://chronosleb.com node scripts/indexnow.mjs --dry-run  only print
//
// For E-Shara's own site, after `npm run eshara:build`, add its two folders:
//
//   node scripts/indexnow.mjs --site https://eshara.chronosleb.com --public eshara/public --dist dist-eshara
//
// It reads the page list from the built sitemap (dist/), so run it after
// `npm run build`. The key is the name and the content of a text file in
// public/ (https://www.indexnow.org/documentation): the engines fetch it to
// check that the notice comes from the site. It is public by design.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENDPOINT = "https://api.indexnow.org/indexnow";

/** The key: the one public/<key>.txt whose content is its own name. */
export function findKey(dir = path.join(ROOT, "public")) {
  const keys = fs
    .readdirSync(dir)
    .filter((name) => /^[0-9a-f]{32}\.txt$/.test(name))
    .map((name) => name.slice(0, -4))
    .filter(
      (key) => fs.readFileSync(path.join(dir, `${key}.txt`), "utf8") === key,
    );
  if (keys.length !== 1)
    throw new Error(
      `expected one IndexNow key file in ${dir}, found ${keys.length}`,
    );
  return keys[0];
}

/** Every page address in the built sitemap index and its sitemaps. */
export function sitemapUrls(dist = path.join(ROOT, "dist")) {
  const locs = (file) =>
    [
      ...fs
        .readFileSync(path.join(dist, file), "utf8")
        .matchAll(/<loc>([^<]+)<\/loc>/g),
    ].map((m) => m[1]);
  return locs("sitemap-index.xml").flatMap((sitemap) =>
    locs(new URL(sitemap).pathname.slice(1)),
  );
}

/** The request body: only addresses on the site's own host. */
export function payload(siteUrl, key, urls) {
  const site = new URL(siteUrl);
  return {
    host: site.host,
    key,
    keyLocation: new URL(`/${key}.txt`, site).href,
    urlList: urls.filter((u) => new URL(u).host === site.host),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { values } = parseArgs({
    options: {
      site: { type: "string", default: process.env.SITE_URL },
      public: { type: "string", default: "public" },
      dist: { type: "string", default: "dist" },
      "dry-run": { type: "boolean" },
    },
  });
  if (!values.site) {
    console.error("Set SITE_URL or --site, for example https://chronosleb.com");
    process.exit(1);
  }
  const body = payload(
    values.site,
    findKey(path.resolve(ROOT, values.public)),
    sitemapUrls(path.resolve(ROOT, values.dist)),
  );
  if (body.urlList.length === 0) {
    console.error(
      `No pages on ${body.host} in ${values.dist}/sitemap-index.xml: build first.`,
    );
    process.exit(1);
  }
  if (values["dry-run"]) {
    console.log(JSON.stringify(body, null, 2));
    process.exit(0);
  }
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  // 200: accepted; 202: accepted, key not checked yet. Anything else is a
  // problem (400 bad request, 403 key not valid, 422 wrong host, 429 too many).
  console.log(
    `IndexNow: ${response.status} for ${body.urlList.length} pages on ${body.host}`,
  );
  if (response.status !== 200 && response.status !== 202) {
    console.error(await response.text());
    process.exit(1);
  }
}
