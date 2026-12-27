// Every page of the site: its URL, its name in the menus, the homepage section
// it belongs to (`nav`, redesign.js), and the old `#` address that redirects to
// it. The pages, the menus, the redirects and every test read this list.
//
// One level only (Rami, 2026-12-27): each page stands behind a card of the
// homepage, and nothing stands under a page. The addresses that went are in
// public/_redirects.
import { programs } from "./programs.js";
import { FILMS, filmPath } from "./updates.js";

const page = (name, path, label, extra = {}) => ({
  name,
  label,
  hash: name,
  path,
  nav: name,
  ...extra,
});

/** A page that tells one of the official programs (programs.js), by its number. */
const program = (n, path, label, nav = "programs") =>
  page(`program-${n}`, path, label, { hash: `programs/${n}`, nav, program: n });

export const ROUTES = [
  page("home", "/", "Home"),
  program("01", "/high-school-program/", "High school program"),
  // Applied Skills Training.
  program("02", "/university-bootcamps/", "University bootcamps"),
  page("final-year-projects", "/final-year-projects/", "Final-year projects", {
    nav: "programs",
  }),
  // With 3D printing, the lab itself, and what was Consulting (program 04).
  page("services", "/services/", "Services"),
  // Product Development.
  program("03", "/incubation/", "Incubation", "projects"),
  page("e-shara", "/e-shara/", "E-Shara", {
    hash: "projects/e-shara",
    nav: "projects",
  }),
  page("about", "/about/", "Our story"),
  // Our posts as cards, and the films about Chronos, each on its own page
  // (updates.js).
  page("updates", "/updates/", "Updates"),
  ...FILMS.map(({ slug, title }) =>
    page(`film-${slug}`, filmPath(slug), title, {
      hash: `updates/${slug}`,
      nav: "updates",
      film: slug,
    }),
  ),
  // Our work, made for Rami's INJAZ application (2026-12-16) with the projects
  // he kept (2026-12-17). Out of search until he says it can be indexed, and in
  // no menu.
  page("work", "/work/", "Our work", { nav: "projects", noindex: true }),
  // What the site and the team's tools collect (2026-12-19). Google asks for
  // it, on chronosleb.com, before the team's "Continue with Google" sign-in
  // can leave testing. It belongs to no navigation item; the footer links it.
  page("privacy", "/privacy/", "Privacy policy", { nav: "" }),
];

/** The pages behind the homepage's cards, in the homepage's order: the menus. */
export const MENU = [
  "program-01",
  "program-02",
  "final-year-projects",
  "services",
  "program-03",
  "e-shara",
  "about",
  "updates",
].map(route);

/**
 * Older `#` addresses that still lead somewhere, by the page they open. The
 * programs were renumbered from five to four (docs/content/
 * program-route-migration.md): the old 05 became 04, whose page is Services
 * now. The Sign Language Project became E-Shara (2026-12-24).
 */
export const OLD_HASHES = {
  "programs/04": "services",
  "programs/05": "services",
  "projects/sign-language": "e-shara",
  "programs/product-development": "program-03",
  "programs/product-development-and-enterprise-support": "program-03",
  projects: "program-03",
  space: "services",
};

/** A page by name ("about", "program-03", ...). */
export function route(name) {
  const found = ROUTES.find((r) => r.name === name);
  if (!found) throw new Error(`No page named ${name}`);
  return found;
}

/** The URL of a page by name. */
export const url = (name) => route(name).path;

/** The page that tells a program, by its number ("01" … "04"). */
export const programPage = (n) =>
  programs.some((p) => p.n === n) && n === "04"
    ? route("services")
    : route(`program-${n}`);
