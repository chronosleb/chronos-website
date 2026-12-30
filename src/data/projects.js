// Chronos's projects, as structured data and llms.txt describe them. The
// pages say the same in their own words (projects/index.astro,
// projects/e-shara.astro); a test checks each project's summary is on its
// page. Only what the owners confirmed (2026-12-09, 2026-12-24): no results or
// figures until they are published. E-Shara's own facts are in eshara.js.
import {
  ENTITY_ID,
  LANGUAGE,
  LAU,
  NAME,
  OTHER_SPELLINGS,
  SITE,
  SUMMARY,
} from "./eshara.js";

export const PROJECTS = [
  {
    // The page that tells it (routes.js).
    route: "e-shara",
    name: NAME,
    // How else it is written, and its former name here (until 2026-12-24).
    otherNames: [...OTHER_SPELLINGS, "Sign Language Project"],
    // The project's own site, and the address both sites use for it.
    site: SITE,
    id: ENTITY_ID,
    // Word for word as the project's page opens.
    summary: SUMMARY,
    // What it is about, for search engines: the language it translates.
    about: LANGUAGE,
    // projectOrigins in programs.js: it came from a university capstone, which
    // one of its authors continues at Chronos (Rami, 2026-12-24).
    origin: "university",
    started: "2024",
    basedOn: LAU,
    // Rami, 2026-12-26: not a "working prototype" yet.
    status: "In development",
    // As the pages describe the glove (its exhibit: flex sensors along the
    // fingers, electronics at the wrist).
    keywords: [
      "sign language glove",
      "smart glove",
      "Lebanese Sign Language",
      "assistive technology",
      "flex sensors",
    ],
  },
];
