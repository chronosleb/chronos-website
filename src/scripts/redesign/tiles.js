// The Services page's tiles (ServiceTiles.astro): pressing a tile opens its
// service's details under the tile's row, in the one section every service
// shares; pressing it again, the close button or Escape closes it. The
// details have the service's address (/services/#<service>): arriving there,
// or following a link to it on the page, opens them. The object in the
// details turns under the pointer, by dragging on a touch screen, or swings
// slowly by itself; with reduced motion it stays as its still.
import { HAND, Turntable } from "./turntable.js";
import { jumpToY, scrollToY } from "./scroll.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function startTiles() {
  const grid = document.querySelector("[data-tiles]");
  if (!grid) return;
  grid.classList.add("live");
  const tiles = [...grid.querySelectorAll("[data-tile]")];
  const stage = grid.querySelector("[data-stage]");
  const panels = [...stage.querySelectorAll(".svc-panel")];
  const tileOf = (id) => tiles.find((t) => t.dataset.tile === id);
  let open = null;

  // The details go right after the last tile of the pressed tile's row.
  const place = () => {
    if (!open) return;
    const columns = getComputedStyle(grid)
      .gridTemplateColumns.split(" ")
      .filter(Boolean).length;
    const i = tiles.indexOf(tileOf(open));
    const last = Math.min(
      tiles.length - 1,
      Math.floor(i / columns) * columns + columns - 1,
    );
    if (tiles[last].nextElementSibling !== stage) tiles[last].after(stage);
  };

  // Bring the tile and its details into view, unless they already are.
  const reveal = (id, instant, always = false) => {
    const bar = document.querySelector(".bar")?.offsetHeight ?? 0;
    const tile = tileOf(id).getBoundingClientRect();
    const panel = stage.getBoundingClientRect();
    if (!always && tile.top >= bar && panel.top < innerHeight * 0.6) return;
    const y = tile.top + scrollY - bar - 16;
    if (instant) jumpToY(y);
    else scrollToY(y);
  };

  const show = (id, { instant = false, focus = false } = {}) => {
    open = id;
    tiles.forEach((t) => {
      const on = t.dataset.tile === id;
      t.classList.toggle("on", on);
      t.setAttribute("aria-expanded", String(on));
    });
    panels.forEach((p) => p.classList.toggle("on", p.id === id));
    stage.classList.toggle("on", Boolean(id));
    if (!id) return;
    place();
    turn(panels.find((p) => p.id === id));
    reveal(id, instant);
    if (focus) panels.find((p) => p.id === id).focus({ preventScroll: true });
  };

  const close = () => {
    const was = open;
    show(null);
    if (location.hash) history.replaceState(null, "", location.pathname);
    if (was && stage.contains(document.activeElement))
      tileOf(was).focus({ preventScroll: true });
  };

  tiles.forEach((tile) =>
    tile.addEventListener("click", (e) => {
      e.preventDefault();
      if (open === tile.dataset.tile) return close();
      history.replaceState(null, "", `#${tile.dataset.tile}`);
      // From the keyboard, carry on into the details.
      show(tile.dataset.tile, { focus: e.detail === 0 });
    }),
  );
  stage
    .querySelectorAll(".svc-close")
    .forEach((b) => b.addEventListener("click", close));
  grid.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) close();
  });

  // Any link on the page to a service's details (the list beside the title,
  // the footer's 3D printing) opens them, before the smooth scroll's own
  // handling of # links (scroll.js) sees it.
  document.addEventListener(
    "click",
    (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = e.target.closest("a[href*='#']");
      if (!link || tiles.includes(link)) return;
      if (link.pathname !== location.pathname) return;
      const id = decodeURIComponent(link.hash.slice(1));
      if (!panels.some((p) => p.id === id)) return;
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      show(id);
      reveal(id, false);
    },
    true,
  );

  const fromHash = (first) => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!panels.some((p) => p.id === id)) return;
    show(id, { instant: first });
    // Arriving at the address: once the page has loaded (and the browser
    // has made its own jump to the details), show the tile above them too.
    if (first && document.readyState !== "complete")
      addEventListener("load", () => reveal(id, true, true), { once: true });
  };

  // The details' object: its frames load when it first opens.
  const tables = new Map(); // panel → Turntable
  let films = null;
  let current = null;
  let visible = false;
  let frame = 0;
  function swing(time) {
    frame = 0;
    if (!open || !visible) return;
    const t = current && tables.get(current);
    if (t && !hand)
      t.set(t.t + (0.5 + 0.4 * Math.sin(time / 2600) - t.t) * 0.08);
    frame = requestAnimationFrame(swing);
  }
  function kick() {
    if (!frame && open && visible && !reduced.matches)
      frame = requestAnimationFrame(swing);
  }
  function turn(panel) {
    current = panel;
    kick();
    if (reduced.matches || tables.has(panel)) return;
    const canvas = panel.querySelector("canvas[data-spin]");
    if (!canvas) return;
    tables.set(panel, null);
    films ??= import("../exhibit-frames.js").then((m) => m.films);
    films.then((all) => {
      const film = all[canvas.dataset.spin];
      if (film) tables.set(panel, new Turntable(canvas, film.frames, HAND));
    });
  }
  let hand = false;
  let drag = null;
  const at = (e, vis) => {
    const r = vis.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  };
  for (const panel of reduced.matches ? [] : panels) {
    const vis = panel.querySelector(".svc-panel-vis");
    vis.addEventListener("pointermove", (e) => {
      const t = tables.get(panel);
      if (!t) return;
      if (e.pointerType === "mouse") {
        hand = true;
        t.set(0.1 + at(e, vis) * 0.8);
      } else if (drag) t.set(drag.t + (at(e, vis) - drag.x) * 1.4);
    });
    vis.addEventListener("pointerdown", (e) => {
      const t = tables.get(panel);
      if (e.pointerType === "mouse" || !t) return;
      hand = true;
      drag = { x: at(e, vis), t: t.t };
    });
    const letGo = () => {
      hand = false;
      drag = null;
    };
    vis.addEventListener("pointerleave", letGo);
    vis.addEventListener("pointercancel", letGo);
    vis.addEventListener("pointerup", () => (drag = null));
  }
  // A slow swing while the details are open and on screen.
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    }).observe(stage);
  else visible = true;

  // Last, once everything above is set up.
  addEventListener("hashchange", () => fromHash(false));
  addEventListener("resize", place);
  fromHash(true);
}
