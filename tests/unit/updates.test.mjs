// The Updates page's cards and films (src/data/updates.js): every card has
// its picture, and every film the files its page plays.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  CARDS,
  FILMS,
  LIMIT,
  filmFile,
  shortDate,
} from "../../src/data/updates.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const inPublic = (address) => path.join(ROOT, "public", address);

test("the films come first, then the posts, newest first", () => {
  assert.ok(CARDS.length <= LIMIT);
  assert.deepEqual(
    CARDS.slice(0, FILMS.length).map((c) => c.title),
    FILMS.map((f) => f.title),
  );
  const dates = CARDS.slice(FILMS.length).map((c) => c.date);
  assert.deepEqual(dates, dates.toSorted().reverse());
});

test("every card has a picture, a real date, words and its own link", () => {
  for (const card of CARDS) {
    const picture = `src/assets/updates/${card.picture}.webp`;
    assert.ok(fs.existsSync(path.join(ROOT, picture)), picture);
    assert.match(card.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(
      Date.parse(card.date) <= Date.now(),
      `${card.title}: ${card.date}`,
    );
    assert.ok(card.text.length <= 150, `${card.title}: ${card.text.length}`);
    assert.match(card.href, /^(https:\/\/|\/updates\/)/);
  }
  assert.equal(new Set(CARDS.map((c) => c.href)).size, CARDS.length);
  assert.equal(shortDate("2026-12-16"), "16 Dec 2026");
});

test("every film has its files, none too large for Cloudflare", () => {
  for (const { slug, words } of FILMS) {
    const playlist = fs.readFileSync(
      inPublic(filmFile(slug, "film.m3u8")),
      "utf8",
    );
    const pieces = playlist.split("\n").filter((l) => l && !l.startsWith("#"));
    const start = /#EXT-X-MAP:URI="([^"]+)"/.exec(playlist)?.[1];
    assert.ok(start && pieces.length > 1, slug);
    for (const file of ["film.mp4", "still.webp", start, ...pieces]) {
      const { size } = fs.statSync(inPublic(filmFile(slug, file)));
      assert.ok(size > 0 && size < 25_000_000, `${slug}/${file}: ${size}`);
    }
    assert.ok(words.length > 0, slug);
  }
});
