import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { completeMovie } from "../../rover-blender/applications/mp4.mjs";
import tracks from "../../src/assets/application-rover/readouts.json" with { type: "json" };

test("application films have distinct full-resolution posters and timed simulated readouts", async () => {
  const pictures = new Set();
  const films = new Set();
  for (const key of ["line", "avoid", "env"]) {
    const file = (name) =>
      new URL(`../../src/assets/application-rover/${name}`, import.meta.url);
    const movie = fs.readFileSync(file(`application-${key}.mp4`));
    films.add(createHash("sha256").update(movie).digest("hex"));
    assert.equal(movie.toString("ascii", 4, 8), "ftyp", `${key} is MP4`);
    assert.ok(
      completeMovie(movie),
      `${key} was fully finalized by the encoder`,
    );
    assert.ok(
      movie.length > 10_000 && movie.length <= 2_000_000,
      `${key} movie budget`,
    );
    const poster = fs.readFileSync(file(`${key}-poster.webp`));
    pictures.add(createHash("sha256").update(poster).digest("hex"));
    const meta = await sharp(poster).metadata();
    assert.equal(meta.width, 800);
    assert.equal(meta.height, 560);
    const { duration, frames, fps, cues } = tracks[key];
    assert.equal(duration, frames / fps);
    assert.equal(duration, key === "line" ? 6 : 8);
    assert.equal(cues[0].time, 0);
    for (const [index, cue] of cues.entries()) {
      assert.match(
        cue.text,
        /^Simulated /,
        "never present readouts as actual telemetry",
      );
      assert.ok(cue.time < duration);
      if (index) assert.ok(cue.time > cues[index - 1].time);
    }
  }
  assert.equal(pictures.size, 3, "each track has its own Blender composition");
  assert.equal(films.size, 3, "each track has its own animation");
  assert.ok(tracks.avoid.cues.some(({ text }) => text.includes("STOP")));
  assert.ok(tracks.avoid.cues.some(({ text }) => text.includes("detour")));
  assert.ok(
    tracks.avoid.cues.some(({ text }) => text.includes("obstacle cleared")),
  );
  for (const station of ["01", "02", "03"]) {
    const measuring = tracks.env.cues.find(
      ({ text }) =>
        text.includes(`station ${station}`) && text.includes("STOP"),
    );
    const recorded = tracks.env.cues.find(({ text }) =>
      text.includes(`CSV ${station}`),
    );
    assert.ok(
      measuring && recorded && recorded.time > measuring.time,
      `station ${station} measures before logging`,
    );
  }
});

test("an encoder output is rejected until its MP4 container is finalized", () => {
  const movie = fs.readFileSync(
    new URL(
      "../../src/assets/application-rover/application-line.mp4",
      import.meta.url,
    ),
  );
  assert.ok(completeMovie(movie));
  assert.equal(
    completeMovie(movie.subarray(0, Math.floor(movie.length / 2))),
    false,
  );
  assert.equal(completeMovie(movie.subarray(0, movie.length - 4)), false);
  assert.equal(
    completeMovie(Buffer.from([0, 0, 0, 2, 102, 116, 121, 112])),
    false,
  );
});
