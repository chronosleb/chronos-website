// Titles, descriptions and structured data (JSON-LD) for every page.
//
// Everything here comes from copy that is visible on the page, or from
// the modules in src/data/. Structured data must match what people can read:
// the address, email and phone (shown on Contact and in the footer), the
// founding date (Our story) and the Pre-University Program's dates (its
// page), but no opening hours, or other dates or prices, until the site
// shows them.
import {
  ALTERNATE_NAME,
  CITY,
  COUNTRY,
  EMAIL,
  FIELDS,
  FOUNDING_DATE,
  GEO,
  LANGUAGES,
  MAP,
  NAME,
  ONE_LINE,
  PHONE,
  LISTINGS,
  PROFILES,
  STREET,
} from "./identity.js";
import { people, personalSites } from "./people.js";
import { programs } from "./programs.js";
import { answerText, questionsFor } from "./questions.js";
import { FILES, MATERIALS, SUMMARY as PRINTING_SUMMARY } from "./printing.js";
import { OFFERS, SUMMARY as SERVICES_SUMMARY } from "./engineering.js";
import {
  FIELDS as PROJECT_FIELDS,
  SUMMARY as FINAL_YEAR_SUMMARY,
} from "./final-year.js";
import { url as pagePath } from "./routes.js";
import { PROJECTS } from "./projects.js";
import { CARDS, FILMS, filmFile } from "./updates.js";

// The name and description come from identity.js, the one place they are
// written (the owners' wording, 2026-12-07).
export const SITE_NAME = NAME;

/** Facts about Chronos that the site shows (header, footer, home page). */
export const ORGANIZATION = {
  name: NAME,
  alternateName: ALTERNATE_NAME,
  description: ONE_LINE,
  country: "LB",
};

const PAGES = {
  home: {
    title: "Chronos — Engineering lab and startup incubator in Lebanon",
    description: ORGANIZATION.description,
  },
  programs: {
    title: "Programs",
    description:
      "Four connected programs at Chronos in Beirut: pre-university and applied-skills training, product development and startup incubation, and engineering services.",
  },
  projects: {
    title: "Projects and product development",
    description:
      "Products and startups in development at Chronos: university projects and Chronos’s own, from idea to production.",
  },
  "e-shara": {
    title: "E-Shara, the Lebanese Sign Language glove",
    description:
      "E-Shara (إشارة) is a glove that translates Lebanese Sign Language: how it works, who builds it, its start at LAU in 2024–25, and how to reach the team in Beirut.",
  },
  work: {
    title: "Our work",
    description:
      "Highlights from the Chronos lab, then our work in robotics, vision, AI and products, and software by our members: what we did on each and who it was for.",
  },
  space: {
    title: "The space",
    description:
      "The lab in Makdisi, Beirut: workbenches, three Bambu Lab 3D printers, seven soldering stations, educational rovers and electronics tools. Visits by appointment.",
  },
  services: {
    title: "Engineering services and 3D printing in Lebanon",
    description:
      "Electronics and embedded design, machines and automation, software, prototyping and 3D printing in Beirut, for factories, startups, farms and institutions, in Lebanon and abroad.",
  },
  "final-year-projects": {
    title: "Final-year project help in Lebanon",
    description:
      "Bring your final-year project to Chronos in Beirut, now: mentorship, the lab and its equipment, fabrication, business models and connections to investors. Any university in Lebanon.",
  },
  about: {
    title: "Our story",
    description:
      "Expertise compounds when people can commit to work that endures. That is the relationship with time behind the name Chronos.",
  },
  contact: {
    title: "Contact",
    description:
      "A program, a project, a technical question, or a collaboration. Tell the team what you have in mind.",
  },
  updates: {
    title: "Updates",
    description:
      "Short films and posts from the Chronos lab in Beirut: why Chronos exists, what we build and who can join.",
  },
  privacy: {
    title: "Privacy policy",
    description:
      "What the Chronos website and the team’s internal tools collect, including Google sign-in, what is kept, and how to ask about it.",
  },
  "coming-soon": {
    title: "Coming soon",
    description:
      "The parts of Chronos that are still being built: the Arabic version, the lab’s film, project records, photography and program dates. Published when ready.",
  },
  "not-found": {
    title: "Page not found",
    description: "The page you asked for doesn’t exist, or it has moved.",
  },
};

const fullTitle = (title) =>
  title.startsWith(SITE_NAME) ? title : `${title} — ${SITE_NAME}`;

/** Title and description of a route from src/data/routes.js (or "not-found"). */
export function pageMeta(route) {
  const program = programs.find((p) => p.n === route?.program);
  if (program) {
    // Search engines cut descriptions at about 200 characters.
    const full = `${program.summary} ${program.aud}. ${program.duration}.`;
    return {
      title: fullTitle(program.title),
      description: full.length <= 200 ? full : program.summary,
    };
  }
  const film = FILMS.find((f) => f.slug === route?.film);
  if (film) return { title: fullTitle(film.title), description: film.text };
  const page = PAGES[route?.name ?? "not-found"];
  return { title: fullTitle(page.title), description: page.description };
}

// --- Structured data ------------------------------------------------------

// schema.org has no type for an incubator, so the organisation is a plain
// Organization and Wikidata's "business incubator" says what kind. It isn't
// an EducationalOrganization (a school): teaching is one part of the work.
const INCUBATOR = "https://www.wikidata.org/wiki/Q1132207";

/** What kind of page each route is; the others are plain WebPages. */
const PAGE_TYPES = {
  about: "AboutPage",
  contact: "ContactPage",
  programs: "CollectionPage",
  projects: "CollectionPage",
  updates: "CollectionPage",
};

/** Pages that are about Chronos itself. */
const ABOUT_CHRONOS = ["home", "about", "contact"];

/**
 * The services that have their own page, by route name: what each page says
 * it offers (src/data/engineering.js and printing.js, src/data/final-year.js). Structured data
 * gives each one as the page's main entity, provided by Chronos in Lebanon.
 */
const SERVICE_PAGES = {
  services: {
    name: "Engineering services",
    serviceType: "Engineering services",
    description: SERVICES_SUMMARY,
    audience: {
      "@type": "BusinessAudience",
      audienceType:
        "Factories, startups, farms, institutions and NGOs, in Lebanon and abroad",
    },
    // What businesses hire Chronos for, as the page lists it.
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Engineering services",
      itemListElement: [
        ...OFFERS.map(([name, what]) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name, description: `${what}.` },
        })),
        // 3D printing, all of it in its own field on the page (printing.js).
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "3D printing",
            serviceType: "3D printing",
            description: PRINTING_SUMMARY,
            keywords: [
              ...MATERIALS.map(([m]) => m),
              ...FILES,
              "prototyping",
              "replacement parts",
              "3D design",
            ].join(", "),
          },
        },
      ],
    },
  },
  "final-year-projects": {
    name: "Final-year project support and incubation",
    serviceType: "Project incubation",
    description: FINAL_YEAR_SUMMARY,
    audience: {
      "@type": "EducationalAudience",
      educationalRole: "University students in Lebanon",
    },
    keywords: ["final-year project", ...PROJECT_FIELDS].join(", "),
  },
};

/**
 * The JSON-LD objects for a page: the organisation and the website on every
 * page, then the page itself, its program, its people and its breadcrumbs.
 * @param {object} options
 * @param {object} [options.route] the route, or nothing for the 404 page
 * @param {URL} options.site the site's base URL
 * @param {string} options.logo the logo's URL path
 */
export function structuredData({ route, site, logo }) {
  const url = (path) => new URL(path, site).href;
  const orgId = url("/#organization");
  const labId = url("/#lab");
  const siteId = url("/#website");
  const telephone = PHONE.replaceAll(" ", "");
  const graph = [
    {
      "@type": "Organization",
      "@id": orgId,
      additionalType: INCUBATOR,
      name: ORGANIZATION.name,
      alternateName: ORGANIZATION.alternateName,
      description: ORGANIZATION.description,
      url: url("/"),
      logo: url(logo),
      // Shown on Our story ("Chronos at a glance").
      foundingDate: FOUNDING_DATE,
      foundingLocation: { "@type": "Place", name: `${CITY}, ${COUNTRY}` },
      // Linked in every page's footer.
      sameAs: [...PROFILES, ...LISTINGS].map(([, href]) => href),
      knowsAbout: FIELDS,
      // Answered on the Contact page ("Which languages…").
      knowsLanguage: LANGUAGES.map(([code]) => code),
      // Shown on the Contact page and in every page's footer, linked to the map.
      address: {
        "@type": "PostalAddress",
        streetAddress: STREET,
        addressLocality: CITY,
        addressCountry: ORGANIZATION.country,
      },
      hasMap: MAP,
      // The lab, as a place people visit (by appointment).
      location: { "@id": labId },
      email: EMAIL,
      telephone,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "general inquiries",
        email: EMAIL,
        telephone,
      },
    },
    {
      // The lab in Makdisi, as a local business: what search engines and
      // maps match against the Business Profile (same name, address, phone).
      // No opening hours until the site shows them (visits are by
      // appointment).
      "@type": "LocalBusiness",
      "@id": labId,
      name: ORGANIZATION.name,
      description: ORGANIZATION.description,
      url: url("/"),
      image: url(logo),
      parentOrganization: { "@id": orgId },
      address: {
        "@type": "PostalAddress",
        streetAddress: STREET,
        addressLocality: CITY,
        addressCountry: ORGANIZATION.country,
      },
      geo: { "@type": "GeoCoordinates", ...GEO },
      hasMap: MAP,
      telephone,
      email: EMAIL,
      areaServed: { "@type": "Country", name: COUNTRY },
      knowsLanguage: LANGUAGES.map(([code]) => code),
    },
    {
      "@type": "WebSite",
      "@id": siteId,
      name: ORGANIZATION.name,
      alternateName: ORGANIZATION.alternateName,
      url: url("/"),
      inLanguage: "en",
      publisher: { "@id": orgId },
    },
  ];
  const data = { "@context": "https://schema.org", "@graph": graph };
  if (!route) return data;

  const pageUrl = url(route.path);
  const program = programs.find((p) => p.n === route.program);
  const crumbs = breadcrumbs(route);
  const project = PROJECTS.find((p) => p.route === route.name);
  const film = FILMS.find((f) => f.slug === route.film);
  const { title, description } = pageMeta(route);
  graph.push({
    "@type": PAGE_TYPES[route.name] ?? "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: title,
    description,
    inLanguage: "en",
    isPartOf: { "@id": siteId },
    ...(ABOUT_CHRONOS.includes(route.name) && { about: { "@id": orgId } }),
    ...(program && { mainEntity: { "@id": `${pageUrl}#program` } }),
    ...(SERVICE_PAGES[route.name] && {
      mainEntity: { "@id": `${pageUrl}#service` },
    }),
    ...(project && { mainEntity: { "@id": project.id } }),
    ...(film && { mainEntity: { "@id": `${pageUrl}#film` } }),
    // The Updates page's cards, in order.
    ...(route.name === "updates" && {
      mainEntity: {
        "@type": "ItemList",
        itemListElement: CARDS.map((card, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: card.title,
          url: url(card.href),
        })),
      },
    }),
    // The Projects page lists the projects that have their own page.
    ...(route.name === "projects" && {
      mainEntity: {
        "@type": "ItemList",
        itemListElement: PROJECTS.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: p.name,
          url: url(pagePath(p.route)),
        })),
      },
    }),
    ...(crumbs.length > 1 && {
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
    }),
  });

  if (program) {
    // Programs 01 and 02 are courses. 03 (product development) and 04
    // (consulting) are services. A course is taught in person at the lab
    // (the address the site gives), on the schedule its page shows.
    const isCourse = ["01", "02"].includes(program.n);
    graph.push({
      "@type": isCourse ? "Course" : "Service",
      "@id": `${pageUrl}#program`,
      name: program.title,
      description: `${program.summary} ${program.detail}`,
      url: pageUrl,
      provider: { "@id": orgId },
      ...(isCourse
        ? {
            audience: { "@type": "Audience", audienceType: program.aud },
            educationalLevel: program.aud,
            teaches: program.subjects,
            hasCourseInstance: {
              "@type": "CourseInstance",
              courseMode: "Onsite",
              courseWorkload: program.schedule,
              ...(program.starts && {
                startDate: program.starts,
                endDate: program.ends,
              }),
              location: {
                "@type": "Place",
                name: `${ORGANIZATION.name}, ${CITY}`,
                address: {
                  "@type": "PostalAddress",
                  streetAddress: STREET,
                  addressLocality: CITY,
                  addressCountry: ORGANIZATION.country,
                },
              },
            },
          }
        : {
            audience: {
              "@type": "BusinessAudience",
              audienceType: program.aud,
            },
          }),
    });
  }

  // The team, as Our story shows it: name and title, and the person's own
  // site where the page links it (with that site's ID for them). Nobody is
  // a founder until the owners decide (docs/ENTITY-FACTS.md).
  if (route.name === "about")
    for (const [name, title] of people) {
      const site = personalSites[name];
      graph.push({
        "@type": "Person",
        ...(site && { "@id": site.id, url: site.url, sameAs: site.profiles }),
        name,
        jobTitle: title,
        memberOf: { "@id": orgId },
      });
    }

  // A service with its own page: what the page says it offers, where.
  const service = SERVICE_PAGES[route.name];
  if (service)
    graph.push({
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      ...service,
      url: pageUrl,
      provider: { "@id": orgId },
      areaServed: { "@type": "Country", name: COUNTRY },
    });

  // A project with its own page (projects.js): what it is, who started it,
  // where it stands. Only what the page says.
  if (project)
    graph.push({
      "@type": "CreativeWork",
      // The same address as on the project's own site, so search engines
      // read the two pages as one thing.
      "@id": project.id,
      name: project.name,
      alternateName: project.otherNames,
      description: project.summary,
      url: project.site,
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      creator: { "@id": orgId },
      // The university project it continues, with its authors, as the page
      // credits them.
      isBasedOn: {
        "@type": "CreativeWork",
        name: project.basedOn.title,
        url: project.basedOn.url,
        author: project.basedOn.authors.map((name) => ({
          "@type": "Person",
          name,
        })),
        sourceOrganization: {
          "@type": "CollegeOrUniversity",
          name: project.basedOn.school,
          url: project.basedOn.schoolUrl,
        },
      },
      dateCreated: project.started,
      creativeWorkStatus: project.status,
      about: { "@type": "Language", name: project.about },
      locationCreated: { "@type": "Place", name: `${CITY}, ${COUNTRY}` },
      keywords: project.keywords.join(", "),
    });

  // A film's own page: the film, for Google's video results. Its words are
  // on the page, and its first showing was the post the page links to.
  if (film)
    graph.push({
      "@type": "VideoObject",
      "@id": `${pageUrl}#film`,
      name: film.title,
      description: film.text,
      url: pageUrl,
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      contentUrl: url(filmFile(film.slug, "film.mp4")),
      thumbnailUrl: url(filmFile(film.slug, "still.webp")),
      uploadDate: film.published,
      duration: `PT${Math.floor(film.seconds / 60)}M${film.seconds % 60}S`,
      width: 720,
      height: 1280,
      inLanguage: "ar",
      transcript: film.words.join(" "),
      publisher: { "@id": orgId },
      about: { "@id": orgId },
    });

  // The questions the page shows (questions.js), as a FAQPage that is part
  // of the page. AI tools quote answers like these as they are.
  const questions = questionsFor(route.name);
  if (questions.length)
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#questions`,
      isPartOf: { "@id": `${pageUrl}#webpage` },
      inLanguage: "en",
      mainEntity: questions.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: answerText(item, (name) => url(pagePath(name))),
        },
      })),
    });

  if (crumbs.length > 1)
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: crumbs.map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: url(path),
      })),
    });

  return data;
}

/**
 * A page's breadcrumb trail, Home first: [[name, path], …]. The structured
 * data's BreadcrumbList and the visible trail on the redesign's subpages both
 * read this, so they always match. Empty for the home page and the 404 page.
 * @param {object} [route] the route (routes.js), or nothing for the 404 page
 * @returns {[string, string][]}
 */
export function breadcrumbs(route) {
  if (!route || route.name === "home") return [];
  const home = ["Home", "/"];
  const program = programs.find((p) => p.n === route.program);
  if (program)
    return [home, ["Programs", "/programs/"], [program.title, route.path]];
  if (route.name === "final-year-projects") {
    const pd = programs.find((p) => p.n === "03");
    return [
      home,
      ["Programs", "/programs/"],
      [pd.title, `/programs/${pd.slug}/`],
      ["Final-year projects", route.path],
    ];
  }
  if (route.name === "e-shara")
    return [home, ["Projects", "/projects/"], ["E-Shara", route.path]];
  if (route.name === "services") return [home, ["Services", route.path]];
  const film = FILMS.find((f) => f.slug === route.film);
  if (film) return [home, ["Updates", "/updates/"], [film.title, route.path]];
  return [home, [PAGES[route.name].title, route.path]];
}
