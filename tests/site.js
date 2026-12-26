// The site under test: where its built files are and how routes are addressed.
// Tests import this instead of hard-coding URLs. The pages themselves are
// listed once, in src/data/routes.js.
import { ROUTES } from "../src/data/routes.js";

export { ROUTES };

/** Folder that holds the site, ready to serve. */
export const SITE_DIR = "dist";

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
