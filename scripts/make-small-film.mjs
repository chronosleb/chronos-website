#!/usr/bin/env node
// Writes a small copy of every picture of the homepage's opening film and of the
// lab's machines, for slow lines and slow devices, and as the first picture
// everybody sees (src/scripts/redesign/pictures.js).
//
//   node scripts/make-small-film.mjs
//
// Reads the pictures the site ships (encode-film.mjs: run that first) and
// writes src/assets/small/<film>/<frame>.avif, about a third of the pixels, and
// src/assets/small/motion/<film>.webp, the film's map of its motion
// (make-motion.mjs) with a quarter of the arrows. Pictures that are already
// there and newer than their large one are skipped: delete the folder after
// changing a width or a quality here.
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
    ["wide", 800, 36],
    ["tall", 432, 36],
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
    width: 560,
    quality: 42,
  })),
];

const STEP = 8;
// One part of an arrow as a byte, never past its ends (0 to 254).
const byte = (share) => {
  const most = Math.floor(127 / STEP);
  const steps = Math.round((share * 127) / STEP);
  return 127 + STEP * Math.max(-most, Math.min(most, steps));
};
/**
 * A film's map with a quarter of the arrows: each one the average of four. An
 * arrow is its direction (red, green: 127 is none) times its length (blue), a
 * thousandth of the picture's width or height each (motion.py). Lossless.
 */
async function smallMap(name, count) {
  const { data, info } = await sharp(
    path.join(assets, "motion", `${name}.webp`),
  )
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rows = info.height / (count - 1);
  const [w, h] = [Math.round(info.width / 2), Math.round(rows / 2)];
  const small = Buffer.alloc(w * h * (count - 1) * 3);
  for (let pair = 0; pair < count - 1; pair++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const from = (v, n, all) => Math.floor((v * all) / n);
        const to = (v, n, all) => Math.ceil(((v + 1) * all) / n);
        let [dx, dy, n] = [0, 0, 0];
        for (let v = from(y, h, rows); v < to(y, h, rows); v++)
          for (let u = from(x, w, info.width); u < to(x, w, info.width); u++) {
            const i = ((pair * rows + v) * info.width + u) * 3;
            dx += ((data[i] - 127) / 127) * data[i + 2];
            dy += ((data[i + 1] - 127) / 127) * data[i + 2];
            n++;
          }
        const long = Math.max(Math.abs(dx / n), Math.abs(dy / n));
        // Few different values pack far better, and are exact enough.
        const blue = [8, 16, 32, 64, 128].find((l) => l >= long) ?? 255;
        const o = ((pair * h + y) * w + x) * 3;
        small[o] = byte(dx / n / blue);
        small[o + 1] = byte(dy / n / blue);
        small[o + 2] = blue;
      }
  const target = path.join(out, "motion", `${name}.webp`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await sharp(small, {
    raw: { width: w, height: h * (count - 1), channels: 3 },
  })
    .webp({ lossless: true, effort: 6 })
    .toFile(target);
  return fs.statSync(target).size;
}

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
  film += await smallMap(name, names.length);
  bytes += film;
  console.log(
    `${name}: ${names.length} pictures, ${(film / 1e3).toFixed(0)} KB`,
  );
}
console.log(`${written} written; ${(bytes / 1e6).toFixed(1)} MB in all.`);
