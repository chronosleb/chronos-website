// The Coming soon page.
import { upcoming } from "../../src/data/upcoming.js";
import { expect, go, test, urlFor } from "./helpers.js";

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
