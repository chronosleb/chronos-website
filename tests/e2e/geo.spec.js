// AI search: llms.txt summarises the site from the same data as the pages.
import { EMAIL, PHONE, PROFILES } from "../../src/data/identity.js";
import { programs } from "../../src/data/programs.js";
import {
  BY_PROGRAM,
  FINAL_YEAR,
  GENERAL,
  PRINTING,
  SERVICES,
} from "../../src/data/questions.js";
import { ROUTES } from "../site.js";
import { expect, test } from "./helpers.js";

test("llms.txt names Chronos, links every program, and invents nothing", async ({
  request,
}) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  const text = await response.text();
  expect(text).toMatch(/^# Chronos\n\n> /);
  for (const p of programs) {
    const route = ROUTES.find((r) => r.program === p.n);
    expect(text).toContain(`[${p.title}](`);
    expect(text).toContain(`${route.path})`);
    expect(text).toContain(p.aud);
  }
  for (const name of [
    "about",
    "projects",
    "space",
    "services",
    "final-year-projects",
    "contact",
  ])
    expect(text).toContain(`${ROUTES.find((r) => r.name === name).path})`);
  // The only contact details are the public ones (src/data/identity.js).
  expect(text).toContain(EMAIL);
  expect(text).toContain(PHONE);
  expect(text).toContain("Founded December 2026 in Beirut, Lebanon.");
  expect(text).toContain("Address: VFWM+H44, Makdisi, Beirut, Lebanon.");
  // Facts instead of hedges (SEO-GEO roadmap, item 2): where each program
  // stands, how to visit, and what the lab has.
  for (const p of programs) expect(text).toContain(p.status);
  expect(text).toContain("Visits to the lab are by appointment.");
  expect(text).toContain("## Projects\n\n- [E-Shara](");
  expect(text).toContain(
    "Registered in Lebanon as a mutual society (مؤسسة تعاضدية).",
  );
  expect(text).toContain("Works in English, Arabic and French.");
  expect(text).toContain(`Sign-up form: ${programs[0].signup}`);
  // Every question and answer (questions.js), under "## Questions".
  const questions = text.slice(text.indexOf("## Questions"));
  expect(questions).toContain("### 3D printing");
  expect(questions).toContain("### Final-year projects");
  expect(questions).toContain("### Engineering services");
  for (const item of [
    ...GENERAL,
    ...Object.values(BY_PROGRAM).flat(),
    ...PRINTING,
    ...FINAL_YEAR,
    ...SERVICES,
  ])
    expect(questions).toContain(`- ${item.q} ${item.a}`);
  expect(text).toMatch(/^In the lab: 3 Bambu Lab A1 Combo 3D printers, /m);
  expect(text).not.toMatch(
    /launch(es)? gradually|will be published|to be confirmed/i,
  );
  // Our profiles are listed too, and TikTok's address has an @ in it.
  let rest = text.replaceAll(EMAIL, "").replaceAll(PHONE, "");
  for (const [, href] of PROFILES) {
    expect(text).toContain(href);
    rest = rest.replaceAll(href, "");
  }
  expect(rest).not.toMatch(/@|\+961|\bphone:/i);
});
