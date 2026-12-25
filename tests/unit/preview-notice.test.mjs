import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT,
  END,
  START,
  lineOf,
  linkIn,
  noticeLine,
  withNotice,
} from "../../scripts/preview-notice.mjs";

const url = "https://pr-115-chronos-website.chronos-website.workers.dev";
const sha = "5c054b3a9f00e1d2c3b4a5968778695a4b3c2d1e";

test("the preview's address is found in an earlier notice, for its own PR only", () => {
  assert.equal(linkIn(`**Preview:** ${url} (commit 5c054b3).`, 115), url);
  assert.equal(linkIn(`**Preview:** ${url}`, 15), null);
  assert.equal(linkIn(undefined, 115), null);
});

test("each state says which commit, and the link while it's being replaced", () => {
  assert.equal(
    noticeLine("ready", { sha, url }),
    `**Preview:** ${url} (commit 5c054b3). Check it on a phone too before approving.`,
  );
  assert.match(
    noticeLine("updating", { sha, url }),
    /updating to commit 5c054b3…/,
  );
  assert.match(noticeLine("updating", { sha, url }), new RegExp(url));
  assert.equal(
    noticeLine("updating", { sha, url: null }),
    "**Preview:** building the first preview, of commit 5c054b3…",
  );
  assert.match(
    noticeLine("failed", { sha, url, runUrl: "https://run" }),
    /failed \(\[the run\]\(https:\/\/run\)\)\. https:\/\/pr-115/,
  );
  assert.throws(() => noticeLine("done", { sha, url }));
});

test("the notice goes at the top of a description, and replaces itself after", () => {
  const first = withNotice("## What and why\n\nText.", "**Preview:** one");
  assert.equal(
    first,
    `${START}\n**Preview:** one\n${END}\n\n## What and why\n\nText.`,
  );
  const second = withNotice(first, "**Preview:** two");
  assert.equal(
    second,
    `${START}\n**Preview:** two\n${END}\n\n## What and why\n\nText.`,
  );
  assert.equal(withNotice(second, "**Preview:** two"), second);
  assert.equal(withNotice(null, "x"), `${START}\nx\n${END}`);
  // Moved further down by hand, it stays where it was put.
  const moved = `Intro.\n\n${START}\nold\n${END}\n\nRest.`;
  assert.equal(
    withNotice(moved, "new"),
    `Intro.\n\n${START}\nnew\n${END}\n\nRest.`,
  );
});

test("the bot comment's line is read back for the description, and only from that comment", () => {
  const line = `**Preview:** ${url} (commit 5c054b3). Check it on a phone too before approving.`;
  assert.equal(lineOf(`${COMMENT}\n${line}`), line);
  assert.equal(lineOf(`${COMMENT}\n${line}\n`), line);
  assert.equal(lineOf("Some review."), null);
  assert.equal(lineOf(`${COMMENT}\n`), null);
  assert.equal(lineOf(undefined), null);
  // A description an editor put an older line back in gets the latest again.
  const stale = withNotice(
    "Text.",
    "**Preview:** building the first preview, of commit a218c56…",
  );
  assert.equal(withNotice(stale, line), withNotice("Text.", line));
});
