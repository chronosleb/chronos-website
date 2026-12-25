// The guide's words (lebanese-sign-language.astro): what Lebanese Sign Language
// is, and what a glove can and can't read of it. Each part answers one question
// in its first sentence. Every outside claim has its source beside it, read
// 2026-12-24. No number of signers in Lebanon: no source gives one.

export const SOURCES = {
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
    q: "What can’t a glove read?",
    a: "The face and the body, and they carry grammar. In American Sign Language, LATE and NOT YET differ only in the signer’s face, and the eyebrows, the mouth or a turn of the shoulders can mark a question or a negation.",
    source: SOURCES.letter,
  },
  {
    q: "How much of it does E-Shara translate?",
    a: "The team hasn’t published a number yet. E-Shara is a working prototype, and it reads the hand only. People who sign can help choose which signs come first.",
    more: { text: "Try the glove", href: "/contact/" },
  },
];

export const GUIDE_AR = [
  {
    q: "ما هي لغة الإشارة اللبنانية؟",
    a: "هي اللغة التي يتواصل بها الصمّ في لبنان بالإشارة. وهي لغة قائمة بذاتها، لها إشاراتها وقواعدها، وليست العربية مكتوبة باليد.",
  },
  {
    q: "هل هي نفسها لغة الإشارة العربية؟",
    a: "ليس تماماً. تختلف الإشارة من بلد عربي إلى آخر. وقد اقترح لغويّون جمع إشارات لبنان وفلسطين وسوريا والأردن تحت اسم واحد: لغة الإشارة العربية الشامية.",
    source: SOURCES.levantine,
  },
  {
    q: "ما الذي لا يستطيع القفّاز قراءته؟",
    a: "الوجه والجسد، وهما يحملان جزءاً من القواعد. ففي لغة الإشارة الأميركية لا يفرّق بين «متأخّر» و«ليس بعد» إلا وجه الشخص، وقد يدلّ الحاجبان أو الفم أو حركة الكتفين على السؤال أو النفي.",
    source: SOURCES.letter,
  },
  {
    q: "كم يترجم E-Shara منها؟",
    a: "لم ينشر الفريق رقماً بعد. E-Shara نموذج أوّلي يعمل، وهو يقرأ اليد فقط. ويمكن لمن يستخدمون لغة الإشارة أن يساعدوا في اختيار الإشارات الأولى.",
    more: { text: "جرّبوا القفّاز", href: "/ar/contact/" },
  },
];

/** A guide's sources, once each, for its structured data. */
export const sourcesOf = (items) => [
  ...new Set(items.flatMap((item) => item.source ?? [])),
];
