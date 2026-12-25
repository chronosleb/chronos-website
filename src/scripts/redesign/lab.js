// 06 The lab (src/components/redesign/Lab.astro), as a reel. On a large
// screen with motion allowed, the section is pinned: scrolling down slides
// the track of panels sideways, and each panel's object turns as it crosses
// the screen. Elsewhere (a phone, a short screen, reduced motion) the track
// is a row of its own to swipe or scroll, and the objects turn as it moves.
// With reduced motion the objects stay as their stills.
//
// Each object is a turntable (turntable.js), which plays on a moment when the
// scrolling stops. It loads with its frames, once the section comes near the
// screen.
import { scrollToY } from "./scroll.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 901px) and (min-height: 640px)");
const clamp = (v) => Math.min(1, Math.max(0, v));
// The share of the pinned scroll the track rests at each end, so the first
// panel settles and the last (the call to action) stays in view a moment.
const REST_IN = 0.04;
const REST_OUT = 0.1;

export function startLab() {
  const root = document.querySelector("#lab.reel");
  if (!root) return;
  const view = root.querySelector(".reel-view");
  const track = root.querySelector(".reel-track");
  const panels = [...track.querySelectorAll(".reel-panel")];
  const services = panels.filter((p) => !p.classList.contains("reel-end"));
  const buttons = [...root.querySelectorAll(".reel-rail button")];
  const fill = root.querySelector(".reel-rail i");
  const turntables = new Map(); // canvas → Turntable
  const pinned = () => wide.matches && !reduced.matches;

  // Where the pinned scroll is, 0 to 1, with a short rest at each end.
  const progress = () => {
    const span = Math.max(1, root.offsetHeight - innerHeight);
    const raw = clamp(-root.getBoundingClientRect().top / span);
    return clamp((raw - REST_IN) / (1 - REST_IN - REST_OUT));
  };
  // The scroll position that brings panel i to the middle of the screen.
  const scrollFor = (i) => {
    const span = root.offsetHeight - innerHeight;
    const at = (i + 0.5) / panels.length;
    const raw = REST_IN + at * (1 - REST_IN - REST_OUT);
    return root.getBoundingClientRect().top + scrollY + raw * span;
  };

  // Each object turns from one side to the other as its panel crosses the
  // box it's seen in (the screen, or the row).
  const turn = (left, width) => {
    for (const panel of services) {
      const canvas = panel.querySelector("canvas");
      const turntable = canvas && turntables.get(canvas);
      if (!turntable) continue;
      const r = panel.getBoundingClientRect();
      const centre = r.left + r.width / 2 - left;
      // Entering at the right it shows the film's early frames, leaving at
      // the left its late ones.
      turntable.set(0.1 + clamp(1 - centre / width) * 0.8);
    }
  };

  let queued = 0;
  const update = () => {
    queued = 0;
    const on = pinned();
    root.classList.toggle("pinned", on);
    let p;
    if (on) {
      p = progress();
      const last = panels[panels.length - 1];
      const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      const travel = Math.max(
        0,
        last.offsetLeft + last.offsetWidth + pad - view.clientWidth,
      );
      track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
      turn(0, innerWidth);
    } else {
      track.style.transform = "";
      const box = view.getBoundingClientRect();
      p = view.scrollLeft / Math.max(1, view.scrollWidth - view.clientWidth);
      turn(box.left, box.width);
    }
    fill.style.transform = `scaleX(${p.toFixed(4)})`;
    // Pinned: by the scroll's share. In a row: the panel nearest the
    // middle of the row (a share of the row's scroll runs a panel behind).
    let at = Math.floor(p * panels.length);
    if (!on) {
      const box = view.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      const gap = (r) => Math.abs(r.left + r.width / 2 - mid);
      at = panels.reduce(
        (best, panel, i) =>
          gap(panel.getBoundingClientRect()) <
          gap(panels[best].getBoundingClientRect())
            ? i
            : best,
        0,
      );
    }
    at = Math.min(services.length - 1, at);
    buttons.forEach((b, i) => b.classList.toggle("on", i === at));
  };
  const ask = () => {
    if (!queued) queued = requestAnimationFrame(update);
  };

  const go = (i) => {
    if (pinned()) scrollToY(scrollFor(i));
    else
      view.scrollTo({
        left:
          panels[i].offsetLeft -
          (parseFloat(getComputedStyle(track).paddingLeft) || 0),
        behavior: reduced.matches ? "auto" : "smooth",
      });
  };
  buttons.forEach((b, i) => b.addEventListener("click", () => go(i)));
  // Tabbing into a panel that's off to the side brings it into view.
  track.addEventListener("focusin", (e) => {
    const i = panels.findIndex((p) => p.contains(e.target));
    if (i >= 0 && pinned()) scrollToY(scrollFor(i));
  });

  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  view.addEventListener("scroll", ask, { passive: true });
  wide.addEventListener("change", ask);
  reduced.addEventListener("change", ask);
  update();

  // The frames, once the section is near. With reduced motion the objects
  // stay as their stills.
  if (reduced.matches || !("IntersectionObserver" in window)) return;
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      Promise.all([
        import("../exhibit-frames.js"),
        import("./turntable.js"),
      ]).then(([{ films }, { Turntable }]) => {
        root.querySelectorAll("canvas[data-spin]").forEach((canvas) => {
          const film = films[canvas.dataset.spin];
          if (film) turntables.set(canvas, new Turntable(canvas, film.frames));
        });
        ask();
      });
    },
    { rootMargin: "600px" },
  );
  near.observe(root);
}
