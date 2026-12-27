// The high school program's page: what one needs is on the first screen, the
// rover is put together as one scrolls, the ten sessions go by one after the
// other, and every way in works.
import {
  CHOICES,
  FACTS,
  SESSIONS,
  SIGN_UP,
  STEPS,
} from "../../src/data/high-school.js";
import { programs } from "../../src/data/programs.js";
import { expect, go, newContext, test, touchDrag, urlFor } from "./helpers.js";

/** Scroll to a share (0 to 1) of a pinned section's way, under the navbar. */
const along = (page, selector, share) =>
  page.evaluate(
    ([selector, share]) => {
      const el = document.querySelector(selector);
      const bar = document.querySelector(".bar").offsetHeight;
      const top = el.getBoundingClientRect().top + scrollY - bar;
      scrollTo({
        top: top + (el.offsetHeight - innerHeight + bar) * share,
        behavior: "instant",
      });
    },
    [selector, share],
  );

/** How many of the rover's pixels lie under an element's text (its rows, not its empty sides). */
const inked = (page, selector) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector(".hs-build canvas");
    const home = canvas.getBoundingClientRect();
    const ratio = canvas.width / home.width;
    const ctx = canvas.getContext("2d");
    let n = 0;
    for (const el of document.querySelectorAll(
      `${selector} :is(h1, h2, p, dd, a)`,
    )) {
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of range.getClientRects()) {
        if (r.top >= home.bottom || !r.width) continue;
        const { data } = ctx.getImageData(
          (r.left - home.left) * ratio,
          (r.top - home.top) * ratio,
          r.width * ratio,
          r.height * ratio,
        );
        // Light enough to be the rover, not its soft shadow on the ground.
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 3] > 128 && data[i] + data[i + 1] + data[i + 2] > 180)
            n++;
      }
    }
    return n;
  }, selector);

const SIZES = [
  [1440, 900],
  [1366, 650],
  [820, 1180],
  [390, 844],
  [360, 640],
];

for (const [width, height] of SIZES)
  test(`the first screen has the facts and the way in (${width} × ${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "program-01");
    await expect(page.locator("h1")).toHaveText(
      "Build a rover in ten sessions.",
    );
    const facts = page.locator(".hs-build dl > div");
    await expect(facts).toHaveCount(FACTS.length);
    for (const fact of await facts.all())
      await expect(fact).toBeInViewport({ ratio: 1 });
    const signUp = page.locator(".hs-build .go").first();
    await expect(signUp).toBeInViewport({ ratio: 1 });
    await expect(signUp).toHaveAttribute("href", SIGN_UP);
    await expect(page.locator(".hs-build")).toHaveClass(/\bdrawn\b/);
    // The rover never stands on the words.
    expect(await inked(page, ".hs-build .first")).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

for (const [width, height] of [SIZES[0], SIZES[3], SIZES[4]])
  test(`the rover is put together in five steps, and can be turned at the end (${width} × ${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "program-01");
    const steps = page.locator(".hs-build .steps li");
    for (const [i, [from, title]] of STEPS.entries()) {
      await along(page, ".hs-build", (from + (STEPS[i + 1]?.[0] ?? 1)) / 2);
      await expect(steps.nth(i), title).toHaveClass(/\bon\b/);
      await expect(page.locator(".hs-build .steps li.on")).toHaveCount(1);
      // The first screen's words are gone, so its links can't be hit unseen.
      await expect(page.locator(".hs-build .first")).toBeHidden();
      await expect.poll(() => inked(page, ".hs-build li.on")).toBe(0);
    }
    await along(page, ".hs-build", 1);
    const rover = page.locator(".hs-build");
    await expect(rover).toHaveClass(/\bdone\b/);
    const picture = () =>
      page.locator(".hs-build canvas").evaluate((c) => c.toDataURL());
    const before = await picture();
    const at = { x: width * 0.6, y: height * 0.65 };
    if (width < 500) await touchDrag(page, at, -120, 0);
    else {
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.mouse.move(at.x - 200, at.y, { steps: 6 });
      await page.mouse.up();
    }
    await expect.poll(picture).not.toBe(before);
  });

for (const [width, height] of [SIZES[0], SIZES[1], SIZES[3], SIZES[4]])
  test(`scrolling goes through the ten sessions, and a click leads to one (${width} × ${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "program-01");
    const texts = page.locator(".hs-sessions article");
    await expect(texts).toHaveCount(10);
    for (const [i, session] of SESSIONS.entries()) {
      await along(page, ".hs-sessions", (i + 0.5) / 10);
      await expect(texts.nth(i), session.name).toHaveClass(/\bon\b/);
      await expect(page.locator(".hs-sessions article.on")).toHaveCount(1);
      await expect(texts.nth(i).locator(".ln")).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".hs-sessions [aria-current]")).toContainText(
        session.name,
      );
    }
    // Its film plays: the canvas takes the still's place.
    await expect(page.locator(".hs-sessions")).toHaveClass(/\bplays\b/);
    const buttons = page.locator(".hs-sessions ol button");
    for (const button of [buttons.first(), buttons.last()])
      await expect(button).toBeInViewport({ ratio: 1 });
    await buttons.nth(3).click();
    await expect(texts.nth(3)).toHaveClass(/\bon\b/);
  });

test("the sessions have the group's own days, in order", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00+02:00"));
  await go(page, "program-01");
  await expect(page.locator(".hs-sessions ol .dy")).toHaveText(
    SESSIONS.map(({ day }) => day),
  );
  expect(SESSIONS[0].day).toBe("Sun 27 December");
  expect(SESSIONS.at(-1)?.day).toBe("Sun 17 January");
});

test("once the group's last day is over, the page says what to do next", async ({
  page,
}) => {
  const after = new Date(`${programs[0].ends}T12:00:00+02:00`);
  after.setDate(after.getDate() + 1);
  await page.clock.setFixedTime(after);
  await go(page, "program-01");
  await expect(page.locator(".hs-build dl")).not.toContainText("27 Dec");
  for (const link of [
    page.locator(".hs-build .go").first(),
    page.locator(".page-join .go").first(),
  ]) {
    await expect(link).toHaveText("Ask about the next group");
    await expect(link).toHaveAttribute("href", "/#contact");
  }
  await expect(page.locator(".hs-sessions ol .dy").first()).toHaveText("");
});

test("the three projects' films play while they're on screen, and can be stopped", async ({
  page,
}) => {
  await go(page, "program-01");
  const films = page.locator(".hs-choices video");
  await expect(films).toHaveCount(CHOICES.length);
  // Nothing is fetched before they're near.
  await expect(films.first()).not.toHaveAttribute("src");
  await films.first().scrollIntoViewIfNeeded();
  await expect
    .poll(() => films.first().evaluate((v) => v.currentTime))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause the films" }).click();
  expect(
    await films.evaluateAll((all) => all.every((film) => film.paused)),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Play the films" }),
  ).toBeVisible();
});

for (const [how, options] of [
  ["with reduced motion", { reducedMotion: "reduce" }],
  ["without JavaScript", { javaScriptEnabled: false }],
])
  test(`${how}, the whole page stands there to read`, async ({ browser }) => {
    const context = await newContext(browser, options);
    const page = await context.newPage();
    await page.goto(urlFor("program-01"));
    await expect(page.locator(".hs-build picture img")).toBeVisible();
    for (const step of await page.locator(".hs-build .steps li").all())
      await expect(step).toBeVisible();
    for (const session of await page.locator(".hs-sessions article").all()) {
      await expect(session.locator("img")).toBeVisible();
      await expect(session.locator(".ln")).toBeVisible();
    }
    await context.close();
  });
