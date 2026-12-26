// Turn the rendered rover story into what the site ships.
//
//   node rover-blender/story/encode.mjs --masters .cache/rover-story/frames
//   node scripts/make-motion.mjs rover-story rover-turn
//
// Reads render_story.py's pictures and writes, in src/assets/rover-story/:
// - story/<frame>.avif and turn/<frame>.avif, with their transparency;
// - places.json: the scroll progress of every story picture, and where the
//   rover (box: left, top, right, bottom) and its labelled parts are in each,
//   from 0 to 1.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { ANNOTATIONS } from "../../src/data/rover.js";

const QUALITY = 56;
const FILL = [0.86, 0.82]; // render_story.py: how much of the picture the rover takes
const root = path.resolve(import.meta.dirname, "../..");
const { values } = parseArgs({
  options: {
    masters: { type: "string", default: ".cache/rover-story/frames" },
  },
});
const masters = path.resolve(root, values.masters);
const out = path.join(root, "src/assets/rover-story");
const record = JSON.parse(
  fs.readFileSync(path.join(masters, "story.json"), "utf8"),
);
const [width, height] = record.size;

/** The floor fades out before the picture's edge, and render noise goes. */
async function onPage(file) {
  const { data, info } = await sharp(file)
    .toColourspace("srgb")
    .ensureAlpha()
    .raw({ depth: "uchar" })
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== height)
    throw new Error(`${file}: ${info.width} x ${info.height} pixels`);
  const noise = 9; // of 255
  const edge = 0.12; // of the picture
  // The cover comes in from above: where the top edge cuts it, it fades too.
  let cut = false;
  for (let x = 0; x < width; x++) cut ||= data[x * 4 + 3] >= 250;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(1, Math.min(y, height - 1 - y) / (height * edge));
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 3;
      if (data[i] >= 250) {
        // The rover itself is left alone.
        if (cut && y < height * edge) data[i] *= fy;
        continue;
      }
      const fx = Math.min(1, Math.min(x, width - 1 - x) / (width * edge));
      data[i] =
        Math.max(0, ((data[i] - noise) * 255) / (255 - noise)) * fx * fy;
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } });
}

// Every picture is checked and encoded before the site's set is replaced.
const staged = path.join(root, ".cache/rover-story/encoded");
fs.rmSync(staged, { recursive: true, force: true });
let bytes = 0;
for (const folder of ["story", "turn"]) {
  const files = record[folder].map(
    (_, i) => `${String(i).padStart(3, "0")}.png`,
  );
  const missing = files.filter(
    (f) => !fs.existsSync(path.join(masters, folder, f)),
  );
  if (missing.length)
    throw new Error(`${folder}: ${missing.length} pictures not rendered yet`);
  fs.mkdirSync(path.join(staged, folder), { recursive: true });
  for (let i = 0; i < files.length; i += 6)
    await Promise.all(
      files.slice(i, i + 6).map(async (file) => {
        const to = path.join(staged, folder, file.replace(".png", ".avif"));
        const { size } = await (
          await onPage(path.join(masters, folder, file))
        )
          .avif({ quality: QUALITY, effort: 5, chromaSubsampling: "4:2:0" })
          .toFile(to);
        bytes += size;
      }),
    );
}
const labelled = ANNOTATIONS.map(([part]) => part);
const places = {
  size: record.size,
  fill: FILL,
  progress: record.progress,
  story: record.story.map(({ box, parts }) => ({
    box,
    parts: Object.fromEntries(labelled.map((part) => [part, parts[part]])),
  })),
  turn: record.turn.map(({ box }) => ({ box })),
};
fs.writeFileSync(path.join(staged, "places.json"), JSON.stringify(places));
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(staged, out, { recursive: true });
console.log(
  `${record.story.length} story and ${record.turn.length} turntable pictures, ${(bytes / 1e6).toFixed(2)} MB`,
);
