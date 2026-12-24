// E-Shara's own site (https://eshara.chronosleb.com): a second static Astro
// site in this repo. It reads the project's facts from ../src/data/eshara.js,
// as the Chronos site's page on it does, so the two always agree.
//
//   npm run eshara:dev      http://localhost:4338/
//   npm run eshara:build    into dist-eshara/
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { PICTURES, PAGES, twinOf, UPDATED } from "./src/data/pages.js";

export default defineConfig({
  root: import.meta.dirname,
  outDir: "../dist-eshara",
  cacheDir: "../node_modules/.astro-eshara",
  site: process.env.ESHARA_URL || "https://eshara.chronosleb.com",
  output: "static",
  trailingSlash: "always",
  server: { port: 4338 },
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/404"),
      // Each page with its twin in the other language, when the words last
      // changed, and the press pages' pictures.
      serialize(item) {
        const { origin, pathname } = new URL(item.url);
        const img = [PAGES.press.path, PAGES.arPress.path].includes(pathname)
          ? PICTURES.map(({ path }) => ({ url: `${origin}${path}` }))
          : undefined;
        const page = Object.values(PAGES).find((p) => p.path === pathname);
        const twin = page && twinOf(page);
        const links =
          twin &&
          [page, twin].map((p) => ({
            lang: p.lang ?? "en",
            url: `${origin}${p.path}`,
          }));
        return { ...item, lastmod: UPDATED, img, links };
      },
    }),
  ],
  build: { format: "directory", inlineStylesheets: "never" },
  // Scripts stay files: the Content-Security-Policy allows no inline ones.
  vite: {
    build: { assetsInlineLimit: 0 },
    server: { fs: { allow: [".."] } },
  },
});
