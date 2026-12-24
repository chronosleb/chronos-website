// Stylelint: the standard config. Rules turned off here need a reason.
export default {
  extends: ["stylelint-config-standard"],
  ignoreFiles: [
    ".cache/**",
    ".claude/worktrees/**",
    "test-results/**",
    "playwright-report/**",

    "node_modules/**",
    "dist/**",
    "dist-eshara/**",
  ],
  rules: {
    // Keep `(max-width: 760px)`: the range form `(width <= 760px)` needs
    // Safari 16.4 or newer.
    "media-feature-range-notation": "prefix",
    // The stylesheets override earlier rules on purpose (22 places). Fixing
    // this means reordering rules, which can change the cascade: do it only
    // with the visual tests at zero difference.
    "no-descending-specificity": null,
    // Two rover selectors are declared twice; merging them changes the order
    // of the cascade. Same condition as above.
    "no-duplicate-selectors": null,
  },
};
