# Going live

What an admin does, once, to turn on previews and production deploys. Until
then, both workflows skip themselves and cost nothing.

## 0. Merging the refactor

The refactor is a stack of branches, each built on the one before. Merge them
into `main` in this order, one pull request each:

| Branch                        | What it does                                                     |
| ----------------------------- | ---------------------------------------------------------------- |
| `docs/refactor-plan`          | The plan (`docs/REFACTOR-PLAN.md`)                               |
| `refactor/00-guardrails`      | Org guardrail workflows, `AGENTS.md`, `CLAUDE.md`                |
| `refactor/01-format`          | Prettier formatting only                                         |
| `refactor/02-tooling`         | `package.json`, ESLint, Stylelint, `npm run check`               |
| `refactor/03-tests-ci`        | Browser, visual, link and Lighthouse tests; `ci.yml`             |
| `refactor/04-previews`        | Cloudflare config, `preview.yml`, `deploy.yml` (both off)        |
| `refactor/05a-astro-scaffold` | Astro builds the site, unchanged                                 |
| `refactor/05b-real-routes`    | One URL and real HTML per page; old `#` links redirect; 404 page |
| `refactor/05c-cleanup`        | Removes `chronos-website/`; docs                                 |
| `refactor/06-seo`             | Titles, descriptions, canonical URLs, previews, JSON-LD, sitemap |
| `refactor/07-geo`             | `llms.txt`, AI crawler policy                                    |
| `refactor/08-performance`     | Self-hosted fonts, compressed rover, lazy 3D, headers, budgets   |
| `refactor/09-accessibility`   | Invisible accessibility fixes, axe check                         |
| `refactor/10-three-upgrade`   | three.js 0.170 to 0.187                                          |
| `refactor/11-team-setup`      | Pinned Node and npm, git hooks, cheaper CI, Dependabot           |
| `refactor/extra-logo-webp`    | Optional: lighter logo, needs approval (decision 4 below)        |

How:

1. **First get the team's unpushed work onto `main`.** Then rebase the stack
   onto it: `git switch refactor/11-team-setup && git rebase --update-refs
origin/main` rebases every branch at once. Formatting (phase 1) conflicts
   are mechanical: take the team's version and run
   `npx prettier@3.10.1 --write .` again. Changes the team made to
   `chronos-website/*.js` after the moves need copying into `src/` by hand
   (phases 5a and 5b say where each file went).
2. **Open the first pull request** (`docs/refactor-plan` into `main`), and each
   next one with the previous branch as its base. With "Automatically delete
   head branches" on, GitHub moves the next pull request to `main` when its
   base is merged.
3. **Approve workflow changes before merging** (phases 0, 3, 4 and 11):
   main-guard can't undo pushes that touch `.github/workflows/`.
4. **Check CI before approving.** It runs `npm run check` (about 6 minutes on
   this private repo's free Actions minutes; docs-only changes skip it).
   From phase 11 on, it runs only on pull requests that are ready for
   review, and the same checks run on each laptop before every push.
5. Repo settings that go with phase 0 (not in any branch): the org labels
   (`scripts/sync-labels.sh chronos-website` in `chronosleb/.github`),
   `MAIN_GUARD_MODE=report` for the first week, `MAIN_GUARD_APPROVERS`, and
   "Automatically delete head branches".

## 1. Cloudflare

1. Create (or pick) the Cloudflare account that will own the site. Decide who
   owns it (refactor plan, decision 5).
2. **My Profile > API Tokens > Create Token**, template **Edit Cloudflare
   Workers**, limited to that account. Nothing else.
3. Note the **Account ID** (Workers & Pages overview, right-hand side).

## 2. GitHub (repo Settings > Secrets and variables > Actions)

| Kind     | Name                    | Value                                                                                |
| -------- | ----------------------- | ------------------------------------------------------------------------------------ |
| Secret   | `CLOUDFLARE_API_TOKEN`  | the token from step 1.2                                                              |
| Secret   | `CLOUDFLARE_ACCOUNT_ID` | the account ID                                                                       |
| Variable | `CLOUDFLARE_PREVIEWS`   | `on`: every pull request gets a preview                                              |
| Variable | `PRODUCTION_DEPLOY`     | `on`: approved merges to `main` deploy                                               |
| Variable | `SITE_URL`              | `https://chronosleb.com`, the production address; production won't deploy without it |

Before turning previews on, create the Worker once: in Cloudflare, **Workers &
Pages > Create > Worker**, named `chronos-website` (the name in
`wrangler.jsonc`). Previews upload new versions of that Worker, and fail if it
doesn't exist yet.

Turn previews on first and check one. Turn production on when the domain is
ready.

## 3. Domain

The domain is **chronosleb.com**. In Cloudflare, add it to the account, then
**Workers & Pages > chronos-website > Settings > Domains & Routes > Add custom
domain**: `chronosleb.com`, plus `www.chronosleb.com` redirecting to it, so
the site has one address (the canonical URLs use `SITE_URL`).
Leave "Block AI bots" as decided (refactor plan, decision 3).

## 4. Once the domain serves HTTPS

Done: `Strict-Transport-Security: max-age=31536000; includeSubDomains` is in
the `/*` rule in `public/_headers`. It can't be undone quickly (browsers
remember it for a year), so keep chronosleb.com and its subdomains on HTTPS.

## 5. After launch

- Add the site to Google Search Console and Bing Webmaster Tools, and submit
  `https://chronosleb.com/sitemap-index.xml`.
- Check a page with Google's Rich Results Test and a link preview (paste a
  page link into WhatsApp or LinkedIn).

## Decisions still open

From the refactor plan, section 14. The site works without them, but these
need an owner:

1. **Official name: decided (2026-12-07).** "Chronos", on chronosleb.com
   (`SITE_URL`, section 2). The site uses it everywhere (`SITE_NAME` in
   `src/data/seo.js`); the logo sets it in capitals. Structured data keeps
   "Chronos Lab" as the alternate name only. Still to do outside the site:
   the same name on LinkedIn and Google Business Profile.
2. **Public contact facts** (address or city, email, phone, social profiles).
   Showing them is a UI change; once shown, add them to `ORGANIZATION` in
   `src/data/seo.js` so structured data and `llms.txt` carry them.
3. **AI crawler policy:** `AI_CRAWLER_POLICY` in `src/data/robots.js`.
   Currently "allow-all" (option A). If the DNS is on Cloudflare, also check
   its "Block AI bots" setting matches.
4. **The logo file.** It is a 640 KB PNG; the budget is 15 KB. An SVG from the
   original artwork would meet it. A lossless WebP (77 KB) looks the same but
   differs from today's rendering by up to 0.9% of a screenshot's pixels, over
   the 0.1% allowed for encoding-only changes: it's on the branch
   `refactor/extra-logo-webp` for the owners to approve or skip.
