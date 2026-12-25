// How the pictures that scrolling plays come to rest: the homepage's film
// (film.js), the lab's objects (turntable.js) and the exhibit films
// (exhibit-film.js). They don't stop dead with the scroll: they play on for
// about a second, slower and slower (Rami, 2026-12-25), and end on a whole
// frame.

/** How fast they catch up with the scroll, per second: lower glides longer. */
export const GLIDE = 3.2;
/** This long after the last movement (ms), they head for a whole frame. */
export const SETTLE = 100;

/** One step from `at` towards `goal`, the same at any refresh rate. */
export const glide = (at, goal, seconds, rate = GLIDE) =>
  goal + (at - goal) * Math.exp(-rate * seconds);

/** The nearest whole frame to `t` (0 to 1) in a film of `last` + 1 frames. */
export const onFrame = (t, last) => (last ? Math.round(t * last) / last : t);

/**
 * Draw frame `a`, or, given `b`, a true mix of the two: `part` of b, the
 * rest a. Added up rather than laid over, so a transparent edge stays right.
 */
export function mix(context, a, b, part, ...box) {
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  if (b) context.globalAlpha = 1 - part;
  context.drawImage(a, ...box);
  if (b) {
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = part;
    context.drawImage(b, ...box);
    context.globalCompositeOperation = "source-over";
  }
  context.globalAlpha = 1;
}
