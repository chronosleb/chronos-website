// The word beside the cursor, where there's a mouse (chrome.js loads it after the
// page is up). The arrow itself is the browser's own pointer with our picture
// (redesign.css, "The cursor"): it's exact, and only this small block follows it
// with a little ease. It names what a click will do, and only where the thing
// under the pointer doesn't say so itself: an icon, a picture, a number.

const TARGETS =
  "a[href], button:not(:disabled), select, summary, [role='button'], [role='tab'], .all";

/** The sites a link can lead to, by the name people know. */
const SITES = [
  [/wa\.me/, "WhatsApp"],
  [/linkedin\./, "LinkedIn"],
  [/github\./, "GitHub"],
  [/instagram\./, "Instagram"],
  [/tiktok\./, "TikTok"],
  [/facebook\./, "Facebook"],
  [/(^|\.)x\.com/, "X"],
  [/forms\.gle/, "Sign up"],
  [/maps|goo\.gl/, "Map"],
];

/**
 * What a click on an element will do, in a word or two; empty where the element
 * says it itself. `data-word` overrides it.
 * @param {HTMLElement} target
 * @returns {string}
 */
export function wordFor(target) {
  if (target.dataset.word !== undefined) return target.dataset.word;
  const el = target.matches(".all")
    ? (target.querySelector("a[href]") ?? target)
    : target;
  const says = el.textContent.trim() !== "";
  if (el instanceof HTMLAnchorElement) {
    if (el.protocol === "mailto:") return "Email";
    if (el.protocol === "tel:") return "Call";
    if (el.origin !== location.origin) {
      const place = el.host + el.pathname;
      return SITES.find(([site]) => site.test(place))?.[1] ?? "Website";
    }
    if (/^\/updates\/.+/.test(el.pathname)) return "Watch";
    return says ? "" : "Open";
  }
  if (el.matches("select")) return "Choose";
  if (el.matches("summary"))
    return el.parentElement?.hasAttribute("open") ? "Close" : "Open";
  if (says) return "";
  const expanded = el.getAttribute("aria-expanded");
  if (expanded !== null) return expanded === "true" ? "Close" : "Open";
  return "";
}

/** Starts the word beside the cursor. Mice only. */
export function startCursor() {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const block = document.createElement("div");
  block.className = "cursor-word";
  block.setAttribute("aria-hidden", "true");
  document.body.append(block);

  const pointer = { x: 0, y: 0, seen: false, down: false };
  const at = { x: 0, y: 0, size: 0 };
  let target = null;
  let shown = false;
  let frame = 0;
  let last = 0;

  const step = (now) => {
    frame = 0;
    const dt = last ? Math.min(0.04, (now - last) / 1000) : 1 / 60;
    last = now;
    const ease = (speed) => (calm.matches ? 1 : 1 - Math.exp(-dt * speed));
    const w = block.offsetWidth;
    const h = block.offsetHeight;
    // Below and right of the arrow, or on the other side where there's no room.
    const x =
      pointer.x + w + 30 > innerWidth ? pointer.x - w - 10 : pointer.x + 20;
    const y =
      pointer.y + h + 32 > innerHeight ? pointer.y - h - 12 : pointer.y + 22;
    const size = shown ? (pointer.down ? 0.92 : 1) : 0;
    at.x += (x - at.x) * ease(26);
    at.y += (y - at.y) * ease(26);
    at.size += (size - at.size) * ease(size > at.size ? 24 : 34);
    block.style.visibility = at.size > 0.02 ? "visible" : "hidden";
    block.style.opacity = Math.min(1, at.size * 1.4).toFixed(3);
    block.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) scale(${(0.7 + 0.3 * at.size).toFixed(3)})`;
    const moving =
      Math.abs(x - at.x) + Math.abs(y - at.y) > 0.2 ||
      Math.abs(size - at.size) > 0.004;
    if (moving && (shown || at.size > 0.01)) wake();
    else last = 0;
  };
  const wake = () => {
    frame ||= requestAnimationFrame(step);
  };

  const read = (el) => {
    target = el?.closest(TARGETS) ?? null;
    const word = target ? wordFor(target) : "";
    if (word && block.textContent !== word) block.textContent = word;
    // It starts at the arrow, not where it last was.
    if (word && !shown && at.size < 0.05) {
      at.x = pointer.x + 12;
      at.y = pointer.y + 14;
    }
    shown = word !== "";
    if (shown || at.size > 0.01) wake();
  };

  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return read(null);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.seen = true;
      read(e.target instanceof Element ? e.target : null);
    },
    { passive: true },
  );
  addEventListener(
    "scroll",
    () => {
      if (pointer.seen) read(document.elementFromPoint(pointer.x, pointer.y));
    },
    { passive: true },
  );
  for (const [type, down] of [
    ["pointerdown", true],
    ["pointerup", false],
  ])
    addEventListener(
      type,
      () => {
        pointer.down = down;
        wake();
      },
      { passive: true },
    );
  // A click can change what the next one does (a question opens, so it closes).
  addEventListener(
    "click",
    () =>
      requestAnimationFrame(() => {
        if (target?.isConnected) read(target);
      }),
    { passive: true },
  );
  document.addEventListener("pointerout", (e) => {
    if (e.relatedTarget) return;
    pointer.seen = false;
    read(null);
  });
}
