import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {
  sessions,
  applicationTracks,
} from "../../src/data/pre-university-curriculum.js";
import {
  test,
  expect,
  go,
  newContext,
  urlFor,
  roverReady,
  roverScroll,
  roverState,
} from "./helpers.js";

const chapter = (root, n) => root.locator(`#curriculum-session-${n}`);
const active = (root) =>
  root.locator('[data-curriculum-chapter][data-active="true"]');

// Scroll so that the reading line (half-way down wide screens, 60% on phones,
// 40% on tablets) is `progress` of the way through the chapter's film range, as the
// curriculum script measures it. A vertical scroll only, as a reader makes.
async function place(page, n, progress) {
  await page.evaluate(
    ([n, progress]) => {
      const el = document.getElementById(`curriculum-session-${n}`);
      const line =
        innerHeight * (innerWidth >= 1000 ? 0.5 : innerWidth < 700 ? 0.6 : 0.4);
      const r = el.getBoundingClientRect();
      scrollTo({
        top: scrollY + r.top - line + r.height * 0.7 * progress,
        behavior: "instant",
      });
    },
    [n, progress],
  );
}

const serious = (results) =>
  results.violations.filter((v) => ["serious", "critical"].includes(v.impact));

test("curriculum tells the ten sessions as a scroll story at every width", async ({
  page,
  browser,
}) => {
  // Reduced motion: posters only, and the page scrolls without Lenis.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "program-01");
  const root = page.locator("[data-curriculum]");
  const aside = root.locator("[data-curriculum-aside]");
  const links = aside.locator("[data-progress-link]");
  await expect(root).toHaveAttribute("data-enhanced", "true");
  await expect(links).toHaveCount(sessions.length);

  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const wide = width >= 1000;
    const phone = width < 700;
    for (const [i, session] of sessions.entries()) {
      const slide = chapter(root, session.n);
      await expect(slide.getByRole("heading", { level: 3 })).toHaveText(
        session.title,
      );
      await expect(slide.locator(".curriculum-purpose")).toHaveText(
        session.purpose,
      );
      await expect(slide.locator(".curriculum-topics li")).toHaveText(
        session.topics,
      );
      await place(page, session.n, 0.1);
      await expect(active(root)).toHaveAttribute("data-n", session.n);
      await expect(links.nth(i)).toHaveAttribute("aria-current", "step");
      await expect(root.locator("[data-progress-n]")).toHaveText(session.n);
      await expect(root.locator("[data-progress-stage]")).toHaveText(
        session.stage,
      );
      await expect(aside).toBeInViewport();
      // One picture per session on screen: the pinned stage on wide
      // screens and phones, the chapter's own figure on tablets.
      if (wide || phone) {
        await expect(slide.locator("[data-film-poster]")).toBeHidden();
        // Its caption stays for screen readers, which skip the stage.
        await expect(slide.getByRole("figure")).toHaveCount(1);
        await expect(
          aside.locator("[data-curriculum-stage] [data-film-poster]"),
        ).toBeVisible();
        await expect(
          aside.locator("[data-curriculum-stage] [data-film-poster]"),
        ).toHaveJSProperty("naturalWidth", 800);
        await expect(aside.locator("[data-stage-n]")).toHaveText(session.n);
      } else {
        await expect(slide.locator("[data-film-poster]")).toBeVisible();
        await expect(slide.locator("[data-film-poster]")).toHaveJSProperty(
          "naturalWidth",
          800,
        );
        await expect(aside.locator("[data-curriculum-stage]")).toBeHidden();
      }
      await expect(slide.locator("canvas")).toBeHidden();
      // Phones keep the number, title, picture and topics. The caption is
      // there for screen readers only, and the sentence is left out.
      await expect(slide.locator(".curriculum-topics")).toBeVisible();
      await expect(slide.locator(".curriculum-purpose")).toBeVisible({
        visible: !phone,
      });
      if (phone)
        expect(
          (await slide.locator(".curriculum-figcaption").boundingBox()).width,
        ).toBeLessThanOrEqual(1);
    }
    // One line says for all the pictures what the captions say one by one.
    await expect(root.locator(".curriculum-phone-note")).toBeVisible({
      visible: phone,
    });
    await expect(root.locator(".curriculum-demo-note")).toBeVisible({
      visible: !phone,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const link of await links.all()) {
      const box = await link.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
    expect(
      serious(await new AxeBuilder({ page }).include("#curriculum").analyze()),
    ).toEqual([]);

    // A progress segment jumps to its session, clear of the sticky bars.
    await place(page, "01", 0.1);
    await links.nth(7).click();
    await expect(page).toHaveURL(/#curriculum-session-08$/);
    await expect(active(root)).toHaveAttribute("data-n", "08");
    await expect(chapter(root, "08").locator("article")).toBeFocused();
    const heading = await chapter(root, "08").locator("h3").boundingBox();
    const bar = await aside.boundingBox();
    expect(heading.y).toBeGreaterThan(
      wide ? 72 : bar.y + bar.height - 1, // below the navbar or progress bar
    );
    expect(heading.y).toBeLessThan(844 / 2);
  }

  // A phone held sideways: the pinned picture would fill the screen, so each
  // session shows its own.
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(aside.locator("[data-curriculum-stage]")).toBeHidden();
  await expect(chapter(root, "04").locator("[data-film-poster]")).toBeVisible();
  expect((await aside.boundingBox()).height).toBeLessThan(375 / 4);

  for (const track of applicationTracks)
    await expect(root.locator(".curriculum-track-grid")).toContainText(
      track.title,
    );

  // Without JavaScript: every session, its topics and its picture, in order.
  const context = await newContext(browser, {
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const plain = await context.newPage();
  await plain.goto(urlFor("program-01"));
  const plainRoot = plain.locator("[data-curriculum]");
  await expect(plainRoot.locator("[data-curriculum-aside]")).toBeHidden();
  await expect(plainRoot.locator("[data-curriculum-chapter] h3")).toHaveText(
    sessions.map((s) => s.title),
  );
  for (const session of [sessions[0], sessions[9]]) {
    const slide = chapter(plainRoot, session.n);
    await expect(slide.locator(".curriculum-topics li")).toHaveText(
      session.topics,
    );
    await slide.locator("[data-film-poster]").scrollIntoViewIfNeeded();
    await expect(slide.locator("[data-film-poster]")).toBeVisible();
  }
  await context.close();

  // Review images, captured after vertical scrolls only.
  fs.mkdirSync(".cache/curriculum-story", { recursive: true });
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const n of width === 820
      ? ["02", "03", "06", "09", "10"]
      : sessions.map((session) => session.n)) {
      await place(page, n, 0.1);
      await expect(active(root)).toHaveAttribute("data-n", n);
      await page.evaluate(() => document.activeElement?.blur());
      await page.screenshot({
        path: `.cache/curriculum-story/session-${n}-${width}.png`,
      });
    }
  }
});

test("rover films load on demand and play forwards and backwards with scrolling", async ({
  browser,
}) => {
  const context = await newContext(browser, {
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    recordVideo: {
      dir: ".cache/curriculum-redo/video",
      size: { width: 960, height: 600 },
    },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const atlases = [];
  page.on("request", (request) => {
    if (request.url().includes("-atlas.")) atlases.push(request.url());
  });
  await go(page, "program-01");
  const root = page.locator("[data-curriculum]");
  const stage = root.locator("[data-curriculum-stage]");
  const canvas = stage.locator("canvas");
  await expect(root).toHaveAttribute("data-enhanced", "true");
  expect(atlases).toHaveLength(0);

  // Reduced motion: the whole story with posters only, and no films.
  for (const session of sessions) {
    await place(page, session.n, 0.5);
    await expect(root.locator("[data-progress-n]")).toHaveText(session.n);
  }
  await expect(stage.locator("[data-film-poster]")).toBeVisible();
  expect(atlases).toHaveLength(0);

  // With motion, scrolling through session 06 assembles the drive system,
  // and scrolling back takes it apart again.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await place(page, "06", 0.02);
  await expect(canvas).toBeVisible();
  await expect(stage.locator("[data-film-poster]")).toBeHidden();
  const frame = () => canvas.evaluate((el) => el.toDataURL());
  const apart = await frame();
  await place(page, "06", 1);
  await expect(stage.locator("[data-film-phase]")).toContainText(
    "motor shafts",
  );
  const assembled = await frame();
  expect(assembled).not.toBe(apart);
  await place(page, "06", 0.02);
  await expect(stage.locator("[data-film-phase]")).toContainText(
    "separated drive components",
  );
  await expect.poll(frame).toBe(apart);
  expect(atlases.filter((url) => url.includes("06-atlas"))).toHaveLength(1);
  // Only the stages the reader reached: 10 (where motion came on), 06, and
  // 07, fetched ahead once 06 is half-way through.
  expect(atlases.length).toBeLessThanOrEqual(3);
  expect(
    serious(await new AxeBuilder({ page }).include("#curriculum").analyze()),
  ).toEqual([]);

  // Phones: the picture above the sessions plays, as on wide screens.
  await page.setViewportSize({ width: 390, height: 844 });
  await place(page, "06", 0.02);
  await expect(canvas).toBeVisible();
  const start = await frame();
  await place(page, "06", 1);
  await expect.poll(frame).not.toBe(start);

  // Tablets: each chapter's own figure plays as it rises up the screen.
  await page.setViewportSize({ width: 820, height: 1100 });
  await place(page, "07", 0.3);
  const figure = root.locator("#curriculum-session-07 [data-rover-film]");
  await figure.evaluate((el) =>
    scrollTo({
      top: scrollY + el.getBoundingClientRect().top - innerHeight / 2,
      behavior: "instant",
    }),
  );
  await expect(figure.locator("canvas")).toBeVisible();
  await expect(figure.locator("[data-film-poster]")).toBeHidden();
  expect(errors).toEqual([]);
  await context.close();
});

test("a tall, narrow screen decodes each session's film once, not in a loop", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.decodes = 0;
    const { decode } = HTMLImageElement.prototype;
    HTMLImageElement.prototype.decode = function () {
      window.decodes += 1;
      return decode.call(this);
    };
  });
  // Three or more sessions' figures on screen at once.
  await page.setViewportSize({ width: 700, height: 3000 });
  await go(page, "program-01");
  await place(page, "05", 0.1);
  await expect(
    page.locator("#curriculum [data-rover-film] canvas:visible").first(),
  ).toBeVisible();
  await page.waitForTimeout(1500);
  const settled = await page.evaluate(() => window.decodes);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.decodes)).toBe(settled);
});

test("the application films stay paused once the visitor pauses them", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go(page, "program-01");
  const tracks = page.locator("#application-tracks");
  await tracks.getByRole("button", { name: "Pause simulations" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(
    tracks.getByRole("button", { name: "Play simulations" }),
  ).toBeVisible();
});

test("Save-Data keeps the application films as pictures until Play", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    }),
  );
  const movies = [];
  page.on("request", (request) => {
    if (request.url().includes(".mp4")) movies.push(request.url());
  });
  await go(page, "program-01");
  const tracks = page.locator("#application-tracks");
  const play = tracks.getByRole("button", { name: "Play simulations" });
  await play.scrollIntoViewIfNeeded();
  await tracks.locator("video").first().scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  expect(movies).toEqual([]);
  await play.click();
  await expect.poll(() => movies.length).toBeGreaterThan(0);
});

test("the three Blender application films load on screen, play and pause", async ({
  page,
  browser,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.setViewportSize({ width: 1440, height: 900 });
  const movies = [];
  const movieTypes = [];
  page.on("request", (request) => {
    if (/application-(line|avoid|env).*\.mp4/.test(request.url()))
      movies.push(request.url());
  });
  page.on("response", (response) => {
    if (/application-(line|avoid|env).*\.mp4/.test(response.url()))
      movieTypes.push(response.headers()["content-type"]);
  });
  await go(page, "program-01");
  const tracks = page.locator("#application-tracks");
  const sims = tracks.locator("[data-track-sim]");
  const readouts = tracks.locator("[data-sim-readout]");
  const toggle = tracks.getByRole("button", { name: /simulations/ });
  await expect(sims).toHaveCount(3);
  expect(movies).toEqual([]);

  // Every track's text is on the page without a click, open or closed.
  await expect(tracks.locator("details, summary")).toHaveCount(0);
  for (const track of applicationTracks) {
    await expect(tracks).toContainText(track.sensors);
    await expect(tracks).toContainText(track.application);
  }

  // Only reaching the films starts their downloads and native decoders.
  await tracks.scrollIntoViewIfNeeded();
  await expect(sims.first()).toBeVisible();
  await page.waitForLoadState("networkidle"); // the session films above
  await expect(readouts.nth(0)).toContainText(
    /^Simulated IR [01] [01] [01] [01] [01]/,
  );
  await expect(readouts.nth(1)).toContainText(/\d+ cm/);
  const frames = () =>
    sims.evaluateAll((all) => all.map((video) => video.currentTime));
  await expect
    .poll(() =>
      sims.evaluateAll((all) =>
        all.every(
          (v) =>
            v instanceof HTMLVideoElement &&
            v.readyState >= 2 &&
            v.videoWidth === 800 &&
            v.videoHeight === 560 &&
            !v.error,
        ),
      ),
    )
    .toBe(true);
  const before = await frames();
  await expect
    .poll(async () => (await frames()).filter((f, i) => f !== before[i]).length)
    .toBe(3);
  // Each reading shows for 0.4 seconds: look on every frame, not once a second.
  await page.waitForFunction(
    (readout) => /CSV \d\d: .* °C/.test(readout.textContent),
    await readouts.nth(2).elementHandle(),
    { timeout: 15_000 },
  );
  expect(new Set(movies).size).toBe(3);
  expect(new Set(movieTypes)).toEqual(new Set(["video/mp4"]));
  const movieUrl = await sims.nth(1).getAttribute("src");
  const prefix = await page.request.get(movieUrl, {
    headers: { Range: "bytes=0-15" },
  });
  expect(prefix.status()).toBe(206);
  expect(prefix.headers()["content-range"]).toMatch(/^bytes 0-15\/\d+$/);
  expect((await prefix.body()).length).toBe(16);
  const suffix = await page.request.get(movieUrl, {
    headers: { Range: "bytes=-16" },
  });
  expect(suffix.status()).toBe(206);
  expect((await suffix.body()).length).toBe(16);
  const invalid = await page.request.get(movieUrl, {
    headers: { Range: "bytes=999999999-" },
  });
  expect(invalid.status()).toBe(416);
  expect(
    await sims.evaluateAll((all) =>
      all.every((v, i) => Math.abs(v.duration - (i === 0 ? 6 : 8)) < 0.02),
    ),
  ).toBe(true);

  // A reader can stop the motion (WCAG 2.2.2), and it stays still.
  await expect(toggle).toHaveText("Pause simulations");
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveText("Play simulations");
  const paused = await frames();
  await page.waitForTimeout(300);
  expect(await frames()).toEqual(paused);
  // The new films demonstrate different control sequences, with readouts
  // synchronized to stops, turns and each station's acquisition period.
  const seek = async (index, time) => {
    await sims.nth(index).evaluate((video, seconds) => {
      if (!(video instanceof HTMLVideoElement))
        throw new Error("Expected an application video");
      return new Promise((resolve) => {
        video.addEventListener("seeked", () => resolve(true), { once: true });
        video.currentTime = seconds;
      });
    }, time);
    expect(
      await sims.nth(index).evaluate((video) => video.currentTime),
    ).toBeCloseTo(time, 2);
  };
  await seek(1, 1.05);
  await expect(readouts.nth(1)).toContainText("8 cm · STOP");
  await seek(1, 1.65);
  await expect(readouts.nth(1)).toContainText("turn left");
  await seek(1, 3.4);
  await expect(readouts.nth(1)).toContainText("obstacle cleared");
  for (const [station, measuring, recorded] of [
    ["01", 0.3, 1.05],
    ["02", 2.6, 3.3],
    ["03", 5.3, 6.05],
  ]) {
    await seek(2, measuring);
    await expect(readouts.nth(2)).toContainText(`station ${station} · STOP`);
    await seek(2, recorded);
    await expect(readouts.nth(2)).toContainText(`CSV ${station}`);
  }
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveText("Pause simulations");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect
    .poll(() => sims.evaluateAll((all) => all.every((v) => v.paused)))
    .toBe(true);
  const offscreen = await frames();
  await page.waitForTimeout(300);
  expect(await frames()).toEqual(offscreen);
  await tracks.scrollIntoViewIfNeeded();
  expect(
    serious(
      await new AxeBuilder({ page }).include("#application-tracks").analyze(),
    ),
  ).toEqual([]);

  // With reduced motion they start still, on a representative frame.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await tracks.scrollIntoViewIfNeeded();
  await expect(toggle).toHaveText("Play simulations");
  expect(
    await sims.evaluateAll((all) => all.every((v) => !v.hasAttribute("src"))),
  ).toBe(true);
  const still = await frames();
  await page.waitForTimeout(300);
  expect(await frames()).toEqual(still);

  // On a phone they stack: a small simulation beside each track's name and
  // one sentence, without the sensors and the readings.
  await page.setViewportSize({ width: 390, height: 844 });
  const boxes = await sims.evaluateAll((all) =>
    all.map((c) => c.getBoundingClientRect().toJSON()),
  );
  expect(boxes[1].top).toBeGreaterThan(boxes[0].bottom);
  expect(boxes[0].width).toBeGreaterThan(130);
  expect(boxes[0].width).toBeLessThan(200);
  for (const [i, track] of applicationTracks.entries()) {
    const card = tracks.locator(".curriculum-track").nth(i);
    const name = await card.getByRole("heading", { level: 4 }).boundingBox();
    expect(name.x).toBeGreaterThan(boxes[i].right);
    expect(name.y).toBeLessThan(boxes[i].bottom);
    await expect(card.getByText(track.application).last()).toBeVisible();
    await expect(card.locator(".curriculum-track-sensors")).toBeHidden();
    await expect(readouts.nth(i)).toBeHidden();
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  fs.mkdirSync(".cache/curriculum-story", { recursive: true });
  for (let i = 0; i < 3; i++) {
    await sims.nth(i).scrollIntoViewIfNeeded();
    await tracks
      .locator(".curriculum-track")
      .nth(i)
      .screenshot({ path: `.cache/curriculum-story/application-${i}-390.png` });
  }
  // Turning motion back on starts them again.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(toggle).toHaveText("Pause simulations");
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForTimeout(2500);
    await tracks.screenshot({
      path: `.cache/curriculum-story/tracks-1440-${colorScheme}.png`,
    });
  }
  const plainContext = await newContext(browser, { javaScriptEnabled: false });
  const plain = await plainContext.newPage();
  await plain.goto(urlFor("program-01"));
  const plainTracks = plain.locator("#application-tracks");
  await plainTracks.scrollIntoViewIfNeeded();
  await expect(plainTracks.locator("video[poster]")).toHaveCount(3);
  await expect(plainTracks.locator("video[src]")).toHaveCount(0);
  await expect(plainTracks.locator("[data-sims-toggle]")).toBeHidden();
  for (const track of applicationTracks)
    await expect(plainTracks).toContainText(track.application);
  await plainContext.close();
  expect(errors).toEqual([]);
});

test("curriculum scroll story preserves the live rover @webgl", async ({
  page,
}) => {
  await go(page, "program-01");
  await roverReady(page);
  await roverScroll(page, 0.95);
  const uuid = await page
    .locator(".rover-narrative")
    .evaluate((el) => el.roverExperience.model.root.uuid);
  const root = page.locator("[data-curriculum]");
  await place(page, "10", 0.5);
  await expect(active(root)).toHaveAttribute("data-n", "10");
  await place(page, "01", 0.5);
  await expect(active(root)).toHaveAttribute("data-n", "01");
  await expect(page.locator(".rover-canvas canvas")).toHaveCount(1);
  expect(
    await page
      .locator(".rover-narrative")
      .evaluate((el) => el.roverExperience.model.root.uuid),
  ).toBe(uuid);
  await roverScroll(page, 0.53);
  await roverScroll(page, 0.95);
  expect((await roverState(page)).worldError).toBeLessThan(1e-12);
});
