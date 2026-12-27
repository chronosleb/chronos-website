// Behaviour of the shared site: layout, navigation and every interaction.
import { readdirSync } from "node:fs";
import { equipment } from "../../src/data/equipment.js";
import { services } from "../../src/data/services.js";
import {
  FOUNDED,
  KIND,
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

test("without IntersectionObserver, the homepage, the exhibit films and the rover still work", async ({
  page,
}) => {
  await page.addInitScript(() => delete window.IntersectionObserver);
  await go(page, "home");
  await expect(page.locator("#film .t.on .pill.red")).toBeVisible();
  await expect(page.locator("#lab .pane.see")).toHaveCount(1);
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

test("there is one look: no switch, and an earlier visit's dark choice changes nothing", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("chronos-theme", "dark"));
  const ground = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  for (const name of ["home", "services", "program-01"]) {
    await go(page, name);
    expect(await ground(), name).toBe("rgb(238, 243, 245)");
    await expect(page.getByRole("button", { name: /mode|theme/i })).toHaveCount(
      0,
    );
    // The same navbar everywhere, with the same button.
    await expect(page.locator(".bar .pill")).toHaveText("Talk to us");
    await expect(page.locator(".bar .pill")).toHaveCSS("border-radius", "0px");
  }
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
