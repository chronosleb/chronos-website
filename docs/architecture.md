# Architecture

The site is static: Astro builds plain HTML, CSS and JavaScript into `dist/`,
and Cloudflare serves those files with no server code. Each page is real HTML
that reads without JavaScript; scripts add the interactions and the films.

## Pages

- `src/data/routes.js` lists every page once: its URL, its old `#` address,
  and which navigation item it belongs to. Program URLs come from each
  program's `slug` in `src/data/programs.js`. `OLD_HASHES` keeps the `#`
  links of the old five-program numbering working
  ([docs/content/program-route-migration.md](content/program-route-migration.md)). The navigation, the redirects
  from old `#` links and every test read this list.
- `src/pages/` has one file per page. `programs/[slug].astro` builds the
  pages of programs 02 and 04 from the data; `programs/pre-university.astro`
  is the high school program and `programs/product-development.astro` is Program 03
  with its two streams. `index.astro` is the homepage and `programs/index.astro` names
  the four programs. `404.astro` is the page for unknown addresses;
  `robots.txt.js` and `llms.txt.js` are generated from `src/data`.
- The homepage uses `RedesignLayout.astro`; every other page uses
  `RedesignPage.astro`: see "The redesigned homepage" below. The parts pages
  share are in `src/components/redesign/`.
- Facts live in `src/data/`: `programs.js` (with Product Development's
  streams and the project origins), `people.js`, `equipment.js`,
  `services.js`, `rover.js` (the rover's parts and labels) and `journey.js`
  (the homepage journey's chapters).

## Styles

Both layouts import the same stylesheets, in the same order; the build joins
them into one file, the only one a page loads (25 KB at most, zipped).

- `redesign/fonts.css`: the self-hosted fonts.
- `redesign/redesign.css`: the design tokens (colours, fonts, the navbar's
  height), then the navbar, the footer, the cursor and every part the pages
  share.
- `redesign/home.css`: the homepage's own sections.
- `redesign/page.css`: the pages under the homepage, as they are being redone
  (the high school program first).

## Scripts

Each interactive component has a `<script>` that imports and starts its
logic from `src/scripts/` (plain JavaScript). Astro bundles each script once
per page that uses the component, so a page only loads what it shows.

- `redesign/chrome.js`: the navbar's menu, smooth scrolling, the scrollbar and
  the word beside the cursor.
- `home/`: the homepage's sections, below.
- `lab-controls.js`: the contact form, which opens the visitor's email app
  (to the address in `src/data/identity.js`) or WhatsApp with the inquiry,
  ready to send. The site itself sends nothing.

## The high school program

`/programs/pre-university/` (Program 01) is for somebody who looks for details:
short, one message a section (Rami, 2026-12-27). Its words are in
`src/data/high-school.js`, its parts in `src/components/program/`, its scripts
in `src/scripts/program/`.

- **Build** (`Build.astro`, `build.js`): who, when, how much and where, with the
  way to sign up, all on the first screen beside the drawing of a rover. As one
  scrolls, the rover comes apart and is put together again in five steps, and
  at the end it can be turned (mouse, finger or arrow keys).
- **Sessions** (`Sessions.astro`, `sessions.js`): all ten by name and day, and
  the film of the one that's on. Scrolling goes from one to the next.
- **Choices** (`Choices.astro`, `films.js`): the three projects, as films.
- **Answers** and **Join** (`src/components/redesign/`): the questions, all
  open, and the way in; for the other pages too.

When the group's last day is over (`ends` in `programs.js`), its dates and the
sign-up give way to "Ask about the next group" by themselves (`dates.js`).

The rover's story and the sessions' films are Raghad's.

It is the lab's own rover, rendered ahead of time in Blender with Cycles, on a
transparent ground (`rover-blender/story/render_story.py`): 88 pictures take
it from a drawing, through its separate parts, to the built rover under its
cover, and 36 more turn it all the way round. The rover's file holds the exact
printed shapes, so it isn't in this public repo; only the pictures are.
`encode.mjs` in the same folder turns the renders into small AVIF files
(`src/assets/rover-story/`), and `scripts/make-motion.mjs` writes how things
move between them, so a graphics chip can draw the pictures in between.

With the pictures comes `places.json`: where the rover and each labelled part
are in every picture. It keeps the rover in its place whatever the screen's
shape, and the labels' lines follow the parts with it. The labels themselves
stand still beside the rover, on ground that stays empty while they show (`spot`
in `src/data/rover.js`).

With reduced motion or without JavaScript, the page shows the rover as a still
picture, the five steps and the ten sessions one beside the other.

### The redesigned homepage

Rami chose every section of the homepage one by one (26 and 27 December
2026). `src/pages/index.astro` uses `RedesignLayout.astro` and the sections in
`src/components/home/`, each with one message. Their words are in
`src/data/home.js`, their scripts in `src/scripts/home/`, their styles in
`src/styles/redesign/home.css`. Nobody has to find anything: scrolling alone
shows it all.

- **Opening** (`Opening.astro`, `opening.js`): "Build it here", then Leave,
  Buy and Stay, over three screens of scrolling. Each word stands there solid,
  then the film (the journey's frames, below) rises inside its letters. Stay
  opens into the whole film; its last shot breaks down into dither dots, which
  flow into the giant CHRONOS wordmark (`ending.js`). "Our story" in the
  navbar lands there.
- **Lab** (`Lab.astro`, `lab.js`): four services and product incubation, one
  after the other, each with its machine (the exhibits' films, `machines.js`)
  working as the page scrolls. The names at the left lead to each.
- **Programs** (`Programs.astro`): the three ways in for students, each with a
  picture of something built in the lab (the rover's is a render). `dates.js`
  swaps a program's dates for "Ask us about the next group" once it's over.
- **Products** (`Products.astro`): one message, "we incubate your idea", as a
  bulb that gets a lamp built around it.
- **People** (`People.astro`): a framed portrait each. A portrait dropped into
  `src/assets/people/` (named after the person, see its README) adds a card;
  whoever has none yet stands under them, by name.
- **Clock** (`Clock.astro`, `clock.js`): it has run since chronosleb.com went
  live (`LAUNCHED_AT` in `src/data/identity.js`); its ticks fill as the
  section scrolls by.
- **Updates** (`Updates.astro`): the Updates page's cards, from the same list
  (`src/data/updates.js`).
- **Contact** (`Contact.astro`): the ways to reach the team, and the form.

With reduced motion the lab's parts stand one under the other; without
JavaScript the opening's words do too.

The footer is a curtain (`src/scripts/redesign/curtain.js`): pinned under
`#app`, which lifts away at the end to reveal it in the brand red, the
wordmark rising across its full width. On a screen too short for it, the
wordmark bleeds further off the bottom, or the footer becomes a plain block.

The cursor is the browser's own pointer with our arrow (`redesign.css`, "The
cursor"): dark on light grounds, white on dark ones, red over what can be
clicked. `src/scripts/redesign/cursor.js` adds one small word beside it, only
where the thing under it doesn't say what a click will do (an icon, a picture).

Every page has the same navbar, footer and buttons (square), and one look:
there is no light and dark switch (Rami, 2026-12-27); light and dark are the
sections' own grounds. No word in a title is italic.

Smooth page scrolling is Lenis (`src/scripts/redesign/scroll.js`, the `lenis`
package): the wheel and trackpad glide, touch and the keyboard stay native,
in-page # links glide and keep their address, and reduced motion turns it off.
It loads once the page runs; the browser scrolls until then. The film, the
lab's objects (`turntable.js`) and the exhibit films don't stop dead with the
scroll: they play on for about a second, slower and slower, and rest on a whole
frame (`src/scripts/redesign/glide.js` sets how long).

Their pictures are drawn by `src/scripts/redesign/pictures.js`. It fetches
them nearest first, keeps them packed, and unpacks only the few about to be
shown. A film has too few pictures to move smoothly on its own, so a graphics
chip (WebGL) draws the ones in between: each part of the picture slides along
its own way to the next, from a small map of the motion in
`src/assets/motion/`. A slow device gets the light way: a smaller canvas, no
in-between pictures, a still landing, and only every second picture of the
film while it plays fast. That's any device without a graphics chip or with
very little memory, and any on which the film is seen to struggle. A device
with a chip but under strain draws the in-between pictures only while a film
moves slowly. After changing a film's pictures, make its map again:
`node scripts/make-motion.mjs` (a unit test checks they match).

The other pages move into the redesign one at a time, as Rami pictured it:
the homepage is the one long page, and what's clickable in a section opens
that section's full page, with a way back to the same spot. So far Services
and 3D printing have moved. A moved page uses `src/layouts/RedesignPage.astro`:
the homepage's own navbar and footer (their links lead back to its sections,
and the navbar marks the page's section) and the same stylesheet. It starts
with `PageHead.astro`: "Back to <section>" (`src/scripts/redesign/back.js`
goes back in history when the visitor came from the homepage, and
`chrome.js` then puts them where they were; otherwise it's a link to
`/#<section>`), the trail (`breadcrumbs()` in `seo.js`, the same as the
structured data's), the title and its lead. `QA.astro` shows a page's
questions (each an `h3` inside `[data-questions]`, as `seo.spec.js` checks)
and `PageCta.astro` ends it. Which homepage section a page belongs to is
`sectionOf()` in `redesign.js`, by its route's navigation item. On Services,
the six services are named beside the title and shown as tiles just below
(`ServiceTiles.astro`, `tiles.js`). Pressing a tile opens that service's
details under its row, in one section every service shares, so each has
the same layout (`SERVICES_IN_FULL` in `redesign.js`: a title, what it is,
lists, facts, steps and a way to start). The details have the service's
address (`/services/#<service>`), where the homepage's lab leads. `Exhibit.astro` (`exhibit.js`) puts one
of the lab's objects, turning, in a page's head, as on the program pages;
Programs names its four beside the title (`.page-toc`, as Services does its
six) and shows them as cards. Every page uses it now, Coming soon and the
404 too; the high school program has a page of its own kind (above). `Head` takes `fonts` and
`inPageHashes` so a page can preload its own fonts and
keep `/#programs` and `/#contact` on the homepage instead of redirecting them
to the old pages.

### Colours

The site's colours are the team's palette, Day for light grounds and Night for
dark ones (the tokens at the top of `redesign.css`):

- Day: background `#EEF3F5`, surface `#FFFFFF`, surface 2 `#E3ECEF`, border
  `#C4D1D7`, text `#243B49`, muted `#56646D`;
- Night: background `#0B161D`, surface `#132430`, border `#34505F`, text
  `#E3ECEF`, muted `#9DB0BA`;
- the reds: Chronos Red `#B12129` for the logo and buttons (`--brand`);
  `#9C3231` for every red ground (`--red`) and for red words on light;
  `#FF6F6A` for red words on dark;
- the poster blue `#3C82A2`.

Dark cards use Night's surface, not surface 2: the red text needs it for
its contrast. Use these values, or one of them with some
transparency, for anything new.

The brand kit ([chronosleb/brand](https://github.com/chronosleb/brand))
holds the same palette in full (`colours/colours.json`, with the accent,
message colours and Steel the site doesn't use yet), the fonts and the logos.
Change both together: the kit's `scripts/check_website.py` fails when this
repo's `development` branch uses a colour, font or logo the kit doesn't have.

### Phones

Phones and touch screens get their own arrangement in one layer, so a
desktop with a mouse renders exactly as designed: the last part of
`redesign.css` (`max-width: 760px`, `max-width: 900px` or `hover: none`)
and `src/scripts/redesign/phone.js`. On a phone held upright the
opening's words stand upright, reading up, with the phone's own frames in
them; a card that leads to a page is its link as a whole; people's links are
round icon buttons; and long text is shortened to its first whole sentences, with no
"More" button (`short.js`), the rest still in the page. A page title's lead
is made short as the page is built (`PageHead.astro`), so nothing on the
first screen shifts; `phone.js` shortens the paragraphs further down. A
phone also drops what only decorates or repeats: section and frame numbers,
the giant outlined numbers, the ticker, and Services' second list of its
work; the menu lists the site's pages.

The homepage remembers where the visitor was (`chrome.js`): back, forward
and reload land there, and the opening plays once a visit, so arriving on the
homepage again by a link with no `#` lands at What we build. Check a desktop change
with `npm run test:visual -- --grep desktop`, and a phone change on an
emulated phone with touch.

### The films' pictures

Raghad's continuous story from consumption to production (PR #27) is five
scenes rendered ahead of time in Blender with Cycles
(`chronos-journey-blender/film/`, one Python file per scene). The homepage's
opening shows them inside its words. No live 3D: a visitor's device only
draws pictures.

The frames are small AVIF files in `src/assets/journey/` (`wide/` for
landscape screens, `tall/` composed for a phone held upright), written by
`scripts/encode-film.mjs`; `journey-timeline.js` maps a position to a scene.
How to rebuild the film, and its sources and credits, are in
`chronos-journey-blender/film/README.md`.

The lab's machines (`src/assets/exhibits/`) are films too: one subject,
rendered on a transparent ground
(`chronos-journey-blender/film/shots/exhibit_*.py`), 32 pictures each. The
glove is E-Shara, the sign language glove (`glove-blender/`).

The earlier homepage heroes (the Chronos Core and the productive-system
workcell) aren't on the site any more; their Blender projects stay in
`chronos-core-blender/` and `productive-system-blender/`.

## E-Shara's site

`eshara/` is a second static Astro site in this repo, for the sign language
glove: https://eshara.chronosleb.com. It is built into `dist-eshara/` and has
its own Worker (`eshara/worker.js`, `eshara/wrangler.jsonc`), which sends the
name's other spellings (ishara., e-shara.) to it with a 301.

- **Facts** come from `src/data/eshara.js`, which the project's page here
  (`/projects/e-shara/`), Projects, `seo.js` and `llms.txt` read too. Both
  sites' structured data gives the project one address (`ENTITY_ID`), so
  search engines count them as one thing. Every page has an Arabic
  twin under `/ar/`, with its words in `eshara/src/data/arabic.js`; the two
  guides, in both languages, are in `guide.js` and `gloves.js`, with a source
  for every outside claim. Unit tests keep the languages in step.
- **The opening** (`Word.astro`): the word إشارة in full, and the glove as a
  picture of its own. Pressing a finger folds it and lowers the letter at its
  place; the wrist says how many are up. `hand.js` holds the hand everything
  on the page shares; `word.js` bends the letters; `glove.js` draws the glove
  on a canvas from the hand without its fingers and a strip of 14 bends per
  finger (`glove-blender/render_fingers.py`; `scripts/encode-hand.mjs` fails if
  a pose comes out far from Blender's own picture of it).
- **Colours**: the lilac ground and the ink are in `eshara/src/data/theme.js`
  and `site.css`; a unit test compares them. The share card, the icon and the
  press pictures read them, so make those again after a change
  (`npm run eshara:card`, `node scripts/encode-hand.mjs`).
- **For search and AI tools**: a page per question people ask (how it works,
  its story, questions, the press, Lebanese Sign Language), `llms.txt`,
  `llms-full.txt`, a sitemap with the press pictures, and its own IndexNow key.
- **Never "the first"**: other sign language gloves came earlier, in Lebanon
  too. A unit test holds the text to it.

## Delivery

- Fonts: Space Grotesk and DM Mono, self-hosted (`src/assets/fonts/`, OFL),
  loaded by `src/styles/fonts.css` and preloaded.
- Headers: `public/_headers`. After the build, `scripts/postbuild.mjs` puts the
  hashes of the site's inline scripts (only the old-link redirect on the home
  page) into the Content-Security-Policy. The only outside host allowed is
  Cloudflare Web Analytics, which Cloudflare adds to the live pages: its script
  (`static.cloudflareinsights.com`) and its reports
  (`cloudflareinsights.com`).

## Tests

See the README: unit tests (`tests/unit/`), browser tests and the axe
accessibility check (`tests/e2e/`), visual tests against the approved UI
(`tests/visual/`), link check and Lighthouse. `npm run check` runs them all
except the visual tests, which are deprecated for now and run only by hand
(`npm run test:visual`). CI runs the same as `npm run check`.
