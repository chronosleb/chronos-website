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
import { QUESTIONS_AR } from "../data/arabic.js";
import { GUIDE } from "../data/guide.js";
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
    ...STORY.map((s) => `- ${s.when}, ${s.title}: ${s.text}`),
    "",
    "## Questions",
    at(PAGES.questions),
    "",
    ...answers(QUESTIONS),
    `## ${PAGES.guide.title}`,
    at(PAGES.guide),
    "",
    ...answers(GUIDE),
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
    ...answers(QUESTIONS_AR),
  ].join("\n");
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
