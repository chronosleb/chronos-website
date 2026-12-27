// Accessibility: axe checks every page, and the 404 page, against the WCAG 2.2
// A and AA rules at desktop and phone sizes.
// Any serious or critical violation fails the test.
//
// Pages are checked as a reader finally sees them: with reduced motion, with
// every <details> open, and with the 3D exhibits loaded.
import AxeBuilder from "@axe-core/playwright";
import { ROUTES } from "../site.js";
import { expect, go, test, urlFor } from "./helpers.js";

const WCAG = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

// Failures that can only be fixed by changing how the site looks, which needs
// the owners' approval. The rule stays on for everything else; only these
// elements are skipped. Remove an entry once the owners have decided.
const KNOWN = {
  "color-contrast": [
    // The huge, faint "01" behind each program map is decoration (aria-hidden),
    // which WCAG 1.4.3 exempts; making it readable would change the design.
    ".lab-map-number",
  ],
};

const SIZES = {
  desktop: { width: 1440, height: 1000 },
  phone: { width: 390, height: 844 },
};

const PAGES = [
  ...ROUTES.map((route) => ({ name: route.name, path: urlFor(route.name) })),
  { name: "404", path: "/no-such-page/" },
];

/** Serious and critical violations on the page as it is now. */
async function seriousViolations(page) {
  const scans = [
    new AxeBuilder({ page }).withTags(WCAG).disableRules(Object.keys(KNOWN)),
    ...Object.entries(KNOWN).map(([rule, selectors]) =>
      selectors.reduce(
        (scan, selector) => scan.exclude(selector),
        new AxeBuilder({ page }).withRules([rule]),
      ),
    ),
  ];
  const violations = [];
  for (const scan of scans)
    violations.push(...(await scan.analyze()).violations);
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      impact: v.impact,
      help: v.help,
      elements: v.nodes.map((n) => n.target.join(" ")),
    }));
}

/** Wait until the page is complete, then show everything a reader can open. */
async function settle(page) {
  await page.locator("#app > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The homepage journey, and each exhibit of the Programs page, once it has
  // loaded (or given up).
  if (await page.locator(".chronos-journey").count())
    await page.locator(".chronos-journey[data-journey-ready]").waitFor();
  for (const kind of ["rover", "network", "glove", "workspace"]) {
    const exhibit = page.locator(`.pe-${kind}`);
    if (!(await exhibit.count())) continue;
    await exhibit.scrollIntoViewIfNeeded();
    await page.locator(`.pe-${kind}[data-${kind}-ready]`).waitFor();
  }
  // The exhibit films on Projects, E-Shara and The space.
  for (const film of await page.locator("[data-film]").all()) {
    const kind = await film.getAttribute("data-film");
    await film.scrollIntoViewIfNeeded();
    await page.locator(`[data-film][data-${kind}-ready]`).first().waitFor();
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.evaluate(() => {
    for (const details of document.querySelectorAll("details"))
      details.open = true;
  });
}

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  for (const [size, viewport] of Object.entries(SIZES))
    for (const { name, path } of PAGES)
      test(`axe: ${name} (${size})`, async ({ page, errors }) => {
        await page.setViewportSize(viewport);
        const response = await page.goto(path);
        expect(response.status()).toBe(name === "404" ? 404 : 200);
        await settle(page);
        expect(await seriousViolations(page), `${path} at ${size}`).toEqual([]);
        // The browser logs the 404 response itself; that one is expected.
        if (name === "404")
          errors.splice(
            0,
            errors.length,
            ...errors.filter((e) => !e.includes("404")),
          );
      });
});

test("the skip link is the first stop and only shows with focus", async ({
  page,
}) => {
  await go(page, "about");
  const skip = page.locator(".skip-link");
  expect((await skip.boundingBox()).width).toBeLessThanOrEqual(1);
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText("Skip to content");
  expect((await skip.boundingBox()).width).toBeGreaterThan(50);
  await page.keyboard.press("Enter");
  await expect(page.locator("#app")).toBeFocused();
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => !!document.activeElement.closest("#app")),
  ).toBe(true);
});

// The high school program's page as most visitors see it, with its movement:
// in the middle of the rover's steps, and of the ten sessions.
for (const [size, viewport] of Object.entries(SIZES))
  test(`axe: the rover and the sessions as they play (${size})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(urlFor("program-01"));
    for (const [section, on] of [
      [".hs-build", ".hs-build .steps li.on"],
      [".hs-sessions", ".hs-sessions article.on"],
    ]) {
      await page.locator(section).evaluate((el) => {
        const top = el.getBoundingClientRect().top + scrollY;
        scrollTo({ top: top + el.offsetHeight * 0.4, behavior: "instant" });
      });
      await expect(page.locator(on)).toHaveCSS("opacity", "1");
      expect(await seriousViolations(page), `${section} at ${size}`).toEqual(
        [],
      );
    }
  });
