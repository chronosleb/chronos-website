/**
 * Pairs of words as a page passes them to its parts: [name, line], [fact, value]
 * or [words, address].
 * @param {string[][] | undefined} list
 */
export const pairs = (list) => list ?? [];

/**
 * A title in its lines, each in parts: a word with a hyphen ("final-year") is a
 * part of its own, to stay whole.
 * @param {string} title
 */
export const titleLines = (title) =>
  title.split("\n").map((line) => line.split(/(\S+-\S+)/));
