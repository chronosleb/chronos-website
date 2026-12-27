# Four-program website organization

> Since 27 December 2026 every page stands on one level: 01 is
> `/high-school-program/`, 02 `/university-bootcamps/`, 03 `/incubation/`, and 04
> is part of `/services/`. The addresses below redirect there
> (`public/_redirects`).

The current website structure supersedes the historical five-program brief.
It comes from the restructuring brief supplied by Chronos (Raghad's PR #27):

| Program | Page                             | What it is                                                                                       |
| ------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| 01      | `/programs/pre-university/`      | Pre-University Program, unchanged                                                                |
| 02      | `/programs/applied-skills/`      | Applied Skills Training, unchanged                                                               |
| 03      | `/programs/product-development/` | Product Development: University Project Incubation and Development of New Productive Enterprises |
| 04      | `/programs/consulting/`          | Consulting and Engineering Services                                                              |

The old program 03 (University Project Incubation) and 04 (Product
Development and Enterprise Support) are now the two streams of Product
Development. The old 05 (Consulting) is now 04.

## Old links

Old `#` addresses still work: the home page sends them to the new pages
(`src/data/routes.js`, `ROUTES` and `OLD_HASHES`).

- `#programs/05` opens consulting (`/programs/consulting/`).
- `#programs/product-development` and
  `#programs/product-development-and-enterprise-support` open Product
  Development.
- `#programs/03` opens Product Development, where the student-initiated
  stream is first and reachable from its two-path navigation.
- `#programs/04` is ambiguous: it used to mean Product Development and
  Enterprise Support, and now means consulting. Nothing can tell which one an
  outside link meant, so it opens the consulting page, which shows a note
  that links the former program to Product Development. This avoids silently
  sending current consulting links to the wrong program.

Internal links are generated from the program data, so they always use the
new numbering.

The original official content documents and the Pre-University program
excerpt are historical sources and have not been rewritten.

## Project origin

University-Initiated Projects and Chronos-Initiated Projects are separate
categories (`projectOrigins` in `src/data/programs.js`). A record can be
placed in a category only when its origin is verified. The existing Sign
Language Project remains under **Origin awaiting verification**; neither the
project's name, its academic context nor the conceptual glove asset
establishes an origin. No projects or companies have been fabricated to
populate the two categories.

Future records should include name, description, verified origin, technical
disciplines, development stage, approved media, technical challenges and
production considerations. Public contact functionality remains a copy-only
inquiry form; no application, booking or message backend is implied.
