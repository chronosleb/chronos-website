// llms-full.txt: everything the site says, in one plain text file, from the
// same facts as the pages.
import {
  CAPSTONE_FACTS,
  LAU,
  NAME,
  ONE_LINE,
  PARAGRAPH,
  PARTS,
  QUESTIONS,
  REASONS,
  STEPS,
  STORY,
} from "../../../src/data/eshara.js";
import { EMAIL, PHONE } from "../../../src/data/identity.js";
import {
  CAPSTONE_FACTS_AR,
  PARAGRAPH_AR,
  PARTS_AR,
  QUESTIONS_AR,
  STEPS_AR,
  STORY_AR,
} from "../data/arabic.js";
import {
  GLOVE_QUESTIONS,
  GLOVE_QUESTIONS_AR,
  GLOVES,
  GLOVES_AR,
} from "../data/gloves.js";
import { GUIDE, GUIDE_AR } from "../data/guide.js";
import { PAGES, UPDATED } from "../data/pages.js";

export function GET({ site }) {
  const at = (page) => `Page: ${new URL(page.path, site).href}`;
  const list = (items) => items.map(({ name, text }) => `- ${name}: ${text}`);
  const answers = (items) =>
    items.flatMap(({ q, a, source, link }) => [
      `### ${q}`,
      "",
      a,
      ...[source, link]
        .filter(Boolean)
        .map(({ text, href }) => `Source: ${text}, ${href}`),
      "",
    ]);
  const steps = (items) =>
    items.map(
      ({ when, title, text, link }) =>
        `- ${when}, ${title}: ${text}${link ? ` (${link.href})` : ""}`,
    );
  const text = [
    `# ${NAME}, in full`,
    "",
    `> ${ONE_LINE}`,
    "",
    PARAGRAPH,
    "",
    `Updated: ${UPDATED}`,
    "",
    "## How it works",
    at(PAGES.how),
    "",
    ...list(STEPS),
    "",
    "### Parts",
    "",
    ...list(PARTS),
    "",
    `### What the first version showed (${LAU.url})`,
    "",
    ...CAPSTONE_FACTS.map((fact) => `- ${fact}`),
    "",
    "## Story",
    at(PAGES.story),
    "",
    ...steps(STORY),
    "",
    "## Questions",
    at(PAGES.questions),
    "",
    ...answers(QUESTIONS),
    `## ${PAGES.guide.title}`,
    at(PAGES.guide),
    "",
    ...answers(GUIDE),
    `## ${PAGES.gloves.title}`,
    at(PAGES.gloves),
    "",
    ...answers(GLOVE_QUESTIONS),
    "### Six gloves, from 1983 to today",
    "",
    ...steps(GLOVES),
    "",
    "## Contact",
    at(PAGES.contact),
    "",
    `Email ${EMAIL}, WhatsApp ${PHONE}.`,
    "",
    ...REASONS.map(({ who, text }) => `- ${who}: ${text}`),
    "",
    "## بالعربية",
    at(PAGES.ar),
    "",
    PARAGRAPH_AR,
    "",
    `## ${PAGES.arHow.title}`,
    at(PAGES.arHow),
    "",
    ...list(STEPS_AR),
    "",
    ...list(PARTS_AR),
    "",
    ...CAPSTONE_FACTS_AR.map((fact) => `- ${fact}`),
    "",
    `## ${PAGES.arStory.title}`,
    at(PAGES.arStory),
    "",
    ...steps(STORY_AR),
    "",
    `## ${PAGES.arQuestions.title}`,
    at(PAGES.arQuestions),
    "",
    ...answers(QUESTIONS_AR),
    `## ${PAGES.arGuide.title}`,
    at(PAGES.arGuide),
    "",
    ...answers(GUIDE_AR),
    `## ${PAGES.arGloves.title}`,
    at(PAGES.arGloves),
    "",
    ...answers(GLOVE_QUESTIONS_AR),
    ...steps(GLOVES_AR),
    "",
  ].join("\n");
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
