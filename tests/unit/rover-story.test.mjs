import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  CHAPTERS,
  INSPECT,
  captionOpacity,
  chapterAt,
  pictureAt,
  shortWay,
} from "../../src/scripts/rover-story-math.js";
import { ANNOTATIONS, PART_COPY } from "../../src/data/rover.js";

const folder = new URL("../../src/assets/rover-story/", import.meta.url);
const places = JSON.parse(fs.readFileSync(new URL("places.json", folder)));
const { progress, story, turn } = places;
const last = progress.length - 1;

test("every picture is there, with its place in the scroll", () => {
  const count = (kind) =>
    fs
      .readdirSync(new URL(`${kind}/`, folder))
      .filter((f) => /^\d{3}\.avif$/.test(f)).length;
  assert.equal(count("story"), progress.length);
  assert.equal(story.length, progress.length);
  assert.equal(count("turn"), turn.length);
  assert.equal(turn.length, 36);
  assert.equal(progress[0], 0);
  assert(
    progress[last] < INSPECT,
    "the rover is finished before it can be turned",
  );
  for (let i = 1; i <= last; i++) assert(progress[i] > progress[i - 1]);
});

test("the scroll plays the pictures in order, and backwards the same", () => {
  progress.forEach((mark, i) => assert.equal(pictureAt(mark, progress), i));
  assert.equal(pictureAt(-1, progress), 0);
  assert.equal(pictureAt(1, progress), last);
  const steps = Array.from({ length: 2001 }, (_, i) => i / 2000);
  const forward = steps.map((p) => pictureAt(p, progress));
  forward.forEach((at, i) => {
    if (!i) return;
    assert(at >= forward[i - 1]);
    // No jump: a two-thousandth of the story is less than a tenth of a picture.
    assert(at - forward[i - 1] < 0.1);
  });
  const backward = steps.toReversed().map((p) => pictureAt(p, progress));
  assert.deepEqual(backward.toReversed(), forward);
});

test("the rover is whole in every picture, and the turntable starts where the story ends", () => {
  for (const { box } of [...story, ...turn]) {
    assert(box.every((v) => v >= 0 && v <= 1));
    assert(box[2] - box[0] > 0.4 && box[3] - box[1] > 0.4, "it's large enough");
  }
  assert.deepEqual(turn[0].box, story[last].box);
});

test("every label names a known part, and is on the rover while it shows", () => {
  for (const { part, start, end } of ANNOTATIONS) {
    assert(PART_COPY[part], part);
    progress.forEach((p, i) => {
      if (p < start || p > end) return;
      const [x, y] = story[i].parts[part];
      const [left, top, right, bottom] = story[i].box;
      assert(
        x >= left && x <= right && y >= top && y <= bottom,
        `${part} at ${p}`,
      );
    });
  }
});

test("chapter captions are readable in the middle and inactive outside their segment", () => {
  for (const [i, { start, end }] of CHAPTERS.entries()) {
    const p = (start + end) / 2;
    assert.equal(chapterAt(p), i);
    assert.equal(captionOpacity(p, i), 1);
    for (let j = 0; j < CHAPTERS.length; j++)
      if (j !== i) assert.equal(captionOpacity(p, j), 0);
  }
  assert.equal(captionOpacity(0, 0), 1);
  assert.equal(captionOpacity(1, 4), 1);
  assert.equal(chapterAt(1), 4);
});

test("a turned rover goes back the short way", () => {
  assert.equal(shortWay(0), 0);
  assert.equal(shortWay(350), -10);
  assert.equal(shortWay(-350), 10);
  assert.equal(shortWay(730), 10);
});
