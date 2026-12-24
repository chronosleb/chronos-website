// Playwright: browser tests (e2e) and visual tests (visual-baseline, visual).
// Run them with `npm run test:e2e` and `npm run test:visual`.
import fs from "node:fs";
import { defineConfig } from "@playwright/test";
import { ROUTING, SITE_DIR } from "./tests/site.js";

// Ports can be changed to run two test sessions side by side.
const SITE_PORT = Number(process.env.SITE_PORT || 4173);
const BASELINE_PORT = Number(process.env.BASELINE_PORT || 4174);
const ESHARA_PORT = Number(process.env.ESHARA_PORT || 4176);
const SITE = `http://127.0.0.1:${SITE_PORT}`;
const BASELINE = `http://127.0.0.1:${BASELINE_PORT}`;
const ESHARA = `http://127.0.0.1:${ESHARA_PORT}`;

// Set by scripts/test-visual.mjs, after scripts/prepare-baseline.mjs.
const visual = process.env.CHRONOS_VISUAL === "1";
const baseline = visual
  ? JSON.parse(fs.readFileSync(".cache/ui-baseline/current.json", "utf8"))
  : null;

// Rendering that is the same on every run of a machine: software WebGL
// (SwiftShader), every raster finished before a frame is drawn, images decoded
// before they're drawn, and grayscale text.
const launchOptions = {
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--run-all-compositor-stages-before-draw",
    "--disable-checker-imaging",
    "--disable-threaded-animation",
    "--disable-threaded-scrolling",
    "--disable-partial-raster",
    "--disable-lcd-text",
    "--disable-gpu-rasterization",
    "--font-render-hinting=none",
  ],
};

// How many browsers run at once: Playwright's default (half the processor's
// threads), or E2E_WORKERS (a number, or a percentage like "25%"). Only the
// e2e lane uses them all: the 3D runs one test at a time (projects, below).
const workersEnv = process.env.E2E_WORKERS;
const workers = /^\d+$/.test(workersEnv ?? "")
  ? Number(workersEnv)
  : workersEnv;

// The browser tests run in two lanes (tests/e2e/helpers.js says how to choose):
// - e2e: tests without the @webgl tag, in parallel, with WebGL turned off, so
//   they never wait for a slow software renderer.
// - e2e-webgl: tests tagged @webgl, one at a time, so each 3D page has the
//   processor to itself, with timeouts that allow for drawing on it.
// Two browsers drawing WebGL at once is what made the 3D tests time out on CI
// and on small laptops; this keeps it from happening, however many 3D tests
// there are.
const WEBGL = /@webgl/;
const e2e = { testDir: "tests/e2e", fullyParallel: true };

export default defineConfig({
  workers,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  // No retries: with the 3D one test at a time, a test that fails is a real
  // failure, not two browsers starving each other.
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  snapshotPathTemplate: ".cache/visual/expected/{arg}{ext}",
  use: {
    browserName: "chromium",
    // Playwright's own Chromium by default. PLAYWRIGHT_CHANNEL=chrome uses the
    // installed Google Chrome instead (no download).
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "e2e",
      ...e2e,
      grepInvert: WEBGL,
      use: {
        baseURL: SITE,
        launchOptions: {
          args: [...launchOptions.args, "--disable-webgl", "--disable-webgl2"],
        },
      },
      metadata: { routing: ROUTING, webgl: false },
    },
    {
      name: "e2e-webgl",
      ...e2e,
      grep: WEBGL,
      workers: 1,
      timeout: 120_000,
      expect: { timeout: 30_000 },
      use: { baseURL: SITE },
      metadata: { routing: ROUTING, webgl: true },
    },
    // E-Shara's own site (eshara/), built with `npm run eshara:build`.
    {
      name: "eshara",
      testDir: "tests/eshara",
      fullyParallel: true,
      use: { baseURL: ESHARA },
    },
    {
      name: "visual-baseline",
      testDir: "tests/visual",
      use: { baseURL: BASELINE },
      metadata: { routing: baseline?.routing },
    },
    {
      name: "visual",
      testDir: "tests/visual",
      use: { baseURL: SITE },
      metadata: { routing: ROUTING },
    },
  ],
  webServer: [
    {
      command: `node scripts/serve.mjs "${SITE_DIR}" --port ${SITE_PORT}`,
      url: `${SITE}/`,
      reuseExistingServer: false,
    },
    ...(baseline
      ? [
          {
            command: `node scripts/serve.mjs "${baseline.dir}" --port ${BASELINE_PORT}`,
            url: `${BASELINE}/`,
            reuseExistingServer: false,
          },
        ]
      : [
          {
            command: `node scripts/serve.mjs dist-eshara --port ${ESHARA_PORT}`,
            url: `${ESHARA}/`,
            reuseExistingServer: false,
          },
        ]),
  ],
});
