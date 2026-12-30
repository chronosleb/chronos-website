// The opening's picture, the small copies of the lab's films (src/assets/small/,
// scripts/make-small-film.mjs), and what a first visit has to fetch before the
// lab can be scrolled.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";

const assets = path.resolve(import.meta.dirname, "..", "..", "src", "assets");
const count = (pattern) => fs.globSync(pattern, { cwd: assets }).length;
const size = (...file) => fs.statSync(path.join(assets, "small", ...file)).size;
const MACHINES = ["software", "mechanism", "robot", "print", "glove"];
const three = (i) => `${String(i).padStart(3, "0")}.avif`;

test("every picture of the lab has a small copy", async () => {
  // Named by their place in the film: the page takes them in that order.
  const same = (small, large) =>
    assert.deepEqual(
      fs.readdirSync(path.join(assets, "small", small)).sort(),
      Array.from({ length: count(large) }, (_, i) => three(i)),
      small,
    );
  for (const kind of MACHINES) same(kind, `exhibits/${kind}/*.avif`);
  for (const [name, width] of [["robot", 560]]) {
    const picture = await sharp(
      path.join(assets, "small", name, "000.avif"),
    ).metadata();
    assert.equal(picture.width, width, name);
  }
});

// Its page needs them in these shapes (home.css); their weight in the build is
// checked by scripts/check-budgets.mjs.
test("the opening has a print for each shape of screen, large enough and light", async () => {
  for (const [name, shape, width, limit] of [
    ["phone", 450 / 964, 1125, 115_000],
    ["short", 550 / 754, 1100, 115_000],
    ["wide-2120", 2120 / 1168, 2120, 130_000],
    ["wide-3180", 2120 / 1168, 3180, 220_000],
  ]) {
    const file = path.join(assets, "home", `table-${name}.webp`);
    const print = await sharp(file).metadata();
    assert.ok(print.width >= width, `${name}: ${print.width} wide`);
    assert.ok(
      Math.abs(print.width / print.height / shape - 1) < 0.004,
      `${name}: ${print.width} x ${print.height}`,
    );
    assert.ok(fs.statSync(file).size < limit, name);
  }
});

test("the first picture of every film is light", () => {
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
  assert.ok(
    all("small/{software,mechanism,robot,print,glove}/*.avif") < 1_600_000,
  );
});
