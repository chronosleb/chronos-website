// The rover story's timing: which chapter, and which picture, the scroll is
// at. Scroll is the only clock, so scrolling back plays it all in reverse.
export const clamp01 = (value) => Math.max(0, Math.min(1, value));
export const smoother = (value) => {
  const t = clamp01(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const CHAPTERS = [
  { start: 0, end: 0.2, name: "Imagine it" },
  { start: 0.2, end: 0.35, name: "Build it" },
  { start: 0.35, end: 0.65, name: "Make it move" },
  { start: 0.65, end: 0.86, name: "Give it intelligence" },
  { start: 0.86, end: 1, name: "One complete project" },
];
/** From here on the finished rover can be turned. */
export const INSPECT = 0.945;

/** The chapter at this progress, by its index. */
export function chapterAt(progress) {
  const i = CHAPTERS.findIndex((c) => clamp01(progress) < c.end);
  return i < 0 ? CHAPTERS.length - 1 : i;
}

export function captionOpacity(progress, index) {
  const { start, end } = CHAPTERS[index],
    p = clamp01(progress),
    fade = 0.014;
  return Math.min(
    index === 0 ? 1 : smoother((p - start) / fade),
    index === CHAPTERS.length - 1 ? 1 : 1 - smoother((p - (end - fade)) / fade),
  );
}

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

/** An angle in degrees, the short way round: -180 to 180. */
export const shortWay = (degrees) =>
  ((((degrees + 180) % 360) + 360) % 360) - 180;
