// scripts/content-dates.mjs: what counts as a page's content, for the
// sitemap's <lastmod>.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import {
  contentDate,
  contentFiles,
  pageFile,
} from "../../scripts/content-dates.mjs";
import { ROUTES } from "../../src/data/routes.js";

test("every page has its file in src/pages", () => {
  for (const route of ROUTES) assert.ok(pageFile(route.path), route.path);
});

test("a page's content is its file and the data it uses, not the site-wide modules", () => {
  const about = contentFiles("/about/");
  assert.equal(about[0], "src/pages/about.astro");
  assert.ok(about.includes("src/data/people.js"));
  for (const route of ROUTES)
    for (const file of contentFiles(route.path))
      assert.ok(
        !/src\/data\/(routes|seo|robots|space-grotesk)\.js$/.test(file),
        `${route.path}: ${file}`,
      );
  // Programs that share one page file share its data.
  assert.ok(
    contentFiles("/programs/consulting/").includes("src/data/programs.js"),
  );
});

test("the date is an ISO date from git, or nothing", () => {
  for (const route of ROUTES) {
    const date = contentDate(route.path);
    if (date) assert.ok(!Number.isNaN(Date.parse(date)), route.path);
  }
});

test("content paths use forward slashes and resolve to existing files", () => {
  for (const route of ROUTES)
    for (const file of contentFiles(route.path)) {
      assert.ok(file.startsWith("src/"), file);
      assert.ok(!file.includes("\\"), file);
      assert.ok(fs.existsSync(new URL(`../../${file}`, import.meta.url)), file);
    }
});
