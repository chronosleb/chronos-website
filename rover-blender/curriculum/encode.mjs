// Encode a verified full Blender render into the website's 800 x 560 contract.
// CHRONOS_ROVER_BLEND=... node rover-blender/curriculum/encode.mjs --masters .cache/curriculum-rover/frames
// Prepare every asset in the cache before replacing the site's previous set.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import sharp from "sharp";

const WIDTH = 800,
  HEIGHT = 560,
  COLUMNS = 4,
  FRAMES = 24;
const BACKGROUND = "#0b161d";
const root = path.resolve(import.meta.dirname, "../..");
const { values } = parseArgs({
  options: {
    masters: { type: "string", default: ".cache/curriculum-rover/frames" },
  },
});
const masters = path.resolve(root, values.masters);
const out = path.join(root, "src/assets/curriculum-rover");
const staged = path.join(root, ".cache/curriculum-redo/encoded");
const hash = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const rendererHash = hash(
  path.join(root, "rover-blender/curriculum/render_scenes.py"),
);
if (!process.env.CHRONOS_ROVER_BLEND)
  throw new Error("Set CHRONOS_ROVER_BLEND to the rover the frames show");
const modelHash = hash(
  process.env.CHRONOS_ROVER_BLEND.replace(/^~(?=[/\\])/, os.homedir()),
);
const scenes = [];

for (let session = 1; session <= 10; session++) {
  const n = String(session).padStart(2, "0");
  const folder = path.join(masters, n);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(folder, "manifest.json"), "utf8"),
  );
  if (
    manifest.renderer_sha256 !== rendererHash ||
    manifest.model_sha256 !== modelHash
  )
    throw new Error(
      `${n}: frames were made by a different source revision; render a complete matching set`,
    );
  if (
    manifest.session !== session ||
    JSON.stringify(manifest.frames) !==
      JSON.stringify(Array.from({ length: FRAMES }, (_, i) => i))
  )
    throw new Error(`${n}: incomplete render manifest`);
  const files = fs
    .readdirSync(folder)
    .filter((f) => /^\d{3}\.png$/.test(f))
    .sort();
  if (files.length !== FRAMES)
    throw new Error(`${n}: expected ${FRAMES} frames, got ${files.length}`);
  for (const file of files) {
    const m = await sharp(path.join(folder, file)).metadata();
    if (
      m.width !== manifest.width ||
      m.height !== manifest.height ||
      m.width < WIDTH ||
      m.height < HEIGHT
    )
      throw new Error(`${n}/${file}: wrong render dimensions`);
  }
  scenes.push({ n, folder, files });
}
// The studio floor reaches the edges of a picture: fade them out, so that it
// has no visible border on the page.
const EDGE = 0.07 * WIDTH;
const ramp = (i, size) => {
  const t = Math.min(1, (Math.min(i, size - 1 - i) + 0.5) / EDGE);
  return t * t * (3 - 2 * t);
};
const mask = Buffer.alloc(WIDTH * HEIGHT * 4);
for (let y = 0; y < HEIGHT; y++)
  for (let x = 0; x < WIDTH; x++)
    mask[(y * WIDTH + x) * 4 + 3] = Math.round(
      255 * ramp(x, WIDTH) * ramp(y, HEIGHT),
    );
const fade = {
  input: mask,
  raw: { width: WIDTH, height: HEIGHT, channels: 4 },
  blend: "dest-in",
};
fs.mkdirSync(staged, { recursive: true });
for (const { n, folder, files } of scenes) {
  const frames = [];
  for (const file of files) {
    const faded = await sharp(path.join(folder, file))
      .resize(WIDTH, HEIGHT, { kernel: "lanczos3" })
      .composite([fade])
      .toColourspace("srgb")
      .png()
      .toBuffer();
    frames.push(
      await sharp(faded).flatten({ background: BACKGROUND }).png().toBuffer(),
    );
  }
  await sharp({
    create: {
      width: WIDTH * COLUMNS,
      height: HEIGHT * (FRAMES / COLUMNS),
      channels: 3,
      background: BACKGROUND,
    },
  })
    .composite(
      frames.map((input, i) => ({
        input,
        left: (i % COLUMNS) * WIDTH,
        top: Math.floor(i / COLUMNS) * HEIGHT,
      })),
    )
    .webp({ quality: 84, effort: 6 })
    .toFile(path.join(staged, `${n}-atlas.webp`));
  await sharp(frames.at(-1))
    .webp({ quality: 90, effort: 6 })
    .toFile(path.join(staged, `${n}-poster.webp`));
  console.log(
    `${n}: ${Math.round(fs.statSync(path.join(staged, `${n}-atlas.webp`)).size / 1024)} KB atlas`,
  );
}
fs.mkdirSync(out, { recursive: true });
for (const { n } of scenes)
  for (const kind of ["atlas", "poster"])
    fs.copyFileSync(
      path.join(staged, `${n}-${kind}.webp`),
      path.join(out, `${n}-${kind}.webp`),
    );
console.log("Published all ten verified stages to the local website assets.");
