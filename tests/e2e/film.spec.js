// The homepage film in its quieter forms, and the Coming soon page. The film
// playing on scroll is covered by "the homepage film plays…" in site.spec.js.
import { chapters } from "../../src/data/journey.js";
import { upcoming } from "../../src/data/upcoming.js";
import { expect, go, newContext, test, urlFor } from "./helpers.js";

test("with reduced motion the film is the landing, its chapters with their stills, and the name", async ({
  browser,
}) => {
  const context = await newContext(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  await go(page, "home");
  const film = page.locator(".film");
  await expect(film).toHaveAttribute("data-film-ready", "still");
  await expect(film).not.toHaveClass(/is-live/);
  await expect(film.locator(".film-canvas")).toBeHidden();
  const stills = film.locator(".chap-still");
  await expect(stills).toHaveCount(chapters.length);
  for (const [i, chapter] of chapters.entries()) {
    await expect(stills.nth(i)).toHaveAttribute("alt", chapter.alt);
    await expect(film.locator(".chap").nth(i)).toBeVisible();
  }
  // Every still really loads once it's scrolled to.
  await stills.last().scrollIntoViewIfNeeded();
  await expect
    .poll(() => stills.last().evaluate((img) => img.naturalWidth))
    .toBeGreaterThan(0);
  // It ends in the name, in still dots, and "Stay"
  await expect(
    film.getByRole("img", { name: "Chronos", exact: true }),
  ).toBeVisible();
  await expect(film.locator(".ending-text")).toBeVisible();
  await context.close();
});

test("without JavaScript the film still shows every chapter, its still and the name", async ({
  browser,
}) => {
  const context = await newContext(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(urlFor("home"));
  const film = page.locator(".film");
  await expect(film.locator(".chap")).toHaveCount(chapters.length);
  await expect(film.locator("h1")).toBeVisible();
  await expect(film.locator(".poster img")).toBeVisible();
  await expect(
    film.getByRole("img", { name: "Chronos", exact: true }),
  ).toBeVisible();
  // Without the tabs, every program's panel is in the page.
  await expect(page.locator("[data-panel]")).toHaveCount(4);
  for (const panel of await page.locator("[data-panel]").all())
    await expect(panel).toBeVisible();
  await context.close();
});

test("on a metered connection the film doesn't load: the chapters are stills", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
  // The film's frames are named after their shots (the
  // exhibits' own films aren't the film).
  const frames = [];
  page.on("request", (request) => {
    if (
      /\d-(departure|consumption|commitment|production|society)-\d+\.[\w-]+\.avif$/.test(
        new URL(request.url()).pathname,
      )
    )
      frames.push(request);
  });
  await go(page, "home");
  const film = page.locator(".film");
  await expect(film).toHaveAttribute("data-film-ready", "still");
  await expect(film.locator(".chap-still").first()).toBeVisible();
  expect(frames).toHaveLength(0);
});

test("the Coming soon page lists what isn't ready, and a link can point at one entry", async ({
  page,
}) => {
  await go(page, "coming-soon");
  const parts = page.locator(".soon-grid li");
  await expect(parts).toHaveCount(upcoming.length);
  for (const [i, part] of upcoming.entries())
    await expect(parts.nth(i)).toContainText(part.title);
  // A link to one entry scrolls to it and marks it.
  await page.goto(`${urlFor("coming-soon")}#film`);
  await expect(page.locator("#film")).toBeInViewport();
  await expect(page.locator(".soon-grid li:target")).toContainText(
    "The Chronos film",
  );
});
