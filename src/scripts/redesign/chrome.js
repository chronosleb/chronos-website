// The redesigned homepage's navbar and page-wide behaviours: smooth
// scrolling (scroll.js), its own scrollbar (scrollbar.js) and the lock-on
// cursor (cursor.js), the light/dark switch, the menu on small screens, the
// current section in the navbar, the section labels' rules drawing in, and
// buttons that pick the contact form's topic on the way to it.
import { jumpToY, startSmoothScroll } from "./scroll.js";

const THEME_KEY = "chronos-theme";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function startTheme() {
  const root = document.documentElement;
  // The navbar's switch, and the menu's (on a phone the navbar has none).
  const buttons = [...document.querySelectorAll("#mode, [data-mode]")];
  const show = () => {
    const dark = root.dataset.theme === "dark";
    const label = dark ? "Light mode" : "Dark mode";
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(dark));
      const text = button.querySelector("span");
      if (text) text.textContent = label;
      else button.setAttribute("aria-label", label);
    }
  };
  const flip = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, root.dataset.theme);
    } catch {
      // Storage can be off; the switch still works for this visit.
    }
    show();
  };
  buttons.forEach((button) => button.addEventListener("click", flip));
  show();
}

// The menu on smaller screens: it slides in under the navbar with its links
// one after another, the burger turns into a cross, and the page under it
// stays put; closing plays it back. With reduced motion it simply shows.
function startMenu() {
  const button = document.getElementById("menu-btn");
  const sheet = document.getElementById("sheet-menu");
  const root = document.documentElement;
  let timer = 0;
  const isOpen = () => button.getAttribute("aria-expanded") === "true";
  const set = (open) => {
    clearTimeout(timer);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close the menu" : "Menu");
    root.classList.toggle("menu-open", open);
    if (open) {
      sheet.hidden = false;
      // Shown first, then opened, so the transition runs.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => sheet.classList.add("open")),
      );
    } else {
      sheet.classList.remove("open");
      timer = setTimeout(
        () => (sheet.hidden = true),
        reduced.matches ? 0 : 320,
      );
    }
  };
  button.addEventListener("click", () => set(!isOpen()));
  sheet.addEventListener("click", (e) => {
    if (e.target.closest("a")) set(false);
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) {
      set(false);
      // Safari would scroll the page to clear the button of the navbar's own
      // scroll-padding.
      button.focus({ preventScroll: true });
    }
  });
}

/** Marks the navbar link of the section on screen (aria-current). */
function startSpy() {
  // Only on the homepage: elsewhere the navbar's links lead back to it, and
  // the page marks its own section.
  const links = [...document.querySelectorAll(".bar-nav a")].filter(
    (a) => a.pathname === location.pathname,
  );
  if (!links.length) return;
  const targets = links.map((a) => document.getElementById(a.hash.slice(1)));
  const spy = () => {
    const line = innerHeight * 0.35;
    let current = null;
    targets.forEach((t, i) => {
      if (t && t.getBoundingClientRect().top <= line) current = i;
    });
    links.forEach((a, i) =>
      a.setAttribute("aria-current", i === current ? "true" : "false"),
    );
  };
  addEventListener("scroll", spy, { passive: true });
  spy();
}

/** Each section label's rule draws in once, as it comes into view. */
function startSlates() {
  const slates = document.querySelectorAll(".slate");
  if (reduced.matches || !("IntersectionObserver" in window)) {
    slates.forEach((s) => s.classList.add("in"));
    return;
  }
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        seen.unobserve(e.target);
      }),
    { threshold: 0.2 },
  );
  slates.forEach((s) => seen.observe(s));
}

/**
 * The homepage remembers where the visitor was. Coming back to it (the
 * browser's back or forward, a page's back link, a reload), they land where
 * they were, not at the top (every other page starts at the top:
 * scrollRestoration is manual). And the film plays once a visit, at the start
 * (Rami, 2026-12-14): arriving on the homepage again later in the visit, by a
 * link to it with no # of its own (the name in the navbar, a page's
 * trail), lands after the film, at What we build.
 */
function startReturn() {
  if (location.pathname !== "/") return;
  const WHERE = "chronos-home-y";
  const SEEN = "chronos-film-seen";
  const read = (key) => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null; // Storage can be off: the page then starts at the top.
    }
  };
  const write = (key, value) => {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // As above.
    }
  };
  // Where this page was left: kept here for the back/forward cache (this
  // page's own place, not another homepage's), and in storage for a reload.
  let left = 0;
  addEventListener("pagehide", () => {
    left = Math.round(scrollY);
    write(WHERE, String(left));
  });
  // A page the browser kept whole (the back/forward cache) keeps its place,
  // but not always where the scrolling library left it: put it back.
  addEventListener("pageshow", (e) => {
    if (e.persisted && left > 0 && Math.abs(scrollY - left) > 2)
      requestAnimationFrame(() => jumpToY(left));
  });
  const type = performance.getEntriesByType("navigation")[0]?.type;
  const seen = read(SEEN) === "1";
  write(SEEN, "1");
  let to = null;
  if (type === "back_forward" || type === "reload") {
    const y = Number(read(WHERE)) || 0;
    if (y > 0) to = () => y;
  } else if (seen && !location.hash) {
    to = () => {
      const lab = document.getElementById("lab");
      const bar = document.querySelector(".bar")?.offsetHeight ?? 0;
      return lab ? lab.getBoundingClientRect().top + scrollY - bar : 0;
    };
  }
  if (!to) return;
  // Once the page has its fonts and its first layout, so the position means
  // what it meant when the visitor left.
  const go = () =>
    requestAnimationFrame(() => {
      const y = to();
      if (y > 0) jumpToY(y);
    });
  Promise.race([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise((done) => setTimeout(done, 600)),
  ]).then(go);
}

export function startChrome() {
  startSmoothScroll();
  startReturn();
  startTheme();
  startMenu();
  startSpy();
  startSlates();
  // The site's own scrollbar and the lock-on cursor, only where there's a
  // mouse, loaded after the page is up (neither is needed for the first
  // paint, and the homepage keeps within its JavaScript budget).
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    import("./scrollbar.js").then((m) => m.startScrollbar());
    import("./cursor.js").then((m) => m.startLock());
  }
}

/** Any [data-topic] link picks that topic in the contact form. */
export function startTopics() {
  const select = document.getElementById("topic");
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-topic]");
    if (link) select.value = link.dataset.topic;
  });
}
