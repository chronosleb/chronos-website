// The Updates page (/updates/) and the homepage's Updates section: one row of
// cards, each our own picture and words over one of our posts. The networks'
// own embeds stay off the site: they would bring their scripts and cookies,
// and search engines can't read them.
//
// To add a card: put a square picture of ours, 720 px, in
// src/assets/updates/<picture>.webp and an entry in POSTS, with the date and
// the link as the network shows them. The page sorts them and keeps the
// newest that fit in LIMIT. A post earns a card when it shows something built,
// tested or taught, or explains Chronos, and still makes sense in six months.

/** The row's length, films included. */
export const LIMIT = 12;

/**
 * The films about Chronos. Each has its own page (/updates/<slug>/), which
 * the row opens first; the page links to the post. The files are in
 * public/films/<slug>/ (scripts/encode-post-film.sh). `words` are the film's
 * own English captions, word for word, a paragraph to a thought: only the
 * punctuation is added.
 */
export const FILMS = [
  {
    slug: "why-chronos-exists",
    title: "Why Chronos exists",
    text: "From an economy that consumes to one that produces, and what the lab offers: help with final-year projects, 3D printers, soldering stations.",
    published: "2026-12-16T22:20:00+02:00",
    seconds: 137,
    network: "LinkedIn",
    href: "https://www.linkedin.com/posts/chronosleb_our-journey-at-chronos-begins-today-we-know-activity-7539061895882829824-jKnE",
    words: [
      "Lebanon cannot plan for the long term. With everything we are facing, wars, crises and emigration, no institutions are addressing the realities of our society. As a result, we cannot produce. Production, by its very nature, requires long-term planning and accumulated expertise. Consequently, Lebanon is becoming a predominantly consumer economy.",
      "Our universities, instead of serving as research centres, exploring how to better organise society and how to innovate and produce, have become machines for exporting young people. They identify what other countries need and train young people specifically to meet those needs. It is no coincidence that 800k people emigrated over the past four years, 70% of them young people.",
      "To move from a consumer economy to a productive economy, we need institutions that think differently. This is where the idea for Chronos came from.",
      "Chronos is a laboratory specialising in programming, engineering and robotics. It aims to identify the expertise and fields of work our society needs to build a productive economy. The laboratory focuses on two areas: developing expertise through a range of programmes, and developing products.",
      "Expertise does not develop on its own. It requires time, equipment, people working together and accumulated experience. Chronos identifies the fields in which Lebanon has real potential to build productive capacity. It then develops the expertise required in those fields. Neither developing expertise nor identifying these fields is easy. Expertise takes a relatively long time and accumulated experience to develop.",
      "As for product development, we will begin with students’ final-year projects (FYPs). In most cases, these projects end when students present their work and graduate from university. At Chronos, we will also help you, alongside technical support, prepare feasibility studies and market studies, taking Lebanon’s realities into account: what it can produce and what it can export.",
      "Alongside the incubation programme, the centre will provide all the necessary equipment, including a 3D printer and soldering stations, so you can build and test your project.",
      "We have chosen to invest time and effort in staying in Lebanon. You can also contribute to making this project a reality. Contact us.",
    ],
  },
  {
    slug: "from-buying-to-making",
    title: "From buying to making",
    text: "The more we consume, the more we are consumed. Why Chronos works the other way.",
    published: "2026-12-17T18:46:00+02:00",
    seconds: 85,
    network: "X",
    href: "https://x.com/chronosleb/status/2133604724670710126",
    words: [
      "In a country driven by consumption, we lose hope of doing something that truly matters. The more we consume, the more we are consumed. Before long, we live only to eat, drink and pass the time. This cycle costs us time and our sense of purpose.",
      "Consumption is fleeting. It weaves a web of relationships entirely detached from our daily lives. That is why we so often feel lonely, lost and empty.",
      "Few countries of our size consume as much as we do. Yet we struggle to produce. The resources we need are virtually nonexistent. Production seems a distant dream, or a joke. We settle for being consumers.",
      "All of us at Chronos once accepted that way of life. Then each of us decided to turn our lives around. We came together to challenge the culture of consumption so deeply rooted in Lebanon and build local production from scratch.",
      "As young people, we chose to found Chronos. We chose to shape our future rather than watch it unfold. We chose to build a productive future for ourselves and Lebanon.",
      "We will offer technical programmes to equip you for the job market. Our incubation services will be key to what we produce for the Lebanese market.",
      "Today, more than ever, we declare that tomorrow is ours. Now the choice is yours.",
    ],
  },
];

/** Every other post worth a card. */
const POSTS = [
  {
    network: "Instagram",
    date: "2026-12-25",
    href: "https://www.instagram.com/reel/DhYVwl1oQm9/",
    picture: "controller-in-hand",
    title: "What will you major in?",
    text: "Don’t choose something you’ve never tried. Build a rover and find the field that fits you.",
  },
  {
    network: "Instagram",
    date: "2026-12-20",
    href: "https://www.instagram.com/reel/DhLah8FoGKf/",
    picture: "at-the-bench",
    title: "Off the phone, at the bench",
    text: "For parents: students learn to build a robot and program it their way, in groups.",
  },
  {
    network: "X",
    date: "2026-12-18",
    href: "https://x.com/chronosleb/status/2134020435033362773",
    picture: "at-the-laptop",
    title: "Build this rover",
    text: "High school students design it, assemble it and program it, step by step.",
  },
];

/** A film's page. */
export const filmPath = (slug) => `/updates/${slug}/`;

/** A film's file, as an address: "film.mp4", "film.m3u8" or "still.webp". */
export const filmFile = (slug, file) => `/films/${slug}/${file}`;

/** The row: the films about Chronos, then the newest posts. */
export const CARDS = [
  ...FILMS.map((film) => ({
    network: "Film",
    date: film.published.slice(0, 10),
    href: filmPath(film.slug),
    picture: film.slug,
    title: film.title,
    text: film.text,
  })),
  ...POSTS.toSorted((a, b) => b.date.localeCompare(a.date)),
].slice(0, LIMIT);

/** "2026-12-16" → "16 Dec 2026". */
export const shortDate = (iso) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
