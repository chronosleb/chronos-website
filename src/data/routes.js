// Every page of the site: its URL, the navigation item it belongs to, and the
// old `#` address that redirects to it. The pages, the navigation, the
// redirects and every test read this list.
import { programs } from "./programs.js";
import { FILMS, filmPath } from "./updates.js";

/** The program whose page is the scroll-driven rover story. */
export const ROVER_PROGRAM = "01";

const page = (name, path, extra = {}) => ({
  name,
  hash: name,
  path,
  nav: name,
  ...extra,
});

export const ROUTES = [
  page("home", "/"),
  page("programs", "/programs/"),
  ...programs.map((p) => ({
    name: `program-${p.n}`,
    hash: `programs/${p.n}`,
    path: `/programs/${p.slug}/`,
    nav: "programs",
    program: p.n,
    ...(p.n === ROVER_PROGRAM ? { rover: true } : {}),
  })),
  // Product Development's university stream, by the name students search.
  page("final-year-projects", "/final-year-projects/", { nav: "programs" }),
  page("projects", "/projects/"),
  page("e-shara", "/projects/e-shara/", {
    hash: "projects/e-shara",
    nav: "projects",
  }),
  // Our work, made for Rami's INJAZ application (2026-12-16) with the projects
  // he kept (2026-12-17). Out of search until he says it can be indexed.
  page("work", "/work/", { nav: "projects", noindex: true }),
  page("space", "/space/"),
  page("services", "/services/"),
  page("about", "/about/"),
  page("contact", "/contact/"),
  // Our posts as cards, and the films about Chronos, each on its own page
  // (updates.js). They belong to no navigation item; the footer links Updates.
  page("updates", "/updates/", { nav: "" }),
  ...FILMS.map(({ slug }) =>
    page(`film-${slug}`, filmPath(slug), {
      hash: `updates/${slug}`,
      nav: "",
      film: slug,
    }),
  ),
  // What the site and the team's tools collect (2026-12-19). Google asks for
  // it, on chronosleb.com, before the team's "Continue with Google" sign-in
  // can leave testing. It belongs to no navigation item; the footer links it.
  page("privacy", "/privacy/", { nav: "" }),
  // What isn't ready yet. It belongs to no navigation item, and it stays out
  // of search (noindex, not in the sitemap): a list of what Chronos doesn't
  // have yet isn't what search engines and AI assistants should lead with.
  page("coming-soon", "/coming-soon/", { nav: "", noindex: true }),
];

/**
 * Older `#` addresses that still lead somewhere, by the page they open. The
 * programs were renumbered from five to four (docs/content/
 * program-route-migration.md): the old 05 is now 04, and the old 04's
 * program is part of 03. `#programs/04` itself opens the new 04, which says
 * where the old one went. The Sign Language Project became E-Shara
 * (2026-12-24); its old address redirects too (public/_redirects).
 */
export const OLD_HASHES = {
  "programs/05": "program-04",
  "projects/sign-language": "e-shara",
  "programs/product-development": "program-03",
  "programs/product-development-and-enterprise-support": "program-03",
};

/** A page by name ("about", "program-03", ...). */
export function route(name) {
  const found = ROUTES.find((r) => r.name === name);
  if (!found) throw new Error(`No page named ${name}`);
  return found;
}

/** The URL of a page by name. */
export const url = (name) => route(name).path;

/** The page of a program, by its number ("01" … "04"). */
export const programPage = (n) => route(`program-${n}`);
