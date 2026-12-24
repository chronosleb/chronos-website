// E-Shara's own site (eshara/), as built into dist-eshara/ and served with its
// real headers: every page in both sizes, the hand you can press, and what
// search engines and AI tools read.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base } from "@playwright/test";
import { PAGES, PICTURES, twinOf } from "../../eshara/src/data/pages.js";
import { ENTITY_ID, QUESTIONS, SITE } from "../../src/data/eshara.js";
import { EMAIL, WHATSAPP } from "../../src/data/identity.js";

const SIZES = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
};

// Every test fails on a page error, a console error or a blocked resource
// (the Content-Security-Policy says so in the console).
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await use(page);
    expect(errors).toEqual([]);
  },
});

const graphOf = async (page) =>
  JSON.parse(
    await page.locator('script[type="application/ld+json"]').textContent(),
  )["@graph"];

for (const [size, viewport] of Object.entries(SIZES))
  for (const [name, { path, title, description }] of Object.entries(PAGES))
    test(`${name}, ${size}: readable, reachable, and fits`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        description,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `${SITE}${path}`,
      );
      // Each language names the other's page, and leads to it.
      const twin = twinOf(PAGES[name]);
      for (const p of [PAGES[name], twin])
        await expect(
          page.locator(`link[rel="alternate"][hreflang="${p.lang ?? "en"}"]`),
        ).toHaveAttribute("href", `${SITE}${p.path}`);
      await expect(
        page.locator(`.top nav a[href="${twin.path}"]`),
      ).toBeVisible();
      // The team is one press away on every page.
      await expect(page.locator(`a[href^="mailto:${EMAIL}"]`)).not.toHaveCount(
        0,
      );
      await expect(page.locator(`a[href^="${WHATSAPP}"]`)).not.toHaveCount(0);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map((n) => n.target)]),
      ).toEqual([]);
    });

test("pressing a finger folds it, lowers its letter and changes the wrist", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".word.ready")).toBeVisible();
  const letters = page.locator("[data-letter]");
  const fingers = page.locator("[data-finger]");
  await expect(letters).toHaveCount(5);
  const little = await letters.first().getAttribute("d");
  await fingers.nth(4).click();
  await expect(fingers.nth(4)).toHaveAttribute("aria-pressed", "true");
  expect(await letters.first().getAttribute("d")).not.toBe(little);
  await expect(page.locator(".hero [data-en]")).toHaveText("Four");
  // And back, from the keyboard.
  await fingers.nth(4).press("Enter");
  await expect(fingers.nth(4)).toHaveAttribute("aria-pressed", "false");
  expect(await letters.first().getAttribute("d")).toBe(little);
  await expect(page.locator(".hero [data-en]")).toHaveText("Five");
});

test("the large letters keep clear of a page's opening words", async ({
  page,
}) => {
  for (const width of [640, 900, 1024, 1180]) {
    await page.setViewportSize({ width, height: 800 });
    for (const { path } of Object.values(PAGES)) {
      await page.goto(path);
      const covered = await page.evaluate(() => {
        const letters = [...document.querySelectorAll(".head .letter path")];
        const lines = [...document.querySelectorAll(".head :is(h1, p)")];
        return lines
          .filter((line) => {
            const range = document.createRange();
            range.selectNodeContents(line);
            return [...range.getClientRects()].some((a) =>
              letters
                .map((letter) => letter.getBoundingClientRect())
                .some(
                  (b) =>
                    a.left < b.right &&
                    b.left < a.right &&
                    a.top < b.bottom &&
                    b.top < a.bottom,
                ),
            );
          })
          .map((line) => line.textContent.trim());
      });
      expect(covered, `${path} at ${width}`).toEqual([]);
    }
  }
});

test("the reading's result is read out, once a page", async ({ page }) => {
  for (const { path } of [PAGES.home, PAGES.how, PAGES.ar, PAGES.arHow]) {
    await page.goto(path);
    await page.locator("[data-key]").first().click();
    await expect
      .poll(async () =>
        (await page.locator("[data-said]").allTextContents()).filter((t) =>
          t.trim(),
        ),
      )
      .toHaveLength(1);
  }
});

test("the glove is a picture beside the word, not a letter of it", async ({
  page,
}) => {
  for (const path of [PAGES.home.path, PAGES.ar.path]) {
    await page.goto(path);
    const word = await page.locator(".word-letters").boundingBox();
    const glove = await page.locator(".word-glove").boundingBox();
    const apart =
      word.x + word.width <= glove.x || glove.x + glove.width <= word.x;
    expect(apart, path).toBe(true);
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the word, the glove and the answers are there", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-letter]").first()).toBeVisible();
    await expect(page.locator(".word-glove img")).toBeVisible();
    await page.goto(PAGES.questions.path);
    for (const { q } of QUESTIONS)
      await expect(page.getByRole("heading", { name: q })).toBeVisible();
  });
});

test("structured data names one project on every page", async ({ page }) => {
  for (const { path } of Object.values(PAGES)) {
    await page.goto(path);
    const graph = await graphOf(page);
    const ids = graph.map((node) => node["@id"]);
    expect(ids).toContain(ENTITY_ID);
    expect(new Set(ids).size, `${path}: each @id once`).toBe(ids.length);
  }
  await page.goto(PAGES.questions.path);
  const faq = (await graphOf(page)).find((n) => n["@type"] === "FAQPage");
  expect(faq.mainEntity.map((x) => x.name)).toEqual(QUESTIONS.map((x) => x.q));
});

test("crawlers get the pages, the pictures and the full text", async ({
  request,
}) => {
  const text = async (path) => {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    return response.text();
  };
  const sitemap = await text("/sitemap-0.xml");
  for (const { path } of Object.values(PAGES))
    expect(sitemap).toContain(`<loc>${SITE}${path}</loc>`);
  for (const { path } of PICTURES) {
    expect(sitemap).toContain(`<image:loc>${SITE}${path}</image:loc>`);
    expect((await request.get(path)).status()).toBe(200);
  }
  expect(await text("/robots.txt")).toContain(`${SITE}/sitemap-index.xml`);
  expect(await text("/llms.txt")).toMatch(/^# E-Shara\n\n> /);
  const full = await text("/llms-full.txt");
  for (const { q, a } of QUESTIONS) expect(full).toContain(`### ${q}\n\n${a}`);
  expect((await request.get("/no-such-page/")).status()).toBe(404);
});
