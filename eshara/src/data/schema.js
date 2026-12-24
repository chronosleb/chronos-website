// Structured data (JSON-LD): the project, the lab that develops it and the
// page, as the pages say it. The project and Chronos carry the same addresses
// (@id) here and on chronosleb.com, so search engines join the two sites.
import {
  ARABIC,
  CONTINUED_BY,
  ENTITY_ID,
  FOR,
  LANGUAGE,
  LAU,
  NAME,
  OTHER_SPELLINGS,
  PARAGRAPH,
  PARTS,
  QUESTIONS,
  SITE,
  STATUS,
} from "../../../src/data/eshara.js";
import {
  CITY,
  COUNTRY,
  EMAIL,
  LISTINGS,
  NAME as CHRONOS,
  ONE_LINE as CHRONOS_LINE,
  PHONE,
  PROFILES,
  STREET,
} from "../../../src/data/identity.js";
import { people } from "../../../src/data/people.js";
import { QUESTIONS_AR } from "./arabic.js";
import { GUIDE_SOURCES, LANGUAGE_AR } from "./guide.js";
import { PAGES, PICTURES, UPDATED } from "./pages.js";

export const CHRONOS_SITE = "https://chronosleb.com";
const ORG = `${CHRONOS_SITE}/#organization`;
const telephone = PHONE.replaceAll(" ", "");
const jobTitle = new Map(people).get(CONTINUED_BY);

const organization = {
  "@type": "Organization",
  "@id": ORG,
  name: CHRONOS,
  description: CHRONOS_LINE,
  url: `${CHRONOS_SITE}/`,
  sameAs: [...PROFILES, ...LISTINGS].map(([, href]) => href),
  email: EMAIL,
  telephone,
  address: {
    "@type": "PostalAddress",
    streetAddress: STREET,
    addressLocality: CITY,
    addressCountry: "LB",
  },
};

// The language, by the two names people search for it.
const language = {
  "@type": "Language",
  name: LANGUAGE,
  alternateName: LANGUAGE_AR,
  sameAs: "https://en.wikipedia.org/wiki/Lebanese_Sign_Language",
};

// The press pictures: who made them, and where to ask to use them.
const pictures = PICTURES.map(({ path, alt }) => ({
  "@type": "ImageObject",
  "@id": `${SITE}${path}`,
  contentUrl: `${SITE}${path}`,
  caption: alt,
  creator: { "@id": ORG },
  creditText: CHRONOS,
  copyrightNotice: CHRONOS,
  acquireLicensePage: `${SITE}${PAGES.press.path}`,
  about: { "@id": ENTITY_ID },
}));

const faq = (url, questions, inLanguage) => ({
  "@type": "FAQPage",
  "@id": `${url}#questions`,
  isPartOf: { "@id": `${url}#webpage` },
  inLanguage,
  mainEntity: questions.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});

const project = (image) => ({
  "@type": "CreativeWork",
  "@id": ENTITY_ID,
  name: NAME,
  alternateName: [...OTHER_SPELLINGS, "E-Shara glove"],
  description: PARAGRAPH,
  // Search engines mix the name up with a platform of nearly the same name.
  disambiguatingDescription:
    "A glove from Beirut for Lebanese Sign Language; not the avatar platform Eshara from the United Arab Emirates.",
  url: `${SITE}/`,
  image: [image, ...PICTURES.map(({ path }) => `${SITE}${path}`)],
  sameAs: `${CHRONOS_SITE}/projects/e-shara/`,
  creator: { "@id": ORG },
  contributor: {
    "@type": "Person",
    name: CONTINUED_BY,
    jobTitle,
    memberOf: { "@id": ORG },
    alumniOf: { "@type": "CollegeOrUniversity", name: LAU.school },
  },
  dateCreated: "2024",
  creativeWorkStatus: STATUS,
  about: language,
  audience: { "@type": "Audience", audienceType: FOR },
  locationCreated: { "@type": "Place", name: `${CITY}, ${COUNTRY}` },
  keywords: [
    "sign language glove",
    "smart glove",
    LANGUAGE,
    "assistive technology",
    ARABIC,
    ...PARTS.map((p) => p.name.toLowerCase()),
  ].join(", "),
  isBasedOn: {
    "@type": "CreativeWork",
    name: LAU.title,
    url: LAU.url,
    author: LAU.authors.map((name) => ({ "@type": "Person", name })),
    sourceOrganization: {
      "@type": "CollegeOrUniversity",
      name: LAU.school,
      url: LAU.schoolUrl,
    },
  },
});

/**
 * The page's JSON-LD.
 * @param {object} options
 * @param {object} options.page the page, from pages.js
 * @param {string} options.image the preview card's full address
 */
export function structuredData({ page, image }) {
  const url = `${SITE}${page.path}`;
  const inLanguage = page.lang ?? "en";
  const graph = [
    organization,
    project(image),
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: NAME,
      alternateName: OTHER_SPELLINGS,
      url: `${SITE}/`,
      inLanguage: ["en", "ar"],
      publisher: { "@id": ORG },
    },
    {
      "@type": page === PAGES.contact ? "ContactPage" : "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      inLanguage,
      isPartOf: { "@id": `${SITE}/#website` },
      about: { "@id": ENTITY_ID },
      primaryImageOfPage: { "@type": "ImageObject", contentUrl: image },
      dateModified: UPDATED,
    },
  ];
  if (page === PAGES.questions) graph.push(faq(url, QUESTIONS, inLanguage));
  if (page === PAGES.ar) graph.push(faq(url, QUESTIONS_AR, inLanguage));
  if (page === PAGES.press) graph.push(...pictures);
  if (page === PAGES.guide)
    graph.push({
      "@type": "Article",
      "@id": `${url}#article`,
      headline: page.title,
      description: page.description,
      image,
      inLanguage,
      datePublished: UPDATED,
      dateModified: UPDATED,
      author: { "@id": ORG },
      publisher: { "@id": ORG },
      about: language,
      mentions: { "@id": ENTITY_ID },
      citation: GUIDE_SOURCES.map(({ text, href }) => ({
        "@type": "CreativeWork",
        name: text,
        url: href,
      })),
      mainEntityOfPage: { "@id": `${url}#webpage` },
    });
  if (page.nav || page === PAGES.guide)
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        [NAME, `${SITE}/`],
        [page.nav ?? LANGUAGE, url],
      ].map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    });
  return { "@context": "https://schema.org", "@graph": graph };
}
