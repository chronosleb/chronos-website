#!/usr/bin/env node
// A small static file server for tests and local checks. No dependencies.
//
//   node scripts/serve.mjs [DIR] [--port 4173]
//
// It serves DIR (default: dist) like the production host does: `/about/`
// serves `about/index.html`, `/about` redirects to `/about/`, and unknown
// paths get `404.html` with status 404 when the site has one. Headers from
// DIR/_headers (Cloudflare's format) are applied too, so tests see the real
// Content-Security-Policy, and so are the redirects in DIR/_redirects. The two
// files themselves aren't served.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const args = process.argv.slice(2);
let dir = "dist";
let port = 4173;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port") port = Number(args[++i]);
  else dir = args[i];
}
const root = path.resolve(dir);

const TYPES = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".m3u8": "application/vnd.apple.mpegurl",
  ".m4s": "video/iso.segment",
  ".md": "text/markdown; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile();

// _headers: a URL pattern on its own line, then indented "Name: value" lines.
// `*` matches anything. Every matching rule applies, as on Cloudflare.
const rules = [];
if (isFile(path.join(root, "_headers"))) {
  let rule;
  for (const line of fs
    .readFileSync(path.join(root, "_headers"), "utf8")
    .split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const pattern = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*");
      rules.push((rule = { match: new RegExp(`^${pattern}$`), headers: {} }));
    } else if (rule) {
      const at = line.indexOf(":");
      rule.headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
}
// _redirects: "/from /to 301" lines (Cloudflare's format, exact paths only).
const redirects = new Map();
if (isFile(path.join(root, "_redirects")))
  for (const line of fs
    .readFileSync(path.join(root, "_redirects"), "utf8")
    .split("\n")) {
    const [from, to, status = "302"] = line.trim().split(/\s+/);
    if (from?.startsWith("/")) redirects.set(from, [to, Number(status)]);
  }
const headersFor = (pathname) =>
  Object.assign(
    {},
    ...rules.filter((r) => r.match.test(pathname)).map((r) => r.headers),
  );

function send(req, res, status, file, pathname) {
  const size = fs.statSync(file).size;
  const headers = {
    "Content-Type":
      TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    ...headersFor(pathname),
    // Tests always want the current files.
    "Cache-Control": "no-store",
    "Accept-Ranges": "bytes",
  };
  let start = 0;
  let end = size - 1;
  // Native video asks for byte ranges when seeking. Returning a chunked 200
  // for every request makes local playback non-seekable in Chromium.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (
    req.method === "GET" &&
    status === 200 &&
    range &&
    (range[1] || range[2])
  ) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end =
      range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start > end ||
      start >= size
    ) {
      res
        .writeHead(416, {
          ...headers,
          "Content-Range": `bytes */${size}`,
          "Content-Length": 0,
        })
        .end();
      return;
    }
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["Content-Length"] = Math.max(0, end - start + 1);
  res.writeHead(status, headers);
  if (req.method === "HEAD" || !size) res.end();
  else fs.createReadStream(file, { start, end }).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }
  const moved = redirects.get(pathname);
  if (moved) {
    // The search goes before the # of an address with one ("/services/#lab").
    const [to, hash] = moved[0].split("#");
    const Location = `${to}${url.search}${hash ? `#${hash}` : ""}`;
    res.writeHead(moved[1], { Location }).end();
    return;
  }
  const file = path.join(root, path.normalize(pathname));
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  if (pathname.endsWith("/") && isFile(path.join(file, "index.html"))) {
    send(req, res, 200, path.join(file, "index.html"), pathname);
  } else if (
    !pathname.endsWith("/") &&
    isFile(file) &&
    pathname !== "/_headers" &&
    pathname !== "/_redirects"
  ) {
    send(req, res, 200, file, pathname);
  } else if (!pathname.endsWith("/") && isFile(path.join(file, "index.html"))) {
    res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
  } else if (isFile(path.join(root, "404.html"))) {
    send(req, res, 404, path.join(root, "404.html"), pathname);
  } else {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(
    `Serving ${path.relative(process.cwd(), root) || "."} at http://127.0.0.1:${port}/`,
  );
});
