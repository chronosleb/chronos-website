# Chronos website

The website of Chronos, an independent engineering laboratory in Lebanon: a
static site with exhibits rendered in Blender, among them a rover that comes
apart and goes back together as you scroll.

The site is moving to Astro and Cloudflare in small steps, without changing
how it looks. See [`docs/REFACTOR-PLAN.md`](docs/REFACTOR-PLAN.md).

## Setup

Once per laptop (Ubuntu, macOS, or Git Bash on Windows 11), after the org's
[one-time setup](https://github.com/chronosleb/.github#for-everyone-one-time-setup):

```sh
nvm install                      # Node 24.23.0 from .nvmrc, with npm 11
nvm use                          # in each new terminal
npm ci                           # the dependencies, and the git hooks below
npx playwright install chromium  # the browser the tests use
```

With nvm-windows, name the version: `nvm install 24.23.0`, `nvm use 24.23.0`.
Files check out with LF line endings on every OS (`.gitattributes`), as
Prettier expects; in a Windows clone made before that, run `npm run format`
once.

Everyone uses the same Node and npm (`.nvmrc`, and `engines` and
`packageManager` in `package.json`). npm refuses any other (`.npmrc`), so
`package-lock.json` doesn't change from one laptop to the next. Use `npm ci`
to install; `npm install <package>` only to add or change a dependency.

Then `npm run dev` and open http://localhost:4321/. The rover experience is
http://localhost:4321/high-school-program/. To check the production build instead:
`npm run build && npm run serve` (http://127.0.0.1:4173/).

## What runs when

- **`git commit`:** the `pre-commit` hook checks the staged files with
  Prettier, ESLint and Stylelint. A few seconds.
- **`git push`:** the `pre-push` hook runs `npm run check:quick`: format,
  lint, unit tests, build, links and budgets. About a minute. The browser
  tests and Lighthouse take several minutes on a laptop, so they run on the
  pull request instead (or by hand: `npm run check:fast`, `npm run check`).
  The hook only warns: if a check fails, or can't run on your laptop, it says
  so and the push goes ahead.
- **A pull request that is ready for review:** CI
  (`.github/workflows/ci.yml`) runs `npm run check:ci` (everything except
  the visual test) when it is opened,
  reopened or marked ready, and on each push to it. Draft pull requests and
  documentation-only changes skip it. Its `check` is required, so a pull
  request whose checks fail can't be merged.
- **A merge to `main` (a release, see [Releases](#releases)):** `deploy.yml`
  checks again, then deploys to https://chronosleb.com and tells Bing and the
  other IndexNow search engines that the pages changed
  (`scripts/indexnow.mjs`; `npm run indexnow -- --dry-run` shows the notice).

So the usual mistakes show up on your laptop within a minute, and CI, whose
minutes are shared and limited, is what stops them. When the `pre-commit`
hook stops a commit, it says which command fixes it (such as
`npm run format`). Fix the cause and try again. When `pre-push` reports a
failure, fix it before you ask for a review: the pull request's checks will
fail the same way. Don't skip the hooks: that skips the org's guardrails too.

The browser tests run in two lanes, so they pass on a small laptop as well
as on CI. Tests that check what a graphics chip draws (the motion between a
film's pictures) end their title with `@webgl`. They run one at a time
(Playwright project `e2e-webgl`), because two browsers drawing WebGL without
a GPU starve each other. Every other test runs in parallel with WebGL turned
off (project `e2e`). A failing test that asked for WebGL but isn't tagged says
to tag it. A tagged test that draws none fails too, which keeps the
one-at-a-time lane short. `E2E_WORKERS` sets how many
browsers run at once (a number or a percentage, such as
`E2E_WORKERS=1 npm run test:e2e`).

How the hooks work: the org's guardrails are global git hooks. They stop
commits and pushes to `main` and scan for secrets, then hand over to this
repo's hooks in `.git/hooks`. `npm ci` puts two small shims there
(`scripts/install-git-hooks.mjs`) that run `scripts/git-hooks/pre-commit` and
`scripts/git-hooks/pre-push` from your checkout, so changes to those scripts
apply at once. A hook of your own that is already there is left alone, and
`npm ci` says how to combine them. Never set `core.hooksPath` in this repo
(as husky does): it switches off the org's guardrails.

Running the checks in two checkouts at once? Give one of them other ports:
`SITE_PORT`, `BASELINE_PORT`, `LHCI_PORT` and `ESHARA_PORT` (4173, 4174, 4175 and
4176 by default).

## Commands

| Command                | What it does                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `npm ci`               | Install the dependencies exactly as locked, and the git hooks                               |
| `npm run dev`          | The site with live reload at http://localhost:4321/                                         |
| `npm run serve`        | Serve the built site at http://127.0.0.1:4173/                                              |
| `npm run format`       | Format everything with Prettier                                                             |
| `npm run lint`         | ESLint (JavaScript), Stylelint (CSS) and `astro check`                                      |
| `npm run test:unit`    | Unit tests: the rover story, the films and the facts (`node --test`)                        |
| `npm run test:links`   | Every local link and asset in the HTML exists                                               |
| `npm run test:budgets` | Every page stays within its size budgets (see Performance)                                  |
| `npm run test:e2e`     | Browser tests: every page, menu, form, the rover and accessibility (axe)                    |
| `npm run test:visual`  | Deprecated for now, not run by any check: pixel comparison with the approved UI (see below) |
| `npm run lhci`         | Lighthouse: performance, accessibility, best practices, SEO                                 |
| `npm run check:quick`  | Format, lint, unit, build, links and budgets. The `pre-push` hook runs it                   |
| `npm run check:fast`   | `check:quick`, then the browser tests                                                       |
| `npm run check`        | Everything except the visual test: `check:fast`, then Lighthouse                            |
| `npm run check:ci`     | What CI runs on pull requests: the same as `npm run check`                                  |

### E-Shara's site

`eshara/` is a second Astro site, https://eshara.chronosleb.com, for E-Shara,
the sign language glove. It has its own Worker, which also sends
ishara.chronosleb.com and e-shara.chronosleb.com to it. Its facts are in
`src/data/eshara.js`, which the project's page on this site reads too; its
Arabic is in `eshara/src/data/arabic.js`.

| Command                                                                      | What it does                                                                                  |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm run eshara:dev`                                                         | The site with live reload at http://localhost:4338/                                           |
| `npm run eshara:build`                                                       | Build it into `dist-eshara/`                                                                  |
| `npm run eshara:serve`                                                       | Serve the built site at http://127.0.0.1:4174/                                                |
| `npm run eshara:card`                                                        | Make its link-preview card again                                                              |
| `npm run eshara:build && npx wrangler deploy --config eshara/wrangler.jsonc` | Put it online (by hand: `deploy.yml` deploys only the Chronos site)                           |
| `npm run eshara:indexnow -- --dry-run`                                       | The notice to Bing and the others that its pages changed; after a deploy, without `--dry-run` |

`npm run check` builds and tests both sites.

### Visual tests (deprecated for now)

Not run by `npm run check`, the git hooks or CI: it's slow. It still works on
demand if you want to confirm a change didn't alter how pages look.

`npm run test:visual` screenshots the approved UI (the git tag `ui-baseline`)
and this version the same way, in the same browser, and compares them: 13
pages at desktop and phone sizes, plus the rover at three points of its story.
Everything outside the canvases must match exactly; each canvas may
differ by under 1% of its pixels, because software WebGL leaves a few stray
pixels that change from run to run. Differences are in
`playwright-report/` (`npx playwright show-report`).

A pull request that changes the UI on purpose needs the owners' approval, and
then moves the tag: `git tag -f ui-baseline <commit> && git push -f origin ui-baseline`.

### Accessibility tests

`tests/e2e/a11y.spec.js` runs [axe](https://github.com/dequelabs/axe-core)
with the WCAG 2.2 A and AA rules on every page and the 404 page, at desktop
and phone sizes, and on the rover's inspection mode. Any serious or critical
issue fails it. It also checks the "Skip to content" link. Run it alone with
`npm run test:e2e -- tests/e2e/a11y.spec.js`.

Issues that can only be fixed by changing how the site looks (for now, some
small red text that is below the 4.5:1 contrast ratio) are listed in its
`KNOWN` list, with the elements and the reason, until the owners decide.

## Structure

```
src/pages/          one file per page (index.astro, about.astro, programs/[slug].astro, ...),
                    plus 404.astro, robots.txt.js and llms.txt.js
src/layouts/        RedesignLayout.astro (the homepage) and RedesignPage.astro (every other page)
src/components/     Head, and by place:
  home/             the homepage's sections: Opening, Lab, Programs, Products, People, ...
  redesign/         what every page shares: Header, Footer, ...
  page/             the parts of the pages behind the homepage's cards: Hero, Machine, Columns, ...
  program/          the high school program's page: the rover, the ten sessions, the projects
src/scripts/        browser code the components start: home/ (the homepage), redesign/
                    (the navbar, scrolling, the cursor), program/ (the high school program)
src/data/           the facts: programs, people, equipment, services, rover, journey; every page's
                    URL (routes.js); titles and structured data (seo.js)
src/styles/         redesign/ (redesign.css has the tokens and the shared parts, home.css
                    the homepage, page.css the pages under it)
src/assets/         logo, fonts and the pre-rendered films' frames (journey/, exhibits/
                    and rover-story/; hashed file names when built); on
                    feature/redesign also brand/ (SVG marks) and people/ (portraits)
public/             files served as they are: favicon and touch icon, _headers, og/ preview image
tests/              unit/, e2e/ (Playwright), visual/, and site.js (the list of pages)
scripts/            test server, link check, budgets, film encoding, test runners,
                    and the git hooks (git-hooks/, installed by npm ci)
rover-blender/      the lab's rover in Blender: the rover story's, the curriculum's and the
                    applications' renders, and the earlier rover with its generator
*-blender/          the other Blender projects: the journey (chronos-journey-blender/,
                    whose film/ renders the homepage film and the exhibits of
                    Services, Programs and The space), the glove, and the earlier
                    Core and workcell heroes
docs/               architecture, the refactor plan, going live, decisions (docs/adr/)
```

### Changing things

- **Text on a page:** the page's file in `src/pages/`, or the section's
  component in `src/components/`.
- **Facts** (programs, team, equipment, services): `src/data/`. Every page,
  the structured data and `llms.txt` update together.
- **A new page:** add it to `src/data/routes.js` and create its file in
  `src/pages/`; the navigation, sitemap and tests pick it up.
- **Styles:** `src/styles/`. Colours, fonts and layout constants are tokens
  at the top of `src/styles/redesign/redesign.css`; the rules use them, not raw values. The
  site has one look: there is no light and dark switch.
  Only an owner-approved UI change may alter how pages look.

More detail: [`docs/architecture.md`](docs/architecture.md). The official
Program 1 content is in [`docs/content/program-01.md`](docs/content/program-01.md).

## Performance

- Pages load 4 to 14 KB of JavaScript (gzip), and the Pre-University page, with
  its rover story and curriculum, 33 KB. The films, the rover story included,
  are pre-rendered pictures: no page has live 3D.
- One stylesheet (24 KB gzip). Fonts are self-hosted and preloaded: no
  requests to Google. The only outside request is Cloudflare Web Analytics
  (below).
- The rover story's pictures are 4.2 MB in all. They load as the visitor
  scrolls, the turntable's only near the end; with reduced motion, only one
  loads until the visitor turns the rover.
- `public/_headers`: hashed files are cached for a year; every response gets
  a strict Content-Security-Policy and other security headers. The test
  server applies the same file, so browser tests catch policy violations.
- `npm run test:budgets` and Lighthouse (`npm run lhci`) fail the check when
  a page goes over budget.

## Search and sharing

Each page gets its title and description from its own visible copy
(`src/data/seo.js`), a canonical URL, Open Graph and Twitter tags with a
1200×630 preview card per page (`public/og/<page>.jpg`, in the brand kit's
link-preview layout: the page's own headline on the homepage's red table, made
by `npm run og:cards` after a build; run it again when a page's title or
headline changes). Each card's address carries a hash of the image
(`src/data/og-cards.json`), so apps that keep a card by its address fetch a
changed one. Structured data (JSON-LD) is built only from facts the site
shows. Its logo for search engines is the brand kit's
square gear (`public/icon-512.png`). Pages allow large image previews and full
snippets (`max-image-preview:large`). Astro writes `sitemap-index.xml`, with
each page's `lastmod`: the last commit that changed the page's own file or the
`src/data` modules it uses (`scripts/content-dates.mjs`); `robots.txt` points
to it. Builds use `SITE_URL` for absolute URLs; deploys must set it.

For AI search (GEO): every page reads without JavaScript, and `llms.txt`
summarises the site from the same data. The policy for AI crawlers is one
setting, `AI_CRAWLER_POLICY` in `src/data/robots.js` (allow all, search only,
or block all); it allows all until the owners decide.

## Deploys

- **Previews:** each pull request gets its own Cloudflare preview, linked at
  the top of its description and in a comment
  (`.github/workflows/preview.yml`, `scripts/preview-notice.mjs`). Each new
  commit on its branch builds it again, a merge into that branch included (the
  release PR's preview follows `development`): the link says "updating" until
  the new version is up. When someone else's edit to the description puts an
  older line back (CodeRabbit's summary can),
  `.github/workflows/preview-notice.yml` copies the comment's line back.
  Search engines are told to skip previews. Open the preview, on a phone too,
  before approving. Pull requests from forks and from Dependabot, and those
  that only change docs (`*.md`, `docs/`, `rover-blender/`), get no preview:
  check those out and run `npm run build && npm run serve`.
- **Production:** `.github/workflows/deploy.yml` deploys `main` to
  https://chronosleb.com (Cloudflare) after every merge, once `main-guard`
  has checked that the push came from a pull request. How it was set up:
  [`docs/GO-LIVE.md`](docs/GO-LIVE.md).

## Releases

Work goes into `development`. A **release** brings `development` into `main`,
which deploys it. Each release gets a version tag and release notes on
GitHub's [Releases](https://github.com/chronosleb/chronos-website/releases)
page, so anyone can see what's live and what changed.

**Versions** follow `vMAJOR.MINOR.PATCH`:

| Bump  | When                                                          | Example                         |
| ----- | ------------------------------------------------------------- | ------------------------------- |
| MAJOR | the site is rebuilt, or existing addresses or behaviour break | v2.0.0: the Astro rebuild       |
| MINOR | new pages, sections or features                               | v2.1.0: rendered films          |
| PATCH | fixes and small changes only                                  | text corrections, a broken link |

**Labels.** Give every pull request into `development` one `type:` label:
`type: feature`, `type: bug`, `type: security`, `type: docs`,
`type: dependencies` or `type: task`. GitHub sorts the release notes by them
(`.github/release.yml`).

**To release:**

1. The release pull request, from `development` into `main`, is already open:
   the `release-pr` workflow opens it at the first merge into `development`
   after a release, and brings its list up to date at every merge after that
   (`.github/workflows/release-pr.yml`, `scripts/release-pr.mjs`). Never open
   a second one. Everything outside the list is yours to edit: write what
   still has to happen under "Waiting before release". If the release gets a
   version, title it `Release vX.Y.Z: <what's in it>`. Its label `release`
   keeps it out of the notes.
2. Check CI and the preview link. A code owner approves, then merges it (a
   merge commit, not a squash, so `main` and `development` keep the same
   history). The merge deploys.
3. Once the deploy has finished and the live site looks right, tag the merge
   commit and publish the notes:

   ```bash
   gh release create vX.Y.Z --target main --generate-notes --title "vX.Y.Z: <what's in it>"
   ```

   Then edit the release on GitHub: put a short summary for visitors above
   the generated list.

**How the release pull request opens itself.** An owner has to allow it once:
Settings > Actions > General > Workflow permissions > "Allow GitHub Actions to
create and approve pull requests", for the organization and then for this
repository. Without it, `release-pr` fails and says so, but still keeps a pull
request that a person opened up to date. GitHub starts no checks for a pull
request that a workflow opened, so `release-pr` runs `ci.yml` and `preview.yml`
for it and reports `check` and `dco` as commit statuses; the workflow runs that
GitHub shows as waiting for approval there can be left alone. From the next
merge into `development` on, the checks start the usual way. Nothing but an
owner's merge releases. See what the list would say:
`GITHUB_REPOSITORY=chronosleb/chronos-website GH_TOKEN=$(gh auth token) node scripts/release-pr.mjs --dry-run`.

The earlier versions are tagged too: v1.0.0 (the original site), v1.1.0 (the
cinematic 3D, still the old site), v2.0.0 (the new foundation) and v2.1.0
(the rendered films).

## How we work

- Work on a branch from `development` and open a pull request into
  `development`, with a `type:` label. It merges once its checks pass.
  `main` only changes through releases (see [Releases](#releases)).
- Still working on it? Open it as a draft: CI waits until you mark it ready
  for review. Your pushes are checked on your laptop either way.
- **CodeRabbit** (an AI reviewer) comments on every pull request into `main`
  or `development` once it's ready for review: a summary, then line comments.
  Treat it as a helpful extra reviewer: fix what's right, reply to what isn't.
  Approval still comes from the repo's admins. Ask it things in a comment,
  for example `@coderabbitai review` or `@coderabbitai summary`. Its settings
  are in `.coderabbit.yaml`.
- Dependabot opens update pull requests on Mondays
  (`.github/dependabot.yml`): one for all minor and patch updates, one per
  major update. Playwright is upgraded by hand (`AGENTS.md`).
- Fill in the pull request template. An admin of this repo approves.
- AI agents follow [`AGENTS.md`](AGENTS.md).
- The org's guide: https://github.com/chronosleb/.github/blob/main/CONTRIBUTING.md

## Content and its limits

The site has Home, Programs and their details, Projects, The Space, Services,
Our Story (with the team) and Contact. The official program facts, phased
rollout and team profiles are kept as supplied. The rover is a visual example
across disciplines: not a promise that students build this exact machine, and
not a demonstration of autonomous AI.

Still pending from Chronos: project documentation, approved photos and video,
team portraits and LinkedIn links, the confirmed equipment inventory, opening
hours and public contact details. Reservations and availability are
non-working previews; the contact form only copies an inquiry and sends
nothing. The Arabic version and real booking or messaging are future work.

## Visitor analytics

On the live site, Cloudflare adds Cloudflare Web Analytics to every page: a
small script from `static.cloudflareinsights.com` that reports visits, pages,
referrers, countries, devices and loading speed to the Cloudflare dashboard
(chronosleb.com → Web Analytics). It sets no cookies and doesn't follow
visitors across sites, so it needs no consent banner. Ad blockers block it,
so it undercounts. It isn't in the code: Cloudflare injects it, and
`public/_headers` allows it. Local builds and previews don't load it.

The privacy policy (https://chronosleb.com/privacy/,
`src/pages/privacy.astro`) describes this, what the site keeps in the
browser, the contact form, and the Google sign-in of the team's tools
(chronosleb/office). Google requires it for that sign-in (the Branding page of
Google Cloud project `chronos-tools`), and its brand verification asks the
homepage to link the policy and say what the "Chronos" sign-in is for: the
footer does both, on every page. When any of these changes, update the page
and its date.

## Third-party code

The homepage film is rendered from CC0 assets (Poly Haven skies, textures and scanned
props; MakeHuman people); see `chronos-journey-blender/film/SOURCES.md`.
