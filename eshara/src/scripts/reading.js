// The five signals (Reading.astro): each finger's bend over the last few
// seconds, leaving its key, crossing the picture and closing into one line
// that ends at the wrist. It only moves while the hand does, so the last thing
// you did stays there to look at.
import { FINGERS } from "../data/fingers.js";
import { WAVE, onMove, onRead, press, spring } from "./hand.js";

const KEEP = 270; // samples across the picture: four and a half seconds
const JOIN = 0.74; // where the lines start to close into one

/** The hello's own bends, so the lines have a shape before anyone plays. */
function rehearse() {
  const goal = FINGERS.map(() => 0);
  const state = FINGERS.map(() => [0, 0]);
  const past = [];
  for (let n = 0; n < 150; n++) {
    for (const { at, finger, to } of WAVE)
      if (Math.floor((at / 1000) * 60) === n) goal[finger] = to;
    state.forEach((s, i) => (state[i] = spring(...s, goal[i])));
    past.unshift(state.map(([bend]) => bend));
  }
  return past;
}

export function startReading(root) {
  const canvas = root.querySelector("canvas");
  const keys = [...root.querySelectorAll("[data-key]")];
  const context = canvas.getContext("2d");
  const ink = getComputedStyle(root).color;
  const past = rehearse(); // newest first
  const stacked = matchMedia("(max-width: 820px)"); // as in site.css

  const draw = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, w, h);
    context.strokeStyle = ink;
    context.lineWidth = w < 500 ? 2.5 : 3;
    context.lineJoin = "round";
    context.lineCap = "round";
    // Stacked, the keys stand in a row above, and the lines run down.
    const down = stacked.matches;
    const long = down ? h : w;
    const wide = down ? w : h;
    const row = wide / FINGERS.length;
    const point = (along, across) => (down ? [across, along] : [along, across]);
    FINGERS.forEach((_, i) => {
      const rest = row * (i + 0.5 + (down ? 0.05 : 0.22));
      context.beginPath();
      let end = rest;
      for (let n = 0; n <= KEEP; n++) {
        const along = (n / KEEP) * long * JOIN;
        end = rest - (past[n]?.[i] ?? 0) * row * (down ? 0.5 : 0.62);
        context[n ? "lineTo" : "moveTo"](...point(along, end));
      }
      const middle = wide / 2;
      context.bezierCurveTo(
        ...point(long * (JOIN + 0.13), end),
        ...point(long * (JOIN + 0.1), middle),
        ...point(long, middle),
      );
      context.stroke();
    });
  };

  onMove((bends, steps) => {
    for (let n = 0; n < steps; n++) past.unshift([...bends]);
    past.length = Math.min(past.length, KEEP + 1);
    draw();
  });
  onRead((_, __, goals) =>
    goals.forEach((to, i) =>
      keys[i].setAttribute("aria-pressed", String(to > 0.5)),
    ),
  );
  keys.forEach((key, i) => key.addEventListener("click", () => press(i)));
  new ResizeObserver(draw).observe(canvas);
}
