// llms.txt (https://llmstxt.org/): what E-Shara is and where to read more, for
// AI tools, from the same facts as the pages. The full text is llms-full.txt.
import {
  ADDRESS,
  FOR,
  LAU,
  NAME,
  ONE_LINE,
  OTHER_SPELLINGS,
  PARAGRAPH,
  STATUS,
} from "../../../src/data/eshara.js";
import { EMAIL, PHONE } from "../../../src/data/identity.js";
import { PAGES, UPDATED } from "../data/pages.js";

export function GET({ site }) {
  const url = (path) => new URL(path, site).href;
  const list = (lang) =>
    Object.values(PAGES)
      .filter((p) => (p.lang ?? "en") === lang)
      .map((p) => `- [${p.title}](${url(p.path)}): ${p.description}`);
  const text = [
    `# ${NAME}`,
    "",
    `> ${ONE_LINE}`,
    "",
    PARAGRAPH,
    "",
    `- Also written: ${OTHER_SPELLINGS.join(", ")}`,
    `- Status: ${STATUS}`,
    `- For: ${FOR}`,
    `- Developed by: Chronos, https://chronosleb.com/`,
    `- First version: ${LAU.title}, ${LAU.school}, ${LAU.year}, by ${LAU.authors.join(", ")}; ${LAU.url}`,
    `- Contact: ${EMAIL}, WhatsApp ${PHONE}`,
    `- Address: ${ADDRESS}`,
    `- Not to be confused with: Eshara, an avatar platform for Arabic sign language from the United Arab Emirates`,
    `- Updated: ${UPDATED}`,
    "",
    "## Pages",
    "",
    ...list("en"),
    "",
    "## بالعربية",
    "",
    ...list("ar"),
    "",
    "## Full text",
    "",
    `- [llms-full.txt](${url("/llms-full.txt")}): every page's facts and answers in one file`,
    "",
  ].join("\n");
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
