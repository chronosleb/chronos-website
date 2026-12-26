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
  is the rover story and `programs/product-development.astro` is Program 03
  with its two streams. `index.astro` opens with the journey
  (`src/components/journey/Journey.astro`) and `programs/index.astro` is the
  four-program exhibition. `404.astro` is the page for unknown addresses;
  `robots.txt.js` and `llms.txt.js` are generated from `src/data`.
- **Since the redesign, no page uses `BaseLayout` or `src/components/lab/`**
  (they're to be removed; this section describes them as they were). Every
  page uses `RedesignLayout` (the homepage) or `RedesignPage`: see "The
  redesigned homepage" below.
- `src/layouts/BaseLayout.astro` was the frame of every page: `Head` (title,
  description, canonical URL, link previews, structured data, fonts),
  `Header`, `Footer` and `Toast`, plus the global styles.
- Page sections are components in `src/components/lab/`: `Masthead`,
  `SectionHead`, `Title` (display headlines that fit their column), `LabLink`,
  `Arrow`, `Cta`, `Exhibit`, `ProgramCards`, `Person`, and the interactive
  ones below.
  `LabPage` frames every page except the rover story.
- Facts live in `src/data/`: `programs.js` (with Product Development's
  streams and the project origins), `people.js`, `equipment.js`,
  `services.js`, `rover.js` (the rover's parts and labels) and `journey.js`
  (the homepage journey's chapters).

`lab-chrome` gives every page the same header and footer. `lab-site` adds the
shared content theme; the rover page doesn't get it.

## Styles

`BaseLayout` imports the stylesheets in this order; the build joins them into
one file.

- `fonts.css`: the self-hosted fonts.
- `tokens.css`: the design tokens, as custom properties on `:root`: the
  colours (by role: `--color-night`, `--color-text`, `--color-red-text`, ...),
  the font families, the type scale (`--fs-*`), the header's height
  (`--header-h`), the page's width and gutters, and the shared motion values.
  Rules take their values from here. The light theme is a second set of
  colour values under `:root[data-theme="light"]`. On `feature/redesign`
  light is the first look on every page: `Head.astro` sets `data-theme`
  before paint (light unless the visitor chose dark with the header's switch,
  `startTheme` in `scripts/chrome.js`). A part marked `.theme-dark` (the
  homepage film, the rover story, the coming-soon photo, the footer) keeps
  the dark values.
- `rover-experience.css`: the rover story (Program 01).
- `laboratory.css`: the other pages' sections, forms and display titles.
- `chrome.css`: the page itself (box model, body, links, focus, `.page` below
  the fixed header), the header, the phone menu, the footer and the toast.
- `journey.css` and `programs.css`: the homepage film and the Programs
  exhibition.

Later files override earlier ones in places, so moving a rule from one file
to another can change which rule wins.

## Scripts

Each interactive component has a `<script>` that imports and starts its
logic from `src/scripts/` (plain JavaScript). Astro bundles each script once
per page that uses the component, so a page only loads what it shows.

- `chrome.js`: the header's menu (the full-screen sheet on phones and
  tablets) and the footer's year.
- `lab-controls.js`: the contact form, which opens the visitor's email app
  (to the address in `src/data/identity.js`) or WhatsApp with the inquiry,
  ready to send. The site itself sends nothing.
- `films.js` (from `Film`): the exhibit films on Projects, E-Shara and
  The space (`exhibit-film.js` plays them): the still in the page, then, on
  a large screen with motion allowed, the film, played as it scrolls past.
- `journey.js` (from `Journey`): starts the homepage film
  (`journey-film.js`) and fetches only the frames for the screen's shape.
- `programs-explorer.js` (from the Programs page): the scroll-driven scenes,
  their numbered buttons and keys, and the four exhibits, loaded after the
  page.
- `toast.js`: short status messages.

## The rover story

- The rover (Program 01): `src/components/rover/RoverStory.astro` is its
  markup, with `RoverChapter` and `RoverFacts`; its data is `src/data/rover.js`.
  `src/scripts/rover-story.js` starts it, and `rover-story-film.js`
  (`RoverStoryFilm`) plays it: the pictures on a canvas as wide as the page,
  fetched from one screen away, the labels, and the turntable at the end.
  `rover-story-math.js` maps scroll to the five chapters and to a picture;
  `rover-story-frames.js` lists the pictures.

It is the lab's own rover, rendered ahead of time in Blender with Cycles, on a
transparent ground (`rover-blender/story/render_story.py`): 88 pictures take
it from a drawing, through its separate parts, to the built rover under its
cover, and 36 more turn it all the way round. The rover's file holds the exact
printed shapes, so it isn't in this public repo; only the pictures are.
`encode.mjs` in the same folder turns the renders into small AVIF files
(`src/assets/rover-story/`), and `scripts/make-motion.mjs` writes how things
move between them, so a graphics chip can draw the pictures in between.

With the pictures comes `places.json`: where the rover and each labelled part
are in every picture. It keeps the rover beside the chapter's text whatever the
screen's shape, and the labels' lines follow the parts with it. The labels
themselves stand still beside the rover, on ground that stays empty while they
show (`spot` in `src/data/rover.js`); a browser test checks that ground.

At the end the visitor can turn the rover: dragging it, or the arrow keys,
moves it through the 36 pictures, and + and - zoom. "Explore the rover" opens
the list of its parts.

The story keeps natural scrolling and works from the keyboard. With reduced
motion it is a readable transcript under a still picture of the finished
rover; if the pictures can't load, the transcript alone. It draws only while
something moves, and stops off screen.

### The redesigned homepage

The homepage is the redesign (released as v3.0.0). `src/pages/index.astro` uses
`RedesignLayout.astro` (the shared `Head`, with light as the first look and its
own fonts, navbar, footer and stylesheet) and the sections in
`src/components/redesign/`: the film, a ticker, the lab, the programs, the
products, the people, the time so far, the updates and contact. Their content
comes from `src/data/` through `src/data/redesign.js`, which adds only what is
new: which render stands for each program on its pages, each program's stage on
the path from school to industry (`PROGRAM_STAGES`) and the few words its card
says, and the ticker's lines. The programs section shows no lab objects (they
stand for the services): each program's panel has a poster with its number, its
line and its place on that path, which fills to it when shown.

The film plays the same frames as the journey below
(`journey-frames-wide.js`, `journey-frames-tall.js`), drawn by
`src/scripts/redesign/film.js`: the landing, the five chapters, then an
ending in which the last shot breaks down into dither dots of itself (4 × 4
ordered dither on a 2D canvas) and the dots flow into a giant CHRONOS
wordmark over "Stay"; the name keeps flowing while it's on screen and the
pointer stirs the dots near it. "Our story" in the navbar lands there. With
reduced motion, data saver or no JavaScript the film is a page (the landing
over a still, the chapters with their stills, the name in still CSS dots).
The program cards are tabs (`src/scripts/redesign/programs.js`); without
JavaScript all four panels show. People is a set of prints, numbered like a
roll of film: a portrait dropped into `src/assets/people/` (named after the
person, see its README) replaces that person's placeholder, shown in black and
white until pointed at; their links come from `personalSites` in
`src/data/people.js` and `PROFILES` in `src/data/redesign.js`. Section 10, So far,
is a clock with the Chronos mark as its hub, running since
chronosleb.com went live (`LAUNCHED_AT` in `src/data/identity.js`), with the
days, hours and minutes so far beside it; its sixty ticks fill as the section
scrolls by (`src/scripts/redesign/clock.js`). Section 11, Updates, is the
Updates page's row of cards (`UpdateCards.astro`, from `src/data/updates.js`):
one list for both, so a new card shows on both.
The footer is a curtain (`src/scripts/redesign/curtain.js`): pinned under
`#app`, which lifts away at the end to reveal it in the brand red, the
wordmark rising across its full width. On a screen too short for it, the
wordmark bleeds further off the bottom, or the footer becomes a plain block.
Section 06, The lab, is a reel (`src/scripts/redesign/lab.js`): one panel
per service (`services.js`), with the equipment each uses (`equipment.js`;
a count at the start of an item's name becomes the panel's big number) and
an object that turns as its panel crosses the screen, drawn from the
exhibit films' frames (3D printing is the Chronos gear being printed, in
CSS). On a large screen the section holds still while scrolling slides the
panels sideways; on a phone, with reduced motion or without JavaScript it's
a row to swipe or scroll. A service with a page of its own (a route name
as `services.js`' third field) links to it from its panel. The glove in
Products is an exhibit film
(`src/components/lab/Film.astro`).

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
The film takes its playing layout before
the first paint (an inline script in `Film.astro`), so nothing shifts as
it starts; until the visitor first scrolls, touches, moves the mouse or
presses a key, the landing is a still frame and only its frames and the
first chapter's are fetched.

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
address (`/services/#<service>`), where the homepage's reel leads. `Exhibit.astro` (`exhibit.js`) puts one
of the lab's objects, turning, in a page's head, as on the program pages;
Programs names its four beside the title (`.page-toc`, as Services does its
six) and shows them as cards. Every page uses it now: the rover
page keeps its rover story (`RoverStory.astro`, with its own `tokens.css`,
`rover-experience.css` and `redesign/rover.css`) between its head and the
program's details; Coming soon and the 404 too. `Head` takes `theme`, `fonts` and
`inPageHashes` so a page can pick its first look, preload its own fonts and
keep `/#programs` and `/#contact` on the homepage instead of redirecting them
to the old pages.

### Colours

The redesign's colours are the team's palette, Day for the light look and
Night for the dark (the tokens at the top of `redesign.css`):

- Day: background `#EEF3F5`, surface `#FFFFFF`, surface 2 `#E3ECEF`, border
  `#C4D1D7`, text `#243B49`, muted `#56646D`;
- Night: background `#0B161D`, surface `#132430`, border `#34505F`, text
  `#E3ECEF`, muted `#9DB0BA`;
- the reds: Chronos Red `#B12129` for the logo and buttons (`--brand`);
  `#9C3231` for links and red grounds in the light look and for red grounds
  in both (`--red`); Night's red text `#FF6F6A` for links in the dark look;
- the poster blue `#3C82A2`.

Dark cards use Night's surface, not surface 2: the red text needs it for
its contrast. The rover story maps its own tokens onto the same palette
(`redesign/rover.css`). Use these values, or one of them with some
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
film scrolls about half as long and plays in a rounded screen set into the
page, with its words under it rather than over the picture (`dvh` follows
the browser's toolbar); the reel and other rows scroll sideways only, so a
vertical swipe scrolls the page; a card that leads to a page (What we build,
the programs, the project in the lab now) is its link as a whole, with a
small arrow; the programs are four short cards, one under the other
(`programs.js` drops the tabs on a phone); people's links are round icon
buttons; and long text is shortened to its first whole sentences, with no
"More" button (`short.js`), the rest still in the page. A page title's lead
is made short as the page is built (`PageHead.astro`), so nothing on the
first screen shifts; `phone.js` shortens the paragraphs further down. A
phone also drops what only decorates or repeats: section and frame numbers,
the giant outlined numbers, the ticker, the clock's dial, and Services'
second list of its work; section headings lose the italic accent word (a
page's title keeps it), and the menu lists the site's pages.

The homepage remembers where the visitor was (`chrome.js`): back, forward
and reload land there, and the film plays once a visit, so arriving on the
homepage again by a link with no `#` lands at What we build. Check a desktop change
with `npm run test:visual -- --grep desktop`, and a phone change on an
emulated phone with touch.

### The homepage journey

Raghad's continuous story from consumption to production (PR #27), as a
film: five scenes rendered ahead of time in Blender with Cycles
(`chronos-journey-blender/film/`, one Python file per scene) and played back
by scrolling. `src/scripts/journey-film.js` maps native scroll to a position
in the film, draws the frame for it on a 2D canvas and dissolves between
scenes; the chapters' text is real HTML (`src/data/journey.js`). No live 3D:
a visitor's device only draws pictures.

The frames are small AVIF files in `src/assets/journey/` (`wide/` for
landscape screens, `tall/` composed for a phone held upright), written by
`scripts/encode-film.mjs`. They load nearest first and coarse to fine, so
there is always a sharp frame to draw; the first still is in the page itself
and shows at once. With data saver or a 2G connection, or in a browser
without AVIF, the film is one still per chapter. With reduced motion, and
without JavaScript, the journey is a page: each chapter's still, then its
text. Drawing happens only while the film moves and stops off screen. How to
rebuild the film, and its sources and credits, are in
`chronos-journey-blender/film/README.md`.

### The Programs exhibition

On a large screen with motion allowed, a sticky stage spans the four program
scenes and scroll moves them (`src/scripts/programs-explorer.js`); phones,
short screens, reduced motion and no JavaScript get ordinary sections.

Each scene's exhibit is a film, like the homepage journey: one subject,
rendered ahead of time in Blender on a transparent ground
(`chronos-journey-blender/film/shots/exhibit_*.py`) and played by
`src/scripts/exhibit-film.js` as its scene scrolls past. A still of each is in
the page itself, so it shows at once and without JavaScript; where the scenes
are ordinary sections, that one frame is all an exhibit loads.

- 01 the rover: the lab's own model (`rover-blender/`), rolling forward as
  the camera walks round it.
- 02 the network: an illustrative map of fields of expertise. Its text labels
  are real elements, placed from `src/assets/exhibits/network.json` (where
  each node is in every frame).
- 03 the glove: E-Shara, the sign language glove, as a finished product
  (`glove-blender/`), its fingers closing with the model's own rig.
- 04 the workspace: a monitor showing an application under development beside
  a lead-screw stage whose carriage travels. The screen is
  `chronos-journey-blender/film/screens/workspace.html`.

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
