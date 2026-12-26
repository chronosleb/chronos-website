// Behaviour of the shared site: layout, navigation and every interaction.
import { readdirSync } from "node:fs";
import { equipment } from "../../src/data/equipment.js";
import { services } from "../../src/data/services.js";
import {
  FOUNDED,
  KIND,
  LAUNCHED_AT,
  MAP,
  PROFILES,
  PURPOSE,
} from "../../src/data/identity.js";
import { programs } from "../../src/data/programs.js";
import { programPage } from "../../src/data/routes.js";
import { people, personalSites } from "../../src/data/people.js";
import { TEAM } from "../../src/data/redesign.js";
import { ROUTES } from "../site.js";
import {
  expect,
  expectAt,
  go,
  hrefFor,
  layout,
  newContext,
  roverReady,
  test,
} from "./helpers.js";

const pages = ROUTES.filter((r) => !r.rover).map((r) => r.name);

// The people with a portrait: a file in src/assets/people/ named by their slug.
const PORTRAITS = new Set(
  readdirSync(new URL("../../src/assets/people/", import.meta.url))
    .filter((file) => /\.(jpe?g|png|webp|avif)$/.test(file))
    .map((file) => file.slice(0, file.lastIndexOf("."))),
);
// Rami, 2026-12-17: the people with a portrait first, then the rest by name.
const PICTURED = TEAM.filter(({ slug }) => PORTRAITS.has(slug));
const NAMED = TEAM.filter(({ slug }) => !PORTRAITS.has(slug));

for (const [width, height] of [
  [1440, 1000],
  [1024, 768],
  [390, 844],
  [320, 568],
]) {
  test(`every page fits a ${width}×${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const name of pages) {
      await go(page, name);
      expect(await layout(page), name).toEqual({
        overflow: false,
        headingFits: true,
        footerIsLast: true,
        startsAtTop: true,
      });
    }
  });
}

test("the navigation marks the current page", async ({ page }) => {
  await go(page, "programs");
  await expect(page.locator('.bar-nav a[aria-current="true"]')).toHaveText(
    "Programs",
  );
  // One call to action in the header, "Talk to us", to the contact form.
  await expect(page.locator(".bar-end .pill.red")).toHaveAttribute(
    "href",
    "/#contact",
  );
});

test("the programs page names the four, and leads to each program's page and back", async ({
  page,
}) => {
  await go(page, "programs");
  await expect(page.locator(".page-toc a")).toHaveCount(programs.length);
  const cards = page.locator(".prog-card");
  await expect(cards).toHaveCount(programs.length);
  for (const [i, p] of programs.entries())
    await expect(cards.nth(i).locator("h3")).toHaveText(p.title);
  await cards.nth(3).getByRole("link", { name: "Explore the program" }).click();
  await expectAt(page, "program-04");
  await expect(page.locator("h1")).toContainText("Expertise put to work");
  await page.goBack();
  await expectAt(page, "programs");
  await page.goForward();
  await expectAt(page, "program-04");
  await page.reload();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the programs have posters, not the lab's objects, each marking its stage", async ({
  page,
}) => {
  const stages = ["School", "University", "Startup", "Industry"];
  for (const [name, stage] of [
    ["program-01", "School"],
    ["program-02", "University"],
    ["program-03", "Startup"],
    ["program-04", "Industry"],
  ]) {
    await go(page, name);
    await expect(page.locator("[data-exhibit]"), name).toHaveCount(0);
    const poster = page.locator(".page-head .prog-poster");
    await expect(poster.locator(".stage-path li"), name).toHaveText(stages);
    await expect(poster.locator('li[aria-current="step"]'), name).toHaveText(
      stage,
    );
    // The path fills to it once on screen.
    await expect(poster, name).toHaveClass(/\bin\b/);
  }
  await go(page, "programs");
  await expect(page.locator("[data-exhibit], .reel-obj")).toHaveCount(0);
  await expect(page.locator(".prog-card .prog-poster")).toHaveCount(
    programs.length,
  );
});

test("the moved pages' objects load their frames and turn", async ({
  page,
}) => {
  for (const name of ["projects", "e-shara", "space"]) {
    await go(page, name);
    const exhibit = page.locator("[data-exhibit]");
    await expect(exhibit, name).toHaveAttribute("aria-label", /\w/);
    // The still is in the page before any script runs; the frames follow.
    await expect(exhibit.locator("img"), name).toHaveCount(1);
    await expect(exhibit.locator("canvas.on"), name).toHaveCount(1);
  }
});

test("the space lists its areas of work", async ({ page }) => {
  await go(page, "space");
  const areas = page.locator(".equip li");
  await expect(areas).toHaveCount(equipment.length);
  for (const [i, [category, name]] of equipment.entries()) {
    await expect(areas.nth(i).locator("h3")).toHaveText(name);
    await expect(areas.nth(i)).toContainText(category);
  }
});

test("each service's tile opens its details under its row, at the service's address", async ({
  page,
}) => {
  await go(page, "services");
  // Named beside the title, and as tiles that each lead to their details.
  await expect(page.locator(".page-toc a")).toHaveCount(services.length);
  const tiles = page.locator("[data-tiles] [data-tile]");
  await expect(tiles).toHaveCount(services.length);
  for (const [i, [name, note]] of services.entries()) {
    await expect(tiles.nth(i)).toContainText(name);
    await expect(tiles.nth(i)).toContainText(note);
  }
  await expect(page.locator(".svc-panel:visible")).toHaveCount(0);
  // Pressing a tile opens its details, and only its; again closes them.
  const tile = tiles.nth(2);
  const id = await tile.getAttribute("data-tile");
  await tile.click();
  await expect(tile).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`[id="${id}"]`)).toBeVisible();
  await expect(page.locator(".svc-panel:visible")).toHaveCount(1);
  await expect(page).toHaveURL(new RegExp(`#${id}$`));
  await tile.click();
  await expect(tile).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".svc-panel:visible")).toHaveCount(0);
  // The homepage's reel leads to a service by its address; it opens there.
  await page.goto(`${hrefFor("services")}#3d-printing`);
  const printing = page.locator('[id="3d-printing"]');
  await expect(printing).toBeVisible();
  await expect(printing).toContainText("PLA");
  await printing.getByRole("button", { name: /^Close/ }).click();
  await expect(printing).toBeHidden();
});

test("the team", async ({ page }) => {
  await go(page, "about");
  await expect(page.locator(".team .person")).toHaveCount(people.length);
  // Each with their one title and nothing more (Rami, 2026-12-17: no role
  // or bio); only names with a personal site are links, to it.
  for (const [name, title] of people)
    await expect(
      page.locator(".person", { has: page.locator("h3", { hasText: name }) }),
    ).toContainText(title);
  await expect(page.locator(".team .person p")).toHaveCount(people.length);
  // The people with a portrait first, each named for the person; the rest
  // with no picture and no placeholder.
  const cards = page.locator(".team .person");
  for (const [i, { name }] of [...PICTURED, ...NAMED].entries())
    await expect(cards.nth(i).locator("h3")).toHaveText(name);
  for (const [i, { name }] of PICTURED.entries())
    await expect(cards.nth(i).locator("img.person-photo")).toHaveAttribute(
      "alt",
      name,
    );
  await expect(page.locator(".team .person.named")).toHaveCount(NAMED.length);
  await expect(page.locator(".team .person.named img")).toHaveCount(0);
  const linked = Object.entries(personalSites);
  await expect(page.locator(".team a")).toHaveCount(linked.length);
  for (const [name, site] of linked)
    await expect(
      page.locator(".person h3 a", { hasText: name }),
    ).toHaveAttribute("href", site.url);
});

test("Our story gives Chronos at a glance", async ({ page }) => {
  await go(page, "about");
  const glance = page.locator("#at-a-glance");
  const fact = (label) =>
    glance.locator(".facts > div", {
      has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }),
    });
  await expect(fact("What it is").locator("dd")).toHaveText(KIND);
  await expect(fact("Founded").locator("dd")).toHaveText(FOUNDED);
  await expect(fact("Based in").locator("dd")).toHaveText("Beirut, Lebanon");
  await expect(fact("Team").locator("dd")).toHaveText(
    "Eight engineers and software developers",
  );
  await expect(fact("Team").locator("a")).toHaveAttribute("href", "#people");
  await expect(fact("Purpose").locator("dd")).toHaveText(`${PURPOSE}.`);
  // Each program, linked to its page.
  const links = fact("Programs").locator("a");
  await expect(links).toHaveText(programs.map((p) => p.title));
  for (const p of programs)
    await expect(links.filter({ hasText: p.title })).toHaveAttribute(
      "href",
      hrefFor(`program-${p.n}`),
    );
  await expect(
    fact("Contact").locator('a[href="mailto:team@chronosleb.com"]'),
  ).toBeVisible();
});

test("the contact form opens an email or a WhatsApp message, ready to send", async ({
  page,
}) => {
  // WhatsApp opens in a new window: record it instead.
  await page.addInitScript(() => {
    window.open = (url) => (document.documentElement.dataset.opened = url);
  });
  await go(page, "contact");
  // The details beside the form, as links.
  const reach = page.locator("#contact .reach");
  await expect(
    reach.locator('a[href="mailto:team@chronosleb.com"] b'),
  ).toHaveText("team@chronosleb.com");
  await expect(
    reach.locator('a[href="https://wa.me/96171170226"] b'),
  ).toHaveText("+961 71 170 226");
  // The address, written as on the Google Business Profile, opens the map.
  await expect(reach.locator(`a[href="${MAP}"] b`)).toHaveText(
    "VFWM+H44, Makdisi, Beirut, Lebanon",
  );
  // And Chronos's GitHub.
  await expect(
    reach.locator('a[href="https://github.com/chronosleb"] b'),
  ).toHaveText("github.com/chronosleb");
  await page.fill("#name", "Browser QA");
  await page.fill("#email", "qa@example.com");
  await page.fill("#message", "Test inquiry, not sent.");
  await page.getByRole("button", { name: "Send by email" }).click();
  const mail = await page.locator("#contact-form").getAttribute("data-sent");
  expect(mail).toMatch(/^mailto:team@chronosleb\.com\?subject=/);
  expect(decodeURIComponent(mail)).toContain("Test inquiry, not sent.");
  expect(decodeURIComponent(mail)).toContain("Browser QA (qa@example.com)");
  await page.getByRole("button", { name: "Send on WhatsApp" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-opened",
    /^https:\/\/wa\.me\/96171170226\?text=.*Test%20inquiry/,
  );
});

test("every page's footer gives the email, WhatsApp, the address and the profiles", async ({
  page,
}) => {
  for (const name of ["home", "about", "contact"]) {
    await go(page, name);
    await expect(
      page.locator('.footer-contact a[href="mailto:team@chronosleb.com"]'),
      name,
    ).toBeVisible();
    await expect(
      page.locator('.footer-contact a[href="https://wa.me/96171170226"]'),
      name,
    ).toBeVisible();
    await expect(
      page
        .locator(`.footer-contact a[href="${MAP}"]`)
        .filter({ hasText: "Beirut" }),
      name,
    ).toHaveText("VFWM+H44, Makdisi, Beirut");
    // The same URLs as structured data's sameAs, marked as Chronos's own.
    for (const [label, href] of PROFILES) {
      const link = page.locator(`.footer-contact a[rel="me"][href="${href}"]`);
      await expect(link, `${name}: ${label}`).toBeVisible();
      await expect(link).toHaveText(label);
    }
  }
});

test("without JavaScript: the contact form can't send, the rover story reads", async ({
  browser,
}) => {
  const context = await newContext(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  await go(page, "contact");
  await page.fill("#name", "Browser QA");
  await page.fill("#email", "qa@example.com");
  await page.fill("#message", "Test inquiry, not sent.");
  await expect(
    page.getByRole("button", { name: "Send by email" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Send on WhatsApp" }),
  ).toBeDisabled();
  await page.press("#name", "Enter");
  expect(page.url()).not.toContain("qa%40example.com");
  await go(page, "program-01");
  await expect(page.locator(".story-caption-0")).toBeVisible();
  await expect(page.locator(".story-transcript")).toBeVisible();
  await expect(page.locator(".story-loading")).toBeHidden();
  await context.close();
});

/** "Our story" in the navbar, then wait until the film has scrolled to its end. */
async function toTheEnd(page) {
  await page.locator('.bar-nav a[href="#story"]').click();
  await expect(page.locator(".film .ending-dots")).toHaveClass(/\blive\b/);
  await expect
    .poll(async () => {
      const before = await page.evaluate(() => scrollY);
      await page.waitForTimeout(150);
      return (await page.evaluate(() => scrollY)) === before;
    })
    .toBe(true);
}

test("the homepage film plays, ends in the name in dots, and can be skipped", async ({
  page,
}) => {
  await go(page, "home");
  const film = page.locator(".film");
  await expect(film).toHaveClass(/is-live/);
  await expect(film).toHaveAttribute("data-film-ready", "true");
  await expect(film.locator(".chap")).toHaveCount(5);
  const rail = film.locator(".rail button");
  await film.getByRole("link", { name: /Scroll: why here/ }).click();
  await expect(rail.nth(0)).toHaveAttribute("aria-current", "step");
  await rail.nth(2).click();
  await expect(rail.nth(2)).toHaveAttribute("aria-current", "step");
  await expect(film.locator(".chap").nth(2)).toBeVisible();
  const dots = film.locator(".ending-dots");
  await expect(dots).not.toHaveClass(/\blive\b/);
  // Skipping the film goes to the lab.
  await film.getByRole("link", { name: "Skip the film" }).click();
  await expect(page).toHaveURL(/#lab$/);
  await expect
    .poll(() =>
      page.locator("#lab").evaluate((el) => el.getBoundingClientRect().top),
    )
    .toBeLessThan(120);
  // "Our story" lands at the end: the name in dots, and "Stay"
  await toTheEnd(page);
  await expect(
    film.getByRole("img", { name: "Chronos", exact: true }),
  ).toBeVisible();
  await expect(film.locator(".ending-text")).toHaveCSS("opacity", "1");
  await expect(film.locator(".rail")).toBeHidden();
  // The dots are drawn: some of the canvas is lit.
  await expect
    .poll(() =>
      dots.evaluate((c) => {
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let lit = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i]) lit++;
        return lit;
      }),
    )
    .toBeGreaterThan(100);
});

/**
 * Scroll steadily through a stretch of a section and stop dead: how many
 * different pictures its canvas shows from then until it rests, how many of
 * the drawings were in-between pictures, and whether it does rest.
 *
 * It notes what's drawn and never reads the canvas: here, reading it waits
 * for every drawing before it, seconds on a slow machine, and the film would
 * have come to rest by the second look.
 */
async function scrollAndStop(page, section, canvas, from) {
  await page.evaluate(
    ([section, canvas, from]) => {
      const el = document.querySelector(section);
      const top = el.getBoundingClientRect().top + scrollY;
      const span = el.offsetHeight - innerHeight;
      window.scrollToPart = (p) =>
        scrollTo({ top: top + span * p, behavior: "instant" });
      window.scrollToPart(from);
      window.watched = canvas;
      window.drawings = [];
      if (window.watching) return;
      window.watching = true;
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...at) {
        if (this.canvas === document.querySelector(window.watched))
          window.drawings.push({ image, when: performance.now() });
        return drawImage.call(this, image, ...at);
      };
    },
    [section, canvas, from],
  );
  // Its pictures are here once no more of them arrive.
  const arrived = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes(".avif")).length,
    );
  let before;
  do {
    before = await arrived();
    await page.waitForTimeout(1200);
  } while ((await arrived()) !== before);
  return page.evaluate(async (from) => {
    const frame = () => new Promise(requestAnimationFrame);
    const started = performance.now();
    const past = () => (performance.now() - started) / 1000;
    while (past() < 0.6) {
      window.scrollToPart(from + past() * 0.2);
      await frame();
    }
    // The last bit of the scroll is drawn a frame later.
    await frame();
    await frame();
    // From the picture it shows now, until it draws no more.
    const { drawings } = window;
    const first = Math.max(0, drawings.length - 1);
    const stopped = performance.now();
    const quiet = () =>
      performance.now() - Math.max(stopped, drawings.at(-1)?.when ?? 0);
    while (quiet() < 800 && performance.now() - stopped < 20000) await frame();
    // An in-between picture comes from the player's own canvas (pictures.js),
    // a new one each time; the film's own pictures are bitmaps.
    const after = drawings.slice(first).map((d) => d.image);
    const between = after.filter((i) => i instanceof HTMLCanvasElement).length;
    const own = new Set(after.filter((i) => i instanceof ImageBitmap)).size;
    return { pictures: between + own, between, rests: quiet() >= 800 };
  }, from);
}

test("the film and the lab's objects play on a moment when the scrolling stops, then rest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await go(page, "home");
  await page.mouse.move(500, 300);
  // There's no graphics chip here: only the film's own pictures are drawn.
  // A dead stop shows one, or two when a sharper match arrives late.
  const card = ".reel-panel:nth-child(2) canvas";
  for (const place of [
    [".film", ".film-canvas", 0.3],
    ["#lab", card, 0.2],
  ]) {
    const { pictures, between, rests } = await scrollAndStop(page, ...place);
    expect(pictures, place[0]).toBeGreaterThan(2);
    expect(between, place[0]).toBe(0);
    expect(rests, place[0]).toBe(true);
  }
});

test("with a graphics chip, the motion between the film's pictures is drawn @webgl", async ({
  page,
}) => {
  // The tests' browser stands in for the chip with a program, which the
  // player would turn down (pictures.js): don't let it find out. Nor how slow
  // that is: every screen frame seems to take a sixtieth of a second, on a
  // processor with eight cores.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 });
    window.refused = 0; // pictures the browser wouldn't unpack
    const unpack = window.createImageBitmap.bind(window);
    window.createImageBitmap = (...picture) => {
      const bitmap = unpack(...picture);
      bitmap.catch(() => window.refused++);
      return bitmap;
    };
    const ask = window.requestAnimationFrame.bind(window);
    let frames = 0;
    let latest = 0;
    window.requestAnimationFrame = (draw) =>
      ask((time) => {
        if (time !== latest) frames++;
        latest = time;
        draw((frames * 1000) / 60);
      });
    const { getExtension } = WebGLRenderingContext.prototype;
    WebGLRenderingContext.prototype.getExtension = function (name) {
      return name === "WEBGL_debug_renderer_info"
        ? null
        : getExtension.call(this, name);
    };
  });
  await page.setViewportSize({ width: 1000, height: 640 });
  await go(page, "home");
  await page.mouse.move(500, 300);
  const film = await scrollAndStop(page, ".film", ".film-canvas", 0.3);
  expect(await page.evaluate(() => window.refused)).toBe(0);
  expect(film.between).toBeGreaterThan(0);
  expect(film.pictures).toBeGreaterThan(1);
  expect(film.rests).toBe(true);
});

test("when the film's frames can't load, the landing and the chapters still show", async ({
  page,
  errors,
}) => {
  await page.route(/\.avif(\?|$)/, (route) => route.abort());
  await go(page, "home");
  const film = page.locator(".film");
  // The landing's still stands in for the film.
  await expect(film).toHaveAttribute("data-film-ready", "true");
  await expect(film.locator("h1")).toBeVisible();
  await film.locator(".rail button").nth(2).dispatchEvent("click");
  await expect(film.locator(".chap").nth(2)).toBeVisible();
  // The blocked pictures are expected here.
  errors.splice(
    0,
    errors.length,
    ...errors.filter((e) => !/ERR_FAILED|Failed to (fetch|load)/.test(e)),
  );
});

test("the program cards are tabs: one program at a time, by click or arrow keys, and its button picks the topic", async ({
  page,
}) => {
  await go(page, "home");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(programs.length);
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(`#program-${programs[1].slug}`)).toBeVisible();
  await expect(page.locator(`#program-${programs[0].slug}`)).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(2)).toBeFocused();
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await page
    .locator(`#program-${programs[2].slug}`)
    .getByRole("link", { name: "Ask about this program" })
    .click();
  await expect(page.locator("#topic")).toHaveValue("Product development");
  // Each panel leads to the program's own page.
  await expect(
    page
      .locator(`#program-${programs[2].slug}`)
      .getByRole("link", { name: "The program in full" }),
  ).toHaveAttribute("href", `/programs/${programs[2].slug}/`);
});

test("without IntersectionObserver, the homepage film, the exhibit films and the rover still work", async ({
  page,
}) => {
  await page.addInitScript(() => delete window.IntersectionObserver);
  await go(page, "home");
  await expect(page.locator(".film")).toHaveAttribute(
    "data-film-ready",
    "true",
  );
  await expect(page.locator(".prog-poster.in")).toHaveCount(1);
  await go(page, "space");
  await expect(page.locator("[data-exhibit] canvas.on")).toHaveCount(1);
  await go(page, "program-01");
  await roverReady(page);
});

test("the redesigned pages have the homepage's navbar and a way back to their section", async ({
  page,
}) => {
  await go(page, "services");
  // The navbar leads to the homepage's sections and marks this page's.
  await expect(page.locator('.bar-nav a[href="/#lab"]')).toHaveAttribute(
    "aria-current",
    "true",
  );
  // The trail matches the structured data's (Home, Services).
  await expect(page.locator(".page-trail li")).toHaveText(["Home", "Services"]);
  // Back: to the homepage's What we build.
  const back = page.locator("[data-back]");
  await expect(back).toHaveAttribute("href", "/#lab");
  await back.click();
  await expect(page).toHaveURL(/\/#lab$/);
  await expect(page.locator("#lab")).toBeAttached();
  // Each moved page's way back leads to its homepage section.
  for (const [name, section] of [
    ["programs", "programs"],
    ["program-02", "programs"],
    ["program-03", "programs"],
    ["program-04", "programs"],
    ["final-year-projects", "programs"],
    ["projects", "products"],
    ["e-shara", "products"],
    ["about", "people"],
    ["space", "lab"],
    ["contact", "contact"],
    ["program-01", "programs"],
  ]) {
    await go(page, name);
    await expect(page.locator("[data-back]"), name).toHaveAttribute(
      "href",
      `/#${section}`,
    );
    await expect(page.locator(".page-trail li").first(), name).toHaveText(
      "Home",
    );
  }
});

test("the homepage's People section is a print for each person, with their links where given", async ({
  page,
}) => {
  await go(page, "home");
  const prints = page.locator("#people .print");
  await expect(prints).toHaveCount(people.length);
  await expect(page.locator("#people .lead")).toContainText(
    "Eight engineers and software developers.",
  );
  // The people with a portrait first, as prints, each named for the person;
  // then the rest by name, with no picture and no placeholder.
  for (const [i, { name }] of [...PICTURED, ...NAMED].entries())
    await expect(prints.nth(i).locator(".who")).toHaveText(name);
  const pictured = page.locator("#people .prints .print");
  await expect(pictured).toHaveCount(PICTURED.length);
  for (const [i, { name }] of PICTURED.entries())
    await expect(pictured.nth(i).locator("img.photo")).toHaveAttribute(
      "alt",
      name,
    );
  await expect(page.locator("#people .names .print")).toHaveCount(NAMED.length);
  await expect(page.locator("#people .names img")).toHaveCount(0);
  // Links only where they exist: personalSites (people.js) for now.
  for (const [name, site] of Object.entries(personalSites)) {
    const print = prints.filter({ hasText: name });
    await expect(
      print.getByRole("link", { name: `${name} on Website` }),
    ).toHaveAttribute("href", site.url);
    for (const profile of site.profiles.filter((u) => /linkedin/.test(u)))
      await expect(
        print.getByRole("link", { name: `${name} on LinkedIn` }),
      ).toHaveAttribute("href", profile);
  }
  // Each with their one title, as Rami gave it (people.js).
  for (const { name, title } of TEAM)
    await expect(prints.filter({ hasText: name }).locator(".role")).toHaveText(
      title,
    );
  // Every link the team has (their own site, LinkedIn, GitHub), each once,
  // as a round button with its site's icon. Everyone has a GitHub: their
  // own, or Chronos's, named as such.
  for (const { name, links } of TEAM) {
    const print = prints.filter({ hasText: name });
    await expect(print.locator(".links a")).toHaveCount(links.length);
    await expect(print.locator(".links a svg")).toHaveCount(links.length);
    for (const [label, href, linkName] of links)
      await expect(
        print.getByRole("link", { name: linkName ?? `${name} on ${label}` }),
      ).toHaveAttribute("href", href);
    expect(links.some(([label]) => label === "GitHub")).toBe(true);
  }
  await expect(
    prints.first().getByRole("link", { name: "Chronos on GitHub" }),
  ).toHaveAttribute("href", "https://github.com/chronosleb");
});

// Rami, 2026-12-17: on a wide screen, four prints to a row, the shorter last
// row centred, and the rest of the team by name centred under them.
test("on a wide screen, the People prints are four to a row, the last row centred", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go(page, "home");
  /** @param {string} selector */
  const rowsOf = async (selector) => {
    const boxes = await page.locator(selector).evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), left: r.left, right: r.right };
      }),
    );
    /** @type {Map<number, typeof boxes>} */
    const rows = new Map();
    for (const box of boxes)
      rows.set(box.top, [...(rows.get(box.top) ?? []), box]);
    return [...rows.values()];
  };
  /** Space left of a row, less space right of it, inside the list. */
  const offCentre = async (/** @type {string} */ list, row) => {
    const box = await page.locator(list).boundingBox();
    const left = Math.min(...row.map((b) => b.left)) - (box?.x ?? 0);
    const right =
      (box?.x ?? 0) + (box?.width ?? 0) - Math.max(...row.map((b) => b.right));
    return Math.abs(left - right);
  };
  const rows = await rowsOf("#people .prints .print");
  expect(rows.slice(0, -1).map((row) => row.length)).toEqual(
    rows.slice(0, -1).map(() => 4),
  );
  expect(rows.at(-1)?.length).toBeLessThanOrEqual(4);
  expect(await offCentre("#people .prints", rows.at(-1) ?? [])).toBeLessThan(2);
  if (NAMED.length > 0)
    for (const row of await rowsOf("#people .names .print"))
      expect(await offCentre("#people .names", row)).toBeLessThan(2);
});

test("on a phone, the pages behind the cards say one thing: one button up top, facts in a card, no tags", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // A program's page: no back pill or second link, the aim in the serif,
  // the long description left to a desktop, the fields a plain list.
  await go(page, "program-02");
  await expect(page.locator(".page-back")).toBeHidden();
  await expect(page.locator(".page-head-acts .more")).toBeHidden();
  await expect(page.locator(".page-head-acts .pill")).toBeVisible();
  await expect(page.locator(".prog-detail")).toBeHidden();
  await expect(page.locator(".prog-aim")).toBeVisible();
  await expect(page.locator(".page-prose > .acts")).toBeHidden();
  const tag = page.locator(".chips li").first();
  await expect(tag).toHaveCSS("border-radius", "0px");
  await expect(tag).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  // Services: the facts first, then the work, then how a job goes.
  await go(page, "services");
  const top = (selector) =>
    page.locator(selector).evaluate((el) => el.getBoundingClientRect().top);
  expect(await top(".svc-short")).toBeLessThan(await top(".svc-band"));
  expect(await top(".svc-band")).toBeLessThan(await top(".svc-how"));
  await expect(page.locator(".svc-how")).toBeVisible();
  // The Programs page: each card opens its program's page.
  await go(page, "programs");
  const card = page.locator(".prog-card").nth(1);
  const [c, l] = await Promise.all([
    card.boundingBox(),
    card.locator(".prog-open").boundingBox(),
  ]);
  expect(Math.abs((l?.height ?? 0) - (c?.height ?? 0))).toBeLessThan(4);
  // A desktop gets none of it, but no tags there either: the fields are a
  // plain list in two columns.
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "services");
  await expect(page.locator(".svc-how")).toBeHidden();
  await expect(page.locator(".page-back")).toBeVisible();
  await go(page, "program-02");
  const field = page.locator(".chips li").first();
  await expect(field).toHaveCSS("border-radius", "0px");
  await expect(field).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".chips")).toHaveCSS("display", "grid");
});

test("on a phone, Services lists its work once; other pages keep their cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "services");
  await expect(page.locator(".svc-offers")).toBeHidden();
  await go(page, "projects");
  await expect(page.locator(".offers").first()).toBeVisible();
});

test("the homepage remembers where the visitor was, and plays the film once a visit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  // Down to the programs, into one, and back: the same place, not the top.
  const y = await page.evaluate(async () => {
    const at = document.getElementById("programs");
    scrollTo({ top: at.offsetTop + 200, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 300));
    return scrollY;
  });
  // (The second program: the first's page draws 3D.)
  await page.locator("#programs .prog-full").nth(1).click();
  await expectAt(page, "program-02");
  await page.goBack();
  await expectAt(page, "home");
  await expect
    .poll(() => page.evaluate((was) => Math.abs(scrollY - was), y))
    .toBeLessThanOrEqual(2);
  // A reload keeps the place too.
  await page.reload();
  await expect
    .poll(() => page.evaluate((was) => Math.abs(scrollY - was), y))
    .toBeLessThanOrEqual(2);
  // Coming to the homepage again by a link, later in the visit, the film
  // has played: it lands at What we build, just under the navbar.
  await go(page, "services");
  await page.locator(".bar .brand").click();
  await expectAt(page, "home");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bar = document.querySelector(".bar").offsetHeight;
        return Math.round(
          document.getElementById("lab").getBoundingClientRect().top - bar,
        );
      }),
    )
    .toBe(0);
});

test("cards that lead to a page are their link as a whole, with no tags: What we build, the programs, the project in the lab now", async ({
  page,
}) => {
  await go(page, "home");
  // The link covers its card, so a click anywhere on it opens the page.
  const covers = async (card, link) => {
    await card.scrollIntoViewIfNeeded();
    const [c, l] = await Promise.all([card.boundingBox(), link.boundingBox()]);
    expect(Math.abs((l?.width ?? 0) - (c?.width ?? 0))).toBeLessThan(4);
    expect(Math.abs((l?.height ?? 0) - (c?.height ?? 0))).toBeLessThan(4);
  };
  const reel = page.locator(".reel-panel").first();
  await expect(reel.locator(".reel-kit")).toHaveCount(0);
  await covers(reel, reel.locator(".reel-more"));
  const program = page.locator("#programs .program:not([hidden])").first();
  await covers(program, program.locator(".prog-full"));
  // Its own buttons stay above the card's link.
  const button = program.locator(".acts .pill").first();
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  expect(
    await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest(".pill") !== null,
      [(box?.x ?? 0) + 8, (box?.y ?? 0) + (box?.height ?? 0) / 2],
    ),
  ).toBe(true);
  const now = page.locator(".now");
  await covers(now, now.locator(".acts .more"));
});

test("the redesigned pages' footer links to every page, so each can be found from the others", async ({
  page,
}) => {
  for (const name of [
    "home",
    "services",
    "programs",
    "program-03",
    "projects",
    "about",
    "space",
    "contact",
    "program-01",
  ]) {
    await go(page, name);
    const footer = page.locator("footer.curtain");
    for (const target of [
      "programs",
      "projects",
      "space",
      "services",
      "final-year-projects",
      "about",
      "contact",
    ])
      await expect(
        footer.locator(`a[href="${hrefFor(target)}"]`),
        `${name} → ${target}`,
      ).toHaveCount(1);
    for (const p of programs)
      await expect(
        footer.locator(`a[href="${programPage(p.n).path}"]`),
      ).toHaveCount(1);
    // 3D printing: its field on Services.
    await expect(
      footer.locator(`a[href="${hrefFor("services")}#3d-printing"]`),
    ).toHaveCount(1);
  }
});

test("the homepage's footer is a curtain: the page lifts away at the end to reveal it", async ({
  page,
}) => {
  await go(page, "home");
  const footer = page.locator("footer.curtain");
  await expect(footer).toHaveCSS("position", "sticky");
  // Under the page until the end: the page covers it.
  const covered = () =>
    page.evaluate(() => {
      const foot = document.querySelector("footer.curtain");
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight - 20);
      return !foot.contains(hit);
    });
  expect(await covered()).toBe(true);
  await page.evaluate(() =>
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  await expect.poll(covered).toBe(false);
  await expect
    .poll(() =>
      footer.evaluate((el) => Number(el.style.getPropertyValue("--p"))),
    )
    .toBeGreaterThan(0.95);
  await expect(
    footer.getByRole("img", { name: "Chronos", exact: true }),
  ).toBeVisible();
});

test("the clock counts the days, hours and minutes since launch, and fills as it scrolls by", async ({
  page,
}) => {
  const later = (d, h, m, s) =>
    new Date(
      Date.parse(LAUNCHED_AT) + (((d * 24 + h) * 60 + m) * 60 + s) * 1e3,
    );
  await page.clock.setFixedTime(later(19, 14, 1, 30));
  await go(page, "home");
  const section = page.locator("#time");
  const count = section.locator(".clock-time");
  await expect(count).toHaveText(
    /^\s*19\s+days\s+14\s+hours\s+01\s+minute\s*$/,
  );
  await expect(count).toHaveAttribute("datetime", "P19DT14H1M");
  // The hands started at twelve, and agree with the count.
  await expect(section.locator(".hand.h")).toHaveAttribute(
    "transform",
    "rotate(60.5)",
  );
  await expect(section.locator(".hand.s")).toHaveAttribute(
    "transform",
    "rotate(180)",
  );
  // It keeps counting while the page is open.
  await page.clock.setFixedTime(later(120, 0, 0, 0));
  await expect(count).toHaveText(
    /^\s*120\s+days\s+00\s+hours\s+00\s+minutes\s*$/,
  );
  await expect(section.locator(".tick.lit")).toHaveCount(0);
  await section.scrollIntoViewIfNeeded();
  await expect
    .poll(() => section.locator(".tick.lit").count())
    .toBeGreaterThan(30);
});

test("on a phone, the clock keeps its dial", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  const dial = page.locator("#time .dial");
  await dial.scrollIntoViewIfNeeded();
  await expect(dial).toBeVisible();
  const box = await dial.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(250);
  expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 390).toBe(
    true,
  );
});

test("the homepage scrolls smoothly: the wheel glides, # links glide and keep their address, reduced motion turns it off", async ({
  page,
  browser,
}) => {
  await go(page, "home");
  await expect(page.locator("html")).toHaveClass(/\blenis\b/);
  // One wheel step moves the page, and not in one jump: some frames land
  // part of the way there. (Lenis eases by time, so a slow machine draws
  // fewer frames on the way; it still passes through the middle.)
  await page.mouse.move(700, 450);
  const { start, seen } = await page.evaluate(async () => {
    const start = scrollY;
    const seen = [];
    const t0 = performance.now();
    const settled = new Promise((resolve) => {
      let moved = t0;
      const watch = (now) => {
        if (scrollY !== (seen.at(-1) ?? start)) {
          seen.push(scrollY);
          moved = now;
        }
        if (now - moved > 600 || now - t0 > 5000) resolve();
        else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    window.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true }),
    );
    await settled;
    return { start, seen };
  });
  const end = seen.at(-1) ?? start;
  expect(end - start).toBeGreaterThan(100);
  const partway = seen.filter((y) => {
    const share = (y - start) / (end - start);
    return share > 0.05 && share < 0.95;
  });
  expect(partway.length).toBeGreaterThan(0);
  // A # link glides there, under the navbar, and the address follows.
  await page.locator('.bar-nav a[href="#people"]').click();
  await expect(page).toHaveURL(/#people$/);
  await expect
    .poll(() =>
      page.locator("#people").evaluate((el) => el.getBoundingClientRect().top),
    )
    .toBeLessThan(80);
  const still = await newContext(browser, { reducedMotion: "reduce" });
  const calm = await still.newPage();
  await go(calm, "home");
  await expect(calm.locator("html")).not.toHaveClass(/\blenis\b/);
  await still.close();
});

test("06 The lab is a reel: scrolling slides the services past, the rail jumps, and on a phone it's a row to swipe", async ({
  page,
  browser,
}) => {
  await go(page, "home");
  const lab = page.locator("#lab");
  await expect(lab).toHaveClass(/\bpinned\b/);
  // One panel per service, then the way in.
  await expect(lab.locator(".reel-panel")).toHaveCount(services.length + 1);
  await expect(lab.locator(".reel-panel h3").first()).toHaveText(
    services[0][0],
  );
  // Half-way through the section, the track has slid sideways.
  const shift = () =>
    lab
      .locator(".reel-track")
      .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  await page.evaluate(() => {
    const el = document.getElementById("lab");
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo(0, top + (el.offsetHeight - innerHeight) / 2);
  });
  await expect.poll(shift).toBeLessThan(-200);
  // The rail jumps to a service, and its button lights up.
  const last = lab.locator(".reel-rail button").last();
  await last.click();
  await expect(last).toHaveClass(/\bon\b/);
  // On a phone the reel is a row of its own: nothing pins, and the page
  // itself doesn't scroll sideways.
  const phone = await newContext(browser, {
    viewport: { width: 390, height: 844 },
  });
  const small = await phone.newPage();
  await go(small, "home");
  const reel = small.locator("#lab");
  await expect(reel).not.toHaveClass(/\bpinned\b/);
  const view = reel.locator(".reel-view");
  expect(await view.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  );
  expect(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await phone.close();
});

test("the homepage menu opens, closes with Escape, and closes on navigation", async ({
  page,
}) => {
  // A tablet: the menu holds the homepage's sections.
  await page.setViewportSize({ width: 820, height: 1180 });
  await go(page, "home");
  const toggle = page.locator("#menu-btn");
  const menu = page.locator("#sheet-menu");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await menu.getByRole("link", { name: "People" }).click();
  await expect(page).toHaveURL(/#people$/);
  await expect(menu).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // A phone: the site's pages instead, the one on screen marked.
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "services");
  await toggle.click();
  await expect(menu.getByRole("link")).toHaveText([
    "Programs",
    "Services",
    "Projects",
    "The space",
    "Our story",
    "Updates",
    "Contact",
    "Talk to us",
  ]);
  await expect(menu.getByRole("link", { name: "Services" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await menu.getByRole("link", { name: "Projects" }).click();
  await expectAt(page, "projects");
});

test("the menu opened further down a page keeps the navbar and its close button on screen", async ({
  page,
}) => {
  const toggle = page.locator("#menu-btn");
  const menu = page.locator("#sheet-menu");
  const barTop = () =>
    page
      .locator(".bar")
      .evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const place = () => page.evaluate(() => Math.round(scrollY));
  // As a finger does: where the button is. (Playwright's own click scrolls a
  // target under the navbar to the middle of the screen first.)
  const press = async () => {
    const box = await toggle.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  for (const [name, width, height] of [
    ["services", 390, 844],
    ["updates", 375, 553],
    ["home", 820, 1180],
  ]) {
    await page.setViewportSize({ width, height });
    await go(page, name);
    // The middle of the page, then its end.
    for (const part of [0.5, 1]) {
      const at = `${name}, ${width} px, ${part}`;
      await page.evaluate((part) => {
        const room = document.documentElement.scrollHeight - innerHeight;
        scrollTo({ top: room * part, behavior: "instant" });
      }, part);
      const before = await place();
      expect(before, at).toBeGreaterThan(100);
      for (const close of ["button", "Escape"]) {
        await press();
        await expect(menu).toHaveClass(/open/);
        expect(await barTop(), `${at}: the navbar, menu open`).toBe(0);
        await expect(toggle).toBeInViewport({ ratio: 1 });
        expect(await place(), `${at}: the page, menu open`).toBe(before);
        if (close === "button") await press();
        else await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        expect(await barTop(), `${at}: the navbar, ${close}`).toBe(0);
        expect(await place(), `${at}: the page, ${close}`).toBe(before);
      }
    }
  }
});

test("the homepage starts light; its switch turns dark on, it's kept, and the film and footer stay dark", async ({
  page,
}) => {
  const root = page.locator("html");
  const toggle = page.locator("#mode");
  const ground = (selector) =>
    page
      .locator(selector)
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  await go(page, "home");
  await expect(root).not.toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  const footer = await ground(".footer");
  const stage = await ground(".film .stage");
  await toggle.click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("aria-label", "Light mode");
  expect(await ground(".footer")).toBe(footer);
  expect(await ground(".film .stage")).toBe(stage);
  expect(await page.evaluate(() => localStorage.getItem("chronos-theme"))).toBe(
    "dark",
  );
  await go(page, "home");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await toggle.click();
  await expect(root).not.toHaveAttribute("data-theme", "dark");
  // The address can set it too.
  await page.goto("/?theme=dark");
  await expect(root).toHaveAttribute("data-theme", "dark");
});

test("content is in place as the page loads, without fading in", async ({
  browser,
}) => {
  const context = await newContext(browser, {
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await go(page, "about");
  const persons = page.locator(".person");
  await expect(persons).toHaveCount(people.length);
  // The last person, far below the fold, before any scrolling.
  await expect(persons.last()).toHaveCSS("opacity", "1");
  await expect(persons.last()).toHaveCSS("transform", "none");
  await context.close();
});

test("on a phone: the film in a screen, cards that open their pages, and the programs one under the other", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "home");
  // The film: about four screens of scrolling, not six and a half, in a
  // screen set into the page, with the landing's words under it.
  const film = await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    return {
      film: document.querySelector(".film").offsetHeight / innerHeight,
      clip: getComputedStyle(document.querySelector(".film .stage")).clipPath,
      stage: box(".film .stage"),
      screen: box(".film .film-canvas"),
      words: box(".film .hero-copy"),
    };
  });
  expect(film.film).toBeLessThan(4.5);
  expect(film.clip).toBe("none");
  expect(film.screen.width).toBeLessThan(film.stage.width);
  expect(film.words.top).toBeGreaterThanOrEqual(film.screen.bottom);
  // A vertical swipe over the reel scrolls the page, not the row.
  await expect(page.locator(".reel-view")).toHaveCSS("overflow-y", "hidden");
  // What we build: no tags, and the whole card is the way to its service.
  const reel = page.locator(".reel-panel").first();
  await expect(reel.locator(".reel-kit")).toBeHidden();
  await reel.scrollIntoViewIfNeeded();
  const hit = async (card) =>
    card.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      return at?.closest("a")?.getAttribute("href");
    });
  expect(await hit(reel)).toBe(
    await reel.locator(".reel-more").getAttribute("href"),
  );
  // Programs: no tabs and no pager; the four one under the other, each a
  // short card that opens its program's page.
  await expect(page.locator("#programs .cards")).toBeHidden();
  await expect(page.locator("#programs .prog-pager")).toBeHidden();
  await expect(page.getByRole("tab")).toHaveCount(0);
  const panels = page.locator("#programs [data-panel]");
  await expect(panels).toHaveCount(programs.length);
  const stacked = await panels.evaluateAll((all) =>
    all.every(
      (el, i) =>
        i === 0 ||
        el.getBoundingClientRect().top >=
          all[i - 1].getBoundingClientRect().bottom,
    ),
  );
  expect(stacked).toBe(true);
  for (const panel of await panels.all()) {
    await expect(panel).not.toHaveAttribute("hidden");
    await expect(panel.locator(".facts")).toBeHidden();
    await expect(panel.locator(".prog-ask")).toBeHidden();
    await panel.scrollIntoViewIfNeeded();
    expect(await hit(panel)).toBe(
      await panel.locator(".prog-full").getAttribute("href"),
    );
  }
  // People: each link a small round button with its site's icon.
  const link = page.locator(".print .links a").first();
  await expect(link.locator("svg")).toBeVisible();
  expect((await link.boundingBox())?.width).toBeGreaterThanOrEqual(40);
});

test("on a phone, long text is shortened, without a More button; on a desktop it's whole", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "services");
  // The title's lead arrives short (PageHead.astro), so nothing on the first
  // screen moves; a paragraph further down is shortened in the browser.
  const lead = page.locator(".page-lead");
  await expect(lead.locator(".phone-rest")).toHaveCount(1);
  await expect(lead.locator(".phone-rest")).toBeHidden();
  expect((await lead.innerText()).trim()).toMatch(/\.$/);
  const below = page.locator(".head-row .lead .phone-rest").first();
  await expect(below).toBeAttached();
  await expect(below).toBeHidden();
  await expect(page.locator(".fold-more")).toHaveCount(0);
  // A section of several paragraphs shows whole, its lead too.
  await go(page, "about");
  for (const p of await page.locator("#why .page-prose > p").all())
    await expect(p).toBeVisible();
  await go(page, "program-01");
  await expect(page.locator("html")).toHaveAttribute("data-phone-text", "done");
  await expect(page.locator(".page-prose .phone-rest")).toHaveCount(0);
  // A desktop gets none of it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "services");
  await expect(page.locator(".page-lead .phone-rest")).toBeVisible();
  await expect(page.locator(".phone-stop")).toHaveCount(0);
  await expect(page.locator(".head-row .lead .phone-rest")).toHaveCount(0);
});

test("with a mouse, the site's own scrollbar replaces the browser's, follows the page and drags it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "services");
  await expect(page.locator("html")).toHaveClass(/\bcustom-sb\b/);
  await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");
  const thumb = page.locator(".sb-thumb");
  await expect(thumb).toBeAttached();
  // It follows the page down.
  const top = (await thumb.boundingBox()).y;
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect
    .poll(async () => (await thumb.boundingBox()).y)
    .toBeGreaterThan(top + 300);
  // Near the edge it shows, and dragging it moves the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(1430, 400);
  await expect(page.locator(".sb.on")).toHaveCount(1);
  const box = await thumb.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 208, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
});
