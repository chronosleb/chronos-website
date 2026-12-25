// src/data/questions.js: the questions and answers that the pages show, that
// structured data gives search engines (FAQPage) and that llms.txt gives AI
// tools. AI assistants quote these as they are, so they stay plain facts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { programs } from "../../src/data/programs.js";
import {
  BY_PROGRAM,
  FINAL_YEAR,
  GENERAL,
  PRINTING,
  SERVICES,
  answerText,
  questionsFor,
} from "../../src/data/questions.js";
import { ROUTES } from "../../src/data/routes.js";

const ALL = [
  ...GENERAL,
  ...Object.values(BY_PROGRAM).flat(),
  ...PRINTING,
  ...FINAL_YEAR,
  ...SERVICES,
];

test("every question asks, and every answer is a short plain fact", () => {
  for (const { q, a } of ALL) {
    assert.match(q, /\?$/, q);
    assert.ok(a.length > 0 && a.length <= 400, `${q}: ${a.length} characters`);
    // The hedges the SEO-GEO roadmap (item 2) took off the site.
    assert.doesNotMatch(
      a,
      /launch(es)? gradually|will be published|to be confirmed|not a claim/i,
      q,
    );
    // No prices but the Pre-University Program's (Rami, 2026-12-25): the
    // owners keep the others off the site.
    if (a !== `${programs[0].price}.`)
      assert.doesNotMatch(a, /\$|\bUSD\b|\bLBP\b|\bfees?\b|\bprices?\b/i, q);
  }
});

test("the Pre-University Program's dates agree wherever they're written", () => {
  const { sessionDays, starts, ends, duration, price } = programs[0];
  const days = [];
  for (const [part, month] of [
    [sessionDays.split("; ")[0], "2026-12"],
    [sessionDays.split("; ")[1], "2027-01"],
  ])
    for (const [, weekday, day] of part.matchAll(/(\w{3}) (\d{1,2})\b/g)) {
      const date = `${month}-${day.padStart(2, "0")}`;
      const name = new Date(`${date}T12:00Z`).toLocaleDateString("en-GB", {
        weekday: "short",
        timeZone: "UTC",
      });
      assert.equal(weekday, name, date);
      days.push(date);
    }
  assert.equal(duration, `${days.length} sessions`);
  assert.ok(price.endsWith(`the ${days.length} sessions`));
  assert.equal(days[0], starts);
  assert.equal(days.at(-1), ends);
});

test("each program has questions, and no page asks the same thing twice", () => {
  for (const p of programs) assert.ok(BY_PROGRAM[p.n]?.length, p.title);
  for (const route of ROUTES) {
    const asked = questionsFor(route.name).map(({ q }) => q);
    assert.equal(new Set(asked).size, asked.length, route.name);
  }
});

test("links go to a page of the site or to an https address", () => {
  const names = new Set(ROUTES.map((r) => r.name));
  for (const item of ALL.filter(({ link }) => link)) {
    const { to, href } = item.link;
    assert.ok(to ? names.has(to) : /^https:\/\//.test(href), item.q);
    const text = answerText(item, (name) => `https://example.test/${name}/`);
    assert.ok(text.startsWith(item.a) && text.length > item.a.length, item.q);
  }
});
