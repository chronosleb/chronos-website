// E-Shara: the facts both sites read (src/data/eshara.js), the word and the
// hand on its own site (eshara/), and the Worker that joins its addresses.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  CAPSTONE_FACTS_AR,
  PARTS_AR,
  QUESTIONS_AR,
  REASONS_AR,
  STEPS_AR,
  STORY_AR,
} from "../../eshara/src/data/arabic.js";
import { COUNT, FINGERS } from "../../eshara/src/data/fingers.js";
import {
  GLOVE_QUESTIONS,
  GLOVE_QUESTIONS_AR,
  GLOVES,
  GLOVES_AR,
} from "../../eshara/src/data/gloves.js";
import { GUIDE, GUIDE_AR } from "../../eshara/src/data/guide.js";
import { NAV, PAGES, twinOf } from "../../eshara/src/data/pages.js";
import { GROUND, INK } from "../../eshara/src/data/theme.js";
import { LETTERS, outline } from "../../eshara/src/scripts/word.js";
import { HOME, moved, OTHER_NAMES } from "../../eshara/worker.js";
import { findKey } from "../../scripts/indexnow.mjs";
import * as facts from "../../src/data/eshara.js";

const root = path.resolve(import.meta.dirname, "../..");
const everything = JSON.stringify([
  Object.values(facts),
  GUIDE,
  GLOVES,
  GLOVE_QUESTIONS,
  Object.values(PAGES),
]);

test("E-Shara never claims to be the first, or a price, or a score", () => {
  // Other sign language gloves came earlier, in Lebanon too. "The first
  // version" is the capstone.
  assert.doesNotMatch(everything, /\b(world|lebanon|region)[’']s first\b/i);
  assert.doesNotMatch(everything, /\bthe first (?!version)/i);
  assert.doesNotMatch(everything, /\bthe original (e-?shara|ishara|glove)/i);
  assert.doesNotMatch(everything, /\$|\bUSD\b|\d ?%/);
});

test("the capstone's four authors and adviser are credited", () => {
  assert.equal(facts.LAU.authors.length, 4);
  assert.ok(facts.LAU.authors.includes(facts.CONTINUED_BY));
  const [capstone] = facts.STORY;
  for (const name of [...facts.LAU.authors, facts.LAU.adviser])
    assert.ok(capstone.text.includes(name), name);
  assert.equal(capstone.link.href, facts.LAU.url);
});

test("questions ask, and answers stay short enough to quote", () => {
  for (const { q, a } of [...facts.QUESTIONS, ...GUIDE, ...GLOVE_QUESTIONS]) {
    assert.match(q, /\?$/, q);
    assert.ok(a.length <= 400, `${q}: ${a.length} characters`);
  }
  for (const { q } of [...QUESTIONS_AR, ...GUIDE_AR, ...GLOVE_QUESTIONS_AR])
    assert.match(q, /؟$/, q);
});

test("the Arabic keeps step with the English", () => {
  assert.equal(CAPSTONE_FACTS_AR.length, facts.CAPSTONE_FACTS.length);
  assert.equal(QUESTIONS_AR.length, facts.QUESTIONS.length);
  // Sources and links are the same pages in both languages.
  const hrefs = (items) =>
    items.map(({ source, link, more }) =>
      [source, link, more].map((l) => l?.href.replace(/^\/ar\//, "/")),
    );
  for (const [ar, en] of [
    [GUIDE_AR, GUIDE],
    [GLOVE_QUESTIONS_AR, GLOVE_QUESTIONS],
    [GLOVES_AR, GLOVES],
    [STORY_AR, facts.STORY],
    [QUESTIONS_AR, facts.QUESTIONS],
  ])
    assert.deepEqual(hrefs(ar), hrefs(en));
  assert.equal(PARTS_AR.length, facts.PARTS.length);
  assert.equal(STEPS_AR.length, facts.STEPS.length);
  assert.equal(STORY_AR.length, facts.STORY.length);
  assert.equal(REASONS_AR.length, facts.REASONS.length);
});

test("every page has its twin in the other language", () => {
  for (const page of Object.values(PAGES)) {
    const twin = twinOf(page);
    assert.ok(twin, page.path);
    assert.notEqual(twin.lang, page.lang, page.path);
    assert.equal(twinOf(twin), page);
  }
  assert.deepEqual(NAV.ar.map(twinOf), NAV.en);
});

test("titles and descriptions fit a search result", () => {
  for (const { path: at, title, description } of Object.values(PAGES)) {
    assert.ok(title.length <= 62, `${at} title: ${title.length}`);
    assert.ok(description.length <= 175, `${at}: ${description.length}`);
  }
});

test("the word is written in full: five letters for five fingers", () => {
  assert.equal(LETTERS.join(""), facts.ARABIC);
  assert.equal(FINGERS.length, LETTERS.length);
  assert.equal(COUNT.length, FINGERS.length + 1);
});

test("a letter lowers as it bends, and stays on its line", () => {
  const ys = (d) =>
    [...d.matchAll(/(-?\d+) (-?\d+)/g)].map(([, , y]) => Number(y));
  LETTERS.forEach((letter, i) => {
    const [up, down] = [ys(outline(i)), ys(outline(i, 1))];
    assert.ok(Math.min(...down) > Math.min(...up) + 100, `${letter} lowers`);
    assert.equal(Math.max(...down), Math.max(...up), `${letter}'s foot stays`);
  });
});

test("no press leaves the middle finger standing alone", async () => {
  globalThis.matchMedia = () => ({ matches: true });
  const { fold } = await import("../../eshara/src/scripts/hand.js");
  const [INDEX, MIDDLE, RING] = [1, 2, 3];
  // Every hand the presses can reach from the open one.
  const seen = new Set(["00000"]);
  for (const hand of seen)
    for (const finger of [0, 1, 2, 3, 4]) {
      const next = [...hand].map(Number);
      fold(next, finger);
      assert.ok(
        next[MIDDLE] || !next[INDEX] || !next[RING],
        `${hand}, finger ${finger} -> ${next.join("")}`,
      );
      seen.add(next.join(""));
    }
  assert.ok(seen.has("11111"), "a fist can be reached");
});

test("the stylesheet, the icon and the pictures share one ground and size", () => {
  const read = (file) =>
    fs.readFileSync(path.join(root, "eshara", file), "utf8");
  const css = read("src/styles/site.css");
  const icon = read("public/icon.svg");
  const hand = JSON.parse(read("src/data/hand.json"));
  assert.ok(css.includes(`--ground: ${GROUND};`));
  assert.ok(css.includes(`--ink: ${INK};`));
  assert.ok(icon.includes(GROUND) && icon.includes(INK));
  assert.match(css, new RegExp(`aspect-ratio: ${hand.size[0]} / \\d+;`));
});

test("the other spellings' addresses lead to one site, for good", () => {
  for (const host of OTHER_NAMES)
    assert.equal(
      moved(`http://${host}/press/?a=1`),
      `https://${HOME}/press/?a=1`,
    );
  assert.equal(moved(`https://${HOME}/`), null);
  assert.equal(new URL(facts.SITE).hostname, HOME);
});

test("its IndexNow key is its own", () => {
  const key = findKey(path.join(root, "eshara/public"));
  assert.notEqual(key, findKey());
  assert.ok(fs.existsSync(path.join(root, "eshara/public", `${key}.txt`)));
});
