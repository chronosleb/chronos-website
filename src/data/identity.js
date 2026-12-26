// Who Chronos is, in the words used word for word everywhere: the site's
// titles, descriptions, structured data and llms.txt, and every profile
// (LinkedIn, X, GitHub, Google). Search engines and AI assistants recognise
// an organisation by the same name and description appearing in many places,
// so these are written once, here. Lebanon comes first, Beirut only as the
// location (the owners' preference).
//
// To change them: edit this file, then run `npm run facts`, which copies them
// into docs/ENTITY-FACTS.md for the profiles (a test fails until it's run).
// The profiles outside the site are updated by hand; ENTITY-FACTS.md lists
// them.

/** The name, as written. Only the logo sets it in capitals. */
export const NAME = "Chronos";

/** Only for structured data, so a search for it still finds the site. */
export const ALTERNATE_NAME = "Chronos Lab";

/** What Chronos is, and what for (the tagline's two halves). */
export const KIND = "Lebanese engineering lab and startup incubator";
export const PURPOSE = "Accumulating time and effort into a productive society";

/** LinkedIn tagline, X bio's first line (at most 120 characters). */
export const TAGLINE = `${KIND}. ${PURPOSE}.`;

/** Bios, directory summaries, the home page's description (at most 160). */
export const ONE_LINE =
  "Chronos is a Lebanese engineering lab that incubates projects, startups and initiatives, accumulating time and effort into a productive society.";

/**
 * Google Business Profile, LinkedIn "About", Crunchbase, Kompass, llms.txt
 * (paragraphs; at most 750 characters in all, blank lines included).
 */
export const DESCRIPTION = [
  "Chronos is a Lebanese engineering lab and startup incubator in Beirut, with a social purpose: accumulating time and effort into a productive society. Lebanon does not lack talent; it lacks institutions that let expertise compound instead of leaving.",
  "Chronos incubates Lebanese projects, startups and initiatives that solve real problems, starting with Lebanon's, and develops products made in Lebanon for local and export markets. It helps students build their projects, from the Pre-University Program for grades 11–12 to university projects, trains graduates in applied skills, and offers engineering, software and 3D printing services.",
  "The lab is a working environment for electronics, design, fabrication and assembly.",
];

/** What Chronos does, in one sentence (Our story's "Chronos at a glance"). */
export const WORK =
  "Incubates Lebanese projects, startups and initiatives, helps students build their projects, trains graduates in applied skills, and offers engineering, software and 3D printing services.";

/**
 * When Chronos was founded (the owners, 2026-12-07). Our story shows it, so
 * structured data states it too (foundingDate, with the city as the
 * founding place).
 */
export const FOUNDED = "December 2026";
export const FOUNDING_DATE = "2026-12";

/**
 * When chronosleb.com first answered, to the second: 02:03:10 in Beirut on
 * 5 December 2026. The homepage's clock counts from here.
 */
export const LAUNCHED_AT = "2026-12-05T00:03:10Z";

/**
 * Public contact details (the owners, 2026-12-07). They show on the Contact
 * page and in the footer, so structured data may state them too.
 *
 * The street address is public since 2026-12-08 (the owners chose to show it
 * on Google Maps). It is written exactly as the Google Business Profile shows
 * it, a plus code and the street, so the name, address and phone match
 * everywhere. MAP opens Chronos's own entry on Google Maps (`cid` is the
 * entry's number; a search for the address opens Makdisi street instead,
 * about 170 m away). No opening hours yet.
 */
export const EMAIL = "team@chronosleb.com";
export const PHONE = "+961 71 170 226";
export const WHATSAPP = "https://wa.me/96171170226";
export const STREET = "VFWM+H44, Makdisi";
export const CITY = "Beirut";
export const COUNTRY = "Lebanon";
export const MAP = "https://www.google.com/maps?cid=13161749006173626947";

/**
 * The lab's position: the plus code VFWM+H44 (Beirut, 8G5Q) decoded to five
 * decimals, about a metre. It is the pin on Google Maps and 5index, so the
 * coordinates say nothing the address doesn't. Structured data gives them as
 * the lab's `geo`.
 */
export const GEO = { latitude: 33.89639, longitude: 35.48283 };

/**
 * How to visit the lab (the owners, 2026-12-09): The space and llms.txt say
 * it. No opening hours yet.
 */
export const VISITS = "Visits to the lab are by appointment";

/**
 * The legal form (the owners, 2026-12-09): in English, and as it is
 * registered in Lebanon. Public.
 */
export const LEGAL_FORM = "mutual society";
export const LEGAL_FORM_NATIVE = { text: "مؤسسة تعاضدية", lang: "ar" };

/**
 * The languages Chronos teaches and works in (the owners, 2026-12-09):
 * [BCP 47 code, name]. Structured data gives the codes (`knowsLanguage`).
 */
export const LANGUAGES = [
  ["en", "English"],
  ["ar", "Arabic"],
  ["fr", "French"],
];

/**
 * Chronos's own profiles, one URL each, written exactly like this everywhere:
 * the footer links them and structured data lists them (`sameAs`), which is
 * how search engines tie the site and the profiles to one organisation.
 * Facebook's address is the profile's number, which stays the same when it
 * gets a name of its own. A new one goes in docs/ENTITY-FACTS.md too.
 */
export const PROFILES = [
  ["LinkedIn", "https://www.linkedin.com/company/chronosleb/"],
  ["Instagram", "https://www.instagram.com/chronosleb/"],
  ["X", "https://x.com/chronosleb"],
  ["TikTok", "https://www.tiktok.com/@chronosleb"],
  ["Facebook", "https://www.facebook.com/profile.php?id=61597672170320"],
  ["GitHub", "https://github.com/chronosleb"],
  ["Google Maps", MAP],
];
export const X_HANDLE = "@chronosleb";

/**
 * Directory listings that describe Chronos, by the same name and words.
 * Structured data lists them with the profiles (`sameAs`); the footer links
 * only the profiles.
 */
export const LISTINGS = [
  ["Crunchbase", "https://www.crunchbase.com/organization/chronos-55f7"],
  ["F6S", "https://www.f6s.com/company/chronos-lab"],
];

/**
 * The fields Chronos works in, as the pages name them (programs, services,
 * the space). Structured data lists them (`knowsAbout`).
 */
export const FIELDS = [
  "Engineering",
  "Startup incubation",
  "Product development",
  "Prototyping",
  "Robotics",
  "Electronics",
  "Mechanical design",
  "Electrical engineering",
  "Software development",
  "3D printing",
  "Engineering education",
];
