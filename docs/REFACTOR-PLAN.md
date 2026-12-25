# Chronos website: refactor plan

Status: proposal for review, for the website team and their AI agents. Based on `main` at `c9c750e`. Sources were checked on 2026-12-02.

## 1. Goal and non-goals

**Goal:** move the site to a maintainable stack and improve SEO, GEO (being understood and cited by AI search) and performance. The site must look and behave the same.

**Non-goals:**

- No visual or copy changes.
- No new features (Arabic version, a working contact form, booking).
- No production launch. The production deploy is built but stays off.

### Acceptance bar: pixel-identical UI

- Tag `c9c750e` as `ui-baseline`.
- Playwright takes full-page screenshots of all 13 routes at 1440×1000 and 390×844, plus the rover at scroll progress 0, 0.53 and 0.95. It compares `ui-baseline` with each PR.
- Shots run in the pinned Playwright Docker image. They wait for fonts and the GLB, freeze the 3D clock, disable CSS animations, and reveal every `data-reveal` block first.
- **Pass means zero differing pixels.** The one exception is a PR that only changes asset encoding (logo, fonts, GLB). It may differ by up to 0.1% of pixels, with the diff images attached and an approver's approval.
- Behaviour tests port today's four browser scripts (nav, menu, filters, toggles, clipboard, rover, reduced motion, keyboard).

Intended behaviour changes, which the owners must sign off:

- `#programs/01` becomes `/programs/pre-university/`, and old links redirect.
- An unknown URL shows a 404 page instead of Home or Program 02.
- Moving between pages is a normal page load. It looks the same, and prefetching keeps it fast.

## 2. Target stack (decided)

**Astro 7 with static output, three.js from npm, plain JavaScript, and Node LTS pinned in `.nvmrc`.** Astro 7.4 requires Node 22.23.4 or newer.

This confirms the assessment:

- **Real HTML per route,** each with its own title, meta tags and JSON-LD, readable without JavaScript. This is the main SEO and GEO gain.
- **Easy port.** `site-pages.js` is already HTML strings, so it ports to `.astro` almost line for line. The three.js classes move unchanged.
- **three.js only where needed.** Astro bundles plain `<script>` tags [AS1], and each scene loads three.js with `import()` near the viewport. The 8 routes without 3D never download it.
- **Hashed file names** for long caching, built-in i18n for Arabic [AS2], and a static output with no server.

Rejected:

- **Staying buildless:** no per-route HTML.
- **Plain Vite:** per-page HTML, the sitemap and i18n would all be manual.
- **React or Next.js:** a runtime the site doesn't need.

Keep three at `0.170.0` during the migration and upgrade it in its own PR.

## 3. Hosting (decided)

|                                    | Vercel Hobby                                                                                                       | Cloudflare (free)                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Commercial use                     | Personal or non-commercial only [V1]. Chronos sells services, so it would need Pro at $20 per seat per month [V2]. | No non-commercial clause [C1]                                                                                                                        |
| Private repo owned by a GitHub org | The Git integration can't connect org repos on Hobby [V3]                                                          | Supported once an org owner installs the app [C2]                                                                                                    |
| Bandwidth                          | 100 GB per month [V2]                                                                                              | Static asset requests are free and unlimited [C3]                                                                                                    |
| Build limits                       | 100 deployments per day, 45 minutes, 1 concurrent [V3]                                                             | Pages: 500 builds per month, 20 minutes, 1 concurrent [C4]. We build in Actions, which shares the org's free Actions minutes for private repos [G1]. |
| File limits                        | 100 MB of static uploads [V3]                                                                                      | 20,000 files, 25 MiB each [C5]                                                                                                                       |
| PR previews                        | Yes [V4]                                                                                                           | `wrangler preview`: 100 per Worker on Free, public by default, can be locked with Cloudflare Access [C6]                                             |
| Custom headers                     | `vercel.json`                                                                                                      | A `_headers` file, up to 100 rules [C7][C8]                                                                                                          |
| Git integration or Actions         | Both [V4]                                                                                                          | Both; Actions uses `cloudflare/wrangler-action` [C9]                                                                                                 |

**Decision: Cloudflare Workers with static assets (no server code), deployed from GitHub Actions.**

- Vercel Hobby fails on commercial use and on org repos.
- Cloudflare's docs send new static sites to Workers, not Pages [C10].
- Deploying from Actions lets production wait for main-guard. Git auto-deploy would publish a direct push before the guard undoes it.

Workflows:

- `ci.yml`: `npm run check` on every PR and branch push. (Since phase 11: once per PR that is ready for review, not on drafts or pushes to `main`; the same checks run on each laptop before every push.)
- `preview.yml`: for PRs from this repo. Builds with `SITE_ENV=preview` (adds `noindex`), runs `wrangler preview --name pr-<number>`, and comments the URL [C6].
- `deploy.yml`: runs on `workflow_run` of `main-guard`, only on `success` on `main`. It checks out `head_sha`, confirms it is still the tip of `main`, runs `npm run check`, then `wrangler deploy`. It stays off until the repo variable `PRODUCTION_DEPLOY` is `on`.
- Secrets, set by an admin: `CLOUDFLARE_API_TOKEN` (only "Edit Cloudflare Workers" [C9]) and `CLOUDFLARE_ACCOUNT_ID`.

## 4. Target folder structure

```
.github/workflows/  main-guard, pr-approval, secret-scan, ci, preview, deploy
docs/               REFACTOR-PLAN.md, architecture.md, content/
public/             favicon.svg, robots.txt, _headers, og/
rover-blender/      unchanged; raw GLB export stays here
scripts/            optimize-model.mjs, generate-llms-txt.mjs
src/assets/         logo, models/chronos_rover.glb (optimised)
src/components/     Header, Footer, Seo, JsonLd, LiveScene, lab/*, rover/*
src/data/           site.js, programs.js, people.js, equipment.js
src/layouts/        BaseLayout.astro
src/pages/          index, programs/, projects/, space, services, about, contact, 404
src/scripts/        site-shell.js, interactions.js, hash-redirect.js
src/styles/         the four current CSS files, same order
src/three/          scenes.js, rover/*
tests/              unit/, e2e/, visual/
AGENTS.md CLAUDE.md README.md astro.config.mjs wrangler.jsonc package.json
.nvmrc .editorconfig .gitattributes .prettierrc eslint.config.js .stylelintrc.json
```

| Current (`chronos-website/`)                               | Target                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `index.html`                                               | `BaseLayout.astro`, `Header.astro`, `Footer.astro`                                   |
| `main.js`                                                  | Routing is replaced by pages; the rest goes to `site-shell.js` and `LiveScene.astro` |
| `site-pages.js`, `site-content.js`, `site-interactions.js` | Pages and `components/lab/*`; `src/data/*`; `src/scripts/interactions.js`            |
| `scenes.js`, `rover-*.js`, `chronos-rover-model.js`        | `src/three/`                                                                         |
| `robot-assembly.js`, `ground-robot.js`                     | Keep only `setupAssemblyRenderer`; delete the rest (dead code)                       |
| `assets/vendor/three/*`                                    | Replaced by the `three` npm package                                                  |
| `assets/*`                                                 | `src/assets/`; favicon in `public/`                                                  |
| `tests/*`                                                  | `tests/unit/`, `tests/e2e/`, `tests/visual/`                                         |
| `docs/*`, `README.md`                                      | Root `docs/`, root `README.md`                                                       |

## 5. Phases

Merge in order. Announce a short freeze on content files only during phase 5b.

| #   | PR                 | Contents                                                                                                                                                | Done when                                                         | Effort     |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------- |
| 0   | Guardrails         | The three org workflows (section 12)                                                                                                                    | A test push is reported                                           | 1–2 h      |
| 1   | Formatting only    | Prettier defaults (pinned `npx prettier@3.10.1`) on JS, CSS and MD; strip BOMs. Leave `index.html` (phase 5 replaces it).                               | `prettier --check` and `--debug-check` pass; `node --test` passes | 1–2 h      |
| 2   | Tooling and docs   | `package.json` (private, pinned, `engines`), `.nvmrc`, Prettier, ESLint, Stylelint, `.editorconfig`, `.gitattributes`, README, `AGENTS.md`, `CLAUDE.md` | `npm run lint` is clean; every rule turned off gets an issue      | 0.5–1 day  |
| 3   | Local tests and CI | Playwright smoke and visual tests, unit tests, link check, Lighthouse CI (warnings only), `npm run check`, `ci.yml`                                     | Green locally and in CI; visual diff 0                            | 1.5–2 days |
| 4   | Previews           | Cloudflare token, `wrangler.jsonc`, `preview.yml`, `deploy.yml` (off)                                                                                   | A PR gets a preview link                                          | 0.5 day    |
| 5a  | Astro scaffold     | Current app runs unchanged inside Astro; three from npm at 0.170.0                                                                                      | Visual diff 0                                                     | 1 day      |
| 5b  | Real routes        | One page per route, redirect script, 404 page                                                                                                           | Visual diff 0; old `#` URLs redirect; no-JS test passes           | 2–3 days   |
| 5c  | Cleanup            | Remove `chronos-website/`; update the docs                                                                                                              | No old paths remain                                               | 0.5 day    |
| 6   | SEO                | Section 6                                                                                                                                               | Lighthouse SEO score 95 or more; JSON-LD validates                | 1 day      |
| 7   | GEO                | Section 7                                                                                                                                               | `llms.txt` and the robots policy are live on the preview          | 0.5–1 day  |
| 8   | Performance        | Section 8                                                                                                                                               | Budgets are enforced, and all pass                                | 2–3 days   |
| 9   | Accessibility      | Invisible fixes (below)                                                                                                                                 | axe reports 0 serious issues; visual diff 0                       | 0.5–1 day  |
| 10  | three.js upgrade   | 0.170 to the current release                                                                                                                            | Diff within an approved threshold                                 | 0.5 day    |

Total: about 10 to 14 working days.

**Redirects.** URL fragments never reach the server. An inline script on `/` maps known hashes (such as `#programs/01`) to the new paths with `location.replace()`.

**Accessibility fixes that change nothing visible:**

- a skip link that shows only on keyboard focus;
- `role="img"` on `.lab-portrait` and `role="group"` on `.lab-filter`;
- an honest label on the language button;
- a unique title per page.

Restoring the canvas focus outline is visible, so it needs separate approval.

## 6. SEO checklist

- [ ] Real URLs with trailing slashes and descriptive slugs.
- [ ] A title and meta description per page, from the page's existing copy.
- [ ] Absolute canonical URLs (needs the domain, decision 1).
- [ ] Open Graph and Twitter tags, with 1200×630 images in `public/og/` (not shown on the site).
- [ ] `sitemap.xml` via `@astrojs/sitemap`, and `robots.txt` with a `Sitemap:` line.
- [ ] JSON-LD generated from `src/data`:
  - `EducationalOrganization` on every page;
  - a `Course` per program, with provider, description, duration and schedule as shown on the page;
  - an `Event` only once dated sessions exist;
  - `BreadcrumbList` on nested pages.
- [ ] `hreflang` (`en`, `ar`, `x-default`) only once Arabic pages exist.
- [ ] A 404 page built from existing components, with `assets.not_found_handling = "404-page"` [C12].
- [ ] `noindex` (meta tag and `X-Robots-Tag` header) on previews.
- [ ] After launch: Google Search Console and Bing Webmaster Tools.

## 7. GEO checklist

Google says AI Overviews need no special files or schema, and that structured data must match the visible text [G2]. So phases 5 and 6 do most of the GEO work. This section adds:

- [ ] **Readable without JavaScript.** A test loads each page with JS off and checks the headings and program facts.
- [ ] **`llms.txt`** [L1]: the name, a one-line summary, and links to the main pages, generated from `src/data`. It is a proposal, not a standard, but cheap.
- [ ] **Clear facts:** who, what, where, and how to contact. The site has no address, email or phone today. The owners supply them (decision 2); showing them is a separate approved UI change. Until then, JSON-LD holds only visible facts.
- [ ] **FAQ structured data** only for questions and answers visible on a page. There are none today.
- [x] **One name everywhere (NAP).** Decided 2026-12-07: "Chronos" ("Chronos Lab" only as the structured-data alternate name). Was: "Chronos", "CHRONOS LAB", "Chronos lab", "Chronos Space". Pick one, and keep name, address, phone and email identical on the site, in JSON-LD `sameAs`, LinkedIn and Google Business Profile.
- [ ] **AI crawler policy** (decision 3):

| Option                     | robots.txt                                                                                                    | Effect                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Allow all               | No AI rules                                                                                                   | Most visibility; content may be used for training                                                                                                  |
| B. Search yes, training no | Allow `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`; disallow `GPTBot`, `ClaudeBot`, `Google-Extended` | Cited in AI search, opted out of training [O1][A1][P1]. `Google-Extended` also limits some Google grounding; AI Overviews follow `Googlebot` [G2]. |
| C. Block all               | Disallow all of the above                                                                                     | Little or no AI citation                                                                                                                           |

Recommendation: A or B. User-triggered fetchers (`ChatGPT-User`, `Perplexity-User`) may ignore robots.txt [O1][P1]. If the DNS is on Cloudflare, check "Block AI bots"; new domains default to Allow [C11].

## 8. Performance budget and actions

| Item                          | Today                                             | Budget                                 |
| ----------------------------- | ------------------------------------------------- | -------------------------------------- |
| Logo                          | 640 KB PNG                                        | 15 KB or less                          |
| JS on the 8 routes without 3D | about 1 MB raw (all of three.js and every module) | 20 KB gzip or less                     |
| JS on 3D routes               | same                                              | 200 KB gzip or less, three.js included |
| CSS                           | 87 KB in 4 blocking files                         | 1 file, 25 KB gzip or less             |
| Rover GLB                     | 5.4 MB                                            | 1 MB or less                           |
| Lighthouse mobile performance | not measured                                      | 90 or more (70 or more on 3D routes)   |
| CLS                           | not measured                                      | 0.05 or less                           |

Actions:

1. **Logo:** SVG if a vector source exists, otherwise lossless WebP at twice the display size. Keep `width` and `height`.
2. **GLB:** `npm run model:optimize` runs glTF Transform `dedup` and `meshopt`; register `MeshoptDecoder` with `GLTFLoader`.
   - **Never** run `flatten`, `join`, `instance`, `simplify` or `prune`. They can rename or merge nodes and drop the 19 assembly parents and the `extras` that `chronos-rover-model.js` needs (`assemblyPlan()` throws on unknown names).
   - Replace the byte-identical test with a structural one: same names, hierarchy and extras, 399 meshes, 151,882 triangles.
3. **Lazy three.js:** `LiveScene.astro` uses `IntersectionObserver` and `import()`.
4. **Fonts:** self-host WOFF2 files identical to Google's, with only the weights the CSS uses, subset to Latin. Subset the Arabic face to "عربي" until Arabic launches. Preload one or two fonts.
5. **Images and video:** future photos use AVIF or WebP via `<Picture>`. Video goes on an external host, never in git.
6. **Dead code:** delete `ground-robot.js` and the unused `robot-assembly.js` exports. Remove unused CSS (about 60% of the classes in `styles.css` and `design.css`) only with a visual diff of 0.
7. **Headers** (`public/_headers`): `/_astro/*` gets `public, max-age=31536000, immutable`; HTML gets `max-age=0, must-revalidate`. Add CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy` and `frame-ancestors 'none'`, and HSTS once the domain is live.

## 9. Before you push

Run `npm run check`. It stops at the first failure and runs:

1. `format:check` (Prettier)
2. `lint` (ESLint, Stylelint, `astro check`)
3. `test:unit` (`node --test`)
4. `build`
5. `test:links` (internal links in `dist/`)
6. `test:e2e` (smoke and no-JS tests)
7. `test:visual` (in the pinned Playwright Docker image; needs Docker)
8. `lhci` (budgets)

CI runs exactly `npm run check`, with the job inside that same image (so `test:visual` runs there directly). `npm run check:fast` skips steps 7 and 8 for quick loops, not before a push. The org's git hooks already run gitleaks and block `main`; add no other hooks.

Update (phase 11, the owner's decision): the repo now has its own `pre-commit` and `pre-push` hooks (`scripts/git-hooks/`), so the checks run on each laptop before every push and CI runs once per ready PR. The org's hooks hand over to them through `.git/hooks`; the repo never sets `core.hooksPath`. See the README, "What runs when".

Previews catch the rest: real headers and CSP, redirects and 404s on Cloudflare, WebGL on real phones, and link previews. Reviewers open the preview before approving.

## 10. README rewrite outline

1. What the site is, with preview and production links.
2. Requirements (Node from `.nvmrc`, npm, Docker) and quick start (`npm ci`, `npm run dev`).
3. Commands table and a short structure tree.
4. How we work: branches, approved PRs, guardrails, the org CONTRIBUTING guide.
5. Deploys: previews per PR; production after main-guard.
6. The 3D pipeline: Blender, the raw GLB, then `npm run model:optimize`.
7. Where content lives; updating visual baselines (approval only).
8. Licences (three.js is MIT).

## 11. `AGENTS.md` outline

`CLAUDE.md` contains only `@AGENTS.md`.

1. **Rules:** never commit or push to `main`; one branch and one concern per PR; fill in the org PR template; file bugs and future work as GitHub issues, not TODO comments; don't edit the org guardrail workflows; no secrets; no new dependency without a stated reason.
2. **Don't change the UI.** Visual tests are the gate. Run `--update-snapshots` only for an approved UI change, and say so in the PR.
3. **Commands:** as in the README. Done means `npm run check` is green and the preview has been checked.
4. **Map** of pages, components, data, styles and three.js code.
5. **3D rules:** keep GLB node names and extras, keep three pinned, dispose renderers, respect reduced motion.
6. **Content:** facts live only in `src/data`; JSON-LD and `llms.txt` are generated from it.

## 12. Org guardrails

**How this repo gets them:** an org owner runs `scripts/add-guardrails.sh chronos-website` from `chronosleb/.github`. It opens a PR that adds three short workflows (`main-guard`, `pr-approval`, `secret-scan`) calling the org's shared ones, plus `.gitleaks.toml` and `.gitattributes`. Kronbii or RaghadHmede approves it before it merges. Later changes to the guards reach this repo automatically.

Caveats:

- **Approvers:** these default to the repo admins, Kronbii and RaghadHmede. A PR merged by an approver counts as approved, so an admin can merge their own PR unreviewed. Set `MAIN_GUARD_APPROVERS`, and agree that admins don't merge their own PRs. The maintainers, Mohamed8-web and lynelsayed, can't approve by default.
- **Workflow files:** the guard's token can't undo pushes that touch `.github/workflows/`. Approve workflow PRs (phases 0, 3, 4) before merging.
- **Deploys:** production deploys only after main-guard succeeds (section 3), never through host auto-deploy.
- **razanhmede has read access** and can't push branches. Grant write if razanhmede should contribute.
- **CI can't block merges:** GitHub Free can't require checks on private repos. Approvers check CI before approving.
- **Rollout:** get unpushed work onto branches first, use `MAIN_GUARD_MODE=report` for the first week, and turn on "Automatically delete head branches".

## 13. Risks

| Risk                                    | Mitigation                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| WebGL screenshots vary between machines | Docker image, software GL, frozen clock; baselines made only in the container |
| Self-hosted fonts render differently    | Keep Google Fonts until the visual tests pass                                 |
| Conflicts with ongoing content edits    | Small PRs; short freeze during 5b                                             |
| GLB or three.js changes alter the rover | Structural test; separate PRs with an approved threshold                      |
| Previews get indexed                    | `noindex`; optionally Cloudflare Access                                       |
| The Actions budget runs out             | Cache npm and browsers; watch usage                                           |

## 14. Open decisions for the owners

1. The production domain and the official name.
2. Public address or city, email, phone, and social profiles.
3. The AI crawler policy (A, B or C).
4. Approvers, and razanhmede's role.
5. Who owns the Cloudflare account and the API token.
6. Program slugs: `pre-university`, `applied-skills`, `incubation`, `enterprise-support`, `consulting`.
7. Previews public with `noindex`, or behind Cloudflare Access.
8. Whether to accept the 0.1% threshold for encoding-only changes.
9. When to add visible FAQ and contact content (a UI change).
10. When Arabic launches, and when production goes live.

## Sources

- [V1] Vercel Terms, section 4: https://vercel.com/legal/terms
- [V2] Vercel Hobby plan: https://vercel.com/docs/plans/hobby
- [V3] Vercel limits: https://vercel.com/docs/limits
- [V4] Vercel for GitHub: https://vercel.com/docs/git/vercel-for-github
- [C1] Cloudflare terms: https://www.cloudflare.com/terms/
- [C2] Pages GitHub integration: https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/
- [C3] Static assets billing: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- [C4] Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- [C5] Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- [C6] Workers Previews: https://developers.cloudflare.com/workers/previews/
- [C7] Headers: https://developers.cloudflare.com/pages/configuration/headers/
- [C8] Pages to Workers: https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/
- [C9] GitHub Actions: https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/
- [C10] Pages overview: https://developers.cloudflare.com/pages/
- [C11] Block AI bots: https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/
- [C12] Static sites on Workers: https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/
- [G1] GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- [G2] Google AI features: https://developers.google.com/search/docs/appearance/ai-features
- [O1] OpenAI crawlers: https://developers.openai.com/api/docs/bots
- [A1] Anthropic crawlers: https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler
- [P1] Perplexity crawlers: https://docs.perplexity.ai/guides/bots
- [L1] llms.txt: https://llmstxt.org/
- [AS1] Astro directives: https://docs.astro.build/en/reference/directives-reference/
- [AS2] Astro i18n: https://docs.astro.build/en/guides/internationalization/
