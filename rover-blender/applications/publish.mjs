// Validate every rendered sequence before publishing any of the three films.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { completeMovie } from "./mp4.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const masters = path.resolve(
  root,
  process.argv[2] || ".cache/application-rover/masters",
);
const target = path.join(root, "src/assets/application-rover");
const selected = process.argv.slice(3);
const names = selected.length ? selected : ["line", "avoid", "env"];
if (names.some((name) => !["line", "avoid", "env"].includes(name)))
  throw new Error("Unknown application track");
const hash = async (name) =>
  createHash("sha256")
    .update(await fs.readFile(path.resolve(root, name)))
    .digest("hex");
if (!process.env.CHRONOS_ROVER_BLEND)
  throw new Error("Set CHRONOS_ROVER_BLEND to the rover the films show");
const sources = {
  renderer_sha256: await hash("rover-blender/applications/render_scenes.py"),
  helpers_sha256: await hash("rover-blender/curriculum/render_scenes.py"),
  model_sha256: await hash(
    process.env.CHRONOS_ROVER_BLEND.replace(/^~(?=[/\\])/, os.homedir()),
  ),
  motion_sha256: await hash("rover-blender/applications/motion.py"),
};
const files = [];

const data = JSON.parse(
  await fs.readFile(path.join(target, "readouts.json"), "utf8"),
);
for (const name of names) {
  const folder = path.join(masters, name);
  const manifest = JSON.parse(
    await fs.readFile(path.join(folder, "manifest.json"), "utf8"),
  );
  if (!manifest.rendered) throw new Error(`${name}: sequence was not rendered`);
  for (const [key, value] of Object.entries(sources))
    if (manifest[key] !== value) throw new Error(`${name}: stale ${key}`);
  if (
    manifest.frames !== (name === "line" ? 96 : 128) ||
    manifest.fps !== 16 ||
    manifest.readouts.length !== manifest.frames
  )
    throw new Error(`${name}: incomplete motion or readouts`);
  if (name !== "line" && manifest.states?.length !== manifest.frames)
    throw new Error(`${name}: missing application-specific motion records`);
  for (let i = 0; i < manifest.frames; i++) {
    const meta = await sharp(
      path.join(folder, `${String(i + 1).padStart(4, "0")}.png`),
    ).metadata();
    if (meta.width < 800 || meta.width * 560 !== meta.height * 800)
      throw new Error(`${name}: wrong master dimensions at frame ${i}`);
  }
  const movie = await fs.readFile(path.join(folder, `application-${name}.mp4`));
  if (!completeMovie(movie) || movie.length > 2_000_000)
    throw new Error(`${name}: invalid or oversized movie`);
  const poster = await sharp(path.join(folder, "0001.png"))
    .resize(800, 560, { kernel: "lanczos3" })
    .webp({ quality: 88 })
    .toBuffer();
  files.push(
    [`application-${name}.mp4`, movie],
    [`${name}-poster.webp`, poster],
  );
  const cues = [];
  manifest.readouts.forEach((text, i) => {
    if (!i || text !== manifest.readouts[i - 1])
      cues.push({ time: i / manifest.fps, text });
  });
  data[name] = {
    fps: manifest.fps,
    frames: manifest.frames,
    duration: manifest.frames / manifest.fps,
    cues,
  };
}
await fs.mkdir(target, { recursive: true });
for (const [name, bytes] of files) {
  await fs.writeFile(path.join(target, name), bytes);
  console.log(`${name}: ${(bytes.length / 1000).toFixed(1)} KB`);
}
await fs.writeFile(
  path.join(target, "readouts.json"),
  JSON.stringify(data, null, 2) + "\n",
);
