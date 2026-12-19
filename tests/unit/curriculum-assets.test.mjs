import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { FRAMES } from "../../src/scripts/curriculum-rover-films.js";
import { sessions } from "../../src/data/pre-university-curriculum.js";

test("curriculum posters and atlases match the browser's frame geometry", async () => {
  const posters = new Set();
  for (const { n } of sessions) {
    const poster = new URL(
      `../../src/assets/curriculum-rover/${n}-poster.webp`,
      import.meta.url,
    );
    const atlas = new URL(
      `../../src/assets/curriculum-rover/${n}-atlas.webp`,
      import.meta.url,
    );
    const p = await sharp(fs.readFileSync(poster)).metadata();
    const a = await sharp(fs.readFileSync(atlas)).metadata();
    // The page and its player consume 800 x 560 tiles, four across. A previous
    // 640-pixel set silently produced incorrect crops in the 800-pixel player.
    assert.equal(p.width, 800, `${n} poster width`);
    assert.equal(p.height, 560, `${n} poster height`);
    assert.equal(a.width, p.width * 4, `${n} atlas width`);
    assert.equal(
      a.height,
      p.height * Math.ceil(FRAMES / 4),
      `${n} atlas height`,
    );
    posters.add(
      createHash("sha256").update(fs.readFileSync(poster)).digest("hex"),
    );
  }
  assert.equal(
    posters.size,
    sessions.length,
    "each session needs its own rendered study",
  );
});
