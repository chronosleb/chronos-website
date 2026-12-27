// What the homepage and the pages under it share: the film's titles, the words
// for the machines, the team with its links, the ticker, and which homepage
// section a page belongs to.
import { chapters } from "./journey.js";
import { people, personalSites } from "./people.js";
import { PROFILES as CHRONOS_PROFILES } from "./identity.js";

/**
 * The homepage's own sections. Their # links stay on the page; the old
 * addresses of the same name (/#programs, /#contact) no longer redirect.
 */
export const HOME_SECTIONS = [
  "film",
  "story",
  "lab",
  "programs",
  "products",
  "people",
  "time",
  "updates",
  "contact",
];

/** "A COUNTRY THAT", "EXPORTS ITS", "FUTURE." → "A country that exports its future." */
export function sentenceCase(lines) {
  return lines
    .join(" ")
    .toLowerCase()
    .replace(
      /(^|[.?!]\s+)([a-z])/g,
      (_, before, letter) => before + letter.toUpperCase(),
    );
}

/**
 * The film's five chapters, in the words the live site uses. A title ends
 * without a full stop; a question keeps its mark.
 */
export const FILM = chapters.map((c, i) => ({
  n: `0${i + 1}`,
  name: c.name,
  title: sentenceCase(c.title).replace(/\.$/, ""),
  copy: c.copy,
  alt: c.alt,
}));

/**
 * What each exhibit shows, for a screen reader, where it stands on its own
 * (Exhibit.astro): the words the old pages gave them.
 * @type {Record<string, string>}
 */
export const EXHIBIT_LABELS = {
  rover:
    "Rendering of the rover students build in the Pre-University Program: a 3D-printed black chassis on four geared motors and red-rimmed off-road wheels, an ultrasonic sensor on a servo at the front, a motor driver, and a battery box carrying the ESP32 controller.",
  network:
    "A map of engineering and computing fields: computer science, cybersecurity, networks, software engineering, AI and data, electronics, mechanical design, architecture, robotics, and product development.",
  glove:
    "Rendering of E-Shara, the glove that translates Lebanese Sign Language: a black knit glove with a flex sensor along each finger, a motion sensor on the back of the hand, and a wrist unit whose display shows the translation.",
  workspace:
    "Digital engineering concept: a physical display showing independent business software development beside a working twin-rail lead-screw positioning assembly.",
  software:
    "Rendering of a laptop and a phone: code on the laptop's screen turns into the orders board it makes, while the phone counts the pieces of one order as they're finished.",
  mechanism:
    "Rendering of a planetary gearbox coming together on its motor: a red carrier holds three brass planet gears inside a steel ring gear, between machined housings.",
  robot:
    "Rendering of a small robot arm placing a processor on a red Chronos controller board, whose lights then come on.",
  print:
    "Rendering of a 3D printer building a red herringbone gear layer by layer, its infill showing.",
  lab: "A cutaway scale model of what the lab has: three 3D printers, seven soldering stations with their lamps, a table with a rover on it, a desk for design and programming, and a wall of tools.",
  line: "Rendering of a small bottling line: a capping station presses the lids on bottles of olive oil as they pass.",
};

/**
 * Each person's public profiles on the People section, once they agree to be
 * linked: { github, linkedin } by name. A person's own site and the profiles
 * in personalSites (people.js) are shown too.
 * @type {Record<string, { github?: string, linkedin?: string }>}
 */
const PROFILES = {
  "Razan Hmede": {
    linkedin: "https://www.linkedin.com/in/razan-hmede-81ba202a7/",
  },
  "Rami Kronbi": { github: "https://github.com/Kronbii" },
  "Mohammad El Hajj Hassan": {
    linkedin: "https://www.linkedin.com/in/mohamed-haj-hasan-908450189/",
  },
  "Hawraa AlHellani": {
    linkedin: "https://www.linkedin.com/in/hawraa-hellani/",
  },
  "Raghad Hmede": {
    linkedin: "https://www.linkedin.com/in/raghad-hmede-854246271/",
  },
  "Najib Kheireddine": {
    linkedin: "https://www.linkedin.com/in/najib-kheireddine-05a369115/",
  },
};

/** "Mohammad El Hajj Hassan" → "mohammad-el-hajj-hassan", a portrait's file name. */
export function slugOf(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * The team, as the People section shows it: name, their title (people.js),
 * and their links (own site, LinkedIn, GitHub) where
 * there are any. A link
 * is [label, href], or [label, href, its name] when its name isn't "<person>
 * on <label>": everyone without a GitHub of their own links to Chronos's.
 */
/**
 * Whether a profile URL is on a site (or one of its subdomains), by its host,
 * not by where the name appears in the URL.
 * @param {string} site e.g. "linkedin.com"
 */
const onSite = (site) => (/** @type {string} */ url) => {
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  return host === site || host.endsWith(`.${site}`);
};

/** Chronos's own GitHub (identity.js), for the people without one given. */
const ORG_GITHUB =
  CHRONOS_PROFILES.find(([site]) => site === "GitHub")?.[1] ?? "";

export const TEAM = people.map(([name, title]) => {
  const site = personalSites[name];
  const given = PROFILES[name] ?? {};
  const linkedin =
    given.linkedin ?? site?.profiles.find(onSite("linkedin.com"));
  const github = given.github ?? site?.profiles.find(onSite("github.com"));
  // Until a person's own GitHub is given, Chronos's (Rami, 2026-12-14), named
  // for what it is.
  const githubLink = github
    ? ["GitHub", github]
    : ["GitHub", ORG_GITHUB, "Chronos on GitHub"];
  return {
    name,
    slug: slugOf(name),
    title,
    links: [
      ...(site ? [["Website", site.url]] : []),
      ...(linkedin ? [["LinkedIn", linkedin]] : []),
      githubLink,
    ],
  };
});

const COUNTS =
  "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve".split(
    " ",
  );

/** "Eight engineers and software developers": the team's size, in words. */
export const TEAM_LINE = `${COUNTS[TEAM.length] ?? TEAM.length} engineers and software developers`;

/** The red ticker under the film. */
export const TICKER = [
  "Pre-University Program for grades 11–12",
  "Applied Skills Training for students and graduates",
  "Bring your university project",
  "Engineering services for businesses",
  "In the lab now: E-Shara, the sign language glove",
  "Made in Lebanon",
];

/**
 * The homepage section each of the other pages belongs to, by its route's
 * navigation item (routes.js): where its back link and the navbar lead.
 */
const SECTION_BY_NAV = {
  programs: { id: "programs", label: "Programs" },
  projects: { id: "products", label: "Products" },
  services: { id: "lab", label: "The lab" },
  about: { id: "people", label: "People" },
  updates: { id: "updates", label: "Updates" },
};

/** A page's homepage section: { id, label }; the top of the homepage if none. */
export const sectionOf = (route) =>
  SECTION_BY_NAV[route?.nav] ?? { id: "film", label: "Home" };
