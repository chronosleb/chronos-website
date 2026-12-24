// The guide to sign language gloves (sign-language-gloves.astro): the gloves
// built so far that we found a source for, and what people ask about them.
// Read 2026-12-24; every glove links to the page its line comes from. E-Shara
// is one of several, two of them earlier in Lebanon: never "the first". Other
// teams' results are given only as their own pages state them.
import { LAU } from "../../../src/data/eshara.js";
import { SOURCES } from "./guide.js";

const LINKS = {
  grimes: "https://patents.google.com/patent/US4414537A/en",
  lau2017:
    "https://www.lau.edu.lb/news-events/news/archive/lau_students_engineering_proje",
  ucla: "https://newsroom.ucla.edu/releases/glove-translates-sign-language-to-speech",
  infinity:
    "https://www.thenationalnews.com/business/future/2024/02/22/lebanese-start-up-infinity-glove-aims-to-revolutionise-sign-language-translation",
};

/** @type {{ when: string, title: string, text: string, link: { text: string, href: string } }[]} */
export const GLOVES = [
  {
    when: "1983",
    title: "A patent at Bell Laboratories",
    text: "Gary Grimes’s “digital data entry glove” is patented in the United States. Its sensors read the finger alphabet of Deaf Americans.",
    link: { text: "The patent", href: LINKS.grimes },
  },
  {
    when: "2016",
    title: "SignAloud, University of Washington",
    text: "Two students’ gloves for American Sign Language win a Lemelson-MIT Student Prize. Linguists at the same university answer with an open letter on what gloves miss, and both students endorse it.",
    link: { text: "The open letter", href: SOURCES.letter.href },
  },
  {
    when: "2017",
    title: "An earlier glove at LAU, Lebanon",
    text: "Four mechanical engineering students at the Lebanese American University build a glove wired to a computer, which speaks each gesture. Deaf students at The Learning Center for the Deaf in Baabda wear it to train it.",
    link: { text: "LAU on the glove", href: LINKS.lau2017 },
  },
  {
    when: "2020",
    title: "A glove at UCLA",
    text: "Stretchable sensors run along the five fingers, others sit on the signer’s face, and a phone speaks the words. The team reports 660 signs of American Sign Language.",
    link: { text: "UCLA on the glove", href: LINKS.ucla },
  },
  {
    when: "2024",
    title: "Infinity Glove, Lebanon",
    text: "A Lebanese start-up shows a prototype that sends the hand’s signs to a phone app, which turns them into speech.",
    link: { text: "The National on Infinity Glove", href: LINKS.infinity },
  },
  {
    when: LAU.year,
    title: "E-S.H.A.R.A., now E-Shara, Lebanon",
    text: "Four engineering students at LAU build a glove that recognises signs on its own computer, with no app and no internet. Razan Hmede, one of the four, continues it at Chronos for Lebanese Sign Language.",
    link: { text: "The project on LAU’s site", href: LAU.url },
  },
];

/** @type {typeof GLOVES} */
export const GLOVES_AR = [
  {
    when: "1983",
    title: "براءة اختراع في مختبرات بِل",
    text: "يحصل قفّاز Gary Grimes لإدخال البيانات على براءة اختراع في الولايات المتحدة. تقرأ حسّاساته أبجدية الأصابع التي يستخدمها الصمّ الأميركيون.",
    link: { text: "نصّ البراءة", href: LINKS.grimes },
  },
  {
    when: "2016",
    title: "SignAloud، جامعة واشنطن",
    text: "يفوز قفّازا طالبين للغة الإشارة الأميركية بجائزة Lemelson-MIT للطلّاب. ويردّ لغويّون من الجامعة نفسها برسالة مفتوحة عمّا لا تراه القفّازات، ويؤيّدها الطالبان.",
    link: { text: "الرسالة المفتوحة", href: SOURCES.letter.href },
  },
  {
    when: "2017",
    title: "قفّاز سابق في الجامعة اللبنانية الأميركية",
    text: "أربعة طلّاب هندسة ميكانيكية يبنون قفّازاً موصولاً بحاسوب ينطق كلّ إشارة. ويرتديه طلّاب صمّ من The Learning Center for the Deaf في بعبدا لتدريبه.",
    link: { text: "خبر الجامعة عن القفّاز", href: LINKS.lau2017 },
  },
  {
    when: "2020",
    title: "قفّاز في جامعة UCLA",
    text: "حسّاسات مرنة على طول الأصابع الخمس، وأخرى على وجه الشخص، وهاتف ينطق الكلمات. ويذكر الفريق 660 إشارة من لغة الإشارة الأميركية.",
    link: { text: "UCLA عن القفّاز", href: LINKS.ucla },
  },
  {
    when: "2024",
    title: "Infinity Glove، لبنان",
    text: "شركة لبنانية ناشئة تعرض نموذجاً أوّلياً يرسل إشارات اليد إلى تطبيق على الهاتف يحوّلها إلى كلام.",
    link: { text: "The National عن Infinity Glove", href: LINKS.infinity },
  },
  {
    when: "2024-2025",
    title: "E-S.H.A.R.A.\u200e، واليوم E-Shara، لبنان",
    text: "أربعة طلّاب هندسة في الجامعة اللبنانية الأميركية يبنون قفّازاً يتعرّف على الإشارات بحاسوبه هو، بلا تطبيق ولا إنترنت. وتتابعه Razan Hmede، إحدى الأربعة، في Chronos للغة الإشارة اللبنانية.",
    link: { text: "المشروع على موقع الجامعة", href: LAU.url },
  },
];

export const GLOVE_QUESTIONS = [
  {
    q: "What is a sign language glove?",
    a: "A glove with sensors that measure the shape and movement of the hand, so that a computer can recognise a sign and show its meaning or say it aloud.",
  },
  {
    q: "How does a sign language glove work?",
    a: "Sensors measure how far each finger bends, and often what it touches and how the hand moves. A model trained on recorded signs matches those readings to a sign. Then a screen shows the word, or a speaker says it.",
    more: { text: "How E-Shara does it", href: "/how-it-works/" },
  },
  {
    q: "How accurate are sign language gloves?",
    a: "It depends on the signs, the people and the test, so a percentage alone says little. Ask how many signs the glove knows, who recorded them, and whether it was tested on people it hadn’t learned from. E-Shara’s team hasn’t published a figure yet.",
  },
  {
    q: "Is a glove better than a camera?",
    a: "Each has its limits. A camera sees the face and both hands, but someone has to point it at the signer, in good light. A glove works wherever the hand goes, and sees nothing else.",
  },
  {
    q: "What do Deaf signers say about gloves?",
    a: "Often, that nobody asked them. The signers quoted in the 2016 letter, about an American glove, asked where the Deaf people on its team were, and why it worked in one direction only. E-Shara’s team is looking for people who sign to test the glove, correct it and choose which signs come first.",
    source: SOURCES.letter,
    more: { text: "Try the glove", href: "/contact/" },
  },
];

export const GLOVE_QUESTIONS_AR = [
  {
    q: "ما هو قفّاز لغة الإشارة؟",
    a: "قفّاز فيه حسّاسات تقيس شكل اليد وحركتها، ليتعرّف حاسوب على الإشارة ويعرض معناها أو ينطقه.",
  },
  {
    q: "كيف يعمل قفّاز لغة الإشارة؟",
    a: "تقيس الحسّاسات انثناء كلّ إصبع، وغالباً ما يلمسه وكيف تتحرّك اليد. ثم يطابق نموذج مدرَّب على إشارات مسجّلة هذه القراءات مع إشارة، فتظهر الكلمة على شاشة أو ينطقها مكبّر صوت.",
    more: { text: "كيف يعمل E-Shara", href: "/ar/how-it-works/" },
  },
  {
    q: "ما مدى دقّة هذه القفّازات؟",
    a: "يتوقّف ذلك على الإشارات والأشخاص وطريقة الاختبار، فالنسبة وحدها لا تقول الكثير. اسألوا كم إشارة يعرف القفّاز، ومن سجّلها، وهل اختُبر مع أشخاص لم يتعلّم منهم. ولم ينشر فريق E-Shara رقماً بعد.",
  },
  {
    q: "هل القفّاز أفضل من الكاميرا؟",
    a: "لكلّ منهما حدوده. الكاميرا ترى الوجه واليدين، لكن يجب توجيهها نحو الشخص وفي ضوء كافٍ. والقفّاز يعمل حيثما تكون اليد، لكنه لا يرى سواها.",
  },
  {
    q: "ما رأي الصمّ في هذه القفّازات؟",
    a: "كثيراً ما يقولون إنّ أحداً لم يسألهم. فالأشخاص الذين تنقل رسالة عام 2016 كلامهم عن قفّاز أميركي سألوا أين الصمّ في فريقه، ولماذا يعمل في اتجاه واحد فقط. ويبحث فريق E-Shara عن أشخاص يستخدمون لغة الإشارة ليجرّبوا القفّاز ويصحّحوه ويختاروا الإشارات الأولى.",
    source: SOURCES.letter,
    more: { text: "جرّبوا القفّاز", href: "/ar/contact/" },
  },
];
