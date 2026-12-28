// The small copies of the homepage's films (src/assets/small/,
// scripts/make-small-film.mjs), and what a first visit has to fetch before the
// opening and the lab can be scrolled.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { STILLS } from "../../src/scripts/home/letters.js";

const assets = path.resolve(import.meta.dirname, "..", "..", "src", "assets");
const count = (pattern) => fs.globSync(pattern, { cwd: assets }).length;
const size = (...file) => fs.statSync(path.join(assets, "small", ...file)).size;
const MACHINES = ["software", "mechanism", "robot", "print", "glove"];
const three = (i) => `${String(i).padStart(3, "0")}.avif`;

test("every picture of the opening and the lab has a small copy", async () => {
  // Named by their place in the film: the page takes them in that order.
  const same = (small, large) =>
    assert.deepEqual(
      fs.readdirSync(path.join(assets, "small", small)).sort(),
      Array.from({ length: count(large) }, (_, i) => three(i)),
      small,
    );
  for (const aspect of ["wide", "tall"])
    for (const shot of [0, 1, 3, 4])
      same(`${aspect}-${shot}`, `journey/${aspect}/${shot}-*.avif`);
  for (const kind of MACHINES) same(kind, `exhibits/${kind}/*.avif`);
  for (const [name, width] of [
    ["wide-0", 880],
    ["tall-0", 432],
    ["robot", 640],
  ]) {
    const picture = await sharp(
      path.join(assets, "small", name, "000.avif"),
    ).metadata();
    assert.equal(picture.width, width, name);
  }
});

test("the first picture of every film is light", () => {
  for (const [aspect, limit] of [
    ["wide", 110_000],
    ["tall", 60_000],
  ]) {
    const opening = STILLS.flatMap((list, shot) =>
      list.map((i) => size(`${aspect}-${shot}`, three(i))),
    );
    assert.ok(
      opening.reduce((a, b) => a + b, 0) < limit,
      `${aspect}: ${opening}`,
    );
  }
  const lab = MACHINES.map((kind) =>
    size(kind, three(kind === "glove" ? 10 : 9)),
  );
  assert.ok(lab.reduce((a, b) => a + b, 0) < 65_000, `lab: ${lab}`);
});

test("the small films stay small", () => {
  const all = (pattern) =>
    fs
      .globSync(pattern, { cwd: assets })
      .reduce(
        (sum, file) => sum + fs.statSync(path.join(assets, file)).size,
        0,
      );
  assert.ok(all("small/wide-*/*.avif") < 2_500_000);
  assert.ok(all("small/tall-*/*.avif") < 1_600_000);
  assert.ok(
    all("small/{software,mechanism,robot,print,glove}/*.avif") < 1_600_000,
  );
});
