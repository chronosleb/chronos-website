// The words of the homepage's sections, as Rami chose them (26 and 27 December
// 2026). Facts come from the site's own data; nothing here says more than they do.
import {
  CITY,
  EMAIL,
  LAUNCHED_AT,
  MAP,
  PHONE,
  PROFILES,
  STREET,
  WHATSAPP,
} from "./identity.js";
import { programs } from "./programs.js";
import { FILM, LAB, TEAM_LINE } from "./redesign.js";
import { url } from "./routes.js";

/** The opening: a word to read, then its line (the film's own titles). */
export const OPENING = [
  ["Leave", FILM[0].title],
  ["Buy", FILM[1].title],
  ["Stay", FILM[2].title],
  ["Build", FILM[4].title],
];

const SERVICES = "Business / technical services";
const NAMES = ["Software", "Mechanics", "Electronics", "3D printing"];
/** @type {Record<string, string>} */
const NOTES = {
  print: "Prototypes, spare parts and enclosures, on three printers.",
  robot:
    "Circuits, PCBs, firmware, sensors and robots, on seven soldering stations.",
};

/**
 * What the lab builds, in five parts: four services, then automation and
 * products together, as product incubation (Rami: "because that's what we
 * really do. We incubate startups and products and ideas").
 */
export const LAB_PARTS = [
  ...LAB.slice(0, 4).map((service, i) => ({
    name: NAMES[i],
    words: [NAMES[i]],
    exhibit: service.exhibit,
    note: NOTES[service.exhibit] ?? service.note,
    ask: "Bring us a project",
    topic: SERVICES,
    more: [
      `More on ${i === 3 ? NAMES[i] : NAMES[i].toLowerCase()}`,
      service.href,
    ],
  })),
  {
    name: "Product incubation",
    words: ["Product", "incubation"],
    exhibit: "glove",
    note: "We incubate ideas, products and startups: from the first drawing to a working prototype, and on to production.",
    ask: "Bring us your idea",
    topic: "Product development",
    more: ["How it works", url("program-03")],
  },
];

/**
 * The three ways in for students (Rami: "the aim of this section is to show
 * that we have 3 directions"). The bootcamps are Applied Skills Training.
 * `ends`: from the day after, `when` gives way to `after`.
 */
export const STUDENT_PROGRAMS = [
  {
    name: ["High school", "program"],
    line: "Try engineering before you choose a major.",
    who: "Grades 11 and 12",
    when: "27 December to 17 January, $200",
    ends: programs[0].ends,
    after: "Ask us about the next group",
    link: ["See the program", url("program-01")],
  },
  {
    name: ["University", "bootcamps"],
    line: "Learn the practical skills that your courses leave out.",
    who: "Students and recent graduates",
    when: "From early 2027",
    link: ["See the bootcamps", url("program-02")],
  },
  {
    name: ["Final-year", "projects"],
    line: "We help you build yours, with our engineers and our lab.",
    who: "Any university in Lebanon",
    when: "Open now",
    link: ["See how we help", url("final-year-projects")],
  },
];

export const INCUBATE =
  "We incubate your idea or your project, with our engineers and our lab.";

export const PEOPLE_LINE = `${TEAM_LINE}.`;

export const LAUNCH = {
  at: Date.parse(LAUNCHED_AT),
  line: `Since we launched, on ${new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Beirut" }).format(new Date(LAUNCHED_AT))}`,
};

const github = PROFILES.find(([site]) => site === "GitHub")?.[1];
/** How to reach the team: [what, shown, address]. */
export const REACH = [
  ["Email", EMAIL, `mailto:${EMAIL}`],
  ["WhatsApp", PHONE, WHATSAPP],
  ["On the map", `${STREET}, ${CITY}`, MAP],
  ...(github ? [["GitHub", github.replace(/^https:\/\//, ""), github]] : []),
];
