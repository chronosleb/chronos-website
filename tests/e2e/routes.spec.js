// Real pages: old `#` links redirect, unknown addresses get the 404 page, and
// every page is readable without JavaScript.
import { programs, productStreams } from "../../src/data/programs.js";
import { HOME_SECTIONS } from "../../src/data/redesign.js";
import { OLD_HASHES } from "../../src/data/routes.js";
import { ROUTES, route } from "../site.js";
import { expect, newContext, test } from "./helpers.js";

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

test("old # addresses redirect to the new pages", async ({ page }) => {
  for (const route of ROUTES) {
    // The homepage's own sections (/#programs, /#contact) stay on it.
    if (HOME_SECTIONS.includes(route.hash)) continue;
    await page.goto("about:blank");
    await page.goto(`/#${route.hash}`);
    await expect(page, `#${route.hash}`).toHaveURL(
      new RegExp(`^http://127\\.0\\.0\\.1:\\d+${escape(route.path)}$`),
    );
  }
});

test("the homepage's sections keep their # addresses", async ({ page }) => {
  for (const name of HOME_SECTIONS.filter((n) => n !== "story")) {
    await page.goto("about:blank");
    await page.goto(`/#${name}`);
    await expect(page, `#${name}`).toHaveURL(new RegExp(`/#${name}$`));
    await expect(page.locator(`#${name}`)).toBeAttached();
  }
});

test("old # links to the renumbered programs still lead somewhere", async ({
  page,
}) => {
  for (const [hash, name] of Object.entries(OLD_HASHES)) {
    await page.goto("about:blank");
    await page.goto(`/#${hash}`);
    await expect(page, `#${hash}`).toHaveURL(
      new RegExp(`${escape(route(name).path)}$`),
    );
  }
});

test("the glove's old address leads to its new one", async ({ page }) => {
  for (const path of [
    "/projects/sign-language/",
    "/projects/sign-language/index.html",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/projects\/e-shara\/$/);
    await expect(page.locator("h1")).toContainText("E-Shara");
  }
  await page.goto("/work/#ishara");
  await expect(page.locator("#e-shara")).toHaveClass(/\bon\b/);
});

test("a project's details open under its own row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/");
  // Three tiles in a row, then one across: the details go between them.
  await page.locator('[data-tile="ministry-case-management"]').click();
  const details = page.locator("#ministry-case-management");
  await expect(details).toBeVisible();
  // Read together: the page is still scrolling to the details.
  const [last, y, next] = await page.evaluate(() =>
    [
      '[data-tile="cabbis"]',
      "#ministry-case-management",
      '[data-tile="drum-lessons-platform"]',
    ].map((s) => document.querySelector(s).getBoundingClientRect().top),
  );
  expect(y).toBeGreaterThan(last);
  expect(y).toBeLessThan(next);
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
});

test("a # name that isn't a page stays on the home page", async ({ page }) => {
  await page.goto("/#constructor");
  await expect(page).toHaveURL(/\/#constructor$/);
});

test("an old # link followed on the home page redirects too", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => (location.hash = "programs/01"));
  await expect(page).toHaveURL(/\/programs\/pre-university\/$/);
});

test("an unknown address shows the 404 page", async ({ page, errors }) => {
  const response = await page.goto("/no-such-page/");
  expect(response.status()).toBe(404);
  // The browser logs the 404 itself; that one is expected.
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("404")));
  await expect(page.locator("h1")).toHaveText(/not\s*found/i);
  // In the redesign's frame: its navbar, a way home, and its footer.
  await expect(page.locator(".bar")).toBeVisible();
  await expect(page.locator('.page-head-acts a[href="/"]')).toBeVisible();
  await expect(page.locator("footer.curtain")).toBeAttached();
});

test("every page is readable without JavaScript", async ({ browser }) => {
  const context = await newContext(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  for (const route of ROUTES) {
    await page.goto(route.path);
    // Headlines keep short words with the next one (a no-break space).
    const text = (await page.locator("#app").innerText()).replaceAll(
      "\u00a0",
      " ",
    );
    // Every page says something, even the shortest.
    expect(text.length, route.path).toBeGreaterThan(200);
    await expect(page.locator("h1").first(), route.path).toBeVisible();
    const program = programs.find((p) => p.n === route.program);
    if (program) {
      // Product Development's page presents its two streams, not one audience.
      const facts =
        program.n === "03" ? productStreams.map((s) => s.title) : [program.aud];
      for (const fact of facts) expect(text, route.path).toContain(fact);
      expect(text.toLowerCase(), route.path).toContain(
        program.title.toLowerCase().replace(" program", ""),
      );
    }
  }
  await context.close();
});
