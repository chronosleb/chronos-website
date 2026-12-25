// The Work page's tiles (src/pages/work.astro): one grid per field, and in
// each grid, pressing a tile opens its project's details under the tile's
// row, as the Services tiles do (tiles.js), without the turning object.
// Pressing it again, the close button or Escape closes it. Each project's
// details have its address (/work/#<project>): arriving there, or following
// a link to it on the page, opens them. Only one project is open at a time,
// across all the grids.
import { jumpToY, scrollToY } from "./scroll.js";

export function startWork() {
  const grids = [...document.querySelectorAll("[data-work]")].map((grid) => {
    grid.classList.add("live");
    const stage = grid.querySelector("[data-stage]");
    return {
      grid,
      stage,
      tiles: [...grid.querySelectorAll("[data-tile]")],
      panels: [...stage.querySelectorAll(".svc-panel")],
    };
  });
  if (!grids.length) return;
  const all = grids.flatMap((g) => g.tiles.map((tile) => ({ g, tile })));
  const find = (id) => all.find((x) => x.tile.dataset.tile === id);
  const panelOf = (id) => find(id)?.g.panels.find((p) => p.id === id);
  let open = null;

  // The details go right after the last tile of the pressed tile's row.
  const place = () => {
    const hit = open && find(open);
    if (!hit) return;
    const { g, tile } = hit;
    // A row is the tiles that start at the same height: some tiles take a
    // whole row, so counting columns wouldn't do. The open details step aside
    // while the rows are read, or they'd split one after a resize.
    g.stage.style.display = "none";
    const last = g.tiles.findLast((t) => t.offsetTop === tile.offsetTop);
    g.stage.style.display = "";
    if (last.nextElementSibling !== g.stage) last.after(g.stage);
  };

  // Bring the tile and its details into view, unless they already are.
  const reveal = (id, instant, always = false) => {
    const hit = find(id);
    if (!hit) return;
    const bar = document.querySelector(".bar")?.offsetHeight ?? 0;
    const tile = hit.tile.getBoundingClientRect();
    const panel = hit.g.stage.getBoundingClientRect();
    if (!always && tile.top >= bar && panel.top < innerHeight * 0.6) return;
    const y = tile.top + scrollY - bar - 16;
    if (instant) jumpToY(y);
    else scrollToY(y);
  };

  const show = (id, { instant = false, focus = false } = {}) => {
    open = id;
    for (const g of grids) {
      g.tiles.forEach((t) => {
        const on = t.dataset.tile === id;
        t.classList.toggle("on", on);
        t.setAttribute("aria-expanded", String(on));
      });
      g.panels.forEach((p) => p.classList.toggle("on", p.id === id));
      g.stage.classList.toggle(
        "on",
        g.panels.some((p) => p.id === id),
      );
    }
    if (!id) return;
    place();
    reveal(id, instant);
    if (focus) panelOf(id)?.focus({ preventScroll: true });
  };

  const close = () => {
    const was = open;
    show(null);
    if (location.hash) history.replaceState(null, "", location.pathname);
    if (was && find(was)?.g.stage.contains(document.activeElement))
      find(was).tile.focus({ preventScroll: true });
  };

  for (const { tile } of all)
    tile.addEventListener("click", (e) => {
      e.preventDefault();
      if (open === tile.dataset.tile) return close();
      history.replaceState(null, "", `#${tile.dataset.tile}`);
      // From the keyboard, carry on into the details.
      show(tile.dataset.tile, { focus: e.detail === 0 });
    });
  for (const g of grids) {
    g.stage
      .querySelectorAll(".svc-close")
      .forEach((b) => b.addEventListener("click", close));
    g.grid.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open) close();
    });
  }

  // Any link on the page to a project's details opens them, before the
  // smooth scroll's own handling of # links (scroll.js) sees it.
  document.addEventListener(
    "click",
    (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = e.target.closest("a[href*='#']");
      if (!link || all.some((x) => x.tile === link)) return;
      if (link.pathname !== location.pathname) return;
      const id = decodeURIComponent(link.hash.slice(1));
      if (!panelOf(id)) return;
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      show(id);
      reveal(id, false);
    },
    true,
  );

  // A project's old name in a link still opens it.
  const renamed = new Map([["ishara", "e-shara"]]);
  const fromHash = (first) => {
    const name = decodeURIComponent(location.hash.slice(1));
    const id = renamed.get(name) ?? name;
    if (!panelOf(id)) return;
    show(id, { instant: first });
    if (first && document.readyState !== "complete")
      addEventListener("load", () => reveal(id, true, true), { once: true });
  };

  addEventListener("hashchange", () => fromHash(false));
  addEventListener("resize", place);
  fromHash(true);
}
