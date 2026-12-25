// The site under test: where its built files are and how routes are addressed.
// Tests import this instead of hard-coding URLs. The pages themselves are
// listed once, in src/data/routes.js.
import fs from "node:fs";
import path from "node:path";
import { ROUTES } from "../src/data/routes.js";

export { ROUTES };

/** Folder that holds the site, ready to serve. */
export const SITE_DIR = "dist";

/**
 * Markup that only a page with 3D has. scripts/check-budgets.mjs uses it too.
 * The homepage journey and the exhibits (Programs, Projects, E-Shara,
 * The space) aren't in it: they are pre-rendered films, drawn as pictures,
 * with no WebGL.
 */
export const HAS_3D = /rover-narrative/;

/** Whether the built page draws 3D (WebGL), by its name or "404". */
export function pageHas3D(name) {
  const file = name === "404" ? "404.html" : `${route(name).path}index.html`;
  return HAS_3D.test(fs.readFileSync(path.join(SITE_DIR, file), "utf8"));
}

/** "path" (`/programs/`) for this site; the approved UI may use "hash" (`/#programs`). */
export const ROUTING = "path";

export const route = (name) => {
  const found = ROUTES.find((r) => r.name === name);
  if (!found) throw new Error(`Unknown route: ${name}`);
  return found;
};

/** The URL path of a page, for the given routing style. */
export const urlFor = (name, routing = ROUTING) =>
  routing === "hash" ? `/#${route(name).hash}` : route(name).path;

/** The href that links to a page, as it appears in the markup. */
export const hrefFor = (name, routing = ROUTING) =>
  routing === "hash" ? `#${route(name).hash}` : route(name).path;
