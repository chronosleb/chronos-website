// Questions and answers: shown on the pages (components/page/Answers.astro),
// given to search engines as FAQPage structured data (seo.js) and to AI tools
// in llms.txt, word for word. AI assistants quote short answers like these as
// they are, so every answer states only what the owners have confirmed
// (2026-12-09, SEO-GEO roadmap item 9). No prices but the Pre-University
// Program's (Rami, 2026-12-25): the owners keep the others off the site.
//
// Keep the lab and the incubation first. The training programs are one of
// Chronos's activities, not its identity (the owners).
//
// Each entry: { q, a, link? }. A link is { text, to } for a page of the site
// (a name from routes.js) or { text, href } for an address elsewhere.
import {
  CITY,
  EMAIL,
  FOUNDED,
  LANGUAGES,
  LEGAL_FORM,
  LEGAL_FORM_NATIVE,
  PHONE,
  STREET,
} from "./identity.js";
import { PROJECT_QUESTIONS } from "./eshara.js";
import { people } from "./people.js";
import { programs } from "./programs.js";

const NUMBERS =
  "zero one two three four five six seven eight nine ten eleven twelve".split(
    " ",
  );
const number = (n) => NUMBERS[n] ?? String(n);
const list = (items) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const program = (n) => programs.find((p) => p.n === n);

/**
 * @typedef {{ text: string, to?: string, href?: string }} QuestionLink
 * @typedef {{ q: string, a: string, link?: QuestionLink }} Question
 */

/**
 * About Chronos itself: the Contact page.
 * @type {Question[]}
 */
export const GENERAL = [
  {
    q: "What is Chronos?",
    a: `Chronos is an engineering lab and startup incubator in ${CITY}, registered in Lebanon as a ${LEGAL_FORM} (${LEGAL_FORM_NATIVE.text}). It incubates existing projects, develops its own solutions to problems in Lebanese society, offers engineering services and runs training programs. What the services earn goes back into the lab.`,
  },
  {
    q: "Who runs Chronos?",
    a: `A team of ${number(people.length)} engineers and software developers, named with their titles on Our story.`,
    link: { text: "Meet the team", to: "about" },
  },
  {
    q: "Where is Chronos, and can I visit?",
    a: `The lab is at ${STREET}, ${CITY}. Visits are by appointment: message the team on WhatsApp (${PHONE}) or at ${EMAIL}.`,
  },
  {
    q: "When was Chronos founded?",
    a: `In ${FOUNDED}, in ${CITY}.`,
  },
  {
    q: "Can I work with Chronos on a project?",
    a: "Yes. Chronos incubates existing projects and accepts collaborators on its own. Tell the team about your project, or what you would like to work on.",
  },
  {
    q: "Which languages does Chronos work in?",
    a: `${list(LANGUAGES.map(([, name]) => name))}.`,
  },
];

/**
 * Each program's questions, by the program's number.
 * @type {Record<string, Question[]>}
 */
export const BY_PROGRAM = {
  "01": [
    {
      q: "Who can join the Pre-University Program?",
      a: "Students in grades 11 and 12. No experience is needed.",
    },
    {
      q: "When does it start, and how long is it?",
      a: "The first group starts on Sunday 27 December 2026: ten sessions, each from 12 pm. The last one, on Sunday 17 January 2027, is the showcase and competition.",
    },
    {
      q: "How much does the Pre-University Program cost?",
      a: `${program("01").price}.`,
    },
    {
      q: "What do students do?",
      a: "In teams of two or three, they choose one of three rover projects, then design, build and test it. The program ends with a competition between the teams.",
    },
    {
      q: "Where does it take place?",
      a: `At the lab in ${program("01").place}.`,
    },
    {
      q: "How do I sign up?",
      a: "With the online sign-up form.",
      link: {
        text: "Sign up for the Pre-University Program",
        href: program("01").signup,
      },
    },
  ],
  "02": [
    {
      q: "Who is Applied Skills Training for?",
      a: "University students and recent graduates.",
    },
    {
      q: "What can I learn?",
      a: "Modules in mechanical, electrical and electromechanical engineering, programming, architecture and civil engineering, and media: practical skills that traditional curricula leave out.",
    },
    {
      q: "When does it start, and how long is it?",
      a: "It starts in early 2027. Each module lasts two to three months, two days a week during the academic semester.",
    },
    {
      q: "Do I get a certificate?",
      a: "Yes. Participants receive a certificate.",
    },
  ],
  "03": [
    {
      q: "Can I bring my university project, such as a final-year project?",
      a: "Yes, now. Chronos incubates existing projects: university teams bring a project from their studies, and Chronos helps develop it beyond the academic requirements, toward a product that can be manufactured.",
      link: { text: "Final-year projects", to: "final-year-projects" },
    },
    {
      q: "What does Chronos provide?",
      a: "Technical mentorship, research and development, the lab’s equipment, engineering design, prototyping and testing, production feasibility and cost studies, and market research.",
    },
    {
      q: "Does Chronos develop its own products?",
      a: "Yes. Chronos looks for problems in Lebanese society, develops its own solutions and incubates them toward new companies, and accepts collaborators. In development now: E-Shara, a glove designed to translate Lebanese Sign Language, which began as a university capstone.",
    },
  ],
  "04": [
    {
      q: "What work does Chronos take on?",
      a: "Electronics and embedded systems, machines and automation, software, product design and prototyping, and 3D printing, for businesses, factories and institutions.",
    },
    {
      q: "Who can hire Chronos?",
      a: "Individuals, businesses and institutions, in Lebanon and abroad.",
    },
    {
      q: "Is it available now?",
      a: "Yes. Engineering services are open now.",
    },
    {
      q: "How does a job start?",
      a: "Describe the job in the contact form, by WhatsApp or by email. The team agrees the scope and timing with you before work starts.",
    },
  ],
};

/**
 * The 3D printing questions, shown on Services (the owners, 2026-12-09).
 * @type {Question[]}
 */
export const PRINTING = [
  {
    q: "Can Chronos print my 3D file?",
    a: "Yes. Send it as STL, 3MF, STEP or OBJ, on WhatsApp, by email or through the contact form.",
  },
  {
    q: "I don’t have a 3D file. Can the team design the part?",
    a: "Yes. The team models the part from a sketch, a photo, measurements or an idea, then prints it.",
  },
  {
    q: "Which materials and colours are there?",
    a: "PLA, PETG and flexible TPU, in up to four colours in one part.",
  },
  {
    q: "How long does a print take?",
    a: "It depends on the part and how many you need: the time is agreed when the job is scoped.",
  },
  {
    q: "How do I get my parts?",
    a: "Pick them up at the lab in Makdisi, Beirut, by appointment, or have them delivered anywhere in Lebanon.",
  },
  {
    q: "Do you print parts for student projects?",
    a: "Yes: parts for university and final-year projects, robotics and competitions.",
  },
];

/**
 * The Services page's questions, for businesses (the owners, 2026-12-09).
 * @type {Question[]}
 */
export const SERVICES = [
  {
    q: "What can my business hire Chronos for?",
    a: "Electronics and embedded systems (circuits and PCBs, firmware, sensors, IoT), machines and automation (mechanical design, custom machines and jigs, automation for production lines), software (web and mobile apps, internal tools, data and AI), and product design and prototyping, from idea to working prototype.",
  },
  {
    q: "Who does Chronos work with?",
    a: "Factories and manufacturers, startups and product companies, farms and agri-businesses, and institutions such as universities, municipalities and NGOs.",
  },
  {
    q: "Do you work with clients outside Lebanon?",
    a: "Yes. For clients abroad, the work is done remotely from the lab in Beirut.",
  },
  {
    q: "Will my designs stay confidential?",
    a: "Yes. The team signs a non-disclosure agreement when you ask.",
  },
  {
    q: "How does a job start?",
    a: "Describe what you need in the contact form, by WhatsApp or by email. The team agrees the scope, timing and cost with you before work starts.",
  },
  {
    q: "Is it available now?",
    a: "Yes. Engineering services are open now.",
  },
];

/**
 * The final-year projects page's questions (the owners, 2026-12-09).
 * @type {Question[]}
 */
export const FINAL_YEAR = [
  {
    q: "Can I bring my final-year project to Chronos?",
    a: "Yes, now. Students from any university in Lebanon can bring a final-year project, in engineering, architecture, agriculture and other fields.",
  },
  {
    q: "What help does a project get?",
    a: "Technical mentorship, the lab and its equipment, fabrication, help with the business and financial model, and connections to research institutions, markets and investors in Lebanon and abroad.",
  },
  {
    q: "Which fields does Chronos take?",
    a: "Mechatronics and robotics, electrical and electronics, mechanical, software and computer engineering, civil engineering, architecture, agriculture and more.",
  },
  {
    q: "What happens after I graduate?",
    a: "If the project can become a product, Chronos can incubate it, toward a product made in Lebanon or a startup.",
  },
  {
    q: "Where does the work happen?",
    a: "At the lab in Makdisi, Beirut. Visits are by appointment.",
  },
  {
    q: "How do I start?",
    a: "Message the team on WhatsApp, by email or through the contact form, with a short description of your project and where it stands.",
  },
];

/** @param {Question[]} items @param {...string} parts of the questions wanted */
const pick = (items, ...parts) =>
  parts.map((part) => {
    const found = items.find(({ q }) => q.includes(part));
    if (!found) throw new Error(`No question with "${part}"`);
    return found;
  });

/**
 * The questions each page shows, by route name (routes.js): the ones its own
 * words don't answer already. llms.txt has them all. Structured data gives a
 * page's questions only if the page shows them, so both read this.
 * @type {Record<string, Question[]>}
 */
const ON_PAGE = {
  "program-01": BY_PROGRAM["01"],
  "program-02": pick(BY_PROGRAM["02"], "What can I learn", "certificate"),
  "program-03": pick(BY_PROGRAM["03"], "What does", "own products"),
  "e-shara": pick(PROJECT_QUESTIONS, "Who makes", "Which sign language"),
  "final-year-projects": pick(
    FINAL_YEAR,
    "Which fields",
    "after I graduate",
    "How do I start",
  ),
  // One Services page (the owners, 2026-12-09): with 3D printing's.
  services: [
    ...pick(SERVICES, "outside Lebanon", "confidential", "How does a job"),
    ...pick(PRINTING, "don’t have a 3D file", "How long", "student projects"),
  ],
  about: pick(
    GENERAL,
    "What is Chronos",
    "Where is Chronos",
    "work with Chronos",
    "Which languages",
  ),
};

/**
 * The questions a page shows, by its route name; none for most pages.
 * @param {string} name
 * @returns {Question[]}
 */
export const questionsFor = (name) => ON_PAGE[name] ?? [];

/**
 * Where a link goes: its address, or the URL of the page it names.
 * @param {QuestionLink} link
 * @param {(name: string) => string} url a page's URL by its route name
 */
export const linkHref = (link, url) => link.href ?? url(link.to ?? "home");

/**
 * An answer as one block of text, its link written out.
 * @param {Question} item
 * @param {(name: string) => string} url a page's URL by its route name
 */
export const answerText = ({ a, link }, url) =>
  link ? `${a} ${link.text}: ${linkHref(link, url)}` : a;
