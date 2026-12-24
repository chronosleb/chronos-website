// Small helpers for the layout's markup, used when the site is built.

/**
 * Names with a hyphen, and one that Arabic would split, stay on one line. Only the page's text, never a tag.
 * @param {string} html
 */
export const unbroken = (html) =>
  html.replace(/>[^<]+/g, (text) =>
    text.replace(
      /E-Shara|E-S\.H\.A\.R\.A\.|Al-Nassar|Samer Saab Jr/g,
      '<span class="nb">$&</span>',
    ),
  );

/**
 * aria-current for a link: "page" when it leads to the page it is on.
 * @param {{ path: string }} page
 * @returns {(path: string) => "page" | undefined}
 */
export const current = (page) => (path) =>
  path === page.path ? "page" : undefined;
