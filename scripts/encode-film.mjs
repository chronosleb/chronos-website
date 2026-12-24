#!/usr/bin/env node
// Turns the rendered frames (the homepage film and the Programs exhibits)
// into what the site ships.
//
//   node scripts/encode-film.mjs            every shot, both aspects
//   node scripts/encode-film.mjs --preview  from the quick preview renders
//
// Reads the PNG masters Blender wrote (chronos-journey-blender/film/render.py)
// from .cache/film/frames/<shot>/<aspect>/ and writes:
//
// - src/assets/journey/<aspect>/<n>-<shot>-<frame>.avif: the film, one small
//   AVIF per frame (wide for landscape screens, tall for phones);
// - src/assets/journey/stills/<aspect>-<n>-<shot>.webp: one still per chapter,
//   for the page before the film loads, reduced motion and data saver.
//
// Frames that are already encoded and newer than their master are skipped.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// The chapters, in order, and where in the shot each one's still comes from:
// the frame that tells it best on its own. Then its frames' quality: the
// shots over the whole town are full of small windows, which cost a lot and
// look the same a step lower.
const SHOTS = [
  ["departure", 0.24, 60],
  ["consumption", 0.5, 60],
  ["commitment", 0.5, 48],
  ["production", 0.5, 56],
  ["society", 1, 48],
];
const ASPECTS = ["wide", "tall"];
const preview = process.argv.includes("--preview");
const root = path.resolve(import.meta.dirname, "..");
const masters = path.join(root, ".cache", "film", "frames");
const out = path.join(root, "src", "assets", "journey");

const fresh = (target, source) =>
  fs.existsSync(target) &&
  fs.statSync(target).mtimeMs >= fs.statSync(source).mtimeMs;

let bytes = 0;
let written = 0;
for (const aspect of ASPECTS) {
  fs.mkdirSync(path.join(out, aspect), { recursive: true });
  fs.mkdirSync(path.join(out, "stills"), { recursive: true });
  for (const [index, [shot, rest, quality]] of SHOTS.entries()) {
    const folder = path.join(
      masters,
      shot,
      aspect + (preview ? "-preview" : ""),
    );
    if (!fs.existsSync(folder)) {
      console.warn(`missing: ${path.relative(root, folder)}`);
      continue;
    }
    const frames = fs
      .readdirSync(folder)
      .filter((f) => /^\d+\.png$/.test(f))
      .sort();
    if (!frames.length) continue;
    // A shot that is still rendering would ship as a film that stops early.
    const scene = fs.readFileSync(
      path.join(root, "chronos-journey-blender", "film", "shots", `${shot}.py`),
      "utf8",
    );
    const expected = Number(/^FRAMES = (\d+)/m.exec(scene)?.[1]);
    if (!preview && frames.length !== expected) {
      console.warn(
        `skipped ${aspect} ${shot}: ${frames.length} of ${expected} frames rendered`,
      );
      continue;
    }
    // Drop frames left over from an earlier, longer or differently named render.
    const keep = new Set(
      frames.map((f) => `${index}-${shot}-${f.replace(".png", ".avif")}`),
    );
    for (const old of fs.readdirSync(path.join(out, aspect)))
      if (old.startsWith(`${index}-`) && !keep.has(old))
        fs.rmSync(path.join(out, aspect, old));
    const jobs = frames.map(async (file) => {
      const source = path.join(folder, file);
      const name = `${index}-${shot}-${file.replace(".png", ".avif")}`;
      const target = path.join(out, aspect, name);
      if (!fresh(target, source)) {
        // 4:2:0 at this quality is a third of the bytes of WebP for the same
        // look; the film's soft, dark frames compress very well.
        await sharp(source)
          .avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
          .toFile(target);
        written++;
      }
      bytes += fs.statSync(target).size;
    });
    for (let i = 0; i < jobs.length; i += 8)
      await Promise.all(jobs.slice(i, i + 8));
    const still = frames[Math.round(rest * (frames.length - 1))];
    const source = path.join(folder, still);
    const target = path.join(out, "stills", `${aspect}-${index}-${shot}.webp`);
    if (!fresh(target, source))
      await sharp(source).webp({ quality: 80, effort: 6 }).toFile(target);
    console.log(`${aspect} ${shot}: ${frames.length} frames`);
  }
}
console.log(
  `${written} frames encoded; the film is ${(bytes / 1e6).toFixed(1)} MB in all.`,
);

// The exhibits (shots/exhibit_*.py), on Programs, Projects, Sign Language, The
// space and Services: one subject each, on a transparent ground. Written to src/assets/exhibits/:
// - <kind>/<frame>.avif: the film, with its transparency;
// - stills/<kind>.webp: the frame the film rests on, for the page itself;
// - network.json: where the network's nodes are in every frame.
const EXHIBITS = [
  "network",
  "glove",
  "workspace",
  // Bright ones, whose shadows are eased (SOFT): the rover, the lab, and the
  // services.
  "rover",
  "lab",
  "software",
  "mechanism",
  "robot",
  "print",
  "line",
];
const SOFT = new Set([
  "rover",
  "lab",
  "software",
  "mechanism",
  "robot",
  "print",
  "line",
]);

/**
 * An exhibit frame made ready to sit on the page: the shadow on the floor
 * fades out towards the picture's edges, and the last trace of render noise
 * in the empty parts goes, so no faint rectangle shows around the subject.
 * `soft` also halves the shadow (the dark, see-through part), which is right
 * under a studio's lights but heavy on a white page.
 */
async function onPage(file, soft = false) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const floor = 9; // of 255: alpha at or under this is noise
  const edge = 0.14; // of the frame: where the fade to nothing happens
  for (let y = 0; y < height; y++) {
    const fy = Math.min(1, Math.min(y, height - 1 - y) / (height * edge));
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 3;
      const alpha = data[i];
      if (alpha >= 250) continue; // the subject itself is left alone
      const fx = Math.min(1, Math.min(x, width - 1 - x) / (width * edge));
      const light = Math.max(data[i - 3], data[i - 2], data[i - 1]);
      const ease = soft ? 0.5 + 0.5 * Math.min(1, light / 40) : 1;
      data[i] =
        Math.max(0, ((alpha - floor) * 255) / (255 - floor)) * fx * fy * ease;
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } });
}
const exhibits = path.join(root, "src", "assets", "exhibits");
fs.mkdirSync(path.join(exhibits, "stills"), { recursive: true });
let exhibitBytes = 0;
for (const kind of EXHIBITS) {
  const folder = path.join(
    masters,
    `exhibit_${kind}`,
    "exhibit" + (preview ? "-preview" : ""),
  );
  if (!fs.existsSync(folder)) {
    console.warn(`missing: ${path.relative(root, folder)}`);
    continue;
  }
  const frames = fs
    .readdirSync(folder)
    .filter((f) => /^\d+\.png$/.test(f))
    .sort();
  const scene = fs.readFileSync(
    path.join(
      root,
      "chronos-journey-blender",
      "film",
      "shots",
      `exhibit_${kind}.py`,
    ),
    "utf8",
  );
  const expected = Number(/^FRAMES = (\d+)/m.exec(scene)?.[1]);
  if (!frames.length || (!preview && frames.length !== expected)) {
    console.warn(
      `skipped exhibit ${kind}: ${frames.length} of ${expected} frames rendered`,
    );
    continue;
  }
  const target = path.join(exhibits, kind);
  fs.mkdirSync(target, { recursive: true });
  const keep = new Set(frames.map((f) => f.replace(".png", ".avif")));
  for (const old of fs.readdirSync(target))
    if (!keep.has(old)) fs.rmSync(path.join(target, old));
  for (let i = 0; i < frames.length; i += 8)
    await Promise.all(
      frames.slice(i, i + 8).map(async (file) => {
        const from = path.join(folder, file);
        const to = path.join(target, file.replace(".png", ".avif"));
        if (!fresh(to, from))
          await (
            await onPage(from, SOFT.has(kind))
          )
            .avif({ quality: 62, effort: 6, chromaSubsampling: "4:2:0" })
            .toFile(to);
        exhibitBytes += fs.statSync(to).size;
      }),
    );
  const rest = path.join(folder, frames[Math.round((frames.length - 1) / 2)]);
  const still = path.join(exhibits, "stills", `${kind}.webp`);
  if (!fresh(still, rest))
    await (
      await onPage(rest, SOFT.has(kind))
    )
      .webp({ quality: 82, alphaQuality: 90, effort: 6 })
      .toFile(still);
  const sidecar = path.join(folder, "sidecar.json");
  if (fs.existsSync(sidecar))
    fs.copyFileSync(sidecar, path.join(exhibits, `${kind}.json`));
  console.log(`exhibit ${kind}: ${frames.length} frames`);
}
console.log(`The exhibits are ${(exhibitBytes / 1e6).toFixed(1)} MB in all.`);
