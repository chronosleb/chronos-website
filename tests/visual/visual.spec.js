// The site must look exactly like the approved UI: every page at desktop and
// phone sizes, and the rover at three points of its story.
// Run with `npm run test:visual`, which prepares the approved UI first.
import { expect, test } from "@playwright/test";
import { ROUTES, urlFor } from "../site.js";
import { capturePage, captureRover } from "./capture.js";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
];

// Everything outside the 3D canvases: zero differing pixels, unless an
// approved encoding-only change sets VISUAL_MAX_DIFF_RATIO.
const ratio = Number(process.env.VISUAL_MAX_DIFF_RATIO || 0);
const exact =
  ratio > 0
    ? { threshold: 0, maxDiffPixelRatio: ratio }
    : { threshold: 0, maxDiffPixels: 0 };
// Each canvas: software WebGL leaves a few stray pixels that change from
// run to run (well under 1%). A real change to a scene moves far more.
const scene = { threshold: 0.2, maxDiffPixelRatio: 0.01 };

/** Compare the page and each of its canvases with the approved UI. */
function compare(name, { page, scenes }) {
  expect.soft(page).toMatchSnapshot(`${name}.png`, exact);
  scenes.forEach((shot, i) =>
    expect.soft(shot).toMatchSnapshot(`${name}-canvas-${i + 1}.png`, scene),
  );
  expect.soft(String(scenes.length)).toMatchSnapshot(`${name}-canvases.txt`);
}

for (const { name: size, width, height } of VIEWPORTS) {
  test.describe(size, () => {
    test.use({ viewport: { width, height } });

    for (const route of ROUTES) {
      test(route.name, async ({ page }, info) => {
        const url = urlFor(route.name, info.project.metadata.routing);
        compare(
          `${size}-${route.name}`,
          await capturePage(page, url, { rover: route.rover }),
        );
      });
    }

    test("rover story", async ({ page }, info) => {
      const url = urlFor("program-01", info.project.metadata.routing);
      for (const [p, shots] of await captureRover(page, url, [0, 0.53, 0.95]))
        compare(`${size}-rover-at-${p}`, shots);
    });
  });
}
