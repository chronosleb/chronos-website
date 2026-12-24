// E-Shara's own site (https://eshara.chronosleb.com): a second static Astro
// site in this repo. It reads the project's facts from ../src/data/eshara.js,
// as the Chronos site's page on it does, so the two always agree.
//
//   npm run eshara:dev      http://localhost:4338/
//   npm run eshara:build    into dist-eshara/
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { PICTURES, PAGES, UPDATED } from "./src/data/pages.js";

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
      // Only the home page has an Arabic twin; the layout's hreflang links say
      // so. Here: when the words last changed, and the press page's pictures.
      serialize(item) {
        const { origin, pathname } = new URL(item.url);
        const img =
          pathname === PAGES.press.path
            ? PICTURES.map(({ path }) => ({ url: `${origin}${path}` }))
            : undefined;
        return { ...item, lastmod: UPDATED, img };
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
