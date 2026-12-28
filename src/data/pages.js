// The words of the pages behind the homepage's cards, as short as they can be
// (Rami, 2026-12-27). Their facts come from the owners' answers, which the other
// files here keep in full: programs.js, final-year.js, engineering.js,
// printing.js, eshara.js, identity.js. The high school program's page has its
// own (high-school.js).
import { LAU, REASONS, SITE } from "./eshara.js";
import { CITY, FOUNDED, KIND, PURPOSE, WHATSAPP } from "./identity.js";
import { COLOURS, MATERIALS } from "./printing.js";
import { TEAM_LINE } from "./redesign.js";
import { url } from "./routes.js";

/** WhatsApp, with the first line already written. */
const whatsapp = (text) => `${WHATSAPP}?text=${encodeURIComponent(text)}`;
const LAB = `The lab in Makdisi, ${CITY}`;

export const BOOTCAMPS = {
  title: "Learn what your courses leave out.",
  lead: "University bootcamps by engineers, in our lab: Applied Skills Training.",
  facts: [
    ["Who", "University students and recent graduates"],
    ["When", "From early 2027, two days a week"],
    ["Length", "2 to 3 months per module"],
    ["Where", LAB],
    ["You get", "A certificate"],
  ],
  actions: [
    ["Ask how to join", "/#contact"],
    ["WhatsApp", whatsapp("Hello, I would like to join a bootcamp.")],
  ],
  fieldsTitle: "Six fields. Pick a module.",
  fieldsLead:
    "Theory and practice together, on what Lebanon has, needs and can build.",
  // As programs.js names them.
  fields: [
    "Mechanical engineering",
    "Electrical engineering",
    "Electromechanical engineering",
    "Programming",
    "Architecture and civil engineering",
    "Media",
  ],
};

export const FINAL_YEAR_PAGE = {
  title: "Bring your final-year project.",
  lead: "We help you build it, with our engineers and our lab.",
  facts: [
    ["Who", "Students at any university in Lebanon"],
    ["When", "Now"],
    ["Fields", "Engineering, software, architecture, agriculture and more"],
    ["Where", `${LAB}, by appointment`],
  ],
  actions: [
    ["Tell us about your project", "/#contact"],
    [
      "WhatsApp",
      whatsapp("Hello, I would like to bring my final-year project. It is "),
    ],
  ],
  getTitle: "More than a grade.",
  get: [
    ["Engineers", "They advise you on design, electronics, code and testing."],
    ["The lab", "Benches, soldering stations, tools and 3D printers."],
    ["Parts", "Printed, soldered and assembled with you."],
    ["The numbers", "What it costs to make, who would buy it, how it pays."],
    ["Connections", "Research institutions, markets and investors."],
    ["What comes after", "A product or a startup, once you graduate."],
  ],
  stepsTitle: "How it goes.",
  steps: [
    ["Write", "A few lines on your project and where it stands."],
    ["Meet", "At the lab in Beirut."],
    ["Build", "With us, and by your university’s requirements."],
    ["Go on", "Into a product or a startup, if it can be one."],
  ],
};

export const SERVICES_PAGE = {
  title: "Bring us a job.",
  lead: "Software, mechanics, electronics and 3D printing, by the engineers of our lab.",
  facts: [
    ["For", "Factories, startups, farms and institutions"],
    ["Where", "All of Lebanon, and abroad remotely"],
    ["Cost", "Agreed before we start, like scope and timing"],
    ["Private", "We sign an NDA when you ask"],
  ],
  actions: [
    ["Describe the job", "/#contact"],
    ["WhatsApp", whatsapp("Hello, I need help with a job. It is ")],
  ],
  whatTitle: "What we do.",
  printTitle: "A file, a sketch or a broken part.",
  printLead: "We print it. Without a file, we draw it first.",
  print: [
    ...MATERIALS.map(([name, use]) => [name, use]),
    ["Files", "STL, 3MF, STEP or OBJ"],
    ["Colours", COLOURS],
    ["Yours by", "Pick-up at the lab, or delivery in Lebanon"],
  ],
  printAction: [
    "Send a file",
    whatsapp("Hello, I would like to have a part printed. "),
  ],
  labTitle: "Come and see the lab.",
  labLead: "In Makdisi, Beirut, by appointment.",
  lab: [
    ["3", "3D printers, Bambu Lab A1 Combo"],
    ["7", "soldering stations"],
  ],
  labMore:
    "And electronics, hand tools, mechanical assembly, and desks for design and programming.",
  labAction: [
    "Plan a visit",
    whatsapp("Hello, I would like to visit the lab. "),
  ],
};

export const INCUBATION = {
  title: "From an idea to a company.",
  lead: "We incubate projects and startups that solve real problems: yours, and our own.",
  facts: [
    ["Who", "Projects, startups and people with an idea"],
    ["When", "Open now"],
    ["You get", "Engineers, the lab, cost and market studies"],
    ["Where", `${LAB}, by appointment`],
  ],
  actions: [
    ["Bring your idea", "/#contact"],
    ["WhatsApp", whatsapp("Hello, I have an idea. It is ")],
  ],
  // The five steps of a Chronos project toward a company (enterpriseProcess in
  // programs.js), each with the exhibit that shows it.
  steps: [
    [
      "network",
      "Find the need.",
      "Something Lebanon needs, that can work and pay.",
    ],
    [
      "workspace",
      "Research it.",
      "With the people and the skills that it takes.",
    ],
    [
      "mechanism",
      "Build the prototype.",
      "Designed, built and tested in the lab.",
    ],
    [
      "print",
      "Work out the numbers.",
      "How to make it, what that costs, and who buys it.",
    ],
    [
      "line",
      "Start the company.",
      "One that makes the product, here in Lebanon.",
    ],
  ],
  ways: [
    {
      title: "You bring it.",
      line: "A project from your studies, a prototype or an idea. We develop it with you, toward something that can be made and sold.",
      link: ["Bring your idea", "/#contact"],
    },
    {
      title: "We start it.",
      line: "We look for a need ourselves, and build the answer. In the lab now: E-Shara, a glove for Lebanese Sign Language.",
      link: ["See E-Shara", url("e-shara")],
    },
  ],
};

export const E_SHARA = {
  title: "E-Shara, the sign language glove.",
  facts: [
    ["For", "Deaf and hard-of-hearing people, and those around them"],
    ["Stage", "We are building the prototype now"],
    ["Began", `${LAU.year}, as a capstone at LAU`],
    ["Name", "From ishara, Arabic for “a sign”"],
  ],
  actions: [
    ["Talk to the team", "#talk"],
    ["Visit its own site", `${SITE}/`],
  ],
  howTitle: "How it will read a sign.",
  how: [
    ["The fingers", "A sensor along each one measures how far it bends."],
    ["The fingertips", "Pads tell when fingers touch or press."],
    ["The hand", "A motion sensor on its back follows how it turns and moves."],
    [
      "The wrist",
      "A small computer will match it all to a sign and show the word.",
    ],
  ],
  storyTitle: "From a capstone to a product.",
  story: [
    [
      LAU.year,
      `Four engineering students at LAU build the first version: ${LAU.authors.slice(0, -1).join(", ")} and ${LAU.authors.at(-1)}, advised by ${LAU.adviser}.`,
      ["The project on LAU’s site", LAU.url],
    ],
    ["2026", "Razan Hmede brings it to Chronos, for Lebanese Sign Language."],
    ["Now", "We build the prototype and record more signs."],
  ],
  talkTitle: "Tell us who you are.",
  talkLead: "WhatsApp opens with your first line written.",
  talk: REASONS.map(({ who, text, whatsapp: href }) => [who, text, href]),
};

export const STORY_PAGE = {
  title: "Built around time.\nNot a moment.",
  lead: "Expertise grows when people can stay long enough to build something. That is why we are called Chronos.",
  facts: [
    ["What", KIND],
    ["Since", `${FOUNDED}, in ${CITY}`],
    ["Team", TEAM_LINE],
    ["Purpose", PURPOSE],
  ],
  why: [
    "Lebanon does not lack talent.",
    "It lacks places that keep it.",
    "So we are building one.",
  ],
  whyLead:
    "People learn here, then leave, and send money home that is spent on imports. What they know grows somewhere else. We bring people, tools and time together long enough to make things here.",
  differentTitle: "How we work.",
  different: [
    [
      "With what is here",
      "Real materials, real energy costs, real constraints.",
    ],
    ["Made in Lebanon", "We develop products that can be made locally."],
    [
      "Beyond one project",
      "What we learn stays, and the next one starts higher.",
    ],
  ],
};
