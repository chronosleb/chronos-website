// ESLint: the recommended rules, with browser globals for site code and Node
// globals for tests, scripts and config files.
import js from "@eslint/js";
import globals from "globals";
import astro from "eslint-plugin-astro";

export default [
  {
    ignores: [
      // Local QA scripts, archived backups and development artifacts (.gitignore).
      ".qa/**",
      ".cache/",
      ".claude/worktrees/",
      "test-results/",
      "playwright-report/",
      ".lighthouseci/",

      "node_modules/",
      "dist/",
      "dist-eshara/",
      "**/.astro/",
      // Blender projects: generators, verifiers and their own preview tooling.
      "*-blender/",
    ],
  },
  js.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: [
      "**/tests/**",
      "*.config.js",
      "*.config.mjs",
      "scripts/**",
      // Endpoints such as robots.txt.js run at build time, in Node.
      "**/src/pages/**/*.js",
      "eshara/*.mjs",
    ],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["**/*.cjs"],
    // Browser tests: Node code that also runs callbacks in the page.
    languageOptions: {
      sourceType: "commonjs",
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
