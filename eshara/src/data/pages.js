// The site's pages: address, navigation name, title and description. The
// header, the sitemap's check, llms.txt and the structured data read this.
export const PAGES = {
  home: {
    path: "/",
    title: "E-Shara (إشارة): the Lebanese Sign Language glove",
    description:
      "E-Shara, also written Eshara or Ishara, is a wearable glove that translates Lebanese Sign Language into words. Developed by Chronos in Beirut; a working prototype.",
  },
  how: {
    path: "/how-it-works/",
    nav: "How it works",
    title: "How the E-Shara sign language glove works",
    description:
      "Bend sensors, pressure pads and a motion sensor read the hand; a trained model matches the sign; the wrist shows the word. What is inside E-Shara, and what it can’t read.",
  },
  story: {
    path: "/story/",
    nav: "Story",
    title: "The story of E-Shara, from an LAU capstone to Chronos",
    description:
      "E-Shara began in 2024–25 as an engineering capstone at the Lebanese American University. Who built it, and how one of its authors carries it on at Chronos in Beirut.",
  },
  questions: {
    path: "/questions/",
    nav: "Questions",
    title: "Questions about E-Shara, answered",
    description:
      "What E-Shara is, who makes it, which sign language it translates, whether you can buy it, how to spell it, and how it differs from other projects with a similar name.",
  },
  press: {
    path: "/press/",
    nav: "Press",
    title: "E-Shara press kit: facts, name and pictures",
    description:
      "Facts to quote about the E-Shara sign language glove, descriptions to copy, how to write the name, and pictures to download.",
  },
  contact: {
    path: "/contact/",
    title: "Contact the E-Shara team in Beirut",
    description:
      "Try the glove, test it with your school or organisation, support it or write about it. Reach the E-Shara team at Chronos in Beirut by WhatsApp or email.",
  },
  guide: {
    path: "/lebanese-sign-language/",
    title: "Lebanese Sign Language, and what a glove can read of it",
    description:
      "What Lebanese Sign Language is, how it relates to Arabic Sign Language, how a sign language glove works, and what no glove can read. A short guide with its sources.",
  },
  ar: {
    path: "/ar/",
    lang: "ar",
    title: "إشارة E-Shara: قفّاز يترجم لغة الإشارة اللبنانية",
    description:
      "E-Shara (إشارة) قفّاز ذكيّ يترجم لغة الإشارة اللبنانية إلى كلمات. يطوّره مختبر Chronos في بيروت، وهو اليوم نموذج أوّلي يعمل.",
  },
};

/** When the site's words last changed: the sitemap and structured data say it. */
export const UPDATED = "2026-12-24";

const PICTURE_NAMES = /** @type {const} */ ([
  ["back", "The back of the hand"],
  ["palm", "The palm"],
  ["wrist", "The wrist display"],
]);
/** The pictures the press may use, all renderings. */
export const PICTURES = PICTURE_NAMES.map(([name, label]) => ({
  path: `/press/e-shara-${name}.jpg`,
  name,
  label,
  alt: `${label} of the E-Shara glove, a rendering`,
}));

/** The pages in the header, in order. */
export const NAV = ["how", "story", "questions", "press"].map(
  (name) => PAGES[name],
);
