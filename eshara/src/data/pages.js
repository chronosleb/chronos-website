// The site's pages: address, navigation name, title and description. The
// header, the sitemap, llms.txt and the structured data read this. Every page
// has an Arabic twin at the same address under /ar/ (twinOf).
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
  gloves: {
    path: "/sign-language-gloves/",
    title: "Sign language gloves: how they work, and what they can’t do",
    description:
      "What a sign language glove is, how it works, six gloves from 1983 to today, three of them from Lebanon, and what no glove can read. A short guide with its sources.",
  },
  ar: {
    path: "/ar/",
    lang: "ar",
    title: "إشارة E-Shara: قفّاز يترجم لغة الإشارة اللبنانية",
    description:
      "E-Shara (إشارة) قفّاز ذكيّ يترجم لغة الإشارة اللبنانية إلى كلمات. يطوّره مختبر Chronos في بيروت، وهو اليوم نموذج أوّلي يعمل.",
  },
  arHow: {
    path: "/ar/how-it-works/",
    lang: "ar",
    nav: "كيف يعمل",
    title: "كيف يقرأ قفّاز E-Shara لغة الإشارة",
    description:
      "حسّاسات للانثناء والضغط والحركة تقرأ اليد، ونموذج مدرَّب يتعرّف على الإشارة، والكلمة تظهر على المعصم. ماذا في داخل E-Shara، وما الذي لا يستطيع قراءته.",
  },
  arStory: {
    path: "/ar/story/",
    lang: "ar",
    nav: "القصّة",
    title: "قصّة E-Shara، من مشروع تخرّج إلى مختبر في بيروت",
    description:
      "بدأ E-Shara مشروع تخرّج في الهندسة في الجامعة اللبنانية الأميركية عام 2024-2025. من بناه، وكيف تتابعه إحدى أصحابه في Chronos في بيروت.",
  },
  arQuestions: {
    path: "/ar/questions/",
    lang: "ar",
    nav: "أسئلة",
    title: "أسئلة وأجوبة عن قفّاز E-Shara",
    description:
      "ما هو E-Shara، ومن يطوّره، وأيّ لغة إشارة يترجم، وهل يمكن شراؤه، وكيف يُكتب اسمه، وما الفرق بينه وبين مشاريع أخرى تحمل اسماً قريباً.",
  },
  arPress: {
    path: "/ar/press/",
    lang: "ar",
    nav: "للصحافة",
    title: "E-Shara للصحافة: معلومات وصور",
    description:
      "معلومات عن قفّاز E-Shara للغة الإشارة، ونصوص جاهزة للنقل، وكيف يُكتب الاسم، وصور للتنزيل.",
  },
  arContact: {
    path: "/ar/contact/",
    lang: "ar",
    title: "تواصلوا مع فريق E-Shara في بيروت",
    description:
      "جرّبوا القفّاز، أو اختبروه في مدرستكم أو مؤسستكم، أو ادعموه، أو اكتبوا عنه. فريق E-Shara في مختبر Chronos في بيروت، عبر واتساب أو البريد الإلكتروني.",
  },
  arGuide: {
    path: "/ar/lebanese-sign-language/",
    lang: "ar",
    title: "لغة الإشارة اللبنانية، وما يقرأه القفّاز منها",
    description:
      "ما هي لغة الإشارة اللبنانية، وما علاقتها بلغة الإشارة العربية، وما الذي لا يستطيع أيّ قفّاز قراءته منها. دليل قصير مع مصادره.",
  },
  arGloves: {
    path: "/ar/sign-language-gloves/",
    lang: "ar",
    title: "قفّازات لغة الإشارة: كيف تعمل، وما حدودها",
    description:
      "ما هو قفّاز لغة الإشارة، وكيف يعمل، وستّة قفّازات من عام 1983 إلى اليوم، ثلاثة منها من لبنان، وما الذي لا يقرأه أيّ قفّاز. دليل قصير مع مصادره.",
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
/** @type {Record<string, string>} */
export const PICTURE_LABELS_AR = {
  back: "ظهر اليد",
  palm: "راحة اليد",
  wrist: "شاشة المعصم",
};

const bare = (path) => path.replace(/^\/ar\//, "/");
/** The same page in the other language, if it has one (the 404 page hasn't). */
export const twinOf = (page) =>
  Object.values(PAGES).find(
    (p) => p.path !== page.path && bare(p.path) === bare(page.path),
  );

const both = /** @type {const} */ ({
  en: ["how", "story", "questions", "press"],
  ar: ["arHow", "arStory", "arQuestions", "arPress"],
});
/** The pages in each language's header, in order. */
export const NAV = {
  en: both.en.map((name) => PAGES[name]),
  ar: both.ar.map((name) => PAGES[name]),
};
