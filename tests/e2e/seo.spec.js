// Search and sharing: titles, descriptions, canonical URLs, preview images,
// structured data, the sitemap and robots.txt.
import {
  FIELDS,
  LISTINGS,
  MAP,
  PROFILES,
  STREET,
} from "../../src/data/identity.js";
import { people, personalSites } from "../../src/data/people.js";
import { findKey } from "../../scripts/indexnow.mjs";
import { programs } from "../../src/data/programs.js";
import { questionsFor } from "../../src/data/questions.js";
import { OFFERS } from "../../src/data/engineering.js";
import { PROJECTS } from "../../src/data/projects.js";
import { FILMS } from "../../src/data/updates.js";
import { ROUTES, route } from "../site.js";
import { expect, test } from "./helpers.js";

const head = (page) =>
  page.evaluate(() => {
    const meta = (sel) => document.querySelector(sel)?.getAttribute("content");
    return {
      title: document.title,
      description: meta('meta[name="description"]'),
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      ogTitle: meta('meta[property="og:title"]'),
      ogUrl: meta('meta[property="og:url"]'),
      ogImage: meta('meta[property="og:image"]'),
      twitterCard: meta('meta[name="twitter:card"]'),
      twitterSite: meta('meta[name="twitter:site"]'),
      robots: meta('meta[name="robots"]'),
      jsonLd: [
        ...document.querySelectorAll('script[type="application/ld+json"]'),
      ].map((s) => JSON.parse(s.textContent)),
    };
  });

test("every page has its own title, description, canonical URL and preview", async ({
  page,
}) => {
  const titles = new Set();
  const descriptions = new Set();
  for (const route of ROUTES) {
    await page.goto(route.path);
    const h = await head(page);
    expect(h.title, route.path).toMatch(/Chronos/);
    expect(h.description?.length, route.path).toBeGreaterThan(50);
    expect(h.description.length, route.path).toBeLessThanOrEqual(200);
    expect(new URL(h.canonical).pathname, route.path).toBe(route.path);
    expect(h.ogUrl).toBe(h.canonical);
    expect(h.ogTitle).toBe(h.title);
    // Each page's own preview card; it exists and is 1200 × 630. Its
    // address carries a hash of the image, so apps fetch a changed card.
    expect(h.ogImage, route.path).toMatch(
      new RegExp(`^https?://[^/]+/og/${route.name}\\.jpg\\?v=[0-9a-f]{8}$`),
    );
    expect(h.twitterCard).toBe("summary_large_image");
    expect(h.twitterSite).toBe("@chronosleb");
    // Indexed, with large image previews and full snippets allowed, except
    // the pages routes.js keeps out of search (Coming soon).
    expect(h.robots, route.path).toBe(
      route.noindex
        ? "noindex"
        : "max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    );
    titles.add(h.title);
    descriptions.add(h.description);
  }
  expect(titles.size).toBe(ROUTES.length);
  expect(descriptions.size).toBe(ROUTES.length);
});

test("the preview image and the logo for search engines exist", async ({
  request,
}) => {
  for (const route of ROUTES) {
    const card = await request.get(`/og/${route.name}.jpg`);
    expect(card.status(), route.name).toBe(200);
    expect(card.headers()["content-type"]).toBe("image/jpeg");
  }
  const logo = await request.get("/icon-512.png");
  expect(logo.status()).toBe(200);
  expect(logo.headers()["content-type"]).toBe("image/png");
});

test("structured data describes the organisation, the site, each page, its program, people and breadcrumbs", async ({
  page,
}) => {
  for (const route of ROUTES) {
    await page.goto(route.path);
    const h = await head(page);
    const [data] = h.jsonLd;
    expect(data["@context"]).toBe("https://schema.org");
    const graph = data["@graph"];
    const byId = new Map(graph.map((n) => [n["@id"], n]));
    // Every reference points to a node on the same page.
    const refs = JSON.stringify(graph).matchAll(/\{"@id":"([^"]+)"\}/g);
    for (const [, id] of refs)
      expect(byId.has(id), `${route.path} ${id}`).toBe(true);

    const org = graph.find((n) => n["@type"] === "Organization");
    expect(org, route.path).toBeTruthy();
    expect(org.name).toBe("Chronos");
    // Not a school: an organisation of the kind "business incubator".
    expect(org.additionalType).toBe("https://www.wikidata.org/wiki/Q1132207");
    expect(org.knowsAbout).toEqual(FIELDS);
    // English, Arabic and French (the Contact page's questions say so).
    expect(org.knowsLanguage).toEqual(["en", "ar", "fr"]);
    // The profiles linked in the footer, exactly.
    expect(org.sameAs).toEqual(
      [...PROFILES, ...LISTINGS].map(([, href]) => href),
    );
    // Square and at least 112 × 112, as Google asks: the brand kit's gear.
    expect(org.logo).toMatch(/\/icon-512\.png$/);
    expect(org.address.addressCountry).toBe("LB");
    // Only facts the site shows: the address, email and phone (Contact page,
    // footer) and the founding date (Our story), but no opening hours or
    // founders until it shows them.
    expect(org.address.streetAddress).toBe(STREET);
    expect(org.address.addressLocality).toBe("Beirut");
    expect(org.hasMap).toBe(MAP);
    expect(org.email).toBe("team@chronosleb.com");
    expect(org.telephone).toBe("+96171170226");
    expect(org.contactPoint.email).toBe("team@chronosleb.com");
    expect(org.openingHoursSpecification).toBeUndefined();
    // The lab as a local business: same name, address and phone as the
    // organisation (and the Business Profile), its map position, no hours.
    const lab = byId.get(org.location["@id"]);
    expect(lab["@type"]).toBe("LocalBusiness");
    expect(lab.name).toBe(org.name);
    expect(lab.address).toEqual(org.address);
    expect(lab.telephone).toBe(org.telephone);
    expect(lab.parentOrganization["@id"]).toBe(org["@id"]);
    expect(lab.geo).toMatchObject({ latitude: 33.89639, longitude: 35.48283 });
    expect(lab.openingHoursSpecification).toBeUndefined();
    expect(org.foundingDate).toBe("2026-12");
    expect(org.foundingLocation.name).toBe("Beirut, Lebanon");
    expect(org.founder).toBeUndefined();

    const website = graph.find((n) => n["@type"] === "WebSite");
    expect(website.publisher["@id"]).toBe(org["@id"]);
    const webpage = byId.get(`${h.canonical}#webpage`);
    expect(webpage, route.path).toBeTruthy();
    expect(webpage.url).toBe(h.canonical);
    expect(webpage.name).toBe(h.title);
    expect(webpage.description).toBe(h.description);
    expect(webpage.isPartOf["@id"]).toBe(website["@id"]);
    const pageType = {
      about: "AboutPage",
      contact: "ContactPage",
      programs: "CollectionPage",
      projects: "CollectionPage",
      updates: "CollectionPage",
    }[route.name];
    expect(webpage["@type"], route.path).toBe(pageType ?? "WebPage");

    const persons = graph.filter((n) => n["@type"] === "Person");
    if (route.name === "about") {
      expect(persons.map((p) => p.name)).toEqual(people.map(([name]) => name));
      for (const p of persons) expect(p.memberOf["@id"]).toBe(org["@id"]);
      // A person with their own site gets that site's ID for them.
      const rami = persons.find((p) => p.name === "Rami Kronbi");
      expect(rami["@id"]).toBe("https://ramikronbi.com/#person");
      expect(rami.url).toBe("https://ramikronbi.com/");
      expect(rami.sameAs).toEqual(["https://www.linkedin.com/in/rami-kronbi/"]);
      const others = persons.filter((p) => !personalSites[p.name]);
      for (const p of others) expect(p["@id"], p.name).toBeUndefined();
    } else expect(persons, route.path).toEqual([]);

    const program = programs.find((p) => p.n === route.program);
    if (program) {
      const item = byId.get(webpage.mainEntity["@id"]);
      expect(item.name).toBe(program.title);
      expect(item["@type"], route.path).toBe(
        ["01", "02"].includes(program.n) ? "Course" : "Service",
      );
      expect(item.provider["@id"]).toBe(org["@id"]);
      if (item["@type"] === "Course") {
        // Taught in person at the lab, on the schedule the page shows.
        const instance = item.hasCourseInstance;
        expect(instance.courseMode).toBe("Onsite");
        expect(instance.courseWorkload).toBe(program.schedule);
        expect(instance.location.address.streetAddress).toBe(STREET);
        expect(instance.location.address.addressLocality).toBe("Beirut");
        expect(item.educationalLevel).toBe(program.aud);
        expect(instance.startDate).toBe(program.starts);
        expect(instance.endDate).toBe(program.ends);
      }
      const crumbs = byId.get(webpage.breadcrumb["@id"]);
      expect(crumbs.itemListElement.map((c) => c.name)).toEqual([
        "Home",
        "Programs",
        program.title,
      ]);
    }
  }
});

test("a page's questions are on the page and in its FAQPage, word for word", async ({
  page,
}) => {
  const flat = (text) => text.replace(/\s+/g, " ").trim();
  for (const route of ROUTES) {
    await page.goto(route.path);
    const items = questionsFor(route.name);
    const shown = await page
      // Any markup, as long as each question is an h3 inside [data-questions].
      .locator("[data-questions] h3")
      .allTextContents();
    expect(shown.map(flat), route.path).toEqual(items.map((item) => item.q));
    const h = await head(page);
    const faq = h.jsonLd[0]["@graph"].find((n) => n["@type"] === "FAQPage");
    if (!items.length) {
      expect(faq, route.path).toBeUndefined();
      continue;
    }
    expect(faq.isPartOf["@id"]).toBe(`${h.canonical}#webpage`);
    expect(faq.mainEntity.map((q) => q.name)).toEqual(
      items.map((item) => item.q),
    );
    const text = flat(await page.locator("[data-questions]").textContent());
    for (const [i, item] of items.entries()) {
      expect(text, route.path).toContain(item.a);
      expect(faq.mainEntity[i].acceptedAnswer.text).toContain(item.a);
    }
  }
});

test("the final-year projects page describes its service, under Product Development", async ({
  page,
}) => {
  await page.goto(route("final-year-projects").path);
  const h = await head(page);
  const graph = h.jsonLd[0]["@graph"];
  const byId = new Map(graph.map((n) => [n["@id"], n]));
  const webpage = byId.get(`${h.canonical}#webpage`);
  const service = byId.get(webpage.mainEntity["@id"]);
  expect(service["@type"]).toBe("Service");
  expect(service.serviceType).toBe("Project incubation");
  expect(service.areaServed.name).toBe("Lebanon");
  expect(service.audience["@type"]).toBe("EducationalAudience");
  expect(service.keywords).toContain("final-year project");
  const crumbs = byId.get(webpage.breadcrumb["@id"]);
  expect(crumbs.itemListElement.map((c) => c.name)).toEqual([
    "Home",
    "Programs",
    "Product Development",
    "Final-year projects",
  ]);
  // Product Development's university stream links to it.
  await page.goto(route("program-03").path);
  await expect(
    page.locator(`a[href="${route("final-year-projects").path}"]`).first(),
  ).toBeAttached();
});

test("the Services page describes its engineering services and their offers", async ({
  page,
}) => {
  await page.goto(route("services").path);
  const h = await head(page);
  const graph = h.jsonLd[0]["@graph"];
  const byId = new Map(graph.map((n) => [n["@id"], n]));
  const webpage = byId.get(`${h.canonical}#webpage`);
  const service = byId.get(webpage.mainEntity["@id"]);
  expect(service["@type"]).toBe("Service");
  expect(service.audience["@type"]).toBe("BusinessAudience");
  const offers = service.hasOfferCatalog.itemListElement.map(
    (o) => o.itemOffered.name,
  );
  expect(offers).toEqual([...OFFERS.map(([name]) => name), "3D printing"]);
  // 3D printing is a field of the page, with its own address and its facts.
  // (An id starting with a digit needs the attribute form in CSS.)
  const printing = page.locator('[id="3d-printing"]');
  await expect(printing).toBeAttached();
  for (const fact of ["PLA", "PETG", "TPU", "STL"])
    await expect(printing).toContainText(fact);
  // Each of the four offers is a heading on the page too.
  for (const [name] of OFFERS)
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  const crumbs = byId.get(webpage.breadcrumb["@id"]);
  expect(crumbs.itemListElement.map((c) => c.name)).toEqual([
    "Home",
    "Services",
  ]);
});

test("each project is described as the work it is, and listed on Projects", async ({
  page,
}) => {
  for (const project of PROJECTS) {
    await page.goto(route(project.route).path);
    const h = await head(page);
    const graph = h.jsonLd[0]["@graph"];
    const byId = new Map(graph.map((n) => [n["@id"], n]));
    const webpage = byId.get(`${h.canonical}#webpage`);
    const work = byId.get(webpage.mainEntity["@id"]);
    expect(work["@type"]).toBe("CreativeWork");
    expect(work.name).toBe(project.name);
    expect(work.creativeWorkStatus).toBe(project.status);
    expect(work.about.name).toBe(project.about);
    expect(work.creator["@id"]).toMatch(/#organization$/);
    // Only what the page says: its summary is on the page, word for word.
    const text = (await page.locator("main").textContent()).replace(
      /\s+/g,
      " ",
    );
    expect(text, project.route).toContain(project.summary);
  }
  await page.goto(route("projects").path);
  const h = await head(page);
  const webpage = h.jsonLd[0]["@graph"].find(
    (n) => n["@id"] === `${h.canonical}#webpage`,
  );
  expect(webpage.mainEntity.itemListElement.map((i) => i.name)).toEqual(
    PROJECTS.map((p) => p.name),
  );
});

test("each film's page describes it as a video, for Google", async ({
  page,
  request,
}) => {
  for (const film of FILMS) {
    await page.goto(route(`film-${film.slug}`).path);
    const h = await head(page);
    const graph = h.jsonLd[0]["@graph"];
    const byId = new Map(graph.map((n) => [n["@id"], n]));
    const webpage = byId.get(`${h.canonical}#webpage`);
    const video = byId.get(webpage.mainEntity["@id"]);
    expect(video["@type"]).toBe("VideoObject");
    expect(video.name).toBe(film.title);
    expect(video.uploadDate).toBe(film.published);
    expect(video.duration).toMatch(/^PT\d+M\d+S$/);
    expect(video.transcript).toBe(film.words.join(" "));
    for (const [address, type] of [
      [video.contentUrl, "video/mp4"],
      [video.thumbnailUrl, "image/webp"],
    ]) {
      const file = await request.head(new URL(address).pathname);
      expect(file.status(), address).toBe(200);
      expect(file.headers()["content-type"]).toBe(type);
    }
    const crumbs = byId.get(webpage.breadcrumb["@id"]);
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual([
      "Home",
      "Updates",
      film.title,
    ]);
  }
});

test("indexed pages state facts instead of hedging", async ({ page }) => {
  // Lines like these make search snippets and AI answers hedge about Chronos
  // (SEO-GEO roadmap, item 2). Say what is true today instead; a line about
  // the future names what will happen and when.
  const HEDGES =
    /launch(es)? gradually|rollout is phased|will be published|to be confirmed|not a claim|concept visuali[sz]ation/i;
  for (const route of ROUTES.filter((r) => !r.noindex)) {
    await page.goto(route.path);
    expect(await page.content(), route.path).not.toMatch(HEDGES);
  }
});

test("the IndexNow key file is served as plain text", async ({ request }) => {
  // Bing and the other IndexNow engines fetch it to check the deploy's notice
  // (scripts/indexnow.mjs) comes from the site.
  const key = findKey();
  const response = await request.get(`/${key}.txt`);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^text\/plain/);
  expect(await response.text()).toBe(key);
});

test("the 404 page is not indexed", async ({ page, errors }) => {
  await page.goto("/no-such-page/");
  // The browser logs the 404 itself; that one is expected.
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("404")));
  const h = await head(page);
  expect(h.robots).toBe("noindex");
  expect(h.canonical).toBeUndefined();
});

test("the sitemap lists every page and robots.txt points to it", async ({
  request,
}) => {
  const robots = await (await request.get("/robots.txt")).text();
  const sitemapUrl = robots.match(/^Sitemap: (.+)$/m)?.[1];
  expect(sitemapUrl).toMatch(/\/sitemap-index\.xml$/);
  const index = await (await request.get("/sitemap-index.xml")).text();
  const sitemap = index.match(/<loc>[^<]*\/(sitemap-\d+\.xml)<\/loc>/)?.[1];
  const xml = await (await request.get(`/${sitemap}`)).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => new URL(m[1]).pathname)
    .sort();
  // Every page but those kept out of search (routes.js, `noindex`).
  expect(paths).toEqual(
    ROUTES.filter((r) => !r.noindex)
      .map((r) => r.path)
      .sort(),
  );
  // Every page says when its content last changed (scripts/content-dates.mjs).
  const entries = [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map((m) => m[1]);
  for (const entry of entries) {
    const lastmod = entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    expect(lastmod, entry).toBeTruthy();
    expect(Date.parse(lastmod), entry).toBeLessThanOrEqual(Date.now());
  }
});
