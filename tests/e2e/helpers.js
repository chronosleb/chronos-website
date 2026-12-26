// Shared helpers for the browser tests.
import { test as base, expect } from "@playwright/test";
import { hrefFor, urlFor } from "../site.js";

export { expect, hrefFor, urlFor };

// --- WebGL and the two lanes --------------------------------------------------
//
// The site draws no 3D, but a graphics chip draws the motion between a film's
// pictures (src/scripts/redesign/pictures.js). The test browsers draw WebGL on
// the processor (no GPU), so two such tests at once slow each other down until
// one times out, on CI and on small laptops. So the browser tests run in two
// lanes (playwright.config.js):
//
// - e2e: every test without a tag, in parallel, with WebGL turned off. Pages
//   show what a device without a graphics chip gets.
// - e2e-webgl: tests with "@webgl" at the end of their title, one at a
//   time, with WebGL on.
//
// Tag a test @webgl only when it checks that drawing itself. Both lanes check
// the tag: a failing untagged test whose page asked for WebGL says to tag it,
// and a tagged test that draws none fails, so the one-at-a-time lane stays
// short.

/** The tag, at the end of the title, of a test that needs WebGL. */
const WEBGL = "@webgl";

/** Whether the current test's lane draws WebGL. */
const webglOn = () => base.info().project.metadata.webgl === true;

// The WebGL contexts the current test's pages asked for. A worker runs one
// test at a time, so this belongs to the test that is running.
let webgl = { asked: 0, drawn: 0 };

/** Count the WebGL contexts the pages of a browser context ask for. */
async function watchWebgl(context) {
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const result = getContext.call(this, type, ...rest);
      if (/webgl/i.test(type))
        console.debug(`[e2e] webgl ${result ? "drawn" : "unavailable"}`);
      return result;
    };
  });
  context.on("console", (m) => {
    const text = m.text();
    if (!text.startsWith("[e2e] webgl ")) return;
    webgl.asked++;
    if (text.endsWith("drawn")) webgl.drawn++;
  });
}

/** What pages log when WebGL is turned off: expected in the e2e lane. */
const NO_WEBGL = /WebGL context/i;

/** `test` that fails when the page logs an error or throws. */
export const test = base.extend({
  webglLane: [
    async ({ context }, use, info) => {
      webgl = { asked: 0, drawn: 0 };
      await watchWebgl(context);
      await use();
      if (webglOn())
        expect(
          webgl.drawn,
          `"${info.title}" is tagged ${WEBGL} but drew no WebGL: remove the tag, so it runs in parallel.`,
        ).toBeGreaterThan(0);
      else if (info.status !== info.expectedStatus && webgl.asked)
        throw new Error(
          `"${info.title}" failed, and its page asked for WebGL, which is off for untagged tests. ` +
            `If the test checks the WebGL drawing, end its title with ${WEBGL} (tests/e2e/helpers.js).`,
        );
    },
    { auto: true },
  ],
  errors: [
    async ({ page }, use) => {
      const errors = [];
      const expected = webglOn() ? null : NO_WEBGL;
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => {
        if (m.type() === "error" && !expected?.test(m.text()))
          errors.push(m.text());
      });
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

/** A new browser context with the project's settings (base URL and so on). */
export async function newContext(browser, options = {}) {
  const context = await browser.newContext({
    ...base.info().project.use,
    ...options,
  });
  await watchWebgl(context);
  return context;
}

/** Open a page and wait until its content and fonts are in place. */
export async function go(page, name) {
  await page.goto(urlFor(name));
  await page.locator("#app > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Wait until the address bar shows the given page. */
export async function expectAt(page, name) {
  const url = urlFor(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(page).toHaveURL(new RegExp(`${url}$`));
}

/**
 * Facts about the layout that must hold on every page and screen size. The
 * footer is checked at the end of the page: the redesigned homepage's footer
 * is a curtain, pinned to the bottom of the screen until the page lifts away.
 */
export async function layout(page) {
  const facts = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("h1"));
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      headingFits: [...range.getClientRects()].every(
        (r) => r.left >= 0 && r.right <= innerWidth + 1,
      ),
      startsAtTop: scrollY === 0,
    };
  });
  facts.footerIsLast = await page.evaluate(async () => {
    const top = scrollY;
    const end = document.documentElement.scrollHeight;
    scrollTo({ top: end, behavior: "instant" });
    await new Promise((done) => requestAnimationFrame(done));
    const footer = document.querySelector(".footer").getBoundingClientRect();
    const last = Math.abs(footer.bottom + scrollY - end) < 2;
    scrollTo({ top, behavior: "instant" });
    return last;
  });
  return facts;
}

// --- The rover ---------------------------------------------------------------

export async function roverReady(page) {
  await page.waitForFunction(
    () => document.querySelector(".rover-narrative")?.roverStory?.loaded,
    null,
    { timeout: 60_000 },
  );
}
/** Scroll the rover story to progress p (0 to 1) and wait until it's drawn there. */
export async function roverScroll(page, p) {
  await page.evaluate((p) => {
    const e = document.querySelector(".rover-narrative").roverStory;
    const top =
      scrollY + e.section.getBoundingClientRect().top - e.top + e.travel * p;
    window.scrollTo({ top, behavior: "instant" });
  }, p);
  // At rest, on the picture that belongs there (or turned by the reader).
  await page.waitForFunction((p) => {
    const e = document.querySelector(".rover-narrative").roverStory;
    return (
      !e.frame &&
      Math.abs(e.progress - p) < 0.002 &&
      (e.shown === null || e.shown === e.goal)
    );
  }, p);
  // Two more frames, so captions and annotations have caught up.
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}
/**
 * The labels beside the rover now: how bright the picture is under each (0 to
 * 255; the ground stays under 40, the rover's parts are lighter), how far its
 * line ends from its part (px), and whether it's clear of the words and edges.
 */
export function roverLabels(page) {
  return page.evaluate(() => {
    const e = document.querySelector(".rover-narrative").roverStory;
    const holder = e.holder.getBoundingClientRect();
    const words = e.panels[e.stage].getBoundingClientRect();
    const k = e.canvas.width / holder.width;
    return e.annotations
      .filter((label) => label.style.visibility === "visible")
      .map((label) => {
        const r = label.getBoundingClientRect();
        const w = Math.round(r.width);
        const h = Math.round(r.height);
        const copy = new OffscreenCanvas(w, h).getContext("2d");
        const from = [r.left - holder.left, r.top - holder.top, w, h];
        copy.drawImage(e.canvas, ...from.map((v) => v * k), 0, 0, w, h);
        const { data } = copy.getImageData(0, 0, w, h);
        let brightest = 0;
        for (let i = 0; i < data.length; i += 4) {
          const light = Math.max(data[i], data[i + 1], data[i + 2]);
          brightest = Math.max(brightest, (light * data[i + 3]) / 255);
        }
        // The line is a thin box, turned: its middle and length give its ends.
        const line = label.querySelector("i");
        const { a, b } = new DOMMatrix(getComputedStyle(line).transform);
        const length = line.offsetWidth;
        const part = e.partAt(label.dataset.roverPart);
        const end = [
          r.left - holder.left + parseFloat(line.style.left) + a * length,
          r.top - holder.top + parseFloat(line.style.top) + b * length,
        ];
        return {
          part: label.dataset.roverPart,
          brightest: Math.round(brightest),
          lineMisses: Math.hypot(end[0] - part[0], end[1] - part[1]),
          clear:
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.bottom <= holder.bottom &&
            (r.left >= words.right || r.top >= words.bottom),
        };
      });
  });
}
/** What the story shows: its chapter, picture and text. */
export function roverState(page) {
  return page.evaluate(() => {
    const e = document.querySelector(".rover-narrative").roverStory;
    const holder = e.holder.getBoundingClientRect();
    const [left, top, right, bottom] = e.box;
    const { x, y, w, h } = e.picture;
    const panel = e.panels[e.stage];
    const r = panel.getBoundingClientRect();
    // The rover is really on the canvas: count its solid pixels, on a small
    // copy. After a few reads of a canvas itself, Chrome draws it another way,
    // and roverPicture would differ.
    const copy = new OffscreenCanvas(200, 200).getContext("2d");
    copy.drawImage(e.canvas, 0, 0, 200, 200);
    const pixels = copy.getImageData(0, 0, 200, 200).data;
    let solid = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 200) solid++;
    return {
      progress: e.progress,
      stage: e.stage,
      picture: e.at,
      last: e.film.last,
      drawn: solid / (200 * 200) > 0.02,
      framed:
        x + left * w >= -1 &&
        x + right * w <= holder.width + 1 &&
        y + top * h >= -1 &&
        y + bottom * h <= holder.height + 1,
      opacity: Number(panel.style.opacity),
      textFits:
        r.left >= 0 && r.right <= innerWidth && r.bottom < holder.bottom,
      overflow: document.documentElement.scrollWidth > innerWidth,
      view: { ...e.view },
      inspection: e.inspectionEnabled,
    };
  });
}
/** Every pixel of the rover, to compare two moments. */
export const roverPicture = (page) =>
  page.evaluate(() =>
    document.querySelector(".rover-narrative").roverStory.canvas.toDataURL(),
  );

/** A point on screen that hits the rover, not text over it. */
export function roverHitPoint(page) {
  return page.evaluate(() => {
    const e = document.querySelector(".rover-narrative").roverStory;
    const r = e.holder.getBoundingClientRect();
    const s = e.slot;
    for (let y = s.top + 20; y < s.top + s.height - 20; y += 10)
      for (let x = s.left + 20; x < s.left + s.width - 20; x += 10) {
        const node = document.elementFromPoint(r.left + x, r.top + y);
        if (!e.overContent(node) && e.hit(r.left + x, r.top + y))
          return { x: r.left + x, y: r.top + y };
      }
    return null;
  });
}

/** Drag a finger across the page with the Chrome DevTools protocol. */
export async function touchDrag(page, from, dx, dy) {
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [from],
  });
  for (let i = 1; i <= 8; i++) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + (dx * i) / 8, y: from.y + (dy * i) / 8 }],
    });
    await page.waitForTimeout(16);
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(200);
}
