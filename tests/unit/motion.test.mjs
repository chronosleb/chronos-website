// The maps of the motion between each film's pictures (src/assets/motion/,
// scripts/make-motion.mjs): every film has one, made for as many pictures as
// it has now. After changing a film's pictures, run the script again.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";

const assets = path.resolve(import.meta.dirname, "..", "..", "src", "assets");

const films = {};
for (const file of fs.globSync("{journey,exhibits}/*/*.avif", {
  cwd: assets,
})) {
  const [set, kind, name] = file.split(path.sep);
  const film = set === "journey" ? `${kind}-${name.split("-")[0]}` : kind;
  (films[film] ??= []).push(file);
}
// The rover story, and its turntable, whose last picture leads to its first.
const rover = (kind) =>
  fs.globSync(`rover-story/${kind}/*.avif`, { cwd: assets }).sort();
films["rover-story"] = rover("story");
films["rover-turn"] = [...rover("turn"), rover("turn")[0]];

test("every film has a map of its motion, for all its pictures", async () => {
  const maps = fs.readdirSync(path.join(assets, "motion")).sort();
  assert.deepEqual(
    maps,
    Object.keys(films)
      .map((name) => `${name}.webp`)
      .sort(),
  );
  for (const [name, files] of Object.entries(films)) {
    const picture = await sharp(path.join(assets, files[0])).metadata();
    const map = await sharp(
      path.join(assets, "motion", `${name}.webp`),
    ).metadata();
    const rows = Math.round(picture.height / 20);
    assert.equal(map.width, Math.round(picture.width / 20), name);
    assert.equal(map.height, rows * (files.length - 1), name);
  }
});
