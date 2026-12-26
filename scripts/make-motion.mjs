#!/usr/bin/env node
// Writes how things move between each film's pictures, so the site can draw
// the ones in between (src/scripts/redesign/pictures.js).
//
//   node scripts/make-motion.mjs            every film
//   node scripts/make-motion.mjs lab robot  only these
//
// Reads the encoded pictures (encode-film.mjs: run that first) and writes one
// small image per film, src/assets/motion/<film>.webp, made by
// chronos-journey-blender/film/motion.py (needs python3 with OpenCV).
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const assets = path.join(root, "src", "assets");
const out = path.join(assets, "motion");
const python = path.join(root, "chronos-journey-blender", "film", "motion.py");
const only = process.argv.slice(2);
const CELL = 20; // one arrow for every 20 x 20 pixels of the picture

// Every film: { name: [its pictures, in order] }.
const films = {};
for (const file of fs
  .globSync("{journey,exhibits}/*/*.avif", { cwd: assets })
  .sort()) {
  const [set, kind, name] = file.split(path.sep);
  const film = set === "journey" ? `${kind}-${name.split("-")[0]}` : kind;
  (films[film] ??= []).push(path.join(assets, file));
}
// The rover story, and its turntable, whose last picture leads to its first.
for (const kind of ["story", "turn"]) {
  const files = fs
    .globSync(`rover-story/${kind}/*.avif`, { cwd: assets })
    .sort()
    .map((file) => path.join(assets, file));
  if (files.length)
    films[`rover-${kind}`] = kind === "turn" ? [...files, files[0]] : files;
}

fs.mkdirSync(out, { recursive: true });
const make = async (name) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), `motion-${name}-`));
  const { width, height } = await sharp(films[name][0]).metadata();
  for (const [i, file] of films[name].entries())
    await sharp(file)
      .resize(width / 2)
      .png({ compressionLevel: 1 })
      .toFile(path.join(folder, `${String(i).padStart(3, "0")}.png`));
  const map = path.join(folder, "map.png-out");
  const cells = [width / CELL, height / CELL].map((n) => String(Math.round(n)));
  await promisify(execFile)("python3", [
    python,
    folder,
    `${map}.png`,
    ...cells,
  ]);
  const { size } = await sharp(`${map}.png`)
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(out, `${name}.webp`));
  fs.rmSync(folder, { recursive: true });
  console.log(`${name}: ${(size / 1000).toFixed(1)} KB`);
};
const names = Object.keys(films).filter(
  (n) => !only.length || only.includes(n),
);
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (names.length) await make(names.shift());
  }),
);
