import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  END,
  START,
  changesIn,
  listBlock,
  newBody,
  plain,
  unsigned,
  withList,
} from "../../scripts/release-pr.mjs";
import { COMMENT, withNotice } from "../../scripts/preview-notice.mjs";

const repo = "chronosleb/chronos-website";
const branch = "development";
const sha = (n) => String(n).padStart(40, "0");

/** Pull request `number`, merged with a merge commit after one commit. */
function merged(number, title, { label, body = "", message, ...more } = {}) {
  const pull = {
    number,
    title,
    body,
    base: branch,
    mergeSha: sha(number),
    labels: label ? [`type: ${label}`] : [],
    ...more,
  };
  const pulls = [pull];
  return [
    { sha: sha(`1${number}`), message: message ?? title, parents: 1, pulls },
    { sha: sha(number), message: `Merge #${number}`, parents: 2, pulls },
  ];
}
const direct = (n, message) => ({
  sha: sha(n),
  message,
  parents: 1,
  pulls: [],
});
const read = (commits) => changesIn(commits, { branch, repo });
const numbers = ({ changes }) => changes.map((c) => c.number ?? c.title);
const block = (commits) =>
  listBlock(read(commits), { repo, head: commits.at(-1).sha });

test("a release lists each merged pull request once, grouped by its label", () => {
  const text = block([
    ...merged(1, "Fix the menu", { label: "bug" }),
    ...merged(2, "Add a page", { label: "feature" }),
    ...merged(3, "No label"),
  ]);
  assert.match(
    text,
    /\*\*In this release:\*\* 3 changes, up to commit 0000000/,
  );
  assert.deepEqual(
    text.split("\n").filter((l) => /^(\*\*[^I]|- )/.test(l)),
    [
      "**New and improved**",
      `- Add a page ([#2](https://github.com/${repo}/pull/2))`,
      "**Fixes**",
      `- Fix the menu ([#1](https://github.com/${repo}/pull/1))`,
      "**Other changes**",
      `- No label ([#3](https://github.com/${repo}/pull/3))`,
    ],
  );
});

test("a commit without a pull request is listed; a merge without one isn't", () => {
  const commits = [
    direct(7, "Correct a date\n\nDetails."),
    { ...direct(8, "Merge branch 'main' into development"), parents: 2 },
  ];
  assert.deepEqual(numbers(read(commits)), ["Correct a date"]);
  assert.match(
    block(commits),
    /- Correct a date \(\[0000000\].*without a pull/,
  );
});

test("pull requests of other branches, or already released, aren't listed", () => {
  assert.deepEqual(
    numbers(
      read([
        ...merged(1, "Into a feature branch", { base: "feature/x" }),
        ...merged(2, "Released before", { mergeSha: sha(999) }),
      ]),
    ),
    [],
  );
});

test("a revert takes its pull request out, and a revert of that puts it back", () => {
  const one = merged(1, "New hero", { label: "feature" });
  const two = merged(2, 'Revert "New hero"', {
    body: `Reverts ${repo}#1`,
  });
  const three = merged(3, 'Revert "Revert "New hero""', {
    message: `Reapply\n\nThis reverts commit ${sha(2)}, reversing changes made to ${sha(1)}.`,
  });
  assert.deepEqual(numbers(read([...one, ...two])), []);
  assert.match(
    block([...one, ...two]),
    /0 changes[^]*taken back out\*\*\n\n- New hero \(.*\/1\)\), taken back by \[#2\]/,
  );
  assert.deepEqual(numbers(read([...one, ...two, ...three])), [1]);
  // By a commit pushed without a pull request.
  const push = direct(9, `Revert "x"\n\nThis reverts commit ${sha(1)}.`);
  assert.deepEqual(numbers(read([...one, push])), []);
});

test("a revert of something else is a change like any other", () => {
  for (const body of ["Reverts #400", "Reverts other/repo#1", ""])
    assert.deepEqual(
      numbers(
        read([
          ...merged(1, "New hero"),
          ...merged(2, 'Revert "Old"', { body }),
        ]),
      ),
      [1, 2],
    );
  // Mentioning a revert isn't one.
  assert.deepEqual(
    numbers(
      read([
        ...merged(1, "New hero"),
        ...merged(2, "Explain it", { body: "Reverts #1" }),
      ]),
    ),
    [1, 2],
  );
});

test("titles are plain text: no markers, mentions, links or HTML", () => {
  const title = `${END} <img src=x> @someone [a](https://x.y) \`rm\`\n# closes #12`;
  const text = plain(title);
  assert.doesNotMatch(text, /@someone|#12|https:\/\/|\n|(?<!\\)[<>[\]`]/);
  const made = block(merged(1, title));
  assert.equal(made.split(END).length, 2);
  assert.ok(made.endsWith(END));
});

test("the list replaces itself and leaves everything else alone", () => {
  const old = block(merged(1, "One"));
  const now = block([...merged(1, "One"), ...merged(2, "Two")]);
  const body = withNotice(newBody(old), "**Preview:** one").replace(
    "- Nothing noted.",
    "- Raghad checks the prices.",
  );
  const next = withList(body, now);
  assert.equal(next, body.replace(old, now));
  assert.equal(withList(next, now), next);
  assert.equal(withList(body.replaceAll("\n", "\r\n"), now), next);
});

test("a pull request a person opened gets the list under their heading", () => {
  const list = `${START}\nlist\n${END}`;
  assert.equal(
    withList("Hi.\n\n## What and why\nMine.\n\n## How", list),
    `Hi.\n\n## What and why\n\n${list}\nMine.\n\n## How`,
  );
  assert.equal(withList("Only text.", list), `Only text.\n\n${list}`);
  assert.equal(withList(null, list), list);
});

test("sign-offs count as in the org's dco check", () => {
  const commit = {
    parents: 1,
    login: "a",
    email: "A@x.org",
    message: "Do it\n\nSigned-off-by: A <a@x.org>",
  };
  const bad = { ...commit, message: "Do it\n\nSigned-off-by: B <b@x.org>" };
  assert.deepEqual(unsigned([commit]), []);
  assert.deepEqual(unsigned([commit, bad]), [bad]);
  assert.deepEqual(
    unsigned([
      { ...bad, parents: 2 },
      { ...bad, login: "dependabot[bot]" },
    ]),
    [],
  );
  assert.equal(unsigned([{ ...bad, login: undefined }]).length, 1);
});

// The whole script against a small stand-in for GitHub.
async function github(state, act) {
  Object.assign(state, { log: [], statuses: [], comments: [], ...state });
  const answers = {
    [`GET compare`]: () => ({
      total_commits: state.commits.length,
      base_commit: { commit: { tree: { sha: "main" } } },
      commits: state.commits.map((c) => ({
        sha: c.sha,
        parents: Array(c.parents).fill({}),
        author: { login: "a" },
        commit: {
          message: `${c.message}\n\nSigned-off-by: A <a@x.org>`,
          author: { email: "a@x.org" },
          tree: { sha: state.tree ?? "new" },
        },
      })),
    }),
    "POST graphql": () => ({
      data: {
        repository: Object.fromEntries(
          state.commits.map((c, i) => [
            `c${i}`,
            {
              associatedPullRequests: {
                nodes: c.pulls.map((p) => ({
                  number: p.number,
                  title: p.title,
                  body: p.body,
                  merged: true,
                  baseRefName: p.base,
                  mergeCommit: { oid: p.mergeSha },
                  labels: { nodes: p.labels.map((name) => ({ name })) },
                })),
              },
            },
          ]),
        ),
      },
    }),
    "GET pulls": () => (state.pull ? [state.pull] : []),
    "POST pulls": (json) => {
      if (state.refuse) return [403, { message: state.refuse }];
      if (state.pull)
        return [422, { message: "", errors: [{ message: "already exists" }] }];
      state.pull = { number: 5, labels: [], html_url: "the pull", ...json };
      return state.pull;
    },
    "GET pull": () => state.pull,
    "PATCH pull": ({ body }) => {
      state.pull = { ...state.pull, body };
      state.onWrite?.(state);
      return state.pull;
    },
    "POST labels": ({ labels }) => {
      state.pull.labels = labels.map((name) => ({ name }));
      return [];
    },
    "GET comments": () => state.comments,
    "GET status": () => ({ statuses: state.statuses }),
    "POST statuses": (json) => {
      state.statuses.push(json);
      return json;
    },
    "GET runs": () => ({ workflow_runs: state.runs ?? [] }),
    "POST dispatches": ({ ref }) => {
      state.started = ref;
      return [204];
    },
  };
  // A Map, so that only these names can be asked for.
  const replies = new Map(Object.entries(answers));
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    const path = request.url.split("?")[0];
    const what = path.endsWith("/pulls/5")
      ? "pull"
      : (["compare", "graphql", "pulls", "labels", "comments", "statuses"].find(
          (word) => path.split("/").includes(word),
        ) ?? path.split("/").at(-1));
    const key = `${request.method} ${what}`;
    state.log.push(key);
    const reply = replies.get(key);
    let answer = [404, {}];
    if (typeof reply === "function")
      answer = reply(text && JSON.parse(text)) ?? answer;
    const [code, json] = typeof answer[0] === "number" ? answer : [200, answer];
    response.writeHead(code, { "content-type": "application/json" });
    response.end(json && JSON.stringify(json));
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const folder = await mkdtemp(join(tmpdir(), "release-pr-"));
  const run = async () => {
    const output = join(folder, `${Math.random()}`);
    await writeFile(output, "");
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL("../../scripts/release-pr.mjs", import.meta.url))],
      {
        env: {
          ...process.env,
          GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
          GITHUB_SERVER_URL: "https://github.com",
          GITHUB_REPOSITORY: repo,
          GITHUB_RUN_ID: "1",
          GITHUB_OUTPUT: output,
          GH_TOKEN: "none",
          SHA: state.sha ?? state.commits.at(-1)?.sha ?? "",
          SETTLE_MS: "50",
        },
      },
    );
    let said = "";
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (data) => (said += data));
    const code = await new Promise((done) => child.on("close", done));
    return { code, said, output: await readFile(output, "utf8") };
  };
  try {
    await act(run);
  } finally {
    server.close();
    await rm(folder, { recursive: true });
  }
}

test("with none open it opens one, labels it and starts its checks", async () => {
  const state = { commits: merged(1, "One", { label: "feature" }) };
  await github(state, async (run) => {
    const { code, output } = await run();
    assert.equal(code, 0);
    assert.equal(state.pull.base, "main");
    assert.equal(state.pull.head, "development");
    assert.match(state.pull.body, /- One \(\[#1\]/);
    assert.deepEqual(state.pull.labels, [{ name: "release" }]);
    assert.deepEqual(
      state.statuses.map((s) => `${s.context}: ${s.state}`),
      ["check: pending", "dco / commits are signed off: success"],
    );
    assert.equal(output, `unchecked=${sha(1)}\npull=5\n`);

    // Running again changes nothing and starts nothing.
    state.log.length = 0;
    assert.equal((await run()).output, "");
    assert.deepEqual(
      state.log.filter((key) => !key.startsWith("GET")),
      ["POST graphql"],
    );
  });
});

test("two runs at the same moment still make one pull request", async () => {
  const state = { commits: merged(1, "One") };
  await github(state, async (run) => {
    const results = await Promise.all([run(), run()]);
    assert.deepEqual(
      results.map((r) => r.code),
      [0, 0],
    );
    assert.match(state.pull.body, /- One/);
  });
});

test("one a person opened is used, with their words and running checks", async () => {
  const state = {
    commits: merged(1, "One"),
    pull: {
      number: 5,
      body: "## What and why\nMine.",
      labels: [{ name: "release" }],
    },
    runs: [{ conclusion: null }],
  };
  await github(state, async (run) => {
    assert.equal((await run()).output, "");
    assert.match(state.pull.body, /- One[^]*Mine\./);
    assert.ok(!state.log.includes("POST pulls"));
    assert.ok(!state.log.includes("POST labels"));
    assert.deepEqual(state.statuses, []);
  });
});

test("checks that only wait for a click don't count as started", async () => {
  const state = {
    commits: merged(1, "One"),
    runs: [{ conclusion: "action_required" }],
  };
  await github(state, async (run) =>
    assert.match((await run()).output, /^unchecked=/),
  );
});

test("a run on another commit starts one on development for the checks", async () => {
  // After a release this runs on main, whose caches the deploy uses.
  const state = { commits: merged(1, "One"), sha: sha(500) };
  await github(state, async (run) => {
    const { code, output } = await run();
    assert.equal(code, 0);
    assert.equal(output, "");
    assert.match(state.pull.body, /- One/);
    assert.equal(state.started, "development");
    assert.deepEqual(state.statuses, []);
    // That run is on development's own commit.
    state.sha = sha(1);
    assert.match((await run()).output, /^unchecked=/);
  });
});

test("the preview's workflow and this one don't undo each other", async () => {
  const before = "Old text without a list.";
  const line = "**Preview:** the new one";
  let clashes = 2;
  const state = {
    commits: merged(1, "One"),
    comments: [{ body: `${COMMENT}\n${line}` }],
    pull: { number: 5, body: before, labels: [] },
    // The other workflow read the description before this one wrote it.
    onWrite: (s) => {
      if (clashes-- > 0) s.pull.body = withNotice(before, "**Preview:** older");
    },
  };
  await github(state, async (run) => {
    assert.equal((await run()).code, 0);
    assert.match(state.pull.body, /- One/);
    assert.match(state.pull.body, /Preview:\*\* the new one/);
    assert.match(state.pull.body, /Old text/);
  });
});

test("it opens nothing when main has it all, or the files are the same", async () => {
  const after = { commits: [] };
  await github(after, async (run) => assert.equal((await run()).code, 0));
  const same = { commits: merged(1, "One"), tree: "main" };
  await github(same, async (run) => assert.equal((await run()).code, 0));
  assert.ok(!after.pull && !same.pull);
});

test("without the setting it fails and says where to switch it on", async () => {
  const state = {
    commits: merged(1, "One"),
    refuse:
      "GitHub Actions is not permitted to create or approve pull requests.",
  };
  await github(state, async (run) => {
    const { code, said } = await run();
    assert.equal(code, 1);
    assert.match(said, /::error::.*Allow GitHub Actions to create/);
  });
});
