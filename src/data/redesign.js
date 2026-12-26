// The redesigned homepage (feature/redesign): what it shows, built from the
// site's own content (programs.js, journey.js, people.js, equipment.js). The
// few things that are new to the redesign are here: which render stands for
// each program, the three labelled parts of each render and the lines of the
// ticker.
import { CONFIDENTIAL, TERMS, WHERE } from "./engineering.js";
import { equipment } from "./equipment.js";
import {
  COLOURS,
  DELIVERY,
  DESIGN,
  FILES,
  MATERIALS,
  PRINTERS,
  STEPS,
  TIME,
  USES,
} from "./printing.js";
import { services } from "./services.js";
import { chapters } from "./journey.js";
import { people, personalSites } from "./people.js";
import { enterpriseProcess, programs } from "./programs.js";
import { programPage, url } from "./routes.js";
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
 * The stages the programs serve, in order, from school to industry: the
 * homepage's program posters mark where each one sits.
 */
export const PROGRAM_STAGES = ["School", "University", "Startup", "Industry"];

/**
 * The render that stands for each program (on its pages), the topic its
 * button picks, a page of its own to link to besides the program's (`also`:
 * a route name and its words), its stage (PROGRAM_STAGES), and which of its
 * texts (programs.js) says in a few words what it gives: its goal, or the
 * first sentence of its detail.
 * @type {Record<string, { exhibit: string, topic: string, stage: number,
 *   about: "goal" | "detail", also?: string[] }>}
 */
const PROGRAM_EXTRA = {
  "pre-university": {
    exhibit: "rover",
    topic: "Academic programs",
    stage: 0,
    about: "goal",
  },
  "applied-skills": {
    exhibit: "network",
    topic: "Academic programs",
    stage: 1,
    about: "goal",
  },
  "product-development": {
    exhibit: "glove",
    topic: "Product development",
    also: ["final-year-projects", "Final-year projects"],
    stage: 2,
    about: "goal",
  },
  consulting: {
    exhibit: "workspace",
    topic: "Business / technical services",
    stage: 3,
    about: "detail",
  },
};

/** "EXPLORE YOUR" → "Explore your". */
const capitalize = (/** @type {string} */ text) =>
  text.charAt(0) + text.slice(1).toLowerCase();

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

/** The programs, as the homepage's cards and posters show them. */
export const PROGRAMS = programs.map((p) => {
  const extra = PROGRAM_EXTRA[p.slug];
  const [lead, last] = p.exhibition.headline;
  return {
    // The poster: its verb, its line ("Explore your", "future"), its stage.
    verb: capitalize(p.exhibition.verb),
    line: [capitalize(lead), last.toLowerCase().replace(/\.$/, "")],
    stage: extra.stage,
    about: extra.about === "goal" ? p.goal : `${p.detail.split(". ")[0]}.`,
    n: p.n,
    slug: p.slug,
    title: p.title,
    audience: p.aud,
    summary: p.summary,
    also: extra.also ? { href: url(extra.also[0]), text: extra.also[1] } : null,
    signup: p.signup ?? null,
    subjects: p.subjects,
    exhibit: extra.exhibit,
    topic: extra.topic,
    page: programPage(p.n).path,
    facts: [
      ["Duration", p.duration],
      ["Schedule", p.schedule],
      ...(p.team ? [["Team", p.team]] : []),
    ],
  };
});

/**
 * From idea to company (the homepage's 08 Products): the five steps by which
 * a Chronos-initiated project moves toward a company (enterpriseProcess in
 * programs.js), a word for each, and a few words on it, from the enterprise
 * stream's own list (productStreams). E-Shara, the glove, is at step 03
 * (Product Development says the same), so the path is filled up to it.
 */
export const PATH = [
  {
    word: "Identify",
    text: "Identifying product opportunities, and assessing their technical and economic feasibility.",
  },
  {
    word: "Research",
    text: "Building a multidisciplinary team for the research and engineering.",
  },
  { word: "Prototype", text: "Designing and prototyping the product." },
  {
    word: "Assess",
    text: "Studying production processes and costs, and identifying potential markets.",
  },
  {
    word: "Found",
    text: "Preparing the product for manufacturing, and supporting a new company that makes it.",
  },
].map((s, i) => ({ ...s, step: enterpriseProcess[i], n: `0${i + 1}` }));

/** Where the glove, Chronos's first project, stands on PATH (0-based). */
export const PATH_AT = 2;

/**
 * 06 The lab, as a reel: each service (services.js), the exhibit film that
 * shows it being done (chronos-journey-blender/film/shots/exhibit_*.py), the
 * equipment it uses (equipment.js, by name) and its rail label. A count at
 * the start of an item ("7 soldering stations") becomes the panel's big
 * number.
 * @type {Record<string, { exhibit: string, short: string, kit: string[] }>}
 */
const SERVICE_EXTRA = {
  "Software development": {
    exhibit: "software",
    short: "Software",
    kit: ["Design & programming"],
  },
  "Mechanical design": {
    exhibit: "mechanism",
    short: "Mechanical",
    kit: ["Hand tools & mechanical assembly"],
  },
  "Electronics & robotics": {
    exhibit: "robot",
    short: "Electronics",
    kit: [
      "7 soldering stations",
      "Electronics tools & components",
      "Educational rovers",
    ],
  },
  "3D printing": {
    exhibit: "print",
    short: "3D printing",
    kit: ["3 Bambu Lab A1 Combo 3D printers"],
  },
  "Custom engineering": { exhibit: "line", short: "Custom", kit: [] },
  "Product development support": {
    exhibit: "glove",
    short: "Products",
    kit: [],
  },
};

const equipmentNames = new Set(equipment.map(([, item]) => item));

/** The six services, as the reel's panels show them. */
export const LAB = services.map(([name, note], i) => {
  const extra = SERVICE_EXTRA[name];
  if (!extra) throw new Error(`No render for the service "${name}"`);
  for (const item of extra.kit)
    if (!equipmentNames.has(item))
      throw new Error(`"${item}" isn't in equipment.js`);
  const counted = extra.kit
    .map((item) => item.match(/^(\d+)\s+(.+)$/))
    .find(Boolean);
  return {
    n: String(i + 1).padStart(2, "0"),
    name,
    note,
    ...extra,
    // Its place on the Services page (/services/#electronics-robotics), with
    // all its details, where its panel leads.
    id: slugOf(name),
    href: `${url("services")}#${slugOf(name)}`,
    stat: counted ? [counted[1], counted[2]] : null,
  };
});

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
/**
 * @typedef {{ label: string, chips?: string[], rows?: string[][],
 *   kit?: string[] }} Group
 * @typedef {{ title: string[], lead: string, groups: Group[],
 *   facts: string[][], steps: string[][], cta: string }} Details
 */

/**
 * A service's details on the Services page (ServiceTiles.astro), all in one
 * layout: a title, what it is, lists (Group), facts, steps and a way to
 * start. 3D printing has its own (printing.js); the others show the terms
 * every engineering job shares (engineering.js) until they have theirs.
 * @type {Record<string, Details>}
 */
const SERVICE_DETAILS = {
  "3d-printing": {
    title: ["3D printing in", "Beirut"],
    lead: `Prototypes, replacement parts, enclosures and models, for individuals, students, businesses and institutions: a first prototype, parts for a university or final-year project, a replacement for a broken or hard-to-find part, an enclosure for electronics, or a model. ${DESIGN}.`,
    groups: [
      { label: "What we print", chips: USES.map(([name]) => name) },
      {
        label: "Materials",
        rows: MATERIALS.map(([m, use]) => [m, `${use}.`]),
      },
    ],
    facts: [
      ["Materials", MATERIALS.map(([m]) => m).join(", ")],
      ["Colours", COLOURS],
      ["Files", FILES.join(", ")],
      ["Printers", PRINTERS],
      ["Your parts", DELIVERY],
      ["Time", TIME],
    ],
    steps: STEPS,
    cta: "Send a file",
  },
};

/** What every engineering job shares, for a service without its own facts. */
const SHARED_TERMS = [
  ["Each job", TERMS],
  ["Where", WHERE],
  ["Confidentiality", CONFIDENTIAL],
];

/**
 * The six services with their details, for the Services page's tiles.
 * @type {(typeof LAB[number] & Omit<Details, "steps"> & { steps: { step: string,
 *   what: string, n: string }[] })[]}
 */
export const SERVICES_IN_FULL = LAB.map((s) => {
  /** @type {Details} */
  const details = SERVICE_DETAILS[s.id] ?? {
    title: [s.name],
    lead: s.note,
    groups: [],
    facts: SHARED_TERMS,
    steps: [],
    cta: "Start with a brief",
  };
  return {
    ...s,
    ...details,
    groups: s.kit.length
      ? [...details.groups, { label: "In the lab", kit: s.kit }]
      : details.groups,
    steps: details.steps.map(([step, what], i) => ({
      step,
      what,
      n: String(i + 1).padStart(2, "0"),
    })),
  };
});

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
  services: { id: "lab", label: "What we build" },
  space: { id: "lab", label: "What we build" },
  about: { id: "people", label: "People" },
  updates: { id: "updates", label: "Updates" },
  contact: { id: "contact", label: "Contact" },
};

/** A page's homepage section: { id, label }; the top of the homepage if none. */
export const sectionOf = (route) =>
  SECTION_BY_NAV[route?.nav] ?? { id: "film", label: "Home" };
