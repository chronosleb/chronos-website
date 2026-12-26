// llms.txt (https://llmstxt.org/): a short, plain summary of the site for AI
// tools, generated from src/data so it never disagrees with the pages.
import {
  CITY,
  COUNTRY,
  DESCRIPTION,
  EMAIL,
  FOUNDED,
  LANGUAGES,
  LEGAL_FORM,
  LEGAL_FORM_NATIVE,
  PHONE,
  PROFILES,
  STREET,
  VISITS,
} from "../data/identity.js";
import { equipment } from "../data/equipment.js";
import { PROJECTS } from "../data/projects.js";
import { ROUTES } from "../data/routes.js";
import { ORGANIZATION, SITE_NAME, pageMeta } from "../data/seo.js";
import { programs } from "../data/programs.js";
import { FILMS } from "../data/updates.js";
import { PROJECT_QUESTIONS } from "../data/eshara.js";
import {
  BY_PROGRAM,
  FINAL_YEAR,
  GENERAL,
  PRINTING,
  SERVICES,
  answerText,
} from "../data/questions.js";

export function GET({ site }) {
  const url = (path) => new URL(path, site).href;
  const pageUrl = (name) => url(ROUTES.find((r) => r.name === name).path);
  const names = LANGUAGES.map(([, name]) => name);
  const languages = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const page = (name) => {
    const route = ROUTES.find((r) => r.name === name);
    const { title, description } = pageMeta(route);
    return `- [${title.replace(` — ${SITE_NAME}`, "")}](${url(route.path)}): ${description}`;
  };
  const program = (p) => {
    const route = ROUTES.find((r) => r.program === p.n);
    return `- [${p.title}](${url(route.path)}): ${p.summary} For: ${p.aud}. Format: ${p.duration}. ${p.schedule}. ${p.status}${p.signup ? ` Sign-up form: ${p.signup}` : ""}`;
  };
  const text = [
    `# ${ORGANIZATION.name}`,
    "",
    `> ${ORGANIZATION.description}`,
    "",
    DESCRIPTION.join("\n\n"),
    "",
    `Founded ${FOUNDED} in ${CITY}, ${COUNTRY}. Registered in Lebanon as a ${LEGAL_FORM} (${LEGAL_FORM_NATIVE.text}). Works in ${languages}. ${VISITS}. Contact: ${EMAIL}, WhatsApp ${PHONE}, or the contact page. Address: ${STREET}, ${CITY}, ${COUNTRY}.`,
    "",
    `Official profiles: ${PROFILES.map(([name, href]) => `${name} ${href}`).join(", ")}.`,
    "",
    `In the lab: ${equipment.map(([, name]) => name[0].toLowerCase() + name.slice(1)).join(", ")}.`,
    "",
    "## Programs",
    "",
    ...programs.map(program),
    "",
    "## Projects",
    "",
    ...PROJECTS.map(
      (p) =>
        `- [${p.name}](${pageUrl(p.route)}): ${p.summary} Also written ${p.otherNames.join(", ")}. Its own site: ${p.site}/`,
    ),
    "",
    "## About Chronos",
    "",
    ...[
      "about",
      "projects",
      "space",
      "services",
      "final-year-projects",
      "updates",
      ...FILMS.map((film) => `film-${film.slug}`),
      "contact",
    ].map(page),
    "",
    "## Questions",
    "",
    ...[
      ["About Chronos", GENERAL],
      ...programs.map((p) => [p.title, BY_PROGRAM[p.n] ?? []]),
      ["E-Shara", PROJECT_QUESTIONS],
      ["Engineering services", SERVICES],
      ["Final-year projects", FINAL_YEAR],
      ["3D printing", PRINTING],
    ].flatMap(([heading, items]) => [
      `### ${heading}`,
      "",
      ...items.map((item) => `- ${item.q} ${answerText(item, pageUrl)}`),
      "",
    ]),
  ].join("\n");
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
