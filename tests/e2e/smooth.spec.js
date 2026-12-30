// The opening and the lab, for somebody on a slow line or with a slow
// device. Nothing here measures time, which says little on a busy test machine:
// the tests hold pictures back, or count what the page asks for and draws.
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { LAB_PARTS } from "../../src/data/home.js";
import { SITE_DIR } from "../site.js";
import { expect, go, test, urlFor } from "./helpers.js";

const md5 = (file) =>
  createHash("md5").update(readFileSync(file)).digest("hex");
// Every small picture (scripts/make-small-film.mjs), by what's in it: the
// built files' names don't say which film they belong to.
const SMALL = new Map(
  globSync("src/assets/small/*/*.avif").map((file) => [
    md5(file),
    file.split(path.sep).slice(-2).join("/"),
  ]),
);
/** "wide-3/024.avif" for a small picture's address, undefined for a large one. */
const small = (url) =>
  SMALL.get(md5(path.join(SITE_DIR, new URL(url).pathname)));
// What is ready before anything else in the lab: a picture of every machine.
const FIRST = LAB_PARTS.map(
  ({ exhibit }) => `${exhibit}/${exhibit === "glove" ? "010" : "009"}.avif`,
);

// The screens, and the opening's picture that each of them gets.
const SCREENS = [
  ["wide", 1440, 900, "table-wide-2120"],
  ["tall", 390, 844, "table-phone"],
  ["short", 390, 664, "table-short"],
];
/** The pictures of the opening among what the page asked for, by their files' names. */
const prints = (urls) =>
  urls
    .map((url) => /\/(table-[^/.]+)\./.exec(url)?.[1])
    .filter((name) => name !== undefined);

/** Scroll to a share of a pinned section's way. */
const along = (page, selector, share) =>
  page.evaluate(
    ([selector, share]) => {
      const el = document.querySelector(selector);
      const top = el.getBoundingClientRect().top + scrollY;
      scrollTo({
        top: top + (el.offsetHeight - innerHeight) * share,
        behavior: "instant",
      });
    },
    [selector, share],
  );

for (const [shape, width, height, print] of SCREENS) {
  test(`with only the first picture of each film here, no part is empty (${shape})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const ready = new Set(FIRST);
    // The others are still on their way for as long as the test runs.
    await page.route(/\.avif(\?|$)/, (route) =>
      ready.has(small(route.request().url())) ? route.continue() : undefined,
    );
    await go(page, "home");
    for (const [i, { name }] of LAB_PARTS.entries()) {
      await along(page, "#lab", (i + 0.45) / LAB_PARTS.length);
      const canvas = page.locator("#lab .pane").nth(i).locator("canvas");
      await expect
        .poll(
          () =>
            canvas.evaluate((c) => {
              const { data } = c
                .getContext("2d")
                .getImageData(0, 0, c.width, c.height);
              let n = 0;
              for (let k = 3; k < data.length; k += 4) if (data[k]) n++;
              return n;
            }),
          name,
        )
        .toBeGreaterThan(1000);
    }
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test(`the opening's picture comes first, and only the one for this screen, then one of each machine (${shape})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const asked = [];
    let release;
    const held = new Promise((done) => (release = done));
    page.on("request", (r) => {
      if (/\.(avif|webp|jpe?g)(\?|$)/.test(r.url())) asked.push(r.url());
    });
    // On its way for as long as the test wants.
    await page.route(/\/table-[^/]+\.webp(\?|$)/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(urlFor("home"), { waitUntil: "commit" });
    await expect(page.locator("#lab .pane").first()).toHaveClass(/\bsee\b/);
    await page.waitForTimeout(700);
    expect(prints(asked)).toEqual([print]);
    expect(prints(asked.slice(0, 1))).toEqual([print]);
    // The lab's pictures don't take the line from it.
    expect(asked.filter((url) => /\.avif(\?|$)/.test(url))).toEqual([]);
    release();
    const machines = () =>
      asked.filter((url) => /\.avif(\?|$)/.test(url)).map(small);
    await expect.poll(() => machines().length).toBeGreaterThan(12);
    expect(machines().slice(0, FIRST.length).sort()).toEqual([...FIRST].sort());
    expect(prints(asked)).toEqual([print]);
    await expect
      .poll(() =>
        page.locator("#opening .print").evaluate((img) => img.naturalWidth),
      )
      .toBeGreaterThan(900);
  });

  test(`the opening's words and buttons stand there before any script or picture, and don't move (${shape})`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height });
    const places = (of) =>
      of.evaluate(async () => {
        await document.fonts.ready;
        return [
          ...document.querySelectorAll(
            "#opening h1 span, #opening p, #opening a",
          ),
        ].map((el) => {
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return [left, top, right, bottom].map(Math.round);
        });
      });
    const without = await browser.newPage({ viewport: { width, height } });
    await without.route(/\.(js|webp|avif)(\?|$)/, (route) => route.abort());
    await without.goto(urlFor("home"));
    const before = await places(without);
    expect(before).toHaveLength(8);
    // All of it on the first screen.
    for (const [left, top, right, bottom] of before) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(width);
      expect(bottom).toBeLessThanOrEqual(height);
    }
    await go(page, "home");
    expect(await places(page)).toEqual(before);
    await without.close();
  });
}

test("somebody at the lab already doesn't wait for the opening's picture", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // It never arrives.
  await page.route(/\/table-[^/]+\.webp(\?|$)/, () => undefined);
  await page.goto(urlFor("home"), { waitUntil: "commit" });
  await expect(page.locator("#lab .pane").first()).toHaveClass(/\bsee\b/);
  await along(page, "#lab", 0.09);
  await expect
    .poll(() =>
      page
        .locator("#lab .pane canvas")
        .first()
        .evaluate((c) => {
          const { data } = c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height);
          return data.some((v, i) => i % 4 === 3 && v);
        }),
    )
    .toBe(true);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a slow device moves with the small pictures, and isn't sent the whole film in large", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  const large = new Set();
  let bytes = 0;
  page.on("request", (r) => {
    if (!/\.avif(\?|$)/.test(r.url())) return;
    const file = path.join(SITE_DIR, new URL(r.url()).pathname);
    if (!small(r.url())) large.add(file);
    bytes += readFileSync(file).length;
  });
  // There's no graphics chip here, so this is what a weak device gets.
  await go(page, "home");
  for (let i = 0; i <= 12; i++) {
    await along(page, "#lab", i / 12);
    await page.waitForTimeout(150);
  }
  // Large ones only where the film stood still: at most the two either side.
  expect(large.size).toBeLessThanOrEqual(2 * 13);
  expect(bytes / 1e6).toBeLessThan(2);
});

test("the opening stands still: nothing on it moves, and nothing is drawn", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.drawings = 0;
    const { drawImage } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.drawImage = function (...how) {
      window.drawings++;
      return drawImage.apply(this, how);
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  // The lab under it gets its first pictures ready, then it's quiet.
  await page.waitForTimeout(2500);
  const [drawings, moving] = await page.evaluate(async () => {
    const from = window.drawings;
    await new Promise((done) => setTimeout(done, 1500));
    const opening = document.querySelector("#opening");
    return [
      window.drawings - from,
      opening
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === "running").length,
    ];
  });
  expect(drawings).toBe(0);
  expect(moving).toBe(0);
});

test("scrolling through a part of the lab leaves the other parts alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  await along(page, "#lab", 0.03);
  const first = page.locator("#lab .pane").first();
  await expect(first).toHaveClass(/\bsee\b/);
  // The film glides on for a moment.
  await page.waitForTimeout(1500);
  const touched = await page.evaluate(async () => {
    const lab = document.querySelector("#lab");
    const seen = lab.querySelector(".pane.see");
    let others = 0;
    const watch = new MutationObserver((changes) => {
      others += changes.filter(({ target }) => !seen.contains(target)).length;
    });
    watch.observe(lab, { attributes: true, subtree: true });
    const from = scrollY;
    for (let i = 1; i <= 40; i++) {
      scrollTo({ top: from + i * 2, behavior: "instant" });
      await new Promise(requestAnimationFrame);
    }
    watch.disconnect();
    return others;
  });
  // Each change makes the browser style a whole part again: on a slow phone
  // that was half of all the work, sixty times a second.
  expect(touched).toBeLessThan(5);
});

test("a film goes on when the line drops out for a moment", async ({
  page,
  errors,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  // Every picture fails the first time it's asked for by the page's scripts.
  const failed = new Set();
  await page.route(/\.avif(\?|$)/, (route) => {
    const url = route.request().url();
    if (failed.has(url)) return route.continue();
    failed.add(url);
    return route.abort();
  });
  await go(page, "home");
  await along(page, "#lab", 0.09);
  await expect
    .poll(() =>
      page
        .locator("#lab .pane canvas")
        .first()
        .evaluate((c) => {
          const { data } = c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height);
          return data.some((v, i) => i % 4 === 3 && v);
        }),
    )
    .toBe(true);
  // The failed ones are expected here.
  errors.splice(
    0,
    errors.length,
    ...errors.filter((e) => !/ERR_FAILED|Failed to (fetch|load)/.test(e)),
  );
});

test("a film's pictures come from all over it first, so it moves before it's whole", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const asked = [];
  page.on("request", (r) => {
    if (!/\.avif(\?|$)/.test(r.url())) return;
    const [film, file] = (small(r.url()) ?? "").split("/");
    if (film === "mechanism") asked.push(Number.parseInt(file, 10));
  });
  await go(page, "home");
  await along(page, "#lab", 0.25);
  await expect.poll(() => new Set(asked).size).toBeGreaterThan(10);
  // Thirty-two pictures: every fifth, the last, and the still (the ninth).
  expect([...new Set(asked)].slice(0, 9).sort((a, b) => a - b)).toEqual([
    0, 5, 9, 10, 15, 20, 25, 30, 31,
  ]);
});

test("the headline font's heavy file waits until it's needed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const fonts = [];
  page.on("request", (r) => {
    if (/\.woff2(\?|$)/.test(r.url())) fonts.push(r.url());
  });
  await go(page, "home");
  expect(fonts.filter((f) => /grotesque-800/.test(f))).toHaveLength(1);
  expect(fonts.filter((f) => /grotesque-latin/.test(f))).toHaveLength(0);
  // The empty field's words need it.
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await expect
    .poll(() => fonts.filter((f) => /grotesque-latin/.test(f)).length)
    .toBe(1);
});
