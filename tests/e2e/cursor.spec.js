// The cursor: the browser's own pointer with our arrow (redesign.css, "The
// cursor"), and the small word beside it that names what a click will do, where
// the thing under it doesn't say so itself (src/scripts/redesign/cursor.js).
import { FILMS } from "../../src/data/updates.js";
import { expect, go, test } from "./helpers.js";

const cursorOf = (locator) =>
  locator.evaluate((el) => getComputedStyle(el).cursor);

test("with a mouse, the pointer is our arrow, and text fields keep theirs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go(page, "e-shara");
  // On a light ground, over a link and on the dark navbar: three colours of it.
  const looks = new Set();
  for (const spot of [".p-hero .ld", ".bar .pill", ".bar"]) {
    const cursor = await cursorOf(page.locator(spot).first());
    expect(cursor, spot).toContain("data:image/svg+xml");
    looks.add(cursor);
  }
  expect(looks.size).toBe(3);
  await go(page, "home");
  expect(await cursorOf(page.locator("textarea").first())).toBe("text");
});

test("the word beside the pointer names what a click will do, and only where the thing doesn't", async ({
  page,
}) => {
  // A tall window, so opening a question doesn't move what's under the pointer.
  await page.setViewportSize({ width: 1440, height: 1300 });
  await go(page, "home");
  const word = page.locator(".cursor-word");
  await word.waitFor({ state: "attached" });
  // A button that says what it does gets no word.
  await page.locator(".bar .pill").first().hover();
  await expect(word).toBeHidden();
  // An icon does.
  const github = page.locator('#people a[href*="github.com"]').first();
  await github.scrollIntoViewIfNeeded();
  await github.hover();
  await expect(word).toBeVisible();
  await expect(word).toHaveText("GitHub");
  // A film's words say Close, then Open under a pointer that hasn't moved.
  await go(page, `film-${FILMS[0].slug}`);
  await word.waitFor({ state: "attached" });
  const words = page.locator("summary");
  await words.scrollIntoViewIfNeeded();
  await words.hover();
  await expect(word).toHaveText("Close");
  await words.click();
  await expect(word).toHaveText("Open");
});
