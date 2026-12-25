#!/usr/bin/env node
// Turns the E-Shara glove's renders into the hand visitors play on its own
// site (eshara/). Run it after glove-blender/render_fingers.py:
//
//   node scripts/encode-hand.mjs
//
// The hand comes in layers: the hand without its fingers, and each finger on its
// own at LEVELS bends, fading out where it joins the hand. Laid over each other
// in order, any five bends give the whole hand (eshara/src/scripts/glove.js).
//
// Reads .cache/film/frames/fingers/ and writes:
// - eshara/src/assets/hand/: open.webp (the hand as first shown), rest.webp
//   (without its fingers) and one strip a finger, its bends side by side;
// - eshara/src/assets/{palm,wrist}.webp: the other side, and the display;
// - eshara/public/press/: three pictures to download;
// - eshara/src/data/hand.json: where everything is in those pictures.
// It also lays the checking poses together as the page would, a fist among
// them, and fails if one is far from Blender's own picture of it.
import fs from "node:fs";
import path from "node:path";
import prettier from "prettier";
import sharp from "sharp";
import { STACK } from "../eshara/src/data/fingers.js";
import { GROUND } from "../eshara/src/data/theme.js";

const root = path.resolve(import.meta.dirname, "..");
const masters = path.join(root, ".cache", "film", "frames", "fingers");
const assets = path.join(root, "eshara", "src", "assets");
const FINGERS = ["thumb", "index", "middle", "ring", "little"];
const HEIGHT = 1440; // the shipped hand, in pixels: 720 on a sharp screen
const facts = JSON.parse(
  fs.readFileSync(path.join(masters, "hand.json"), "utf8"),
);
const [W, H] = facts.size;
const LEVELS = facts.bend.index.length;
const file = (name) => path.join(masters, `${name}.png`);
const raw = (name) => sharp(file(name)).ensureAlpha().raw().toBuffer();
const level = (finger, k) => `${finger}-${String(k).padStart(2, "0")}`;

const open = await raw("open");
const poses = Object.fromEntries(
  await Promise.all(
    Object.keys(facts.checks).map(async (name) => [name, await raw(name)]),
  ),
);
const rest = await raw("rest");
const layers = Object.fromEntries(
  await Promise.all(
    FINGERS.map(async (finger) => [
      finger,
      await Promise.all(
        Array.from({ length: LEVELS }, (_, k) => raw(level(finger, k))),
      ),
    ]),
  ),
);

// What is there in every pose, the back of the hand, goes under the hand without
// its fingers: when two neighbours fold away from the fabric they share, it is
// this that shows, never a gap.
{
  const fist = poses["check-fist"];
  for (let i = 0; i < W * H * 4; i += 4) {
    let there = open[i + 3];
    for (const pose of Object.values(poses))
      there = Math.min(there, pose[i + 3]);
    const a = rest[i + 3] / 255;
    const b = there / 255 - a; // only what is missing
    if (b <= 0) continue;
    for (let c = 0; c < 3; c++)
      rest[i + c] = Math.round((rest[i + c] * a + fist[i + c] * b) / (a + b));
    rest[i + 3] = Math.round(255 * (a + b));
  }
}

// Lays a layer on what is under it, as a canvas does.
const over = (under, layer) => {
  for (let i = 0; i < W * H * 4; i += 4) {
    const a = layer[i + 3] / 255;
    if (!a) continue;
    const b = (under[i + 3] / 255) * (1 - a);
    for (let c = 0; c < 3; c++)
      under[i + c] = (layer[i + c] * a + under[i + c] * b) / (a + b);
    under[i + 3] = 255 * (a + b);
  }
};

// With the index folded and the thumb open, a sliver of the fabric between them
// belongs to neither. It goes with the open thumb, under the index.
{
  const made = Float32Array.from(rest);
  for (const f of STACK)
    over(made, layers[FINGERS[f]][FINGERS[f] === "index" ? LEVELS - 1 : 0]);
  const real = poses["check-index"];
  for (let i = 0; i < W * H * 4; i += 4) {
    const missing = Math.min(real[i + 3] - made[i + 3], open[i + 3]);
    if (missing < 40) continue;
    for (const thumb of layers.thumb.slice(0, 4))
      if (thumb[i + 3] < missing) {
        for (let c = 0; c < 3; c++) thumb[i + c] = real[i + c];
        thumb[i + 3] = real[i + 3];
      }
  }
}

// The hand's own box, whatever its fingers do, with a little air; and where
// its cuff ends.
const box = { x0: W, y0: H, x1: 0, y1: 0 };
let cuff = 0;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (
      open[i + 3] < 40 &&
      !FINGERS.some((finger) => layers[finger].some((l) => l[i + 3] >= 40))
    )
      continue;
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
    if (open[i + 3] > 200 && open[i] < 2 * open[i + 1] + 20)
      cuff = Math.max(cuff, y);
  }
const crop = {
  left: box.x0 - 6,
  top: box.y0 - 6,
  width: box.x1 - box.x0 + 12,
  height: Math.min(H - box.y0 + 6, box.y1 - box.y0 + 12),
};
const s = HEIGHT / crop.height;
const width = Math.round(crop.width * s);
const px = ([x, y]) => [
  Math.round((x * W - crop.left) * s),
  Math.round((y * H - crop.top) * s),
];
const rgba = { raw: { width: W, height: H, channels: 4 } };
const cut = (pixels, area, w, h) =>
  sharp(pixels, rgba).extract(area).resize(w, h, { fit: "fill" });

fs.mkdirSync(path.join(assets, "hand"), { recursive: true });
const sizes = {};
const problems = [];
const save = async (image, name) => {
  const { size } = await image
    .webp({ quality: 80, alphaQuality: 95, effort: 6 })
    .toFile(path.join(assets, name));
  sizes[name] = `${Math.round(size / 1024)} KB`;
};
await save(cut(open, crop, width, HEIGHT), "hand/open.webp");
await save(cut(rest, crop, width, HEIGHT), "hand/rest.webp");

const strips = {};
const small = { raw: { width, height: HEIGHT, channels: 4 } };
await Promise.all(
  FINGERS.map(async (finger) => {
    // Shrunk first and cut on whole pixels after, so every strip lands exactly
    // where it was taken from.
    const frames = await Promise.all(
      layers[finger].map((frame) =>
        cut(frame, crop, width, HEIGHT).raw().toBuffer(),
      ),
    );
    const b = { x0: width, y0: HEIGHT, x1: 0, y1: 0 };
    for (const frame of frames)
      for (let i = 0; i < width * HEIGHT; i++) {
        if (frame[i * 4 + 3] < 3) continue;
        const x = i % width;
        const y = Math.floor(i / width);
        b.x0 = Math.min(b.x0, x);
        b.x1 = Math.max(b.x1, x + 1);
        b.y0 = Math.min(b.y0, y);
        b.y1 = Math.max(b.y1, y + 1);
      }
    const area = {
      left: b.x0,
      top: b.y0,
      width: b.x1 - b.x0,
      height: b.y1 - b.y0,
    };
    const cells = await Promise.all(
      frames.map(async (frame, k) => ({
        input: await sharp(frame, small).extract(area).png().toBuffer(),
        left: k * area.width,
        top: 0,
      })),
    );
    await save(
      sharp({
        create: {
          width: area.width * LEVELS,
          height: area.height,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      }).composite(cells),
      `hand/${finger}.webp`,
    );
    strips[finger] = {
      box: Object.values(area),
      from: px(facts.roots[finger]),
      to: px(facts.tips[finger]),
      bend: facts.bend[finger],
    };
  }),
);

// The page's arithmetic, against Blender's. Its shape must be right: hardly a
// pixel there that shouldn't be, or missing (a fist is the hardest, 0.47%: a
// nick of three pixels on the page, by the index finger). Its light may differ
// a little: a finger is lit as if its neighbours stood, and folded ones let
// more through.
for (const [name, bends] of Object.entries({ open: {}, ...facts.checks })) {
  const made = Float32Array.from(rest);
  for (const f of STACK) over(made, layers[FINGERS[f]][bends[FINGERS[f]] ?? 0]);
  const real = poses[name] ?? open;
  let [hand, shape, light] = [0, 0, 0];
  for (let i = 0; i < W * H * 4; i += 4) {
    if (made[i + 3] < 3 && real[i + 3] < 3) continue;
    hand++;
    const green = (made[i + 1] * made[i + 3] - real[i + 1] * real[i + 3]) / 255;
    if (Math.abs(made[i + 3] - real[i + 3]) > 40) shape++;
    else if (Math.abs(green) > 24) light++;
  }
  const [off, lit] = [shape, light].map((n) => (100 * n) / hand);
  console.log(
    `${name}: shape ${off.toFixed(2)}% off, light ${lit.toFixed(2)}%`,
  );
  if (process.env.HAND_DEBUG)
    await sharp(Buffer.from(Uint8ClampedArray.from(made)), rgba)
      .png()
      .toFile(path.join(process.env.HAND_DEBUG, `made-${name}.png`));
  if (off > 0.5 || lit > 4) problems.push(name);
}

// The palm, cut to the hand and at the same scale as the back.
const palm = await raw("palm");
const side = { x0: W, y0: H, x1: 0, y1: 0 };
for (let i = 0; i < W * H; i++) {
  if (palm[i * 4 + 3] < 40) continue;
  const x = i % W;
  const y = Math.floor(i / W);
  side.x0 = Math.min(side.x0, x);
  side.x1 = Math.max(side.x1, x);
  side.y0 = Math.min(side.y0, y);
  side.y1 = Math.max(side.y1, y);
}
const palmCrop = {
  left: side.x0 - 6,
  top: side.y0 - 6,
  width: side.x1 - side.x0 + 12,
  height: side.y1 - side.y0 + 12,
};
const palmSize = [palmCrop.width, palmCrop.height].map((v) =>
  Math.round(v * s),
);
await save(cut(palm, palmCrop, ...palmSize), "palm.webp");
await save(sharp(file("wrist")), "wrist.webp");

// To download: the same pictures with the display's own words, on the site's lilac.
const press = path.join(root, "eshara", "public", "press");
for (const [name, from] of [
  ["back", "open-lit"],
  ["palm", "palm"],
  ["wrist", "wrist-lit"],
])
  await sharp(file(from))
    .flatten({ background: GROUND })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(press, `e-shara-${name}.jpg`));

const affine = (corners, toPixel) => {
  // The display is almost a parallelogram here: the matrix that lays a
  // 100 x 100 square on it, as SVG writes it.
  const [tl, tr, , bl] = corners.map(toPixel);
  return [
    (tr[0] - tl[0]) / 100,
    (tr[1] - tl[1]) / 100,
    (bl[0] - tl[0]) / 100,
    (bl[1] - tl[1]) / 100,
    tl[0],
    tl[1],
  ].map((v) => Math.round(v * 1000) / 1000);
};
const part = (name) => px(facts.parts[`Ishara_${name}`]);
const [ww, wh] = facts.wrist.size;
fs.writeFileSync(
  path.join(root, "eshara", "src", "data", "hand.json"),
  await prettier.format(
    JSON.stringify({
      size: [width, HEIGHT],
      cuff: Math.round((cuff - crop.top) * s),
      levels: LEVELS,
      display: affine(facts.display, px),
      fingers: Object.fromEntries(FINGERS.map((name) => [name, strips[name]])),
      parts: { motion: part("motion_sensor"), wrist: part("display") },
      wrist: {
        size: [ww, wh],
        display: affine(facts.wrist.display, ([x, y]) => [x * ww, y * wh]),
      },
      palm: {
        size: palmSize,
        pads: Object.values(facts.pads).map(([x, y]) => [
          Math.round((x * W - palmCrop.left) * s),
          Math.round((y * H - palmCrop.top) * s),
        ]),
      },
    }),
    { parser: "json" },
  ),
);
console.log({ width, HEIGHT, cuff: Math.round((cuff - crop.top) * s) }, sizes);
if (problems.length)
  throw new Error(`Too far from Blender's picture: ${problems.join(", ")}`);
