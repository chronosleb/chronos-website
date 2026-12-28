// Keeps one pull request from development into main open, with a list of what
// it would release (.github/workflows/release-pr.yml runs this after every
// merge into development or main).
//
//   node scripts/release-pr.mjs             open it or bring it up to date
//   node scripts/release-pr.mjs --dry-run   print the list, change nothing
//
// It reads GH_TOKEN, GITHUB_REPOSITORY (owner/name) and SHA (the commit the
// workflow runs on) from the environment; a dry run also takes BASE and HEAD
// (branches or commits) to replay the past.
//
// It only writes the block between START and END in the description. What
// people write around it stays, and so does the preview's notice
// (scripts/preview-notice.mjs). It never merges, approves or closes anything.
//
// The titles and descriptions it reads are other people's text: they are only
// ever put into JSON and escaped Markdown, never into a command.

import { appendFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { COMMENT, lineOf, withNotice } from "./preview-notice.mjs";

export const START = "<!-- chronos:release:start -->";
export const END = "<!-- chronos:release:end -->";
const DCO = "dco / commits are signed off";

// The same headings and labels as the release notes (.github/release.yml).
const GROUPS = [
  ["Security", "type: security"],
  ["New and improved", "type: feature"],
  ["Fixes", "type: bug"],
  ["Documentation", "type: docs"],
  ["Dependencies", "type: dependencies"],
  ["Other changes", null],
];

/** Someone's title as plain text: no Markdown, HTML, mentions or links. */
export const plain = (text) =>
  String(text)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>|~]/g, "\\$&")
    .replace(/([@#])(?=\w)/g, "$1\u200b")
    .replace(/:\/\//g, ":\u200b//");

/**
 * What a release holds: its pull requests in the order they were merged, the
 * commits that came without one, and what was taken back out again.
 *
 * `commits`: oldest first, { sha, message, parents, pulls }, where `pulls`
 * are the merged pull requests GitHub ties to the commit:
 * { number, title, body, labels, base, mergeSha }.
 */
export function changesIn(commits, { branch, repo }) {
  const place = new Map(commits.map((c, i) => [c.sha, i]));
  const changes = new Map();
  for (const commit of commits) {
    for (const pull of commit.pulls) {
      // Merged into development, and the merge itself is part of this release.
      if (pull.base !== branch || !place.has(pull.mergeSha)) continue;
      const change = changes.get(pull.mergeSha) ?? { ...pull, text: pull.body };
      change.text += `\n${commit.message}`;
      changes.set(pull.mergeSha, change);
    }
    if (!commit.pulls.length && commit.parents < 2)
      changes.set(commit.sha, {
        title: commit.message.split("\n")[0],
        sha: commit.sha,
        mergeSha: commit.sha,
        labels: [],
        text: commit.message,
      });
  }

  // Newest first, so a revert that was itself reverted takes nothing out.
  const inOrder = [...changes.values()].sort(
    (a, b) => place.get(a.mergeSha) - place.get(b.mergeSha),
  );
  const byNumber = new Map(inOrder.map((c) => [`${c.number}`, c]));
  const undone = new Set();
  const reverted = [];
  for (const change of inOrder.toReversed()) {
    if (undone.has(change) || !/^(revert|reapply)\b/i.test(change.title))
      continue;
    const targets = [
      ...change.text.matchAll(/This reverts commit ([0-9a-f]{40})/g),
    ].map(([, sha]) => changes.get(sha));
    for (const [, name, number] of change.text.matchAll(
      /\bReverts ([\w.-]+\/[\w.-]+)?#(\d+)/g,
    ))
      if (!name || name === repo) targets.push(byNumber.get(number));
    for (const target of new Set(targets))
      if (target && target !== change && !undone.has(target)) {
        undone.add(target).add(change);
        reverted.unshift({ change: target, by: change });
      }
  }
  return { changes: inOrder.filter((c) => !undone.has(c)), reverted };
}

/** The block in the description: one line per change, grouped. */
export function listBlock({ changes, reverted }, { repo, head }) {
  const url = `https://github.com/${repo}`;
  const link = (c) =>
    c.number
      ? `[#${c.number}](${url}/pull/${c.number})`
      : `[${c.sha.slice(0, 7)}](${url}/commit/${c.sha}), without a pull request`;
  const count = `${changes.length} change${changes.length === 1 ? "" : "s"}`;
  const lines = [
    START,
    "<!-- Written by scripts/release-pr.mjs at every merge into development. Write above or below these lines: what stands between them is replaced. -->",
    `**In this release:** ${count}, up to commit ${head.slice(0, 7)}.`,
  ];
  const left = new Set(changes);
  for (const [title, label] of GROUPS) {
    const group = [...left].filter((c) => !label || c.labels.includes(label));
    if (!group.length) continue;
    lines.push("", `**${title}**`, "");
    for (const change of group) {
      left.delete(change);
      lines.push(`- ${plain(change.title)} (${link(change)})`);
    }
  }
  if (reverted.length) {
    lines.push("", "**Went in and was taken back out**", "");
    for (const { change, by } of reverted)
      lines.push(
        `- ${plain(change.title)} (${link(change)}), taken back by ${link(by)}`,
      );
  }
  return [...lines, END].join("\n");
}

/** The description of a new release pull request. */
export const newBody = (block) => `## What and why

${block}

## Waiting before release

- Nothing noted. Write here what has to happen before this goes live.

## Before merging

Merging this puts it on the live site, so only an owner does. Look at the preview first, on a phone too. This pull request opened itself; the list above follows every merge into \`development\`, and the rest of this text is yours to edit.
`;

/** The description with the list in it, in place of an earlier one. */
export function withList(body, block) {
  const text = (body ?? "").replace(/\r\n/g, "\n");
  const from = text.indexOf(START);
  const to = text.indexOf(END, from);
  if (from !== -1 && to !== -1)
    return text.slice(0, from) + block + text.slice(to + END.length);
  // Opened by a person: the list goes under their first heading.
  const heading = /^## What and why[ \t]*$/m.exec(text);
  const at = heading ? heading.index + heading[0].length : text.length;
  return `${text.slice(0, at)}\n\n${block}${text.slice(at)}`.trimStart();
}

/**
 * Commits without the author's sign-off, by the rule of the org's dco check:
 * merge commits and bots are exempt.
 */
export const unsigned = (commits) =>
  commits.filter(
    ({ parents, login, email, message }) =>
      parents < 2 &&
      !login?.endsWith("[bot]") &&
      !message
        .toLowerCase()
        .split("\n")
        .some(
          (line) =>
            line.startsWith("signed-off-by:") &&
            line.includes(`<${email.toLowerCase()}>`),
        ),
  );

async function main() {
  const env = process.env;
  const dry = process.argv.includes("--dry-run");
  const repo = env.GITHUB_REPOSITORY;
  const [owner, name] = repo.split("/");
  const base = (dry && env.BASE) || "main";
  const branch = "development";
  const api = env.GITHUB_API_URL ?? "https://api.github.com";
  const call = async (method, path, json) => {
    const send = () =>
      fetch(`${api}/${path}`, {
        method,
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${env.GH_TOKEN}`,
          "x-github-api-version": "2022-11-28",
        },
        body: json && JSON.stringify(json),
      });
    // A lost connection is worth two more tries, unless it may have created
    // something the first time.
    const again = method !== "POST" || path === "graphql";
    let response;
    for (let tries = again ? 3 : 1; !response;)
      response = await send().catch(async (error) => {
        if (!--tries) throw error;
        await sleep(2000);
      });
    const data = response.status === 204 ? {} : await response.json();
    if (response.ok && !data.errors) return data;
    const why = [data.message, ...(data.errors ?? []).map((e) => e.message)];
    throw new Error(`${method} ${path}: ${response.status} ${why.join(" ")}`);
  };
  const here = `repos/${repo}`;

  // Everything development has and main doesn't.
  const commits = [];
  let mainTree;
  for (let page = 1, total = 1; commits.length < total; page++) {
    const found = await call(
      "GET",
      `${here}/compare/${base}...${(dry && env.HEAD) || branch}?per_page=100&page=${page}`,
    );
    total = found.commits.length ? found.total_commits : 0;
    mainTree = found.base_commit.commit.tree.sha;
    for (const { sha, parents, author, commit } of found.commits)
      commits.push({
        sha,
        parents: parents.length,
        login: author?.login,
        email: commit.author.email,
        message: commit.message,
        tree: commit.tree.sha,
      });
  }
  if (!commits.length) return console.log("main has everything already.");
  const head = commits.at(-1).sha;

  // The pull requests they came with.
  for (let i = 0; i < commits.length; i += 50) {
    const part = commits.slice(i, i + 50);
    const { data } = await call("POST", "graphql", {
      query: `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${part
        .map(({ sha }, n) => `c${n}: object(oid: "${sha}") { ...pulls }`)
        .join(" ")} } }
        fragment pulls on Commit { associatedPullRequests(first: 20) { nodes {
          number title body merged baseRefName mergeCommit { oid } labels(first: 20) { nodes { name } } } } }`,
      variables: { owner, name },
    });
    part.forEach((commit, n) => {
      commit.pulls = data.repository[`c${n}`].associatedPullRequests.nodes
        .filter((p) => p.merged && p.mergeCommit)
        .map((p) => ({
          number: p.number,
          title: p.title,
          body: p.body,
          base: p.baseRefName,
          mergeSha: p.mergeCommit.oid,
          labels: p.labels.nodes.map((l) => l.name),
        }));
    });
  }
  const block = listBlock(changesIn(commits, { branch, repo }), { repo, head });
  const missing = unsigned(commits);
  if (dry) {
    console.log(withList(env.BODY || newBody(block), block));
    return console.log(`\nCommits without a sign-off: ${missing.length}`);
  }

  // The open one, whoever opened it. GitHub allows only one per pair of
  // branches, so even two runs at once can't make a second.
  const open = async () =>
    (
      await call(
        "GET",
        `${here}/pulls?state=open&base=${base}&head=${owner}:${branch}`,
      )
    )[0];
  let pull = await open();
  if (!pull) {
    // Everything was taken back out: nothing would change on the site.
    if (commits.at(-1).tree === mainTree)
      return console.log("development holds the same files as main.");
    try {
      pull = await call("POST", `${here}/pulls`, {
        title: "Releasing tested development into production",
        head: branch,
        base,
        body: newBody(block),
      });
      console.log(`Opened ${pull.html_url}`);
    } catch (error) {
      if (/not permitted to create/.test(error.message))
        throw new Error(
          "GitHub doesn't let workflows open pull requests here. An owner can switch it on: Settings > Actions > General > Workflow permissions > Allow GitHub Actions to create and approve pull requests (first for the organization, then for this repository). Then run this workflow again.",
          { cause: error },
        );
      pull = /already exists/.test(error.message) && (await open());
      if (!pull) throw error;
    }
  }
  if (!pull.labels.some((label) => label.name === "release"))
    await call("POST", `${here}/issues/${pull.number}/labels`, {
      labels: ["release"],
    });

  // The preview's workflow writes to the same description, and GitHub keeps
  // whichever came last. So look again a few seconds after each write, and
  // put back whatever got lost: this list, or the preview's latest line
  // (which its comment always has).
  for (let round = 0; round < 6; round++) {
    if (round) await sleep(Number(env.SETTLE_MS ?? 5000));
    const { body } = await call("GET", `${here}/pulls/${pull.number}`);
    let wanted = withList(body, block);
    if (round) {
      const comments = await call(
        "GET",
        `${here}/issues/${pull.number}/comments?per_page=100`,
      );
      const line = lineOf(
        comments.find((c) => c.body?.startsWith(COMMENT))?.body,
      );
      if (line) wanted = withNotice(wanted, line);
    }
    if (wanted !== (body ?? "").replace(/\r\n/g, "\n"))
      await call("PATCH", `${here}/pulls/${pull.number}`, { body: wanted });
    else if (round) break;
  }
  console.log(`${pull.html_url} is up to date with ${head.slice(0, 7)}.`);

  // GitHub starts no checks for a pull request a workflow opened (they wait
  // for a click). A person's merge into development starts them as usual. So
  // when this commit has none, the workflow runs them and reports the result
  // as a commit status, under the names main's rules ask for.
  const { statuses } = await call("GET", `${here}/commits/${head}/status`);
  const { workflow_runs: runs } = await call(
    "GET",
    `${here}/actions/workflows/ci.yml/runs?head_sha=${head}&per_page=100`,
  );
  if (
    statuses.some((status) => status.context === "check") ||
    runs.some((run) => run.conclusion !== "action_required")
  )
    return console.log("Its checks have started.");
  // This run checks the commit it runs on (SHA). After a release that is
  // main's, and with two merges in a row it can be the older one.
  if (head !== env.SHA) {
    await call("POST", `${here}/actions/workflows/release-pr.yml/dispatches`, {
      ref: branch,
    });
    return console.log("Started a run on development for its checks.");
  }
  const report = (context, state, description) =>
    call("POST", `${here}/statuses/${head}`, {
      context,
      state,
      description,
      target_url: `${env.GITHUB_SERVER_URL}/${repo}/actions/runs/${env.GITHUB_RUN_ID}`,
    });
  await report("check", "pending", "Running in the release-pr workflow");
  await report(
    DCO,
    missing.length ? "failure" : "success",
    missing.length
      ? `Not signed off: ${missing.map((c) => c.sha.slice(0, 7)).join(", ")}`.slice(
          0,
          140,
        )
      : "Every commit is signed off",
  );
  appendFileSync(env.GITHUB_OUTPUT, `unchecked=${head}\npull=${pull.number}\n`);
  console.log("Nothing has checked this commit yet: starting the checks.");
}

if (import.meta.url === `file://${process.argv[1]}`)
  await main().catch((error) => {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  });
