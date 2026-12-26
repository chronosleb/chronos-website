// Deterministic screenshots, so two runs of the same site match pixel for
// pixel:
// - the page's clock is frozen and only moves when we say so, so the 3D
//   exhibits are in exactly the same state on every run;
// - every element counts as on screen (IntersectionObserver), so each exhibit
//   renders every frame and every block is revealed, whatever the scroll
//   position and however fast the machine is;
// - we wait after scrolling, because Chrome first redraws scaled images at a
//   lower quality;
// - the film-grain overlay (.grain), on baselines from before it was
//   removed, is hidden. Chrome blends its SVG noise over the 3D canvases
//   slightly differently from one capture to the next;
// - while a full-page screenshot is taken, the page doesn't see resize events.
//   Chrome fires some during the capture, and an exhibit that resizes its
//   canvas then would show up blank;
// - requests to Google Fonts get fixed copies of the two font files the site
//   uses (tests/visual/fonts/, byte-identical to what Google usually serves).
//   Google sometimes serves a slightly different file, which changes the text,
//   and the tests shouldn't depend on the network.
// None of this changes the site; it only takes timing out of the picture.
import fs from "node:fs";

const START = new Date("2026-01-01T12:00:00Z");
const SETTLE_MS = 600;

function everythingOnScreen() {
  window.IntersectionObserver = class {
    #callback;
    #targets = new Set();
    constructor(callback) {
      this.#callback = callback;
    }
    observe(target) {
      this.#targets.add(target);
      queueMicrotask(() => {
        if (!this.#targets.has(target)) return;
        const rect = target.getBoundingClientRect();
        this.#callback(
          [
            {
              target,
              isIntersecting: true,
              intersectionRatio: 1,
              boundingClientRect: rect,
              intersectionRect: rect,
              rootBounds: null,
              time: performance.now(),
            },
          ],
          this,
        );
      });
    }
    unobserve(target) {
      this.#targets.delete(target);
    }
    disconnect() {
      this.#targets.clear();
    }
    takeRecords() {
      return [];
    }
  };
}

function holdResizesDuringCapture() {
  window.__holdResizes = false;
  const held = () => window.__holdResizes;
  const NativeResizeObserver = window.ResizeObserver;
  window.ResizeObserver = class extends NativeResizeObserver {
    constructor(callback) {
      super((entries, observer) => held() || callback(entries, observer));
    }
  };
  const wrapped = new WeakMap();
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const watched = (target, type) =>
    (target === window && type === "resize") ||
    (target instanceof MediaQueryList && type === "change");
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (watched(this, type) && typeof listener === "function") {
      if (!wrapped.has(listener))
        wrapped.set(listener, function (event) {
          return held() ? undefined : listener.call(this, event);
        });
      return add.call(this, type, wrapped.get(listener), options);
    }
    return add.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (
    type,
    listener,
    options,
  ) {
    return remove.call(this, type, wrapped.get(listener) ?? listener, options);
  };
}

function hideGrain() {
  // Through the element's style, not a <style> tag: the site's
  // Content-Security-Policy blocks inline stylesheets.
  document.addEventListener("DOMContentLoaded", () =>
    document
      .querySelector(".grain")
      ?.style.setProperty("visibility", "hidden", "important"),
  );
}

/** The canvases on the page. */
export const canvases = (page) => page.locator("canvas");

/**
 * Screenshots that the capture itself can't disturb: the page with its
 * canvases masked (compared exactly), and each canvas on its own (compared
 * with a small tolerance, because software WebGL leaves a few stray pixels
 * that differ from run to run).
 */
async function shots(page, { fullPage }) {
  await page.evaluate(() => (window.__holdResizes = true));
  const options = { animations: "disabled", caret: "hide" };
  const page_ = await page.screenshot({
    ...options,
    fullPage,
    mask: [canvases(page)],
    maskColor: "#ff00ff",
  });
  const scenes = [];
  for (const canvas of await canvases(page).all())
    if (await canvas.isVisible()) scenes.push(await canvas.screenshot(options));
  return { page: page_, scenes };
}

// The site's Google Fonts, as Google's CSS declares them.
const GSTATIC = "https://fonts.gstatic.com/s";
const FONT_FILES = {
  [`${GSTATIC}/spacegrotesk/v22/V8mDoQDjQSkFtoMM3T6r8E7mPbF4Cw.woff2`]:
    "space-grotesk-latin.woff2",
  [`${GSTATIC}/dmmono/v16/aFTU7PB1QTsUX8KYthqQBA.woff2`]:
    "dm-mono-400-latin.woff2",
};
const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const face = (family, weight, url) =>
  `@font-face { font-family: '${family}'; font-style: normal; font-weight: ${weight}; font-display: swap; src: url(${url}) format('woff2'); unicode-range: ${LATIN}; }`;
const [spaceGrotesk, dmMono] = Object.keys(FONT_FILES);
const GOOGLE_CSS = [
  ...[400, 500, 600, 700].map((w) => face("Space Grotesk", w, spaceGrotesk)),
  face("DM Mono", 400, dmMono),
].join("\n");

async function pinGoogleFonts(page) {
  await page.route(/^https:\/\/fonts\.googleapis\.com\//, (route) =>
    route.fulfill({
      contentType: "text/css; charset=utf-8",
      headers: { "access-control-allow-origin": "*" },
      body: GOOGLE_CSS,
    }),
  );
  await page.route(/^https:\/\/fonts\.gstatic\.com\//, (route) => {
    const file = FONT_FILES[route.request().url()];
    if (!file) return route.abort();
    return route.fulfill({
      contentType: "font/woff2",
      headers: { "access-control-allow-origin": "*" },
      body: fs.readFileSync(new URL(`./fonts/${file}`, import.meta.url)),
    });
  });
}

/** Open a page with a frozen clock and wait for fonts, images and layout. */
export async function open(page, url) {
  await pinGoogleFonts(page);
  await page.addInitScript(everythingOnScreen);
  await page.addInitScript(holdResizesDuringCapture);
  await page.addInitScript(hideGrain);
  await page.clock.install({ time: START });
  await page.clock.pauseAt(new Date(START.getTime() + 1000));
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => {})),
    );
  });
  // Exhibits may load their code after the page: wait until each has a canvas.
  await page.waitForFunction(() =>
    [
      ...document.querySelectorAll("#hero-canvas, #space-visual, [data-scene]"),
    ].every((el) => el.querySelector("canvas, .webgl-message")),
  );
  await page.waitForTimeout(200); // resize observers
}

/** Wait for the rover story's pictures, moving the clock in small steps. */
export async function roverLoaded(page) {
  for (let i = 0; i < 600; i++) {
    const loaded = await page.evaluate(
      () => document.querySelector(".rover-narrative")?.roverStory?.loaded,
    );
    if (loaded) return;
    await page.clock.runFor(100);
    await page.waitForTimeout(50);
  }
  throw new Error("The rover's pictures didn't load.");
}

/** A full-page screenshot with every exhibit rendered and every block revealed. */
export async function capturePage(page, url, { rover = false } = {}) {
  await open(page, url);
  if (rover) await roverLoaded(page);
  await page.clock.runFor(3000);
  await page.waitForTimeout(SETTLE_MS);
  return shots(page, { fullPage: true });
}

/** Screenshots of the rover story at the given scroll progress values. */
export async function captureRover(page, url, progress) {
  await open(page, url);
  await roverLoaded(page);
  const captured = [];
  for (const p of progress) {
    await page.evaluate((p) => {
      const e = document.querySelector(".rover-narrative").roverStory;
      const top =
        scrollY + e.section.getBoundingClientRect().top - e.top + e.travel * p;
      window.scrollTo({ top, behavior: "instant" });
    }, p);
    await page.waitForTimeout(150);
    await page.clock.runFor(500);
    await page.waitForTimeout(SETTLE_MS);
    captured.push([p, await shots(page, { fullPage: false })]);
    await page.evaluate(() => (window.__holdResizes = false));
  }
  return captured;
}
