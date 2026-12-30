# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot,
Gemini and others) and for the people working with them in this repo.

<!-- chronos:org-rules:start (managed by chronosleb/.github: don't edit inside this block) -->

## Org rules (Chronos Space)

Claude Code loads the full rules automatically when a session starts. Other
agents: run this first, and follow what it prints:

```bash
bash "${XDG_CONFIG_HOME:-$HOME/.config}/git/chronos-guardrails/agent/session-start.sh"
```

The rules are also online:
https://github.com/chronosleb/.github/blob/main/guardrails/agent/RULES.md

The essentials:

1. **Never commit or push to `main`.** Work on a branch and open a pull request.
2. **Never get around the guards:** no `--no-verify`, no `CHRONOS_*`
   overrides, no `gh pr merge --admin`, and no edits to the guard workflows.
   If a guard blocks you, fix the cause or ask the human.
3. **No secrets** in code, commits, issues or pull requests.
4. **Sign off every commit:** `git commit -s`. The `dco` check fails a pull
   request if any of its commits lacks the `Signed-off-by:` line.
5. **Fill in every section of the pull request template**, and tick or remove
   every checklist item. The `approval` check stays yellow until you do.
6. **File the bugs and future work you notice as GitHub issues**, labelled
   `type: ...` and `source: agent`, not as TODO comments.
7. **Run this repo's checks before you push** (see Commands below), and keep
   this file accurate when you change the project.

<!-- chronos:org-rules:end -->

## This project

**What it is:** the Chronos website: a static engineering-laboratory site with
pre-rendered films that scrolling plays: the homepage's lab, the Programs
exhibits, and the rover that comes apart and goes back together. The homepage
opens with one printed picture, a long table with people at work. No page
draws live 3D.

**The redesign:** the site is the redesigned website (released as v3.0.0;
the `feature/redesign` branch was merged and deleted). The homepage is
`src/pages/index.astro` with `src/layouts/RedesignLayout.astro`; every other
page, the 404 included, uses
`src/layouts/RedesignPage.astro`. The homepage's sections are
`src/components/home/`, `src/scripts/home/`, `src/data/home.js` and
`src/styles/redesign/home.css`; the parts pages share are
`src/components/redesign/`, `src/scripts/redesign/`,
`src/styles/redesign/redesign.css` and `src/data/redesign.js`; see
`docs/architecture.md`. Branch new work off `development`.

**Stack:** Astro 7 (static output), plain JavaScript (and, on
`feature/redesign` only, Lenis 1.3.30 for the homepage's smooth scrolling),
Node from `.nvmrc`. Hosting: Cloudflare Workers static assets (not
switched on yet). The planned move to Astro and Cloudflare is in
[`docs/REFACTOR-PLAN.md`](docs/REFACTOR-PLAN.md).

### Commands

The high school program's page (`src/components/program/`) plays the rover
story (`src/assets/rover-story/`), the ten sessions' films
(`src/assets/curriculum-rover/`) and the three projects' films
(`src/assets/application-rover/`), all rendered in Blender. Their generators and reproduction instructions
live in `rover-blender/curriculum/` and `rover-blender/applications/`; they render
the lab's own rover, whose file holds the exact printed shapes and stays out of
this public repo (`$CHRONOS_ROVER_BLEND`). Keep raw
renders and generated inspection projects in `.cache/`; ship the optimized
assets and generator sources. These sections add no live WebGL renderer.

| What                                           | Command                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Node                                           | `nvm use` (24.23.0, from `.nvmrc`)                                                                |
| Install                                        | `npm ci` (also installs the git hooks), then `npx playwright install chromium` once               |
| Add or change a dependency                     | `npm install <package>` (saves the exact version)                                                 |
| Change how Chronos is described                | edit `src/data/identity.js`, then `npm run facts`                                                 |
| Change a page's title, headline or description | then `npm run build && npm run og:cards` (its link-preview card and `og-cards.json`)              |
| Run locally                                    | `npm run dev` (http://localhost:4321/)                                                            |
| The built site                                 | `npm run build && npm run serve` (http://127.0.0.1:4173/)                                         |
| E-Shara's site                                 | `npm run eshara:dev` (http://localhost:4338/), `npm run eshara:build && npm run eshara:serve`     |
| Change a fact about E-Shara                    | edit `src/data/eshara.js` (both sites) and `eshara/src/data/arabic.js`; never call it "the first" |
| Format and lint                                | `npm run format`, `npm run lint`                                                                  |
| Test                                           | `npm run test:unit`, `npm run test:e2e`, `npm run test:visual`, `npm run lhci`                    |
| Quick loop                                     | `npm run check:quick` (the `pre-push` hook runs it); with browser tests: `npm run check:fast`     |
| **What CI runs**                               | `npm run check:ci` (the same as `npm run check`); the visual test only by hand                    |

### First-time setup (agents: do this before any work)

On a new machine or a fresh clone, do these in order and confirm each one.
If a step fails, stop and tell the human what happened; don't work around it.

1. `node -v` prints the version in `.nvmrc`. If not: `nvm install && nvm use`
   (on Windows, `nvm-windows` or `fnm` read `.nvmrc` too).
2. `npm ci`. It also installs the git hooks: check that
   `.git/hooks/pre-commit` and `.git/hooks/pre-push` exist and mention
   `scripts/git-hooks`. If npm says EBADENGINE, go back to step 1.
3. `npx playwright install chromium` (the browser tests need it once).
4. `npm run check:fast` passes **before you change anything**. If it fails
   on an untouched checkout, report it instead of fixing unrelated code.
5. The org guardrails are installed: `git config --global core.hooksPath`
   points at `chronos-guardrails`. If not, ask the human to run the
   one-line setup (https://github.com/chronosleb/.github#for-everyone-one-time-setup).

### Reviews

- CodeRabbit, an AI reviewer, comments on ready pull requests
  (`.coderabbit.yaml`). Address its comments: fix what's right, and reply
  with the reason when you disagree. It never counts as an approval.

### Installs, the lockfile and the git hooks

- Use `npm ci` for everyday installs. Use `npm install <package>` only to add,
  remove or upgrade a dependency, and commit `package.json` and
  `package-lock.json` together.
- Node and npm are pinned (`.nvmrc`; `engines` and `packageManager` in
  `package.json`), and `.npmrc` makes npm refuse any other version. If npm
  says EBADENGINE, run `nvm use`; don't work around it.
- **Never edit `package-lock.json` by hand.** On a conflict in it, take
  main's version, run `npm install`, and commit the result:
  `git checkout origin/main -- package-lock.json && npm install`.
- The git hooks run by themselves: `pre-commit` checks the staged files
  (seconds), and `pre-push` runs `npm run check:quick` (about a minute). The
  browser tests and Lighthouse run on the pull request. When `pre-commit`
  fails, fix what it reports and try again. `pre-push` only warns, so the
  push goes ahead, but CI's required `check` fails the same way: fix what it
  reports before you ask for a review. Never skip the hooks.
- The hooks live in `scripts/git-hooks/` (POSIX `sh`: they must run in Git
  Bash on Windows, macOS and Linux). `npm ci` links them in through
  `.git/hooks` (`scripts/install-git-hooks.mjs`), where the org's guardrail
  hooks hand over. **Never set `core.hooksPath`** (no husky or similar): a
  repo-level `core.hooksPath` overrides the org's global one and silently
  switches the guardrails off.
- CI runs `npm run check:ci` (the same as `npm run check`) on pull
  requests that are ready for review, not on
  drafts. Its minutes are shared and limited: push work in progress to a
  draft pull request.
- Two checkouts running checks at once need different ports: `SITE_PORT`,
  `BASELINE_PORT`, `LHCI_PORT`, `ESHARA_PORT` (4173, 4174, 4175, 4176 by
  default).

### Structure

```
src/               the site: pages/, layouts/, components/ (home/, page/, program/, redesign/), scripts/, data/, styles/, assets/
public/            files served as they are
eshara/            E-Shara's own site (https://eshara.chronosleb.com): a second Astro project, with its
                   Worker; its facts come from src/data/eshara.js, which the project's page here reads too
tests/             unit/, e2e/, eshara/ (E-Shara's site), visual/, and site.js (every page and its URL)
scripts/           static server, link check, visual-test and Lighthouse runners, git hooks (git-hooks/)
rover-blender/     the lab's rover in Blender: story/ renders the rover story's pictures, curriculum/ and
                   applications/ the lessons'; chassis/ builds the rover of the first exhibit, with
                   parts of the earlier, invented rover (chronos_rover.blend, build_rover.py)
*-blender/         the other Blender projects (journey, glove, earlier heroes); the site
                   loads only pictures: the films' frames (src/assets/journey/,
                   src/assets/exhibits/) are rendered by chronos-journey-blender/film/
docs/              architecture, the refactor plan, official content, decisions (docs/adr/)
```

### Conventions

- **Don't change how the site looks** unless the owners approved the change.
  The visual test (`npm run test:visual`, pixel comparison with the
  `ui-baseline` tag) is deprecated for now and not run by any check; you may
  run it by hand to confirm a refactor changed nothing visible. Only an
  owner-approved UI change moves the tag; say so in the pull request.
- **Keep it accessible.** `tests/e2e/a11y.spec.js` (part of
  `npm run test:e2e`) runs axe with the WCAG 2.2 A and AA rules on every page
  and the 404 page, at desktop and phone sizes, and fails on any serious or
  critical issue. Fix the markup (ARIA, labels, `lang`) rather than skipping a
  rule. Only an issue that needs a visible change goes in its `KNOWN` list,
  with the elements and the reason, for the owners to decide. The "Skip to
  content" link stays the first focusable element on every page.
- **Releases.** Pull requests go into `development`, each with one `type:`
  label. Only a release (a pull request from `development` into `main`,
  labelled `release`) changes `main`. That pull request opens itself and
  lists every merge into `development` by itself (`release-pr.yml`): don't
  open one by hand, and don't edit the list between its two
  `chronos:release` marks. What has to happen before the release goes under
  "Waiting before release". After its deploy, tag it and publish
  the notes (README, Releases). Never merge it, and never push a tag or
  release, without the owners asking.
- **Tag WebGL tests `@webgl`.** The site draws no 3D, but a graphics chip
  draws the motion between a film's pictures. A browser test that checks that
  ends its title with `@webgl` and runs one at a time; every other test runs
  in parallel with WebGL off (`tests/e2e/helpers.js` explains). Tag a test
  only if it checks the WebGL drawing, and don't add retries or longer waits
  for one test instead: two WebGL tests at once is what made CI and small
  laptops time out.
- Every page is listed once, in `src/data/routes.js`. The navigation, the
  old `#` redirects and every test read it from there.
- **Follow Astro's structure.** One file per page in `src/pages/`, built from
  components in `src/components/` (`home/`, `redesign/`, and `program/` for the
  high school program) with props and slots. No HTML built from strings, and no
  `set:html` except for trusted inline data (JSON-LD) and `Title.astro`, which
  puts back its own slot's rendered HTML with no-break spaces between short
  words. Prettier formats everything.
- **Interactive components carry their own `<script>`,** which imports and
  starts plain-JavaScript logic from `src/scripts/` (for example
  `home/Contact.astro` starts `startContactForm()` from `lab-controls.js`).
  Astro bundles each script once per page that uses the component.
- Exhibits are pre-rendered films (`chronos-journey-blender/film/`), placed
  with `src/components/redesign/Exhibit.astro`; the homepage's lab draws the
  same pictures (`src/scripts/home/`).
  The rover story is a film too: its pictures and their places
  (`src/assets/rover-story/`) come from `rover-blender/story/`.
- **The opening and the lab must work for a stranger on a slow line.** The
  opening's words come first, then its picture (`src/assets/home/table-*.webp`,
  one for each shape of screen), then one small picture of every machine in the
  lab, so no part is ever empty. Preload nothing but the fonts on the homepage:
  it makes the words late. Then every fifth picture of the lab's films to come,
  so they move, with the graphics chip drawing the way in between; slow lines
  and slow devices keep to the small pictures (`src/scripts/redesign/pictures.js`,
  `lens.js`). After changing a machine's pictures, run
  `node scripts/make-small-film.mjs`. `tests/e2e/smooth.spec.js`,
  `tests/unit/small-film.test.mjs` and `npm run test:budgets` fail when these
  two sections get heavier or lose that order.
- Facts live in `src/data/` (`programs.js`, `people.js`, `equipment.js`,
  `services.js`, `rover.js`); titles, descriptions and structured data in
  `src/data/seo.js`. Structured
  data only states what the page shows.
  Don't invent contact details, dates or results.
- **A new card on Updates** (`/updates/` and the homepage's section, one row
  for both: `UpdateCards.astro`) is one entry in `POSTS` in
  `src/data/updates.js` (network, date and link as the network shows them, our
  own words) and a square picture of ours in `src/assets/updates/`. No embeds:
  the networks' scripts and cookies stay off the site.
- A film about Chronos gets its own page: an entry in `FILMS` in the same file,
  and `sh scripts/encode-post-film.sh SOURCE.mp4 SLUG STILL_SECONDS` for its
  files (`public/films/`). Then `npm run build && npm run og:cards`.
- **How Chronos is named and described, its public facts and its profile
  URLs are in `docs/ENTITY-FACTS.md`.** Use its wording exactly (the name is
  "Chronos"; "Chronos Lab" only as the structured data's alternate name), and
  change a fact there first. The name, tagline and descriptions themselves
  are written once, in `src/data/identity.js`: edit them there and run
  `npm run facts`, which copies them into ENTITY-FACTS.md (a unit test fails
  until you do).
- `@playwright/test` and the Playwright image in `ci.yml` and `deploy.yml`
  (`mcr.microsoft.com/playwright:v<version>-noble`) must be the same version:
  upgrade them together, by hand. Dependabot skips it.
- `package.json` overrides the `chrome-launcher` of `@lhci/cli` with the
  version Lighthouse itself uses. Lighthouse CI 0.16.1 asks for 0.13.4, which
  brings in `rimraf` 3 and a `glob` with a security advisory
  (GHSA-c6wh-w8c3-cv3g); it only calls `Launcher.getInstallations()`, which
  works the same in 1.x. When Lighthouse moves to a newer `chrome-launcher`,
  move the override with it; drop it once a Lighthouse CI release asks for
  1.x itself.
- Never edit the rover story's pictures or `places.json`
  (`src/assets/rover-story/`) by hand: change `rover-blender/story/`, render,
  and encode again (`rover-blender/README.md`). The labels' lines follow the
  parts by the names in `ANNOTATIONS` (`src/data/rover.js`), and `spot` there
  is the empty ground each label stands on: choose it again if the pictures
  change. The rover's own file holds
  the exact printed shapes: **never add it, or any CAD, print or Blender file
  of the lab's parts, to this public repo.**
- Never edit the films' frames (`src/assets/journey/`, `src/assets/exhibits/`)
  by hand: change the scene in `chronos-journey-blender/film/shots/`, render
  it and run `npm run film:encode` (`chronos-journey-blender/film/README.md`).
  Keep the text side of a journey frame dark and quiet. The films draw
  pictures, not WebGL: their tests are not tagged `@webgl`.
- Never rename, delete or add to the `public/<32 hex characters>.txt` file: it
  is the IndexNow key (`scripts/indexnow.mjs`), checked by Bing and the other
  engines. A new key needs the same name and content, and only one may exist.
- Pages don't show empty frames, "pending" notes or markers for what isn't
  ready: a part is added when its content is real. State only what is true: no
  dates the team hasn't set.
- **One level only:** a page stands behind a card of the homepage, never under
  another page. Keep it short: the facts and the way in on the first screen, one
  message a section (`docs/architecture.md`, The pages). A page that moves or
  goes leaves a 301 in `public/_redirects`.
- Stay within the budgets (`npm run test:budgets`, `npm run lhci`): little
  JavaScript, one stylesheet, self-hosted fonts only.
- The Content-Security-Policy (`public/_headers`) allows no inline styles and
  only inline scripts whose hash the build adds. Don't add `style="..."`
  attributes or `<style>` tags; use the stylesheets.
- Colours come from the team's palette, Day and Night: the tokens at the
  top of `src/styles/redesign/redesign.css` (`docs/architecture.md` lists
  them). Use a token, or a palette colour with some transparency; don't add
  a colour that isn't in the palette. The site has one look: no light and dark
  switch (the owners, 2026-12-27). `#b12129` is for the logo and buttons only;
  red grounds are `#9c3231`. No word in a title is italic.
- The brand kit, [chronosleb/brand](https://github.com/chronosleb/brand),
  has the same palette (`colours/colours.json`), fonts and logos. A change to
  the palette, to the fonts (`src/assets/fonts/`) or to the brand marks
  (`src/assets/brand/`) comes with the same change in the kit, as a brand
  pull request opened alongside. The kit's `scripts/check_website.py` checks
  this repo's `development` branch on its pull requests and every Monday,
  and fails when they differ.
- Lint rules are on unless `eslint.config.js` or `.stylelintrc.json` turns
  them off with a reason. Fix the code rather than turning a rule off.
