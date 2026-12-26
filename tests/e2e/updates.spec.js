// The Updates page (one row of cards) and the films' own pages.
import { CARDS, FILMS, filmFile } from "../../src/data/updates.js";
import { expect, go, test } from "./helpers.js";

test("Updates is one row of cards, each a link as a whole", async ({
  page,
}) => {
  const outside = [];
  page.on("request", (r) => {
    if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url()))
      outside.push(r.url());
  });
  await go(page, "updates");
  const cards = page.locator(".posts .post");
  await expect(cards).toHaveCount(CARDS.length);
  for (const [i, card] of CARDS.entries()) {
    await expect(cards.nth(i)).toHaveAttribute("href", card.href);
    await expect(cards.nth(i)).toContainText(card.title);
    await expect(cards.nth(i)).toContainText(card.text);
  }
  // Nothing comes from the networks.
  expect(outside).toEqual([]);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const { row, wide, tops } = await page.evaluate(() => ({
      row: document.querySelector(".posts").scrollWidth > innerWidth,
      wide: document.documentElement.scrollWidth - innerWidth,
      tops: new Set(
        [...document.querySelectorAll(".post")].map((e) => e.offsetTop),
      ).size,
    }));
    expect(row, `${width}: the row scrolls sideways`).toBe(true);
    expect(wide, `${width}: the page doesn't`).toBeLessThanOrEqual(0);
    expect(tops).toBe(1);
  }
  // The keyboard reaches the last card.
  await cards.last().focus();
  await expect(cards.last()).toBeInViewport();
});

for (const film of FILMS)
  test(`the film's page plays it and gives its words: ${film.slug}`, async ({
    page,
  }) => {
    const files = [];
    page.on("request", (r) => {
      if (r.url().includes("/films/")) files.push(r.url());
    });
    await go(page, `film-${film.slug}`);
    await expect(page.locator("h1")).toHaveText(film.title);
    await expect(page.locator(`main a[href="${film.href}"]`)).toBeVisible();
    for (const words of film.words)
      await expect(page.getByText(words, { exact: true })).toBeVisible();
    // Before play, only the still.
    await page.waitForLoadState("networkidle");
    expect(files.map((f) => new URL(f).pathname)).toEqual([
      filmFile(film.slug, "still.webp"),
    ]);
    const video = page.locator("video");
    const far = film.seconds - 20;
    const play = page.getByRole("button", { name: `Play ${film.title}` });
    await play.click();
    await expect(play).toBeHidden();
    await expect
      .poll(() => video.evaluate((v) => v.currentTime))
      .toBeGreaterThan(0.2);
    // People can jump ahead.
    await video.evaluate((v, to) => (v.currentTime = to), far);
    await expect
      .poll(() => video.evaluate((v) => v.currentTime))
      .toBeGreaterThan(far);
    expect(
      Math.abs((await video.evaluate((v) => v.duration)) - film.seconds),
    ).toBeLessThan(1);
  });

test("on a phone, a film's words start closed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, `film-${FILMS[0].slug}`);
  await expect(page.locator("html")).toHaveAttribute("data-phone-text", "done");
  const words = page.getByText(FILMS[0].words[0], { exact: true });
  await expect(words).toBeHidden();
  await page.locator(".film-words summary").click();
  await expect(words).toBeVisible();
});
