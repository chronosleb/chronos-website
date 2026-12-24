// The guide's words (lebanese-sign-language.astro): what Lebanese Sign Language
// is, and what a glove can and can't read of it. Each part answers one question
// in its first sentence. Every outside claim has its source beside it, read
// 2026-12-24. No number of signers in Lebanon: no source gives one.

const SOURCES = {
  levantine: {
    text: "Hendriks and Zeshan, “Sign Languages”, Encyclopedia of Arabic Language and Linguistics, 2009",
    href: "https://glottolog.org/resource/reference/id/460304",
  },
  letter: {
    text: "Open letter from the Department of Linguistics, University of Washington, 2016",
    href: "https://faculty.washington.edu/ebender/papers/SignAloudOpenLetter.pdf",
  },
};

export const LANGUAGE_AR = "لغة الإشارة اللبنانية";

export const GUIDE = [
  {
    q: "What is Lebanese Sign Language?",
    a: "It is the language Deaf people sign in Lebanon. It is a language of its own, with its own signs and grammar, not Arabic spelled out by hand.",
  },
  {
    q: "Is it the same as Arabic Sign Language?",
    a: "Not exactly. Signing differs from one Arab country to the next. Linguists have proposed counting the signing of Lebanon, Palestine, Syria and Jordan together, as Levantine Arabic Sign Language.",
    source: SOURCES.levantine,
  },
  {
    q: "How does a sign language glove work?",
    a: "Sensors in the glove measure how the fingers bend, what they touch and how the hand moves. A model trained on recorded signs matches those readings to a sign, and a screen shows the word.",
    more: { text: "How E-Shara does it", href: "/how-it-works/" },
  },
  {
    q: "What can’t a glove read?",
    a: "The face and the body, and they carry grammar. In American Sign Language, LATE and NOT YET differ only in the signer’s face, and the eyebrows, the mouth or a turn of the shoulders can mark a question or a negation.",
    source: SOURCES.letter,
  },
  {
    q: "What do Deaf signers say about gloves?",
    a: "Often, that nobody asked them. The signers quoted in the 2016 letter, about an American glove, asked where the Deaf people on its team were, and why it worked in one direction only. E-Shara’s team is looking for people who sign to test the glove, correct it and choose which signs come first.",
    source: SOURCES.letter,
    more: { text: "Try the glove", href: "/contact/" },
  },
];

/** The sources, once each, for the structured data and llms-full.txt. */
export const GUIDE_SOURCES = [...new Set(GUIDE.flatMap((g) => g.source ?? []))];
