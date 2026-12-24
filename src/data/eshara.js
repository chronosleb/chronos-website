// E-Shara, the glove that translates Lebanese Sign Language: its name, its
// story and its answers, written once. Two sites read this file:
// - this one: the project's page (projects/e-shara.astro), Projects, the
//   homepage's Products, seo.js and llms.txt;
// - E-Shara's own (eshara/, https://eshara.chronosleb.com).
//
// Only what is confirmed, and where it comes from:
// - the name, E-Shara, and that the glove is the LAU capstone continued at
//   Chronos: Rami and Razan, 2026-12-24;
// - the capstone's team, adviser, year and parts: LAU's own page (LAU.url);
// - what it translates, for whom, and its status: the owners, 2026-12-09 and
//   2026-12-17.
// Never "the first": other sign language gloves came earlier, in Lebanon too.
// No accuracy, vocabulary size, price or date until the team publishes one.
import { CITY, COUNTRY, EMAIL, PHONE, STREET, WHATSAPP } from "./identity.js";

export const NAME = "E-Shara";
/** The Arabic word the name plays on: "a sign", "a gesture". */
export const ARABIC = "إشارة";
/** How else people write it, so a search for any of them finds it. */
export const OTHER_SPELLINGS = ["Eshara", "Ishara", "E-S.H.A.R.A.", ARABIC];

/** Its own site, and the one address both sites' structured data gives it. */
export const SITE = "https://eshara.chronosleb.com";
export const ENTITY_ID = `${SITE}/#e-shara`;

export const STATUS = "Working prototype";
export const LANGUAGE = "Lebanese Sign Language";

/** One line: directories, bios, link previews. */
export const ONE_LINE =
  "E-Shara is a wearable glove that translates Lebanese Sign Language into words, developed by Chronos in Beirut.";

/** The project's page opens with this; llms.txt and structured data say it. */
export const SUMMARY =
  "A glove that translates Lebanese Sign Language. It began as a capstone project at the Lebanese American University in 2024–25, and Chronos now develops it in Beirut. It is a working prototype.";

/** A paragraph, for the press and for profiles. */
export const PARAGRAPH =
  "E-Shara is a wearable glove that translates Lebanese Sign Language. Sensors on the fingers and the back of the hand read each sign, and a unit on the wrist shows it as words. The project began in 2024–25 as an engineering capstone at the Lebanese American University, and one of its four authors, Razan Hmede, now continues it at Chronos, an engineering lab and startup incubator in Beirut. It is a working prototype.";

export const FOR =
  "Deaf and hard-of-hearing people in Lebanon, and the people around them who don’t sign.";

/** The record at LAU: the public, dated start of the project. */
export const LAU = {
  url: "https://soe.lau.edu.lb/capstone-projects/e-shara--.php",
  school: "Lebanese American University",
  schoolUrl: "https://www.lau.edu.lb/",
  title: "E-S.H.A.R.A. - إشارة",
  meaning: "Electronic Sign-Language Hand Augmented Recognition Assistant",
  year: "2024–25",
  authors: ["Aya Jouni", "Farah Al-Nassar", "Georgio El Khoury", "Razan Hmede"],
  adviser: "Dr. Samer Saab Jr",
};
/** The author who carries it on at Chronos. */
export const CONTINUED_BY = "Razan Hmede";

/**
 * What the glove is made of: [part, what it reads or does]. The same parts
 * are in the capstone's page and the prototype's diagram.
 */
export const PARTS = [
  {
    name: "Bend sensors",
    text: "One along each finger. They measure how far the finger is bent.",
  },
  {
    name: "Pressure pads",
    text: "On the fingertips. They tell when fingers touch or press.",
  },
  {
    name: "Motion sensor",
    text: "On the back of the hand. It follows how the hand turns and moves.",
  },
  {
    name: "Wrist unit",
    text: "The processor and a small display, which shows the words.",
  },
];

/** From a sign to a word, in order. */
export const STEPS = [
  {
    name: "Sign",
    text: "The person signs as usual, wearing the glove.",
  },
  {
    name: "Read",
    text: "The sensors turn the shape, touch and movement of the hand into numbers.",
  },
  {
    name: "Recognise",
    text: "A model trained on recorded signs matches those numbers to a sign. A sign is a movement, so it looks at the whole sequence, not one frozen pose.",
  },
  {
    name: "Say",
    text: "The word appears on the wrist, for the other person to read.",
  },
];

/** What the capstone showed, as LAU's page records it. */
export const CAPSTONE_FACTS = [
  "It worked in both directions: signs into text and speech, and speech into text.",
  "It recognised signs with a neural network (an LSTM) trained on recordings the team made with the glove itself.",
  "It ran on the glove’s own computer, with no internet connection and no app.",
  "It covered American and Arabic Sign Language.",
];

/**
 * The story, in order. Each step is dated and, where there is one, sourced.
 * @type {{ when: string, title: string, text: string, link?: { text: string, href: string } }[]}
 */
export const STORY = [
  {
    when: LAU.year,
    title: "A capstone at LAU",
    text: `Four engineering students at the ${LAU.school}, ${LAU.authors.slice(0, -1).join(", ")} and ${LAU.authors.at(-1)}, build E-S.H.A.R.A., a smart glove for sign language, advised by ${LAU.adviser}.`,
    link: { text: "The project on LAU’s site", href: LAU.url },
  },
  {
    when: "Mid-2026",
    title: "Chronos takes it on",
    text: `${CONTINUED_BY} brings the glove to the Chronos team in ${CITY}, which develops it for ${LANGUAGE}, the language Deaf people in Lebanon use.`,
  },
  {
    when: "Now",
    title: "A working prototype",
    text: "The team is looking for Deaf signers, schools and partners to develop it with.",
  },
];

/**
 * The questions people ask, answered in the first sentence. `on` says which
 * site shows each: the project's page here has the short list, E-Shara's own
 * site has them all.
 * @type {{ q: string, a: string, on?: "both", link?: { text: string, href: string } }[]}
 */
export const QUESTIONS = [
  {
    q: "What is E-Shara?",
    a: "E-Shara is a wearable glove that translates Lebanese Sign Language into words. Sensors on the hand read each sign, and a unit on the wrist shows it as text. Chronos, an engineering lab in Beirut, develops it.",
    on: "both",
  },
  {
    q: "Who makes E-Shara?",
    a: "Chronos, an engineering lab and startup incubator in Beirut. Razan Hmede, one of the four authors of the original capstone, continues it there with the team.",
    on: "both",
  },
  {
    q: "Where did E-Shara start?",
    a: `At the ${LAU.school}, as an engineering capstone in ${LAU.year} by ${LAU.authors.slice(0, -1).join(", ")} and ${LAU.authors.at(-1)}, advised by ${LAU.adviser}. The Chronos team has carried it on since mid-2026.`,
    on: "both",
    link: { text: "The project on LAU’s site", href: LAU.url },
  },
  {
    q: "Which sign language does E-Shara translate?",
    a: "Lebanese Sign Language. Sign languages differ from country to country, so a glove made for one doesn’t simply work for another. The capstone version covered American and Arabic Sign Language.",
    on: "both",
  },
  {
    q: "How does the glove read a sign?",
    a: "With three kinds of sensor: one along each finger for how far it bends, pads on the fingertips for touch, and a motion sensor on the back of the hand for how it moves. A trained model matches the readings to a sign.",
  },
  {
    q: "Can I buy E-Shara?",
    a: "Not yet. E-Shara is a working prototype. To try it, test it with your school or organisation, or hear when it is ready, write to the team.",
    on: "both",
  },
  {
    q: "Can a school, an NGO or a hospital work with the team?",
    a: `Yes. The team is looking for partners who work with Deaf people in ${COUNTRY}. Write to ${EMAIL} or on WhatsApp, ${PHONE}.`,
  },
  {
    q: "Is E-Shara spelled Eshara or Ishara?",
    a: `The name is E-Shara. It is a play on the Arabic word ${ARABIC} (ishara), “a sign”, so people also search for it as Eshara or Ishara.`,
  },
  {
    q: "Is E-Shara the same as Eshara, the avatar platform?",
    a: "No. Eshara, from the United Arab Emirates, is a digital platform for Arabic sign language that uses avatars. E-Shara is a glove, developed in Beirut for Lebanese Sign Language. The two are separate projects by different people.",
  },
  {
    q: "Does the glove replace a sign language interpreter?",
    a: "No. A sign language also uses the face, the body and the space around the signer, which a glove can’t read.",
  },
];

/** The project page's questions here (questions.js). */
export const PROJECT_QUESTIONS = QUESTIONS.filter(({ on }) => on === "both");

const whatsapp = (text) => `${WHATSAPP}?text=${encodeURIComponent(text)}`;
const mail = (subject) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

/** Who writes to the team, and the first line of their message. */
export const REASONS = [
  {
    who: "You sign",
    text: "Try the glove, tell us what is wrong with it, and help decide which signs come first.",
    action: "Try the glove",
    start: "Hello, I sign and I would like to try E-Shara.",
  },
  {
    who: "You work with Deaf people",
    text: "Schools, associations, hospitals and public services: test it where it would be used.",
    action: "Test it with us",
    start:
      "Hello, I work with Deaf people and we would like to test E-Shara. Our organisation is ",
  },
  {
    who: "You want to back it",
    text: "Funding, manufacturing or research that takes the prototype to a product.",
    action: "Talk about backing it",
    start: "Hello, I would like to talk about supporting E-Shara. I am ",
  },
  {
    who: "You are writing about it",
    text: "Facts, pictures and an interview with the people who build it.",
    action: "Ask for an interview",
    start: "Hello, I am writing about E-Shara for ",
  },
].map((r) => ({
  ...r,
  whatsapp: whatsapp(r.start),
  mail: mail(`E-Shara: ${r.who.toLowerCase()}`),
}));

/** The general way in. */
export const TALK = {
  whatsapp: whatsapp("Hello, I have a question about E-Shara."),
  mail: mail("E-Shara"),
};

export const ADDRESS = `${STREET}, ${CITY}, ${COUNTRY}`;
