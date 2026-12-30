// The rover's film: which picture the scroll is at (scripts/program/build.js).
// Scroll is the only clock, so scrolling back plays it all in reverse.
export const clamp01 = (value) => Math.max(0, Math.min(1, value));

/**
 * The place in the film at this progress: 3.5 is half-way between pictures 3
 * and 4. `marks` are the pictures' own progresses, in order: they're closer
 * together where more moves. After the last one the film rests on it.
 */
export function pictureAt(progress, marks) {
  const p = clamp01(progress);
  const next = marks.findIndex((mark) => mark > p);
  if (next < 0) return marks.length - 1;
  if (next === 0) return 0;
  return next - 1 + (p - marks[next - 1]) / (marks[next] - marks[next - 1]);
}

/** Between two lists of numbers. */
export const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
