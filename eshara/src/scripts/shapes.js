// Shapes laid on a picture of the hand, from where its fingers are
// (hand.json). Used when the site is built.

/**
 * An outline round a finger, `r` wide each side, from `start` along it to its
 * tip, and `aside` to the right.
 * @param {{ from: number[], to: number[] }} finger
 * @param {number} r
 * @param {number} start
 */
export function around({ from: joint, to: tip }, r, start, aside = 0) {
  const to = [tip[0] + aside, tip[1]];
  const from = joint.map((v, i) => v + (tip[i] - v) * start);
  from[0] += aside;
  const n = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [ux, uy] = [(to[0] - from[0]) / n, (to[1] - from[1]) / n];
  const p = ([x, y], side) =>
    `${(x - uy * r * side).toFixed(1)} ${(y + ux * r * side).toFixed(1)}`;
  const end = [to[0] + ux * 4, to[1] + uy * 4];
  return `M${p(from, 1)}L${p(end, 1)}A${r} ${r} 0 0 0 ${p(end, -1)}L${p(from, -1)}A${r} ${r} 0 0 0 ${p(from, 1)}Z`;
}

/**
 * The line that takes a press on a finger: it runs a little past the tip.
 * @param {{ from: number[], to: number[] }} finger
 */
export function reach({ from, to }) {
  const past = 26 / Math.hypot(to[0] - from[0], to[1] - from[1]);
  return {
    x1: from[0],
    y1: from[1],
    x2: Math.round(to[0] + (to[0] - from[0]) * past),
    y2: Math.round(to[1] + (to[1] - from[1]) * past),
  };
}
