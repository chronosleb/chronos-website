#!/usr/bin/env node
// Writes a small copy of every picture of the homepage's opening film and of the
// lab's machines, for slow lines and slow devices, and as the first picture
// everybody sees (src/scripts/redesign/pictures.js).
//
//   node scripts/make-small-film.mjs
//
// Reads the pictures the site ships (encode-film.mjs: run that first) and
// writes src/assets/small/<film>/<frame>.avif, about a third of the pixels.
// Pictures that are already there and newer than their large one are skipped.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const assets = path.join(root, "src", "assets");
const out = path.join(assets, "small");

// Every film: where its pictures are, how wide the small ones get, and their
// quality. The third shot (commitment) isn't on the homepage any more.
const FILMS = [
  ...[
    ["wide", 880, 46],
    ["tall", 432, 46],
  ].flatMap(([aspect, width, quality]) =>
    [0, 1, 3, 4].map((shot) => ({
      name: `${aspect}-${shot}`,
      files: `journey/${aspect}/${shot}-*.avif`,
      width,
      quality,
    })),
  ),
  ...["software", "mechanism", "robot", "print", "glove"].map((name) => ({
    name,
    files: `exhibits/${name}/*.avif`,
    width: 640,
    quality: 50,
  })),
];

let bytes = 0;
let written = 0;
for (const { name, files, width, quality } of FILMS) {
  const folder = path.join(out, name);
  fs.mkdirSync(folder, { recursive: true });
  const sources = fs.globSync(files, { cwd: assets }).sort();
  const names = sources.map((_, i) => `${String(i).padStart(3, "0")}.avif`);
  for (const old of fs.readdirSync(folder))
    if (!names.includes(old)) fs.rmSync(path.join(folder, old));
  let film = 0;
  const encode = async ([i, file]) => {
    const source = path.join(assets, file);
    const target = path.join(folder, names[i]);
    if (
      !fs.existsSync(target) ||
      fs.statSync(target).mtimeMs < fs.statSync(source).mtimeMs
    ) {
      await sharp(source)
        .resize({ width })
        .avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
        .toFile(`${target}.new`);
      fs.renameSync(`${target}.new`, target);
      written++;
    }
    film += fs.statSync(target).size;
  };
  // Eight at a time.
  const waiting = [...sources.entries()];
  const work = async () => {
    while (waiting.length) await encode(waiting.shift());
  };
  await Promise.all(Array.from({ length: 8 }, work));
  bytes += film;
  console.log(
    `${name}: ${names.length} pictures, ${(film / 1e3).toFixed(0)} KB`,
  );
}
console.log(`${written} written; ${(bytes / 1e6).toFixed(1)} MB in all.`);
