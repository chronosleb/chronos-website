// The preview's notice on a pull request (.github/workflows/preview.yml): a
// line at the top of its description, and the same line in the bot's
// comment. It says where the preview is and which commit it shows. While a
// new commit is being built (a push, or a merge into the PR's branch) it
// says "updating", so an older version is never taken for the latest.
//
// The workflow runs it as
//   node scripts/preview-notice.mjs <updating|ready|failed>
// with GH_TOKEN, GITHUB_REPOSITORY, PR and SHA in the environment, URL for
// "ready" and RUN_URL for "failed". GITHUB_API_URL is GitHub's own.
//
// "sync" (preview-notice.yml, when someone else edits the description)
// copies the comment's line back to the top of the description. CodeRabbit
// writes its summary into the copy of the description it read when its
// review began, which can put an older line back; the comment always has
// the latest one.

export const START = "<!-- chronos:preview:start -->";
export const END = "<!-- chronos:preview:end -->";
export const COMMENT = "<!-- chronos:preview -->";

const short = (sha) => String(sha).slice(0, 7);

/** The preview's address in an earlier notice, if there is one. */
export function linkIn(text, pr) {
  const found = new RegExp(`https://pr-${pr}-[\\w.-]+\\.workers\\.dev`).exec(
    text ?? "",
  );
  return found ? found[0] : null;
}

/** The notice's one line, for a state. */
export function noticeLine(state, { sha, url, runUrl }) {
  if (state === "ready")
    return `**Preview:** ${url} (commit ${short(sha)}). Check it on a phone too before approving.`;
  if (state === "updating")
    return url
      ? `**Preview:** updating to commit ${short(sha)}… Until this line names it, ${url} still shows the version before.`
      : `**Preview:** building the first preview, of commit ${short(sha)}…`;
  if (state === "failed")
    return `**Preview:** the update to commit ${short(sha)} failed ([the run](${runUrl})).${url ? ` ${url} still shows the version before.` : ""}`;
  throw new Error(`No such state: ${state}`);
}

/** The notice's line in the bot's comment, if it is that comment. */
export function lineOf(comment) {
  if (!comment?.startsWith(COMMENT)) return null;
  return comment.slice(COMMENT.length).trim() || null;
}

/** The description with the notice at its top, in place of an earlier one. */
export function withNotice(body, line) {
  const text = body ?? "";
  const block = `${START}\n${line}\n${END}`;
  const from = text.indexOf(START);
  const to = text.indexOf(END, from);
  if (from !== -1 && to !== -1)
    return text.slice(0, from) + block + text.slice(to + END.length);
  return text ? `${block}\n\n${text}` : block;
}

async function main(state) {
  const env = process.env;
  const api = `${env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${env.GITHUB_REPOSITORY}`;
  const call = async (method, path, json) => {
    const response = await fetch(`${api}/${path}`, {
      method,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${env.GH_TOKEN}`,
        "x-github-api-version": "2022-11-28",
        ...(json && { "content-type": "application/json" }),
      },
      body: json && JSON.stringify(json),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
    return response.json();
  };

  const pull = await call("GET", `pulls/${env.PR}`);
  let comment;
  for (let page = 1; ; page++) {
    const list = await call(
      "GET",
      `issues/${env.PR}/comments?per_page=100&page=${page}`,
    );
    comment = list.find((c) => c.body?.startsWith(COMMENT)) ?? null;
    if (comment || list.length < 100) break;
  }
  if (state === "sync") {
    const line = lineOf(comment?.body);
    const body = line && withNotice(pull.body, line);
    if (body && body !== (pull.body ?? "")) {
      await call("PATCH", `pulls/${env.PR}`, { body });
      console.log(`Put back: ${line}`);
    } else console.log("The description's line is already the latest.");
    return;
  }

  const url =
    env.URL || linkIn(pull.body, env.PR) || linkIn(comment?.body, env.PR);
  const line = noticeLine(state, { sha: env.SHA, url, runUrl: env.RUN_URL });

  // Read and written straight after: an edit made in between would be lost.
  const body = withNotice(pull.body, line);
  if (body !== (pull.body ?? ""))
    await call("PATCH", `pulls/${env.PR}`, { body });

  // The comment is posted once there is a preview to open, so the email
  // GitHub sends for it carries the link; after that it is edited.
  const text = `${COMMENT}\n${line}`;
  if (comment && comment.body !== text)
    await call("PATCH", `issues/comments/${comment.id}`, { body: text });
  else if (!comment && state === "ready")
    await call("POST", `issues/${env.PR}/comments`, { body: text });
  console.log(line);
}

if (import.meta.url === `file://${process.argv[1]}`)
  await main(process.argv[2]);
