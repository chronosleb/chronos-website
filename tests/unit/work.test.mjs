// src/data/work.js: the Work page's projects, written from the company
// profile (see the file's own note). The page is public, so what the owners
// keep off it is checked here too.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import * as work from "../../src/data/work.js";

const { AREAS, WORK, WORK_GROUPS } = work;
const PICTURES = new URL("../../src/assets/work/", import.meta.url);

test("every project is in a group, once, with its words", () => {
  const groups = new Set(WORK_GROUPS.map((g) => g.id));
  assert.equal(new Set(WORK.map((p) => p.id)).size, WORK.length);
  for (const p of WORK) {
    assert.ok(groups.has(p.group), p.id);
    assert.ok(p.title && p.card && p.summary && p.for, p.id);
  }
  for (const g of groups)
    assert.ok(
      WORK.some((p) => p.group === g),
      g,
    );
});

test("every picture is there, and none is left over", () => {
  const named = WORK.flatMap((p) => p.pictures ?? []).flatMap((p) =>
    [p.file, p.tile].filter(Boolean),
  );
  assert.deepEqual(
    fs.readdirSync(PICTURES).sort(),
    ["cover.jpg", ...named].sort(),
  );
});

test("an area that points at this page points at something on it", () => {
  const ids = new Set(
    ["record", ...WORK_GROUPS, ...WORK].map((x) => x.id ?? x),
  );
  for (const { href } of AREAS)
    assert.ok(href.startsWith("/") || ids.has(href.slice(1)), href);
});

test("no prices, no partner's name and no old name of the glove", () => {
  assert.doesNotMatch(JSON.stringify(work), /\$\d|\bUSD\b|INJAZ|Ishara/i);
});
