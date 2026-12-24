// The word's letters as shapes that bend (letters.json, from the site's own
// Arabic font). A letter lowers the way a finger folds: its foot stays on the
// line, its body gets shorter, and its dots come down with it, at their size.
// Used when the site is built, for the letters as they stand, and in the
// browser, while they move.
import letters from "../data/letters.json" with { type: "json" };

// Where each letter's body may get shorter, in font units: above `foot`, so the
// stroke on the line keeps its thickness; and how much of it goes at a full
// bend. A round letter flattens as a whole instead, its ring as thick as before.
const BODY = {
  إ: { foot: 0, deep: 0.7 },
  ش: { foot: 160, deep: 0.74 },
  ا: { foot: 160, deep: 0.78 },
  ر: { foot: 40, deep: 0.7 },
  ة: { foot: 0, deep: 0.42, round: true },
};

const ys = (contour) =>
  contour.flatMap((c) => c.filter((_, i) => i && !(i % 2)));

const shapes = letters.map(({ letter, x, box, contours }) => {
  // The body is the contour that stands on the line; dots float above it.
  const body = contours.filter((c) => Math.min(...ys(c)) < 200);
  const top = Math.max(...body.flatMap(ys));
  return { letter, x, box, contours, top, ...BODY[letter] };
});

/** One letter's outline, `bend` from 0 (standing) to 1, as an SVG path. */
export function outline(index, bend = 0) {
  const { x, contours, top, foot, deep, round } = shapes[index];
  const drop = (top - foot) * deep * bend;
  return contours
    .map((contour) => {
      const high = Math.max(...ys(contour));
      const low = Math.min(...ys(contour));
      const base = round ? low : foot;
      const lower = (y) => {
        if (low >= top) return y - drop; // a dot, over the body
        if (y <= base) return y;
        return base + ((y - base) * (high - drop - base)) / (high - base);
      };
      return `${contour
        .map(
          ([op, ...p]) =>
            op +
            p.map((n, i) => Math.round(i % 2 ? -lower(n) : n + x)).join(" "),
        )
        .join("")}Z`;
    })
    .join("");
}

export const LETTERS = shapes.map((s) => s.letter);
/** Where a letter is, for a picture cropped to it: [x, y, width, height]. */
export const boxOf = (index) => {
  const { x, box } = shapes[index];
  return [x + box[0], -box[3], box[2] - box[0], box[3] - box[1]];
};
