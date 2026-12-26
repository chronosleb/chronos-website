// Lighthouse CI on mobile (throttled like a mid-range phone). Fails the check
// when a page falls under the plan's budgets (refactor plan, section 8):
// performance 90+ (70+ on pages with films), accessibility, best practices and
// SEO 95+, and layout shift (CLS) 0.05 or less. File sizes are checked by
// scripts/check-budgets.mjs.
// The port can be changed to run two checks side by side, like SITE_PORT and
// BASELINE_PORT in playwright.config.js.
const PORT = Number(process.env.LHCI_PORT || 4175);
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES_WITH_FILMS = ["/", "/programs/", "/programs/pre-university/"];
const PAGES = ["/programs/product-development/", "/about/"];

const common = {
  "categories:accessibility": ["error", { minScore: 0.95 }],
  "categories:best-practices": ["error", { minScore: 0.95 }],
  "categories:seo": ["error", { minScore: 0.95 }],
  "cumulative-layout-shift": ["error", { maxNumericValue: 0.05 }],
};
// A pattern that matches exactly these addresses: every character with a
// special meaning in regular expressions is escaped.
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const exact = (paths) => `^${escape(BASE)}(${paths.map(escape).join("|")})$`;

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/serve.mjs dist --port ${PORT}`,
      startServerReadyPattern: "Serving",
      url: [...PAGES_WITH_FILMS, ...PAGES].map((p) => BASE + p),
      numberOfRuns: 1,
      settings: {
        chromeFlags: "--headless=new --no-sandbox",
        formFactor: "mobile",
      },
    },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: exact(PAGES),
          assertions: {
            ...common,
            "categories:performance": ["error", { minScore: 0.9 }],
          },
        },
        {
          matchingUrlPattern: exact(PAGES_WITH_FILMS),
          assertions: {
            ...common,
            "categories:performance": ["error", { minScore: 0.7 }],
          },
        },
      ],
    },
    // Reports stay on this machine (or in the CI run's artifacts).
    upload: { target: "filesystem", outputDir: ".lighthouseci/reports" },
  },
};
