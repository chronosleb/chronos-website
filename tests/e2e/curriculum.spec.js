// One focused check of the new section, including the existing live rover.
import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {
  sessions,
  applicationTracks,
} from "../../src/data/pre-university-curriculum.js";
import {
  expect,
  go,
  newContext,
  roverReady,
  roverScroll,
  roverState,
  test,
  urlFor,
} from "./helpers.js";

test("the ten-session curriculum works on desktop, phone and without JavaScript while preserving the rover @webgl", async ({
  page,
  browser,
}) => {
  const shots = ".cache/curriculum/screenshots";
  fs.mkdirSync(shots, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  const models = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.endsWith(".glb")) models.push(r.url());
  });
  await go(page, "program-01");
  await roverReady(page);
  await roverScroll(page, 0.95);
  const original = await page
    .locator(".rover-narrative")
    .evaluate((el) => el.roverExperience.model.root.uuid);
  const root = page.locator("[data-curriculum]");
  await expect(root).toHaveAttribute("data-enhanced", "true");
  const tabs = root.getByRole("tab");
  await expect(tabs).toHaveCount(10);
  const active = root.getByRole("tabpanel");
  for (const [index, session] of sessions.entries()) {
    await tabs.nth(index).click();
    await expect(tabs.nth(index)).toHaveAttribute("aria-selected", "true");
    await expect(active).toHaveCount(1);
    await expect(active.getByRole("heading", { level: 3 })).toHaveText(
      session.title,
    );
    await expect(active.locator(".curriculum-topics li")).toHaveText(
      session.topics,
    );
    await expect(active.locator(".curriculum-purpose")).toHaveText(
      session.purpose,
    );
    if ([0, 1, 6, 9].includes(index))
      await active.screenshot({
        path: `${shots}/session-${session.n}-desktop.png`,
        animations: "disabled",
      });
  }
  await root.evaluate((el) =>
    el.scrollIntoView({ block: "start", behavior: "instant" }),
  );
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: `${shots}/overview-desktop.png`,
    animations: "disabled",
  });
  for (const track of applicationTracks)
    await expect(root.locator(".curriculum-track-grid")).toContainText(
      track.title,
    );
  expect(models).toHaveLength(1);
  await expect(page.locator(".rover-canvas canvas")).toHaveCount(1);
  expect(
    await page
      .locator(".rover-narrative")
      .evaluate((el) => el.roverExperience.model.root.uuid),
  ).toBe(original);

  await tabs.first().focus();
  await page.keyboard.press("End");
  await expect(tabs.last()).toBeFocused();
  await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(8)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(active.getByRole("heading", { level: 3 })).toHaveText(
    sessions[1].title,
  );
  await tabs.first().click();
  await expect(active.getByRole("heading", { level: 3 })).toHaveText(
    sessions[0].title,
  );
  const axe = () =>
    new AxeBuilder({ page })
      .include("#curriculum")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
  expect(
    (await axe()).violations.filter((v) =>
      ["serious", "critical"].includes(v.impact),
    ),
  ).toEqual([]);

  await roverScroll(page, 0.53);
  await roverScroll(page, 0.95);
  expect((await roverState(page)).worldError).toBeLessThan(1e-12);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await tabs.nth(6).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const tab of await tabs.all()) {
    const b = await tab.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  await expect(active.locator(".curriculum-visual")).toHaveCSS(
    "animation-name",
    "none",
  );
  expect(
    (await axe()).violations.filter((v) =>
      ["serious", "critical"].includes(v.impact),
    ),
  ).toEqual([]);
  await root.evaluate((el) =>
    el.scrollIntoView({ block: "start", behavior: "instant" }),
  );
  await page.screenshot({
    path: `${shots}/curriculum-mobile.png`,
    animations: "disabled",
  });
  await active.evaluate((el) =>
    el.scrollIntoView({ block: "start", behavior: "instant" }),
  );
  await page.screenshot({
    path: `${shots}/session-07-mobile.png`,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await tabs.nth(8).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  const context = await newContext(browser, {
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const plain = await context.newPage();
  await plain.goto(urlFor("program-01"));
  const details = plain.locator("#curriculum details");
  await expect(details).toHaveCount(10);
  await details.last().locator("summary").click();
  await expect(details.last().getByRole("heading", { level: 3 })).toHaveText(
    sessions[9].title,
  );
  await expect(details.last().locator(".curriculum-topics li")).toHaveText(
    sessions[9].topics,
  );
  await context.close();
});
