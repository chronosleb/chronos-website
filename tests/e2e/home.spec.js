// The homepage's sections (src/components/home/), one after the other: that
// somebody who only scrolls sees everything, and that every way on works.
import { readdirSync } from "node:fs";
import {
  LAB_PARTS,
  PEOPLE_LINE,
  REACH,
  STUDENT_PROGRAMS,
} from "../../src/data/home.js";
import { LAUNCHED_AT } from "../../src/data/identity.js";
import { TEAM } from "../../src/data/redesign.js";
import { expect, expectAt, go, newContext, test, urlFor } from "./helpers.js";

// The people with a portrait: a file in src/assets/people/ named by their slug.
const PORTRAITS = new Set(
  readdirSync(new URL("../../src/assets/people/", import.meta.url))
    .filter((file) => /\.(jpe?g|png|webp|avif)$/.test(file))
    .map((file) => file.slice(0, file.lastIndexOf("."))),
);
// Rami, 2026-12-17: the people with a portrait first, then the rest by name.
const PICTURED = TEAM.filter(({ slug }) => PORTRAITS.has(slug));
const NAMED = TEAM.filter(({ slug }) => !PORTRAITS.has(slug));

/** Scroll to a share (0 to 1) of a pinned section's way. */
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

/** How many of a canvas's pixels have something drawn on them. */
const lit = (canvas) =>
  canvas.evaluate((c) => {
    const { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]) n++;
    return n;
  });

const SAYS = [
  ["heading", "This room is full of people who stayed."],
  ["paragraph", "Lebanon exports its people and imports what they build."],
  ["paragraph", "A research center and startup incubator in Beirut."],
];

for (const [width, height] of [
  [1440, 900],
  [1280, 640],
  [820, 1180],
  [390, 844],
  [390, 664],
  [844, 390],
])
  test(`the opening says who is here, on a picture that fills the screen (${width} x ${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "home");
    const opening = page.locator("#opening");
    for (const [role, words] of SAYS)
      await expect(
        opening.getByRole(role).filter({ hasText: words }),
      ).toHaveCount(1);
    for (const [name, to] of [
      ["See the programs", "#programs"],
      ["Talk to us", "#contact"],
    ])
      await expect(opening.getByRole("link", { name })).toHaveAttribute(
        "href",
        to,
      );
    const [print, stage] = await opening.evaluate((el) =>
      [el.querySelector(".print"), el.querySelector(".stage")].map((part) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        return { left, top, right, bottom };
      }),
    );
    expect(print.left).toBeLessThanOrEqual(stage.left);
    expect(print.top).toBeLessThanOrEqual(stage.top);
    expect(print.right).toBeGreaterThanOrEqual(stage.right);
    // Behind the navbar too, and nothing sticks out at the side.
    expect(stage.top).toBeLessThanOrEqual(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });

test("the navbar lies on the opening's picture, and has its own ground once the page is scrolled or the menu is open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  const bar = page.locator("header.bar");
  const clear = "rgba(0, 0, 0, 0)";
  await expect(bar).toHaveCSS("background-color", clear);
  await page.locator("#menu-btn").click();
  await expect(bar).not.toHaveCSS("background-color", clear);
  await page.locator("#menu-btn").click();
  await expect(bar).toHaveCSS("background-color", clear);
  await page.evaluate(() => scrollTo({ top: 200, behavior: "instant" }));
  await expect(bar).not.toHaveCSS("background-color", clear);
});

test("the opening's buttons lead on, and Our story and the name lead back up to it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "home");
  const top = (selector) =>
    page.locator(selector).evaluate((el) => el.getBoundingClientRect().top);
  for (const [button, section] of [
    ["See the programs", "#programs"],
    ["Talk to us", "#contact"],
  ])
    for (const back of ['.bar-nav a[href="#story"]', ".bar .brand"]) {
      await page
        .locator("#opening")
        .getByRole("link", { name: button })
        .click();
      await expect(page).toHaveURL(new RegExp(`${section}$`));
      await expect.poll(() => top(section)).toBeLessThan(120);
      await page.locator(back).click();
      await expect
        .poll(() => page.evaluate(() => scrollY))
        .toBeLessThanOrEqual(1);
    }
});

test("when the opening's picture can't load, the words and the ways on still show, and the lab still works", async ({
  page,
  errors,
}) => {
  await page.route(/\/table-[^/]+\.webp(\?|$)/, (route) => route.abort());
  await go(page, "home");
  await expect(page.locator("#opening h1")).toBeVisible();
  await expect(page.locator("#opening .pill.red")).toBeVisible();
  await along(page, "#lab", 0.09);
  await expect
    .poll(() => lit(page.locator("#lab .pane canvas").first()))
    .toBeGreaterThan(1000);
  // The blocked picture is expected here.
  errors.splice(
    0,
    errors.length,
    ...errors.filter((e) => !/ERR_FAILED|Failed to (fetch|load)/.test(e)),
  );
});

test("with reduced motion, every part of the lab stands on the page", async ({
  browser,
}) => {
  const context = await newContext(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  await go(page, "home");
  for (const part of await page.locator("#lab .pane").all()) {
    await part.scrollIntoViewIfNeeded();
    await expect(part.locator(".say .btn")).toBeVisible();
  }
  await context.close();
});

test("without JavaScript, the homepage's words and links are all there", async ({
  browser,
}) => {
  const context = await newContext(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(urlFor("home"));
  for (const part of await page.locator("#opening :is(h1, p, a, .print)").all())
    await expect(part).toBeVisible();
  for (const part of await page.locator("#lab .pane").all())
    await expect(part.locator(".say .btn")).toBeVisible();
  await expect(page.locator("#programs .go")).toHaveCount(3);
  await expect(page.locator("#people li")).toHaveCount(TEAM.length);
  await expect(page.locator("#contact .re a")).toHaveCount(REACH.length);
  await context.close();
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
])
  test(`scrolling shows the lab's parts one after the other, and a name leads to its part (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "home");
    const parts = page.locator("#lab .pane");
    await expect(parts).toHaveCount(LAB_PARTS.length);
    for (const [i, part] of LAB_PARTS.entries()) {
      await along(page, "#lab", (i + 0.45) / LAB_PARTS.length);
      await expect(parts.nth(i), part.name).toHaveClass(/\bsee\b/);
      await expect(page.locator("#lab .pane.see")).toHaveCount(1);
      await expect(parts.nth(i).locator(".say .btn")).toBeInViewport({
        ratio: 1,
      });
      await expect
        .poll(() => lit(parts.nth(i).locator("canvas")))
        .toBeGreaterThan(1000);
    }
    // The five names are all on screen, for a finger too.
    for (const name of await parts.last().locator("ol button").all()) {
      await expect(name).toBeInViewport({ ratio: 0.99 });
      if (width < 900)
        expect((await name.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    // From the last part back to the first by its name.
    await parts.last().locator("ol button").first().click();
    await expect(parts.first()).toHaveClass(/\bsee\b/);
    await expect(parts.last()).not.toHaveClass(/\bsee\b/);
    // Its button brings the form's topic along.
    await parts.first().locator(".say .btn").click();
    await expect(page.locator("#topic")).toHaveValue(LAB_PARTS[0].topic);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

/**
 * Scroll steadily through a stretch of a section and stop dead: how many
 * different pictures its canvas shows from then until it rests, how many of
 * the drawings were in-between pictures, and whether it does rest.
 *
 * It notes what's drawn and never reads the canvas: here, reading it waits
 * for every drawing before it, seconds on a slow machine, and the film would
 * have come to rest by the second look.
 */
async function scrollAndStop(page, section, canvas, from) {
  await page.evaluate(
    ([section, canvas, from]) => {
      const el = document.querySelector(section);
      const top = el.getBoundingClientRect().top + scrollY;
      const span = el.offsetHeight - innerHeight;
      window.scrollToPart = (p) =>
        scrollTo({ top: top + span * p, behavior: "instant" });
      window.scrollToPart(from);
      window.watched = canvas;
      window.drawings = [];
      if (window.watching) return;
      window.watching = true;
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...at) {
        if (this.canvas === document.querySelector(window.watched))
          window.drawings.push({ image, when: performance.now() });
        return drawImage.call(this, image, ...at);
      };
    },
    [section, canvas, from],
  );
  // Its pictures are here once no more of them arrive.
  const arrived = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes(".avif")).length,
    );
  let before;
  do {
    before = await arrived();
    await page.waitForTimeout(1200);
  } while ((await arrived()) !== before);
  return page.evaluate(async (from) => {
    const frame = () => new Promise(requestAnimationFrame);
    const started = performance.now();
    const past = () => (performance.now() - started) / 1000;
    while (past() < 0.6) {
      window.scrollToPart(from + past() * 0.2);
      await frame();
    }
    // The last bit of the scroll is drawn a frame later.
    await frame();
    await frame();
    // From the picture it shows now, until it draws no more.
    const { drawings } = window;
    const first = Math.max(0, drawings.length - 1);
    const stopped = performance.now();
    const quiet = () =>
      performance.now() - Math.max(stopped, drawings.at(-1)?.when ?? 0);
    while (quiet() < 800 && performance.now() - stopped < 20000) await frame();
    // An in-between picture comes from the player's own canvas (pictures.js),
    // a new one each time; the film's own pictures are bitmaps.
    const after = drawings.slice(first).map((d) => d.image);
    const between = after.filter((i) => i instanceof HTMLCanvasElement).length;
    const own = new Set(after.filter((i) => i instanceof ImageBitmap)).size;
    return { pictures: between + own, between, rests: quiet() >= 800 };
  }, from);
}

test("the lab's machines play on a moment when the scrolling stops, then rest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await go(page, "home");
  await page.mouse.move(500, 300);
  // There's no graphics chip here: only the machine's own pictures are drawn.
  // From just above the section, so the scrolling stops half-way through the
  // first machine's work, where it moves the most.
  const lab = await scrollAndStop(page, "#lab", "#lab .pane.see canvas", -0.04);
  expect(lab.pictures).toBeGreaterThan(2);
  expect(lab.between).toBe(0);
  expect(lab.rests).toBe(true);
});

test("with a graphics chip, the motion between a machine's pictures is drawn @webgl", async ({
  page,
}) => {
  // The tests' browser stands in for the chip with a program, which the
  // player would turn down (pictures.js): don't let it find out. Nor how slow
  // that is: every screen frame seems to take a sixtieth of a second, on a
  // processor with eight cores.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 });
    window.refused = 0; // pictures the browser wouldn't unpack
    const unpack = window.createImageBitmap.bind(window);
    window.createImageBitmap = (...picture) => {
      const bitmap = unpack(...picture);
      bitmap.catch(() => window.refused++);
      return bitmap;
    };
    const ask = window.requestAnimationFrame.bind(window);
    let frames = 0;
    let latest = 0;
    window.requestAnimationFrame = (draw) =>
      ask((time) => {
        if (time !== latest) frames++;
        latest = time;
        draw((frames * 1000) / 60);
      });
    const { getExtension } = WebGLRenderingContext.prototype;
    WebGLRenderingContext.prototype.getExtension = function (name) {
      return name === "WEBGL_debug_renderer_info"
        ? null
        : getExtension.call(this, name);
    };
  });
  await page.setViewportSize({ width: 1000, height: 640 });
  await go(page, "home");
  await page.mouse.move(500, 300);
  const lab = await scrollAndStop(page, "#lab", "#lab .pane.see canvas", -0.04);
  expect(await page.evaluate(() => window.refused)).toBe(0);
  expect(lab.between).toBeGreaterThan(0);
  expect(lab.pictures).toBeGreaterThan(1);
  expect(lab.rests).toBe(true);
});

test("the three programs are each one link, and a program that is over says what to do next", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date("2027-01-10T12:00:00+02:00"));
  await go(page, "home");
  const cards = page.locator("#programs .all");
  await expect(cards).toHaveCount(STUDENT_PROGRAMS.length);
  await expect(cards.first()).toContainText(STUDENT_PROGRAMS[0].when);
  await cards.first().scrollIntoViewIfNeeded();
  for (const [i, program] of STUDENT_PROGRAMS.entries()) {
    const card = cards.nth(i);
    // A click anywhere on the panel opens the page: its picture, for one.
    const href = await card.locator(".pc").evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      return at?.closest("a")?.getAttribute("href");
    });
    expect(href).toBe(program.link[1]);
  }
  await page.clock.setFixedTime(new Date("2027-01-18T12:00:00+02:00"));
  await go(page, "home");
  await expect(cards.first()).toContainText(String(STUDENT_PROGRAMS[0].after));
  await expect(cards.first()).not.toContainText(STUDENT_PROGRAMS[0].when);
});

test("Bring your idea leads to the form, with product development picked", async ({
  page,
}) => {
  await go(page, "home");
  await page.locator("#products a.go").click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#topic")).toHaveValue("Product development");
});

test("the homepage's People section is a card for each person, with their links where given", async ({
  page,
}) => {
  await go(page, "home");
  const cards = page.locator("#people li");
  await expect(cards).toHaveCount(TEAM.length);
  await expect(page.locator("#people")).toContainText(PEOPLE_LINE);
  // The people with a portrait first, each picture named for the person; then
  // the rest by name, with no picture and no placeholder.
  for (const [i, { name, title }] of [...PICTURED, ...NAMED].entries()) {
    await expect(cards.nth(i).locator("b")).toHaveText(name);
    await expect(cards.nth(i).locator("b + span")).toHaveText(title);
  }
  for (const [i, { name }] of PICTURED.entries())
    await expect(
      page.locator("#people .cds li").nth(i).locator("img"),
    ).toHaveAttribute("alt", name);
  await expect(page.locator("#people .nms li")).toHaveCount(NAMED.length);
  await expect(page.locator("#people .nms img")).toHaveCount(0);
  // Every link the team has (their own site, LinkedIn, GitHub), each once.
  for (const { name, links } of TEAM) {
    const card = cards.filter({ hasText: name });
    await expect(card.locator("a")).toHaveCount(links.length);
    await expect(card.locator("a svg")).toHaveCount(links.length);
    for (const [label, href, linkName] of links)
      await expect(
        card.getByRole("link", { name: linkName ?? `${name} on ${label}` }),
      ).toHaveAttribute("href", href);
  }
});

// Rami, 2026-12-17: on a wide screen, four to a row, the shorter last row
// centred, and the rest of the team by name centred under them.
test("on a wide screen, the People cards are four to a row, the last row centred", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go(page, "home");
  const { full, last, off } = await page
    .locator("#people .cds")
    .evaluate((list) => {
      const rows = new Map();
      for (const li of list.children) {
        const r = li.getBoundingClientRect();
        const top = Math.round(r.top);
        rows.set(top, [...(rows.get(top) ?? []), r]);
      }
      const all = [...rows.values()];
      const row = all.at(-1);
      const box = list.getBoundingClientRect();
      const left = Math.min(...row.map((r) => r.left)) - box.left;
      const right = box.right - Math.max(...row.map((r) => r.right));
      return {
        full: all.slice(0, -1).map((r) => r.length),
        last: row.length,
        off: Math.abs(left - right),
      };
    });
  expect(full).toEqual(full.map(() => 4));
  expect(last).toBeLessThanOrEqual(4);
  expect(off).toBeLessThan(2);
});

test("the clock counts the days, hours and minutes since launch, and fills as it scrolls by", async ({
  page,
}) => {
  const later = (d, h, m, s) =>
    new Date(
      Date.parse(LAUNCHED_AT) + (((d * 24 + h) * 60 + m) * 60 + s) * 1e3,
    );
  await page.clock.setFixedTime(later(19, 14, 1, 30));
  await go(page, "home");
  const section = page.locator("#time");
  const count = section.locator("time");
  await expect(count).toHaveText(
    /^\s*19\s*days\s*14\s*hours\s*01\s*minute\s*$/,
  );
  await expect(count).toHaveAttribute("datetime", "P19DT14H1M");
  // The hands agree with the count.
  await expect(section.locator(".hr")).toHaveAttribute(
    "transform",
    "rotate(60.5)",
  );
  await expect(section.locator(".sc2")).toHaveAttribute(
    "transform",
    "rotate(180)",
  );
  // It keeps counting while the page is open.
  await page.clock.setFixedTime(later(120, 0, 0, 0));
  await expect(count).toHaveText(
    /^\s*120\s*days\s*00\s*hours\s*00\s*minutes\s*$/,
  );
  await expect(section.locator(".tk.on")).toHaveCount(0);
  await section.scrollIntoViewIfNeeded();
  await expect
    .poll(() => section.locator(".tk.on").count())
    .toBeGreaterThan(30);
});

test("the homepage remembers where the visitor was, and a link to it leads to its top", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  // Down to the programs, into one, and back: the same place, not the top.
  const y = await page.evaluate(async () => {
    const at = document.getElementById("programs");
    scrollTo({ top: at.offsetTop + 200, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 300));
    return scrollY;
  });
  // (The second program: the first's page plays the rover's story.)
  await page.locator("#programs .go").nth(1).click();
  await expectAt(page, "program-02");
  await page.goBack();
  await expectAt(page, "home");
  const moved = () => page.evaluate((was) => Math.abs(scrollY - was), y);
  await expect.poll(moved).toBeLessThanOrEqual(2);
  // A reload keeps the place too.
  await page.reload();
  await expect.poll(moved).toBeLessThanOrEqual(2);
  // Coming to the homepage again by a link, later in the visit, it starts at the
  // opening.
  await go(page, "services");
  await page.locator(".bar .brand").click();
  await expectAt(page, "home");
  await expect(page.locator("#opening h1")).toBeInViewport();
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the homepage scrolls smoothly: the wheel glides, # links glide and keep their address, reduced motion turns it off", async ({
  page,
  browser,
}) => {
  await go(page, "home");
  await expect(page.locator("html")).toHaveClass(/\blenis\b/);
  // One wheel step moves the page, and not in one jump: some frames land
  // part of the way there. (Lenis eases by time, so a slow machine draws
  // fewer frames on the way; it still passes through the middle.)
  await page.mouse.move(700, 450);
  const { start, seen } = await page.evaluate(async () => {
    const start = scrollY;
    const seen = [];
    const t0 = performance.now();
    const settled = new Promise((resolve) => {
      let moved = t0;
      const watch = (now) => {
        if (scrollY !== (seen.at(-1) ?? start)) {
          seen.push(scrollY);
          moved = now;
        }
        if (now - moved > 600 || now - t0 > 5000) resolve();
        else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    window.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true }),
    );
    await settled;
    return { start, seen };
  });
  const end = seen.at(-1) ?? start;
  expect(end - start).toBeGreaterThan(100);
  const partway = seen.filter((y) => {
    const share = (y - start) / (end - start);
    return share > 0.05 && share < 0.95;
  });
  expect(partway.length).toBeGreaterThan(0);
  // A # link glides there, under the navbar, and the address follows.
  await page.locator('.bar-nav a[href="#people"]').click();
  await expect(page).toHaveURL(/#people$/);
  await expect
    .poll(() =>
      page.locator("#people").evaluate((el) => el.getBoundingClientRect().top),
    )
    .toBeLessThan(80);
  const still = await newContext(browser, { reducedMotion: "reduce" });
  const calm = await still.newPage();
  await go(calm, "home");
  await expect(calm.locator("html")).not.toHaveClass(/\blenis\b/);
  await still.close();
});
