// The lab's objects on the other pages (Exhibit.astro): each turns under
// the pointer, by dragging on a touch screen, or swings slowly by itself
// while on screen, like the Services page's. Its 32 frames load once it
// comes near the screen. With reduced motion it stays as its still.
import { HAND, Turntable } from "./turntable.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let started = false;

export function startExhibits() {
  if (started || reduced.matches) return;
  started = true;
  for (const figure of document.querySelectorAll("[data-exhibit]"))
    startOne(figure);
}

function startOne(figure) {
  const canvas = figure.querySelector("canvas[data-spin]");
  let table = null;
  let hand = false;
  let drag = null;
  let visible = !("IntersectionObserver" in window);
  let frame = 0;

  const load = () =>
    import("../exhibit-frames.js").then(({ films }) => {
      const film = films[canvas.dataset.spin];
      if (film) table = new Turntable(canvas, film.frames, HAND);
      kick();
    });

  const swing = (time) => {
    frame = 0;
    if (!visible || !table) return;
    if (!hand)
      table.set(table.t + (0.5 + 0.4 * Math.sin(time / 2600) - table.t) * 0.08);
    frame = requestAnimationFrame(swing);
  };
  const kick = () => {
    if (!frame && visible && table) frame = requestAnimationFrame(swing);
  };

  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        load();
      },
      { rootMargin: "400px" },
    );
    near.observe(figure);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    }).observe(figure);
  } else load();

  const at = (e) => {
    const r = figure.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  };
  figure.addEventListener("pointermove", (e) => {
    if (!table) return;
    if (e.pointerType === "mouse") {
      hand = true;
      table.set(0.1 + at(e) * 0.8);
    } else if (drag) table.set(drag.t + (at(e) - drag.x) * 1.4);
  });
  figure.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !table) return;
    hand = true;
    drag = { x: at(e), t: table.t };
  });
  const letGo = () => {
    hand = false;
    drag = null;
  };
  figure.addEventListener("pointerleave", letGo);
  figure.addEventListener("pointercancel", letGo);
  figure.addEventListener("pointerup", () => (drag = null));
}
