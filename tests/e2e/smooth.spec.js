// The opening film and the lab, for somebody on a slow line or with a slow
// device. Nothing here measures time, which says little on a busy test machine:
// the tests hold pictures back, or count what the page asks for and draws.
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { LAB_PARTS } from "../../src/data/home.js";
import { STILLS } from "../../src/scripts/home/letters.js";
import { SITE_DIR } from "../site.js";
import { expect, go, test } from "./helpers.js";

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
// What is ready before anything else: the opening's shots, then the machines.
const first = (shape) => [
  ...[3, 0, 1, 4].flatMap((shot) =>
    STILLS[shot].map(
      (i) => `${shape}-${shot}/${String(i).padStart(3, "0")}.avif`,
    ),
  ),
  ...LAB_PARTS.map(
    ({ exhibit }) => `${exhibit}/${exhibit === "glove" ? "010" : "009"}.avif`,
  ),
];

const SCREENS = [
  ["wide", 1440, 900],
  ["tall", 390, 844],
];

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

for (const [shape, width, height] of SCREENS) {
  test(`with only the first picture of each film here, no part is empty (${shape})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const ready = new Set(first(shape));
    // The others are still on their way for as long as the test runs.
    await page.route(/\.avif(\?|$)/, (route) =>
      ready.has(small(route.request().url())) ? route.continue() : undefined,
    );
    await go(page, "home");
    // The film fills the screen here: a picture, not the word's plain colour.
    await along(page, "#film", 0.735);
    await expect
      .poll(() =>
        page.locator("#film .pic").evaluate((c) => {
          const { data } = c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height);
          const shades = new Set();
          for (let i = 0; i < data.length; i += 4004)
            shades.add(
              (data[i] >> 4) * 256 +
                (data[i + 1] >> 4) * 16 +
                (data[i + 2] >> 4),
            );
          return shades.size;
        }),
      )
      .toBeGreaterThan(20);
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

  test(`the first picture of each film is asked for before all others, the opening's before the lab's (${shape})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const asked = [];
    page.on("request", (r) => {
      if (/\.avif(\?|$)/.test(r.url())) asked.push(small(r.url()));
    });
    await go(page, "home");
    const wanted = first(shape);
    await expect.poll(() => asked.length).toBeGreaterThan(24);
    // One asked for ahead of time and again by the script counts once. The
    // first film plays at once, so its next few may come in between.
    const order = [...new Set(asked)].filter(
      (name) => wanted.includes(name) || !name?.startsWith(`${shape}-3/`),
    );
    const opening = wanted.filter((name) => name.startsWith(shape));
    expect(order.slice(0, 4).sort()).toEqual([...opening].sort());
    // The machines' list of pictures may come a moment after the opening's.
    for (const name of wanted) expect(order.slice(0, 16)).toContain(name);
  });

  test(`"Build it here" stands there before any script, where the film draws it (${shape})`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "home");
    await expect(page.locator("#film .stage")).toHaveClass(/\bdrawn\b/);
    const without = await browser.newPage({ viewport: { width, height } });
    await without.route(/\.(js|woff2|avif)(\?|$)/, (route) => route.abort());
    await without.goto(page.url());
    const words = without.locator("#film .big:visible");
    await expect(words).toHaveCount(1);
    const box = await words.evaluate((svg) => {
      const all = [...svg.querySelectorAll("path")].map((p) =>
        p.getBoundingClientRect(),
      );
      const stage = svg.parentElement.getBoundingClientRect();
      return {
        left: Math.min(...all.map((r) => r.left)) - stage.left,
        right: Math.max(...all.map((r) => r.right)) - stage.left,
        top: Math.min(...all.map((r) => r.top)) - stage.top,
        bottom: Math.max(...all.map((r) => r.bottom)) - stage.top,
      };
    });
    const drawn = await page.locator("#film .pic").evaluate((c) => {
      const { width: w, height: h } = c;
      const { data } = c.getContext("2d").getImageData(0, 0, w, h);
      // The letters are light on a dark ground.
      let [left, right, top, bottom] = [w, 0, h, 0];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (data[(y * w + x) * 4] > 90) {
            left = Math.min(left, x);
            right = Math.max(right, x + 1);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y + 1);
          }
      const k = c.clientWidth / w;
      return {
        left: left * k,
        right: right * k,
        top: top * k,
        bottom: bottom * k,
      };
    });
    for (const side of ["left", "right", "top", "bottom"])
      expect(Math.abs(drawn[side] - box[side]), side).toBeLessThan(3);
    await without.close();
  });
}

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
  for (const section of ["#film", "#lab"])
    for (let i = 0; i <= 12; i++) {
      await along(page, section, i / 12);
      await page.waitForTimeout(150);
    }
  // Large ones only where the film stood still: at most the two either side.
  expect(large.size).toBeLessThanOrEqual(2 * 26);
  expect(bytes / 1e6).toBeLessThan(4);
});

test("the first film draws each of its pictures once, not sixty times a second", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.drawings = 0;
    window.pictures = new Set();
    const { drawImage } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.drawImage = function (...how) {
      // The film's own pictures, not the ground around the word.
      if (
        this.canvas.classList.contains("pic") &&
        how[0] instanceof ImageBitmap
      ) {
        window.drawings++;
        window.pictures.add(how[0]);
      }
      return drawImage.apply(this, how);
    };
  });
  await go(page, "home");
  // Once the film is all the way up in the letters.
  await page.waitForTimeout(4500);
  // It does play: more and more pictures.
  const playing = await page.evaluate(() => window.pictures.size);
  await expect
    .poll(() => page.evaluate(() => window.pictures.size))
    .toBeGreaterThan(playing + 5);
  const [drawings, seconds] = await page.evaluate(async () => {
    const from = [window.drawings, performance.now()];
    await new Promise((done) => setTimeout(done, 2000));
    return [window.drawings - from[0], (performance.now() - from[1]) / 1000];
  });
  // 48 pictures in 5 seconds; some turn from small to large on the way.
  expect(drawings).toBeGreaterThan(0);
  expect(drawings / seconds).toBeLessThan(25);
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
    if (film === "tall-0") asked.push(Number.parseInt(file, 10));
  });
  await go(page, "home");
  await along(page, "#film", 0.15);
  await expect.poll(() => new Set(asked).size).toBeGreaterThan(9);
  // Thirty pictures: every fifth, the last, and the still (the tenth).
  expect([...new Set(asked)].slice(0, 7).sort((a, b) => a - b)).toEqual([
    0, 5, 10, 15, 20, 25, 29,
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
