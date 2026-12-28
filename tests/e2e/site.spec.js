// Behaviour of the shared site: layout, navigation and every interaction.
import { equipment } from "../../src/data/equipment.js";
import {
  FOUNDED,
  KIND,
  MAP,
  PROFILES,
  PURPOSE,
} from "../../src/data/identity.js";
import { people } from "../../src/data/people.js";
import { TEAM_LINE, sectionOf } from "../../src/data/redesign.js";
import { MENU } from "../../src/data/routes.js";
import { services } from "../../src/data/services.js";
import { FILMS } from "../../src/data/updates.js";
import { ROUTES, route } from "../site.js";
import {
  expect,
  expectAt,
  go,
  hrefFor,
  layout,
  newContext,
  test,
} from "./helpers.js";

const pages = ROUTES.map((r) => r.name);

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
  await go(page, "program-02");
  await expect(page.locator('.bar-nav a[aria-current="true"]')).toHaveText(
    "Programs",
  );
  // One call to action in the header, "Talk to us", to the contact form.
  await expect(page.locator(".bar-end .pill.red")).toHaveAttribute(
    "href",
    "/#contact",
  );
});

test("each page says on its first screen where one is, the facts and the way in", async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [1366, 650],
    [390, 844],
    [375, 667],
  ]) {
    await page.setViewportSize({ width, height });
    for (const { name, label } of MENU.filter((r) => r.name !== "updates")) {
      await go(page, name);
      const at = `${name}, ${width} × ${height}`;
      // Where one is, with the way back to the homepage's section.
      const trail = page.locator("main .tr").first();
      await expect(trail, at).toContainText(label);
      await expect(trail.locator("a"), at).toHaveAttribute(
        "href",
        `/#${sectionOf(route(name)).id}`,
      );
      await expect(page.locator("main h1"), at).toHaveCount(1);
      for (const fact of await page.locator(".p-tx dl > div").all())
        await expect(fact, at).toBeInViewport({ ratio: 1 });
      if (name !== "about")
        await expect(page.locator(".p-tx .go").first(), at).toBeInViewport({
          ratio: 1,
        });
    }
  }
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
])
  test(`the back button leads to where the visitor was on the homepage (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await go(page, "home");
    // The homepage itself has none.
    await expect(page.locator(".bar-back")).toHaveCount(0);
    const back = page.getByRole("link", { name: "Back to the homepage" });
    const card = page.locator("#programs .go").first();
    await card.evaluate((el) => {
      const top = el.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top - innerHeight / 2, behavior: "instant" });
    });
    await page.waitForTimeout(400);
    const place = await page.evaluate(() => scrollY);
    const returns = async () => {
      await expect(page).toHaveURL(/\/$/);
      await expect
        .poll(() => page.evaluate((y) => Math.abs(scrollY - y), place))
        .toBeLessThanOrEqual(2);
    };
    await card.click();
    await expectAt(page, "program-01");
    // On screen from the top of the page to its end.
    await expect(back).toBeInViewport({ ratio: 1 });
    await page.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await expect(back).toBeInViewport({ ratio: 1 });
    await back.click();
    await returns();
    // A jump within the page doesn't get in its way.
    await card.click();
    await expectAt(page, "program-01");
    await page.locator('.hs-build a[href="#sessions"]').click();
    await expect(page).toHaveURL(/#sessions$/);
    await back.click();
    await returns();
  });

test("without the homepage behind it, the back button leads to the page's section on it", async ({
  page,
}) => {
  for (const { name, section } of [
    { name: "services", section: "lab" },
    { name: "program-02", section: "programs" },
    { name: "e-shara", section: "products" },
    { name: `film-${FILMS[0].slug}`, section: "updates" },
  ]) {
    await page.goto("about:blank");
    await go(page, name);
    await page.locator(".bar-back").click();
    await expect(page, name).toHaveURL(new RegExp(`/#${section}$`));
    await expect
      .poll(() =>
        page
          .locator(`#${section}`)
          .evaluate((el) => Math.abs(el.getBoundingClientRect().top - 72)),
      )
      .toBeLessThan(60);
  }
});

test("the pages' machines load their frames and turn", async ({ page }) => {
  for (const name of ["services", "program-03", "e-shara"]) {
    await go(page, name);
    for (const machine of await page.locator("[data-exhibit]").all()) {
      await expect(machine, name).toHaveAttribute("aria-label", /\w/);
      // The still is in the page before any script runs; the frames follow.
      await expect(machine.locator("img"), name).toHaveCount(1);
      await machine.scrollIntoViewIfNeeded();
      await expect(machine.locator("canvas.on"), name).toHaveCount(1);
    }
  }
});

test("each service is at its own address on Services, where the homepage leads", async ({
  page,
}) => {
  await go(page, "services");
  for (const { id, name } of services) {
    await page.goto("about:blank");
    await page.goto(`${hrefFor("services")}#${id}`);
    const service = page.locator(`[id="${id}"]`);
    await expect(service, name).toBeInViewport();
    await expect(service, name).toContainText(name);
  }
  // The lab: its printers and its soldering stations, as equipment.js counts them.
  for (const [, item] of equipment.filter(([, item]) => /^\d/.test(item)))
    await expect(
      page.locator("#lab li").filter({ hasText: item.split(" ").at(-1) }),
    ).toContainText(String(item.match(/^\d+/)));
});

test("scrolling goes through incubation's five steps, one machine each", async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [390, 664],
  ]) {
    await page.setViewportSize({ width, height });
    await go(page, "program-03");
    const steps = page.locator(".p-path .steps li");
    await expect(steps).toHaveCount(5);
    // On the first screen the machine is there, and not on the words.
    const canvas = page.locator(".p-path canvas");
    await expect(canvas).toBeInViewport({ ratio: 0.15 });
    if (width < 900) {
      const words = await page.locator(".p-path .first").boundingBox();
      const machine = await canvas.boundingBox();
      expect(machine.y).toBeGreaterThanOrEqual(words.y + words.height);
    }
    for (let i = 0; i < 5; i++) {
      await page.evaluate(
        (share) => {
          const el = document.querySelector(".p-path");
          const bar = document.querySelector(".bar").offsetHeight;
          const top = el.getBoundingClientRect().top + scrollY - bar;
          scrollTo({
            top: top + (el.offsetHeight - innerHeight + bar) * share,
            behavior: "instant",
          });
        },
        0.08 + (0.92 * (i + 0.5)) / 5,
      );
      await expect(steps.nth(i)).toHaveClass(/\bon\b/);
      await expect(page.locator(".p-path .steps li.on")).toHaveCount(1);
      await expect(steps.nth(i).locator("p")).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".p-path .first")).toBeHidden();
      await expect
        .poll(() =>
          page.locator(".p-path canvas").evaluate((c) => {
            const { data } = c
              .getContext("2d")
              .getImageData(0, 0, c.width, c.height);
            let n = 0;
            for (let k = 3; k < data.length; k += 4) if (data[k]) n++;
            return n;
          }),
        )
        .toBeGreaterThan(1000);
    }
  }
});

test("Our story says what Chronos is, and has the whole team", async ({
  page,
}) => {
  await go(page, "about");
  const facts = page.locator(".p-tx dl");
  for (const fact of [KIND, FOUNDED, PURPOSE, TEAM_LINE])
    await expect(facts).toContainText(fact);
  await expect(page.locator("#people li")).toHaveCount(people.length);
  for (const [name, title] of people)
    await expect(
      page.locator("#people li").filter({ hasText: name }),
    ).toContainText(title);
});

test("the contact form opens an email or a WhatsApp message, ready to send", async ({
  page,
}) => {
  // WhatsApp opens in a new window: record it instead.
  await page.addInitScript(() => {
    window.open = (url) => (document.documentElement.dataset.opened = url);
  });
  await go(page, "home");
  // The details beside the form, as links.
  const reach = page.locator("#contact .re");
  await expect(
    reach.locator('a[href="mailto:team@chronosleb.com"] b'),
  ).toHaveText("team@chronosleb.com");
  await expect(
    reach.locator('a[href="https://wa.me/96171170226"] b'),
  ).toHaveText("+961 71 170 226");
  // The address, written as on the Google Business Profile, opens the map.
  await expect(reach.locator(`a[href="${MAP}"] b`)).toHaveText(
    "VFWM+H44, Makdisi, Beirut",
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
  for (const name of ["home", "about", "privacy"]) {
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

test("without JavaScript: the contact form can't send", async ({ browser }) => {
  const context = await newContext(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  await go(page, "home");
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
  await context.close();
});

test("without IntersectionObserver, the homepage, the exhibit films and the rover still work", async ({
  page,
}) => {
  await page.addInitScript(() => delete window.IntersectionObserver);
  await go(page, "home");
  await expect(page.locator("#film .t.on .pill.red")).toBeVisible();
  await expect(page.locator("#lab .pane.see")).toHaveCount(1);
  await go(page, "e-shara");
  await expect(page.locator("[data-exhibit] canvas.on")).toHaveCount(1);
  await go(page, "program-01");
  await expect(page.locator(".hs-build")).toHaveClass(/\bdrawn\b/);
  await expect(page.locator(".hs-sessions article.on")).toHaveCount(1);
});

test("the footer links to every page, so each can be found from the others", async ({
  page,
}) => {
  for (const name of ["home", "services", "program-01", "privacy"]) {
    await go(page, name);
    const footer = page.locator("footer.curtain");
    for (const target of [...MENU, route("privacy")])
      await expect(
        footer.locator(`a[href="${target.path}"]`),
        `${name} → ${target.name}`,
      ).toHaveCount(1);
    // 3D printing and the lab: their own addresses on Services.
    for (const id of ["3d-printing", "lab"])
      await expect(
        footer.locator(`a[href="${hrefFor("services")}#${id}"]`),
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
    ...MENU.map(({ label }) => label),
    "Contact",
    "Talk to us",
  ]);
  await expect(menu.getByRole("link", { name: "Services" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await menu.getByRole("link", { name: "Incubation" }).click();
  await expectAt(page, "program-03");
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
  const persons = page.locator("#people li");
  await expect(persons).toHaveCount(people.length);
  // The last person, far below the fold, before any scrolling.
  await expect(persons.last()).toHaveCSS("opacity", "1");
  await expect(persons.last()).toHaveCSS("transform", "none");
  await context.close();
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
