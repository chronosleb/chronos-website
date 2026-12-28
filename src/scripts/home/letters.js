// How the opening's words stand on the screen. They are outlines
// (src/data/opening-letters.js, written by scripts/make-opening-letters.mjs),
// and come with the page, on the film's canvas (`letters` here). The page
// draws "Build it here" with them before any script is here (Opening.astro), and
// the film goes on from exactly there (opening.js).
/** Where the words stand upright and the film is a tall one. */
export const PHONE = "(max-width: 760px)";
/** Each shot's small pictures to have ready first, by the shot's number. */
export const STILLS = [[10], [12], [], [24], [39, 20]];
const HIGH = 0.72, // a capital, in ems
  BETWEEN = 0.026; // the space between two lines, as a share of the width
const FIRST = ["BUILD", "IT", "HERE"]; // the first part on a phone

/** The lines at a width of `w`: how large each is, its baseline, and how high all of them are. */
function lay(letters, lines, w, even) {
  const sizes = lines.map((l) => (w * 0.92 * 1000) / letters[l].width);
  if (even) sizes.fill(Math.min(...sizes));
  const gap = BETWEEN * w,
    high =
      sizes.reduce((sum, s) => sum + s * HIGH, 0) + (lines.length - 1) * gap;
  let y = -high / 2;
  return {
    high,
    rows: lines.map((line, i) => {
      y += sizes[i] * HIGH;
      const row = { d: letters[line].d, size: sizes[i], y };
      y += gap;
      return row;
    }),
  };
}

/**
 * "Build it here" for the page itself: an SVG's view box, and its lines.
 * @param {Record<string, { width: number, d: string }>} letters
 * @param {boolean} phone
 * @returns {{ box: string, rows: { d: string, at: string }[] }}
 */
export function opening(letters, phone) {
  const lines = phone ? FIRST : ["BUILD IT", "HERE"],
    { high, rows } = lay(letters, lines, 1000 / 0.92, phone),
    round = (x) => Math.round(x * 1000) / 1000;
  return {
    box: `-500 ${round(-high / 2)} 1000 ${round(high)}`,
    rows: rows.map(({ d, size, y }) => ({
      d,
      at: `translate(0 ${round(y)}) scale(${round(size / 1000)})`,
    })),
  };
}

/** Every line as wide as the screen allows. On a phone a word stands upright, reading up. */
export function block(letters, say, width, height, phone, i) {
  const up = phone && i > 0,
    w = up ? height * 0.76 : width,
    h = up ? width : height * (i ? 0.72 : 0.78),
    { high, rows } = lay(letters, phone && !i ? FIRST : say, w, phone && !i),
    k = Math.min(1, (h * 0.96) / high),
    path = new Path2D(),
    turn = new DOMMatrix(up ? [0, -1, 1, 0, 0, 0] : undefined);
  for (const { d, size, y } of rows)
    path.addPath(
      new Path2D(d),
      turn.translate(0, y * k).scale((size * k) / 1000),
    );
  // The film opens up around the stem of STAY's T.
  const stem = ((letters[say[0]].stem ?? 0) * rows[0].size * k) / 1000,
    low = high * k * 0.12;
  return {
    up,
    path,
    high: high * k,
    middle: height * (up ? 0.42 : 0.43),
    open: up ? [low, -stem] : [stem, low],
  };
}

/** A block's outline where it stands, `zoom` times as large. */
export function outline({ path, middle, open: [x, y] }, zoom, width) {
  const whole = new Path2D();
  whole.addPath(
    path,
    new DOMMatrix([
      zoom,
      0,
      0,
      zoom,
      width / 2 + x * (1 - zoom),
      middle + y * (1 - zoom),
    ]),
  );
  return whole;
}
