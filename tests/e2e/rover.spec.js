// Behaviour of the scroll-controlled rover story (Program 01).
import { ANNOTATIONS } from "../../src/data/rover.js";
import {
  expect,
  go,
  hrefFor,
  newContext,
  roverHitPoint,
  roverLabels,
  roverPicture,
  roverReady,
  roverScroll,
  roverState,
  test,
  touchDrag,
  urlFor,
} from "./helpers.js";

const STAGES = [0, 0.28, 0.53, 0.76, 0.95];

async function openRover(page) {
  await go(page, "program-01");
  await roverReady(page);
}

test("all five stages are framed and readable, and scrolling back is exact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openRover(page);
  for (const [chapter, p] of STAGES.entries()) {
    await roverScroll(page, p);
    const s = await roverState(page);
    expect(s, `stage ${chapter}`).toMatchObject({
      stage: chapter,
      opacity: 1,
      framed: true,
      textFits: true,
      overflow: false,
      drawn: true,
    });
  }
  const end = await roverState(page);
  expect(end.picture).toBe(end.last);
  expect(end.inspection).toBe(true);

  const picture = await roverPicture(page);
  await roverScroll(page, 0.16);
  expect(await roverPicture(page)).not.toBe(picture);
  await roverScroll(page, 0.95);
  // Every pixel is the same again.
  expect((await roverPicture(page)) === picture).toBe(true);
});

test("mouse and keyboard inspection, and choosing a component", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openRover(page);
  await roverScroll(page, 0.95);
  const before = await roverPicture(page);
  const point = await roverHitPoint(page);
  expect(point).not.toBeNull();
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 70, point.y + 5, { steps: 8 });
  await page.mouse.up();
  expect((await roverState(page)).view.yaw).not.toBe(0);
  await expect
    .poll(async () => (await roverPicture(page)) === before)
    .toBe(false);
  // Turned, it's still whole and in its place.
  expect(await roverState(page)).toMatchObject({ framed: true, drawn: true });

  await page.locator(".rover-canvas canvas").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("+");
  expect((await roverState(page)).view.zoom).toBeGreaterThan(1);
  await page.keyboard.press("+");
  await page.keyboard.press("+");
  expect((await roverState(page)).framed).toBe(true);
  await page.keyboard.press("0");
  expect((await roverState(page)).view.yaw).toBe(0);
  await expect
    .poll(async () => (await roverPicture(page)) === before)
    .toBe(true);

  await page.locator(".story-inspection summary").click();
  await page.selectOption(".story-inspection select", "controller");
  await expect(page.locator(".story-selection strong")).toHaveText(
    "Microcontroller",
  );
  await page.locator(".story-selection button").click();

  await roverScroll(page, 0.72);
  await expect(page.locator('[data-rover-part="controller"]')).toBeVisible();
  await page.locator('[data-rover-part="controller"]').click();
  await expect(page.locator(".story-selection strong")).toHaveText(
    "Microcontroller",
  );
});

test("a reload starts at the beginning, and other pages have no rover", async ({
  page,
}) => {
  await openRover(page);
  await roverScroll(page, 0.5);
  await page.reload();
  await roverReady(page);
  expect((await roverState(page)).progress).toBe(0);
  for (const name of [
    "home",
    "programs",
    "program-02",
    "services",
    "contact",
  ]) {
    await go(page, name);
    expect((await page.locator("#app").innerText()).length).toBeGreaterThan(50);
    await expect(page.locator(".rover-canvas")).toHaveCount(0);
  }
});

test("the programs page links to the rover, and the wheel scrolls past it", async ({
  page,
}) => {
  await go(page, "programs");
  await page
    .locator(`a[href="${hrefFor("program-01")}"]`)
    .first()
    .click();
  await roverReady(page);
  await roverScroll(page, 0.95);
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before);
});

test("the turntable's pictures load near the end, and no 3D model ever does", async ({
  page,
}) => {
  const asked = [];
  page.on("request", (r) => asked.push(r.url()));
  await openRover(page);
  await roverScroll(page, 0.3);
  const turning = () =>
    page.evaluate(() =>
      Boolean(document.querySelector(".rover-narrative").roverStory.turn),
    );
  expect(await turning()).toBe(false);
  await roverScroll(page, 0.8);
  expect(await turning()).toBe(true);
  expect(
    asked.filter((url) => /\.(glb|gltf|stl|wasm)(\?|$)/.test(url)),
  ).toEqual([]);
});

test("on a phone: framed stages, touch orbit, and vertical swipes still scroll", async ({
  browser,
}) => {
  const context = await newContext(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await openRover(page);
  for (const p of STAGES) {
    await roverScroll(page, p);
    expect(await roverState(page), `progress ${p}`).toMatchObject({
      framed: true,
      textFits: true,
      overflow: false,
    });
  }
  const point = await roverHitPoint(page);
  expect(point).not.toBeNull();
  await touchDrag(page, point, 64, 0);
  expect((await roverState(page)).view.yaw).not.toBe(0);

  await roverScroll(page, 0.5);
  const start = (await roverHitPoint(page)) ?? { x: 250, y: 650 };
  const before = await page.evaluate(() => scrollY);
  await touchDrag(page, start, 0, -120);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before);
  await context.close();
});

for (const [width, height] of [
  [320, 568],
  [844, 390],
  [1024, 768],
]) {
  test(`every stage is framed at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await go(page, "program-01");
    // Its pictures load once it's near; on a low screen it starts further down.
    await page.locator(".rover-canvas").scrollIntoViewIfNeeded();
    await roverReady(page);
    for (const p of STAGES) {
      await roverScroll(page, p);
      expect(await roverState(page), `progress ${p}`).toMatchObject({
        framed: true,
        textFits: true,
        overflow: false,
      });
    }
  });
}

// Whether two boxes (Playwright's boundingBox) don't touch.
const apart = (a, b) =>
  a.x >= b.x + b.width ||
  b.x >= a.x + a.width ||
  a.y >= b.y + b.height ||
  b.y >= a.y + a.height;

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [360, 740],
]) {
  test(`every label stands beside the rover at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openRover(page);
    const card = page.locator(".story-selection");
    for (const { part, start, end, name } of ANNOTATIONS) {
      // When it has just come, and before it goes; the rover moves meanwhile.
      for (const p of [start + 0.016, end - 0.016]) {
        await roverScroll(page, p);
        const labels = await roverLabels(page);
        expect(labels, `${part} at ${p}`).toEqual([
          {
            part,
            brightest: expect.any(Number),
            lineMisses: expect.any(Number),
            clear: true,
          },
        ]);
        expect(labels[0].brightest, `${part} at ${p}`).toBeLessThan(40);
        expect(labels[0].lineMisses, `${part} at ${p}`).toBeLessThan(1.5);
      }
      // The card of the label before has closed; its own opens beside it.
      await expect(card).toBeHidden();
      const label = page.getByRole("button", { name });
      await label.click();
      await expect(card).toBeVisible();
      expect(
        apart(await label.boundingBox(), await card.boundingBox()),
        `the card of ${part}`,
      ).toBe(true);
    }
  });
}

test("with reduced motion the story is a readable transcript", async ({
  browser,
}) => {
  const context = await newContext(browser, {
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await openRover(page);
  // One picture stands above it: the finished rover.
  expect(await roverState(page)).toMatchObject({ drawn: true, framed: true });
  // It can still be turned.
  const before = await roverPicture(page);
  await page.locator(".rover-canvas canvas").focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => (await roverPicture(page)) === before)
    .toBe(false);
  // A part's card opens clear of the list it was chosen from.
  const list = page.locator(".story-inspection");
  await list.locator("summary").click();
  await page.getByLabel("Inspect a rover system").selectOption("wheel");
  const card = page.locator(".story-selection");
  await expect(card).toBeVisible();
  await expect(list).not.toHaveAttribute("open");
  expect(apart(await list.boundingBox(), await card.boundingBox())).toBe(true);
  await expect(page.locator(".story-transcript")).toBeVisible();
  await expect(page.locator(".story-transcript section")).toHaveCount(4);
  await context.close();
});

test("when the pictures can't load, the transcript is shown", async ({
  browser,
}) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  await page.route(/\.avif(\?|$)/, (r) => r.abort());
  await page.goto(urlFor("program-01"));
  await page.waitForSelector(".rover-unavailable");
  await expect(page.locator(".story-transcript")).toBeVisible();
  await context.close();
});

test("one lost picture doesn't stop the story", async ({ browser }) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  await page.route(/\/000\.[^/]*avif(\?|$)/, (r) => r.abort());
  await page.goto(urlFor("program-01"));
  await roverReady(page);
  await expect(page.locator(".rover-unavailable")).toHaveCount(0);
  await roverScroll(page, 0.5);
  expect(await roverState(page)).toMatchObject({ stage: 2, drawn: true });
  await context.close();
});
